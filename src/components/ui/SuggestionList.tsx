"use client";

import type { ReactNode } from "react";

type Props<T> = {
  id: string;
  items: T[];
  highlighted: number;
  renderItem: (item: T) => ReactNode;
  onPick: (item: T) => void;
  onHover: (index: number) => void;
  footer?: ReactNode;
  label: string;
};

export function SuggestionList<T>({
  id,
  items,
  highlighted,
  renderItem,
  onPick,
  onHover,
  footer,
  label,
}: Props<T>) {
  if (items.length === 0) return null;

  return (
    <ul
      id={id}
      role="listbox"
      aria-label={label}
      className="absolute inset-x-0 top-[calc(100%+4px)] z-30 max-h-[230px] overflow-auto rounded-[9px] border border-line bg-card p-1 shadow-[0_12px_28px_-18px_rgba(20,24,26,0.5)]"
    >
      {items.map((item, index) => (
        <li
          key={index}
          role="option"
          aria-selected={index === highlighted}
          onMouseDown={(event) => {
            event.preventDefault();
            onPick(item);
          }}
          onMouseEnter={() => onHover(index)}
          className={`cursor-pointer rounded-md px-2.5 py-2 text-[13.5px] leading-[1.35] ${
            index === highlighted ? "bg-petrol-soft" : ""
          }`}
        >
          {renderItem(item)}
        </li>
      ))}
      {footer ? (
        <li
          aria-hidden="true"
          className="mt-0.5 border-t border-line px-2.5 py-1.5 font-mono text-[10px] text-muted"
        >
          {footer}
        </li>
      ) : null}
    </ul>
  );
}
