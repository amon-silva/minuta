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

The app is a static site — no server, no API routes, no environment variables — so it is
published to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`. The
workflow runs the tests and the linter first, so a red build never reaches the site.

Enable it once, under **Settings → Pages → Source → GitHub Actions**.

Two details that matter if you change the hosting:

- `NEXT_PUBLIC_BASE_PATH` is set to `/minuta` in the workflow because Pages serves the repo
  under that path. Moving to a custom domain at the root means clearing it.
- `public/.nojekyll` must stay. Without it, Pages runs Jekyll, which skips directories
  beginning with an underscore and silently removes `_next/` — every asset 404s.

To check the real output locally:

```bash
NEXT_PUBLIC_BASE_PATH=/minuta npm run build
mkdir -p /tmp/pages/minuta && cp -r out/. /tmp/pages/minuta/
cd /tmp/pages && python3 -m http.server 4321
# http://localhost:4321/minuta/
```

### Locales without a server

A static host cannot read `Accept-Language`, so there is no middleware and every route
carries its locale: `/pt-BR/` and `/en-US/`. `public/index.html` sits at the root, reads
`navigator.languages`, and redirects — the client-side stand-in for what the middleware
used to do, with a `<meta refresh>` fallback when JavaScript is off.

## Not included

Google Drive export, Contacts autocomplete, and importing a meeting from Google Calendar
all require OAuth and a Google Cloud project, and are deliberately out of scope. The
"Google Agenda" button uses a plain prefilled URL and needs no account.

See `docs/superpowers/specs/2026-08-12-ata-reuniao-design.md` for the design decisions and
`docs/superpowers/plans/2026-08-12-ata-reuniao-rewrite.md` for how it was built.
