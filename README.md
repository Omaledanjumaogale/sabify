# Sabify

**Learn it. Play it. Own it.**

Sabify is a Nigeria-first, gamified and personalised learning universe for kids, youths and students. It combines structured NERDC-aligned lessons, playable learning games, a safe AI study buddy, mastery analytics and real dashboards for learners, teachers, parents and school operators.

Built with **SvelteKit 2**, **Svelte 5 runes**, **Three.js**, **Convex**, **Tailwind CSS 4** and **Cloudflare Pages**, and connected to the **E-WIN hub** and **Gurubot**.

- Production: <https://sabify.ewinproject.org> (also <https://sabify.pages.dev>)
- Hub: <https://ewinproject.org> · Gurubot health: <https://agent.ewinproject.org/health>
- Convex production deployment: project `omaledanjumaogale:sabify`, prod `rapid-monitor-871`.

---

## What ships

### Learner experience
| Area | What is included |
| --- | --- |
| Dashboard | Greeting, continue-learning hero, XP/streak/accuracy/coins, weekly momentum, mastery rings, recommended lessons, quests, leaderboard, next badge; honest empty states until the learner actually does the work |
| Subjects | 8 subjects and 12 full courses with modules, lessons and question banks |
| Lesson player | Learning cards (read, tip, example, vocabulary, steps, reflect, did-you-know), notes, hints, quiz phase, results and XP |
| Games | Number Nebula (Three.js), Word Forge, Type Storm, Memory Match, Quiz Arena, Logic Lab, Money Quest |
| Daily quiz | A generated daily set plus themed quiz packs |
| AI tutor | Rule-based, offline-safe study buddy with maths solving, topic explanations and safety filters |
| Motivation | XP, levels, ranks, coins, daily/weekly quests, reward shop, streak calendar, badges, leaderboard |
| Library | Saved resources, revision sheets and study guides |
| Profile & settings | Avatar, interests, learning preferences, sound, accessibility, heatmap, badge cabinet |
| Subscription | Real plan state from the server session, plan catalogue and invoices; checkout appears only when a payment provider is connected |

### Teacher experience
Dashboard, class creation, learner directory, assignment creation/publishing/grading, a content studio, class analytics, and school settings/integrations — every number comes from the backend and starts at zero for a new teacher.

### Parent experience
Family dashboard for linked learners, weekly plain-English reports, screen-time and XP goals, progress alerts, and billing. Linking uses the learner's real E-WIN ID; no invented children.

### Admin experience
Platform overview, account directory with search/role filters and CSV export, real signup series, service health, content catalogue, and revenue that stays at zero with an explicit “no payment provider connected” notice instead of invented transactions.

---

## Stack

- **SvelteKit 2 + Svelte 5** — file-based routing, runes, SSR disabled for a static SPA.
- **Tailwind CSS 4** — custom `@theme` design tokens, not a component library.
- **Three.js** — the landing hero scene and Number Nebula game.
- **Convex** — schema and server functions for users, content, progress, quizzes, games, quests, assignments, subscriptions, notifications and analytics.
- **Cloudflare Pages** — static build via `@sveltejs/adapter-static`, Pages Functions in `functions/` for auth, admin stats and health.
- **Cloudflare KV** — accounts (`account:<id>`, `email:<address>`) and revocable sessions (`session:<sid>`).
- **Custom SVG components** — mascot, logo, avatars and charts with no chart dependency.

---

## Run locally

Requirements: Node 20+ (tested on Node 26), npm 10+.

```bash
npm install
npm run dev
```

No demo account is seeded. Sign up with a real email to create the first account; role is chosen at signup (`learner`, `teacher`, `parent`). Admin access comes from the `SUPER_ADMIN_EMAILS` / `SUPER_ADMIN_PASSWORD` secrets, never from a hard-coded account.

```bash
npm run build       # production build into build/
npm run preview     # preview the build (no Pages Functions locally)
npm run check       # svelte-check (0 errors expected)
npm run convex:dev  # start the Convex dev deployment
```

---

## Cloudflare Pages

Build command `npm run build`, output directory `build`, Node 20+. Auto-deploys from `main`.

### Environment

| Variable | Purpose |
| --- | --- |
| `PUBLIC_SITE_URL` | Canonical origin used in emails and share links |
| `PUBLIC_CONVEX_URL` | Convex deployment URL (`https://rapid-monitor-871.eu-west-1.convex.cloud`) |
| `PUBLIC_HUB_URL` | E-WIN hub origin |
| `PUBLIC_GURUBOT_URL` | Gurubot origin |
| `ADMIN_SESSION_SECRET` | HMAC key for the signed `sabify_session` cookie |
| `SUPER_ADMIN_EMAILS`, `SUPER_ADMIN_PASSWORD` | Break-glass admin account |
| `GOOGLE_*`, `GITHUB_*` | OAuth clients |
| `RESEND_API_KEY` / `AUTH_EMAIL_FROM` | Password-reset email |
| `FLUTTERWAVE_*`, `KORAPAY_*`, `OPAY_*` | Gateway keys + webhook secrets; cash-in to the E-WIN Hub wallet |
| `EWIN_WALLET_SECRET` / `EWIN_WALLET_BRIDGE_URL` | Hub wallet bridge credentials (plans are deducted from the hub wallet) |
| `CONVEX_DEPLOY_KEY` | Lets verified gateway webhooks (`/api/payments/webhook/:gateway`) settle checkouts in Convex |
| `R2_*` | Media uploads |

Payments are wallet-first: the central E-WIN Hub wallet is the money authority, topped up via Flutterwave, Korapay or OPay, and Sabify plans are deducted from that balance. Until gateway keys and `EWIN_WALLET_SECRET` exist, paid plans are catalogue-only and the UI says so. Until `RESEND_*` exists, password reset is disabled. `/api/health` reports every one of these truthfully.

---

## Data and honesty rules

- No invented learners, schools, revenue, ratings, testimonials or demo personas anywhere in the shipped UI.
- Local `localStorage` stores hold only what the person in this browser actually did (progress, notes, notifications, theme).
- Plan gating uses the server-issued `session.user.plan`; routes are RBAC-gated by role with deep links preserved through login with `?next=` + `sessionStorage`.

---

## Design system

Tokens and primitives live in `src/app.css`:

- **Palette** — forest, moss, emerald, mint, lime, lemon, gold, coral, sky, grape, cream, sand, cloud, slate.
- **Type** — Fredoka Variable for display, Nunito Variable for body.
- **Components** — `.btn` (primary, ghost, lime, white, danger), `.card`, `.pill`, `.chip`, `.input`, `.label`, `.progress-track/.progress-fill`, `.tint-*`, `.mesh-hero`, `.grain`.
- **Motion** — entrance, float, pop, shimmer and reduced-motion fallbacks.
- **Accessibility** — WCAG-checked contrast, semantic landmarks, focus styles, 44px touch targets.

---

## Project structure

```
src/
├── app.css                  # Tailwind 4 theme + design system
├── app.html                 # meta, PWA manifest, OG tags
├── lib/
│   ├── backend/             # Convex client, identity, auth client, sync
│   ├── components/          # UI, chart, shell and game components
│   ├── data/                # types, curriculum, games
│   ├── engine/              # sound, rich text, AI tutor rules, model registry
│   ├── stores/              # session, progress, wallet, toast, theme
│   └── utils.ts             # Naira formatting, helpers
└── routes/                  # marketing, app, teacher, parent, admin, auth
functions/                   # Cloudflare Pages Functions (auth, admin, health)
convex/                      # schema + server functions
static/                      # PWA, icons, SEO, Cloudflare config
```

---

## Curriculum and content

- **8 subjects**: Mathematics, English, Science, Coding, Digital Skills, Money & Enterprise, Civics & Naija History, Arts & Creativity.
- **12 courses**, each with modules, lessons, learning cards and mixed question types.
- **6 curriculum frameworks**: NERDC, Common Core, UK National, Cambridge, IB and WAEC.
- Nigerian context is deliberate: market maths, suya fractions, Naira budgeting, national symbols and local stories.

---

## Pricing

| Plan | Price | Who it is for |
| --- | --- | --- |
| Explorer | Free | Try lessons and games with limits |
| Family | **₦5,000 / month** | One learner, unlimited lessons, games and reports |
| Family Plus | ₦12,000 / month | Up to 4 learners, sibling leaderboards, advanced controls |
| School | ₦3,500 / learner / month | Class management, teacher tools, school analytics |

Prices are shown in Naira everywhere in the product.

---

## Safety and accessibility

- Rule-based tutor with age-appropriate language, no external model calls in demo mode, and filters for personal and unsafe requests.
- No stranger chat; parent and teacher visibility is built into the product model.
- Screen-time limits and daily XP goals for guardians.
- Semantic landmarks, focus styles, reduced-motion support, responsive type and 44px touch targets.

---

Built with care in Nigeria. 🇳🇬