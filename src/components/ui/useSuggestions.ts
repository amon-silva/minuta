"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface SuggestionSource<T> {
  search(query: string, signal: AbortSignal): Promise<T[]>;
}

type Options = {
  minChars?: number;
  debounceMs?: number;
  enabled?: boolean;
};

export function useSuggestions<T>(
  source: SuggestionSource<T>,
  query: string,
  { minChars = 2, debounceMs = 250, enabled = true }: Options = {},
) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [closed, setClosed] = useState(false);
  const controller = useRef<AbortController | null>(null);

  const trimmed = query.trim();
  const active = enabled && !closed && trimmed.length >= minChars;

  useEffect(() => setClosed(false), [trimmed]);

  useEffect(() => {
    controller.current?.abort();

    if (!active) {
      setItems([]);
      setHighlighted(-1);
      setLoading(false);
      return;
    }

    const abort = new AbortController();
    controller.current = abort;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const found = await source.search(trimmed, abort.signal);
        if (abort.signal.aborted) return;
        setItems(found);
        setHighlighted(-1);
      } catch {
        if (!abort.signal.aborted) setItems([]);
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [source, trimmed, active, debounceMs]);

  const moveHighlight = useCallback(
    (delta: number) => {
      setHighlighted((current) => {
        if (items.length === 0) return -1;
        const next = current + delta;
        if (next < 0) return items.length - 1;
        return next % items.length;
      });
    },
    [items.length],
  );

  const close = useCallback(() => {
    controller.current?.abort();
    setClosed(true);
    setItems([]);
    setHighlighted(-1);
    setLoading(false);
  }, []);

  const open = useCallback(() => setClosed(false), []);

  return { items, loading, highlighted, setHighlighted, moveHighlight, close, open };
}
