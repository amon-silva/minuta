import type { ReactNode } from "react";

export function Field({
  label,
  htmlFor,
  optional,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  optional?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted"
      >
        {label}
        {optional ? (
          <span className="ml-1 lowercase tracking-[0.08em]">({optional})</span>
        ) : null}
      </label>
      {children}
    </div>
  );
}
