"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";

type Toast = { message: string; actionLabel?: string; onAction?: () => void; tone?: "error" };

const ToastCtx = createContext<(t: Toast) => void>(() => {});

export function useToast() {
  return useContext(ToastCtx);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((t: Toast) => {
    if (timer.current) clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), t.onAction ? 7000 : 4000);
  }, []);

  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[84px] z-50 flex justify-center px-4">
        {toast && (
          <div
            className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl px-4 py-3 text-[15px] shadow-lg ${
              toast.tone === "error" ? "bg-danger text-white" : "bg-primary text-primary-foreground"
            }`}
          >
            <span className="flex-1">{toast.message}</span>
            {toast.onAction && (
              <button
                type="button"
                className="min-h-9 cursor-pointer rounded-lg px-2 font-semibold underline underline-offset-4"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
              >
                {toast.actionLabel ?? "เลิกทำ"}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}
