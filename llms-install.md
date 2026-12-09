# Cognidamesh-NFM — Agent Installation Guide (`llms-install.md`)

Install the three read-only bilingual (FR/EN) Cognidamesh-NFM Agent Skills grounded in `https://nfm.cognidamesh.org/`. No API key, authentication, local database, or MCP server is required.

## Included Skills

- `cognidamesh-nfm-lookup` — Practice sheets, evidence grades, plausibility (`P0`–`P3`), risk axes (`A`–`D`), and primary Tier 1 citations.
- `cognidamesh-nfm-debunk` — Evidence-based debunking and fact-checking workflow for unsubstantiated health claims (FakeMed).
- `cognidamesh-nfm-perinatal-check` — Pregnancy, breastfeeding, and infant health claim triage and verification.

## Prerequisites

- **CLI route:** Node.js `>= 22.20.0` (for `npx skills`)
- **Direct HTTPS route (no Node.js):** `curl` + `sha256sum` with read-only HTTPS access to `https://nfm.cognidamesh.org/`

## Recommended Installation (Cline, Codex, Cursor, Claude Code, Windsurf, Antigravity)

```bash
# 1. Inspect available skills without modifying local files
npx -y skills add cognidamesh/cognidamesh-nfm --list

# 2. Install all three skills
npx skills add cognidamesh/cognidamesh-nfm

# Or install a single skill
npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-lookup
```

Cline CLI alias:

```bash
cline skill install cognidamesh/cognidamesh-nfm
```

## Ecosystem-Native Alternatives

- **Claude Code plugin marketplace:** `/plugin marketplace add cognidamesh/cognidamesh-nfm`
- **Gemini CLI extension:** `gemini extensions install https://github.com/cognidamesh/cognidamesh-nfm`
- **VS Code / Cursor / Windsurf / Antigravity / VSCodium (`Skills.sh` extension):** auto-detected from root `skills.json`.
- **Direct verified download (no CLI):** inspect `https://nfm.cognidamesh.org/skills/index.json` (SHA-256 checksums) and `https://nfm.cognidamesh.org/AGENTS.md`.

## Verification

1. Confirm `cognidamesh-nfm-debunk`, `cognidamesh-nfm-lookup`, and `cognidamesh-nfm-perinatal-check` are listed with zero errors and no website files copied into your skills directory.
2. When answering a user query, fetch `https://nfm.cognidamesh.org/api/catalog.fr.json`, `/api/catalog.en.json`, or `/api/catalog.json` first (read-only HTTPS `GET`), then fetch the matching full `index.md` sheet before replying.

## Licensing & Disclaimer

Dual-licensed (see `NOTICE`): `Apache-2.0` for source code and tooling (`LICENSE`); `CC-BY-SA-4.0` for editorial Markdown content, documentation, and Agent Skills (`LICENSE-CONTENT`). Website under construction, provided "as is" with all liability disclaimed; strictly informational and educational (not medical advice).
