# Cognidamesh-NFM — QA Recipes (`recipes/`)

Modular manual and automated verification recipes for Cognidamesh-NFM. Every recipe lives in a single `.mjs` module under `recipes/` so the human test guide (`--manual`) and the automated check runner (`npm run test:recipes`) always stay synchronized from one source of truth.

## Architecture (Single Source of Truth)

- `recipes/01-*.mjs` .. `recipes/08-*.mjs` — self-contained recipe modules exporting metadata, ordered steps, manual `curl`/browser instructions, and automated `run(ctx)` assertions.
- `recipes/lib/helpers.mjs` — shared static HTTP server (`127.0.0.1:0` over `dist/`), HTTP fetch timeout wrapper, HTML entity decoder, and tracked temporary-directory cleanup.
- `scripts/run-recipes.mjs` — unified CLI runner supporting `--list`, `<id> --manual`, `<id>`, and `--all`.
- `recipes/results/` — gitignored directory receiving `latest.json` and `latest.md` summaries (automatically appended to `$GITHUB_STEP_SUMMARY` when set in CI).

## Inventory

| ID | Scope | Objective | Commands |
|---|---|---|---|
| `01-build-and-hygiene` | `local` | Clean build, `npm run check`, zero third-party trackers/cookies, CSP, and forbidden-pattern hygiene | `npm run recipe -- 01` / `make recipe-01` |
| `02-local-site-navigation-bilingual` | `local` | Bilingual FR/EN navigation, language switches, perinatal & placebo dossiers, HTTP 200 across all 68 catalog routes, `404` `noindex` | `npm run recipe -- 02` / `make recipe-02` |
| `03-ui-filtering-and-client-js` | `local` | Client JS syntax, DOM hooks, text/category/evidence filtering, empty state, reset, and AI prompt copy button behavior | `npm run recipe -- 03` / `make recipe-03` |
| `04-ai-endpoints-discovery` | `local` | `/agent.md`, `/agents.md`, `/llms.txt`, `/fr|en/llms.txt`, `/api/catalog*.json`, `/skills/index.json` SHA-256, 68 `<route>index.md` files, and `<link rel="alternate|describedby">` tags | `npm run recipe -- 04` / `make recipe-04` |
| `05-agent-skills-install-and-validate` | `local` | Isolated skill installation from `agent.md`, YAML frontmatter validation, `/skills/index.json` SHA-256 parity, non-overwrite & symlink refusal guards | `npm run recipe -- 05` / `make recipe-05` |
| `06-webmcp-tools-scenario` | `local` | WebMCP tool registration (`document.modelContext` & `navigator.modelContext`) and scenarios on `search_cognidamesh_nfm`, `list_cognidamesh_nfm_skills`, and `get_install_prompt` | `npm run recipe -- 06` / `make recipe-06` |
| `07-content-authoring-and-guardrails` | `local` | Isolated temp-copy negative tests proving `scripts/check.mjs` rejects FR/EN parity breaks, invalid frontmatter, broken internal links, and forbidden patterns | `npm run recipe -- 07` / `make recipe-07` |
| `08-post-deploy-live-smoke` | `live` | Production HTTPS/TLS smoke test on `https://nfm.cognidamesh.org`, key routes, AI endpoints, and release parity check | `make smoke-live` |

## Manual Testing Workflow

1. List all available recipes:

```bash
npm run recipe -- --list
# or: make recipes-list
```

2. Print the step-by-step manual guide for any recipe:

```bash
npm run recipe -- 02 --manual
# or: make recipe-02 MANUAL=1
```

3. For `local` recipes, start the local preview server in another terminal if inspecting in a browser:

```bash
npm run preview
```

4. To target a custom URL during manual inspection or automated execution:

```bash
npm run recipe -- 02 --manual --base-url http://127.0.0.1:8080
npm run recipe -- 08 --base-url https://nfm.cognidamesh.org
```

## Automated Testing Workflow

Run all local recipes (`01`..`07`) against an ephemeral `127.0.0.1:0` server serving `dist/`:

```bash
npm run test:recipes
# or: make test-recipes
```

Run the complete local QA pipeline (`build` + `check` + `eval` + `test-recipes`):

```bash
make qa-all
```

Run the live post-deploy smoke test (pass `STRICT=1` or `--strict` after deployment to require 0 release diff):

```bash
make smoke-live
make smoke-live STRICT=1
```

## Adding a New Recipe

1. Create `recipes/NN-short-slug.mjs` exporting `default` with `{ id, number, title, scope, objective, prerequisites, defaultBaseUrl, steps }`.
2. Define both `manual` (`description`, `commands(baseUrl)`, optional `urls(baseUrl)`, `expected`) and `async run(ctx)` on every step in the same object.
3. Run `npm run check` and `npm run test:recipes` to validate JS syntax, repository hygiene, and execution.
