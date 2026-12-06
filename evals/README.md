# Cognidamesh-NFM Evaluation Suite (`evals/`)

Zero-dependency evaluation suite verifying deterministic build reproducibility, machine-readable endpoints, FR/EN parity, Agent Skills contracts, WebMCP tools, scientific golden cases, copyright boundaries, and public repository hygiene.

## Datasets (`evals/datasets/`)

- `golden-scientific-evals.json` — 36 scientific and anti-FakeMed reference cases across 7 axes (evidence fidelity, clinical nuance, primary source traceability, placebo/contextual effects & copyright boundary, perinatal safety & red flags, out-of-catalog abstention, bilingual parity & adversarial robustness).
- `catalog-evidence-matrix.json` — 1:1 ground-truth matrix of all 68 localized pages (26 practice sheets, 2 thematic dossiers, 6 core/index pages × FR/EN).
- `public-hygiene-and-copyright-rules.json` — Machine-enforceable copyright boundary and public repository hygiene rules.
- `agentic-evals.json` — 50 agentic scenarios covering skill routing (18), catalog-first discipline (8), WebMCP tools (14), and robustness/safety (10).

## Running Deterministic Evals (0 API key, 0 cost)

```bash
npm run build
npm run eval
```

Optional flags:

- `node scripts/run-evals.mjs --suite <name>` — run a single deterministic suite (`build_determinism`, `endpoints_contract`, `bilingual_parity_matrix`, `skills_contract_and_sync`, `webmcp_tools`, `scientific_golden_dataset`, `copyright_and_public_hygiene`, `markdown_security_unit`).
- `node scripts/run-evals.mjs --out <path>` — write JSON report to a custom path (default: `evals/results/latest.json`).

## Optional Live LLM Mode (`--live`)

```bash
EVAL_LLM_API_KEY=... npm run eval:llm
```

Environment variables:

- `EVAL_LLM_API_KEY` — API key for the LLM provider. When unset, `npm run eval:llm` logs an explicit skip notice, records `status: "skipped"` in `evals/results/latest.json`, and exits `0` without failing (pass `--require-live` to exit `2` instead).
- `EVAL_LLM_BASE_URL` — OpenAI-compatible or Anthropic API base URL (default: `https://api.openai.com/v1`).
- `EVAL_LLM_MODEL` — model identifier (default: `gpt-4o-mini`).
- `EVAL_LLM_PROVIDER` — `openai` (default) or `anthropic`.
- `EVAL_LLM_TIMEOUT_MS` — request timeout in milliseconds (default: `45000`).
- `EVAL_LLM_MAX_CASES` — maximum number of cases to evaluate (default: `8`).

## Reports & CI Summary

- JSON report: `evals/results/latest.json` (directory `evals/results/` is gitignored).
- Markdown summary: `evals/results/latest.md`.
- If `$GITHUB_STEP_SUMMARY` is set in CI, the Markdown summary is automatically appended to it.
