import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSuggestions, type SuggestionSource } from "@/components/ui/useSuggestions";

type Row = { id: string };

function sourceOf(rows: Row[], delayMs = 0): SuggestionSource<Row> & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    async search(query, signal) {
      calls.push(query);
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      if (signal.aborted) throw new DOMException("aborted", "AbortError");
      return rows.filter((row) => row.id.startsWith(query));
    },
  };
}

beforeEach(() => vi.useRealTimers());

describe("useSuggestions", () => {
  it("returns nothing until the query reaches the minimum length", async () => {
    const source = sourceOf([{ id: "ana" }]);
    const { result } = renderHook(() => useSuggestions(source, "a", { debounceMs: 0 }));
    await waitFor(() => expect(result.current.items).toEqual([]));
    expect(source.calls).toEqual([]);
  });

  it("queries the source once the query is long enough", async () => {
    const source = sourceOf([{ id: "ana" }, { id: "bruno" }]);
    const { result } = renderHook(() => useSuggestions(source, "an", { debounceMs: 0 }));
    await waitFor(() => expect(result.current.items).toEqual([{ id: "ana" }]));
  });

  it("debounces rapid typing into a single query", async () => {
    vi.useFakeTimers();
    const source = sourceOf([{ id: "ana" }]);
    const { rerender } = renderHook(
      ({ query }) => useSuggestions(source, query, { debounceMs: 250 }),
      { initialProps: { query: "an" } },
    );
    rerender({ query: "ana" });
    rerender({ query: "anas" });
    await act(async () => {
      vi.advanceTimersByTime(300);
    });
    expect(source.calls).toEqual(["anas"]);
  });

  it("does not query while disabled", async () => {
    const source = sourceOf([{ id: "ana" }]);
    renderHook(() => useSuggestions(source, "ana", { debounceMs: 0, enabled: false }));
    await new Promise((r) => setTimeout(r, 20));
    expect(source.calls).toEqual([]);
  });

  it("moves the highlight, wrapping at both ends", async () => {
    const source = sourceOf([{ id: "a1" }, { id: "a2" }]);
    const { result } = renderHook(() =>
      useSuggestions(source, "a", { minChars: 1, debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.items).toHaveLength(2));

    expect(result.current.highlighted).toBe(-1);
    act(() => result.current.moveHighlight(1));
    expect(result.current.highlighted).toBe(0);
    act(() => result.current.moveHighlight(1));
    expect(result.current.highlighted).toBe(1);
    act(() => result.current.moveHighlight(1));
    expect(result.current.highlighted).toBe(0);
    act(() => result.current.moveHighlight(-1));
    expect(result.current.highlighted).toBe(1);
  });

  it("clears items and highlight when closed", async () => {
    const source = sourceOf([{ id: "a1" }]);
    const { result } = renderHook(() =>
      useSuggestions(source, "a", { minChars: 1, debounceMs: 0 }),
    );
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    act(() => result.current.close());
    expect(result.current.items).toEqual([]);
    expect(result.current.highlighted).toBe(-1);
  });

  it("surfaces no items when the source rejects", async () => {
    const failing: SuggestionSource<Row> = {
      search: () => Promise.reject(new Error("network down")),
    };
    const { result } = renderHook(() => useSuggestions(failing, "ana", { debounceMs: 0 }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual([]);
  });
});
