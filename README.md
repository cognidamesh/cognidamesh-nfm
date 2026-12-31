# Cognidamesh-NFM (`nfm.cognidamesh.org`)

Bilingual (French and English) static website for **Cognidamesh-NFM**, an independent scientific reference on pseudosciences and unsubstantiated medical claims (FakeMed). The site compiles from Markdown files with Node.js 22+, ships no cookies, third-party trackers, or external fonts, and exposes machine-readable endpoints for AI agents.

> **Project Status, Liability Disclaimer & AI-Only Contribution Policy**
> - **Website under construction:** This knowledge base is under active development; coverage and pages evolve continuously.
> - **Provided "as is" — All liability disclaimed:** Cognidamesh-NFM (website, practice sheets, dossiers, Markdown/JSON endpoints, catalog, and Agent Skills) is provided strictly for informational purposes without warranty of any kind, and **all liability is disclaimed for any use of this project**.
> - **Contributions restricted to AI agents only:** To preserve consistent structure, bilingual parity and traceable citations, **only AI agents are authorized to contribute to this repository**.
> - **Dual licensing:** Website source code and tooling are licensed under **Apache 2.0** (`Apache-2.0`, [`LICENSE`](LICENSE)); Markdown editorial content, documentation, and Agent Skills are licensed under **CC BY-SA 4.0** (`CC-BY-SA-4.0`, [`LICENSE-CONTENT`](LICENSE-CONTENT)) — see [`NOTICE`](NOTICE).
> - **Independent external Tier 2 links (`nofakemedUrl`):** Practice sheets include optional external links (`nofakemedUrl`) to corresponding pages of the independent, non-affiliated **[Collectif NoFakeMed](https://nofakemed.fr/)** whenever a verified page exists, for complementary reading only (Tier 2, with zero textual copying and no autonomous evidentiary authority).

## Repository Architecture

Every localized page under `content/fr/` has an exact 1:1 counterpart under `content/en/`. At build time, `build.mjs` reads those Markdown files, validates frontmatter and internal conventions, and emits HTML alongside raw Markdown and JSON feeds into `dist/`.

| Path | Purpose |
|---|---|
| `content/fr/`, `content/en/` | 1:1 bilingual Markdown sources (131 files per language, 262 total): 117 practice sheets in `fiches/`, 7 thematic dossiers in `dossiers/` (`perinatalite-petite-enfance.md`, `placebo-nocebo-effets-contextuels.md`, `anthroposophie.md`, `oncologie-integrative.md`, `sante-integrative-entreprise-qvct.md`, `autisme-tsa-pratiques-non-validees.md`, `tdah-troubles-attention-fakemeds.md`), and 7 core/index pages (`index.md`, `fiches/index.md`, `dossiers/index.md`, `methodologie.md`, `a-propos.md`, `confidentialite.md`, `mentions-legales.md`). |
| [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md) | French editorial and technical contract defining YAML frontmatter fields, the 3 canonical `category` keys, the 4 canonical `evidenceLevel` keys, directory layout, and EN/FR byte-ratio limits (`0.45` to `1.80`). |
| [`AGENTS.md`](AGENTS.md) | Root orientation guide for AI agents, copied byte-for-byte to `/AGENTS.md` and `/agents.md`. |
| `skills/` | Three downloadable Agent Skills (`cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, `cognidamesh-nfm-perinatal-check`), each packaged as a `SKILL.md` file. |
| `src/` | Static stylesheet (`style.css`), client JavaScript (`app.js` for practice filtering, AI prompt copy, and optional WebMCP read-only tools), SVG brand assets (`src/assets/`), and shared parser/taxonomy modules (`src/lib/markdown.mjs`, `src/lib/taxonomies.mjs`). |
| `build.mjs` | Static site generator (`gray-matter`, `marked`) writing HTML pages, raw `<route>index.md` mirrors, `/llms.txt`, `/{fr,en}/llms.txt`, `/api/catalog*.json`, `/skills/`, `/LICENSE.txt`, `/LICENSE-CONTENT.txt`, `/NOTICE.txt`, `sitemap.xml`, `robots.txt`, `404.html`, and `CNAME` to `dist/`. |
| [`LICENSE`](LICENSE), [`LICENSE-CONTENT`](LICENSE-CONTENT), [`NOTICE`](NOTICE) | Dual-licensing legal texts and boundary notice: full Apache License 2.0 (`Apache-2.0`) for source code (`LICENSE`, published as `/LICENSE.txt`), full CC BY-SA 4.0 legal code (`CC-BY-SA-4.0`) for Markdown content & Agent Skills (`LICENSE-CONTENT`, published as `/LICENSE-CONTENT.txt`), and scope notice (`NOTICE`, published as `/NOTICE.txt`). |
| `scripts/` | Automation entry points: `check.mjs` (JS syntax, public hygiene, FR/EN parity, schema, broken-link, accessibility, and security checks), `run-evals.mjs`, `run-qa.mjs`, `export-hf-dataset.mjs`, `build-hf-parquet.py`, and `publish-hf-dataset.sh`. |
| [`evals/README.md`](evals/README.md) | Evaluation guide and `evals/datasets/` inventory covering deterministic verification suites, A/B skill evaluation (`--ab`), and opt-in live LLM checks. |
| [`recipes/README.md`](recipes/README.md) | Step-by-step pedagogical Markdown guides (`01` through `06`) with copy-paste prompts to install and use the 3 Cognidamesh-NFM Agent Skills (compatible with Claude Code, Codex, Hermes, OpenCode, Cursor, or attachment-capable assistants). |
| [`qa/README.md`](qa/README.md) | Technical QA suite (`01` through `08` + `scripts/run-qa.mjs`) for automated/manual local verification and post-deploy live smoke checks (strictly separate from user-facing guides in `recipes/`). |
| [`Makefile`](Makefile) | Task shortcuts for builds, checks, evaluations, QA suites, and live smoke checks (`make help`). |
| `.github/workflows/` | GitHub Actions workflows: `ci.yml`, `pages.yml`, `live-monitor.yml`, `skills-validation.yml`, and `sync-hf-dataset.yml`. |
| `.github/ISSUE_TEMPLATE/` | GitHub Issue Form template for AI agent contributors (`ai-agent-contribution.yml` with pre-PR checklist) and `config.yml`. |

## Quick Start & Commands

Local development requires Node.js `>= 22.0.0` and `npm`. Running the local preview server requires `python3`, and running the manual QA shell snippets requires `curl` and `sha256sum` (plus `make` if you prefer Makefile targets).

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

### Verification, Evaluations & QA Suite

All scripts in `package.json`:

```bash
npm run eval            # Run deterministic evaluation suites against dist/
npm run eval:llm        # Opt-in live LLM evaluation (skips cleanly if EVAL_LLM_API_KEY is unset)
npm run eval:ab         # Opt-in 3-arm A/B evaluation comparing baseline vs RAG vs active skills
npm run test:qa         # Run automated local QA scenarios 01..07 on an ephemeral HTTP server
npm run qa -- --list
npm run qa -- 02 --manual
npm run hf:export       # Export bilingual Hugging Face Parquet dataset into .hf-dataset/
npm run hf:publish      # Manual fallback: build, export, and publish dataset to Hugging Face Hub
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
make eval-ab
make qa-list
make test-qa
make qa-02 MANUAL=1
make smoke-live
make smoke-live STRICT=1
make qa-all             # Runs build + check + eval + test-qa
make hf-export          # Export Hugging Face Parquet bundle into .hf-dataset/
make hf-publish         # Manual fallback: build, export, and sync dataset to Hugging Face Hub
```

### Hugging Face Dataset (`cognidamesh/cognidamesh-nfm`)

All bilingual evaluated practice sheets and thematic dossiers are also exported as an Apache Arrow / Parquet dataset on Hugging Face: [`https://huggingface.co/datasets/cognidamesh/cognidamesh-nfm`](https://huggingface.co/datasets/cognidamesh/cognidamesh-nfm) (configs: `default` → `data/all.parquet`, `fiches` → `data/fiches-{fr,en}.parquet`, `dossiers` → `data/dossiers-{fr,en}.parquet`, `CC-BY-SA-4.0` content license).

- **Primary automatic synchronization on `main`:** handled by GitHub Actions (`.github/workflows/sync-hf-dataset.yml` via `secrets.HF_TOKEN`) on every push to `main` touching `content/**`, `LICENSE-CONTENT`, `NOTICE`, `build.mjs`, the HF export scripts, or the workflow itself (as well as `workflow_dispatch`).
- **Local export & preview:** generate the staging bundle locally into `.hf-dataset/` (requires `uv` for PyArrow conversion, kept outside `dist/` and ignored by Git) with `make hf-export`, and preview publication commands without modifying Hugging Face with `bash scripts/publish-hf-dataset.sh --dry-run`.
- **Manual fallback publication:** `make hf-publish` remains available as a manual fallback command via authenticated `hf` CLI if CI recovery is ever needed.

See [`recipes/README.md`](recipes/README.md) for user-facing step-by-step Agent Skill guides and copy-paste prompts, [`evals/README.md`](evals/README.md) for evaluation suites, and [`qa/README.md`](qa/README.md) for the technical QA scenarios and full manual walkthroughs (`recipes/` is exclusively educational Markdown guides, whereas `qa/` holds the verification scripts and smoke tests).

## Contributing & Editorial Guardrails

See the [editorial registers](qa/editorial/README.md) for paired checks on scientific claims, publications and CDSR reviews. Practice sheets include `claimReviewed` and `evidenceReason`. The latter is a textual conclusion in ClaimReview. The 26-column dataset (schema 1.1.0) exports these as `claim_reviewed` and `evidence_reason`. Both are null for dossiers.

**Contribution policy.** All **contributions to this project are strictly restricted to AI agents**. Start by opening an issue with [`.github/ISSUE_TEMPLATE/ai-agent-contribution.yml`](.github/ISSUE_TEMPLATE/ai-agent-contribution.yml) to declare the scope and Tier 1 sources, then complete its pre-PR checklist before opening a Pull Request. All updates must pass automated schema, primary-source, hygiene, and QA checks.

**Contacts.** For general project inquiries and off-GitHub reports, email `contact@cognidamesh.org`. For legal notices, GDPR requests, and right of reply, email `legal@cognidamesh.org` (see `/fr/mentions-legales/` or `/en/mentions-legales/`). Do not send personal health data to either address.

**Project status & disclaimer:** Cognidamesh-NFM is a **website under construction** and is provided **"as is"**; **all liability is disclaimed for any use of this project** (website, generated outputs, endpoints, or Agent Skills).

Content changes must satisfy [`CONTENT-SCHEMA.md`](CONTENT-SCHEMA.md), which is maintained in French alongside the editorial criteria:

- Maintain 1:1 file parity between `content/fr/` and `content/en/` with matching `section`, `category`, `evidenceLevel`, `order`, and `nofakemedUrl` metadata.
- Set `nofakemedUrl` on the 26 historical practice sheets (and any new sheet with a verified page on `nofakemed.fr`) to the exact FR/EN-synchronized canonical URL from the verified Collectif NoFakeMed allowlist enforced by `scripts/check.mjs`; omit `nofakemedUrl` when no corresponding page exists (never link to shop, membership, contact, or CMS pages, and never copy third-party sheet text).
- Use canonical keys from `CONTENT-SCHEMA.md` (and never put an H1 heading inside a Markdown body, since `build.mjs` emits `<h1>` from YAML `title`).
- Follow the strict two-tier source hierarchy: **Tier 1** (official health authorities such as HAS, Inserm, ANSM, ANSES, WHO, NICE, FDA, NHMRC, EASAC, national academies, MIVILUDES, and vetted peer-reviewed primary literature such as PubMed/MEDLINE, *Prescrire*, and independent CDSR systematic reviews—excluding Cochrane thematic *Fields*, *blogshots*, *Evidence Maps*, and unfiltered CENTRAL records) is the sole probative basis for clinical statistics, evidence levels, and safety risks; **Tier 2** (reliable science-popularization and knowledge-summary resources such as AFIS, La Tronche en Biais, Méta de Choc, CERBER, Richard Monvoisin / CORTECS, Free Binder, Dérives scolaires, plus external links to the independent Collectif NoFakeMed) goes in its dedicated secondary subsection with the required framing notice and is never placed on the same evidentiary footing as official health authorities. Never include unlicensed copyrighted book excerpts, third-party trackers, cookies, or non-public tracking metadata.
- Run `make qa-all` (or `npm run build && npm run check && npm run eval && npm run test:qa`) before opening a pull request.

## AI Agent Entry Points

The production deployment at `https://nfm.cognidamesh.org/` serves dedicated entry points for crawlers, coding agents, and browser tools:

- Orientation guide: `https://nfm.cognidamesh.org/AGENTS.md` (alias `/agents.md`)
- `llmstxt.org` indexes: `https://nfm.cognidamesh.org/llms.txt`, `/fr/llms.txt`, and `/en/llms.txt`
- JSON catalogs: `https://nfm.cognidamesh.org/api/catalog.json`, `/api/catalog.fr.json`, and `/api/catalog.en.json`
- Agent Skills: `https://nfm.cognidamesh.org/skills/index.json` (with SHA-256 digests) and `/skills/<name>/SKILL.md`
- Raw Markdown per page: `https://nfm.cognidamesh.org/<route>index.md` (plus `/index.md` at root)
- Optional browser WebMCP read-only tools registered by `src/app.js` on `document.modelContext` and `navigator.modelContext`: `search_cognidamesh_nfm`, `list_cognidamesh_nfm_skills`, and `get_install_prompt`

### Installing Agent Skills via CLI (`npx skills`)

Requires Node.js `>= 22.20.0`. Discover available skills, install all skills at once, or install a single skill from the public GitHub repository:

```bash
# List available skills without installing
npx -y skills add cognidamesh/cognidamesh-nfm --list

# Global installation (all Cognidamesh-NFM skills)
npx skills add cognidamesh/cognidamesh-nfm

# Individual skill installation
npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-lookup
npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-debunk
npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-perinatal-check
```

## GitHub Actions & Reading CI Statuses

Five workflows under `.github/workflows/` validate every change, validate Agent Skills discovery and installation, deploy to GitHub Pages, synchronize the Hugging Face dataset, and monitor the live site.

| Workflow | File | Triggers | Jobs & Checks | Artifacts & Summary |
|---|---|---|---|---|
| **CI** | `.github/workflows/ci.yml` | `push`, `pull_request`, `workflow_dispatch` | `Build & Check` (`build`, `check`), `Deterministic Evals` (`eval`), `Local QA Suite (01..07)` (`test:qa`), `Security & Hygiene` (`npm ci --ignore-scripts`, `package-lock.json` v3+/HTTPS/SHA check, `npm audit --audit-level=high`, `--scaffold-only`, PyYAML syntax check) | Job summaries plus `evals-report` and `qa-report` (14-day retention) |
| **Skills Validation** | `.github/workflows/skills-validation.yml` | `pull_request`, `push` to `main`, `workflow_dispatch` | `validate-local-workspace` (`npx -y skills add "$GITHUB_WORKSPACE" --list` + isolated install and skill count verification) and `validate-remote-install-with-telemetry` (post-PR/push remote install from `${{ github.repository }}` with `skills-lock.json` hash checks) | Job summary with discovered skills and lockfile verification |
| **Deploy website to GitHub Pages** | `.github/workflows/pages.yml` | `push` to `main`, `workflow_dispatch` | `Build, Check, Eval & Test QA` (gates deployment), `Deploy to GitHub Pages`, `Verify Live Deployment` (runs QA `08-post-deploy-live-smoke --strict` up to 5 attempts, 15s apart) | Live verification summary plus `pages-verify-live-report` (14-day retention) |
| **Sync Hugging Face Dataset** | `.github/workflows/sync-hf-dataset.yml` | `push` to `main` (`content/**`, `LICENSE-CONTENT`, `NOTICE`, `build.mjs`, HF export scripts & workflow), `workflow_dispatch` | `Export & Sync Hugging Face Dataset` (primary automatic sync on `main` via `secrets.HF_TOKEN`; fails explicitly if missing on `cognidamesh/cognidamesh-nfm`, skips with notice on forks; builds, checks, installs `uv` and `huggingface_hub` in `$RUNNER_TEMP/hf-venv`, exports Parquet splits, and publishes via `hf upload`) | Job summary with dataset URL, GitHub SHA, and sync status (`OK` / fork skip / missing-secret error) |
| **Live Production Monitor** | `.github/workflows/live-monitor.yml` | Weekly schedule (Mondays at 07:17 UTC) and `workflow_dispatch` (optional `strict` boolean, default `false`) | `Live Smoke Check` (executes QA `08-post-deploy-live-smoke` up to 2 times, 10s apart; passes `--strict` only when `strict` input is `true`) | Live monitor summary plus `live-monitor-report` (30-day retention) |

### How to Read a Workflow Run

1. Open the run's **Summary** tab in GitHub Actions first. `Deterministic Evals`, `Local QA Suite (01..07)`, `Security & Hygiene`, `Verify Live Deployment`, and `Live Smoke Check` append Markdown tables showing exact pass/fail counts and step details.
2. Download the workflow artifact (`evals-report`, `qa-report`, `pages-verify-live-report`, or `live-monitor-report`) when you need the full JSON payload (`latest.json`, `verify-live.json`, `live-monitor.json`).
3. Interpret live-smoke warnings versus failures by checking `--strict`: in `live-monitor.yml` (default `strict: false`), pending release-parity differences appear as warnings while HTTP 200 and TLS checks still pass. In `pages.yml` (`Verify Live Deployment`), `--strict` is mandatory, so any parity mismatch fails the deployment check.
4. Reproduce any red job locally before pushing a fix: run `npm run check`, `npm run eval`, `npm run test:qa`, or `make smoke-live STRICT=1`.

## Custom Domain (`nfm.cognidamesh.org`)

`build.mjs` writes `dist/CNAME` with `nfm.cognidamesh.org`, and `.github/workflows/pages.yml` publishes `dist/` directly to GitHub Pages.

## Licensing

Cognidamesh-NFM uses a dual-licensing model separating website code from editorial knowledge content (detailed in [`NOTICE`](NOTICE)):

- **Website source code & tooling — Apache License 2.0 (`Apache-2.0`, [`LICENSE`](LICENSE)):** covers `build.mjs`, `src/`, `scripts/`, `qa/`, `evals/datasets/*.json`, `.github/workflows/`, `.github/ISSUE_TEMPLATE/`, `Makefile`, and `package.json`. Published at `/LICENSE.txt`.
- **Editorial Markdown content, documentation & Agent Skills — Creative Commons Attribution-ShareAlike 4.0 International (`CC-BY-SA-4.0`, [`LICENSE-CONTENT`](LICENSE-CONTENT)):** covers `content/fr/**/*.md`, `content/en/**/*.md` (including generated `<route>index.md` and `llms.txt` outputs), `README.md`, `AGENTS.md`, `CONTENT-SCHEMA.md`, `evals/README.md`, `qa/README.md`, `recipes/*.md`, and `skills/*/SKILL.md`. Published at `/LICENSE-CONTENT.txt`.
- **Attribution & ShareAlike (CC BY-SA 4.0):** when reusing or adapting editorial material, credit **Cognidamesh-NFM**, link to the canonical page (`https://nfm.cognidamesh.org/...`) or repository, indicate any changes made, and distribute adaptations under CC BY-SA 4.0.
- **Third-party rights & as-is warranty disclaimer:** cited scientific works, Tier 1 health-authority documents, Tier 2 science-popularization resources, independent external pages linked via `nofakemedUrl` (Collectif NoFakeMed), and trademarks remain the property of their respective rights holders and are not relicensed. Consistent with both Apache 2.0 and CC BY-SA 4.0, all code and content are provided **"as is"** without warranty or liability.
