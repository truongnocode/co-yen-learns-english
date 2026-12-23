# Co Yến Learns English

English learning platform for Vietnamese students (grades 3–10). Production: **[tienganhcoyen.online](https://tienganhcoyen.online)**

## What it does

- **Self-study lessons** by grade, aligned to SGK iLearn Smart Start (grades 3-9) and Global Success (grade 10)
- **Practice games**: word matching, listen-and-choose, sentence puzzles, shadowing, flashcard matching, listen-to-picture
- **Practice exams**: Multi-part grade-10 mock tests with auto-grading and explanations
- **Term exams (grades 6–9)**: VEDEC midterm papers (`/grade/N/tests`) and the November 2026 end-of-term collection for grades 6–9 (`/grade/N/de-thang-11-2026`) with original audio, transcripts and Vietnamese explanations — see `docs/NOV2026-CK1-IMPORT.md`; and the «CKI - Ninh Bình» end-of-term collection for grades 6–9 (`/grade/N/cki-ninh-binh`) — see `docs/NINHBINH-CKI-IMPORT.md`
- **Primary review lessons and papers (grades 3–5)**: «CKI - Ninh Bình · Cấp 1» (`/grade/{3,4,5}/cki-ninh-binh`), short lessons and grade-5 survey-format papers with answers and simple Vietnamese explanations — see `docs/NBPRIMARY-CKI-IMPORT.md`
- **Seasonal theme**: Christmas decorations switch on 1 Dec – 6 Jan (`src/lib/season.ts`, `?noel=1` to preview)
- **Progress tracking**: quiz history, streaks, virtual pet that evolves with study activity
- **Admin panel** (teacher-only): upload Word/PDF → AI-parsed JSON → publish exams without code changes

## Tech stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Radix (toast), React Router 6, TanStack Query, Recharts (teacher analytics only)
- **Auth & DB**: Firebase Auth (Google), Firestore
- **Backend API**: Cloudflare Worker (Hono) — handles AI content import, writing grading, speech scoring
- **AI**: Gemini (structured outputs for content extraction + writing feedback + pronunciation scoring) — migrated from Claude+Whisper 2026-04-15
- **Hosting**: GitHub Pages (static site) + Cloudflare Workers (API at `api.tienganhcoyen.online`)

## Repo layout

```
.
├── src/                    # React app
│   ├── pages/              # Route pages (dashboard, grade/*, practice/*, admin/*)
│   ├── components/         # Reusable UI
│   ├── contexts/           # AuthContext
│   ├── data/               # Content loader + TypeScript types
│   ├── lib/                # firebase.ts, answerMatch, utils
│   └── hooks/
├── public/
│   ├── data/               # Static JSON content (legacy; fallback if Firestore empty)
│   └── images/signs/       # Sign-reading exam visuals
├── workers/                # Cloudflare Worker(s) — created in Phase 3
│   └── content-importer/
├── scripts/                # Build helpers (vite/), bundle budget, one-off migration scripts
├── .archive/               # Retired source files kept for their content, not built
├── .claude/skills/         # content-processor skill (PDF/DOCX → JSON)
└── .github/workflows/      # CI/CD
```

## Local development

### Prereqs
- [Bun](https://bun.sh) >= 1.0 (or Node 20+ with npm)
- A Firebase project (get one at [console.firebase.google.com](https://console.firebase.google.com))

### Setup
```bash
bun install
cp .env.example .env.local
# Edit .env.local with your Firebase credentials
bun run dev
```

The app runs at <http://localhost:5173>.

### Scripts
| Command | What it does |
|---|---|
| `bun run dev` | Vite dev server with HMR |
| `bun run build` | Production build to `dist/` (also creates `404.html` for GitHub Pages SPA routing) |
| `bun run test` | Vitest unit tests |
| `bun run lint` | ESLint; warnings fail too |
| `bun run typecheck` | TypeScript (strict) for the app and the config files |
| `bun run check` | Typecheck + lint + tests: run this before every push |
| `bun run check:bundle` | After a build: fails when the first-visit JS/CSS is over the size budget |
| `bun run preview` | Preview the production build locally |

## Content pipeline

Adding a new exam used to require hand-editing `public/data/grade10_tests.json`. The new flow:

1. Teacher logs in to `/admin` (Firebase custom claim `admin: true`)
2. Uploads a Word/PDF exam paper on `/admin/import`
3. Worker forwards the file to Gemini with a structured-output schema (`src/lib/content-schema.ts`)
4. Preview → edit → save to Firestore `exams/{grade}/{examId}`
5. Students fetch via `src/data/loader.ts` (shipped JSON + published Firestore content on top)

Legacy JSON files in `public/data/` remain as the bootstrap dataset (never deleted, per project policy).

## Deployment

- `main` branch push triggers GitHub Actions (`.github/workflows/deploy.yml`): checks (types, lint, tests, Worker types) and the build with its size budget run side by side, and `dist/` is published to GitHub Pages only when both pass. Pull requests run the same checks without deploying
- Firebase config and API base URL are injected from repo secrets (`VITE_FIREBASE_*`, `VITE_API_BASE_URL`)
- Cloudflare Worker is deployed separately via `wrangler deploy` (see `workers/content-importer/README.md`)
- Custom domain `tienganhcoyen.online` is configured via `public/CNAME`

## Security notes

- Firebase web API key was previously hardcoded in `src/lib/firebase.ts`; moved to env vars in commit `4109ff7` (2026-04-15). The new key is referrer-restricted (`tienganhcoyen.online`, `truongnocode.github.io`, `localhost:5173`). Verify the old key `AIzaSyBU_...` is disabled in Firebase Console.
- `.env.local` is gitignored. Never commit real keys.
- Firestore security rules (`firestore.rules`) restrict writes to owners and admins.
- Cloudflare Worker verifies Firebase ID tokens and requires admin claim for content-mutation routes.

## Migration notes

This repo was migrated on 2026-04-15 from `D:\WORK\Claude Desktop\co-yen-learns-english`. See the full plan at `C:\Users\Truong\.claude\plans\inherited-launching-wand.md`.
