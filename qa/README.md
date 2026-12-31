# Cognidamesh-NFM QA Suite (`qa/`)

Modular manual and automated verification scenarios for Cognidamesh-NFM. Every QA module lives in a single `.mjs` file under `qa/` so the printed manual guide (`--manual`) and the automated test runner (`npm run test:qa`) stay aligned from one source of truth.

## Architecture (Single Source of Truth)

- `qa/01-*.mjs` through `qa/08-*.mjs`: self-contained modules exporting metadata, ordered steps, manual browser or `curl` instructions, and automated `run(ctx)` assertions.
- `qa/lib/helpers.mjs`: shared static HTTP server (`127.0.0.1:0` over `dist/`), fetch timeout helper, HTML entity decoder, and tracked temporary-directory cleanup.
- `scripts/run-qa.mjs`: unified CLI runner supporting `--list`, `<id> --manual`, `<id>`, and `--all`.
- `qa/results/`: gitignored output directory receiving `latest.json` and `latest.md` summaries (and appended to `$GITHUB_STEP_SUMMARY` in CI).

## CLI Runner & Make Shortcuts

List all QA scenarios or print a live manual guide directly from the source module (the CLI output for `--manual` is currently printed in French):

```bash
npm run qa -- --list
# or: make qa-list

npm run qa -- 02 --manual
# or: make qa-02 MANUAL=1
```

For manual browser or `curl` inspection of local scenarios (`01` through `07`), start the local static server in a separate terminal on port 8080:

```bash
npm run preview
```

Target a custom URL when running either `--manual` or automated single-scenario checks:

```bash
npm run qa -- 02 --manual --base-url http://127.0.0.1:8080
npm run qa -- 08 --base-url https://nfm.cognidamesh.org
```

Run all local QA scenarios (`01` through `07`, 35 steps) against an ephemeral `127.0.0.1:0` server serving `dist/`:

```bash
npm run test:qa
# or: make test-qa
```

Other useful invocations:

```bash
make qa-01                                              # Run single QA scenario via Makefile
node scripts/run-qa.mjs --all --include-live            # Include scenario 08 alongside local scenarios
node scripts/run-qa.mjs 08 --out qa/results/live.json
make smoke-live                                         # Run scenario 08 against https://nfm.cognidamesh.org
make smoke-live STRICT=1                                # Fail if production differs from local release parity
make qa-all                                             # Run build + check + eval + test-qa
```

## QA Scenario Inventory

| ID | Scope | Steps | Objective | Automated Command |
|---|---|---:|---|---|
| `01-build-and-hygiene` | `local` | 4 | Clean build, `npm run check`, zero trackers or cookies, CSP, and public hygiene | `npm run qa -- 01` / `make qa-01` |
| `02-local-site-navigation-bilingual` | `local` | 4 | FR/EN navigation, language switcher, 7 thematic dossiers (perinatal, placebo, anthroposophy, integrative oncology, workplace prevention/QVCT, autism ASD, ADHD/TDAH), HTTP 200 across all 262 routes, `404` `noindex` | `npm run qa -- 02` / `make qa-02` |
| `03-ui-filtering-and-client-js` | `local` | 4 | Client JS syntax, DOM hooks, text/category/evidence filters, empty state, reset, and AI prompt copy button | `npm run qa -- 03` / `make qa-03` |
| `04-ai-endpoints-discovery` | `local` | 7 | `/AGENTS.md`, `/agents.md`, `/llms.txt`, `/{fr,en}/llms.txt`, `/api/catalog*.json`, `/skills/index.json` SHA-256, 262 `<route>index.md` files, HTML `<link>` tags, JSON-LD `ClaimReview` | `npm run qa -- 04` / `make qa-04` |
| `05-agent-skills-install-and-validate` | `local` | 4 | Isolated skill install from `AGENTS.md`, YAML frontmatter and SHA-256 checks, non-overwrite and symlink guards | `npm run qa -- 05` / `make qa-05` |
| `06-webmcp-tools-scenario` | `local` | 4 | WebMCP registration (`document.modelContext` and `navigator.modelContext`) and queries on all 3 read-only tools | `npm run qa -- 06` / `make qa-06` |
| `07-content-authoring-and-guardrails` | `local` | 8 | Isolated temp-copy negative tests proving `scripts/check.mjs` rejects parity breaks, bad frontmatter, broken links, forbidden tokens, and ambiguous source-tier regressions | `npm run qa -- 07` / `make qa-07` |
| `08-post-deploy-live-smoke` | `live` | 4 | Production HTTPS/TLS headers, 17 key FR/EN routes, AI endpoints, and release-parity check on `https://nfm.cognidamesh.org` | `make smoke-live` |

---

## Step-by-Step Manual Guides & Checklists

Each section below reproduces the exact commands and acceptance criteria from `npm run qa -- <id> --manual`. For local scenarios (`01` through `06`), assume `npm run preview` is serving `dist/` at `http://127.0.0.1:8080`.

### QA 01 (`01-build-and-hygiene`, local, 4 steps)

**Prerequisites:** Node.js `>= 22`, dependencies installed with `npm ci`.

1. **Build `dist/` and inspect generated root directories** (`clean-build`):

```bash
npm run build
ls -la dist/ dist/api/ dist/skills/
```

2. **Run repository-wide checks** (`full-check`):

```bash
npm run check
```

3. **Verify zero trackers, zero `Set-Cookie`, and CSP headers** (`zero-trackers-cookies-csp`):

```bash
curl -sSI "http://127.0.0.1:8080/" | grep -i set-cookie || echo "OK: no Set-Cookie"
grep -rnE "googletagmanager|google-analytics|fonts\.googleapis|matomo|plausible|document\.cookie" dist/ || echo "OK: 0 trackers"
grep -c "Content-Security-Policy" dist/fr/index.html
```

4. **Verify zero forbidden patterns across `dist/`, scripts, `qa/`, `recipes/`, and `Makefile`** (`forbidden-patterns-hygiene`):

```bash
node -e "import('./scripts/check.mjs').then(m => m.runChecks())"
```

**Checklist:**
- [ ] `npm run build` exits `0` and emits `dist/index.html`, `dist/api/catalog.json`, `dist/api/catalog.{fr,en}.json`, `dist/llms.txt`, `dist/{fr,en}/llms.txt`, `dist/skills/index.json`, `dist/LICENSE.txt`, `dist/LICENSE-CONTENT.txt`, `dist/NOTICE.txt`, `dist/CNAME`, `dist/sitemap.xml`, and `dist/404.html`.
- [ ] `npm run check` exits `0` with every verification step green and 0 broken links.
- [ ] HTTP `/` emits no `Set-Cookie` header, `dist/` has 0 third-party tracker or remote font references, and every HTML page includes a `Content-Security-Policy` meta tag.
- [ ] `runChecks()` reports 0 `FORBIDDEN_PATTERNS` matches.

---

### QA 02 (`02-local-site-navigation-bilingual`, local, 4 steps)

**Prerequisites:** `dist/` built via `npm run build` and `npm run preview` active at `http://127.0.0.1:8080`.

1. **Verify root `/` plus `/fr/` and `/en/`** (`root-and-localized-homes`):

```bash
for p in / /fr/ /en/; do echo "=== $p ==="; curl -sS -o /dev/null -w "HTTP %{http_code}\n" "http://127.0.0.1:8080$p"; done
curl -sS "http://127.0.0.1:8080/fr/" | grep -oE '<html[^>]*>|<h1[^>]*>[^<]*</h1>'
curl -sS "http://127.0.0.1:8080/en/" | grep -oE '<html[^>]*>|<h1[^>]*>[^<]*</h1>'
```

2. **Verify core bilingual routes and language switching** (`bilingual-core-and-switch`):

```bash
for p in /fr/fiches/ /en/fiches/ /fr/dossiers/ /en/dossiers/ /fr/methodologie/ /en/methodologie/ /fr/a-propos/ /en/a-propos/ /fr/confidentialite/ /en/confidentialite/ /fr/mentions-legales/ /en/mentions-legales/; do printf "%-26s " "$p"; curl -sS -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:8080$p"; done
curl -sS "http://127.0.0.1:8080/fr/methodologie/" | grep -E 'href="/en/methodologie/"|hreflang="en"'
```

3. **Check perinatal, placebo/nocebo, and anthroposophy dossiers in FR and EN** (`perinatal-and-placebo-dossiers`):

```bash
curl -sS "http://127.0.0.1:8080/fr/dossiers/perinatalite-petite-enfance/" | grep -iE "vitamine K|frénotomie|KISS" | head -n 5
curl -sS "http://127.0.0.1:8080/fr/dossiers/placebo-nocebo-effets-contextuels/" | grep -iE "SAMSON|Hróbjartsson|monvoisin\.xyz/placebo" | head -n 5
curl -sS "http://127.0.0.1:8080/fr/dossiers/anthroposophie/" | grep -iE "Steiner-Waldorf|Demeter|biodynam" | head -n 5
```

4. **Check all 262 catalog routes and `404` `noindex` behavior** (`all-catalog-routes-and-404`):

```bash
curl -sS "http://127.0.0.1:8080/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("FR:", d.pages.fr.length, "EN:", d.pages.en.length);'
curl -sS -i "http://127.0.0.1:8080/fr/route-inexistante/" | head -n 12
```

**Checklist:**
- [ ] `/`, `/fr/`, and `/en/` return HTTP `200`, with `<html lang="fr">`, `<html lang="en">`, non-empty `<h1>`, and non-empty `<title>`.
- [ ] All core FR/EN pairs return HTTP `200` and include exact mirror links plus `hreflang="fr"` / `hreflang="en"`.
- [ ] The perinatal dossier covers `vitamine K`, `frénotomie`/`frenotomy`, and `KISS`; the placebo/nocebo dossier cites primary literature (`Hróbjartsson`, `SAMSON`, `Beecher`) and the official companion URL (`monvoisin.xyz/placebo/`) without publisher/store links; the anthroposophy dossier covers `Steiner-Waldorf`, `Demeter`, and biodynamics; all three dossiers display the canonical Tier 1 and Tier 2 subsection headings in FR and EN.
- [ ] Catalog counts show 131 FR + 131 EN routes (all HTTP `200` in automated checks) and `/fr/route-inexistante/` returns HTTP `404` with `noindex`.

---

### QA 03 (`03-ui-filtering-and-client-js`, local, 4 steps)

**Prerequisites:** Built `dist/` served by `npm run preview` on port `8080`.

1. **Check JS syntax and byte-for-byte parity of served `/assets/app.js`** (`js-syntax-and-served-assets`):

```bash
node --check src/app.js && node --check dist/assets/app.js
curl -fsSL "http://127.0.0.1:8080/assets/app.js" | cmp -s - src/app.js && echo "OK: app.js in sync"
curl -sS -o /dev/null -w "style.css HTTP %{http_code}\n" "http://127.0.0.1:8080/assets/style.css"
```

2. **Check DOM filter hooks and 117 practice cards on `/fr/fiches/` and `/en/fiches/`** (`dom-hooks-on-fiches-pages`):

```bash
curl -sS "http://127.0.0.1:8080/fr/fiches/" | grep -oE 'id="(fiches-filter|fiches-category|fiches-evidence|fiches-count|fiches-reset|fiches-empty|install-prompt|copy-prompt|copy-status)"' | sort -u
curl -sS "http://127.0.0.1:8080/fr/fiches/" | grep -o 'data-fiche-card' | wc -l
```

3. **Run interactive filtering in a browser** (`filtering-and-empty-state-behavior`):

Open `http://127.0.0.1:8080/fr/fiches/` in a browser and exercise text search, category filter, evidence filter, empty state, and reset:
- Type `homeopathie` (without accent) in `#fiches-filter`.
- Combine category `remedes-dilutions-plantes` with evidence level `refute-ou-risque-majeur` (30 matching cards).
- Enter a nonexistent query to trigger the empty state.
- Click `#fiches-reset`.

4. **Check AI prompt copy button attributes on `/fr/` and `/en/`** (`copy-prompt-button-contract`):

```bash
curl -sS "http://127.0.0.1:8080/fr/" | grep -E 'id="(copy-prompt|copy-status|install-prompt)"'
curl -sS "http://127.0.0.1:8080/en/" | grep -E 'id="(copy-prompt|copy-status|install-prompt)"'
```

Also open `http://127.0.0.1:8080/fr/#ai-agent-skills` and `http://127.0.0.1:8080/en/#ai-agent-skills` in your browser and click the copy button.

**Checklist:**
- [ ] `src/app.js` and `dist/assets/app.js` pass `node --check`; `/assets/app.js` and `/assets/style.css` return HTTP `200` with identical JS bytes.
- [ ] All 9 DOM IDs (`#fiches-filter`, `#fiches-category`, `#fiches-evidence`, `#fiches-count`, `#fiches-reset`, `#fiches-empty`, `#install-prompt`, `#copy-prompt`, `#copy-status`) and 117 `data-fiche-card` elements exist on FR and EN.
- [ ] Initial counter displays `117 / 117`; accent-insensitive `homeopathie` matches Homéopathie and unhides Reset; combined filter narrows to 30 cards; nonexistent query displays `0 / 117` and `#fiches-empty`; `#fiches-reset` restores `117 / 117` and hides reset/empty controls.
- [ ] `#copy-prompt` starts `hidden` for no-JS safety, is unhidden by `app.js`, and `#copy-status` exposes localized `data-success` and `data-failure` messages.

---

### QA 04 (`04-ai-endpoints-discovery`, local, 7 steps)

**Prerequisites:** Built `dist/` served by `npm run preview` on port `8080`.

1. **Check `/AGENTS.md`, `/agents.md`, and `llms.txt` variants** (`agent-guides-and-llms`):

```bash
for p in /AGENTS.md /agents.md /llms.txt /fr/llms.txt /en/llms.txt; do printf "%-16s " "$p"; curl -sS -o /dev/null -w "%{http_code}\n" "http://127.0.0.1:8080$p"; done
diff -u <(curl -sS "http://127.0.0.1:8080/AGENTS.md") <(curl -sS "http://127.0.0.1:8080/agents.md") && echo "OK: AGENTS.md == agents.md"
curl -sS "http://127.0.0.1:8080/llms.txt" | head -n 20
```

2. **Validate JSON catalogs and skill SHA-256 checksums** (`catalog-and-skills-json`):

```bash
curl -sS "http://127.0.0.1:8080/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log({schemaVersion:d.schemaVersion, counts:d.counts, skills:d.skills.length});'
curl -sS "http://127.0.0.1:8080/skills/index.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.skills.map(s=>({name:s.name, sha256:s.sha256.slice(0,12)})));'
```

3. **Spot-check raw Markdown mirrors (`<route>index.md`)** (`companion-markdown-routes`):

```bash
curl -sS "http://127.0.0.1:8080/fr/fiches/homeopathie/index.md" | head -n 15
curl -sS "http://127.0.0.1:8080/en/dossiers/placebo-nocebo-effets-contextuels/index.md" | head -n 15
```

4. **Inspect HTML `<head>` discovery `<link>` tags** (`html-discovery-link-tags`):

```bash
curl -sS "http://127.0.0.1:8080/fr/fiches/homeopathie/" | grep -E '<link rel="(describedby|alternate)"'
```

**Checklist:**
- [ ] All 5 root guide/llms endpoints return HTTP `200`, `/AGENTS.md` equals `/agents.md`, and `llms.txt` files follow `llmstxt.org` structure (`#`, `>`, flat `##`, `## Optional`).
- [ ] `/api/catalog.json` reports `schemaVersion: "1.1.0"` and `counts: { perLanguage: 131, fiches: 117, dossiers: 7, corePages: 7 }`; `catalog.{fr,en}.json` each list 131 pages; `/skills/index.json` SHA-256 digests match the 3 `SKILL.md` files.
- [ ] `/index.md` and all 262 `markdownUrl` paths return HTTP `200` with valid YAML frontmatter (`---`).
- [ ] HTML pages advertise `<link rel="describedby" type="text/markdown" href="https://nfm.cognidamesh.org/AGENTS.md">` and `<link rel="alternate" type="text/markdown" href="https://nfm.cognidamesh.org/<route>index.md">`.

---

### QA 05 (`05-agent-skills-install-and-validate`, local, 4 steps)

**Prerequisites:** `dist/` built, `npm run preview` listening on `http://127.0.0.1:8080`, `curl` and `sha256sum` installed.

1. **Run the safe install snippet from `AGENTS.md` in an isolated temp home** (`isolated-safe-install`):

```bash
TMP_HOME="$(mktemp -d)"
mkdir -p "${TMP_HOME}/.agents/skills/third-party-custom"
echo "third-party-keep" > "${TMP_HOME}/.agents/skills/third-party-custom/SKILL.md"
HOME="${TMP_HOME}" bash -c "$(curl -fsSL http://127.0.0.1:8080/AGENTS.md | sed -n '/^### Safe install command/,/^Adjust /p' | sed -n '/^```bash$/, /^```$/p' | sed '1d;$d' | sed 's|https://nfm.cognidamesh.org|http://127.0.0.1:8080|g')"
ls -la "${TMP_HOME}/.agents/skills/"
rm -rf "${TMP_HOME}"
```

2. **Check `/skills/index.json` metadata and SHA-256 parity** (`frontmatter-and-index-coherence`):

```bash
curl -sS "http://127.0.0.1:8080/skills/index.json" | head -n 40
```

3. **Verify overwrite and symlink guards** (`non-overwrite-and-symlink-guards`):

Keep a temp directory from step 1, modify one installed `SKILL.md`, and re-run the install script first with `FORCE_UPDATE=0` (default) and then with `FORCE_UPDATE=1`, then test replacing a target skill folder or file with a symlink.

**Checklist:**
- [ ] Install command exits `0`, installs `cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, and `cognidamesh-nfm-perinatal-check`, and leaves `third-party-custom/SKILL.md` untouched.
- [ ] Each `SKILL.md` has valid YAML frontmatter (`name`, `description` between 21 and 1024 chars, `metadata.version`), `<= 500` lines, and a SHA-256 matching `/skills/index.json`.
- [ ] `FORCE_UPDATE=0` preserves local changes; `FORCE_UPDATE=1` writes `SKILL.md.bak` before updating; symlink targets fail with a non-zero exit code.

---

### QA 06 (`06-webmcp-tools-scenario`, local, 4 steps)

**Prerequisites:** Built `dist/` served by `npm run preview` on port `8080`.

1. **Verify WebMCP registration helper** (`register-both-surfaces`):

```bash
node -e "import('./src/app.js').then(m => console.log(typeof m.registerWebMcpTools))"
```

In a WebMCP-enabled browser DevTools console (or via `npm run qa -- 06`), inspect `document.modelContext` and `navigator.modelContext`.

2. **Test `search_cognidamesh_nfm` across FR, EN, and combined filters** (`search-fr-en-and-filters`):

Invoke through WebMCP:
- `search_cognidamesh_nfm({ query: "homéopathie", language: "fr" })`
- `search_cognidamesh_nfm({ query: "homeopathy", language: "en" })`
- `search_cognidamesh_nfm({ category: "remedes-dilutions-plantes", evidenceLevel: "refute-ou-risque-majeur", language: "fr" })`

3. **Test perinatal, placebo/nocebo, and out-of-catalog queries** (`search-perinatal-placebo-and-out-of-catalog`):

Invoke through WebMCP:
- `search_cognidamesh_nfm({ query: "frénotomie", language: "fr" })`
- `search_cognidamesh_nfm({ query: "SAMSON", language: "fr" })`
- `search_cognidamesh_nfm({ query: "open-label placebo", language: "en" })`
- `search_cognidamesh_nfm({ query: "biodynamie", language: "fr" })`
- `search_cognidamesh_nfm({ query: "Steiner-Waldorf", language: "en" })`
- `search_cognidamesh_nfm({ query: "aurasynthèse quantique astrale", language: "fr" })`

4. **Test `list_cognidamesh_nfm_skills` and `get_install_prompt`** (`list-skills-and-install-prompt`):

Invoke `list_cognidamesh_nfm_skills({})`, `get_install_prompt({ language: "fr" })`, and `get_install_prompt({ language: "en" })`.

**Checklist:**
- [ ] All 3 tools (`search_cognidamesh_nfm`, `list_cognidamesh_nfm_skills`, `get_install_prompt`) register on both surfaces with `annotations.readOnlyHint === true`, `inputSchema.additionalProperties === false`, and defined `outputSchema`.
- [ ] `homéopathie` (FR) and `homeopathy` (EN) return the `homeopathie` sheet with `evidenceLevel: "refute-ou-risque-majeur"`; the combined filter returns the exact 15 matching sheets.
- [ ] `frénotomie` / `amber necklace` surface `perinatalite-petite-enfance`; `SAMSON` / `open-label placebo` surface `placebo-nocebo-effets-contextuels`; `biodynamie` / `Steiner-Waldorf` surface `anthroposophie`; `aurasynthèse quantique astrale` returns `count: 0`.
- [ ] `list_cognidamesh_nfm_skills` returns 3 skills, 3 categories, and 4 evidence levels; `get_install_prompt` returns non-empty FR and EN prompts pointing to `https://nfm.cognidamesh.org/AGENTS.md`.

---

### QA 07 (`07-content-authoring-and-guardrails`, local, 8 steps)

**Prerequisites:** `dist/` built. Never run these mutations inside the main working tree; copy the workspace to `TMP_WS` first.

1. **Create an isolated temporary copy and confirm baseline pass** (`prepare-isolated-copy`):

```bash
TMP_WS="$(mktemp -d)"
cp -r AGENTS.md LICENSE LICENSE-CONTENT NOTICE build.mjs CONTENT-SCHEMA.md package.json package-lock.json README.md .gitignore Makefile .github src scripts skills content dist qa "${TMP_WS}/"
[ -d recipes ] && cp -r recipes "${TMP_WS}/" || true
mkdir -p "${TMP_WS}/evals" && cp -r evals/datasets "${TMP_WS}/evals/"
ln -s "$(pwd)/node_modules" "${TMP_WS}/node_modules"
(cd "${TMP_WS}" && node scripts/check.mjs)
```

2. **Negative test 1: reject FR/EN parity break** (`reject-fr-en-parity-break`):

```bash
cp "${TMP_WS}/content/fr/fiches/homeopathie.md" "${TMP_WS}/content/fr/fiches/test-parite-orpheline.md"
(cd "${TMP_WS}" && ! node scripts/check.mjs)
rm -f "${TMP_WS}/content/fr/fiches/test-parite-orpheline.md"
```

3. **Negative test 2: reject non-canonical `evidenceLevel` (and `---js` frontmatter)** (`reject-invalid-frontmatter`):

```bash
sed -i "s/refute-ou-risque-majeur/niveau-invente/" "${TMP_WS}/content/fr/fiches/homeopathie.md"
(cd "${TMP_WS}" && ! node scripts/check.mjs)
```

4. **Negative test 3: reject broken internal link in `dist/`** (`reject-broken-internal-link`):

```bash
printf '<a href="/fr/fiches/lien-inexistant/">cassé</a>' >> "${TMP_WS}/dist/fr/a-propos/index.html"
(cd "${TMP_WS}" && ! node scripts/check.mjs)
```

5. **Negative test 4: reject forbidden pattern** (`reject-forbidden-pattern`):

```bash
BAD_TOKEN="$(node -e "process.stdout.write(Buffer.from('bXlzcHJlYWRzaG9w', 'base64').toString())")"
printf "\n%s\n" "${BAD_TOKEN}" >> "${TMP_WS}/content/fr/a-propos.md"
(cd "${TMP_WS}" && ! node scripts/check.mjs)
```

6. **Negative test 5: reject legacy ambiguous source heading or missing Tier 2 framing note, then clean up `TMP_WS`** (`reject-ambiguous-source-hierarchy`):

```bash
sed -i "s/Sources et lectures complémentaires/Ressources rationnelles \\& références primaires/" "${TMP_WS}/content/fr/fiches/homeopathie.md"
(cd "${TMP_WS}" && ! node scripts/check.mjs)
rm -rf "${TMP_WS}"
```

7. Verify that excluded CDSR identifiers and non-review dissemination material cannot be introduced into sheets or skills.
8. Run `npm run qa -- 07` for the isolated negative checks. The [editorial registers](editorial/README.md) help detect changes to clinical outcomes, denominators, symptom severity in translation, DOI pairings and correction notices.

**Checklist:**
- [ ] Baseline `node scripts/check.mjs` inside `${TMP_WS}` exits `0`.
- [ ] Orphan FR file fails with `FR/EN file parity mismatch`.
- [ ] Invalid `evidenceLevel` fails with `Non-canonical evidenceLevel` (and automated step 3 also verifies `---js` frontmatter rejection).
- [ ] Broken internal link fails with `Broken internal link`.
- [ ] Injected token fails with `Forbidden pattern`, and `${TMP_WS}` is removed leaving the main repository clean.
- [ ] Legacy inverted references heading or removed Tier 2 framing note fails with `Ambiguous legacy source wording` or `Tier 2 epistemic framing note`.

---

### QA 08 (`08-post-deploy-live-smoke`, live, 4 steps)

**Prerequisites:** Outbound HTTPS access to `https://nfm.cognidamesh.org`.

1. **Check HTTPS/TLS headers and absence of `Set-Cookie`** (`tls-and-https`):

```bash
curl -fsSI "https://nfm.cognidamesh.org/" | head -n 15
```

2. **Check HTTP `200` on 17 core FR/EN routes** (`live-key-routes`):

```bash
for p in / /fr/ /en/ /fr/fiches/ /en/fiches/ /fr/dossiers/ /en/dossiers/ /fr/dossiers/perinatalite-petite-enfance/ /en/dossiers/perinatalite-petite-enfance/ /fr/dossiers/placebo-nocebo-effets-contextuels/ /en/dossiers/placebo-nocebo-effets-contextuels/ /fr/methodologie/ /en/methodologie/ /fr/a-propos/ /en/a-propos/ /fr/confidentialite/ /en/confidentialite/; do printf "%-50s " "$p"; curl -sS -o /dev/null -w "%{http_code}\n" "https://nfm.cognidamesh.org$p"; done
```

3. **Check live AI endpoints and JSON schema** (`live-ai-endpoints`):

```bash
for p in /AGENTS.md /agents.md /llms.txt /api/catalog.json /skills/index.json /fr/fiches/homeopathie/index.md /en/dossiers/placebo-nocebo-effets-contextuels/index.md; do printf "%-55s " "$p"; curl -sS -o /dev/null -w "%{http_code}\n" "https://nfm.cognidamesh.org$p"; done
curl -fsSL "https://nfm.cognidamesh.org/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log({project:d.project, counts:d.counts, skills:d.skills?.length});'
```

4. **Compare live deployment against local release additions** (`live-next-release-parity`):

```bash
for p in /fr/llms.txt /en/llms.txt /api/catalog.fr.json /api/catalog.en.json /fr/mentions-legales/ /en/mentions-legales/ /fr/mentions-legales/index.md /en/mentions-legales/index.md /NOTICE.txt; do printf "%-32s " "$p"; curl -sS -o /dev/null -w "%{http_code}\n" "https://nfm.cognidamesh.org$p"; done
```

**Checklist:**
- [ ] `https://nfm.cognidamesh.org/` returns HTTP/2 `200`, `strict-transport-security`, and no `Set-Cookie`.
- [ ] All 17 core FR/EN HTML routes return HTTP `200`.
- [ ] `/AGENTS.md`, `/agents.md`, `/llms.txt`, `/api/catalog.json`, `/skills/index.json`, and sample `index.md` routes return HTTP `200`; `catalog.json` reports `project="Cognidamesh-NFM"`, `fiches >= 26`, `dossiers >= 2`, `skills >= 3`.
- [ ] Before pushing local commits, parity gaps appear as warnings in non-strict mode; after deployment (or with `--strict` / `STRICT=1`), `/fr/llms.txt`, `/en/llms.txt`, `/api/catalog.fr.json`, `/api/catalog.en.json`, `schemaVersion`, `installPrompts`, and `sha256` digests match with 0 warnings.

---

## Reports, Exit Codes & CI Integration

Running `npm run test:qa` writes `qa/results/latest.json` and `qa/results/latest.md`. Single-scenario runs only write files when `--out <path>` is passed. Whenever `$GITHUB_STEP_SUMMARY` is set, `scripts/run-qa.mjs` appends the Markdown report directly to the GitHub Actions job summary.

Exit code `0` means all executed scenarios passed; exit code `1` means at least one step failed or threw an error.

In GitHub Actions:
- `.github/workflows/ci.yml` (`Local QA Suite (01..07)`) runs `npm run test:qa` and uploads `qa-report` for 14 days.
- `.github/workflows/pages.yml` runs `npm run test:qa` before deploying and then runs scenario `08-post-deploy-live-smoke --strict` in `Verify Live Deployment` (uploading `pages-verify-live-report`).
- `.github/workflows/live-monitor.yml` runs scenario `08-post-deploy-live-smoke` weekly and on manual dispatch (uploading `live-monitor-report` for 30 days).

## Adding a New QA Scenario

1. Create `qa/NN-short-slug.mjs` exporting `default` with `{ id, number, title, scope, objective, prerequisites, defaultBaseUrl, steps }`.
2. Give every step in `steps` both `manual` (`description`, `commands(baseUrl)`, optional `urls(baseUrl)`, `expected`) and `async run(ctx)` in the same object.
3. Run `npm run check` and `npm run test:qa` to validate JS syntax, public hygiene, and execution.
