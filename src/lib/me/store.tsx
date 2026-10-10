import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { initialState, type AppState } from "./model";

const KEY = "marketentry-ai-v1";
type Ctx = { state: AppState; update: (fn: (s: AppState) => AppState) => void; reset: () => void; hydrated: boolean };
const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const init = initialState(); const saved = JSON.parse(raw); setState({ ...init, ...saved, profile: { ...init.profile, ...saved.profile } }); }
    } catch { /* ignore corrupt storage */ }
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, hydrated]);
  return (
    <StoreCtx.Provider value={{ state, hydrated, update: (fn) => setState(fn), reset: () => setState(initialState()) }}>
      {children}
    </StoreCtx.Provider>
  );
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error("useStore outside provider");
  return c;
}
