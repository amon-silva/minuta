"use client";

import type { KeyboardEvent } from "react";
import type { Participant } from "@/features/meeting/model/types";

type Props = {
  participant: Participant;
  removeLabel: string;
  onRemove: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLLIElement>) => void;
  innerRef: (node: HTMLLIElement | null) => void;
};

export function ParticipantTag({
  participant,
  removeLabel,
  onRemove,
  onKeyDown,
  innerRef,
}: Props) {
  return (
    <li
      ref={innerRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      title={participant.email}
      className="flex items-center gap-1.5 rounded-full border border-line bg-petrol-soft py-1 pl-3 pr-1 text-[13px] text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-petrol"
    >
      <span className="max-w-[22ch] truncate">{participant.name}</span>
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        tabIndex={-1}
        className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent font-mono text-[13px] leading-none text-muted hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
      >
        ×
      </button>
    </li>
  );
}
