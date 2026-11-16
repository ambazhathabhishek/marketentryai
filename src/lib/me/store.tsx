import type React from "react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { initialState, type AppState } from "./model";

const KEY = "marketentry-ai-v1";
// Demo lives in its own key so it never overwrites the visitor's saved analysis.
const DEMO_KEY = "marketentry-ai-demo";
type Ctx = {
  state: AppState; update: (fn: (s: AppState) => AppState) => void; reset: () => void; hydrated: boolean;
  demo: boolean; startDemo: (s: AppState) => void; exitDemo: () => void;
};
// Keep one context instance across hot reloads; otherwise a reloaded module creates a new
// context that the already-mounted provider doesn't supply ("useStore outside provider").
const g = globalThis as { __meStoreCtx?: React.Context<Ctx | null> };
const StoreCtx = (g.__meStoreCtx ??= createContext<Ctx | null>(null));

const load = (key: string): AppState | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const init = initialState(); const saved = JSON.parse(raw);
    return { ...init, ...saved, profile: { ...init.profile, ...saved.profile } };
  } catch { return null; }
};

export function StoreProvider({ children }: { children: ReactNode }) {
  const [own, setOwn] = useState<AppState>(initialState);
  const [demoState, setDemoState] = useState<AppState | null>(null);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const o = load(KEY); if (o) setOwn(o);
    const d = load(DEMO_KEY); if (d) setDemoState(d);
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) localStorage.setItem(KEY, JSON.stringify(own)); }, [own, hydrated]);
  useEffect(() => {
    if (!hydrated) return;
    if (demoState) localStorage.setItem(DEMO_KEY, JSON.stringify(demoState)); else localStorage.removeItem(DEMO_KEY);
  }, [demoState, hydrated]);
  const demo = demoState !== null;
  const value: Ctx = {
    state: demoState ?? own, hydrated, demo,
    update: (fn) => (demo ? setDemoState((s) => (s ? fn(s) : s)) : setOwn(fn)),
    reset: () => (demo ? setDemoState(null) : setOwn(initialState())),
    startDemo: (s) => setDemoState(s),
    exitDemo: () => setDemoState(null),
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside provider");
  return c;
}
