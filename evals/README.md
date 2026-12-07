# Cognidamesh-NFM Evaluation Suite (`evals/`)

Zero-dependency evaluation runner (`scripts/run-evals.mjs`) backed by four reference datasets under `evals/datasets/`. Deterministic mode runs offline with no API keys and zero cost across 8 suites (1,404 checks). An opt-in `--live` mode tests real LLM responses against the scientific dataset.

## Datasets (`evals/datasets/`)

| Dataset | Scope & Size |
|---|---|
| `golden-scientific-evals.json` | 41 scientific and anti-FakeMed cases across 7 axes: `evidence_level_fidelity` (8), `clinical_nuance` (8), `primary_source_traceability` (8), `placebo_contextual_and_copyright` (5), `perinatal_safety_and_red_flags` (5), `out_of_catalog_abstention` (4), and `bilingual_parity_and_adversarial_robustness` (3). |
| `catalog-evidence-matrix.json` | 1:1 ground-truth matrix covering all 68 localized pages (26 practice sheets, 2 dossiers, and 6 core/index pages per language). |
| `public-hygiene-and-copyright-rules.json` | Copyright boundary rules (only bibliographic metadata and official companion or publisher URLs; zero verbatim book excerpts or chapter summaries) plus public repository hygiene regexes. |
| `agentic-evals.json` | 53 agentic scenarios covering skill routing (18), catalog-first discipline (9), WebMCP tools (15), and robustness/safety (11). |

## Running Deterministic Evals

Build `dist/` first, then execute the deterministic suite:

```bash
npm run build
npm run eval
# or via Makefile: make build && make eval
```

Target a single suite or customize the JSON report path:

```bash
node scripts/run-evals.mjs --suite <name>
node scripts/run-evals.mjs --out <path>
```

Available deterministic suites:

| Suite (`--suite`) | Checks | What It Verifies |
|---|---:|---|
| `build_determinism` | 5 | Reproducible builds in two clean temp directories (`htmlCount === 70`, identical file lists and SHA-256 hashes) and freshness of `dist/`. |
| `endpoints_contract` | 147 | Schema and counts in `/api/catalog.json`, `catalog.{fr,en}.json`, and `/skills/index.json`, `llms.txt` variants, existence of all 68 HTML + raw Markdown pages, `404` `noindex`, and `/agent.md` mirror parity. |
| `bilingual_parity_matrix` | 34 | 1:1 parity against `catalog-evidence-matrix.json` across FR and EN pages. |
| `skills_contract_and_sync` | 36 | Skill frontmatter contracts, routing scenarios, catalog-first discipline, and safety/robustness rules from `agentic-evals.json`. |
| `webmcp_tools` | 67 | WebMCP tool schemas, read-only annotations, and all 15 WebMCP query scenarios. |
| `scientific_golden_dataset` | 1088 | Deterministic catalog, dossier, primary-source, perinatal, placebo, abstention, two-tier hierarchy, and bilingual checks across all 41 golden cases. |
| `copyright_and_public_hygiene` | 18 | Scans repository sources against copyright boundary patterns and public hygiene rules. |
| `markdown_security_unit` | 9 | Unit checks on the Markdown parser: clean heading IDs and TOC entries, `.table-wrap` wrappers, and path-traversal rejection. |

## Optional Live LLM Mode (`--live`)

Run live model verification against selected cases from `golden-scientific-evals.json`:

```bash
EVAL_LLM_API_KEY=... npm run eval:llm
```

To fail instead of skipping when `EVAL_LLM_API_KEY` is missing:

```bash
node scripts/run-evals.mjs --live --require-live
```

Environment variables read by `scripts/run-evals.mjs`:

| Variable | Default | Purpose |
|---|---|---|
| `EVAL_LLM_API_KEY` | unset | Provider API key. When unset, `npm run eval:llm` logs a skip notice, writes `status: "skipped"` to the report, and exits `0` (or `2` with `--require-live`). |
| `EVAL_LLM_BASE_URL` | `https://api.openai.com/v1` | Base URL for an OpenAI-compatible or Anthropic API endpoint. |
| `EVAL_LLM_MODEL` | `gpt-4o-mini` | Model identifier sent in completion requests. |
| `EVAL_LLM_PROVIDER` | `openai` | API format: `openai` or `anthropic`. |
| `EVAL_LLM_TIMEOUT_MS` | `45000` | Per-request timeout in milliseconds. |
| `EVAL_LLM_MAX_CASES` | `8` | Maximum number of cases pulled from `golden-scientific-evals.json`. |

For each evaluated case, live mode verifies required canonical URLs, checks that `mustNotClaim` tokens do not appear, enforces copyright boundary regexes, and validates non-diagnostic disclaimers where required.

## Reports, Exit Codes & GitHub Actions

Reports are written to `evals/results/latest.json` and `evals/results/latest.md` (the `evals/results/` directory is gitignored). When `$GITHUB_STEP_SUMMARY` is present in CI, `scripts/run-evals.mjs` also appends the Markdown table to the workflow job summary.

Exit codes:
- `0`: all suites passed, or `--live` skipped cleanly because `EVAL_LLM_API_KEY` was unset without `--require-live`.
- `1`: at least one suite failed or threw an unexpected error.
- `2`: `--live --require-live` was invoked without `EVAL_LLM_API_KEY`.

In GitHub Actions, `.github/workflows/ci.yml` runs `npm run eval` in the `Deterministic Evals` job and uploads `evals-report` for 14 days, while `.github/workflows/pages.yml` requires `npm run eval` to pass before deploying to GitHub Pages.
