"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Field } from "@/components/ui/Field";
import { SuggestionList } from "@/components/ui/SuggestionList";
import { useSuggestions } from "@/components/ui/useSuggestions";
import type { Participant } from "@/features/meeting/model/types";
import { containsSeparator, isDuplicate, parseParticipants } from "./parse-participants";
import {
  localHistorySource,
  rememberParticipants,
  type ParticipantSource,
} from "./participant-source";
import { ParticipantTag } from "./ParticipantTag";

type Props = {
  participants: Participant[];
  onAdd: (list: Participant[]) => void;
  onRemove: (id: string) => void;
  source?: ParticipantSource;
};

export function ParticipantField({
  participants,
  onAdd,
  onRemove,
  source = localHistorySource,
}: Props) {
  const t = useTranslations("participants");
  const inputId = useId();
  const listboxId = useId();

  const [query, setQuery] = useState("");
  const [announcement, setAnnouncement] = useState("");

  const inputRef = useRef<HTMLInputElement>(null);
  const tagRefs = useRef<(HTMLLIElement | null)[]>([]);
  const pendingFocus = useRef<number | null>(null);

  const { items, highlighted, setHighlighted, moveHighlight, close } = useSuggestions(
    source,
    query,
  );

  // Focus can only move after the parent re-renders with the shorter list, so it
  // is restored here rather than synchronously inside remove(). Held in a ref so
  // clearing it does not trigger another render.
  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    const node = tagRefs.current[Math.min(target, participants.length - 1)];
    if (participants.length > 0 && node) node.focus();
    else inputRef.current?.focus();
  }, [participants.length]);

  function commit(text: string) {
    const additions = parseParticipants(text, participants);
    setQuery("");
    close();
    if (additions.length === 0) return;
    onAdd(additions);
    rememberParticipants(additions);
  }

  function pick(person: Participant) {
    const candidate: Participant = { ...person, id: crypto.randomUUID() };
    setQuery("");
    close();
    if (isDuplicate(candidate, participants)) return;
    onAdd([candidate]);
    rememberParticipants([candidate]);
  }

  function remove(index: number) {
    const person = participants[index];
    if (!person) return;
    pendingFocus.current = index;
    onRemove(person.id);
    setAnnouncement(t("removed", { name: person.name }));
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "," || event.key === ";") {
      event.preventDefault();
      commit(query);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (highlighted >= 0 && items[highlighted]) pick(items[highlighted]);
      else commit(query);
      return;
    }
    if (event.key === "Backspace" && query === "" && participants.length > 0) {
      event.preventDefault();
      tagRefs.current[participants.length - 1]?.focus();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
      return;
    }
    if (event.key === "Escape") close();
  }

  function onTagKeyDown(event: KeyboardEvent<HTMLLIElement>, index: number) {
    if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      remove(index);
      return;
    }
    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      tagRefs.current[index - 1]?.focus();
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      if (index < participants.length - 1) tagRefs.current[index + 1]?.focus();
      else inputRef.current?.focus();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      inputRef.current?.focus();
    }
  }

  return (
    <Field label={t("label")} htmlFor={inputId} className="col-span-full">
      <div className="relative">
        <div className="flex flex-wrap items-center gap-1.5">
          {participants.length > 0 ? (
            // display:contents lets the chips join the parent flex row while the
            // explicit role keeps list semantics that some browsers otherwise drop.
            <ul role="list" className="contents">
              {participants.map((person, index) => (
                <ParticipantTag
                  key={person.id}
                  participant={person}
                  removeLabel={t("remove", { name: person.name })}
                  onRemove={() => remove(index)}
                  onKeyDown={(event) => onTagKeyDown(event, index)}
                  innerRef={(node) => {
                    tagRefs.current[index] = node;
                  }}
                />
              ))}
            </ul>
          ) : null}

          <input
            id={inputId}
            ref={inputRef}
            value={query}
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={listboxId}
            aria-autocomplete="list"
            autoComplete="off"
            placeholder={t("placeholder")}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            onBlur={() => commit(query)}
            onPaste={(event) => {
              const pasted = event.clipboardData.getData("text");
              if (!containsSeparator(pasted)) return;
              event.preventDefault();
              commit(`${query}${pasted}`);
            }}
            className="min-w-[12ch] flex-1 border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none"
          />
        </div>

        <SuggestionList
          id={listboxId}
          items={items}
          highlighted={highlighted}
          label={t("label")}
          footer={t("recent")}
          onHover={setHighlighted}
          onPick={pick}
          renderItem={(person) => (
            <>
              {person.name}
              {person.email ? (
                <span className="block font-mono text-[10.5px] text-muted">{person.email}</span>
              ) : null}
            </>
          )}
        />
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </Field>
  );
}
