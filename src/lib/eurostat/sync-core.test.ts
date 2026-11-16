import { describe, it, expect } from "vitest";
import { buildQuery, compareDataset, normNum, type JsonStat, type StoredObservation } from "./sync-core";
import { fetchWithRetry } from "./sync-runner.server";

// Synthetic fixtures only — never written to the database.
const live = (cells: Record<string, [number | null, string?]>, years = ["2024", "2025"]): JsonStat => {
  const geo = ["DE", "FR"];
  const value: Record<string, number | null> = {}, status: Record<string, string> = {};
  geo.forEach((g, gi) => years.forEach((y, yi) => {
    const c = cells[`${g}${y}`]; if (!c) return; const p = gi * years.length + yi;
    if (c[0] !== null) value[p] = c[0]; if (c[1]) status[p] = c[1];
  }));
  return { id: ["size_emp", "geo", "time"], size: [1, 2, years.length], value, status, updated: "2026-11-15",
    dimension: { size_emp: { category: { index: { GE10: 0 } } }, geo: { category: { index: { DE: 0, FR: 1 } } },
      time: { category: { index: Object.fromEntries(years.map((y, i) => [y, i])) } } } };
};
const obs = (id: number, geo: string, year: number, value: string | null, flag: string | null = null): StoredObservation =>
  ({ id, indicator_id: "X", country_iso2: geo, year, unit: "PC", value, flag, api_dimensions: { size_empl: "GE10", geo } });

describe("Eurostat read-only comparison", () => {
  it("translates size_empl to size_emp only in the API query", () => {
    const q = buildQuery([obs(1, "DE", 2024, "1")]);
    expect(q).toContainEqual(["size_emp", "GE10"]);
    expect(q.some(([k]) => k === "size_empl")).toBe(false);
  });
  it("counts an identical value and flag as a match", () => {
    const r = compareDataset([obs(1, "DE", 2024, "12.50", "ep")], live({ DE2024: [12.5, "ep"] }, ["2024"]));
    expect(r.matched).toBe(1); expect(r.changes).toHaveLength(0);
  });
  it("detects a simulated revised value", () => {
    const r = compareDataset([obs(1, "DE", 2024, "100")], live({ DE2024: [101] }, ["2024"]));
    expect(r.changes[0]!).toMatchObject({ change_type: "revised_value", stored_value: "100", live_value: "101" });
  });
  it("detects a revised flag and keeps combined flags intact", () => {
    const r = compareDataset([obs(1, "DE", 2024, "5", "e")], live({ DE2024: [5, "bep"] }, ["2024"]));
    expect(r.changes[0]!).toMatchObject({ change_type: "revised_flag", stored_flag: "e", live_flag: "bep" });
  });
  it("treats a genuine zero as a value, not as missing", () => {
    const r = compareDataset([obs(1, "DE", 2024, "0")], live({ DE2024: [0] }, ["2024"]));
    expect(r.matched).toBe(1);
  });
  it("reports a missing cell without deleting and keeps the value NULL", () => {
    const r = compareDataset([obs(1, "DE", 2024, "7")], live({}, ["2024"]));
    expect(r.changes[0]!).toMatchObject({ change_type: "missing_from_api", live_value: null });
  });
  it("detects a new year for an existing series", () => {
    const r = compareDataset([obs(1, "DE", 2024, "7")], live({ DE2024: [7], DE2025: [8, "p"] }));
    expect(r.changes).toEqual([expect.objectContaining({ change_type: "new", year: 2025, live_value: "8", live_flag: "p", observation_id: null })]);
  });
  it("flags duplicate stored observations", () => {
    const r = compareDataset([obs(1, "DE", 2024, "7"), obs(2, "DE", 2024, "7")], live({ DE2024: [7] }, ["2024"]));
    expect(r.errors[0]!.message).toMatch(/Duplicate/); expect(r.matched).toBe(1);
  });
  it("gives the same change key on repeat runs (safe to repeat)", () => {
    const a = compareDataset([obs(1, "DE", 2024, "100")], live({ DE2024: [101] }, ["2024"]));
    const b = compareDataset([obs(1, "DE", 2024, "100")], live({ DE2024: [101] }, ["2024"]));
    expect(a.changes[0]!.change_key).toBe(b.changes[0]!.change_key);
  });
  it("rejects a dimension mismatch", () => {
    const o = { ...obs(1, "DE", 2024, "1"), api_dimensions: { geo: "DE", nace_r2: "C" } };
    expect(compareDataset([o], live({ DE2024: [1] }, ["2024"])).errors[0]!.message).toMatch(/Dimension mismatch/);
  });
  it("normalises numbers exactly", () => { expect(normNum("12.500")).toBe("12.5"); expect(normNum(1e7)).toBe("10000000"); });
  it("throws after retries when Eurostat is unavailable", async () => {
    let calls = 0;
    const f = (async () => { calls++; return new Response("down", { status: 503 }); }) as typeof fetch;
    await expect(fetchWithRetry("https://x", f, 2)).rejects.toThrow(/HTTP 503/); expect(calls).toBe(2);
  });
});
