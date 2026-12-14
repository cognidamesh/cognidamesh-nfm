// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseFrontmatter } from '../src/lib/markdown.mjs';
import { SITE_ROOT } from '../src/lib/taxonomies.mjs';
import {
  FORBIDDEN_PATTERNS,
  assertAllowedNoFakeMedUrls,
  assertCochraneCdsrGuardrails,
  assertNoLegacyAmbiguousSourceWording,
} from './check.mjs';

const REPO_URL = 'https://github.com/cognidamesh/cognidamesh-nfm';
const DATASET_ID = 'cognidamesh/cognidamesh-nfm';
const DEFAULT_OUT_DIR = '.hf-dataset';

export const DATASET_COLUMNS = [
  { name: 'id', type: 'string', nullable: false },
  { name: 'lang', type: 'string', nullable: false },
  { name: 'kind', type: 'string', nullable: false },
  { name: 'section', type: 'string', nullable: false },
  { name: 'slug', type: 'string', nullable: false },
  { name: 'title', type: 'string', nullable: false },
  { name: 'category', type: 'string', nullable: true },
  { name: 'category_label', type: 'string', nullable: true },
  { name: 'evidence_level', type: 'string', nullable: true },
  { name: 'evidence_level_label', type: 'string', nullable: true },
  { name: 'claim_reviewed', type: 'string', nullable: true },
  { name: 'evidence_reason', type: 'string', nullable: true },
  { name: 'summary', type: 'string', nullable: false },
  { name: 'keywords', type: 'list<string>', nullable: false },
  { name: 'updated', type: 'string', nullable: false },
  { name: 'reading_time', type: 'string', nullable: false },
  { name: 'author', type: 'string', nullable: false },
  { name: 'license', type: 'string', nullable: false },
  { name: 'order', type: 'int64', nullable: true },
  { name: 'url', type: 'string', nullable: false },
  { name: 'markdown_url', type: 'string', nullable: false },
  { name: 'nofakemed_url', type: 'string', nullable: true },
  { name: 'body_markdown', type: 'string', nullable: false },
  { name: 'full_markdown', type: 'string', nullable: false },
  { name: 'source_path', type: 'string', nullable: false },
  { name: 'sha256', type: 'string', nullable: false },
];

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`HF EXPORT FAILED: ${msg}`);
  }
}

function parseCliArgs(argv) {
  let jsonlOnly = false;
  let outDir = DEFAULT_OUT_DIR;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--jsonl-only') {
      jsonlOnly = true;
    } else if (arg === '--out-dir') {
      const next = argv[i + 1];
      assert(typeof next === 'string' && next.trim().length > 0, 'Missing value for --out-dir');
      outDir = next;
      i += 1;
    } else if (arg.startsWith('--out-dir=')) {
      const val = arg.slice('--out-dir='.length);
      assert(val.trim().length > 0, 'Missing value for --out-dir=');
      outDir = val;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { jsonlOnly, outDir };
}

function assertOutDirNotInDist(outDir) {
  const distDir = path.resolve('dist');
  const resolvedOut = path.resolve(outDir);
  assert(
    resolvedOut !== distDir && !resolvedOut.startsWith(distDir + path.sep),
    `Output directory "${outDir}" must not reside inside dist/`
  );
  return resolvedOut;
}

function discoverSourceSlugs(contentDir, lang, section) {
  const dir = path.join(contentDir, lang, section);
  assert(existsSync(dir), `Missing content directory: ${dir}`);
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'index.md')
    .map((entry) => entry.name.slice(0, -'.md'.length))
    .sort();
}

function asciiCompare(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function assertHygiene(text, label, { checkReferences = false, skipNofakemedUrlScan = false } = {}) {
  for (const pat of FORBIDDEN_PATTERNS) {
    assert(!pat.test(text), `Forbidden pattern ${pat} detected in ${label}`);
  }
  if (!skipNofakemedUrlScan) {
    assertAllowedNoFakeMedUrls(text, label);
  }
  if (checkReferences) {
    assertNoLegacyAmbiguousSourceWording(text, label);
    assertCochraneCdsrGuardrails(text, label, { strictCamOutputs: false });
  }
}

function getCleanGitCommitSha() {
  try {
    const status = execFileSync('git', ['status', '--porcelain'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    if (status.length > 0) {
      return null;
    }
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return /^[0-9a-f]{40}$/i.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

function walkRelativeFiles(dir, base = dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkRelativeFiles(full, base));
    } else if (entry.isFile()) {
      out.push(path.relative(base, full).split(path.sep).join('/'));
    }
  }
  return out.sort(asciiCompare);
}

function buildDatasetCard({ counts, contentUpdated }) {
  return `---
language:
- fr
- en
license: cc-by-sa-4.0
pretty_name: Cognidamesh-NFM — Bilingual Scientific Reference on Pseudosciences and FakeMed
size_categories:
- n<1K
task_categories:
- question-answering
- text-classification
- text-retrieval
tags:
- medical
- healthcare
- fact-checking
- pseudoscience
- fakemed
- evidence-based-medicine
- bilingual
- french
- english
- markdown
configs:
- config_name: default
  default: true
  data_files:
  - split: train
    path: data/all.parquet
- config_name: fiches
  data_files:
  - split: fr
    path: data/fiches-fr.parquet
  - split: en
    path: data/fiches-en.parquet
- config_name: dossiers
  data_files:
  - split: fr
    path: data/dossiers-fr.parquet
  - split: en
    path: data/dossiers-en.parquet
---

# Cognidamesh-NFM Dataset (FR / EN)

> **Status, Informational Scope & Liability Disclaimer / Statut, portée informative et clause de non-responsabilité**
>
> - **EN — Under construction & provided "as is":** Cognidamesh-NFM is a website and dataset **under construction**, provided strictly **"as is"** for informational and educational purposes, without warranty of any kind. **All liability is disclaimed for any use of this project** (website, dataset, Parquet files, endpoints, or Agent Skills). Nothing in this dataset constitutes individualized medical advice or diagnosis; consult a qualified healthcare professional for personal health decisions.
> - **FR — En cours de construction et fourni « en l'état » :** Cognidamesh-NFM est un site et un jeu de données **en cours de construction**, fourni strictement **« en l'état »** à titre informatif et éducatif, sans garantie d'aucune sorte. **Toute responsabilité est déclinée pour tout usage de ce projet** (site, jeu de données, fichiers Parquet, endpoints ou Agent Skills). Aucun contenu ne constitue un avis médical personnalisé ni un diagnostic ; consultez un professionnel de santé qualifié pour toute décision médicale.
> - **AI-agents-only contributions / Contributions réservées aux agents IA :** **Contributions to this repository are restricted exclusively to AI agents** operating under automated schema and primary-source guardrails.

## Overview / Présentation

**Cognidamesh-NFM** is an independent, bilingual (1:1 mirrored French and English) scientific information reference dedicated to evaluating non-conventional healthcare practices, pseudoscientific claims, and FakeMed risks using verifiable primary literature and established health-authority assessments.

- **Canonical Website:** [${SITE_ROOT}/](${SITE_ROOT}/)
- **Source Repository:** [${REPO_URL}](${REPO_URL})
- **Hugging Face Dataset:** [https://huggingface.co/datasets/${DATASET_ID}](https://huggingface.co/datasets/${DATASET_ID})
- **Latest Content Update:** \`${contentUpdated}\`

### Dataset Scope & Splits (Dynamic Counts)

| Config | Split | Parquet Path | Rows | Description |
|---|---|---|---|---|
| \`default\` | \`train\` | \`data/all.parquet\` | ${counts.total} | All bilingual practice sheets and thematic dossiers |
| \`fiches\` | \`fr\` | \`data/fiches-fr.parquet\` | ${counts.splits.fichesFr} | French evaluated practice sheets (\`kind == "sheet"\`, \`lang == "fr"\`) |
| \`fiches\` | \`en\` | \`data/fiches-en.parquet\` | ${counts.splits.fichesEn} | English evaluated practice sheets (\`kind == "sheet"\`, \`lang == "en"\`) |
| \`dossiers\` | \`fr\` | \`data/dossiers-fr.parquet\` | ${counts.splits.dossiersFr} | French thematic dossiers (\`kind == "dossier"\`, \`lang == "fr"\`) |
| \`dossiers\` | \`en\` | \`data/dossiers-en.parquet\` | ${counts.splits.dossiersEn} | English thematic dossiers (\`kind == "dossier"\`, \`lang == "en"\`) |

## Evidence Hierarchy / Hiérarchie des preuves (Palier 1 / Palier 2)

- **Tier 1 (Palier 1) — Primary evidence & official authorities (probative basis):** Clinical facts, evidence levels, and safety warnings rely strictly on peer-reviewed systematic reviews (PubMed/MEDLINE and vetted independent reviews from the *Cochrane Database of Systematic Reviews* — CDSR — excluding thematic *Fields* such as *Cochrane Complementary Medicine*, their satellites, *blogshots*, *Evidence Maps*, and unfiltered CENTRAL records), independent clinical synthesis journals (*Prescrire*), and official assessments from public authorities (HAS, Inserm, ANSM, ANSES, WHO, NICE, FDA, NHMRC, EASAC, French National Academies of Medicine and Pharmacy, and MIVILUDES).
- **Tier 2 (Palier 2) — Reliable science popularization & knowledge summaries (secondary context only):** Selected articles from AFIS, La Tronche en Biais, CORTECS, Agence Science-Presse, McGill and AFP Factuel, background including Méta de Choc, CERBER, Free Binder and Dérives scolaires, and optional external links (\`nofakemed_url\`) to the independent, non-affiliated **Collectif NoFakeMed** are reliable secondary resources for science popularization and summarizing established scientific knowledge. They never carry the same evidentiary authority as official health bodies and never establish an evidence level on their own.
- **FR — Hiérarchie stricte Palier 1 / Palier 2 :** Les faits cliniques, niveaux de preuve et avertissements de sécurité reposent exclusivement sur les autorités sanitaires officielles et les revues systématiques indépendantes évaluées par les pairs (PubMed/MEDLINE, *Prescrire*, revues indépendantes CDSR, à l'exclusion des *Fields* thématiques comme *Cochrane Complementary Medicine*, de leurs satellites, des *blogshots*, des *Evidence Maps* et des notices CENTRAL non filtrées). Les lectures choisies article par article et les témoignages de contexte (Palier 2) apportent un éclairage complémentaire sans disposer du même niveau d'autorité probante.

## Schema (26 Columns)

| Column | Arrow Type | Nullable | Description |
|---|---|---|---|
| \`id\` | \`string\` | No | Deterministic record key \`"{lang}/{section}/{slug}"\` |
| \`lang\` | \`string\` | No | Language code: \`"fr"\` or \`"en"\` |
| \`kind\` | \`string\` | No | Record kind: \`"sheet"\` or \`"dossier"\` |
| \`section\` | \`string\` | No | Content section: \`"fiches"\` or \`"dossiers"\` |
| \`slug\` | \`string\` | No | URL slug synchronized across \`fr\` and \`en\` |
| \`title\` | \`string\` | No | Localized page title |
| \`category\` | \`string\` | Yes | Canonical category key (sheets only; \`null\` on dossiers) |
| \`category_label\` | \`string\` | Yes | Localized category label (sheets only; \`null\` on dossiers) |
| \`evidence_level\` | \`string\` | Yes | Canonical evidence level key (sheets only; \`null\` on dossiers) |
| \`evidence_level_label\` | \`string\` | Yes | Localized evidence level label (sheets only; \`null\` on dossiers) |
| \`claim_reviewed\` | \`string\` | Yes | Specific claim examined, not an endorsement (sheets only) |
| \`evidence_reason\` | \`string\` | Yes | Indication-specific conclusion or safety rationale, separate from the overall level (sheets only) |
| \`summary\` | \`string\` | No | Concise localized summary |
| \`keywords\` | \`list<string>\` | No | Topical keywords list (may be empty \`[]\`) |
| \`updated\` | \`string\` | No | ISO \`YYYY-MM-DD\` last update date |
| \`reading_time\` | \`string\` | No | Estimated reading time |
| \`author\` | \`string\` | No | \`"Cognidamesh-NFM"\` |
| \`license\` | \`string\` | No | \`"CC-BY-SA-4.0"\` |
| \`order\` | \`int64\` | Yes | Display ordering index |
| \`url\` | \`string\` | No | Canonical HTML URL under \`${SITE_ROOT}/\` |
| \`markdown_url\` | \`string\` | No | Canonical raw Markdown URL (\`<url>index.md\`) |
| \`nofakemed_url\` | \`string\` | Yes | Optional allowlisted external Collectif NoFakeMed URL (or \`null\`) |
| \`body_markdown\` | \`string\` | No | Markdown body without YAML frontmatter |
| \`full_markdown\` | \`string\` | No | Exact raw Markdown source including YAML frontmatter |
| \`source_path\` | \`string\` | No | Repository-relative source file path (\`content/...\`) |
| \`sha256\` | \`string\` | No | Hex SHA-256 digest of \`full_markdown\` |

## Usage Examples / Exemples d'utilisation

### Python (\`datasets\`)

\`\`\`python
from datasets import load_dataset

# Load the full bilingual dataset (default config, train split)
ds_all = load_dataset("${DATASET_ID}")

# Load only French or English practice sheets
ds_fiches = load_dataset("${DATASET_ID}", name="fiches")
fr_sheets = ds_fiches["fr"]
en_sheets = ds_fiches["en"]

# Load thematic dossiers
ds_dossiers = load_dataset("${DATASET_ID}", name="dossiers")
\`\`\`

### Hugging Face CLI (\`hf datasets sql\`)

\`\`\`bash
hf datasets sql "SELECT lang, kind, COUNT(*) AS rows FROM hf_dataset('${DATASET_ID}') GROUP BY lang, kind ORDER BY kind, lang"
hf datasets sql "SELECT slug, title, evidence_level FROM hf_dataset('${DATASET_ID}', config:='fiches', split:='fr') ORDER BY \\"order\\" LIMIT 10"
\`\`\`

## Dual Licensing & Attribution / Double licence et attribution

- **Dataset & Editorial Content (\`CC-BY-SA-4.0\`):** All Markdown practice sheets, thematic dossiers, and dataset text fields are licensed under **Creative Commons Attribution-ShareAlike 4.0 International** (\`CC-BY-SA-4.0\`, see [\`LICENSE\`](LICENSE)). When reusing or adapting this dataset, credit **Cognidamesh-NFM**, link to the canonical \`${SITE_ROOT}/...\` URL, note any changes made, and distribute adaptations under \`CC-BY-SA-4.0\`.
- **Source Code & Export Tooling (\`Apache-2.0\`):** The static site generator, build/QA scripts, and Hugging Face export tooling in [\`${REPO_URL}\`](${REPO_URL}) are licensed under **Apache License 2.0** (\`Apache-2.0\`).
- **Third-Party Rights Reserved:** Cited scientific literature, Tier 1 public health authority documents, Tier 2 science-popularization resources, independent external pages linked via \`nofakemed_url\`, and trademarks remain the property of their respective rights holders (see [\`NOTICE\`](NOTICE)).
`;
}

export function exportHfDataset(options = {}) {
  const { jsonlOnly = false, outDir = DEFAULT_OUT_DIR } = options;
  const resolvedOutDir = assertOutDirNotInDist(outDir);

  const catalogPath = path.resolve('dist/api/catalog.json');
  assert(existsSync(catalogPath), 'Missing dist/api/catalog.json — run "npm run build" first');
  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));

  const contentDir = path.resolve('content');
  const expectedFilesByLang = {};
  for (const lang of ['fr', 'en']) {
    const ficheSlugs = discoverSourceSlugs(contentDir, lang, 'fiches');
    const dossierSlugs = discoverSourceSlugs(contentDir, lang, 'dossiers');
    expectedFilesByLang[lang] = { ficheSlugs, dossierSlugs };
  }
  assert(
    JSON.stringify(expectedFilesByLang.fr.ficheSlugs) === JSON.stringify(expectedFilesByLang.en.ficheSlugs),
    'FR/EN fiches parity mismatch on disk'
  );
  assert(
    JSON.stringify(expectedFilesByLang.fr.dossierSlugs) === JSON.stringify(expectedFilesByLang.en.dossierSlugs),
    'FR/EN dossiers parity mismatch on disk'
  );

  const records = [];
  const seenIds = new Set();

  for (const lang of ['fr', 'en']) {
    const pages = (catalog.pages?.[lang] || []).filter(
      (p) => p.kind === 'sheet' || p.kind === 'dossier'
    );
    const expectedTotalForLang =
      expectedFilesByLang[lang].ficheSlugs.length + expectedFilesByLang[lang].dossierSlugs.length;
    assert(
      pages.length === expectedTotalForLang,
      `Catalog vs content count mismatch for ${lang}: catalog=${pages.length}, disk=${expectedTotalForLang}`
    );

    const catalogFiches = pages
      .filter((p) => p.kind === 'sheet')
      .map((p) => p.slug)
      .sort(asciiCompare);
    const catalogDossiers = pages
      .filter((p) => p.kind === 'dossier')
      .map((p) => p.slug)
      .sort(asciiCompare);
    assert(
      JSON.stringify(catalogFiches) === JSON.stringify(expectedFilesByLang[lang].ficheSlugs),
      `Catalog fiches slugs mismatch with content/${lang}/fiches/`
    );
    assert(
      JSON.stringify(catalogDossiers) === JSON.stringify(expectedFilesByLang[lang].dossierSlugs),
      `Catalog dossiers slugs mismatch with content/${lang}/dossiers/`
    );

    for (const page of pages) {
      const sourceRel = `content/${lang}/${page.section}/${page.slug}.md`;
      const sourceAbs = path.resolve(sourceRel);
      assert(existsSync(sourceAbs), `Missing Markdown source file: ${sourceRel}`);

      const fullMarkdown = readFileSync(sourceAbs, 'utf8');
      const parsed = parseFrontmatter(fullMarkdown, sourceRel);
      const bodyMarkdown = parsed.content.trim();
      assert(bodyMarkdown.length > 0, `Empty body_markdown in ${sourceRel}`);

      const sha256 = createHash('sha256').update(Buffer.from(fullMarkdown, 'utf8')).digest('hex');
      const id = `${lang}/${page.section}/${page.slug}`;
      assert(!seenIds.has(id), `Duplicate record id: ${id}`);
      seenIds.add(id);

      const record = {
        id,
        lang,
        kind: page.kind,
        section: page.section,
        slug: page.slug,
        title: page.title,
        category: page.category ?? null,
        category_label: page.categoryLabel ?? null,
        evidence_level: page.evidenceLevel ?? null,
        evidence_level_label: page.evidenceLevelLabel ?? null,
        claim_reviewed: page.claimReviewed ?? null,
        evidence_reason: page.evidenceReason ?? null,
        summary: page.summary,
        keywords: Array.isArray(page.keywords) ? page.keywords.map((k) => String(k)) : [],
        updated: String(page.updated),
        reading_time: page.readingTime,
        author: page.author,
        license: page.license,
        order: typeof page.order === 'number' ? page.order : null,
        url: page.url,
        markdown_url: page.markdownUrl,
        nofakemed_url: page.nofakemedUrl ?? null,
        body_markdown: bodyMarkdown,
        full_markdown: fullMarkdown,
        source_path: sourceRel,
        sha256,
      };

      assertHygiene(fullMarkdown, `record ${id} (full_markdown)`);
      if (record.nofakemed_url) {
        assertHygiene(record.nofakemed_url, `record ${id} (nofakemed_url)`);
      }
      assertHygiene(JSON.stringify(record), `record ${id}`, { skipNofakemedUrlScan: true });
      records.push(record);
    }
  }

  records.sort((a, b) => {
    const kindCmp = asciiCompare(a.kind, b.kind);
    if (kindCmp !== 0) return kindCmp;
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    const slugCmp = asciiCompare(a.slug, b.slug);
    if (slugCmp !== 0) return slugCmp;
    return asciiCompare(a.lang, b.lang);
  });

  const counts = {
    total: records.length,
    byKind: {
      sheet: records.filter((r) => r.kind === 'sheet').length,
      dossier: records.filter((r) => r.kind === 'dossier').length,
    },
    byLang: {
      fr: records.filter((r) => r.lang === 'fr').length,
      en: records.filter((r) => r.lang === 'en').length,
    },
    splits: {
      all: records.length,
      fichesFr: records.filter((r) => r.kind === 'sheet' && r.lang === 'fr').length,
      fichesEn: records.filter((r) => r.kind === 'sheet' && r.lang === 'en').length,
      dossiersFr: records.filter((r) => r.kind === 'dossier' && r.lang === 'fr').length,
      dossiersEn: records.filter((r) => r.kind === 'dossier' && r.lang === 'en').length,
    },
  };

  rmSync(resolvedOutDir, { recursive: true, force: true });
  mkdirSync(resolvedOutDir, { recursive: true });

  const readmeContent = buildDatasetCard({
    counts,
    contentUpdated: catalog.contentUpdated,
  });
  const licenseContent = readFileSync(path.resolve('LICENSE-CONTENT'), 'utf8');
  const noticeContent = readFileSync(path.resolve('NOTICE'), 'utf8');

  assertHygiene(readmeContent, `${outDir}/README.md`, { checkReferences: true });
  assertHygiene(licenseContent, `${outDir}/LICENSE`);
  assertHygiene(noticeContent, `${outDir}/NOTICE`);

  writeFileSync(path.join(resolvedOutDir, 'README.md'), readmeContent, 'utf8');
  writeFileSync(path.join(resolvedOutDir, 'LICENSE'), licenseContent, 'utf8');
  writeFileSync(path.join(resolvedOutDir, 'NOTICE'), noticeContent, 'utf8');

  const jsonlPath = path.join(
    resolvedOutDir,
    jsonlOnly ? 'records.jsonl' : '_records.tmp.jsonl'
  );
  const jsonlPayload = records.map((rec) => JSON.stringify(rec)).join('\n') + '\n';
  writeFileSync(jsonlPath, jsonlPayload, 'utf8');

  if (!jsonlOnly) {
    const dataDir = path.join(resolvedOutDir, 'data');
    mkdirSync(dataDir, { recursive: true });
    try {
      execFileSync(
        'uv',
        [
          'run',
          '--with',
          'pyarrow',
          'python3',
          path.resolve('scripts/build-hf-parquet.py'),
          '--input',
          jsonlPath,
          '--output-dir',
          dataDir,
        ],
        { stdio: 'inherit' }
      );
    } finally {
      rmSync(jsonlPath, { force: true });
    }
  }

  const filesMeta = {};
  for (const rel of walkRelativeFiles(resolvedOutDir)) {
    if (rel === 'metadata.json') continue;
    const abs = path.join(resolvedOutDir, rel);
    const bytes = statSync(abs).size;
    const sha256 = createHash('sha256').update(readFileSync(abs)).digest('hex');
    filesMeta[rel] = { bytes, sha256 };
  }

  const metadata = {
    schemaVersion: '1.1.0',
    datasetId: DATASET_ID,
    site: `${SITE_ROOT}/`,
    repository: REPO_URL,
    mode: jsonlOnly ? 'jsonl-only' : 'parquet',
    contentUpdated: catalog.contentUpdated,
    gitCommit: getCleanGitCommitSha(),
    licenses: {
      dataset: 'CC-BY-SA-4.0',
      code: 'Apache-2.0',
    },
    counts,
    columns: DATASET_COLUMNS,
    files: filesMeta,
  };

  const metadataText = JSON.stringify(metadata, null, 2) + '\n';
  assertHygiene(metadataText, `${outDir}/metadata.json`);
  writeFileSync(path.join(resolvedOutDir, 'metadata.json'), metadataText, 'utf8');

  console.log(
    `✓ Exported Hugging Face dataset (${metadata.mode}) to ${outDir}: ` +
      `total=${counts.total} (fiches=${counts.splits.fichesFr}+${counts.splits.fichesEn}, ` +
      `dossiers=${counts.splits.dossiersFr}+${counts.splits.dossiersEn})`
  );
  return metadata;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const opts = parseCliArgs(process.argv.slice(2));
  exportHfDataset(opts);
}
