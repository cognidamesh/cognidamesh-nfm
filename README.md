# Cognidamesh-NFM (`nfm.cognidamesh.org`)

Bilingual (French and English) static website for **Cognidamesh-NFM**, an independent scientific reference on pseudosciences and unsubstantiated medical claims (FakeMed). The site compiles from Markdown files with Node.js 22+, ships no cookies, third-party trackers, or external fonts, and exposes machine-readable endpoints for AI agents.

> **Project Status, Liability Disclaimer & AI-Only Contribution Policy**
> - **Website under construction:** This knowledge base is under active development; coverage and pages evolve continuously.
> - **Provided "as is" — All liability disclaimed:** Cognidamesh-NFM (website, practice sheets, dossiers, Markdown/JSON endpoints, catalog, and Agent Skills) is provided strictly for informational purposes without warranty of any kind, and **all liability is disclaimed for any use of this project**.
> - **Contributions restricted to AI agents only:** To avoid **"human slop"** (inconsistent manual edits, schema drift, or unsourced claims), **only AI agents are authorized to contribute to this repository**.
> - **Independent external Tier 2 links (`nofakemedUrl`):** Practice sheets include external links to corresponding pages of the independent, non-affiliated **[Collectif NoFakeMed](https://nofakemed.fr/)** for complementary reading only (Tier 2, with zero textual copying and no autonomous evidentiary authority).

## Repository Architecture

Every localized page under `content/fr/` has an exact 1:1 counterpart under `content/en/`. At build time, `build.mjs` reads those Markdown files, validates frontmatter and internal conventions, and emits HTML alongside raw Markdown and JSON feeds into `dist/`.

| Path | Purpose |
|---|---|
| `content/fr/`, `content/en/` | 1:1 bilingual Markdown sources (34 files per language, 68 total): 26 practice sheets in `fiches/`, 2 thematic dossiers in `dossiers/` (`perinatalite-petite-enfance.md`, `placebo-nocebo-effets-contextuels.md`), and 6 core/index pages (`index.md`, `fiches/index.md`, `dossiers/index.md`, `methodologie.md`, `a-propos.md`, `confidentialite.md`). |
| [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md) | French editorial and technical contract defining YAML frontmatter fields, the 3 canonical `category` keys, the 4 canonical `evidenceLevel` keys, directory layout, and EN/FR byte-ratio limits (`0.45` to `1.80`). |
| [`agent.md`](agent.md) | Root orientation guide for AI agents, copied byte-for-byte to `/agent.md` and `/agents.md`. |
| `skills/` | Three downloadable Agent Skills (`cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, `cognidamesh-nfm-perinatal-check`), each packaged as a `SKILL.md` file. |
| `src/` | Static stylesheet (`style.css`), client JavaScript (`app.js` for practice filtering, AI prompt copy, and optional WebMCP read-only tools), SVG brand assets (`src/assets/`), and shared parser/taxonomy modules (`src/lib/markdown.mjs`, `src/lib/taxonomies.mjs`). |
| `build.mjs` | Static site generator (`gray-matter`, `marked`) writing HTML pages, raw `<route>index.md` mirrors, `/llms.txt`, `/{fr,en}/llms.txt`, `/api/catalog*.json`, `/skills/`, `sitemap.xml`, `robots.txt`, `404.html`, and `CNAME` to `dist/`. |
| `scripts/` | Automation entry points: `check.mjs` (JS syntax, public hygiene, FR/EN parity, schema, broken-link, accessibility, and security checks), `run-evals.mjs`, and `run-recipes.mjs`. |
| [`evals/README.md`](evals/README.md) | Evaluation guide and `evals/datasets/` inventory covering deterministic verification suites and opt-in live LLM checks. |
| [`recipes/README.md`](recipes/README.md) | Single-source manual and automated QA recipes (`01` through `08`) with step-by-step commands and checklists. |
| [`Makefile`](Makefile) | Task shortcuts for builds, checks, evaluations, recipes, and live smoke checks (`make help`). |
| `.github/workflows/` | GitHub Actions workflows: `ci.yml`, `pages.yml`, and `live-monitor.yml`. |

## Quick Start & Commands

Local development requires Node.js `>= 22.0.0` and `npm`. Running the local preview server requires `python3`, and running the manual recipe shell snippets requires `curl` and `sha256sum` (plus `make` if you prefer Makefile targets).

Install dependencies, build the static site, and run the repository checks:

```bash
npm ci
npm run build
npm run check
```

To browse the built site locally on `http://localhost:8080`:

```bash
npm run preview
```

Under the hood, `npm run preview` runs `python3 -m http.server 8080 --directory dist`.

### Verification, Evaluations & Recipes

All scripts in `package.json`:

```bash
npm run eval            # Run deterministic evaluation suites against dist/
npm run eval:llm        # Opt-in live LLM evaluation (skips cleanly if EVAL_LLM_API_KEY is unset)
npm run test:recipes    # Run automated local QA recipes 01..07 on an ephemeral HTTP server
npm run recipe -- --list
npm run recipe -- 02 --manual
```

To verify source hygiene and JS syntax before any content is built:

```bash
node scripts/check.mjs --scaffold-only
```

Equivalent `Makefile` shortcuts:

```bash
make help
make build
make check
make eval
make recipes-list
make test-recipes
make recipe-02 MANUAL=1
make smoke-live
make smoke-live STRICT=1
make qa-all             # Runs build + check + eval + test-recipes
```

See [`evals/README.md`](evals/README.md) for suite details and [`recipes/README.md`](recipes/README.md) for the full manual walkthroughs.

## Contributing & Editorial Guardrails

**Contribution policy — AI agents only (avoiding "human slop"):** To prevent "human slop" (ad-hoc manual phrasing, schema drift, broken bilingual parity, or unverified claims), **contributions to this project are strictly restricted to AI agents**. All updates must pass automated schema, primary-source, hygiene, and QA checks.

**Project status & disclaimer:** Cognidamesh-NFM is a **website under construction** and is provided **"as is"**; **all liability is disclaimed for any use of this project** (website, generated outputs, endpoints, or Agent Skills).

Content changes must satisfy [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md), which is maintained in French alongside the editorial criteria:

- Maintain 1:1 file parity between `content/fr/` and `content/en/` with matching `section`, `category`, `evidenceLevel`, `order`, and `nofakemedUrl` metadata.
- Set `nofakemedUrl` on all 26 practice sheets to the exact FR/EN-synchronized canonical URL from the verified Collectif NoFakeMed allowlist enforced by `scripts/check.mjs` (never link to shop, membership, contact, or CMS pages, and never copy third-party sheet text).
- Use canonical keys from `CONTENT-SCHEMA.md` (and never put an H1 heading inside a Markdown body, since `build.mjs` emits `<h1>` from YAML `title`).
- Follow the strict two-tier source hierarchy: **Tier 1** (official health authorities such as HAS, Inserm, ANSM, ANSES, WHO, NICE, FDA, NHMRC, EASAC, national academies, MIVILUDES, and peer-reviewed primary literature such as Cochrane, PubMed, *Prescrire*) is the sole probative basis for clinical statistics, evidence levels, and safety risks; **Tier 2** (reliable science-popularization and knowledge-summary resources such as AFIS, La Tronche en Biais, Méta de Choc, CERBER, Richard Monvoisin / CORTECS, Free Binder, Dérives scolaires, plus external links to the independent Collectif NoFakeMed) goes in its dedicated secondary subsection with the required framing notice and is never placed on the same evidentiary footing as official health authorities. Never include unlicensed copyrighted book excerpts, third-party trackers, cookies, or non-public tracking metadata.
- Run `make qa-all` (or `npm run build && npm run check && npm run eval && npm run test:recipes`) before opening a pull request.

## AI Agent Entry Points

The production deployment at `https://nfm.cognidamesh.org/` serves dedicated entry points for crawlers, coding agents, and browser tools:

- Orientation guide: `https://nfm.cognidamesh.org/agent.md` (alias `/agents.md`)
- `llmstxt.org` indexes: `https://nfm.cognidamesh.org/llms.txt`, `/fr/llms.txt`, and `/en/llms.txt`
- JSON catalogs: `https://nfm.cognidamesh.org/api/catalog.json`, `/api/catalog.fr.json`, and `/api/catalog.en.json`
- Agent Skills: `https://nfm.cognidamesh.org/skills/index.json` (with SHA-256 digests) and `/skills/<name>/SKILL.md`
- Raw Markdown per page: `https://nfm.cognidamesh.org/<route>index.md` (plus `/index.md` at root)
- Optional browser WebMCP read-only tools registered by `src/app.js` on `document.modelContext` and `navigator.modelContext`: `search_cognidamesh_nfm`, `list_cognidamesh_nfm_skills`, and `get_install_prompt`

## GitHub Actions & Reading CI Statuses

Three workflows under `.github/workflows/` validate every change, deploy to GitHub Pages, and monitor the live site.

| Workflow | File | Triggers | Jobs & Checks | Artifacts & Summary |
|---|---|---|---|---|
| **CI** | `.github/workflows/ci.yml` | `push`, `pull_request`, `workflow_dispatch` | `Build & Check` (`build`, `check`), `Deterministic Evals` (`eval`), `Local QA Recipes (01..07)` (`test:recipes`), `Security & Hygiene` (`npm ci --ignore-scripts`, `package-lock.json` v3+/HTTPS/SHA check, `npm audit --audit-level=high`, `--scaffold-only`, PyYAML syntax check) | Job summaries plus `evals-report` and `recipes-report` (14-day retention) |
| **Deploy website to GitHub Pages** | `.github/workflows/pages.yml` | `push` to `main`, `workflow_dispatch` | `Build, Check, Eval & Test Recipes` (gates deployment), `Deploy to GitHub Pages`, `Verify Live Deployment` (runs recipe `08-post-deploy-live-smoke --strict` up to 5 attempts, 15s apart) | Live verification summary plus `pages-verify-live-report` (14-day retention) |
| **Live Production Monitor** | `.github/workflows/live-monitor.yml` | Weekly schedule (Mondays at 07:17 UTC) and `workflow_dispatch` (optional `strict` boolean, default `false`) | `Live Smoke Check` (executes recipe `08-post-deploy-live-smoke` up to 2 times, 10s apart; passes `--strict` only when `strict` input is `true`) | Live monitor summary plus `live-monitor-report` (30-day retention) |

### How to Read a Workflow Run

1. Open the run's **Summary** tab in GitHub Actions first. `Deterministic Evals`, `Local QA Recipes (01..07)`, `Security & Hygiene`, `Verify Live Deployment`, and `Live Smoke Check` append Markdown tables showing exact pass/fail counts and step details.
2. Download the workflow artifact (`evals-report`, `recipes-report`, `pages-verify-live-report`, or `live-monitor-report`) when you need the full JSON payload (`latest.json`, `verify-live.json`, `live-monitor.json`).
3. Interpret live-smoke warnings versus failures by checking `--strict`: in `live-monitor.yml` (default `strict: false`), pending release-parity differences appear as warnings while HTTP 200 and TLS checks still pass. In `pages.yml` (`Verify Live Deployment`), `--strict` is mandatory, so any parity mismatch fails the deployment check.
4. Reproduce any red job locally before pushing a fix: run `npm run check`, `npm run eval`, `npm run test:recipes`, or `make smoke-live STRICT=1`.

## Custom Domain (`nfm.cognidamesh.org`)

`build.mjs` writes `dist/CNAME` with `nfm.cognidamesh.org`, and `.github/workflows/pages.yml` publishes `dist/` directly to GitHub Pages.
