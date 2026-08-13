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
  const [fetched, setFetched] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  // The query the user dismissed the list on, rather than a boolean that an
  // effect would have to reset — deriving avoids a setState-in-effect cascade.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  const trimmed = query.trim();
  const active = enabled && closedFor !== trimmed && trimmed.length >= minChars;
  const items = active ? fetched : [];

  useEffect(() => {
    if (!active) return;

    const abort = new AbortController();
    controller.current = abort;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await source.search(trimmed, abort.signal);
        if (abort.signal.aborted) return;
        setFetched(found);
        setHighlighted(-1);
      } catch {
        if (!abort.signal.aborted) setFetched([]);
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

  /**
   * Dismisses the list. Pass the value the field will hold next when closing
   * because the user picked something — otherwise the list reopens the moment
   * the new value differs from the dismissed one.
   */
  const close = useCallback(
    (forValue?: string) => {
      controller.current?.abort();
      setClosedFor((forValue ?? trimmed).trim());
      setHighlighted(-1);
      setLoading(false);
    },
    [trimmed],
  );

  const open = useCallback(() => setClosedFor(null), []);

  return { items, loading, highlighted, setHighlighted, moveHighlight, close, open };
}
