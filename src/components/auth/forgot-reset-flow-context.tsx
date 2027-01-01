"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type ForgotResetFlowContextValue = {
  awaitingEmailCode: boolean;
  markAwaitingEmailCode: () => void;
  clearAwaitingEmailCode: () => void;
};

const ForgotResetFlowContext = createContext<ForgotResetFlowContextValue | null>(null);

export function ForgotResetFlowProvider({ children }: { children: ReactNode }) {
  const [awaitingEmailCode, setAwaitingEmailCode] = useState(false);

  const markAwaitingEmailCode = useCallback(() => setAwaitingEmailCode(true), []);
  const clearAwaitingEmailCode = useCallback(() => setAwaitingEmailCode(false), []);

  const value = useMemo(
    () => ({ awaitingEmailCode, markAwaitingEmailCode, clearAwaitingEmailCode }),
    [awaitingEmailCode, markAwaitingEmailCode, clearAwaitingEmailCode],
  );

  return (
    <ForgotResetFlowContext.Provider value={value}>{children}</ForgotResetFlowContext.Provider>
  );
}

export function useForgotResetFlow(): ForgotResetFlowContextValue {
  const ctx = useContext(ForgotResetFlowContext);
  if (!ctx) {
    throw new Error("useForgotResetFlow must be used within ForgotResetFlowProvider");
  }
  return ctx;
}