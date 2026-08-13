"use client";

import type { ButtonHTMLAttributes } from "react";

type Variant = "solid" | "primary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  solid: "bg-[#2C3436] text-paper hover:bg-[#3A4446] rounded-[7px] px-4 py-2.5 text-[13.5px]",
  primary:
    "bg-[#8FC7B9] text-[#0E2B28] font-semibold hover:bg-[#A6D5C8] rounded-[7px] px-4 py-2.5 text-[13.5px]",
  ghost:
    "bg-transparent text-muted hover:bg-petrol-soft hover:text-petrol rounded-md px-2 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em]",
  danger:
    "bg-transparent text-muted hover:bg-[#F6E7E5] hover:text-alert rounded-md px-2 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em]",
};

export function Button({
  variant = "solid",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`cursor-pointer border-0 outline-offset-2 focus-visible:outline-2 focus-visible:outline-petrol ${styles[variant]} ${className}`}
    />
  );
}
