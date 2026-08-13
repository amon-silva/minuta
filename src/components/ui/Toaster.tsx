"use client";

import { useEffect } from "react";
import { useToastStore } from "./toast-store";

export function Toaster() {
  const message = useToastStore((s) => s.message);
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(dismiss, 2600);
    return () => clearTimeout(timer);
  }, [message, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-[22px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-dock px-[18px] py-2.5 text-[13.5px] text-dock-fg transition-opacity ${
        message ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {message}
    </div>
  );
}
