# Ata de Reunião Rewrite Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite the single-file `index.html` meeting agenda/minutes editor as a Next.js + React + Tailwind application with removable participant tag chips, a persisted draft, and pt-BR/en-US localization, losing no existing capability.

**Architecture:** Feature-sliced under `src/features/`, with all domain logic in pure `.ts` modules (time math, ribbon geometry, participant parsing, document generation) that components merely render. A single Zustand store holds the draft and persists it to `localStorage` behind Zod validation. No backend, no API routes, no environment variables.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Zustand 5, Zod 4, next-intl 4, dnd-kit, Vitest 4, React Testing Library 16.

## Global Constraints

- **No GCP, no OAuth, no API keys, no environment variables.** Any task requiring them is out of scope.
- **Dependency floors** (verified compatible 2026-08-12): `next@16.3.0`, `react@19.2.8`, `react-dom@19.2.8`, `tailwindcss@4.3.3`, `@tailwindcss/postcss@4.3.3`, `zustand@5.0.14`, `zod@4.4.3`, `next-intl@4.13.6`, `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `vitest@4.1.10`, `@testing-library/react@16.3.2`, `@testing-library/user-event@14.6.4`, `@testing-library/jest-dom@^6`, `jsdom@30.0.1`, `@vitejs/plugin-react@6.0.5`, `vite-tsconfig-paths@6.1.1`. Accept whatever TypeScript version `create-next-app` installs; do not force an upgrade.
- **Code identifiers are English. All user-facing strings are localized** via next-intl — never hardcode Portuguese or English text in a component.
- **Default locale is `pt-BR`, served unprefixed** (`/`). `en-US` is served at `/en-US`.
- **Localization reaches generated output**, not just the UI: the exported document and calendar link emit headings and dates in the active locale.
- **Pure modules must not import React, next-intl, or any browser API.** They receive strings and locale as arguments. This is what makes them testable.
- **Every commit must leave `npm test` and `npm run build` passing.**
- Import alias is `@/` → `src/`.

---

## File Structure

| File | Responsibility |
|---|---|
| `legacy/index.html` | The original app, kept as the behavior-parity reference. Deleted in Task 18. |
| `src/app/[locale]/layout.tsx` | Locale provider, fonts, `<html lang>`. |
| `src/app/[locale]/page.tsx` | Composition only — assembles the feature sections. |
| `src/app/globals.css` | Tailwind import and the `@theme` design tokens. |
| `src/middleware.ts` | next-intl locale routing. |
| `src/i18n/routing.ts` | Locale list, default locale, prefix strategy. |
| `src/i18n/request.ts` | Per-request message loading. |
| `src/i18n/messages/pt-BR.json`, `en-US.json` | All UI and document strings. |
| `src/features/meeting/model/types.ts` | `Meeting`, `MeetingMeta`, `AgendaItem`, `ActionItem`, `Participant`. |
| `src/features/meeting/model/schema.ts` | Zod schemas guarding `localStorage` rehydration. |
| `src/features/meeting/model/time.ts` | Minute/HH:MM conversion, schedule computation, totals. |
| `src/features/meeting/model/store.ts` | Zustand store + `persist`. |
| `src/features/meeting/MeetingMetaCard.tsx` | Subject, date, start, target, link fields. |
| `src/features/meeting/agenda/AgendaList.tsx` | dnd-kit context and ordering. |
| `src/features/meeting/agenda/AgendaItemRow.tsx` | One agenda row. |
| `src/features/meeting/agenda/MinutesStepper.tsx` | ±5 minute control. |
| `src/features/meeting/ribbon/ribbon-math.ts` | `buildRibbon()` — pure geometry. |
| `src/features/meeting/ribbon/TimeRibbon.tsx` | Renders segments and the target line. |
| `src/features/meeting/ribbon/RibbonTooltip.tsx` | Hover tooltip. |
| `src/features/meeting/actions/ActionList.tsx`, `ActionRow.tsx` | Action items. |
| `src/features/participants/parse-participants.ts` | Pure token → `Participant` parsing and deduplication. |
| `src/features/participants/participant-source.ts` | `ParticipantSource` interface + `localHistorySource`. |
| `src/features/participants/ParticipantField.tsx` | The tag input. |
| `src/features/participants/ParticipantTag.tsx` | One chip. |
| `src/features/location/geocoding.ts` | Photon adapter behind `SuggestionSource`. |
| `src/features/location/LocationField.tsx`, `MapPreview.tsx` | Location input and map embed. |
| `src/features/export/minutes-document.ts` | Pure `Meeting` → HTML. |
| `src/features/export/calendar-link.ts` | Pure `Meeting` → Google Calendar URL. |
| `src/features/export/ExportBar.tsx` | Copy, download, print, calendar. |
| `src/components/ui/useSuggestions.ts` | Debounced, abortable suggestion fetching. |
| `src/components/ui/SuggestionList.tsx` | Shared listbox presentation. |
| `src/components/ui/{Button,Card,Field,Toast}.tsx` | Primitives. |

**Note on one refinement to the spec:** the spec named a single `Autocomplete` primitive. Splitting it into `useSuggestions` (behavior) + `SuggestionList` (presentation) is necessary because `ParticipantField` needs suggestion behavior while owning its own input — a tag input cannot delegate its input element to a combobox component. `LocationField` composes the same two pieces. Same shared logic, correct boundary.

---

### Task 1: Scaffold the application

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `vitest.setup.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`
- Create: `src/lib/smoke.ts`, `tests/smoke.test.ts`
- Move: `index.html` → `legacy/index.html`

**Interfaces:**
- Consumes: nothing.
- Produces: a working `npm run dev`, `npm run build`, and `npm test`; the `@/` alias; the Tailwind token layer every later component uses.

- [ ] **Step 1: Preserve the original as the parity reference**

```bash
mkdir -p legacy
git mv index.html legacy/index.html
```

- [ ] **Step 2: Scaffold Next.js into the existing directory**

```bash
npx create-next-app@16.3.0 . --typescript --tailwind --app --src-dir --import-alias "@/*" --eslint --yes
```

If it refuses because the directory is non-empty, scaffold into a temp directory and sync
it in. **Use `rsync` with these exclusions, not `cp -r`** — the scaffold creates its own
`.git/`, and copying it over yours destroys the repository history:

```bash
npx create-next-app@16.3.0 /tmp/ata-scaffold --typescript --tailwind --app --src-dir --import-alias "@/*" --eslint --yes
rsync -a --exclude='.git' --exclude='node_modules' /tmp/ata-scaffold/ .
rm -rf /tmp/ata-scaffold
npm install
```

Next 16.3 uses Turbopack as its stable default and no longer accepts `--no-turbopack`.

- [ ] **Step 3: Install the remaining dependencies**

```bash
npm install zustand@5.0.14 zod@4.4.3 next-intl@4.13.6 @dnd-kit/core@6.3.1 @dnd-kit/sortable@10.0.0
npm install -D vitest@4.1.10 @vitejs/plugin-react@6.0.5 vite-tsconfig-paths@6.1.1 jsdom@30.0.1 \
  @testing-library/react@16.3.2 @testing-library/user-event@14.6.4 @testing-library/jest-dom@^6
```

- [ ] **Step 4: Configure Vitest**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
  },
});
```

Create `vitest.setup.ts`:

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup());
```

Add to `package.json` scripts:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 5: Write the failing smoke test**

Create `tests/smoke.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { appName } from "@/lib/smoke";

describe("scaffold", () => {
  it("resolves modules through the @/ alias", () => {
    expect(appName()).toBe("ata-reuniao");
  });
});
```

- [ ] **Step 6: Run it and confirm it fails**

Run: `npm test`
Expected: FAIL — cannot resolve `@/lib/smoke`.

- [ ] **Step 7: Make it pass**

Create `src/lib/smoke.ts`:

```ts
export function appName(): string {
  return "ata-reuniao";
}
```

- [ ] **Step 8: Establish the design tokens**

Replace `src/app/globals.css` entirely. These values are copied from `legacy/index.html:9-23`; the dark palette is new.

```css
@import "tailwindcss";

@theme {
  --font-display: "Bricolage Grotesque", system-ui, sans-serif;
  --font-body: "IBM Plex Sans", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, monospace;

  --color-paper: #f3f4f1;
  --color-card: #ffffff;
  --color-ink: #14181a;
  --color-muted: #6b7570;
  --color-line: #dde0da;
  --color-petrol: #124e4a;
  --color-petrol-soft: #e4edea;
  --color-alert: #a83a32;
  --color-amber: #c68a12;

  --radius-card: 10px;
}

@layer base {
  :root {
    color-scheme: light;
  }
  html.dark {
    color-scheme: dark;
    --color-paper: #101413;
    --color-card: #171d1c;
    --color-ink: #eef1ee;
    --color-muted: #9aa6a2;
    --color-line: #2a3331;
    --color-petrol: #8fc7b9;
    --color-petrol-soft: #1d2b28;
    --color-alert: #e08078;
  }
  body {
    background-color: var(--color-paper);
    color: var(--color-ink);
    font-family: var(--font-body);
    font-size: 15px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
    }
  }
}
```

- [ ] **Step 9: Verify everything runs**

Run: `npm test && npm run build`
Expected: test PASSES, build succeeds.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with Tailwind tokens and Vitest

Moves the original single-file app to legacy/ as the parity reference."
```

---

### Task 2: Domain types, schema, and time math

**Files:**
- Create: `src/features/meeting/model/types.ts`, `src/features/meeting/model/schema.ts`, `src/features/meeting/model/time.ts`
- Test: `tests/meeting/time.test.ts`, `tests/meeting/schema.test.ts`
- Delete: `src/lib/smoke.ts`, `tests/smoke.test.ts`

**Interfaces:**
- Consumes: the `@/` alias and Vitest from Task 1.
- Produces:
  - `Participant = { id: string; name: string; email?: string }`
  - `AgendaItem = { id: string; title: string; owner: string; minutes: number; note: string }`
  - `ActionItem = { id: string; description: string; owner: string; dueDate: string }`
  - `MeetingMeta = { subject, date, startTime, targetMinutes, location, link }`
  - `Meeting = { meta, participants, agenda, actions }`
  - `minutesToHHMM(minutesOfDay: number): string`
  - `hhmmToMinutes(value: string): number`
  - `totalMinutes(agenda: AgendaItem[]): number`
  - `scheduleFor(agenda: AgendaItem[], startTime: string): { start: number; end: number }[]`
  - `meetingSchema` (Zod), `parseStoredMeeting(value: unknown): Meeting | null`

- [ ] **Step 1: Write the failing time tests**

Create `tests/meeting/time.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  hhmmToMinutes,
  minutesToHHMM,
  scheduleFor,
  totalMinutes,
} from "@/features/meeting/model/time";
import type { AgendaItem } from "@/features/meeting/model/types";

const item = (minutes: number): AgendaItem => ({
  id: crypto.randomUUID(),
  title: "",
  owner: "",
  minutes,
  note: "",
});

describe("minutesToHHMM", () => {
  it("pads hours and minutes", () => {
    expect(minutesToHHMM(9 * 60)).toBe("09:00");
    expect(minutesToHHMM(9 * 60 + 5)).toBe("09:05");
  });

  it("wraps past midnight", () => {
    expect(minutesToHHMM(1440)).toBe("00:00");
    expect(minutesToHHMM(1440 + 90)).toBe("01:30");
  });

  it("wraps negative values", () => {
    expect(minutesToHHMM(-30)).toBe("23:30");
  });
});

describe("hhmmToMinutes", () => {
  it("parses a valid time", () => {
    expect(hhmmToMinutes("14:45")).toBe(14 * 60 + 45);
  });

  it("falls back to 09:00 for unparseable input", () => {
    expect(hhmmToMinutes("")).toBe(540);
    expect(hhmmToMinutes("nonsense")).toBe(540);
    expect(hhmmToMinutes("25:00")).toBe(540);
    expect(hhmmToMinutes("10:75")).toBe(540);
  });
});

describe("totalMinutes", () => {
  it("sums item minutes", () => {
    expect(totalMinutes([item(10), item(15), item(5)])).toBe(30);
  });

  it("treats negative and NaN minutes as zero", () => {
    expect(totalMinutes([item(10), item(-5), item(Number.NaN)])).toBe(10);
  });

  it("is zero for an empty agenda", () => {
    expect(totalMinutes([])).toBe(0);
  });
});

describe("scheduleFor", () => {
  it("chains start and end times from the meeting start", () => {
    expect(scheduleFor([item(10), item(15)], "09:00")).toEqual([
      { start: 540, end: 550 },
      { start: 550, end: 565 },
    ]);
  });

  it("gives zero-minute items an empty span rather than skipping them", () => {
    expect(scheduleFor([item(0), item(10)], "09:00")).toEqual([
      { start: 540, end: 540 },
      { start: 540, end: 550 },
    ]);
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/meeting/time.test.ts`
Expected: FAIL — module `@/features/meeting/model/time` not found.

- [ ] **Step 3: Write the types**

Create `src/features/meeting/model/types.ts`:

```ts
export type Participant = {
  id: string;
  name: string;
  email?: string;
};

export type AgendaItem = {
  id: string;
  title: string;
  owner: string;
  minutes: number;
  note: string;
};

export type ActionItem = {
  id: string;
  description: string;
  owner: string;
  dueDate: string;
};

export type MeetingMeta = {
  subject: string;
  /** ISO yyyy-mm-dd */
  date: string;
  /** HH:mm */
  startTime: string;
  targetMinutes: number;
  location: string;
  link: string;
};

export type Meeting = {
  meta: MeetingMeta;
  participants: Participant[];
  agenda: AgendaItem[];
  actions: ActionItem[];
};
```

- [ ] **Step 4: Write the time module**

Create `src/features/meeting/model/time.ts`:

```ts
import type { AgendaItem } from "./types";

export const DEFAULT_START_MINUTES = 9 * 60;
const MINUTES_PER_DAY = 1440;

export function minutesToHHMM(minutesOfDay: number): string {
  const wrapped = ((minutesOfDay % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hours = Math.floor(wrapped / 60);
  const minutes = wrapped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function hhmmToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return DEFAULT_START_MINUTES;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return DEFAULT_START_MINUTES;
  return hours * 60 + minutes;
}

function safeMinutes(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function totalMinutes(agenda: AgendaItem[]): number {
  return agenda.reduce((sum, item) => sum + safeMinutes(item.minutes), 0);
}

export function scheduleFor(
  agenda: AgendaItem[],
  startTime: string,
): { start: number; end: number }[] {
  let cursor = hhmmToMinutes(startTime);
  return agenda.map((item) => {
    const start = cursor;
    cursor += safeMinutes(item.minutes);
    return { start, end: cursor };
  });
}
```

- [ ] **Step 5: Run and confirm the time tests pass**

Run: `npx vitest run tests/meeting/time.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 6: Write the failing schema tests**

Create `tests/meeting/schema.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { emptyMeeting, parseStoredMeeting } from "@/features/meeting/model/schema";

describe("parseStoredMeeting", () => {
  it("accepts a well-formed meeting", () => {
    const meeting = emptyMeeting();
    expect(parseStoredMeeting(meeting)).toEqual(meeting);
  });

  it("rejects a meeting missing required fields", () => {
    expect(parseStoredMeeting({ meta: { subject: "x" } })).toBeNull();
  });

  it("rejects values of the wrong shape", () => {
    expect(parseStoredMeeting(null)).toBeNull();
    expect(parseStoredMeeting("draft")).toBeNull();
    expect(parseStoredMeeting({ ...emptyMeeting(), agenda: "nope" })).toBeNull();
  });

  it("rejects an agenda item with non-numeric minutes", () => {
    const broken = emptyMeeting();
    const corrupted = {
      ...broken,
      agenda: [{ id: "a", title: "", owner: "", minutes: "ten", note: "" }],
    };
    expect(parseStoredMeeting(corrupted)).toBeNull();
  });
});
```

- [ ] **Step 7: Run and confirm failure**

Run: `npx vitest run tests/meeting/schema.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 8: Write the schema**

Create `src/features/meeting/model/schema.ts`:

```ts
import { z } from "zod";
import type { Meeting } from "./types";

const participantSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().optional(),
});

const agendaItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  owner: z.string(),
  minutes: z.number(),
  note: z.string(),
});

const actionItemSchema = z.object({
  id: z.string(),
  description: z.string(),
  owner: z.string(),
  dueDate: z.string(),
});

const metaSchema = z.object({
  subject: z.string(),
  date: z.string(),
  startTime: z.string(),
  targetMinutes: z.number(),
  location: z.string(),
  link: z.string(),
});

export const meetingSchema = z.object({
  meta: metaSchema,
  participants: z.array(participantSchema),
  agenda: z.array(agendaItemSchema),
  actions: z.array(actionItemSchema),
});

export function emptyMeeting(): Meeting {
  return {
    meta: {
      subject: "",
      date: "",
      startTime: "09:00",
      targetMinutes: 30,
      location: "",
      link: "",
    },
    participants: [],
    agenda: [],
    actions: [],
  };
}

/** Returns null when the stored draft is stale or corrupt, so the app starts clean. */
export function parseStoredMeeting(value: unknown): Meeting | null {
  const result = meetingSchema.safeParse(value);
  return result.success ? result.data : null;
}
```

- [ ] **Step 9: Run the full suite**

Run: `npm test`
Expected: PASS.

- [ ] **Step 10: Remove the scaffold placeholder**

```bash
rm src/lib/smoke.ts tests/smoke.test.ts
npm test
```

Expected: PASS — the smoke test has served its purpose and the real tests replace it.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: add meeting domain types, Zod schema, and time math"
```

---

### Task 3: Ribbon geometry

**Files:**
- Create: `src/features/meeting/ribbon/ribbon-math.ts`
- Test: `tests/meeting/ribbon-math.test.ts`

**Interfaces:**
- Consumes: `AgendaItem` and `time.ts` from Task 2.
- Produces:
  - `RIBBON_COLORS: readonly string[]`
  - `type Segment = { id, label, minutes, ratio, start, end, overTarget, color }`
  - `type RibbonModel = { segments: Segment[], total: number, scale: number, targetRatio: number | null, slack: number }`
  - `buildRibbon(agenda: AgendaItem[], options: { startTime: string; targetMinutes: number; fallbackLabel: (index: number) => string }): RibbonModel`

Behavior is ported from `legacy/index.html:519-559`: the scale is `max(total, target)`; items of zero or fewer minutes produce no segment; a segment is `overTarget` when the minutes accumulated *before* it already reach the target; the target line appears only when the target is below the total.

- [ ] **Step 1: Write the failing tests**

Create `tests/meeting/ribbon-math.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildRibbon } from "@/features/meeting/ribbon/ribbon-math";
import type { AgendaItem } from "@/features/meeting/model/types";

const item = (id: string, minutes: number, title = ""): AgendaItem => ({
  id,
  title,
  owner: "",
  minutes,
  note: "",
});

const options = {
  startTime: "09:00",
  targetMinutes: 30,
  fallbackLabel: (index: number) => `Item ${index + 1}`,
};

describe("buildRibbon", () => {
  it("sizes segments against the total when the total fills the target", () => {
    const model = buildRibbon([item("a", 10), item("b", 20)], options);
    expect(model.total).toBe(30);
    expect(model.scale).toBe(30);
    expect(model.segments.map((s) => s.ratio)).toEqual([1 / 3, 2 / 3]);
  });

  it("scales against the target when the agenda is shorter than it", () => {
    const model = buildRibbon([item("a", 10)], options);
    expect(model.scale).toBe(30);
    expect(model.segments[0].ratio).toBeCloseTo(1 / 3);
    expect(model.slack).toBe(20);
  });

  it("omits items with zero or negative minutes", () => {
    const model = buildRibbon([item("a", 0), item("b", 10), item("c", -5)], options);
    expect(model.segments.map((s) => s.id)).toEqual(["b"]);
  });

  it("marks segments that begin at or past the target as over", () => {
    const model = buildRibbon([item("a", 30), item("b", 10)], options);
    expect(model.segments.map((s) => s.overTarget)).toEqual([false, true]);
  });

  it("positions the target line only when the agenda overruns", () => {
    expect(buildRibbon([item("a", 10)], options).targetRatio).toBeNull();
    const over = buildRibbon([item("a", 60)], options);
    expect(over.targetRatio).toBeCloseTo(0.5);
    expect(over.slack).toBe(-30);
  });

  it("computes clock times for each segment", () => {
    const model = buildRibbon([item("a", 10), item("b", 20)], options);
    expect(model.segments[0]).toMatchObject({ start: "09:00", end: "09:10" });
    expect(model.segments[1]).toMatchObject({ start: "09:10", end: "09:30" });
  });

  it("labels untitled items with the supplied fallback and keeps titles otherwise", () => {
    const model = buildRibbon([item("a", 5), item("b", 5, "Orçamento")], options);
    expect(model.segments.map((s) => s.label)).toEqual(["Item 1", "Orçamento"]);
  });

  it("returns an empty model for an empty agenda", () => {
    const model = buildRibbon([], options);
    expect(model.segments).toEqual([]);
    expect(model.total).toBe(0);
    expect(model.scale).toBe(30);
  });

  it("assigns colours cyclically by agenda position", () => {
    const many = Array.from({ length: 8 }, (_, i) => item(`i${i}`, 5));
    const model = buildRibbon(many, options);
    expect(model.segments[0].color).toBe(model.segments[6].color);
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/meeting/ribbon-math.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/features/meeting/ribbon/ribbon-math.ts`:

```ts
import { hhmmToMinutes, minutesToHHMM, totalMinutes } from "../model/time";
import type { AgendaItem } from "../model/types";

export const RIBBON_COLORS = [
  "#124E4A",
  "#1D6B63",
  "#2E8A7C",
  "#4FA294",
  "#7CBBAE",
  "#A8D2C8",
] as const;

export type Segment = {
  id: string;
  label: string;
  owner: string;
  minutes: number;
  /** Share of the ribbon width, 0..1. */
  ratio: number;
  start: string;
  end: string;
  overTarget: boolean;
  color: string;
};

export type RibbonModel = {
  segments: Segment[];
  total: number;
  scale: number;
  /** Position of the target marker, or null when the agenda fits the target. */
  targetRatio: number | null;
  /** Minutes remaining against the target; negative when overrunning. */
  slack: number;
  end: string;
};

type Options = {
  startTime: string;
  targetMinutes: number;
  fallbackLabel: (index: number) => string;
};

export function buildRibbon(agenda: AgendaItem[], options: Options): RibbonModel {
  const target = Math.max(1, options.targetMinutes || 0);
  const total = totalMinutes(agenda);
  const scale = Math.max(total, target);
  const startMinutes = hhmmToMinutes(options.startTime);

  const segments: Segment[] = [];
  let elapsed = 0;

  agenda.forEach((item, index) => {
    const minutes = Number.isFinite(item.minutes) ? item.minutes : 0;
    if (minutes <= 0) return;
    segments.push({
      id: item.id,
      label: item.title.trim() || options.fallbackLabel(index),
      owner: item.owner,
      minutes,
      ratio: minutes / scale,
      start: minutesToHHMM(startMinutes + elapsed),
      end: minutesToHHMM(startMinutes + elapsed + minutes),
      overTarget: elapsed >= target,
      color: RIBBON_COLORS[index % RIBBON_COLORS.length],
    });
    elapsed += minutes;
  });

  return {
    segments,
    total,
    scale,
    targetRatio: target < total ? target / scale : null,
    slack: target - total,
    end: minutesToHHMM(startMinutes + total),
  };
}
```

- [ ] **Step 4: Run and confirm the tests pass**

Run: `npx vitest run tests/meeting/ribbon-math.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add pure ribbon geometry with target and overrun handling"
```

---

### Task 4: Participant parsing

**Files:**
- Create: `src/features/participants/parse-participants.ts`
- Test: `tests/participants/parse-participants.test.ts`

**Interfaces:**
- Consumes: `Participant` from Task 2.
- Produces:
  - `PARTICIPANT_SEPARATORS: RegExp`
  - `normalizeName(name: string): string`
  - `parseToken(token: string): Participant | null`
  - `isDuplicate(candidate: Participant, existing: Participant[]): boolean`
  - `parseParticipants(text: string, existing: Participant[]): Participant[]` — returns only the *new* participants to append, already deduplicated against `existing` and against each other.
  - `containsSeparator(text: string): boolean`

Deduplication is case- and accent-insensitive on the name, and additionally matches on email when both sides have one. `José` and `jose` are the same person; this matters in pt-BR.

- [ ] **Step 1: Write the failing tests**

Create `tests/participants/parse-participants.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  containsSeparator,
  isDuplicate,
  normalizeName,
  parseParticipants,
  parseToken,
} from "@/features/participants/parse-participants";
import type { Participant } from "@/features/meeting/model/types";

const person = (name: string, email?: string): Participant => ({
  id: crypto.randomUUID(),
  name,
  ...(email ? { email } : {}),
});

describe("normalizeName", () => {
  it("strips case, accents, and surrounding space", () => {
    expect(normalizeName("  José  ")).toBe("jose");
    expect(normalizeName("ANA SOUZA")).toBe("ana souza");
    expect(normalizeName("Conceição")).toBe("conceicao");
  });
});

describe("parseToken", () => {
  it("reads a bare name, attaching no email", () => {
    // toMatchObject would demand the key exist; a bare name omits it entirely.
    const parsed = parseToken("Ana Souza")!;
    expect(parsed.name).toBe("Ana Souza");
    expect(parsed.email).toBeUndefined();
  });

  it("reads a name with an angle-bracketed address", () => {
    expect(parseToken("Ana Souza <ana@x.com>")).toMatchObject({
      name: "Ana Souza",
      email: "ana@x.com",
    });
  });

  it("uses a bare address as both name and email", () => {
    expect(parseToken("ana@x.com")).toMatchObject({ name: "ana@x.com", email: "ana@x.com" });
  });

  it("falls back to the address when the display name is empty", () => {
    expect(parseToken("<ana@x.com>")).toMatchObject({ name: "ana@x.com", email: "ana@x.com" });
  });

  it("trims surrounding whitespace", () => {
    expect(parseToken("   Bruno   ")).toMatchObject({ name: "Bruno" });
  });

  it("rejects empty and whitespace-only tokens", () => {
    expect(parseToken("")).toBeNull();
    expect(parseToken("    ")).toBeNull();
  });

  it("assigns a distinct id to each participant", () => {
    expect(parseToken("Ana")!.id).not.toBe(parseToken("Ana")!.id);
  });
});

describe("isDuplicate", () => {
  it("matches on the normalized name", () => {
    expect(isDuplicate(person("jose"), [person("José")])).toBe(true);
  });

  it("matches on email even when the display names differ", () => {
    expect(isDuplicate(person("A. Souza", "ana@x.com"), [person("Ana", "ANA@x.com")])).toBe(true);
  });

  it("does not match distinct people", () => {
    expect(isDuplicate(person("Bruno"), [person("Ana")])).toBe(false);
  });
});

describe("parseParticipants", () => {
  it("splits on commas, semicolons, newlines, and tabs", () => {
    const parsed = parseParticipants("Ana, Bruno; Carla\nDiego\tElena", []);
    expect(parsed.map((p) => p.name)).toEqual(["Ana", "Bruno", "Carla", "Diego", "Elena"]);
  });

  it("drops empty segments from doubled separators", () => {
    expect(parseParticipants("Ana,,;  ;Bruno", []).map((p) => p.name)).toEqual(["Ana", "Bruno"]);
  });

  it("excludes people already present", () => {
    expect(parseParticipants("Ana, Bruno", [person("ana")]).map((p) => p.name)).toEqual(["Bruno"]);
  });

  it("deduplicates within the pasted text itself", () => {
    expect(parseParticipants("Ana, ANA, Ana", []).map((p) => p.name)).toEqual(["Ana"]);
  });

  it("returns an empty array for text with no usable tokens", () => {
    expect(parseParticipants("  ,; ", [])).toEqual([]);
  });
});

describe("containsSeparator", () => {
  it("detects pasted text that should split into several chips", () => {
    expect(containsSeparator("Ana, Bruno")).toBe(true);
    expect(containsSeparator("Ana Souza")).toBe(false);
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/participants/parse-participants.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/features/participants/parse-participants.ts`:

```ts
import type { Participant } from "@/features/meeting/model/types";

export const PARTICIPANT_SEPARATORS = /[,;\n\t]/;

const ANGLE_ADDRESS = /^(.*?)\s*<([^>]+)>$/;
const BARE_ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

export function containsSeparator(text: string): boolean {
  return PARTICIPANT_SEPARATORS.test(text);
}

export function parseToken(token: string): Participant | null {
  const trimmed = token.trim();
  if (!trimmed) return null;

  const angled = ANGLE_ADDRESS.exec(trimmed);
  if (angled) {
    const email = angled[2].trim();
    const name = angled[1].trim() || email;
    return { id: crypto.randomUUID(), name, email };
  }

  if (BARE_ADDRESS.test(trimmed)) {
    return { id: crypto.randomUUID(), name: trimmed, email: trimmed };
  }

  return { id: crypto.randomUUID(), name: trimmed };
}

export function isDuplicate(candidate: Participant, existing: Participant[]): boolean {
  const name = normalizeName(candidate.name);
  const email = candidate.email?.trim().toLowerCase();
  return existing.some((other) => {
    if (normalizeName(other.name) === name) return true;
    const otherEmail = other.email?.trim().toLowerCase();
    return Boolean(email && otherEmail && email === otherEmail);
  });
}

/** Returns only the new participants to append, deduplicated against `existing` and each other. */
export function parseParticipants(text: string, existing: Participant[]): Participant[] {
  const accepted: Participant[] = [];
  for (const token of text.split(PARTICIPANT_SEPARATORS)) {
    const parsed = parseToken(token);
    if (!parsed) continue;
    if (isDuplicate(parsed, existing) || isDuplicate(parsed, accepted)) continue;
    accepted.push(parsed);
  }
  return accepted;
}
```

- [ ] **Step 4: Run and confirm the tests pass**

Run: `npx vitest run tests/participants/parse-participants.test.ts`
Expected: PASS, 18 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add participant token parsing with accent-insensitive dedup"
```

---

### Task 5: The meeting store

**Files:**
- Create: `src/features/meeting/model/store.ts`
- Test: `tests/meeting/store.test.ts`

**Interfaces:**
- Consumes: types, `emptyMeeting`, `parseStoredMeeting` from Task 2.
- Produces `useMeetingStore` with state `{ meta, participants, agenda, actions, hydrated }` and actions:
  - `setMeta<K extends keyof MeetingMeta>(key: K, value: MeetingMeta[K]): void`
  - `addParticipants(list: Participant[]): void`
  - `removeParticipant(id: string): void`
  - `addAgendaItem(): void` / `updateAgendaItem(id: string, patch: Partial<AgendaItem>): void` / `removeAgendaItem(id: string): void`
  - `adjustMinutes(id: string, delta: number): void`
  - `moveAgendaItem(activeId: string, overId: string): void`
  - `addAction(): void` / `updateAction(id: string, patch: Partial<ActionItem>): void` / `removeAction(id: string): void`
  - `initializeDefaults(today: string): void`
  - `reset(): void`
- Also produces `mergePersisted(persisted: unknown, current: MeetingStore): MeetingStore` — exported separately so the rehydration guard is testable without touching `localStorage`.

`initializeDefaults` is the SSR-safety valve: it sets today's date and seeds the three default agenda rows and one action row, and it runs on mount rather than during render. Calling it twice must not duplicate the seed rows.

- [ ] **Step 1: Write the failing tests**

Create `tests/meeting/store.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { mergePersisted, useMeetingStore } from "@/features/meeting/model/store";
import { emptyMeeting } from "@/features/meeting/model/schema";

const reset = () => useMeetingStore.getState().reset();
const state = () => useMeetingStore.getState();

beforeEach(reset);

describe("meta", () => {
  it("updates a single field without disturbing the others", () => {
    state().setMeta("subject", "Sprint");
    state().setMeta("targetMinutes", 45);
    expect(state().meta.subject).toBe("Sprint");
    expect(state().meta.targetMinutes).toBe(45);
    expect(state().meta.startTime).toBe("09:00");
  });
});

describe("participants", () => {
  it("appends and removes by id", () => {
    state().addParticipants([{ id: "p1", name: "Ana" }, { id: "p2", name: "Bruno" }]);
    expect(state().participants).toHaveLength(2);
    state().removeParticipant("p1");
    expect(state().participants.map((p) => p.name)).toEqual(["Bruno"]);
  });

  it("ignores removal of an unknown id", () => {
    state().addParticipants([{ id: "p1", name: "Ana" }]);
    state().removeParticipant("nope");
    expect(state().participants).toHaveLength(1);
  });
});

describe("agenda", () => {
  it("adds an item with the default duration", () => {
    state().addAgendaItem();
    expect(state().agenda).toHaveLength(1);
    expect(state().agenda[0].minutes).toBe(10);
  });

  it("patches an item by id", () => {
    state().addAgendaItem();
    const id = state().agenda[0].id;
    state().updateAgendaItem(id, { title: "Orçamento" });
    expect(state().agenda[0]).toMatchObject({ title: "Orçamento", minutes: 10 });
  });

  it("steps minutes without going below zero", () => {
    state().addAgendaItem();
    const id = state().agenda[0].id;
    state().adjustMinutes(id, 5);
    expect(state().agenda[0].minutes).toBe(15);
    state().adjustMinutes(id, -100);
    expect(state().agenda[0].minutes).toBe(0);
  });

  it("removes by id", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    state().removeAgendaItem(state().agenda[0].id);
    expect(state().agenda).toHaveLength(1);
  });

  it("moves an item to the position of another", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    state().addAgendaItem();
    const [a, b, c] = state().agenda.map((i) => i.id);
    state().moveAgendaItem(a, c);
    expect(state().agenda.map((i) => i.id)).toEqual([b, c, a]);
  });

  it("leaves the order untouched when ids are unknown or identical", () => {
    state().addAgendaItem();
    state().addAgendaItem();
    const before = state().agenda.map((i) => i.id);
    state().moveAgendaItem(before[0], before[0]);
    state().moveAgendaItem("ghost", before[1]);
    expect(state().agenda.map((i) => i.id)).toEqual(before);
  });
});

describe("actions", () => {
  it("adds, patches, and removes", () => {
    state().addAction();
    const id = state().actions[0].id;
    state().updateAction(id, { description: "Enviar resumo" });
    expect(state().actions[0].description).toBe("Enviar resumo");
    state().removeAction(id);
    expect(state().actions).toHaveLength(0);
  });
});

describe("initializeDefaults", () => {
  it("sets the date and seeds the starting rows", () => {
    state().initializeDefaults("2026-08-12");
    expect(state().meta.date).toBe("2026-08-12");
    expect(state().agenda.map((i) => i.minutes)).toEqual([10, 15, 5]);
    expect(state().actions).toHaveLength(1);
  });

  it("is idempotent, so remounting does not duplicate rows", () => {
    state().initializeDefaults("2026-08-12");
    state().initializeDefaults("2026-08-13");
    expect(state().agenda).toHaveLength(3);
  });

  it("does not overwrite a restored draft", () => {
    state().setMeta("date", "2026-01-01");
    state().addAgendaItem();
    state().initializeDefaults("2026-08-12");
    expect(state().meta.date).toBe("2026-01-01");
    expect(state().agenda).toHaveLength(1);
  });
});

describe("mergePersisted", () => {
  it("adopts a valid stored draft", () => {
    const stored = { ...emptyMeeting(), meta: { ...emptyMeeting().meta, subject: "Retro" } };
    const merged = mergePersisted(stored, state());
    expect(merged.meta.subject).toBe("Retro");
  });

  it("discards a corrupt draft and keeps the current state", () => {
    const merged = mergePersisted({ meta: { subject: 42 } }, state());
    expect(merged.meta.subject).toBe("");
  });

  it("discards a draft that is not an object at all", () => {
    expect(mergePersisted("garbage", state()).agenda).toEqual([]);
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/meeting/store.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/features/meeting/model/store.ts`:

```ts
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { emptyMeeting, parseStoredMeeting } from "./schema";
import type { ActionItem, AgendaItem, Meeting, MeetingMeta, Participant } from "./types";

export const DEFAULT_ITEM_MINUTES = 10;
export const MINUTES_STEP = 5;
const SEED_MINUTES = [10, 15, 5];

export type MeetingStore = Meeting & {
  hydrated: boolean;
  setHydrated(): void;
  setMeta<K extends keyof MeetingMeta>(key: K, value: MeetingMeta[K]): void;
  addParticipants(list: Participant[]): void;
  removeParticipant(id: string): void;
  addAgendaItem(): void;
  updateAgendaItem(id: string, patch: Partial<AgendaItem>): void;
  adjustMinutes(id: string, delta: number): void;
  removeAgendaItem(id: string): void;
  moveAgendaItem(activeId: string, overId: string): void;
  addAction(): void;
  updateAction(id: string, patch: Partial<ActionItem>): void;
  removeAction(id: string): void;
  initializeDefaults(today: string): void;
  reset(): void;
};

function newAgendaItem(minutes = DEFAULT_ITEM_MINUTES): AgendaItem {
  return { id: crypto.randomUUID(), title: "", owner: "", minutes, note: "" };
}

function newActionItem(): ActionItem {
  return { id: crypto.randomUUID(), description: "", owner: "", dueDate: "" };
}

/** Exported so the rehydration guard can be tested without touching localStorage. */
export function mergePersisted(persisted: unknown, current: MeetingStore): MeetingStore {
  const valid = parseStoredMeeting(persisted);
  return valid ? { ...current, ...valid } : current;
}

export const useMeetingStore = create<MeetingStore>()(
  persist(
    (set) => ({
      ...emptyMeeting(),
      hydrated: false,

      setHydrated: () => set({ hydrated: true }),

      setMeta: (key, value) => set((s) => ({ meta: { ...s.meta, [key]: value } })),

      addParticipants: (list) =>
        set((s) => (list.length ? { participants: [...s.participants, ...list] } : s)),

      removeParticipant: (id) =>
        set((s) => ({ participants: s.participants.filter((p) => p.id !== id) })),

      addAgendaItem: () => set((s) => ({ agenda: [...s.agenda, newAgendaItem()] })),

      updateAgendaItem: (id, patch) =>
        set((s) => ({
          agenda: s.agenda.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        })),

      adjustMinutes: (id, delta) =>
        set((s) => ({
          agenda: s.agenda.map((item) =>
            item.id === id ? { ...item, minutes: Math.max(0, item.minutes + delta) } : item,
          ),
        })),

      removeAgendaItem: (id) => set((s) => ({ agenda: s.agenda.filter((i) => i.id !== id) })),

      moveAgendaItem: (activeId, overId) =>
        set((s) => {
          const from = s.agenda.findIndex((i) => i.id === activeId);
          const to = s.agenda.findIndex((i) => i.id === overId);
          if (from === -1 || to === -1 || from === to) return s;
          const agenda = [...s.agenda];
          const [moved] = agenda.splice(from, 1);
          agenda.splice(to, 0, moved);
          return { agenda };
        }),

      addAction: () => set((s) => ({ actions: [...s.actions, newActionItem()] })),

      updateAction: (id, patch) =>
        set((s) => ({
          actions: s.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),

      removeAction: (id) => set((s) => ({ actions: s.actions.filter((a) => a.id !== id) })),

      initializeDefaults: (today) =>
        set((s) => {
          const untouched = !s.meta.date && s.agenda.length === 0 && s.actions.length === 0;
          if (!untouched) return s;
          return {
            meta: { ...s.meta, date: today },
            agenda: SEED_MINUTES.map((m) => newAgendaItem(m)),
            actions: [newActionItem()],
          };
        }),

      reset: () => set({ ...emptyMeeting(), hydrated: true }),
    }),
    {
      name: "ata:draft:v1",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        meta: s.meta,
        participants: s.participants,
        agenda: s.agenda,
        actions: s.actions,
      }),
      merge: (persisted, current) => mergePersisted(persisted, current as MeetingStore),
      onRehydrateStorage: () => (restored) => restored?.setHydrated(),
    },
  ),
);
```

- [ ] **Step 4: Run and confirm the tests pass**

Run: `npx vitest run tests/meeting/store.test.ts`
Expected: PASS, 16 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add persisted meeting store with validated rehydration"
```

---

### Task 6: Localization

**Files:**
- Create: `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/middleware.ts`
- Create: `src/i18n/messages/pt-BR.json`, `src/i18n/messages/en-US.json`
- Create: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`
- Modify: `next.config.ts`
- Delete: `src/app/layout.tsx`, `src/app/page.tsx`
- Test: `tests/i18n/messages.test.ts`

**Interfaces:**
- Consumes: the scaffold from Task 1.
- Produces: `routing` (locales `["pt-BR", "en-US"]`, default `pt-BR`, `localePrefix: "as-needed"`), a `[locale]` layout wrapping children in `NextIntlClientProvider`, and both message catalogues. Every later task adds its strings to **both** files.

The message-parity test exists because the failure mode it catches — a key added to pt-BR but forgotten in en-US — is silent, and next-intl renders the raw key path in production.

- [ ] **Step 1: Write the failing parity test**

Create `tests/i18n/messages.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import ptBR from "@/i18n/messages/pt-BR.json";
import enUS from "@/i18n/messages/en-US.json";

function keyPaths(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("message catalogues", () => {
  it("define exactly the same keys in both locales", () => {
    expect(keyPaths(enUS).sort()).toEqual(keyPaths(ptBR).sort());
  });

  it("leave no message empty", () => {
    for (const catalogue of [ptBR, enUS]) {
      const empties = keyPaths(catalogue).filter((path) => {
        const value = path
          .split(".")
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], catalogue);
        return typeof value === "string" && value.trim() === "";
      });
      expect(empties).toEqual([]);
    }
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/i18n/messages.test.ts`
Expected: FAIL — the message files do not exist.

- [ ] **Step 3: Create the message catalogues**

Create `src/i18n/messages/pt-BR.json`:

```json
{
  "app": {
    "eyebrow": "Pauta e ata",
    "headline": "Uma reunião que cabe no tempo dela.",
    "optional": "opcional"
  },
  "meta": {
    "subject": "Assunto",
    "subjectPlaceholder": "Ex.: Alinhamento de sprint",
    "date": "Data",
    "start": "Início",
    "target": "Duração alvo (min)",
    "link": "Link da reunião",
    "linkPlaceholder": "https://meet.google.com/…"
  }
}
```

Create `src/i18n/messages/en-US.json`:

```json
{
  "app": {
    "eyebrow": "Agenda and minutes",
    "headline": "A meeting that fits the time it was given.",
    "optional": "optional"
  },
  "meta": {
    "subject": "Subject",
    "subjectPlaceholder": "e.g. Sprint alignment",
    "date": "Date",
    "start": "Start",
    "target": "Target duration (min)",
    "link": "Meeting link",
    "linkPlaceholder": "https://meet.google.com/…"
  }
}
```

- [ ] **Step 4: Run and confirm the parity test passes**

Run: `npx vitest run tests/i18n/messages.test.ts`
Expected: PASS, 2 tests.

- [ ] **Step 5: Wire up next-intl routing**

Create `src/i18n/routing.ts`:

```ts
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["pt-BR", "en-US"],
  defaultLocale: "pt-BR",
  localePrefix: "as-needed",
});

export type AppLocale = (typeof routing.locales)[number];
```

Create `src/i18n/request.ts`:

```ts
import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
```

Create `src/middleware.ts`:

```ts
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
```

Replace `next.config.ts`:

```ts
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {};

export default withNextIntl(nextConfig);
```

- [ ] **Step 6: Move the app under the locale segment**

```bash
rm src/app/page.tsx src/app/layout.tsx
mkdir -p "src/app/[locale]"
```

Create `src/app/[locale]/layout.tsx`:

```tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { routing } from "@/i18n/routing";
import "../globals.css";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "600", "800"],
  variable: "--font-display-loaded",
});
const body = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body-loaded",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-loaded",
});

export const metadata: Metadata = {
  title: "Ata de reunião",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <html lang={locale} className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
```

Create `src/app/[locale]/page.tsx`:

```tsx
import { useTranslations } from "next-intl";

export default function HomePage() {
  const t = useTranslations("app");

  return (
    <main className="mx-auto max-w-[880px] px-5 pt-7 pb-20">
      <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-petrol">
        {t("eyebrow")}
      </p>
      <h1 className="mb-6 max-w-[16ch] font-display text-[clamp(30px,5vw,46px)] font-extrabold leading-[1.02] tracking-[-0.02em]">
        {t("headline")}
      </h1>
    </main>
  );
}
```

Point the theme at the loaded font variables by editing the `@theme` block in `src/app/globals.css`:

```css
  --font-display: var(--font-display-loaded), system-ui, sans-serif;
  --font-body: var(--font-body-loaded), system-ui, sans-serif;
  --font-mono: var(--font-mono-loaded), ui-monospace, monospace;
```

- [ ] **Step 7: Verify both locales render**

Run: `npm run build && npm run dev`
Visit `/` — Portuguese headline. Visit `/en-US` — English headline.
Then stop the dev server.

- [ ] **Step 8: Run the full suite**

Run: `npm test && npm run build`
Expected: PASS and a successful build.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add pt-BR/en-US routing with message parity tests"
```

---

### Task 7: Shared UI primitives

**Files:**
- Create: `src/components/ui/useSuggestions.ts`, `src/components/ui/SuggestionList.tsx`
- Create: `src/components/ui/Button.tsx`, `src/components/ui/Card.tsx`, `src/components/ui/Field.tsx`
- Create: `src/components/ui/toast-store.ts`, `src/components/ui/Toaster.tsx`
- Test: `tests/ui/useSuggestions.test.tsx`

**Interfaces:**
- Consumes: nothing beyond the scaffold.
- Produces:
  - `interface SuggestionSource<T> { search(query: string, signal: AbortSignal): Promise<T[]> }`
  - `useSuggestions<T>(source, query, options?): { items, loading, highlighted, moveHighlight, setHighlighted, close, open }` where `options` is `{ minChars?: number; debounceMs?: number; enabled?: boolean }` (defaults 2, 250, true)
  - `<SuggestionList items renderItem highlighted onPick onHover footer id labelledBy />`
  - `<Button variant="solid" | "ghost" | "primary" | "danger">`, `<Card>`, `<Field label htmlFor optional>`
  - `useToastStore` with `{ message, show(text), dismiss() }` and `<Toaster />`

`useSuggestions` owns debouncing, abortion of superseded requests, and highlight state. Both the participant field and the location field consume it — this is the piece that keeps two autocompletes from being two implementations.

- [ ] **Step 1: Write the failing hook tests**

Create `tests/ui/useSuggestions.test.tsx`:

```tsx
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
    const { result } = renderHook(() => useSuggestions(source, "a", { minChars: 1, debounceMs: 0 }));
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
    const { result } = renderHook(() => useSuggestions(source, "a", { minChars: 1, debounceMs: 0 }));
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
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/ui/useSuggestions.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the hook**

Create `src/components/ui/useSuggestions.ts`:

```ts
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

  useEffect(() => setClosed(false), [trimmed]);

  return { items, loading, highlighted, setHighlighted, moveHighlight, close, open };
}
```

- [ ] **Step 4: Run and confirm the tests pass**

Run: `npx vitest run tests/ui/useSuggestions.test.tsx`
Expected: PASS, 7 tests.

- [ ] **Step 5: Add the presentational primitives**

Create `src/components/ui/SuggestionList.tsx`:

```tsx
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
```

Create `src/components/ui/Button.tsx`:

```tsx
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
```

Create `src/components/ui/Card.tsx`:

```tsx
import type { ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-card border border-line bg-card ${className}`}>{children}</div>
  );
}
```

Create `src/components/ui/Field.tsx`:

```tsx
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
        {optional ? <span className="ml-1 lowercase tracking-[0.08em]">{optional}</span> : null}
      </label>
      {children}
    </div>
  );
}
```

Note the deliberate change from `legacy/index.html:78`: the `.opt` marker was `#A9B2AC` on white (about 2.3:1). It now inherits the `muted` colour, which clears 4.5:1.

- [ ] **Step 6: Add the toast**

Create `src/components/ui/toast-store.ts`:

```ts
import { create } from "zustand";

type ToastStore = {
  message: string | null;
  show(message: string): void;
  dismiss(): void;
};

export const useToastStore = create<ToastStore>()((set) => ({
  message: null,
  show: (message) => set({ message }),
  dismiss: () => set({ message: null }),
}));
```

Create `src/components/ui/Toaster.tsx`:

```tsx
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
      className={`fixed bottom-[22px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-[18px] py-2.5 text-[13.5px] text-paper transition-opacity ${
        message ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {message}
    </div>
  );
}
```

- [ ] **Step 7: Verify the suite and build**

Run: `npm test && npm run build`
Expected: PASS and a successful build.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add suggestion hook, listbox, and shared UI primitives"
```

---

### Task 8: The participant source

**Files:**
- Create: `src/features/participants/participant-source.ts`
- Test: `tests/participants/participant-source.test.ts`

**Interfaces:**
- Consumes: `Participant` (Task 2), `normalizeName` (Task 4), `SuggestionSource` (Task 7).
- Produces:
  - `PARTICIPANT_HISTORY_KEY = "ata:participants:v1"`
  - `type ParticipantSource = SuggestionSource<Participant>`
  - `readHistory(): Participant[]`
  - `rememberParticipants(list: Participant[]): void` — prepends, deduplicates, caps at 200
  - `localHistorySource: ParticipantSource`

Storage failures — Safari private mode, a quota-full origin, a corrupted value — must degrade to an empty history rather than throwing. A crash here would take down the participant field, which is the app's most-used control.

- [ ] **Step 1: Write the failing tests**

Create `tests/participants/participant-source.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PARTICIPANT_HISTORY_KEY,
  localHistorySource,
  readHistory,
  rememberParticipants,
} from "@/features/participants/participant-source";

const person = (name: string, email?: string) => ({
  id: crypto.randomUUID(),
  name,
  ...(email ? { email } : {}),
});

const never = new AbortController().signal;

beforeEach(() => localStorage.clear());

describe("rememberParticipants / readHistory", () => {
  it("stores and reads back participants", () => {
    rememberParticipants([person("Ana"), person("Bruno")]);
    expect(readHistory().map((p) => p.name)).toEqual(["Bruno", "Ana"]);
  });

  it("puts the most recently used first", () => {
    rememberParticipants([person("Ana")]);
    rememberParticipants([person("Bruno")]);
    expect(readHistory().map((p) => p.name)).toEqual(["Bruno", "Ana"]);
  });

  it("does not store the same person twice", () => {
    rememberParticipants([person("Ana")]);
    rememberParticipants([person("ANA")]);
    expect(readHistory()).toHaveLength(1);
  });

  it("caps the history at 200 entries", () => {
    rememberParticipants(Array.from({ length: 250 }, (_, i) => person(`P${i}`)));
    expect(readHistory()).toHaveLength(200);
  });

  it("returns an empty history when the stored value is corrupt", () => {
    localStorage.setItem(PARTICIPANT_HISTORY_KEY, "{not json");
    expect(readHistory()).toEqual([]);
  });

  it("returns an empty history when storage throws", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(readHistory()).toEqual([]);
    spy.mockRestore();
  });

  it("swallows write failures", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => rememberParticipants([person("Ana")])).not.toThrow();
    spy.mockRestore();
  });
});

describe("localHistorySource", () => {
  it("matches on any part of the name, case- and accent-insensitively", async () => {
    rememberParticipants([person("José Souza"), person("Ana Lima")]);
    expect((await localHistorySource.search("jose", never)).map((p) => p.name)).toEqual([
      "José Souza",
    ]);
    expect((await localHistorySource.search("lima", never)).map((p) => p.name)).toEqual([
      "Ana Lima",
    ]);
  });

  it("matches on the email too", async () => {
    rememberParticipants([person("Ana", "ana@empresa.com")]);
    expect(await localHistorySource.search("empresa", never)).toHaveLength(1);
  });

  it("returns at most six matches", async () => {
    rememberParticipants(Array.from({ length: 10 }, (_, i) => person(`Ana ${i}`)));
    expect(await localHistorySource.search("ana", never)).toHaveLength(6);
  });

  it("returns nothing for an unmatched query", async () => {
    rememberParticipants([person("Ana")]);
    expect(await localHistorySource.search("zzz", never)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/participants/participant-source.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

Create `src/features/participants/participant-source.ts`:

```ts
import type { SuggestionSource } from "@/components/ui/useSuggestions";
import type { Participant } from "@/features/meeting/model/types";
import { isDuplicate, normalizeName } from "./parse-participants";

export const PARTICIPANT_HISTORY_KEY = "ata:participants:v1";
const HISTORY_LIMIT = 200;
const MAX_SUGGESTIONS = 6;

export type ParticipantSource = SuggestionSource<Participant>;

export function readHistory(): Participant[] {
  try {
    const raw = localStorage.getItem(PARTICIPANT_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is Participant =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as Participant).name === "string",
    );
  } catch {
    return [];
  }
}

/** Most-recently-used first. Never throws: storage can be unavailable or full. */
export function rememberParticipants(list: Participant[]): void {
  if (list.length === 0) return;
  try {
    const merged: Participant[] = [];
    for (const candidate of [...list].reverse().concat(readHistory())) {
      if (!isDuplicate(candidate, merged)) merged.push(candidate);
    }
    localStorage.setItem(
      PARTICIPANT_HISTORY_KEY,
      JSON.stringify(merged.slice(0, HISTORY_LIMIT)),
    );
  } catch {
    // History is a convenience; losing it must never break the field.
  }
}

export const localHistorySource: ParticipantSource = {
  async search(query) {
    const needle = normalizeName(query);
    if (!needle) return [];
    return readHistory()
      .filter(
        (person) =>
          normalizeName(person.name).includes(needle) ||
          normalizeName(person.email ?? "").includes(needle),
      )
      .slice(0, MAX_SUGGESTIONS);
  },
};
```

Note: `rememberParticipants` reverses `list` before merging so that pasting `Ana, Bruno` leaves Bruno — the last one entered — at the head of the history.

- [ ] **Step 4: Run and confirm the tests pass**

Run: `npx vitest run tests/participants/participant-source.test.ts`
Expected: PASS, 11 tests.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add local participant history behind a source interface"
```

---

### Task 9: The participant tag field

**Files:**
- Create: `tests/test-utils.tsx`
- Create: `src/features/participants/ParticipantTag.tsx`, `src/features/participants/ParticipantField.tsx`
- Modify: `src/i18n/messages/pt-BR.json`, `src/i18n/messages/en-US.json`
- Test: `tests/participants/ParticipantField.test.tsx`

**Interfaces:**
- Consumes: `parseParticipants`, `containsSeparator` (Task 4); `localHistorySource`, `rememberParticipants` (Task 8); `useSuggestions`, `SuggestionList` (Task 7); `Field` (Task 7).
- Produces:
  - `<ParticipantTag participant onRemove removeLabel innerRef onKeyDown />`
  - `<ParticipantField participants onAdd onRemove source? />` where `onAdd(list: Participant[])` and `onRemove(id: string)`. `source` defaults to `localHistorySource`.
  - `flushPendingInput` behavior: the field commits its pending text on blur, so the export tasks inherit a correct participant list.

- [ ] **Step 1: Add the test helper**

Create `tests/test-utils.tsx`:

```tsx
import { NextIntlClientProvider } from "next-intl";
import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import messages from "@/i18n/messages/pt-BR.json";

export function renderWithIntl(ui: ReactElement, options?: RenderOptions) {
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider locale="pt-BR" messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
  return render(ui, { wrapper: Wrapper, ...options });
}
```

- [ ] **Step 2: Add the strings to both catalogues**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "participants": {
    "label": "Participantes",
    "placeholder": "Nome, depois vírgula",
    "remove": "Remover {name}",
    "removed": "{name} removido",
    "recent": "Usados recentemente"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "participants": {
    "label": "Attendees",
    "placeholder": "Name, then a comma",
    "remove": "Remove {name}",
    "removed": "{name} removed",
    "recent": "Recently used"
  }
```

- [ ] **Step 3: Write the failing component tests**

Create `tests/participants/ParticipantField.test.tsx`:

```tsx
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ParticipantField } from "@/features/participants/ParticipantField";
import type { Participant } from "@/features/meeting/model/types";
import type { ParticipantSource } from "@/features/participants/participant-source";
import { renderWithIntl } from "../test-utils";

const emptySource: ParticipantSource = { search: async () => [] };

function setup(initial: Participant[] = [], source: ParticipantSource = emptySource) {
  const participants = [...initial];
  const onAdd = vi.fn((list: Participant[]) => participants.push(...list));
  const onRemove = vi.fn((id: string) => {
    const index = participants.findIndex((p) => p.id === id);
    if (index >= 0) participants.splice(index, 1);
  });

  const view = renderWithIntl(
    <ParticipantField
      participants={participants}
      onAdd={onAdd}
      onRemove={onRemove}
      source={source}
    />,
  );

  const rerender = () =>
    view.rerender(
      <ParticipantField
        participants={[...participants]}
        onAdd={onAdd}
        onRemove={onRemove}
        source={source}
      />,
    );

  return { onAdd, onRemove, participants, rerender };
}

beforeEach(() => localStorage.clear());

describe("committing participants", () => {
  it("turns typed text into a tag on comma", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(screen.getByRole("textbox"), "Ana Souza,");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Ana Souza" })]);
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("commits on semicolon", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(screen.getByRole("textbox"), "Bruno;");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Bruno" })]);
  });

  it("commits on Enter", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(screen.getByRole("textbox"), "Carla{Enter}");
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Carla" })]);
  });

  it("commits pending text on blur, so nothing typed is silently lost", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(screen.getByRole("textbox"), "Diego");
    await user.tab();
    expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ name: "Diego" })]);
  });

  it("splits pasted text into several tags at once", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.click(screen.getByRole("textbox"));
    await user.paste("Ana, Bruno; Carla");
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana" }),
      expect.objectContaining({ name: "Bruno" }),
      expect.objectContaining({ name: "Carla" }),
    ]);
  });

  it("rejects a duplicate regardless of case and accents", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([{ id: "p1", name: "José" }]);
    await user.type(screen.getByRole("textbox"), "jose,");
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("ignores an empty commit", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup();
    await user.type(screen.getByRole("textbox"), ",");
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe("removing participants", () => {
  it("removes when the × is clicked", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("takes two Backspaces: the first only focuses the last tag", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);

    await user.click(screen.getByRole("textbox"));
    await user.keyboard("{Backspace}");
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.getByRole("listitem")).toHaveFocus();

    await user.keyboard("{Backspace}");
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("removes a focused tag with Delete", async () => {
    const user = userEvent.setup();
    const { onRemove } = setup([{ id: "p1", name: "Ana" }]);
    screen.getByRole("listitem").focus();
    await user.keyboard("{Delete}");
    expect(onRemove).toHaveBeenCalledWith("p1");
  });

  it("moves focus to the following tag after a removal", async () => {
    const user = userEvent.setup();
    const { rerender } = setup([
      { id: "p1", name: "Ana" },
      { id: "p2", name: "Bruno" },
    ]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    rerender();
    await waitFor(() => expect(screen.getByRole("listitem")).toHaveFocus());
  });

  it("returns focus to the input when the last tag goes", async () => {
    const user = userEvent.setup();
    const { rerender } = setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    rerender();
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveFocus());
  });

  it("announces the removal politely", async () => {
    const user = userEvent.setup();
    setup([{ id: "p1", name: "Ana" }]);
    await user.click(screen.getByRole("button", { name: "Remover Ana" }));
    expect(screen.getByRole("status")).toHaveTextContent("Ana removido");
  });
});

describe("keyboard navigation between tags", () => {
  it("walks left and right and escapes back to the input", async () => {
    const user = userEvent.setup();
    setup([
      { id: "p1", name: "Ana" },
      { id: "p2", name: "Bruno" },
    ]);
    const [ana, bruno] = screen.getAllByRole("listitem");

    bruno.focus();
    await user.keyboard("{ArrowLeft}");
    expect(ana).toHaveFocus();

    await user.keyboard("{ArrowRight}");
    expect(bruno).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.getByRole("textbox")).toHaveFocus();
  });
});

describe("suggestions", () => {
  const source: ParticipantSource = {
    search: async () => [{ id: "h1", name: "Ana Souza", email: "ana@x.com" }],
  };

  it("adds a suggested contact with its email attached", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([], source);
    await user.type(screen.getByRole("textbox"), "ana");
    const option = await screen.findByRole("option", { name: /Ana Souza/ });
    await user.click(option);
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana Souza", email: "ana@x.com" }),
    ]);
  });

  it("takes the highlighted suggestion on Enter instead of the raw text", async () => {
    const user = userEvent.setup();
    const { onAdd } = setup([], source);
    await user.type(screen.getByRole("textbox"), "ana");
    await screen.findByRole("option", { name: /Ana Souza/ });
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onAdd).toHaveBeenCalledWith([
      expect.objectContaining({ name: "Ana Souza", email: "ana@x.com" }),
    ]);
  });
});
```

- [ ] **Step 4: Run and confirm failure**

Run: `npx vitest run tests/participants/ParticipantField.test.tsx`
Expected: FAIL — module `@/features/participants/ParticipantField` not found.

- [ ] **Step 5: Write the tag component**

Create `src/features/participants/ParticipantTag.tsx`:

```tsx
"use client";

import type { KeyboardEvent, RefObject } from "react";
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
```

The `×` uses `text-muted`, not the legacy `#C4CAC5`. On the chip background that clears the 3:1 minimum for interface controls; the old value was about 1.9:1.

- [ ] **Step 6: Write the field**

Create `src/features/participants/ParticipantField.tsx`:

```tsx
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
  const [focusTarget, setFocusTarget] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const tagRefs = useRef<(HTMLLIElement | null)[]>([]);

  const { items, highlighted, setHighlighted, moveHighlight, close } = useSuggestions(
    source,
    query,
  );

  // Focus is restored after the parent re-renders with the shorter list.
  useEffect(() => {
    if (focusTarget === null) return;
    const node = tagRefs.current[Math.min(focusTarget, participants.length - 1)];
    if (participants.length > 0 && node) node.focus();
    else inputRef.current?.focus();
    setFocusTarget(null);
  }, [focusTarget, participants.length]);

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
    onRemove(person.id);
    setAnnouncement(t("removed", { name: person.name }));
    setFocusTarget(index);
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
        <ul role="list" className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0">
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
          <li className="min-w-[12ch] flex-1">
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
              className="w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none"
            />
          </li>
        </ul>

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
```

Add `import { ParticipantTag } from "./ParticipantTag";` alongside the other imports at the top of the file.

Two details worth understanding rather than copying blindly:

- **The `focusTarget` effect** exists because `onRemove` is the parent's business. The chip disappears only after the parent re-renders with a shorter array, so focus cannot be moved synchronously inside `remove()` — it has to wait for the list length to change. Restoring focus matters: without it, deleting a chip drops focus to `<body>` and a keyboard user is stranded.
- **`onBlur={() => commit(query)}`** is what stops the last typed name from vanishing. `SuggestionList` calls `preventDefault()` on `mousedown`, so clicking a suggestion never fires this blur.

- [ ] **Step 7: Run and confirm the tests pass**

Run: `npx vitest run tests/participants/ParticipantField.test.tsx`
Expected: PASS, 16 tests.

- [ ] **Step 8: Run the full suite and build**

Run: `npm test && npm run build`
Expected: PASS and a successful build.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add participant tag field with chip removal and history suggestions"
```

---

### Task 10: Editor shell and meeting metadata

**Files:**
- Create: `src/features/meeting/MeetingEditor.tsx`, `src/features/meeting/MeetingMetaCard.tsx`
- Modify: `src/features/meeting/model/time.ts` (add `todayISO`), `src/app/[locale]/page.tsx`
- Modify: both message catalogues
- Test: `tests/meeting/today.test.ts`, `tests/meeting/MeetingMetaCard.test.tsx`

**Interfaces:**
- Consumes: `useMeetingStore` (Task 5), `ParticipantField` (Task 9), `Card`/`Field` (Task 7).
- Produces: `todayISO(now?: Date): string`, `<MeetingEditor />` (the hydration boundary), `<MeetingMetaCard />`.

`todayISO` fixes a real bug in `legacy/index.html:899`: `new Date().toISOString().slice(0,10)` reads the **UTC** date. At 21:00 in São Paulo (UTC−3) that is already tomorrow in UTC, so the app opens dated a day ahead. The replacement reads local calendar fields.

- [ ] **Step 1: Write the failing date test**

Create `tests/meeting/today.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { todayISO } from "@/features/meeting/model/time";

describe("todayISO", () => {
  it("formats the local calendar date", () => {
    expect(todayISO(new Date(2026, 7, 12, 10, 30))).toBe("2026-08-12");
  });

  it("pads single-digit months and days", () => {
    expect(todayISO(new Date(2026, 0, 5, 10, 0))).toBe("2026-01-05");
  });

  it("uses the local date late at night, not the UTC one", () => {
    // 21:00 local is already the next day in UTC for negative offsets.
    const late = new Date(2026, 7, 12, 21, 0);
    expect(todayISO(late)).toBe("2026-08-12");
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/meeting/today.test.ts`
Expected: FAIL — `todayISO` is not exported.

- [ ] **Step 3: Add `todayISO`**

Append to `src/features/meeting/model/time.ts`:

```ts
/** Local calendar date as yyyy-mm-dd. Never use toISOString(), which reports UTC. */
export function todayISO(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
```

- [ ] **Step 4: Confirm it passes**

Run: `npx vitest run tests/meeting/today.test.ts`
Expected: PASS, 3 tests.

- [ ] **Step 5: Write the failing meta card test**

Create `tests/meeting/MeetingMetaCard.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { MeetingMetaCard } from "@/features/meeting/MeetingMetaCard";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

beforeEach(() => useMeetingStore.getState().reset());

describe("MeetingMetaCard", () => {
  it("writes the subject to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.type(screen.getByLabelText("Assunto"), "Retrospectiva");
    expect(useMeetingStore.getState().meta.subject).toBe("Retrospectiva");
  });

  it("writes the start time and target duration", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.clear(screen.getByLabelText("Duração alvo (min)"));
    await user.type(screen.getByLabelText("Duração alvo (min)"), "45");
    expect(useMeetingStore.getState().meta.targetMinutes).toBe(45);
  });

  it("keeps the target at a usable minimum when cleared", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.clear(screen.getByLabelText("Duração alvo (min)"));
    expect(useMeetingStore.getState().meta.targetMinutes).toBe(0);
  });

  it("adds a participant through the embedded tag field", async () => {
    const user = userEvent.setup();
    renderWithIntl(<MeetingMetaCard />);
    await user.type(screen.getByLabelText("Participantes"), "Ana,");
    expect(useMeetingStore.getState().participants.map((p) => p.name)).toEqual(["Ana"]);
  });
});
```

- [ ] **Step 6: Run and confirm failure**

Run: `npx vitest run tests/meeting/MeetingMetaCard.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 7: Add the remaining meta strings**

Add to `meta` in `src/i18n/messages/pt-BR.json`: `"location": "Local"`, `"locationPlaceholder": "Endereço, sala ou referência"`.
Add to `meta` in `src/i18n/messages/en-US.json`: `"location": "Location"`, `"locationPlaceholder": "Address, room, or landmark"`.

- [ ] **Step 8: Write the meta card**

Create `src/features/meeting/MeetingMetaCard.tsx`:

```tsx
"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { ParticipantField } from "@/features/participants/ParticipantField";
import { useMeetingStore } from "./model/store";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";

export function MeetingMetaCard() {
  const t = useTranslations("meta");
  const app = useTranslations("app");
  const ids = {
    subject: useId(),
    date: useId(),
    start: useId(),
    target: useId(),
    link: useId(),
  };

  const meta = useMeetingStore((s) => s.meta);
  const setMeta = useMeetingStore((s) => s.setMeta);
  const participants = useMeetingStore((s) => s.participants);
  const addParticipants = useMeetingStore((s) => s.addParticipants);
  const removeParticipant = useMeetingStore((s) => s.removeParticipant);

  return (
    <Card className="mb-6 grid grid-cols-1 gap-3.5 p-[18px] sm:grid-cols-2">
      <Field label={t("subject")} htmlFor={ids.subject} className="col-span-full">
        <input
          id={ids.subject}
          value={meta.subject}
          placeholder={t("subjectPlaceholder")}
          onChange={(e) => setMeta("subject", e.target.value)}
          className={inputClass}
        />
      </Field>

      <div className="col-span-full grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Field label={t("date")} htmlFor={ids.date}>
          <input
            id={ids.date}
            type="date"
            value={meta.date}
            onChange={(e) => setMeta("date", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field label={t("start")} htmlFor={ids.start}>
          <input
            id={ids.start}
            type="time"
            value={meta.startTime}
            onChange={(e) => setMeta("startTime", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field label={t("target")} htmlFor={ids.target}>
          <input
            id={ids.target}
            type="number"
            min={5}
            step={5}
            value={meta.targetMinutes || ""}
            onChange={(e) => setMeta("targetMinutes", Number(e.target.value) || 0)}
            className={`${inputClass} font-mono`}
          />
        </Field>
      </div>

      <ParticipantField
        participants={participants}
        onAdd={addParticipants}
        onRemove={removeParticipant}
      />

      <Field
        label={t("link")}
        htmlFor={ids.link}
        optional={app("optional")}
        className="col-span-full"
      >
        <input
          id={ids.link}
          type="url"
          value={meta.link}
          placeholder={t("linkPlaceholder")}
          onChange={(e) => setMeta("link", e.target.value)}
          className={inputClass}
        />
      </Field>
    </Card>
  );
}
```

- [ ] **Step 9: Write the editor shell**

Create `src/features/meeting/MeetingEditor.tsx`:

```tsx
"use client";

import { useEffect } from "react";
import { useMeetingStore } from "./model/store";
import { todayISO } from "./model/time";
import { MeetingMetaCard } from "./MeetingMetaCard";

export function MeetingEditor() {
  const hydrated = useMeetingStore((s) => s.hydrated);

  // Rehydration is deferred to the client so server and client markup agree.
  useEffect(() => {
    void useMeetingStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (hydrated) useMeetingStore.getState().initializeDefaults(todayISO());
  }, [hydrated]);

  if (!hydrated) {
    return <div className="h-[420px] animate-pulse rounded-card border border-line bg-card" />;
  }

  return (
    <>
      <MeetingMetaCard />
    </>
  );
}
```

Wire it into `src/app/[locale]/page.tsx` by adding `import { MeetingEditor } from "@/features/meeting/MeetingEditor";` and rendering `<MeetingEditor />` after the `<h1>`.

- [ ] **Step 10: Run the suite and the build**

Run: `npm test && npm run build`
Expected: PASS, and no hydration warnings during `npm run dev`.

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "feat: add editor shell and meeting metadata card

Fixes a latent bug: the default date used the UTC calendar day, which is
already tomorrow in Brazil after 21:00."
```

---

### Task 11: Agenda list and rows

**Files:**
- Create: `src/features/meeting/agenda/MinutesStepper.tsx`, `src/features/meeting/agenda/AgendaItemRow.tsx`, `src/features/meeting/agenda/AgendaList.tsx`
- Modify: `src/features/meeting/MeetingEditor.tsx`, both message catalogues
- Test: `tests/meeting/AgendaList.test.tsx`

**Interfaces:**
- Consumes: store actions `addAgendaItem`, `updateAgendaItem`, `adjustMinutes`, `removeAgendaItem`; `scheduleFor`, `minutesToHHMM` (Task 2).
- Produces: `<AgendaList />`, `<AgendaItemRow item index startTime />`, `<MinutesStepper minutes onAdjust />`. Drag handles are added in Task 12; this task ships the rows with keyboard reorder buttons absent.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "agenda": {
    "heading": "Pauta",
    "count": "{count, plural, one {# item} other {# itens}}",
    "itemLabel": "Item {number}",
    "itemPlaceholder": "O que será tratado",
    "owner": "Responsável",
    "ownerPlaceholder": "Quem conduz",
    "notePlaceholder": "Decisão, encaminhamento ou observação",
    "minutes": "{count} min",
    "increase": "Aumentar 5 minutos",
    "decrease": "Diminuir 5 minutos",
    "remove": "Remover item {number}",
    "add": "+ Adicionar item"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "agenda": {
    "heading": "Agenda",
    "count": "{count, plural, one {# item} other {# items}}",
    "itemLabel": "Item {number}",
    "itemPlaceholder": "What will be covered",
    "owner": "Owner",
    "ownerPlaceholder": "Who leads it",
    "notePlaceholder": "Decision, next step, or note",
    "minutes": "{count} min",
    "increase": "Add 5 minutes",
    "decrease": "Remove 5 minutes",
    "remove": "Remove item {number}",
    "add": "+ Add item"
  }
```

- [ ] **Step 2: Write the failing tests**

Create `tests/meeting/AgendaList.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AgendaList } from "@/features/meeting/agenda/AgendaList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  store().initializeDefaults("2026-08-12");
});

describe("AgendaList", () => {
  it("renders one row per agenda item with its ordinal label", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByLabelText("Item 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Item 3")).toBeInTheDocument();
  });

  it("shows the running clock time for each row", () => {
    renderWithIntl(<AgendaList />);
    // Seeds are 10, 15, 5 minutes from the 09:00 default start.
    expect(screen.getByText("09:00")).toBeInTheDocument();
    expect(screen.getByText("09:10")).toBeInTheDocument();
    expect(screen.getByText("09:25")).toBeInTheDocument();
  });

  it("writes the title to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.type(screen.getByLabelText("Item 1"), "Orçamento");
    expect(store().agenda[0].title).toBe("Orçamento");
  });

  it("steps minutes up and down in fives", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getAllByRole("button", { name: "Aumentar 5 minutos" })[0]);
    expect(store().agenda[0].minutes).toBe(15);
    await user.click(screen.getAllByRole("button", { name: "Diminuir 5 minutos" })[0]);
    expect(store().agenda[0].minutes).toBe(10);
  });

  it("never steps below zero", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    const minus = screen.getAllByRole("button", { name: "Diminuir 5 minutos" })[2];
    await user.click(minus);
    await user.click(minus);
    expect(store().agenda[2].minutes).toBe(0);
  });

  it("recomputes later start times when an earlier item changes", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getAllByRole("button", { name: "Aumentar 5 minutos" })[0]);
    expect(screen.getByText("09:15")).toBeInTheDocument();
  });

  it("removes a row", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getByRole("button", { name: "Remover item 1" }));
    expect(store().agenda).toHaveLength(2);
  });

  it("adds a row with the add button", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    await user.click(screen.getByRole("button", { name: "+ Adicionar item" }));
    expect(store().agenda).toHaveLength(4);
  });

  it("reports the item count", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByText("3 itens")).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/meeting/AgendaList.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 4: Write the stepper**

Create `src/features/meeting/agenda/MinutesStepper.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { MINUTES_STEP } from "../model/store";

export function MinutesStepper({
  minutes,
  onAdjust,
}: {
  minutes: number;
  onAdjust: (delta: number) => void;
}) {
  const t = useTranslations("agenda");

  return (
    <div className="flex items-center gap-0.5 rounded-full border-[1.5px] border-line p-0.5">
      <button
        type="button"
        aria-label={t("decrease")}
        onClick={() => onAdjust(-MINUTES_STEP)}
        className="h-[26px] w-[26px] cursor-pointer rounded-full border-0 bg-transparent font-mono text-base leading-none text-petrol hover:bg-petrol-soft"
      >
        −
      </button>
      <span className="min-w-[52px] text-center font-mono text-[13px]">
        {t("minutes", { count: minutes })}
      </span>
      <button
        type="button"
        aria-label={t("increase")}
        onClick={() => onAdjust(MINUTES_STEP)}
        className="h-[26px] w-[26px] cursor-pointer rounded-full border-0 bg-transparent font-mono text-base leading-none text-petrol hover:bg-petrol-soft"
      >
        +
      </button>
    </div>
  );
}
```

- [ ] **Step 5: Write the row**

Create `src/features/meeting/agenda/AgendaItemRow.tsx`:

```tsx
"use client";

import type { ReactNode } from "react";
import { useId } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import { minutesToHHMM } from "../model/time";
import type { AgendaItem } from "../model/types";
import { MinutesStepper } from "./MinutesStepper";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";

export function AgendaItemRow({
  item,
  index,
  startsAt,
  handle,
}: {
  item: AgendaItem;
  index: number;
  startsAt: number;
  handle?: ReactNode;
}) {
  const t = useTranslations("agenda");
  const titleId = useId();
  const ownerId = useId();

  const update = useMeetingStore((s) => s.updateAgendaItem);
  const adjust = useMeetingStore((s) => s.adjustMinutes);
  const remove = useMeetingStore((s) => s.removeAgendaItem);

  return (
    <div className="relative grid grid-cols-[52px_1fr] border-b border-line last:border-b-0 sm:grid-cols-[64px_1fr]">
      <div className="flex flex-col items-center gap-[3px] border-r border-line px-1.5 py-3 text-center font-mono text-[13px] text-petrol">
        {handle}
        <span>{minutesToHHMM(startsAt)}</span>
        <span className="text-[10.5px] text-muted">{t("minutes", { count: item.minutes })}</span>
      </div>

      <div className="grid gap-2.5 px-4 py-3.5">
        <div className="grid gap-3.5 pr-7 sm:grid-cols-[1fr_150px]">
          <div>
            <label
              htmlFor={titleId}
              className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted"
            >
              {t("itemLabel", { number: index + 1 })}
            </label>
            <input
              id={titleId}
              value={item.title}
              placeholder={t("itemPlaceholder")}
              onChange={(e) => update(item.id, { title: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label
              htmlFor={ownerId}
              className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted"
            >
              {t("owner")}
            </label>
            <input
              id={ownerId}
              value={item.owner}
              placeholder={t("ownerPlaceholder")}
              onChange={(e) => update(item.id, { owner: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <MinutesStepper minutes={item.minutes} onAdjust={(delta) => adjust(item.id, delta)} />

        <textarea
          rows={2}
          value={item.note}
          placeholder={t("notePlaceholder")}
          onChange={(e) => update(item.id, { note: e.target.value })}
          className="w-full resize-y rounded-lg border-[1.5px] border-line bg-transparent px-2.5 py-2 text-ink focus:border-petrol focus:outline-none"
        />
      </div>

      <button
        type="button"
        aria-label={t("remove", { number: index + 1 })}
        onClick={() => remove(item.id)}
        className="absolute right-2 top-2 z-[2] flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent font-mono text-[15px] leading-none text-muted hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
      >
        ×
      </button>
    </div>
  );
}
```

- [ ] **Step 6: Write the list**

Create `src/features/meeting/agenda/AgendaList.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { useMeetingStore } from "../model/store";
import { scheduleFor } from "../model/time";
import { AgendaItemRow } from "./AgendaItemRow";

export function AgendaList() {
  const t = useTranslations("agenda");
  const agenda = useMeetingStore((s) => s.agenda);
  const startTime = useMeetingStore((s) => s.meta.startTime);
  const addAgendaItem = useMeetingStore((s) => s.addAgendaItem);
  const schedule = scheduleFor(agenda, startTime);

  return (
    <section>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">
          {t("heading")}
        </h2>
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[11.5px] text-muted">
          {t("count", { count: agenda.length })}
        </span>
      </div>

      <Card>
        {agenda.map((item, index) => (
          <AgendaItemRow
            key={item.id}
            item={item}
            index={index}
            startsAt={schedule[index].start}
          />
        ))}
      </Card>

      <button
        type="button"
        onClick={addAgendaItem}
        className="mt-3.5 w-full cursor-pointer rounded-card border-[1.5px] border-dashed border-line bg-card p-3 font-mono text-xs uppercase tracking-[0.1em] text-petrol hover:border-petrol hover:bg-petrol-soft"
      >
        {t("add")}
      </button>
    </section>
  );
}
```

Render `<AgendaList />` after `<MeetingMetaCard />` in `MeetingEditor.tsx`.

- [ ] **Step 7: Run and confirm the tests pass**

Run: `npx vitest run tests/meeting/AgendaList.test.tsx`
Expected: PASS, 9 tests.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add agenda list with running clock times and minute stepper"
```

---

### Task 12: Drag and keyboard reordering

**Files:**
- Create: `src/features/meeting/agenda/SortableAgendaRow.tsx`
- Modify: `src/features/meeting/agenda/AgendaList.tsx`, both message catalogues
- Test: `tests/meeting/agenda-reorder.test.tsx`

**Interfaces:**
- Consumes: `moveAgendaItem(activeId, overId)` from Task 5.
- Produces: `<SortableAgendaRow item index startsAt />`, wrapping `AgendaItemRow` with a dnd-kit sortable handle.

`legacy/index.html:401-442` binds only `dragstart`/`dragover`/`drop`, which never fire from touch — reordering is impossible on a phone today. dnd-kit's `PointerSensor` covers mouse, touch, and pen; its `KeyboardSensor` preserves the existing arrow-key reorder.

**On what is and isn't tested here.** dnd-kit resolves drop targets from element geometry, and jsdom reports every `getBoundingClientRect()` as zero — so neither the pointer nor the keyboard drag can be driven meaningfully in the unit suite. Rather than write tests that pass for the wrong reason, this task tests what jsdom can honestly verify (the handle exists, is a button, and is labelled per row) and pushes the drag itself to explicit manual verification in Step 6. The reordering *logic* is already covered: `moveAgendaItem` has direct unit tests in Task 5.

- [ ] **Step 1: Add the strings**

Add to `agenda` in pt-BR: `"reorder": "Mover item {number}. Use as setas para cima e para baixo."`
Add to `agenda` in en-US: `"reorder": "Move item {number}. Use the up and down arrow keys."`

- [ ] **Step 2: Write the failing test**

Create `tests/meeting/agenda-reorder.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AgendaList } from "@/features/meeting/agenda/AgendaList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  store().initializeDefaults("2026-08-12");
  store().updateAgendaItem(store().agenda[0].id, { title: "Primeiro" });
  store().updateAgendaItem(store().agenda[1].id, { title: "Segundo" });
});

describe("reordering the agenda", () => {
  it("gives every row a labelled drag handle", () => {
    renderWithIntl(<AgendaList />);
    expect(screen.getByRole("button", { name: /Mover item 1/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mover item 2/ })).toBeInTheDocument();
  });

  it("makes the handle keyboard reachable", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AgendaList />);
    const handle = screen.getByRole("button", { name: /Mover item 1/ });
    await user.tab();
    expect(handle).toHaveFocus();
  });

  it("renumbers handle labels after the store reorders", () => {
    const [first, second] = store().agenda.map((i) => i.id);
    store().moveAgendaItem(first, second);
    renderWithIntl(<AgendaList />);
    // "Segundo" now leads, so the handle labelled "item 1" belongs to it.
    expect(store().agenda[0].title).toBe("Segundo");
    expect(screen.getByRole("button", { name: /Mover item 1/ })).toBeInTheDocument();
  });

  it("recomputes clock times after a reorder", () => {
    const [first, second] = store().agenda.map((i) => i.id);
    store().moveAgendaItem(first, second);
    renderWithIntl(<AgendaList />);
    // The 15-minute item now leads, so the second row starts at 09:15.
    expect(screen.getByText("09:15")).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/meeting/agenda-reorder.test.tsx`
Expected: FAIL — no element with an accessible name matching `Mover item 1`.

- [ ] **Step 4: Write the sortable wrapper**

Create `src/features/meeting/agenda/SortableAgendaRow.tsx`:

```tsx
"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTranslations } from "next-intl";
import type { AgendaItem } from "../model/types";
import { AgendaItemRow } from "./AgendaItemRow";

export function SortableAgendaRow({
  item,
  index,
  startsAt,
}: {
  item: AgendaItem;
  index: number;
  startsAt: number;
}) {
  const t = useTranslations("agenda");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? "relative z-10 opacity-40" : ""}
    >
      <AgendaItemRow
        item={item}
        index={index}
        startsAt={startsAt}
        handle={
          <button
            type="button"
            aria-label={t("reorder", { number: index + 1 })}
            {...attributes}
            {...listeners}
            className="mb-0.5 flex h-[22px] w-7 cursor-grab items-center justify-center rounded border-0 bg-transparent text-sm leading-none text-muted hover:bg-petrol-soft hover:text-petrol focus-visible:outline-2 focus-visible:outline-petrol"
          >
            ⠿
          </button>
        }
      />
    </div>
  );
}
```

Install the transform helper if it did not come in transitively:

```bash
npm install @dnd-kit/utilities
```

- [ ] **Step 5: Wire the list to dnd-kit**

Replace the `<Card>` block in `src/features/meeting/agenda/AgendaList.tsx` and add the imports:

```tsx
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableAgendaRow } from "./SortableAgendaRow";
```

Inside the component, above the return:

```tsx
  const moveAgendaItem = useMeetingStore((s) => s.moveAgendaItem);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) moveAgendaItem(String(active.id), String(over.id));
  }
```

And the card becomes:

```tsx
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext
          items={agenda.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          <Card>
            {agenda.map((item, index) => (
              <SortableAgendaRow
                key={item.id}
                item={item}
                index={index}
                startsAt={schedule[index].start}
              />
            ))}
          </Card>
        </SortableContext>
      </DndContext>
```

- [ ] **Step 6: Run the tests, then verify dragging by hand**

Run: `npx vitest run tests/meeting/agenda-reorder.test.tsx`
Expected: PASS, 4 tests.

Then `npm run dev` and confirm all three input methods in a browser — this is the only real coverage the drag gets, so do not skip it:

1. **Mouse:** drag a row by its handle onto another position. It reorders, and the clock column renumbers.
2. **Touch:** repeat in the browser's device-emulation mode. This is the case the original app could not do at all.
3. **Keyboard:** focus a handle, press Space, press ArrowDown, press Space. The row moves.

Stop the dev server.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: replace HTML5 drag with dnd-kit for touch and keyboard reordering"
```

---

### Task 13: The time ribbon

**Files:**
- Create: `src/features/meeting/ribbon/TimeRibbon.tsx`, `src/features/meeting/ribbon/RibbonTooltip.tsx`
- Modify: `src/features/meeting/MeetingEditor.tsx`, both message catalogues
- Test: `tests/meeting/TimeRibbon.test.tsx`

**Interfaces:**
- Consumes: `buildRibbon`, `Segment` (Task 3); store `agenda` and `meta`.
- Produces: `<TimeRibbon />` (sticky dock with the summary line) and `<RibbonTooltip segment position />`.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "ribbon": {
    "title": "Como o tempo se distribui",
    "empty": "Defina os minutos de cada item para ver a distribuição.",
    "target": "alvo",
    "summary": "{total} min · termina {end} · {balance}",
    "onTarget": "no alvo",
    "slack": "{count} min de folga",
    "over": "{count} min acima do alvo",
    "segment": "{label}, {start} às {end}, {minutes} min"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "ribbon": {
    "title": "How the time is distributed",
    "empty": "Set the minutes for each item to see the distribution.",
    "target": "target",
    "summary": "{total} min · ends {end} · {balance}",
    "onTarget": "on target",
    "slack": "{count} min to spare",
    "over": "{count} min over target",
    "segment": "{label}, {start} to {end}, {minutes} min"
  }
```

- [ ] **Step 2: Write the failing tests**

Create `tests/meeting/TimeRibbon.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { TimeRibbon } from "@/features/meeting/ribbon/TimeRibbon";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => store().reset());

function seed(minutes: number[], target = 30) {
  store().setMeta("targetMinutes", target);
  minutes.forEach((m) => {
    store().addAgendaItem();
    const item = store().agenda.at(-1)!;
    store().updateAgendaItem(item.id, { minutes: m });
  });
}

describe("TimeRibbon", () => {
  it("prompts for durations when the agenda has no minutes", () => {
    renderWithIntl(<TimeRibbon />);
    expect(
      screen.getByText("Defina os minutos de cada item para ver a distribuição."),
    ).toBeInTheDocument();
  });

  it("summarises the total, end time, and remaining slack", () => {
    seed([10, 5]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/15 min/)).toBeInTheDocument();
    expect(screen.getByText(/09:15/)).toBeInTheDocument();
    expect(screen.getByText(/15 min de folga/)).toBeInTheDocument();
  });

  it("reports being exactly on target", () => {
    seed([30]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/no alvo/)).toBeInTheDocument();
  });

  it("reports the overrun when the agenda exceeds the target", () => {
    seed([45]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText(/15 min acima do alvo/)).toBeInTheDocument();
  });

  it("renders one segment per timed item, each described for screen readers", () => {
    seed([10, 20]);
    renderWithIntl(<TimeRibbon />);
    const segments = screen.getAllByRole("listitem");
    expect(segments).toHaveLength(2);
    expect(segments[0]).toHaveAccessibleName(/09:00 às 09:10, 10 min/);
  });

  it("shows the target marker only when the agenda overruns", () => {
    seed([10]);
    const { unmount } = renderWithIntl(<TimeRibbon />);
    expect(screen.queryByText("alvo")).not.toBeInTheDocument();
    unmount();

    store().reset();
    seed([60]);
    renderWithIntl(<TimeRibbon />);
    expect(screen.getByText("alvo")).toBeInTheDocument();
  });

  it("reveals a tooltip on hover and hides it on leave", async () => {
    const user = userEvent.setup();
    seed([10, 20]);
    renderWithIntl(<TimeRibbon />);

    await user.hover(screen.getAllByRole("listitem")[0]);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("09:00");

    await user.unhover(screen.getAllByRole("listitem")[0]);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/meeting/TimeRibbon.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 4: Write the tooltip**

Create `src/features/meeting/ribbon/RibbonTooltip.tsx`:

```tsx
"use client";

import type { Segment } from "./ribbon-math";

export function RibbonTooltip({ segment, left }: { segment: Segment; left: string }) {
  return (
    <div
      role="tooltip"
      style={{ left }}
      className="pointer-events-none absolute top-[calc(100%+12px)] z-20 max-w-[260px] -translate-x-1/2 rounded-[9px] bg-ink px-3 py-2.5 text-paper"
    >
      <div className="font-mono text-[10.5px] tracking-[0.09em] text-[#8FC7B9]">
        {segment.start} – {segment.end}
      </div>
      <div className="my-[3px] break-words text-[13.5px] font-semibold leading-tight">
        {segment.label}
      </div>
      <div className="font-mono text-[11px] text-[#9AA6A2]">
        {segment.minutes} min{segment.owner ? ` · ${segment.owner}` : ""}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Write the ribbon**

Create `src/features/meeting/ribbon/TimeRibbon.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import { buildRibbon } from "./ribbon-math";
import { RibbonTooltip } from "./RibbonTooltip";

export function TimeRibbon() {
  const t = useTranslations("ribbon");
  const agenda = useMeetingStore((s) => s.agenda);
  const startTime = useMeetingStore((s) => s.meta.startTime);
  const targetMinutes = useMeetingStore((s) => s.meta.targetMinutes);
  const [hovered, setHovered] = useState<number | null>(null);

  const model = buildRibbon(agenda, {
    startTime,
    targetMinutes,
    fallbackLabel: (index) => `${index + 1}`,
  });

  const balance =
    model.slack === 0
      ? t("onTarget")
      : model.slack > 0
        ? t("slack", { count: model.slack })
        : t("over", { count: Math.abs(model.slack) });

  // Centre of the hovered segment, as a percentage of the ribbon width.
  const tooltipLeft = (() => {
    if (hovered === null) return "0%";
    const before = model.segments
      .slice(0, hovered)
      .reduce((sum, segment) => sum + segment.ratio, 0);
    return `${(before + model.segments[hovered].ratio / 2) * 100}%`;
  })();

  return (
    <div className="sticky top-0 z-[15] mb-4 border-b border-line bg-paper py-2.5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted">
          {t("title")}
        </span>
        <span
          className={`font-mono text-[12.5px] ${model.slack < 0 ? "text-alert" : "text-ink"}`}
        >
          {t("summary", { total: model.total, end: model.end, balance })}
        </span>
      </div>

      <div className="relative">
        <ul
          role="list"
          className="relative m-0 flex h-[34px] list-none overflow-hidden rounded-md border border-line p-0"
        >
          {model.segments.length === 0 ? (
            <li className="flex w-full items-center pl-2.5 font-mono text-[11px] text-muted">
              {t("empty")}
            </li>
          ) : (
            model.segments.map((segment, index) => (
              <li
                key={segment.id}
                aria-label={t("segment", {
                  label: segment.label,
                  start: segment.start,
                  end: segment.end,
                  minutes: segment.minutes,
                })}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  flex: `0 0 ${segment.ratio * 100}%`,
                  background: segment.overTarget ? undefined : segment.color,
                }}
                className={`flex min-w-[2px] items-center justify-center overflow-hidden font-mono text-[10.5px] whitespace-nowrap text-white ${
                  segment.overTarget ? "bg-alert" : ""
                }`}
              >
                {segment.ratio > 0.1 ? segment.minutes : ""}
              </li>
            ))
          )}

          {model.targetRatio !== null ? (
            <span
              style={{ left: `${model.targetRatio * 100}%` }}
              className="absolute inset-y-0 w-0.5 bg-ink opacity-55"
            >
              <span className="absolute -top-4 left-[3px] font-mono text-[9.5px] uppercase tracking-[0.1em] text-ink">
                {t("target")}
              </span>
            </span>
          ) : null}
        </ul>

        {hovered !== null && model.segments[hovered] ? (
          <RibbonTooltip segment={model.segments[hovered]} left={tooltipLeft} />
        ) : null}
      </div>
    </div>
  );
}
```

Render `<TimeRibbon />` between `<MeetingMetaCard />` and `<AgendaList />` in `MeetingEditor.tsx`.

- [ ] **Step 6: Run and confirm the tests pass**

Run: `npx vitest run tests/meeting/TimeRibbon.test.tsx`
Expected: PASS, 7 tests.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add time ribbon with target marker and hover tooltip"
```

---

### Task 14: Action items

**Files:**
- Create: `src/features/meeting/actions/ActionRow.tsx`, `src/features/meeting/actions/ActionList.tsx`
- Modify: `src/features/meeting/MeetingEditor.tsx`, both message catalogues
- Test: `tests/meeting/ActionList.test.tsx`

**Interfaces:**
- Consumes: store `actions`, `addAction`, `updateAction`, `removeAction`.
- Produces: `<ActionList />`, `<ActionRow action index />`.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "actions": {
    "heading": "Ações",
    "action": "Ação",
    "actionPlaceholder": "O que precisa ser feito",
    "owner": "Responsável",
    "due": "Prazo",
    "remove": "Remover ação {number}",
    "add": "+ Adicionar ação"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "actions": {
    "heading": "Action items",
    "action": "Action",
    "actionPlaceholder": "What needs to happen",
    "owner": "Owner",
    "due": "Due",
    "remove": "Remove action {number}",
    "add": "+ Add action"
  }
```

- [ ] **Step 2: Write the failing tests**

Create `tests/meeting/ActionList.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ActionList } from "@/features/meeting/actions/ActionList";
import { useMeetingStore } from "@/features/meeting/model/store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  store().addAction();
});

describe("ActionList", () => {
  it("writes the description", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.type(screen.getByLabelText("Ação"), "Enviar resumo");
    expect(store().actions[0].description).toBe("Enviar resumo");
  });

  it("writes the owner and the due date", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.type(screen.getByLabelText("Responsável"), "Ana");
    await user.type(screen.getByLabelText("Prazo"), "2026-09-01");
    expect(store().actions[0]).toMatchObject({ owner: "Ana", dueDate: "2026-09-01" });
  });

  it("adds and removes rows", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ActionList />);
    await user.click(screen.getByRole("button", { name: "+ Adicionar ação" }));
    expect(store().actions).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Remover ação 1" }));
    expect(store().actions).toHaveLength(1);
  });

  it("renders nothing but the add button when there are no actions", () => {
    store().reset();
    renderWithIntl(<ActionList />);
    expect(screen.queryByLabelText("Ação")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Adicionar ação" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/meeting/ActionList.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 4: Write the row**

Create `src/features/meeting/actions/ActionRow.tsx`:

```tsx
"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { useMeetingStore } from "../model/store";
import type { ActionItem } from "../model/types";

const inputClass =
  "w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none";
const labelClass =
  "mb-1.5 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted";

export function ActionRow({ action, index }: { action: ActionItem; index: number }) {
  const t = useTranslations("actions");
  const ids = { description: useId(), owner: useId(), due: useId() };
  const update = useMeetingStore((s) => s.updateAction);
  const remove = useMeetingStore((s) => s.removeAction);

  return (
    <div className="grid grid-cols-2 items-end gap-3 border-b border-line px-4 py-3.5 last:border-b-0 sm:grid-cols-[1fr_170px_130px_40px]">
      <div className="col-span-2 sm:col-span-1">
        <label htmlFor={ids.description} className={labelClass}>
          {t("action")}
        </label>
        <input
          id={ids.description}
          value={action.description}
          placeholder={t("actionPlaceholder")}
          onChange={(e) => update(action.id, { description: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={ids.owner} className={labelClass}>
          {t("owner")}
        </label>
        <input
          id={ids.owner}
          value={action.owner}
          onChange={(e) => update(action.id, { owner: e.target.value })}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={ids.due} className={labelClass}>
          {t("due")}
        </label>
        <input
          id={ids.due}
          type="date"
          value={action.dueDate}
          onChange={(e) => update(action.id, { dueDate: e.target.value })}
          className={`${inputClass} font-mono`}
        />
      </div>
      <button
        type="button"
        aria-label={t("remove", { number: index + 1 })}
        onClick={() => remove(action.id)}
        className="flex h-[26px] w-[26px] cursor-pointer items-center justify-center rounded-md border-0 bg-transparent font-mono text-[15px] leading-none text-muted hover:bg-alert hover:text-white focus-visible:outline-2 focus-visible:outline-petrol"
      >
        ×
      </button>
    </div>
  );
}
```

- [ ] **Step 5: Write the list**

Create `src/features/meeting/actions/ActionList.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { useMeetingStore } from "../model/store";
import { ActionRow } from "./ActionRow";

export function ActionList() {
  const t = useTranslations("actions");
  const actions = useMeetingStore((s) => s.actions);
  const addAction = useMeetingStore((s) => s.addAction);

  return (
    <section className="mt-9">
      <div className="mb-3 flex items-baseline gap-3">
        <h2 className="font-display text-[19px] font-semibold tracking-[-0.01em]">
          {t("heading")}
        </h2>
        <span className="h-px flex-1 bg-line" />
      </div>

      {actions.length > 0 ? (
        <Card>
          {actions.map((action, index) => (
            <ActionRow key={action.id} action={action} index={index} />
          ))}
        </Card>
      ) : null}

      <button
        type="button"
        onClick={addAction}
        className="mt-3.5 w-full cursor-pointer rounded-card border-[1.5px] border-dashed border-line bg-card p-3 font-mono text-xs uppercase tracking-[0.1em] text-petrol hover:border-petrol hover:bg-petrol-soft"
      >
        {t("add")}
      </button>
    </section>
  );
}
```

Render `<ActionList />` after `<AgendaList />` in `MeetingEditor.tsx`.

- [ ] **Step 6: Run and confirm the tests pass**

Run: `npx vitest run tests/meeting/ActionList.test.tsx`
Expected: PASS, 4 tests.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add action items section"
```

---

### Task 15: Document and calendar generation

**Files:**
- Create: `src/features/export/minutes-document.ts`, `src/features/export/calendar-link.ts`
- Test: `tests/export/minutes-document.test.ts`, `tests/export/calendar-link.test.ts`

**Interfaces:**
- Consumes: `Meeting` (Task 2), `scheduleFor`/`totalMinutes`/`minutesToHHMM` (Task 2).
- Produces:
  - `escapeHtml(value: string): string`
  - `formatDate(iso: string, locale: string): string`
  - `type DocumentStrings` (see below)
  - `renderMinutesDocument(meeting: Meeting, options: { locale: string; strings: DocumentStrings }): string`
  - `documentFileName(subject: string, fallback: string): string`
  - `type CalendarResult = { ok: true; url: string } | { ok: false; reason: "no-date" | "no-duration" }`
  - `buildCalendarLink(meeting, options: { timeZone: string; strings: CalendarStrings }): CalendarResult`

Both modules are pure: no React, no next-intl, no `document`. They receive their strings and locale as arguments, which is exactly what makes the localized-output requirement testable.

- [ ] **Step 1: Write the failing document tests**

Create `tests/export/minutes-document.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  documentFileName,
  escapeHtml,
  formatDate,
  renderMinutesDocument,
  type DocumentStrings,
} from "@/features/export/minutes-document";
import type { Meeting } from "@/features/meeting/model/types";

const strings: DocumentStrings = {
  minutesTitle: "Ata",
  agenda: "Pauta",
  actions: "Ações",
  attendees: "Participantes",
  location: "Local",
  link: "Link",
  time: "Hora",
  item: "Item",
  owner: "Responsável",
  duration: "Tempo",
  notes: "Decisões / observações",
  action: "Ação",
  due: "Prazo",
  total: "Total",
  untitledItem: (n) => `Item ${n}`,
};

const meeting: Meeting = {
  meta: {
    subject: "Alinhamento",
    date: "2026-08-12",
    startTime: "09:00",
    targetMinutes: 30,
    location: "Sala 4",
    link: "https://meet.google.com/abc",
  },
  participants: [
    { id: "p1", name: "Ana Souza", email: "ana@x.com" },
    { id: "p2", name: "Bruno" },
  ],
  agenda: [
    { id: "a1", title: "Orçamento", owner: "Ana", minutes: 10, note: "Aprovado" },
    { id: "a2", title: "", owner: "", minutes: 20, note: "" },
  ],
  actions: [{ id: "x1", description: "Enviar resumo", owner: "Bruno", dueDate: "2026-09-01" }],
};

const render = (m: Meeting = meeting, locale = "pt-BR") =>
  renderMinutesDocument(m, { locale, strings });

describe("escapeHtml", () => {
  it("neutralises markup characters", () => {
    expect(escapeHtml('<b>&"x"</b>')).toBe("&lt;b&gt;&amp;&quot;x&quot;&lt;/b&gt;");
  });
});

describe("formatDate", () => {
  it("formats for pt-BR", () => {
    expect(formatDate("2026-08-12", "pt-BR")).toBe("12/08/2026");
  });

  it("formats for en-US", () => {
    expect(formatDate("2026-08-12", "en-US")).toBe("8/12/2026");
  });

  it("returns an empty string for a missing date", () => {
    expect(formatDate("", "pt-BR")).toBe("");
  });
});

describe("renderMinutesDocument", () => {
  it("titles the document with the subject", () => {
    expect(render()).toContain("Ata — Alinhamento");
  });

  it("lists participants by name", () => {
    const html = render();
    expect(html).toContain("Ana Souza");
    expect(html).toContain("Bruno");
  });

  it("emits a row per agenda item with its clock time and duration", () => {
    const html = render();
    expect(html).toContain("<td>09:00</td>");
    expect(html).toContain("Orçamento");
    expect(html).toContain("<td>09:10</td>");
  });

  it("falls back to a numbered label for untitled items", () => {
    expect(render()).toContain("Item 2");
  });

  it("totals the agenda minutes", () => {
    expect(render()).toContain("30 min");
  });

  it("includes location and link only when present", () => {
    expect(render()).toContain("Sala 4");
    const bare: Meeting = { ...meeting, meta: { ...meeting.meta, location: "", link: "" } };
    expect(render(bare)).not.toContain("Local:");
  });

  it("keeps a placeholder row when there are no actions", () => {
    const none: Meeting = { ...meeting, actions: [] };
    expect(render(none)).toContain("&nbsp;");
  });

  it("escapes user text so a title cannot inject markup", () => {
    const nasty: Meeting = {
      ...meeting,
      agenda: [{ id: "a1", title: "<script>alert(1)</script>", owner: "", minutes: 5, note: "" }],
    };
    const html = render(nasty);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("uses the locale for its headings and dates", () => {
    const english = renderMinutesDocument(meeting, {
      locale: "en-US",
      strings: { ...strings, agenda: "Agenda", minutesTitle: "Minutes" },
    });
    expect(english).toContain("Minutes — Alinhamento");
    expect(english).toContain("Agenda");
    expect(english).toContain("8/12/2026");
  });
});

describe("documentFileName", () => {
  it("slugifies the subject", () => {
    expect(documentFileName("Alinhamento de Sprint", "reuniao")).toBe(
      "ata-alinhamento-de-sprint.doc",
    );
  });

  it("strips accents and punctuation", () => {
    expect(documentFileName("Reunião: Orçamento!", "reuniao")).toBe("ata-reuniao-orcamento.doc");
  });

  it("falls back when the subject is empty", () => {
    expect(documentFileName("", "reuniao")).toBe("ata-reuniao.doc");
  });
});
```

- [ ] **Step 2: Run and confirm failure**

Run: `npx vitest run tests/export/minutes-document.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the document generator**

Create `src/features/export/minutes-document.ts`:

```ts
import { minutesToHHMM, scheduleFor, totalMinutes } from "@/features/meeting/model/time";
import type { Meeting } from "@/features/meeting/model/types";

export type DocumentStrings = {
  minutesTitle: string;
  agenda: string;
  actions: string;
  attendees: string;
  location: string;
  link: string;
  time: string;
  item: string;
  owner: string;
  duration: string;
  notes: string;
  action: string;
  due: string;
  total: string;
  untitledItem: (number: number) => string;
};

export function escapeHtml(value: string): string {
  return (value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function formatDate(iso: string, locale: string): string {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Intl.DateTimeFormat(locale).format(new Date(year, month - 1, day));
}

export function documentFileName(subject: string, fallback: string): string {
  const slug = (subject.trim() || fallback)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `ata-${slug || fallback}.doc`;
}

export function renderMinutesDocument(
  meeting: Meeting,
  { locale, strings }: { locale: string; strings: DocumentStrings },
): string {
  const { meta, participants, agenda, actions } = meeting;
  const schedule = scheduleFor(agenda, meta.startTime);
  const total = totalMinutes(agenda);

  const agendaRows = agenda
    .map((item, index) => {
      const title = item.title.trim() || strings.untitledItem(index + 1);
      return (
        `<tr><td>${minutesToHHMM(schedule[index].start)}</td>` +
        `<td>${escapeHtml(title)}</td>` +
        `<td>${escapeHtml(item.owner)}</td>` +
        `<td>${item.minutes} min</td>` +
        `<td>${escapeHtml(item.note)}</td></tr>`
      );
    })
    .join("");

  const filled = actions.filter((a) => a.description || a.owner || a.dueDate);
  const actionRows = filled.length
    ? filled
        .map(
          (a) =>
            `<tr><td>${escapeHtml(a.description)}</td>` +
            `<td>${escapeHtml(a.owner)}</td>` +
            `<td>${formatDate(a.dueDate, locale)}</td></tr>`,
        )
        .join("")
    : "<tr><td>&nbsp;</td><td></td><td></td></tr>";

  const attendees = participants.map((p) => escapeHtml(p.name)).join(", ");
  const extras =
    (meta.location
      ? `<p style="margin:0 0 4pt"><b>${strings.location}:</b> ${escapeHtml(meta.location)}</p>`
      : "") +
    (meta.link
      ? `<p style="margin:0 0 4pt"><b>${strings.link}:</b> <a href="${escapeHtml(meta.link)}">${escapeHtml(meta.link)}</a></p>`
      : "");

  const endTime = minutesToHHMM(schedule.at(-1)?.end ?? 0);

  return (
    '<meta charset="utf-8">' +
    '<div style="font-family:Arial,sans-serif;font-size:11pt;color:#111">' +
    `<h1 style="font-size:18pt;margin:0 0 4pt">${strings.minutesTitle} — ${escapeHtml(meta.subject)}</h1>` +
    `<p style="margin:0 0 12pt;color:#555">${formatDate(meta.date, locale)} · ${meta.startTime} – ${endTime} (${total} min)</p>` +
    extras +
    `<p style="margin:0 0 14pt"><b>${strings.attendees}:</b> ${attendees}</p>` +
    `<h2 style="font-size:13pt;margin:0 0 6pt">${strings.agenda}</h2>` +
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:10pt">' +
    `<tr style="background:#EFEFEF"><th align="left">${strings.time}</th><th align="left">${strings.item}</th>` +
    `<th align="left">${strings.owner}</th><th align="left">${strings.duration}</th><th align="left">${strings.notes}</th></tr>` +
    agendaRows +
    `<tr><td></td><td></td><td align="right"><b>${strings.total}</b></td><td><b>${total} min</b></td><td></td></tr>` +
    "</table>" +
    `<h2 style="font-size:13pt;margin:16pt 0 6pt">${strings.actions}</h2>` +
    '<table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:10pt">' +
    `<tr style="background:#EFEFEF"><th align="left">${strings.action}</th><th align="left">${strings.owner}</th><th align="left">${strings.due}</th></tr>` +
    actionRows +
    "</table></div>"
  );
}
```

- [ ] **Step 4: Confirm the document tests pass**

Run: `npx vitest run tests/export/minutes-document.test.ts`
Expected: PASS, 17 tests.

- [ ] **Step 5: Write the failing calendar tests**

Create `tests/export/calendar-link.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildCalendarLink, type CalendarStrings } from "@/features/export/calendar-link";
import type { Meeting } from "@/features/meeting/model/types";

const strings: CalendarStrings = {
  agendaHeading: "Pauta",
  untitledItem: (n) => `Item ${n}`,
  linkLabel: "Link",
  fallbackTitle: "Reunião",
};

const meeting: Meeting = {
  meta: {
    subject: "Alinhamento",
    date: "2026-08-12",
    startTime: "09:00",
    targetMinutes: 30,
    location: "Sala 4",
    link: "https://meet.google.com/abc",
  },
  participants: [],
  agenda: [
    { id: "a1", title: "Orçamento", owner: "Ana", minutes: 10, note: "" },
    { id: "a2", title: "", owner: "", minutes: 20, note: "" },
  ],
  actions: [],
};

const build = (m: Meeting = meeting) =>
  buildCalendarLink(m, { timeZone: "America/Sao_Paulo", strings });

describe("buildCalendarLink", () => {
  it("refuses without a date", () => {
    const result = build({ ...meeting, meta: { ...meeting.meta, date: "" } });
    expect(result).toEqual({ ok: false, reason: "no-date" });
  });

  it("refuses when the agenda has no minutes", () => {
    const result = build({ ...meeting, agenda: [] });
    expect(result).toEqual({ ok: false, reason: "no-duration" });
  });

  it("spans the meeting start to its computed end", () => {
    const result = build();
    expect(result.ok).toBe(true);
    const url = new URL((result as { ok: true; url: string }).url);
    expect(url.searchParams.get("dates")).toBe("20260812T090000/20260812T093000");
  });

  it("carries the subject, location, and time zone", () => {
    const url = new URL((build() as { ok: true; url: string }).url);
    expect(url.searchParams.get("text")).toBe("Alinhamento");
    expect(url.searchParams.get("location")).toBe("Sala 4");
    expect(url.searchParams.get("ctz")).toBe("America/Sao_Paulo");
  });

  it("falls back to a generic title when the subject is blank", () => {
    const url = new URL(
      (build({ ...meeting, meta: { ...meeting.meta, subject: "" } }) as { ok: true; url: string })
        .url,
    );
    expect(url.searchParams.get("text")).toBe("Reunião");
  });

  it("falls back to the meeting link when there is no location", () => {
    const url = new URL(
      (build({ ...meeting, meta: { ...meeting.meta, location: "" } }) as { ok: true; url: string })
        .url,
    );
    expect(url.searchParams.get("location")).toBe("https://meet.google.com/abc");
  });

  it("writes the agenda into the description with clock times", () => {
    const url = new URL((build() as { ok: true; url: string }).url);
    const details = url.searchParams.get("details") ?? "";
    expect(details).toContain("Pauta (30 min)");
    expect(details).toContain("09:00 · Orçamento (10 min) — Ana");
    expect(details).toContain("09:10 · Item 2 (20 min)");
    expect(details).toContain("Link: https://meet.google.com/abc");
  });
});
```

- [ ] **Step 6: Run and confirm failure**

Run: `npx vitest run tests/export/calendar-link.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 7: Implement the calendar link**

Create `src/features/export/calendar-link.ts`:

```ts
import { hhmmToMinutes, minutesToHHMM, scheduleFor, totalMinutes } from "@/features/meeting/model/time";
import type { Meeting } from "@/features/meeting/model/types";

export type CalendarStrings = {
  agendaHeading: string;
  untitledItem: (number: number) => string;
  linkLabel: string;
  fallbackTitle: string;
};

export type CalendarResult =
  | { ok: true; url: string }
  | { ok: false; reason: "no-date" | "no-duration" };

/** Google Calendar's floating local timestamp: yyyymmddThhmmss, paired with a ctz parameter. */
function stamp(date: string, minutesOfDay: number): string {
  const [year, month, day] = date.split("-");
  const clock = minutesToHHMM(minutesOfDay).replace(":", "");
  return `${year}${month}${day}T${clock}00`;
}

export function buildCalendarLink(
  meeting: Meeting,
  { timeZone, strings }: { timeZone: string; strings: CalendarStrings },
): CalendarResult {
  const { meta, agenda } = meeting;
  if (!meta.date) return { ok: false, reason: "no-date" };

  const total = totalMinutes(agenda);
  if (total === 0) return { ok: false, reason: "no-duration" };

  const startMinutes = hhmmToMinutes(meta.startTime);
  const schedule = scheduleFor(agenda, meta.startTime);

  const lines = agenda.map((item, index) => {
    const title = item.title.trim() || strings.untitledItem(index + 1);
    const owner = item.owner.trim() ? ` — ${item.owner.trim()}` : "";
    return `${minutesToHHMM(schedule[index].start)} · ${title} (${item.minutes} min)${owner}`;
  });

  const details =
    `${strings.agendaHeading} (${total} min)\n${lines.join("\n")}` +
    (meta.link ? `\n\n${strings.linkLabel}: ${meta.link}` : "");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: meta.subject.trim() || strings.fallbackTitle,
    dates: `${stamp(meta.date, startMinutes)}/${stamp(meta.date, startMinutes + total)}`,
    details,
    location: meta.location.trim() || meta.link.trim(),
    ctz: timeZone,
  });

  return { ok: true, url: `https://calendar.google.com/calendar/render?${params}` };
}
```

- [ ] **Step 8: Confirm the calendar tests pass**

Run: `npx vitest run tests/export/calendar-link.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "feat: add pure localized minutes document and calendar link builders"
```

---

### Task 16: The export bar

**Files:**
- Create: `src/features/export/useDocumentStrings.ts`, `src/features/export/ExportBar.tsx`
- Modify: `src/features/meeting/MeetingEditor.tsx`, `src/app/[locale]/layout.tsx` (mount `<Toaster />`), both message catalogues
- Test: `tests/export/ExportBar.test.tsx`

**Interfaces:**
- Consumes: `renderMinutesDocument`, `documentFileName` (Task 15), `buildCalendarLink` (Task 15), `useToastStore` (Task 7).
- Produces: `useDocumentStrings(): { document: DocumentStrings; calendar: CalendarStrings }` and `<ExportBar />`.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "export": {
    "hint": "Gere o arquivo e abra no Google Docs, ou copie e cole direto.",
    "calendar": "Google Agenda",
    "copy": "Copiar ata",
    "print": "Imprimir / PDF",
    "download": "Baixar documento",
    "copied": "Ata copiada — cole em um Google Doc.",
    "copyFailed": "A cópia foi bloqueada aqui. Use Baixar documento.",
    "downloaded": "Documento baixado — envie ao Drive e abra com Google Docs.",
    "needDate": "Defina a data da reunião primeiro.",
    "needDuration": "Defina os minutos dos itens para calcular a duração."
  },
  "document": {
    "minutesTitle": "Ata",
    "agenda": "Pauta",
    "actions": "Ações",
    "attendees": "Participantes",
    "location": "Local",
    "link": "Link",
    "time": "Hora",
    "item": "Item",
    "owner": "Responsável",
    "duration": "Tempo",
    "notes": "Decisões / observações",
    "action": "Ação",
    "due": "Prazo",
    "total": "Total",
    "untitledItem": "Item {number}",
    "fallbackTitle": "Reunião",
    "fallbackFileName": "reuniao"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "export": {
    "hint": "Generate the file and open it in Google Docs, or copy and paste it directly.",
    "calendar": "Google Calendar",
    "copy": "Copy minutes",
    "print": "Print / PDF",
    "download": "Download document",
    "copied": "Minutes copied — paste into a Google Doc.",
    "copyFailed": "Copying was blocked here. Use Download document.",
    "downloaded": "Document downloaded — upload it to Drive and open with Google Docs.",
    "needDate": "Set the meeting date first.",
    "needDuration": "Set the item minutes to compute the duration."
  },
  "document": {
    "minutesTitle": "Minutes",
    "agenda": "Agenda",
    "actions": "Action items",
    "attendees": "Attendees",
    "location": "Location",
    "link": "Link",
    "time": "Time",
    "item": "Item",
    "owner": "Owner",
    "duration": "Duration",
    "notes": "Decisions / notes",
    "action": "Action",
    "due": "Due",
    "total": "Total",
    "untitledItem": "Item {number}",
    "fallbackTitle": "Meeting",
    "fallbackFileName": "meeting"
  }
```

- [ ] **Step 2: Write the failing tests**

Create `tests/export/ExportBar.test.tsx`:

```tsx
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExportBar } from "@/features/export/ExportBar";
import { useMeetingStore } from "@/features/meeting/model/store";
import { useToastStore } from "@/components/ui/toast-store";
import { renderWithIntl } from "../test-utils";

const store = () => useMeetingStore.getState();

beforeEach(() => {
  store().reset();
  useToastStore.getState().dismiss();
  vi.restoreAllMocks();
});

function seedUsableMeeting() {
  store().setMeta("subject", "Alinhamento");
  store().setMeta("date", "2026-08-12");
  store().addAgendaItem();
}

describe("ExportBar", () => {
  it("opens Google Calendar with a prefilled event", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(open).toHaveBeenCalledWith(
      expect.stringContaining("calendar.google.com/calendar/render"),
      "_blank",
    );
  });

  it("warns instead of opening a calendar without a date", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    store().addAgendaItem();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(open).not.toHaveBeenCalled();
    expect(useToastStore.getState().message).toBe("Defina a data da reunião primeiro.");
  });

  it("warns when no item has any minutes", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "open").mockImplementation(() => null);
    store().setMeta("date", "2026-08-12");
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Google Agenda" }));

    expect(useToastStore.getState().message).toBe(
      "Defina os minutos dos itens para calcular a duração.",
    );
  });

  it("copies the minutes as rich HTML", async () => {
    const user = userEvent.setup();
    const write = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { write } });
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Copiar ata" }));

    await waitFor(() => expect(write).toHaveBeenCalled());
    expect(useToastStore.getState().message).toBe("Ata copiada — cole em um Google Doc.");
  });

  it("reports a blocked copy rather than failing silently", async () => {
    const user = userEvent.setup();
    Object.assign(navigator, {
      clipboard: { write: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Copiar ata" }));

    await waitFor(() =>
      expect(useToastStore.getState().message).toBe(
        "A cópia foi bloqueada aqui. Use Baixar documento.",
      ),
    );
  });

  it("downloads a document named after the subject", async () => {
    const user = userEvent.setup();
    const createObjectURL = vi.fn(() => "blob:fake");
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    seedUsableMeeting();
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Baixar documento" }));

    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(useToastStore.getState().message).toContain("Documento baixado");
  });

  it("prints", async () => {
    const user = userEvent.setup();
    const print = vi.fn();
    Object.assign(window, { print });
    renderWithIntl(<ExportBar />);

    await user.click(screen.getByRole("button", { name: "Imprimir / PDF" }));

    expect(print).toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/export/ExportBar.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 4: Write the strings adapter**

Create `src/features/export/useDocumentStrings.ts`:

```ts
"use client";

import { useTranslations } from "next-intl";
import type { CalendarStrings } from "./calendar-link";
import type { DocumentStrings } from "./minutes-document";

export function useDocumentStrings(): {
  document: DocumentStrings;
  calendar: CalendarStrings;
  fallbackFileName: string;
} {
  const t = useTranslations("document");

  const untitledItem = (number: number) => t("untitledItem", { number });

  return {
    document: {
      minutesTitle: t("minutesTitle"),
      agenda: t("agenda"),
      actions: t("actions"),
      attendees: t("attendees"),
      location: t("location"),
      link: t("link"),
      time: t("time"),
      item: t("item"),
      owner: t("owner"),
      duration: t("duration"),
      notes: t("notes"),
      action: t("action"),
      due: t("due"),
      total: t("total"),
      untitledItem,
    },
    calendar: {
      agendaHeading: t("agenda"),
      untitledItem,
      linkLabel: t("link"),
      fallbackTitle: t("fallbackTitle"),
    },
    fallbackFileName: t("fallbackFileName"),
  };
}
```

- [ ] **Step 5: Write the export bar**

Create `src/features/export/ExportBar.tsx`:

```tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToastStore } from "@/components/ui/toast-store";
import { useMeetingStore } from "@/features/meeting/model/store";
import type { Meeting } from "@/features/meeting/model/types";
import { buildCalendarLink } from "./calendar-link";
import { documentFileName, renderMinutesDocument } from "./minutes-document";
import { useDocumentStrings } from "./useDocumentStrings";

export function ExportBar() {
  const t = useTranslations("export");
  const locale = useLocale();
  const strings = useDocumentStrings();
  const showToast = useToastStore((s) => s.show);

  function currentMeeting(): Meeting {
    const { meta, participants, agenda, actions } = useMeetingStore.getState();
    return { meta, participants, agenda, actions };
  }

  function html(): string {
    return renderMinutesDocument(currentMeeting(), { locale, strings: strings.document });
  }

  function onCalendar() {
    const result = buildCalendarLink(currentMeeting(), {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      strings: strings.calendar,
    });
    if (!result.ok) {
      showToast(result.reason === "no-date" ? t("needDate") : t("needDuration"));
      return;
    }
    window.open(result.url, "_blank");
  }

  async function onCopy() {
    const markup = html();
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([markup], { type: "text/html" }),
          "text/plain": new Blob([markup.replace(/<[^>]+>/g, " ")], { type: "text/plain" }),
        }),
      ]);
      showToast(t("copied"));
    } catch {
      showToast(t("copyFailed"));
    }
  }

  function onDownload() {
    const meeting = currentMeeting();
    const blob = new Blob([`﻿${html()}`], { type: "application/msword" });
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(blob);
    anchor.download = documentFileName(meeting.meta.subject, strings.fallbackFileName);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    showToast(t("downloaded"));
  }

  return (
    <div className="sticky bottom-3.5 z-[14] mt-9 flex flex-wrap items-center gap-2.5 rounded-card bg-ink px-3.5 py-3 print:hidden">
      <span className="mr-auto font-mono text-[11px] text-[#9AA6A2]">{t("hint")}</span>
      <Button onClick={onCalendar}>{t("calendar")}</Button>
      <Button onClick={onCopy}>{t("copy")}</Button>
      <Button onClick={() => window.print()}>{t("print")}</Button>
      <Button variant="primary" onClick={onDownload}>
        {t("download")}
      </Button>
    </div>
  );
}
```

Render `<ExportBar />` last in `MeetingEditor.tsx`, and mount `<Toaster />` inside `NextIntlClientProvider` in `src/app/[locale]/layout.tsx`.

Note the deliberate use of `useMeetingStore.getState()` inside the handlers rather than subscribing: the export bar does not need to re-render as the draft changes, and reading at click time always yields the current draft.

- [ ] **Step 6: Run and confirm the tests pass**

Run: `npx vitest run tests/export/ExportBar.test.tsx`
Expected: PASS, 7 tests.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add export bar with copy, download, print, and calendar"
```

---

### Task 17: Location field and map

**Files:**
- Create: `src/features/location/geocoding.ts`, `src/features/location/MapPreview.tsx`, `src/features/location/LocationField.tsx`
- Modify: `src/features/meeting/MeetingMetaCard.tsx`, both message catalogues
- Test: `tests/location/geocoding.test.ts`, `tests/location/LocationField.test.tsx`

**Interfaces:**
- Consumes: `useSuggestions`, `SuggestionList` (Task 7); store `meta.location`.
- Produces:
  - `type PlaceSuggestion = { primary: string; secondary: string }`
  - `toSuggestion(properties: PhotonProperties): PlaceSuggestion | null`
  - `photonSource: SuggestionSource<PlaceSuggestion>`
  - `mapsSearchUrl(query: string): string`, `mapsEmbedUrl(query: string): string`
  - `<LocationField />`, `<MapPreview query onClose />`

Per the spec, the `viaIA` fallback in `legacy/index.html:654-680` is **not** ported. It POSTs to `api.anthropic.com` from the browser with no API key and no CORS allowance, so it can never succeed. When Photon is unavailable the field simply stays free text, which is what already happens.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "location": {
    "openMaps": "Abrir no Maps",
    "showMap": "Mostrar mapa aqui",
    "hideMap": "Esconder mapa",
    "needLocation": "Preencha o local para abrir no Maps.",
    "needLocationMap": "Preencha o local para ver o mapa.",
    "source": "Endereços do OpenStreetMap",
    "mapTitle": "Mapa do local",
    "mapHint": "Mapa não bateu com o endereço? Use Abrir no Maps."
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "location": {
    "openMaps": "Open in Maps",
    "showMap": "Show map here",
    "hideMap": "Hide map",
    "needLocation": "Enter a location to open it in Maps.",
    "needLocationMap": "Enter a location to see the map.",
    "source": "Addresses from OpenStreetMap",
    "mapTitle": "Map of the location",
    "mapHint": "Map didn't match the address? Use Open in Maps."
  }
```

- [ ] **Step 2: Write the failing geocoding tests**

Create `tests/location/geocoding.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { mapsEmbedUrl, mapsSearchUrl, photonSource, toSuggestion } from "@/features/location/geocoding";

afterEach(() => vi.unstubAllGlobals());

describe("toSuggestion", () => {
  it("combines the name with the street and number", () => {
    expect(
      toSuggestion({
        name: "Padaria",
        street: "Rua Augusta",
        housenumber: "100",
        city: "São Paulo",
        state: "SP",
      }),
    ).toEqual({ primary: "Padaria — Rua Augusta, 100", secondary: "São Paulo · SP" });
  });

  it("falls back to the street when there is no name", () => {
    expect(toSuggestion({ street: "Rua Augusta", city: "São Paulo" })).toEqual({
      primary: "Rua Augusta",
      secondary: "São Paulo",
    });
  });

  it("promotes the region when nothing more specific exists", () => {
    expect(toSuggestion({ city: "Recife", country: "Brasil" })).toEqual({
      primary: "Recife",
      secondary: "Recife · Brasil",
    });
  });

  it("rejects a feature with nothing usable", () => {
    expect(toSuggestion({})).toBeNull();
  });
});

describe("photonSource", () => {
  it("maps the API response into suggestions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ features: [{ properties: { street: "Rua A", city: "SP" } }] }),
      }),
    );
    const found = await photonSource.search("rua a", new AbortController().signal);
    expect(found).toEqual([{ primary: "Rua A", secondary: "SP" }]);
  });

  it("returns nothing when the service is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    await expect(photonSource.search("rua a", new AbortController().signal)).resolves.toEqual([]);
  });

  it("returns nothing on a non-OK response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(photonSource.search("rua a", new AbortController().signal)).resolves.toEqual([]);
  });
});

describe("map URLs", () => {
  it("encodes the query for search and embed", () => {
    expect(mapsSearchUrl("Rua A, 10")).toContain("query=Rua%20A%2C%2010");
    expect(mapsEmbedUrl("Rua A, 10")).toContain("output=embed");
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/location/geocoding.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement geocoding**

Create `src/features/location/geocoding.ts`:

```ts
import type { SuggestionSource } from "@/components/ui/useSuggestions";

export type PhotonProperties = {
  name?: string;
  street?: string;
  housenumber?: string;
  district?: string;
  city?: string;
  state?: string;
  country?: string;
};

export type PlaceSuggestion = { primary: string; secondary: string };

const REQUEST_TIMEOUT_MS = 4000;

export function toSuggestion(properties: PhotonProperties): PlaceSuggestion | null {
  const street =
    properties.housenumber && properties.street
      ? `${properties.street}, ${properties.housenumber}`
      : undefined;

  const primary =
    [properties.name, street]
      .filter(Boolean)
      .filter((value, index, all) => all.indexOf(value) === index)
      .join(" — ") ||
    properties.street ||
    properties.city ||
    "";

  const secondary = [properties.district, properties.city, properties.state, properties.country]
    .filter(Boolean)
    .join(" · ");

  if (!primary && !secondary) return null;
  return primary
    ? { primary, secondary }
    : { primary: secondary, secondary };
}

export const photonSource: SuggestionSource<PlaceSuggestion> = {
  async search(query, signal) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    signal.addEventListener("abort", () => controller.abort());

    try {
      const response = await fetch(
        `https://photon.komoot.io/api/?lang=pt&limit=5&q=${encodeURIComponent(query)}`,
        { signal: controller.signal },
      );
      if (!response.ok) return [];
      const data: { features?: { properties: PhotonProperties }[] } = await response.json();
      return (data.features ?? [])
        .map((feature) => toSuggestion(feature.properties))
        .filter((suggestion): suggestion is PlaceSuggestion => suggestion !== null);
    } catch {
      // The field stays usable as free text when the service is unreachable.
      return [];
    } finally {
      clearTimeout(timeout);
    }
  },
};

export function mapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function mapsEmbedUrl(query: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
}
```

The local `AbortController` wraps the one `useSuggestions` supplies so the 4-second timeout from the original file survives: either the hook superseding the query or the timer elapsing aborts the request.

- [ ] **Step 5: Confirm the geocoding tests pass**

Run: `npx vitest run tests/location/geocoding.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 6: Write the map preview**

Create `src/features/location/MapPreview.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { mapsEmbedUrl } from "./geocoding";

export function MapPreview({ query }: { query: string }) {
  const t = useTranslations("location");

  return (
    <div className="mt-2.5 overflow-hidden rounded-lg border border-line bg-[#EDEFEA]">
      <iframe
        title={t("mapTitle")}
        src={mapsEmbedUrl(query)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="block h-[220px] w-full border-0"
      />
      <p className="border-t border-line p-2.5 font-mono text-[11px] leading-normal text-muted">
        {t("mapHint")}
      </p>
    </div>
  );
}
```

- [ ] **Step 7: Write the location field**

Create `src/features/location/LocationField.tsx`:

```tsx
"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { SuggestionList } from "@/components/ui/SuggestionList";
import { useSuggestions } from "@/components/ui/useSuggestions";
import { useToastStore } from "@/components/ui/toast-store";
import { useMeetingStore } from "@/features/meeting/model/store";
import { mapsSearchUrl, photonSource, type PlaceSuggestion } from "./geocoding";
import { MapPreview } from "./MapPreview";

export function LocationField() {
  const t = useTranslations("location");
  const app = useTranslations("app");
  const meta = useTranslations("meta");
  const inputId = useId();
  const listboxId = useId();

  const location = useMeetingStore((s) => s.meta.location);
  const setMeta = useMeetingStore((s) => s.setMeta);
  const showToast = useToastStore((s) => s.show);
  const [mapOpen, setMapOpen] = useState(false);

  const { items, highlighted, setHighlighted, moveHighlight, close } = useSuggestions(
    photonSource,
    location,
    { minChars: 3, debounceMs: 400 },
  );

  function choose(suggestion: PlaceSuggestion) {
    setMeta("location", [suggestion.primary, suggestion.secondary].filter(Boolean).join(", "));
    close();
    setMapOpen(false);
  }

  return (
    <Field
      label={meta("location")}
      htmlFor={inputId}
      optional={app("optional")}
      className="col-span-full"
    >
      <div className="relative">
        <input
          id={inputId}
          value={location}
          role="combobox"
          aria-expanded={items.length > 0}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder={meta("locationPlaceholder")}
          onChange={(e) => {
            setMeta("location", e.target.value);
            setMapOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              moveHighlight(1);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              moveHighlight(-1);
            } else if (e.key === "Enter" && highlighted >= 0 && items[highlighted]) {
              e.preventDefault();
              choose(items[highlighted]);
            } else if (e.key === "Escape") {
              close();
            }
          }}
          className="w-full border-0 border-b-[1.5px] border-line bg-transparent py-1 text-ink focus:border-petrol focus:outline-none"
        />

        <SuggestionList
          id={listboxId}
          items={items}
          highlighted={highlighted}
          label={meta("location")}
          footer={t("source")}
          onHover={setHighlighted}
          onPick={choose}
          renderItem={(place) => (
            <>
              {place.primary}
              {place.secondary ? (
                <span className="block font-mono text-[10.5px] text-muted">{place.secondary}</span>
              ) : null}
            </>
          )}
        />
      </div>

      <div className="mt-1.5 flex flex-wrap gap-1">
        <Button
          variant="ghost"
          onClick={() => {
            if (!location.trim()) return showToast(t("needLocation"));
            window.open(mapsSearchUrl(location.trim()), "_blank");
          }}
        >
          {t("openMaps")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            if (!location.trim()) return showToast(t("needLocationMap"));
            setMapOpen((open) => !open);
          }}
        >
          {mapOpen ? t("hideMap") : t("showMap")}
        </Button>
      </div>

      {mapOpen && location.trim() ? <MapPreview query={location.trim()} /> : null}
    </Field>
  );
}
```

- [ ] **Step 8: Write the field tests**

Create `tests/location/LocationField.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocationField } from "@/features/location/LocationField";
import { useMeetingStore } from "@/features/meeting/model/store";
import { useToastStore } from "@/components/ui/toast-store";
import { renderWithIntl } from "../test-utils";

beforeEach(() => {
  useMeetingStore.getState().reset();
  useToastStore.getState().dismiss();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ features: [] }) }));
});

afterEach(() => vi.unstubAllGlobals());

describe("LocationField", () => {
  it("writes the location to the store", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LocationField />);
    await user.type(screen.getByRole("combobox"), "Sala 4");
    expect(useMeetingStore.getState().meta.location).toBe("Sala 4");
  });

  it("warns instead of opening Maps with an empty location", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Abrir no Maps" }));

    expect(open).not.toHaveBeenCalled();
    expect(useToastStore.getState().message).toBe("Preencha o local para abrir no Maps.");
  });

  it("opens Maps with the typed location", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    useMeetingStore.getState().setMeta("location", "Rua A, 10");
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Abrir no Maps" }));

    expect(open).toHaveBeenCalledWith(expect.stringContaining("Rua%20A"), "_blank");
  });

  it("toggles the embedded map", async () => {
    const user = userEvent.setup();
    useMeetingStore.getState().setMeta("location", "Rua A, 10");
    renderWithIntl(<LocationField />);

    await user.click(screen.getByRole("button", { name: "Mostrar mapa aqui" }));
    expect(screen.getByTitle("Mapa do local")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Esconder mapa" }));
    expect(screen.queryByTitle("Mapa do local")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 9: Mount it and run everything**

Add `<LocationField />` to `MeetingMetaCard.tsx`, between the participant field and the link field, and import it.

Run: `npm test && npm run build`
Expected: PASS and a successful build.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: add location field with OpenStreetMap suggestions and map embed

Drops the unreachable Anthropic API fallback from the original file."
```

---

### Task 18: Theme, locale switching, autosave, and print

**Files:**
- Create: `src/components/ui/ThemeToggle.tsx`, `src/components/ui/LocaleSwitcher.tsx`, `src/features/meeting/SaveIndicator.tsx`
- Modify: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/globals.css`, both message catalogues
- Test: `tests/ui/ThemeToggle.test.tsx`

**Interfaces:**
- Consumes: the token layer from Task 1, `useMeetingStore` for the save indicator.
- Produces: `<ThemeToggle />`, `<LocaleSwitcher />`, `<SaveIndicator />`.

The theme script must run before first paint, otherwise a dark-mode user gets a white flash on every load. That is why it is injected as a blocking inline script in `<head>` rather than an effect.

- [ ] **Step 1: Add the strings**

Add to `src/i18n/messages/pt-BR.json`:

```json
  "chrome": {
    "theme": "Alternar tema claro e escuro",
    "language": "Idioma",
    "saved": "Rascunho salvo neste navegador"
  }
```

Add to `src/i18n/messages/en-US.json`:

```json
  "chrome": {
    "theme": "Toggle light and dark theme",
    "language": "Language",
    "saved": "Draft saved in this browser"
  }
```

- [ ] **Step 2: Write the failing theme test**

Create `tests/ui/ThemeToggle.test.tsx`:

```tsx
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle, THEME_KEY } from "@/components/ui/ThemeToggle";
import { renderWithIntl } from "../test-utils";

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("ThemeToggle", () => {
  it("turns dark mode on and records the choice", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ThemeToggle />);

    await user.click(screen.getByRole("button", { name: "Alternar tema claro e escuro" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("turns it back off", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Alternar tema claro e escuro" });

    await user.click(button);
    await user.click(button);

    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("reflects a previously stored preference", () => {
    localStorage.setItem(THEME_KEY, "dark");
    renderWithIntl(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Alternar tema claro e escuro" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});
```

- [ ] **Step 3: Run and confirm failure**

Run: `npx vitest run tests/ui/ThemeToggle.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 4: Implement the toggle**

Create `src/components/ui/ThemeToggle.tsx`:

```tsx
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export const THEME_KEY = "ata:theme:v1";

export function ThemeToggle() {
  const t = useTranslations("chrome");
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // A rejected write only costs the preference, not the toggle.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={t("theme")}
      className="rounded-md border border-line bg-card px-2 py-1 font-mono text-[11px] text-muted hover:text-petrol focus-visible:outline-2 focus-visible:outline-petrol print:hidden"
    >
      {dark ? "☾" : "☀"}
    </button>
  );
}
```

The `aria-pressed` state is read from the DOM class on mount because the pre-paint script has already applied it — reading `localStorage` again here would duplicate that logic.

- [ ] **Step 5: Add the pre-paint script and the locale switcher**

In `src/app/[locale]/layout.tsx`, add inside `<html>` before `<body>`:

```tsx
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('ata:theme:v1');var d=s?s==='dark':matchMedia('(prefers-color-scheme:dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()`,
          }}
        />
      </head>
```

Create `src/components/ui/LocaleSwitcher.tsx`:

```tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { routing } from "@/i18n/routing";

const LABELS: Record<string, string> = { "pt-BR": "PT", "en-US": "EN" };

export function LocaleSwitcher() {
  const t = useTranslations("chrome");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  function switchTo(next: string) {
    const stripped = pathname.replace(new RegExp(`^/(${routing.locales.join("|")})`), "") || "/";
    router.replace(next === routing.defaultLocale ? stripped : `/${next}${stripped}`);
  }

  return (
    <div role="group" aria-label={t("language")} className="flex gap-1 print:hidden">
      {routing.locales.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => switchTo(option)}
          aria-current={option === locale}
          className={`rounded-md border px-2 py-1 font-mono text-[11px] focus-visible:outline-2 focus-visible:outline-petrol ${
            option === locale
              ? "border-petrol bg-petrol-soft text-petrol"
              : "border-line bg-card text-muted hover:text-petrol"
          }`}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 6: Add the save indicator**

Create `src/features/meeting/SaveIndicator.tsx`:

```tsx
"use client";

import { useTranslations } from "next-intl";
import { useMeetingStore } from "./model/store";

export function SaveIndicator() {
  const t = useTranslations("chrome");
  const hydrated = useMeetingStore((s) => s.hydrated);
  if (!hydrated) return null;

  return (
    <p className="font-mono text-[10.5px] text-muted print:hidden">{t("saved")}</p>
  );
}
```

Place `<ThemeToggle />`, `<LocaleSwitcher />`, and `<SaveIndicator />` in a flex row above the `<h1>` in `src/app/[locale]/page.tsx`.

- [ ] **Step 7: Add the print stylesheet**

Append to `src/app/globals.css`:

```css
@media print {
  body {
    background: #fff;
    padding: 0;
  }
  .print\:hidden {
    display: none !important;
  }
  [data-print-hidden] {
    display: none !important;
  }
}
```

Add `data-print-hidden` to the sticky ribbon dock wrapper in `TimeRibbon.tsx`, to both "+ add" buttons, and to the minute steppers — matching `legacy/index.html:220-224`.

- [ ] **Step 8: Verify by hand**

Run: `npm run dev`, then check:
- Toggling the theme persists across a reload with no white flash.
- `PT` / `EN` switch the interface, the exported document headings, and the date format.
- Browser print preview hides the dock, export bar, add buttons, and steppers.
- At a 375px viewport the agenda rows, ribbon, and tag chips all remain usable.

Stop the dev server.

- [ ] **Step 9: Run the suite and commit**

```bash
npm test && npm run build
git add -A
git commit -m "feat: add theme toggle, locale switcher, save indicator, and print styles"
```

---

### Task 19: Parity verification and cleanup

**Files:**
- Create: `README.md` (replacing the empty one)
- Delete: `legacy/index.html`
- Test: `tests/parity.test.ts`

**Interfaces:**
- Consumes: everything.
- Produces: a verified, documented, deployable app with no leftover reference file.

- [ ] **Step 1: Walk the parity checklist against the running app**

Run `npm run dev` and open `legacy/index.html` in a second tab. Confirm each item below behaves equivalently, and **stop and fix anything that fails before continuing**:

- [ ] Subject, date, start time, target duration all edit and persist
- [ ] Participants — now chips; comma, semicolon, Enter, paste, and blur all commit
- [ ] Location autocomplete from OpenStreetMap, "Abrir no Maps", collapsible map embed
- [ ] Meeting link
- [ ] Agenda: add, remove, reorder by drag *and* by keyboard, title, owner, ±5 stepper, note
- [ ] Per-item computed start time and duration label
- [ ] Ribbon: proportional segments, over-target colouring, target line, tooltip, summary line
- [ ] Actions: add, remove, description, owner, due date
- [ ] Export: rich copy, `.doc` download, print, Google Calendar link
- [ ] Print output hides controls
- [ ] Reduced motion honoured
- [ ] Toasts appear and dismiss
- [ ] A reload restores the draft

- [ ] **Step 2: Add a regression test for the draft round-trip**

Create `tests/parity.test.ts`:

```ts
import { beforeEach, describe, expect, it } from "vitest";
import { mergePersisted, useMeetingStore } from "@/features/meeting/model/store";

beforeEach(() => useMeetingStore.getState().reset());

describe("draft round-trip", () => {
  it("restores every field a user can fill in", () => {
    const store = useMeetingStore.getState();
    store.setMeta("subject", "Retro");
    store.setMeta("date", "2026-08-12");
    store.setMeta("location", "Sala 4");
    store.setMeta("link", "https://meet.google.com/abc");
    store.addParticipants([{ id: "p1", name: "Ana", email: "ana@x.com" }]);
    store.addAgendaItem();
    store.updateAgendaItem(useMeetingStore.getState().agenda[0].id, { title: "Orçamento" });
    store.addAction();
    store.updateAction(useMeetingStore.getState().actions[0].id, { description: "Enviar" });

    const snapshot = JSON.parse(
      JSON.stringify({
        meta: useMeetingStore.getState().meta,
        participants: useMeetingStore.getState().participants,
        agenda: useMeetingStore.getState().agenda,
        actions: useMeetingStore.getState().actions,
      }),
    );

    useMeetingStore.getState().reset();
    const restored = mergePersisted(snapshot, useMeetingStore.getState());

    expect(restored.meta.subject).toBe("Retro");
    expect(restored.participants[0].email).toBe("ana@x.com");
    expect(restored.agenda[0].title).toBe("Orçamento");
    expect(restored.actions[0].description).toBe("Enviar");
  });
});
```

Run: `npx vitest run tests/parity.test.ts`
Expected: PASS.

- [ ] **Step 3: Write the README**

Replace `README.md`:

```markdown
# Ata de reunião

Meeting agenda and minutes editor. Plan the agenda, watch the time distribute
against a target, capture decisions, and export the minutes.

Portuguese (pt-BR) and English (en-US).

## Running it

```bash
npm install
npm run dev
```

| Command | Does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm test` | Unit and component tests |
| `npm run build` | Production build |

No environment variables, no accounts, no external services to configure.

## How it is organised

Domain logic lives in pure modules and is tested directly; components render
them.

- `src/features/meeting/model/` — types, Zod schema, time math, Zustand store
- `src/features/meeting/ribbon/ribbon-math.ts` — ribbon geometry
- `src/features/participants/parse-participants.ts` — tag parsing and dedup
- `src/features/export/` — minutes document and calendar link generation
- `src/i18n/messages/` — every user-facing string

The draft is saved to `localStorage` (`ata:draft:v1`) and validated on load, so a
stale or corrupt draft is discarded rather than crashing the editor.

## Deploying

Push to a Git remote and import the repository in Vercel. The defaults are
correct; there is nothing to configure.

## Not included

Google Drive export, Contacts autocomplete, and importing a meeting from Google
Calendar all require OAuth and a Google Cloud project, and are deliberately out
of scope. The "Google Agenda" button uses a plain prefilled URL and needs no
account. See `docs/superpowers/specs/2026-08-12-ata-reuniao-design.md`.
```

- [ ] **Step 4: Remove the reference file**

Only after every checklist item in Step 1 passes:

```bash
git rm legacy/index.html
```

- [ ] **Step 5: Final verification**

```bash
npm test && npm run build && npx tsc --noEmit && npx next lint
```

Expected: all four succeed. Fix anything that does not before committing.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "docs: add README and remove the legacy single-file app

Behaviour parity with legacy/index.html verified against the checklist in
the implementation plan."
```

- [ ] **Step 7: Deploy**

```bash
npx vercel --prod
```

Then confirm on the deployed URL: the draft persists across a reload, `/en-US`
serves English, and the `.doc` download opens correctly in Google Docs.

---

## Notes for the implementer

**Message catalogues are edited in pairs.** `tests/i18n/messages.test.ts` fails the
build if a key exists in one locale and not the other. When a task says "add the
strings", add them to both files.

**The pure modules are the point.** If you find yourself needing `document` or a
React hook inside `time.ts`, `ribbon-math.ts`, `parse-participants.ts`,
`minutes-document.ts`, or `calendar-link.ts`, the logic is in the wrong place.

**Tailwind v4 has no `tailwind.config.js`.** Tokens are declared in the `@theme`
block in `src/app/globals.css`; that is where colours and fonts are changed.

**Store selectors are read one field at a time** (`useMeetingStore((s) => s.meta)`)
rather than destructuring the whole store, so a keystroke in one field does not
re-render every row.
