# Cognidamesh-NFM — Static Website (`nfm.cognidamesh.org`)

Bilingual (French / English) static website for **Cognidamesh-NFM**, an independent scientific reference on pseudosciences and unsubstantiated medical claims (FakeMed), generated from clean Markdown content files without third-party trackers, cookies, external fonts, or CMS runtime dependencies, and natively accessible to AI agents.

## Structure

- `content/fr/` — French Markdown sources (`index.md`, `fiches/` directory + 26 evaluated practice sheets, `dossiers/` + `perinatalite-petite-enfance.md`, `placebo-nocebo-effets-contextuels.md`, `methodologie.md`, `a-propos.md`, `confidentialite.md`).
- `content/en/` — 1:1 English Markdown mirror of every page and entry.
- `CONTENT-SCHEMA.md` — Editorial and technical contract defining the YAML frontmatter fields and directory tree expected by `build.mjs` and `scripts/check.mjs`.
- `agent.md` — Root AI agent orientation guide published at `/agent.md` (and `/agents.md`).
- `skills/` — Downloadable Agent Skills (`SKILL.md`) for evidence-based lookup and verification:
  - `skills/cognidamesh-nfm-lookup/SKILL.md`
  - `skills/cognidamesh-nfm-debunk/SKILL.md`
  - `skills/cognidamesh-nfm-perinatal-check/SKILL.md`
- `src/style.css`, `src/app.js`, `src/assets/` — Static theme, accessible navigation, instant multi-criteria filter on practices (name/keyword, category, evidence level), AI prompt copy, optional WebMCP tools, and SVG emblems.
- `build.mjs` — Static site generator (Node.js 22+, `gray-matter`, `marked`) outputting HTML, raw `<route>index.md`, `/llms.txt`, `/api/catalog.json`, and `/skills/` to `dist/`.
- `scripts/check.mjs` — Automated verification of JS syntax, FR/EN 1:1 parity, frontmatter compliance, content guardrails, AI endpoints, and zero broken internal links in `dist/`.
- `evals/` & `scripts/run-evals.mjs` — Deterministic evaluation suite covering build reproducibility, endpoints, bilingual parity, skills contracts, WebMCP tools, golden scientific cases, copyright boundaries, and public hygiene.
- `scripts/run-recipes.mjs` & `recipes/` — Single-source modular QA recipes (`01`..`08`) supporting `--manual` step-by-step guides and automated verification (`npm run test:recipes`).
- `Makefile` — Self-documented shortcuts (`make help`, `make qa-all`, `make test-recipes`, `make smoke-live`).
- `.github/workflows/` — GitHub Actions workflows:
  - `ci.yml` — Automated CI (`build-and-check`, `evals`, `recipes`, `security-hygiene`) on push, PR, and manual dispatch.
  - `pages.yml` — Hardened deployment to GitHub Pages (gated by `check`, `eval`, and `test:recipes`, plus post-deploy `verify-live` smoke check).
  - `live-monitor.yml` — Read-only scheduled weekly and manual live smoke check against `https://nfm.cognidamesh.org/`.

## AI Agent Entry Points

- `https://nfm.cognidamesh.org/agent.md` (alias `/agents.md`)
- `https://nfm.cognidamesh.org/llms.txt`
- `https://nfm.cognidamesh.org/api/catalog.json`
- `https://nfm.cognidamesh.org/skills/index.json` and `https://nfm.cognidamesh.org/skills/<name>/SKILL.md`
- Raw Markdown for any page at `https://nfm.cognidamesh.org/<route>index.md`

## Commands

```bash
npm ci
npm run build
npm run check
npm run eval
npm run test:recipes   # automated local QA suite (recipes 01..07)
npm run recipe -- --list
npm run recipe -- 02 --manual
npm run preview        # serves dist/ locally on http://localhost:8080
```

Shortcut targets via `Makefile`:

```bash
make help
make qa-all
make smoke-live
```

Pre-content scaffold check:

```bash
node scripts/check.mjs --scaffold-only
```

## Custom Domain (`nfm.cognidamesh.org`)

The build writes `dist/CNAME` with `nfm.cognidamesh.org` and deploys via `.github/workflows/pages.yml` to `https://nfm.cognidamesh.org/`.
