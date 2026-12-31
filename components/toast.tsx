"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

type ToastItem = { id: number; text: string };

const ToastContext = createContext<(text: string) => void>(() => {});

/** Fire a transient banner. Safe to call from any client component. */
export function useToast() {
  return useContext(ToastContext);
}

const LIFETIME_MS = 4200;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);

  const show = useCallback((text: string) => {
    if (!text.trim()) return;
    const id = ++seq.current;
    // Keep the stack short: a new banner replaces anything stale.
    setItems((prev) => [...prev.slice(-1), { id, text }]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, LIFETIME_MS);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="s-toast-wrap" role="status" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="s-toast">
            {item.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
