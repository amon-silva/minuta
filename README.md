# Ata de reunião

Meeting agenda and minutes editor. Plan the agenda, watch the time distribute against a
target, capture decisions, and export the minutes.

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
| `npm run lint` | ESLint |

No environment variables, no accounts, no external services to configure.

## How it is organised

Domain logic lives in pure modules and is tested directly; components render them.

- `src/features/meeting/model/` — types, Zod schema, time math, Zustand store
- `src/features/meeting/ribbon/ribbon-math.ts` — ribbon geometry
- `src/features/participants/parse-participants.ts` — tag parsing and dedup
- `src/features/export/` — minutes document and calendar link generation
- `src/components/ui/` — shared primitives, including the suggestion hook both
  autocompletes use
- `src/i18n/messages/` — every user-facing string

The draft is saved to `localStorage` (`ata:draft:v1`) and validated with Zod on load, so a
stale or corrupt draft is discarded rather than crashing the editor.

Design tokens live in the `@theme` block of `src/app/globals.css`. Tailwind v4 has no
`tailwind.config.js`; that CSS block is where colours and fonts are changed.

## Participants

Type a name and press `,`, `;`, or Enter to turn it into a tag. Pasting
`Ana, Bruno; Carla` creates three at once. Each tag has a `×` that removes it; with a tag
focused, Backspace or Delete does the same, and the arrow keys move between tags.

Names you have used before are suggested as you type, from a list kept in this browser.
Writing `Ana <ana@x.com>` attaches an email to the tag.

## Deploying

Push to a Git remote and import the repository in Vercel. The defaults are correct; there
is nothing to configure.

## Not included

Google Drive export, Contacts autocomplete, and importing a meeting from Google Calendar
all require OAuth and a Google Cloud project, and are deliberately out of scope. The
"Google Agenda" button uses a plain prefilled URL and needs no account.

See `docs/superpowers/specs/2026-08-12-ata-reuniao-design.md` for the design decisions and
`docs/superpowers/plans/2026-08-12-ata-reuniao-rewrite.md` for how it was built.
