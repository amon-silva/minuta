# Ata de Reunião — Rewrite Design

**Date:** 2026-08-12
**Status:** Approved, pending implementation plan

## Context

The project is a single 901-line `index.html` with no build step and no dependencies. It
is a meeting agenda and minutes editor in Brazilian Portuguese, and it works: a
time-distribution ribbon, drag-to-reorder agenda items, OpenStreetMap address
autocomplete, `.doc` export, rich clipboard copy, print styles, and a prefilled Google
Calendar link.

Its limits are structural, not cosmetic. All state is module-level `let` bindings lost on
refresh, every render is manual `innerHTML` and `document.createElement`, logic and
presentation are welded together inside functions like `renderFita()`, and there is no way
to test any of it.

## Goals

1. Rewrite as a Next.js + React + TypeScript + Tailwind application, partitioned so that
   pure logic is testable independently of the DOM.
2. Replace the comma-separated participants text input with removable tag chips.
3. Preserve the existing visual identity while refining spacing, contrast, dark mode, and
   mobile.
4. Support pt-BR and en-US in the interface.
5. Lose no existing capability.

## Non-goals

- No backend, no database, no authentication.
- **No Google Cloud project and no GCP configuration of any kind.** No API keys, no
  environment variables, no billing surface.
- No saved history of past meetings. One draft at a time.
- No Google Maps Platform. The keyless embed and OpenStreetMap stay.

## Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Deployment | Vercel | Zero-config for Next.js; leaves room for a later server phase. |
| Persistence | `localStorage` draft | A refresh must not lose work. No database justified for one draft. |
| Participant model | `{ id, name, email? }` | Email is optional now, and is the seam a future Contacts source fills. |
| Visual design | Port, then refine | The current design works; the rewrite is judged on structure, not on relitigating it. |
| Code language | English code, pt-BR + en-US UI | Framework surfaces are English; strings are localized. |
| Tag removal | `×` button on the chip | One misclick must not silently drop a participant; the chip body stays free for later use. |
| Google integration | Deferred entirely | Requires GCP configuration, which is out of scope. See "Deferred". |

## Architecture

### Dependencies

Next.js (App Router), React, TypeScript, Tailwind CSS v4 with its CSS-first `@theme`
configuration, Zustand, Zod, next-intl, dnd-kit, Vitest, and React Testing Library.

Exact versions are resolved at scaffold time from the registry rather than asserted here,
and pinned in `package.json` once verified to work together. A spec that hardcodes version
numbers goes stale before implementation starts.

### The existing file

`index.html` moves to `legacy/index.html` at the start of the work and stays there as the
reference for behavior parity. It is deleted in the final commit, once the parity
checklist below is confirmed. It is never served or built.

### Structure

```
src/
├─ app/
│  └─ [locale]/
│     ├─ layout.tsx
│     └─ page.tsx                    # composition only
├─ features/
│  ├─ meeting/
│  │  ├─ model/
│  │  │  ├─ types.ts                 # Meeting, MeetingMeta, AgendaItem, ActionItem, Participant
│  │  │  ├─ schema.ts                # Zod schemas; guards localStorage rehydration
│  │  │  ├─ time.ts                  # minutesToHHMM, startOfDayMinutes, scheduleFor, totalMinutes
│  │  │  └─ store.ts                 # Zustand store + persist middleware
│  │  ├─ MeetingMetaCard.tsx
│  │  ├─ agenda/
│  │  │  ├─ AgendaList.tsx           # dnd-kit context, ordering
│  │  │  ├─ AgendaItemRow.tsx
│  │  │  └─ MinutesStepper.tsx
│  │  ├─ ribbon/
│  │  │  ├─ TimeRibbon.tsx
│  │  │  ├─ ribbon-math.ts           # segments(items, targetMinutes) -> Segment[]
│  │  │  └─ RibbonTooltip.tsx
│  │  └─ actions/
│  │     ├─ ActionList.tsx
│  │     └─ ActionRow.tsx
│  ├─ participants/
│  │  ├─ ParticipantField.tsx
│  │  ├─ ParticipantTag.tsx
│  │  ├─ parse-participants.ts       # pure: text -> Participant[]
│  │  ├─ participant-source.ts       # ParticipantSource interface + localHistorySource
│  │  └─ useParticipantInput.ts
│  ├─ location/
│  │  ├─ LocationField.tsx
│  │  ├─ MapPreview.tsx
│  │  └─ geocoding.ts                # Photon adapter behind a SuggestionSource
│  └─ export/
│     ├─ minutes-document.ts         # pure: Meeting -> HTML string
│     ├─ calendar-link.ts            # pure: Meeting -> Google Calendar TEMPLATE URL
│     ├─ clipboard.ts
│     ├─ download.ts
│     └─ ExportBar.tsx
├─ components/ui/                    # Autocomplete, Button, Field, Card, Toast
├─ i18n/
│  ├─ routing.ts
│  ├─ request.ts
│  └─ messages/{pt-BR,en-US}.json
└─ lib/
```

The organizing rule: **pure logic lives in plain `.ts` modules; components render them.**
`ribbon-math.ts` is the clearest case — `segments(items, targetMinutes) → Segment[]` is
testable with an array, while `TimeRibbon.tsx` maps segments to elements. Today both live
inside `renderFita()`.

### Data model

```ts
type Participant = { id: string; name: string; email?: string };

type AgendaItem = { id: string; title: string; owner: string; minutes: number; note: string };

type ActionItem = { id: string; description: string; owner: string; dueDate: string };

type MeetingMeta = {
  subject: string;
  date: string;          // ISO yyyy-mm-dd
  startTime: string;     // HH:mm
  targetMinutes: number;
  location: string;
  link: string;
};

type Meeting = {
  meta: MeetingMeta;
  participants: Participant[];
  agenda: AgendaItem[];
  actions: ActionItem[];
};
```

Ids come from `crypto.randomUUID()`.

### Localization

`pt-BR` is the default locale and is served unprefixed (`/`); `en-US` is served at
`/en-US`. Routing uses next-intl's App Router integration with the `[locale]` segment
above.

Localization covers generated output, not only the interface. `minutes-document.ts` and
`calendar-link.ts` take the active locale and emit their headings — `Pauta` / `Agenda`,
`Ações` / `Action items`, `Participantes` / `Attendees` — accordingly. Dates are formatted
with `Intl.DateTimeFormat` for the active locale, replacing today's hardcoded
`dd/mm/aaaa` helper. A document generated in en-US containing Portuguese table headers
would be a defect.

### State

A single Zustand store, `useMeetingStore`, with the `persist` middleware writing to
`localStorage` under `ata:draft:v1`. Rehydrated state is parsed through the Zod schema; a
stale or corrupt draft is discarded rather than crashing the editor.

Two SSR hazards are handled explicitly, because both otherwise produce hydration
mismatches:

- Persisted state hydrates after mount (`skipHydration`, then hydrate in an effect).
- The date field defaults to today **on mount**, not during render. Today's file does this
  at script execution, which is fine for a static page and is not fine under SSR.
- Default agenda item ids are generated on mount for the same reason.

## Feature: participant tag field

This is the one genuinely new interaction, so its behavior is specified exactly.

### Committing a participant

A pending token becomes a chip when the user types `,` or `;`, presses `Enter`, blurs the
input, or pastes text containing a separator. Paste splits on `,`, `;`, and newline, so
pasting `Ana, Bruno; Carla` yields three chips in one action.

Tokens are trimmed; empty tokens are ignored. Duplicates are rejected
case-insensitively **and** accent-insensitively (NFD, strip combining marks) — `José` and
`jose` are the same person, which matters in pt-BR.

Email is parsed when present:

| Input token | Result |
|---|---|
| `Ana Souza` | `{ name: "Ana Souza" }` |
| `Ana Souza <ana@x.com>` | `{ name: "Ana Souza", email: "ana@x.com" }` |
| `ana@x.com` | `{ name: "ana@x.com", email: "ana@x.com" }` |

Any text still uncommitted in the input is committed before generating a document,
clipboard copy, or calendar link. Otherwise the last typed name silently vanishes from the
output — the single most likely bug in this feature.

### Removing a participant

- Clicking the chip's `×` removes it.
- `Backspace` in an empty input focuses the last chip without removing it; a second
  `Backspace`, or `Delete`, on a focused chip removes it. Two steps, so a stray keypress
  costs nothing.
- `ArrowLeft` / `ArrowRight` move between chips; `Escape` returns focus to the input.
- After removal, focus moves to the next chip, or to the input when none remains.

### Accessibility

The chip container is a `<ul>`; each chip is an `<li>` with `tabIndex={0}` containing a
`<button>` labelled `Remover {name}`. A polite live region announces removals. The `×`
must meet 3:1 contrast against the chip background — today's equivalent control is
`#C4CAC5` on white, about 1.9:1, which fails.

### Suggestions

Committed participants are appended to a most-recently-used list in `localStorage`
(`ata:participants:v1`, capped at 200). The field suggests from that list via the shared
`Autocomplete` primitive, showing at most six matches.

`participant-source.ts` defines:

```ts
interface ParticipantSource {
  search(query: string, signal: AbortSignal): Promise<Participant[]>;
}
```

with `localHistorySource` as the only implementation. The interface exists because two
autocomplete sources already exist in the app — this one and the location geocoder — not
on speculation about Google.

## Existing behavior that must not regress

1. Subject, date, start time, target duration.
2. Location with Photon autocomplete, "Abrir no Maps", and the collapsible map embed with
   its load-failure fallback message.
3. Meeting link.
4. Agenda items: add, remove, reorder by drag and by arrow keys, title, owner, ±5 minute
   stepper, note.
5. Per-item computed start time and duration.
6. Ribbon: proportional segments, over-target segment coloring, target line, hover
   tooltip, and the summary line (`total · ends at · slack or overage`).
7. Actions: add, remove, description, owner, due date.
8. Export: rich clipboard copy (`text/html` + `text/plain`), `.doc` download, print, and
   the prefilled Google Calendar URL.
9. Print stylesheet hiding controls.
10. `prefers-reduced-motion` support.
11. Toast notifications.

### Deliberate removals

- **The `viaIA` address fallback is dropped.** It POSTs to `api.anthropic.com` from the
  browser with no API key and no CORS allowance; it cannot succeed. When Photon fails, the
  location field falls back to plain free text, which is what actually happens today.
- **`esc()` disappears** from the app UI. It guards a manual `innerHTML` pipeline that
  React makes unnecessary. Escaping stays in `minutes-document.ts`, where HTML really is
  being assembled by hand.

## Refinements carried in during the port

- **dnd-kit replaces the HTML5 drag-and-drop.** The current implementation binds only
  mouse events, so reordering is impossible on touch devices. dnd-kit supports pointer and
  touch, provides the reorder animation currently hand-rolled with FLIP, and keeps the
  arrow-key path.
- Dark mode via the same design tokens.
- Contrast fixes on the remove controls and the `.opt` labels.
- Mobile layout for the 64px clock column and the ribbon.
- A visible autosave indicator, since persistence is new and otherwise invisible.

## Testing

Vitest with jsdom and React Testing Library, following the test-driven-development
workflow.

**Unit tests** carry most of the weight, against the pure modules:

- `time.ts` — minute/HH:mm conversion across midnight, schedule computation.
- `ribbon-math.ts` — proportions, over-target classification, target line position,
  zero-total and target-exceeded cases.
- `minutes-document.ts` — structure, escaping, empty-action placeholder row.
- `calendar-link.ts` — timestamp format, parameter encoding.
- `parse-participants.ts` — separators, paste splitting, trimming, accent-insensitive
  deduplication, the three email forms.

**Component tests:**

- `ParticipantField` — every commit trigger, `×` removal, two-step Backspace, focus
  movement after removal, duplicate rejection, uncommitted-text flush.
- `AgendaList` — add, remove, keyboard reorder, recomputed start times.
- `ExportBar` — each action fires with the current draft.

No Playwright in this phase.

## Deferred: the Google layer

Recorded so the seams make sense, and explicitly out of scope.

Contacts autocomplete, importing a meeting from Google Calendar, and exporting the minutes
as a native Google Doc all require OAuth, which requires a Google Cloud project, a consent
screen, and server-side token handling. That work is deferred in full.

Two seams are built now because each already has a present-day justification:
`ParticipantSource` (two autocomplete sources exist today) and an export destination list
(four export actions exist today). A future Contacts source becomes a new implementation
of an existing interface rather than a rewrite of the field.

Should that phase ever proceed, one constraint is worth carrying forward: use the
`drive.file` scope rather than `drive`. `drive.file` is non-sensitive and grants access
only to files the app itself created, while full `drive` is a *restricted* scope whose
verification requires a paid annual third-party security assessment.
