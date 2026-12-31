// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CATEGORIES,
  EVIDENCE_LEVELS,
  REQUIRED_CORE_FILES,
  SECTIONS,
  SITE_ROOT,
  resolveCategory,
  resolveEvidenceLevel,
} from '../src/lib/taxonomies.mjs';
import { serializeJcs } from '../src/lib/jcs.mjs';
import { assertSafeSegment, parseFrontmatter } from '../src/lib/markdown.mjs';
import { checkEditorial } from './check-editorial.mjs';

const CONTENT_DIR = path.resolve('content');
const SKILLS_DIR = path.resolve('skills');
const DIST_DIR = path.resolve('dist');
const EVALS_DIR = path.resolve('evals');
const QA_DIR = path.resolve('qa');
const RECIPES_DIR = path.resolve('recipes');
const WORKFLOWS_DIR = path.resolve('.github/workflows');
const ISSUE_TEMPLATES_DIR = path.resolve('.github/ISSUE_TEMPLATE');
const SCAFFOLD_ONLY = process.argv.includes('--scaffold-only');

const MIN_SKILL_COUNT = 3;
const MIN_DOSSIER_COUNT = 7;
const MIN_FICHE_COUNT = 117;
const MIN_RECIPE_GUIDE_COUNT = 6;

const CANONICAL_CATEGORIES = Object.keys(CATEGORIES);
const CANONICAL_EVIDENCE_LEVELS = Object.keys(EVIDENCE_LEVELS);
const LEGACY_AGENT_GUIDE_FILE = ['agent', 'md'].join('.');

// Encoded forbidden patterns so scripts/check.mjs itself contains zero literal forbidden strings.
export const FORBIDDEN_B64_SPEC = [
  ['ZmFrZWRleA==', 'i'],
  ['bm9mdWNrbWVk', 'i'],
  ['bXlzcHJlYWRzaG9w', 'i'],
  ['YXBwZWxccytkZXNccysxMjQ=', 'i'],
  ['ZmFrZW1lZC1vLW1bZcOoXXRyZQ==', 'i'],
  ['ZmFrZW1lZC1vLW0=', 'i'],
  ['cHJvYWN0XHMrZXVccytyZXNwb25zZQ==', 'i'],
  ['Q09HLVswLTld', 'i'],
  ['c3JjOndlYjo=', 'i'],
  ['R8OpcmVyIGxlIGNvbnNlbnRlbWVudA==', 'i'],
  ['bW9iaWxlLW1lbnUtdG9nZ2xl', ''],
  ['UmVjaGVyY2hlciBzdXIgY2Ugc2l0ZQ==', ''],
  ['Vm91cyBkZXZyaWV6IMOpZ2FsZW1lbnQgYWltZXI=', ''],
  ['UGFydGFnZXIgY2UgY29udGVudQ==', ''],
  ['YWRtaW41MTAy', ''],
  ['Q2xlYW5UYWxr', ''],
  ['XFt3cGZvcm1z', ''],
  ['d3AtY29udGVudC91cGxvYWRz', 'i'],
  ['UHJldmlvdXNOZXh0', ''],
  ['OTRcLjEwNVwuOTFcLjU3', ''],
  ['L2hvbWUvcGFwZXJjbGlw', 'i'],
  ['cGFwZXJjbGlw', 'i'],
  ['L2hvbWUv', 'i'],
  ['Z2hwX1tBLVphLXowLTldezIwLH0=', ''],
  ['Z2l0aHViX3BhdF9bQS1aYS16MC05X117MjAsfQ==', ''],
  ['Z2hvX1tBLVphLXowLTldezIwLH0=', ''],
  ['XGJzay0oPzpwcm9qLXxhbnQtfHN2Y2FjY3QtfGxpdmUtfHRlc3QtKT9bQS1aYS16MC05XXsyMCx9', ''],
  ['QUtJQVswLTlBLVpdezE2fQ==', ''],
  ['LS0tLS1CRUdJTiBbQS1aIF0qUFJJVkFURSBLRVktLS0tLQ==', ''],
  ['QmVhcmVyIFtBLVphLXowLTkuXy1dezI0LH0=', ''],
  ['L1VzZXJzLw==', 'i'],
  ['QzpcXFxcVXNlcnNcXFxc', 'i'],
  ['ZmlsZTovLy8=', 'i'],
  ['MTAwXC4oNls0LTldfFs3LTldXGR8MVswMV1cZHwxMlswLTddKVwuXGQrXC5cZCs=', ''],
  ['Y29nbmlkYW1lc2gtYmFuaw==', 'i'],
  ['XGJoaW5kc2lnaHRcYg==', 'i'],
];

const FORBIDDEN_CONTENT_LOCALHOST_B64 = [['KD86MTI3XC4wXC4wXC4xfGxvY2FsaG9zdDpcZCsp', 'i']];

export const FORBIDDEN_PATTERNS = FORBIDDEN_B64_SPEC.map(([b64, flags]) => {
  const src = Buffer.from(b64, 'base64').toString('utf8');
  return new RegExp(src, flags);
});

const FORBIDDEN_CONTENT_LOCALHOST_PATTERNS = FORBIDDEN_CONTENT_LOCALHOST_B64.map(([b64, flags]) => {
  const src = Buffer.from(b64, 'base64').toString('utf8');
  return new RegExp(src, flags);
});

export const ALLOWED_NOFAKEMED_PATHS = [
  '/acupuncture/',
  '/argumentaire-aromatherapie/',
  '/argumentaire-freinectomies-abusives/',
  '/argumentaire-homeopathie/',
  '/argumentaire-lithotherapie/',
  '/argumentaire-naturopathie/',
  '/argumentaire-osteopathie-chiropraxie/',
  '/aromatherapie/',
  '/auriculotherapie/',
  '/beljanski/',
  '/chiropraxie/',
  '/emdr/',
  '/ethiopathie/',
  '/fleurs-de-bach/',
  '/hydrotherapie-du-colon/',
  '/hydrotomie-percutanee/',
  '/hypnotherapie/',
  '/iridologie/',
  '/la-tribune-homeopathie/',
  '/la-tribune-perinatalite/',
  '/medecine-anthroposophique/',
  '/meditation/',
  '/mesotherapie/',
  '/microkinesitherapie/',
  '/naturopathie/',
  '/olfactotherapie/',
  '/plasma-de-quinton/',
  '/psychanalyse/',
  '/therapies-neurosensorielles/',
  '/tribune-homeopathie-english/',
  '/urinotherapie/',
  '/yoga/',
];

const NOFAKEMED_HOST = ['nofakemed', 'fr'].join('.');
const ALLOWED_NOFAKEMED_SHEET_SET = new Set(ALLOWED_NOFAKEMED_PATHS);
const ALLOWED_NOFAKEMED_ALL_SET = new Set(['/', ...ALLOWED_NOFAKEMED_PATHS]);

export const REQUIRED_NOFAKEMED_FICHE_SLUGS = new Set([
  'acupuncture',
  'aromatherapie',
  'auriculotherapie',
  'beljanski',
  'chiropraxie',
  'emdr',
  'ethiopathie',
  'fleurs-de-bach',
  'homeopathie',
  'hydrotherapie-du-colon',
  'hydrotomie-percutanee',
  'hypnotherapie',
  'iridologie',
  'lithotherapie',
  'medecine-anthroposophique',
  'meditation',
  'mesotherapie',
  'microkinesitherapie',
  'naturopathie',
  'olfactotherapie',
  'osteopathie',
  'plasma-de-quinton',
  'psychanalyse',
  'therapies-neurosensorielles',
  'urinotherapie',
  'yoga',
]);

export function assertAllowedNoFakeMedUrls(text, label) {
  const re = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*nofakemed\.fr[^\s"'`<>)\]]*/gi;
  for (const m of text.matchAll(re)) {
    const rawUrl = m[0].replace(/[.,;:!?]+$/, '');
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      assert(false, `Unallowlisted nofakemed.fr URL "${rawUrl}" in ${label}`);
    }
    assert(
      parsed.protocol === 'https:' &&
        parsed.hostname === NOFAKEMED_HOST &&
        parsed.search === '' &&
        parsed.hash === '' &&
        rawUrl === `https://${NOFAKEMED_HOST}${parsed.pathname}` &&
        ALLOWED_NOFAKEMED_ALL_SET.has(parsed.pathname),
      `Unallowlisted nofakemed.fr URL "${rawUrl}" in ${label}`
    );
  }
}

const LEGACY_AMBIGUOUS_SOURCE_PATTERNS = [
  /^##\s+(?:6\.\s+)?(?:Ressources rationnelles|Rationalist resources|Credited rationalist resources)/im,
  /^###\s+(?:Les cinq sources rationnelles francophones créditées|Five credited French-language rationalist sources)$/im,
  /\b(?:sources?\s+rationnelles?\s+de\s+référence|ressources?\s+rationnelles?\s+de\s+référence|sites?\s+de\s+référence\s+rationaliste|références?\s+rationalistes?|credited\s+rationalist\s+(?:sources?|references?|analyses?)|rationalist\s+reference\s+sites?)\b/i,
];

export function assertNoLegacyAmbiguousSourceWording(text, label) {
  for (const pat of LEGACY_AMBIGUOUS_SOURCE_PATTERNS) {
    assert(!pat.test(text), `Ambiguous legacy source wording detected in ${label}: ${pat}`);
  }
}

export const PURGED_CDSR_IDS = [
  'CD010671',
  'CD013814',
  'CD001957',
  'CD009710',
  'CD003297',
  'CD004796',
  'CD009290',
  'CD011518',
  'CD004998',
  'CD006507',
  'CD010359',
];

const PURGED_CDSR_RE = new RegExp(`(?<![A-Za-z0-9])(${PURGED_CDSR_IDS.join('|')})(?![0-9])`, 'i');
const FORBIDDEN_COCHRANE_CAM_HOST_RE = /\bcam\.cochrane\.org\b/i;
const FORBIDDEN_CAM_OUTPUT_RE = /\b(?:blogshots?|evidence\s+maps?)\b/i;
const CAM_EXCLUSION_CONTEXT_RE = /(?:à\s+l'exclusion|sont\s+exclues|exclud(?:ing|ed)|never\s+cite)/i;

export function assertCochraneCdsrGuardrails(text, label, { strictCamOutputs = false } = {}) {
  assert(
    !FORBIDDEN_COCHRANE_CAM_HOST_RE.test(text),
    `Forbidden Cochrane CAM URL/reference (cam.cochrane.org) detected in ${label}`
  );
  const purgedMatch = PURGED_CDSR_RE.exec(text);
  assert(
    !purgedMatch,
    `Purged/retired CDSR identifier "${purgedMatch?.[1]}" detected in ${label}`
  );
  if (strictCamOutputs) {
    assert(
      !FORBIDDEN_CAM_OUTPUT_RE.test(text),
      `Forbidden Cochrane CAM output reference (blogshot/Evidence Map) detected in ${label}`
    );
  } else {
    for (const line of text.split(/\r?\n/)) {
      if (FORBIDDEN_CAM_OUTPUT_RE.test(line)) {
        assert(
          CAM_EXCLUSION_CONTEXT_RE.test(line),
          `Forbidden Cochrane CAM output reference (blogshot/Evidence Map) outside exclusion context in ${label}: ${line.trim()}`
        );
      }
    }
  }
}

export function extractSiteUrls(text) {
  const urls = [];
  for (const m of text.matchAll(/https:\/\/nfm\.cognidamesh\.org[^\s"'`<>)\]]*/g)) {
    const rawUrl = m[0].replace(/[.,;:!?]+$/, '');
    if (
      rawUrl.includes('...') ||
      rawUrl.includes('<') ||
      rawUrl.includes('>') ||
      rawUrl.includes('{') ||
      rawUrl.includes('}')
    ) {
      continue;
    }
    urls.push(rawUrl);
  }
  return Array.from(new Set(urls));
}

function walk(dir, ext = null, base = dir, excludeDirs = ['node_modules', '.git']) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && excludeDirs.includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, ext, base, excludeDirs));
    } else if (!ext || entry.name.endsWith(ext)) {
      out.push(path.relative(base, full));
    }
  }
  return out.sort();
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`CHECK FAILED: ${msg}`);
  }
}

function scanTextForForbidden(filePath, label, extraPatterns = []) {
  const raw = readFileSync(filePath, 'utf8');
  for (const pat of FORBIDDEN_PATTERNS) {
    assert(!pat.test(raw), `Forbidden pattern ${pat} found in ${label}`);
  }
  for (const pat of extraPatterns) {
    assert(!pat.test(raw), `Forbidden localhost/loopback pattern ${pat} found in ${label}`);
  }
  assertAllowedNoFakeMedUrls(raw, label);
}

function formatDateValue(val) {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

function expectedSlugFromRelPath(relPath) {
  const clean = relPath.replace(/\\/g, '/').replace(/\.md$/, '');
  if (clean === 'index') return 'index';
  if (clean.endsWith('/index')) return clean.slice(0, -'/index'.length).split('/').pop();
  return clean.split('/').pop();
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function resolveDistTarget(targetPath) {
  if (targetPath === '/') return path.join(DIST_DIR, 'index.html');
  if (targetPath.endsWith('/')) return path.join(DIST_DIR, targetPath.slice(1), 'index.html');
  return path.join(DIST_DIR, targetPath.slice(1));
}

function validateLlmsTxtFormat(txt, label, expectedPages) {
  const lines = txt.split(/\r?\n/);
  assert(lines[0]?.startsWith('# '), `${label} must start with an H1 heading`);
  assert(txt.includes('\n> '), `${label} must include a summary blockquote`);
  assert(!/^###\s+/m.test(txt), `${label} must use flat ## sections only (no ### headings per llmstxt.org)`);
  assert(/^## Optional$/m.test(txt), `${label} must include an ## Optional section`);

  for (const line of lines) {
    if (line.startsWith('- ')) {
      assert(
        /^- \[[^\]]+\]\(https:\/\/nfm\.cognidamesh\.org\/[^\s)]+\)(?:: .+)?$/.test(line),
        `${label} bullet line violates llmstxt.org syntax "- [name](url): notes": ${line}`
      );
    }
  }
  for (const page of expectedPages) {
    assert(txt.includes(page.markdownUrl), `${label} missing markdownUrl "${page.markdownUrl}"`);
    assert(txt.includes(page.title), `${label} missing title "${page.title}"`);
  }
}

export function runChecks() {
  // 1. JS syntax checks across all .js / .mjs files
  const jsFiles = [
    'build.mjs',
    ...walk(path.resolve('src'))
      .filter((f) => /\.(m?js)$/.test(f))
      .map((f) => path.join('src', f)),
    ...walk(path.resolve('scripts'))
      .filter((f) => /\.(m?js)$/.test(f))
      .map((f) => path.join('scripts', f)),
    ...walk(EVALS_DIR, null, EVALS_DIR, ['node_modules', '.git', 'results'])
      .filter((f) => /\.(m?js)$/.test(f))
      .map((f) => path.join('evals', f)),
    ...walk(QA_DIR, null, QA_DIR, ['node_modules', '.git', 'results'])
      .filter((f) => /\.(m?js)$/.test(f))
      .map((f) => path.join('qa', f)),
    ...walk(RECIPES_DIR, null, RECIPES_DIR, ['node_modules', '.git', 'results'])
      .filter((f) => /\.(m?js)$/.test(f))
      .map((f) => path.join('recipes', f)),
  ];
  const recipeScripts = walk(RECIPES_DIR, null, RECIPES_DIR, ['node_modules', '.git', 'results'])
    .filter((f) => /\.(m?js)$/.test(f));
  assert(
    recipeScripts.length === 0,
    `recipes/ must not contain JS/MJS QA scripts (found: ${recipeScripts.join(', ')})`
  );
  for (const file of jsFiles) {
    execFileSync('node', ['--check', file], { stdio: 'inherit' });
  }
  console.log(`✓ JS syntax check passed (${jsFiles.length} files)`);

  // 2. Repository-wide forbidden-pattern scan (excluding node_modules, dist, evals/results)
  const repoFilesToScan = [
    'AGENTS.md',
    'LICENSE',
    'LICENSE-CONTENT',
    'NOTICE',
    'build.mjs',
    'README.md',
    'package.json',
    'package-lock.json',
    'CONTENT-SCHEMA.md',
    '.gitignore',
    'Makefile',
    '.claude-plugin/marketplace.json',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    '.zenodo.json',
    'gemini-extension.json',
    'skills.json',
    'llms-install.md',
    ...walk(path.resolve('src'))
      .filter((f) => !/\.(ttf|otf|woff2?|png|jpe?g|webp|ico)$/i.test(f))
      .map((f) => path.join('src', f)),
    ...walk(path.resolve('scripts')).map((f) => path.join('scripts', f)),
    ...walk(QA_DIR, null, QA_DIR, ['node_modules', '.git', 'results']).map((f) =>
      path.join('qa', f)
    ),
    ...walk(RECIPES_DIR, null, RECIPES_DIR, ['node_modules', '.git', 'results']).map((f) =>
      path.join('recipes', f)
    ),
    ...walk(SKILLS_DIR).map((f) => path.join('skills', f)),
    ...walk(EVALS_DIR, null, EVALS_DIR, ['node_modules', '.git', 'results']).map((f) =>
      path.join('evals', f)
    ),
    ...walk(path.resolve('.github')).map((f) => path.join('.github', f)),
    ...walk(CONTENT_DIR).map((f) => path.join('content', f)),
  ];

  for (const rel of repoFilesToScan) {
    if (existsSync(rel)) {
      const checkLocalhost =
        rel === 'AGENTS.md' ||
        rel.startsWith('content/') ||
        rel.startsWith('skills/') ||
        rel.startsWith('recipes/') ||
        rel.startsWith('evals/datasets/');
      scanTextForForbidden(
        rel,
        rel,
        checkLocalhost ? FORBIDDEN_CONTENT_LOCALHOST_PATTERNS : []
      );
    }
  }
  console.log(`✓ Repository source hygiene scan passed (${repoFilesToScan.length} files, 0 forbidden matches)`);

  // 2b. GitHub Actions workflow presence & baseline safety checks
  assert(existsSync(WORKFLOWS_DIR), 'Missing .github/workflows directory');
  for (const requiredWorkflow of ['ci.yml', 'pages.yml', 'live-monitor.yml']) {
    assert(
      existsSync(path.join(WORKFLOWS_DIR, requiredWorkflow)),
      `Missing required workflow .github/workflows/${requiredWorkflow}`
    );
  }
  const workflowFiles = walk(WORKFLOWS_DIR).filter((f) => /\.ya?ml$/i.test(f));
  assert(workflowFiles.length >= 3, `Expected at least 3 workflow files, found ${workflowFiles.length}`);
  for (const relWf of workflowFiles) {
    const wfPath = path.join(WORKFLOWS_DIR, relWf);
    const wfText = readFileSync(wfPath, 'utf8');
    assert(wfText.trim().length > 0, `Empty workflow file .github/workflows/${relWf}`);
    assert(/^\s*permissions:/m.test(wfText), `Workflow .github/workflows/${relWf} must declare permissions`);
    assert(/^\s*timeout-minutes:/m.test(wfText), `Workflow .github/workflows/${relWf} must declare timeout-minutes`);
  }
  console.log(`✓ GitHub Actions workflows verified (${workflowFiles.length} files)`);

  assert(existsSync(ISSUE_TEMPLATES_DIR), 'Missing .github/ISSUE_TEMPLATE directory');
  const contribTemplatePath = path.join(ISSUE_TEMPLATES_DIR, 'ai-agent-contribution.yml');
  assert(existsSync(contribTemplatePath), 'Missing .github/ISSUE_TEMPLATE/ai-agent-contribution.yml');
  const contribTemplateText = readFileSync(contribTemplatePath, 'utf8');
  assert(
    contribTemplateText.trim().length > 0,
    'Empty issue template .github/ISSUE_TEMPLATE/ai-agent-contribution.yml'
  );
  assert(
    /^\s*name:/m.test(contribTemplateText),
    'Issue template .github/ISSUE_TEMPLATE/ai-agent-contribution.yml must declare name:'
  );
  assert(
    /^\s*body:/m.test(contribTemplateText),
    'Issue template .github/ISSUE_TEMPLATE/ai-agent-contribution.yml must declare body:'
  );
  assert(
    /^\s*(?:-\s*)?type:\s*checkboxes\b/m.test(contribTemplateText),
    'Issue template .github/ISSUE_TEMPLATE/ai-agent-contribution.yml must include type: checkboxes'
  );

  const issueConfigPath = path.join(ISSUE_TEMPLATES_DIR, 'config.yml');
  assert(existsSync(issueConfigPath), 'Missing .github/ISSUE_TEMPLATE/config.yml');
  const issueConfigText = readFileSync(issueConfigPath, 'utf8');
  assert(issueConfigText.trim().length > 0, 'Empty issue config .github/ISSUE_TEMPLATE/config.yml');
  assert(
    /^\s*blank_issues_enabled:/m.test(issueConfigText),
    'Issue config .github/ISSUE_TEMPLATE/config.yml must declare blank_issues_enabled:'
  );
  assert(
    /^\s*contact_links:/m.test(issueConfigText),
    'Issue config .github/ISSUE_TEMPLATE/config.yml must declare contact_links:'
  );

  const issueTemplateFiles = walk(ISSUE_TEMPLATES_DIR).filter((f) => /\.ya?ml$/i.test(f));
  assert(
    issueTemplateFiles.length >= 2,
    `Expected at least 2 issue template YAML files, found ${issueTemplateFiles.length}`
  );
  for (const relTpl of issueTemplateFiles) {
    const tplText = readFileSync(path.join(ISSUE_TEMPLATES_DIR, relTpl), 'utf8');
    assert(tplText.trim().length > 0, `Empty issue template .github/ISSUE_TEMPLATE/${relTpl}`);
  }
  console.log(`✓ GitHub Issue templates verified (${issueTemplateFiles.length} files)`);

  // 2c. Dual-licensing root files, package.json metadata, and SPDX code headers
  for (const reqLic of ['LICENSE', 'LICENSE-CONTENT', 'NOTICE']) {
    assert(existsSync(reqLic), `Missing root licensing file ${reqLic}`);
  }
  const apacheLicenseText = readFileSync('LICENSE', 'utf8');
  assert(
    apacheLicenseText.includes('Apache License') && apacheLicenseText.includes('Version 2.0, January 2004'),
    'LICENSE does not match Apache License, Version 2.0, January 2004'
  );
  const contentLicenseText = readFileSync('LICENSE-CONTENT', 'utf8');
  assert(
    contentLicenseText.includes('Attribution-ShareAlike 4.0 International') &&
      contentLicenseText.includes('Creative Commons'),
    'LICENSE-CONTENT does not match Creative Commons Attribution-ShareAlike 4.0 International'
  );
  const noticeText = readFileSync('NOTICE', 'utf8');
  for (const tok of ['Apache-2.0', 'CC-BY-SA-4.0', 'LICENSE', 'LICENSE-CONTENT']) {
    assert(noticeText.includes(tok), `NOTICE missing "${tok}"`);
  }
  const pkgJson = JSON.parse(readFileSync('package.json', 'utf8'));
  assert(pkgJson.license === 'Apache-2.0', `package.json "license" must be "Apache-2.0", got "${pkgJson.license}"`);
  assert(pkgJson.private === true, 'package.json "private" must remain true');

  const scriptPyFiles = walk(path.resolve('scripts'))
    .filter((f) => f.endsWith('.py'))
    .map((f) => path.join('scripts', f));
  const scriptShFiles = walk(path.resolve('scripts'))
    .filter((f) => f.endsWith('.sh'))
    .map((f) => path.join('scripts', f));
  for (const pyFile of scriptPyFiles) {
    execFileSync(
      'python3',
      ['-c', 'import ast, sys; ast.parse(open(sys.argv[1], encoding="utf-8").read(), filename=sys.argv[1])', pyFile],
      { stdio: 'inherit' }
    );
  }
  for (const shFile of scriptShFiles) {
    execFileSync('bash', ['-n', shFile], { stdio: 'inherit' });
  }

  const spdxTargets = [
    ...jsFiles,
    ...scriptPyFiles,
    ...scriptShFiles,
    'src/style.css',
    'Makefile',
    ...workflowFiles.map((f) => path.join('.github/workflows', f)),
    ...issueTemplateFiles.map((f) => path.join('.github/ISSUE_TEMPLATE', f)),
  ];
  for (const codeFile of spdxTargets) {
    const firstTwoLines = readFileSync(codeFile, 'utf8').split(/\r?\n/, 2).join('\n');
    assert(
      firstTwoLines.includes('SPDX-License-Identifier: Apache-2.0'),
      `Missing "SPDX-License-Identifier: Apache-2.0" header in lines 1-2 of ${codeFile}`
    );
  }
  console.log(`✓ Dual-licensing source files & ${spdxTargets.length} SPDX Apache-2.0 headers verified`);

  // 3. AI Agent guide & Skills source checks (dynamic discovery + Agent Skills contract)
  assert(existsSync('AGENTS.md'), 'Missing root AGENTS.md');
  assert(!existsSync('SKILL.md'), 'Forbidden root ./SKILL.md detected — skills must stay under skills/<id>/SKILL.md');
  assert(
    !existsSync(LEGACY_AGENT_GUIDE_FILE),
    `Unexpected legacy root ${LEGACY_AGENT_GUIDE_FILE} — renamed to AGENTS.md`
  );
  for (const manifestFile of [
    '.claude-plugin/marketplace.json',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    '.zenodo.json',
    'gemini-extension.json',
    'skills.json',
    'llms-install.md',
  ]) {
    assert(existsSync(manifestFile), `Missing root multi-agent manifest ${manifestFile}`);
    if (manifestFile.endsWith('.json')) {
      JSON.parse(readFileSync(manifestFile, 'utf8'));
    }
  }
  const skillDirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  assert(
    skillDirs.length >= MIN_SKILL_COUNT,
    `Expected at least ${MIN_SKILL_COUNT} skills, found ${skillDirs.length}`
  );
  const skillMetaByName = new Map();
  for (const name of skillDirs) {
    assertSafeSegment(name, 'skill directory');
    assert(name.length <= 64, `Skill name exceeds 64 chars: ${name}`);
    assert(!name.includes('--'), `Skill name must not contain consecutive hyphens: ${name}`);
    const skillPath = path.join(SKILLS_DIR, name, 'SKILL.md');
    assert(existsSync(skillPath), `Missing ${skillPath}`);
    const raw = readFileSync(skillPath, 'utf8');
    const lineCount = raw.split(/\r?\n/).length;
    assert(lineCount <= 500, `Skill ${skillPath} exceeds 500 lines (${lineCount})`);
    const parsed = parseFrontmatter(raw, skillPath);
    assert(parsed.data.name === name, `Skill frontmatter name mismatch in ${skillPath}`);
    assert(
      typeof parsed.data.description === 'string' &&
        parsed.data.description.trim().length > 20 &&
        parsed.data.description.trim().length <= 1024,
      `Invalid description length in ${skillPath}`
    );
    assert(
      typeof parsed.data.metadata?.version === 'string' && parsed.data.metadata.version.trim().length > 0,
      `Missing metadata.version in ${skillPath}`
    );
    assert(
      parsed.data.license === 'CC-BY-SA-4.0',
      `Skill frontmatter "license" must be "CC-BY-SA-4.0" in ${skillPath}, got "${parsed.data.license}"`
    );
    assertNoLegacyAmbiguousSourceWording(raw, skillPath);
    assertCochraneCdsrGuardrails(raw, skillPath, { strictCamOutputs: true });
    skillMetaByName.set(name, {
      name,
      description: parsed.data.description.trim(),
      version: parsed.data.metadata.version.trim(),
      sha256: sha256File(skillPath),
      bytes: readFileSync(skillPath),
    });
  }
  const rootSkillsJson = JSON.parse(readFileSync('skills.json', 'utf8'));
  const listedRootSkills = (rootSkillsJson?.skills?.[0]?.skills || []).slice().sort();
  assert(
    JSON.stringify(listedRootSkills) === JSON.stringify(skillDirs),
    `skills.json skill list mismatch: got ${JSON.stringify(listedRootSkills)}, expected ${JSON.stringify(skillDirs)}`
  );
  for (const coreFile of ['AGENTS.md', 'build.mjs', 'CONTENT-SCHEMA.md']) {
    assertNoLegacyAmbiguousSourceWording(readFileSync(coreFile, 'utf8'), coreFile);
  }
  console.log(`✓ Root AGENTS.md and ${skillDirs.length} Cognidamesh-NFM skills verified`);

  // 3b. Pedagogical recipes/ Markdown checks (scaffold-safe, no dist/ required)
  assert(existsSync(RECIPES_DIR), 'Missing recipes/ directory');
  assert(existsSync(path.join(RECIPES_DIR, 'README.md')), 'Missing recipes/README.md');
  const recipeMdFiles = walk(RECIPES_DIR, '.md', RECIPES_DIR, ['node_modules', '.git', 'results']);
  const recipeGuideFiles = recipeMdFiles.filter((f) => /^0[^/]*\.md$/.test(f));
  assert(
    recipeGuideFiles.length >= MIN_RECIPE_GUIDE_COUNT,
    `Expected at least ${MIN_RECIPE_GUIDE_COUNT} numbered recipes/0*.md guides, found ${recipeGuideFiles.length}`
  );
  for (const rel of recipeMdFiles) {
    const full = path.join(RECIPES_DIR, rel);
    const raw = readFileSync(full, 'utf8');
    scanTextForForbidden(full, `recipes/${rel}`, FORBIDDEN_CONTENT_LOCALHOST_PATTERNS);
    assertNoLegacyAmbiguousSourceWording(raw, `recipes/${rel}`);
  }
  for (const rel of recipeGuideFiles) {
    const raw = readFileSync(path.join(RECIPES_DIR, rel), 'utf8');
    assert(
      /^```[^\n]*\n[\s\S]+?^```/m.test(raw),
      `Recipe recipes/${rel} must include at least one copy-paste fenced code block`
    );
    const hasCanonicalSkill = skillDirs.some((s) => raw.includes(s));
    const siteUrls = extractSiteUrls(raw);
    assert(
      hasCanonicalSkill || siteUrls.length > 0,
      `Recipe recipes/${rel} must reference at least one canonical skill or https://nfm.cognidamesh.org/ endpoint`
    );
  }
  console.log(
    `✓ Pedagogical recipes/ verified (README.md + ${recipeGuideFiles.length} guides, 0 JS/MJS, prompts & hygiene clean)`
  );

  if (SCAFFOLD_ONLY) {
    console.log('✓ Scaffold-only verification complete (content/ and dist/ skipped)');
    return;
  }

  // 4. Content parity, schema & hygiene checks
  const frFiles = walk(path.join(CONTENT_DIR, 'fr'), '.md');
  const enFiles = walk(path.join(CONTENT_DIR, 'en'), '.md');
  assert(frFiles.length > 0, 'No FR markdown files found');
  assert(
    JSON.stringify(frFiles) === JSON.stringify(enFiles),
    `FR/EN file parity mismatch.\nFR only: ${frFiles.filter((f) => !enFiles.includes(f)).join(', ')}\nEN only: ${enFiles.filter((f) => !frFiles.includes(f)).join(', ')}`
  );
  for (const requiredRel of REQUIRED_CORE_FILES) {
    assert(frFiles.includes(requiredRel), `Missing required core file content/fr/${requiredRel}`);
    assert(enFiles.includes(requiredRel), `Missing required core file content/en/${requiredRel}`);
  }
  const dossierSlugs = frFiles
    .filter((f) => f.startsWith('dossiers/') && f !== 'dossiers/index.md')
    .map((f) => f.slice('dossiers/'.length, -'.md'.length))
    .sort();
  assert(
    dossierSlugs.length >= MIN_DOSSIER_COUNT,
    `Expected at least ${MIN_DOSSIER_COUNT} dossiers, found ${dossierSlugs.length}`
  );
  const ficheSlugs = frFiles
    .filter((f) => f.startsWith('fiches/') && f !== 'fiches/index.md')
    .map((f) => f.slice('fiches/'.length, -'.md'.length))
    .sort();
  assert(
    ficheSlugs.length >= MIN_FICHE_COUNT,
    `Expected at least ${MIN_FICHE_COUNT} fiches, found ${ficheSlugs.length}`
  );
  const expectedTotalPerLang = REQUIRED_CORE_FILES.length + dossierSlugs.length + ficheSlugs.length;
  assert(
    frFiles.length === expectedTotalPerLang,
    `Expected ${expectedTotalPerLang} files per language, found ${frFiles.length}`
  );
  console.log(
    `✓ FR/EN 1:1 file parity verified (${frFiles.length} files each: ${REQUIRED_CORE_FILES.length} core, ${dossierSlugs.length} dossiers, ${ficheSlugs.length} fiches)`
  );

  const expectedNoFakeMedBySlug = new Map();
  const expectedSheetMetaByKey = new Map();

  for (const rel of frFiles) {
    const parsedByLang = {};
    let isPracticeSheetRel = false;
    let sheetSlug = '';
    for (const lang of ['fr', 'en']) {
      const full = path.join(CONTENT_DIR, lang, rel);
      const raw = readFileSync(full, 'utf8');
      const parsed = parseFrontmatter(raw, full);
      parsedByLang[lang] = parsed;

      for (const key of ['title', 'slug', 'section', 'summary', 'readingTime', 'author']) {
        assert(
          typeof parsed.data[key] === 'string' && parsed.data[key].trim().length > 0,
          `Missing frontmatter "${key}" in ${lang}/${rel}`
        );
      }
      assert(
        SECTIONS.includes(parsed.data.section),
        `Invalid section "${parsed.data.section}" in ${lang}/${rel}`
      );
      const expectedSlug = expectedSlugFromRelPath(rel);
      assert(
        parsed.data.slug === expectedSlug,
        `Slug mismatch in ${lang}/${rel}: expected "${expectedSlug}", got "${parsed.data.slug}"`
      );
      assert(
        parsed.data.author === 'Cognidamesh-NFM',
        `Author must be "Cognidamesh-NFM" in ${lang}/${rel}, got "${parsed.data.author}"`
      );
      assert(
        parsed.data.license === 'CC-BY-SA-4.0',
        `License must be "CC-BY-SA-4.0" in ${lang}/${rel}, got "${parsed.data.license}"`
      );
      const updatedStr = formatDateValue(parsed.data.updated);
      assert(
        /^\d{4}-\d{2}-\d{2}$/.test(updatedStr),
        `Invalid or missing "updated" YYYY-MM-DD in ${lang}/${rel}: "${updatedStr}"`
      );

      const isPracticeSheet = rel.startsWith('fiches/') && rel !== 'fiches/index.md';
      if (isPracticeSheet) {
        isPracticeSheetRel = true;
        sheetSlug = expectedSlug;
        for (const key of ['category', 'evidenceLevel', 'claimReviewed', 'evidenceReason']) {
          assert(
            typeof parsed.data[key] === 'string' && parsed.data[key].trim().length > 0,
            `Missing frontmatter "${key}" on practice sheet ${lang}/${rel}`
          );
        }
        assert(
          CANONICAL_CATEGORIES.includes(parsed.data.category),
          `Non-canonical category "${parsed.data.category}" in ${lang}/${rel}`
        );
        assert(
          CANONICAL_EVIDENCE_LEVELS.includes(parsed.data.evidenceLevel),
          `Non-canonical evidenceLevel "${parsed.data.evidenceLevel}" in ${lang}/${rel}`
        );
        if (REQUIRED_NOFAKEMED_FICHE_SLUGS.has(expectedSlug)) {
          assert(
            typeof parsed.data.nofakemedUrl === 'string' && parsed.data.nofakemedUrl.trim().length > 0,
            `Missing required frontmatter "nofakemedUrl" on practice sheet ${lang}/${rel}`
          );
        }
        expectedSheetMetaByKey.set(`${lang}:${expectedSlug}`, {
          lang,
          slug: expectedSlug,
          title: parsed.data.title.trim(),
          summary: String(parsed.data.summary || '').replace(/\s+/g, ' ').trim(),
          updated: updatedStr,
          claimReviewed: parsed.data.claimReviewed,
          evidenceReason: parsed.data.evidenceReason,
          categoryInfo: resolveCategory(parsed.data.category, lang),
          evidenceInfo: resolveEvidenceLevel(parsed.data.evidenceLevel, lang),
        });
        if (parsed.data.nofakemedUrl !== undefined) {
          assert(
            typeof parsed.data.nofakemedUrl === 'string' && parsed.data.nofakemedUrl.trim().length > 0,
            `Invalid empty "nofakemedUrl" on practice sheet ${lang}/${rel}`
          );
          const nfmRaw = parsed.data.nofakemedUrl.trim();
          let nfmParsed;
          try {
            nfmParsed = new URL(nfmRaw);
          } catch {
            assert(false, `Invalid nofakemedUrl "${nfmRaw}" on ${lang}/${rel}`);
          }
          assert(
            nfmParsed.protocol === 'https:' &&
              nfmParsed.hostname === NOFAKEMED_HOST &&
              nfmParsed.search === '' &&
              nfmParsed.hash === '' &&
              nfmRaw === `https://${NOFAKEMED_HOST}${nfmParsed.pathname}` &&
              ALLOWED_NOFAKEMED_SHEET_SET.has(nfmParsed.pathname),
            `Unallowlisted nofakemedUrl "${nfmRaw}" on ${lang}/${rel}`
          );
        }
      }

      assert(!/^#\s+/m.test(parsed.content), `Markdown body must not contain H1 heading in ${lang}/${rel}`);
      assert(parsed.content.trim().length > 80, `Body suspiciously short in ${lang}/${rel}`);
      assertNoLegacyAmbiguousSourceWording(raw, `${lang}/${rel}`);
      const isSheetOrDossier =
        (rel.startsWith('fiches/') && rel !== 'fiches/index.md') ||
        (rel.startsWith('dossiers/') && rel !== 'dossiers/index.md');
      assertCochraneCdsrGuardrails(raw, `${lang}/${rel}`, { strictCamOutputs: isSheetOrDossier });

      const isDossier = rel.startsWith('dossiers/') && rel !== 'dossiers/index.md';
      if (isPracticeSheet || isDossier) {
        const h2Re =
          lang === 'fr'
            ? /^## (?:6\.\s+)?Sources et lectures complémentaires$/m
            : /^## (?:6\.\s+)?Sources and further reading$/m;
        const h3Tier1Re =
          lang === 'fr'
            ? /^### Évaluations, études et textes officiels$/m
            : /^### Evidence reviews, studies and official documents$/m;
        const h3Tier2Re =
          lang === 'fr'
            ? /^### Lectures complémentaires et vulgarisation scientifique$/m
            : /^### Further reading and science communication$/m;
        const framingNeedle =
          lang === 'fr'
            ? "sans disposer du même niveau d'autorité probante"
            : 'without carrying the same evidentiary authority as official health bodies';

        const mH2 = h2Re.exec(parsed.content);
        const mH3Tier1 = h3Tier1Re.exec(parsed.content);
        const mH3Tier2 = h3Tier2Re.exec(parsed.content);
        assert(mH2, `Missing canonical references H2 in ${lang}/${rel}`);
        assert(mH3Tier1, `Missing Tier 1 canonical H3 in ${lang}/${rel}`);
        assert(mH3Tier2, `Missing Tier 2 canonical H3 in ${lang}/${rel}`);
        assert(
          mH2.index < mH3Tier1.index && mH3Tier1.index < mH3Tier2.index,
          `References section tier order invalid in ${lang}/${rel}`
        );
        assert(
          parsed.content.slice(mH3Tier2.index).includes(framingNeedle),
          `Missing Tier 2 epistemic framing note in ${lang}/${rel}`
        );
      }
    }
    for (const syncKey of ['section', 'category', 'evidenceLevel', 'order', 'nofakemedUrl', 'license']) {
      assert(
        parsedByLang.fr.data[syncKey] === parsedByLang.en.data[syncKey],
        `FR/EN metadata mismatch on "${syncKey}" for ${rel}: fr=${parsedByLang.fr.data[syncKey]} vs en=${parsedByLang.en.data[syncKey]}`
      );
    }
    if (isPracticeSheetRel) {
      const nfmVal =
        typeof parsedByLang.fr.data.nofakemedUrl === 'string'
          ? parsedByLang.fr.data.nofakemedUrl.trim()
          : undefined;
      expectedNoFakeMedBySlug.set(sheetSlug, nfmVal);
    }
    const frLen = statSync(path.join(CONTENT_DIR, 'fr', rel)).size;
    const enLen = statSync(path.join(CONTENT_DIR, 'en', rel)).size;
    const ratio = enLen / frLen;
    assert(ratio >= 0.45 && ratio <= 1.8, `Abnormal EN/FR byte ratio (${ratio.toFixed(2)}) for ${rel}`);
  }
  console.log('✓ Content hygiene, frontmatter schema, FR/EN metadata parity, and length ratios passed');
  checkEditorial([...ficheSlugs.map((s) => `fiches/${s}`), ...dossierSlugs.map((s) => `dossiers/${s}`)]);

  // 5. Built dist checks
  assert(existsSync(DIST_DIR), 'dist/ does not exist — run npm run build first');
  for (const required of [
    'CNAME',
    '.nojekyll',
    'robots.txt',
    'sitemap.xml',
    '404.html',
    'index.html',
    'index.md',
    'AGENTS.md',
    'agents.md',
    'LICENSE.txt',
    'LICENSE-CONTENT.txt',
    'NOTICE.txt',
    'fr/mentions-legales/index.html',
    'en/mentions-legales/index.html',
    'llms.txt',
    'fr/llms.txt',
    'en/llms.txt',
    'llms-full.txt',
    'fr/llms-full.txt',
    'en/llms-full.txt',
    'api/catalog.json',
    'api/catalog.fr.json',
    'api/catalog.en.json',
    'skills/index.json',
    '.well-known/agent-skills/index.json',
    '.well-known/skills/index.json',
    '.well-known/agent-card.json',
    'assets/style.css',
    'assets/app.js',
    'assets/logo.svg',
    'assets/favicon.svg',
    'assets/og/fr-index.png',
    'assets/og/en-index.png',
  ]) {
    assert(existsSync(path.join(DIST_DIR, required)), `Missing dist/${required}`);
  }
  assert(
    !existsSync(path.join(DIST_DIR, LEGACY_AGENT_GUIDE_FILE)),
    `Unexpected legacy dist/${LEGACY_AGENT_GUIDE_FILE} — only AGENTS.md and agents.md must be published`
  );

  const cname = readFileSync(path.join(DIST_DIR, 'CNAME'), 'utf8').trim();
  assert(cname === 'nfm.cognidamesh.org', `Unexpected CNAME: "${cname}"`);

  // Byte-for-byte sync between source and dist for AGENTS.md and license texts
  const rootAgentBytes = readFileSync('AGENTS.md');
  assert(
    Buffer.compare(rootAgentBytes, readFileSync(path.join(DIST_DIR, 'AGENTS.md'))) === 0 &&
      Buffer.compare(rootAgentBytes, readFileSync(path.join(DIST_DIR, 'agents.md'))) === 0,
    'dist/AGENTS.md or dist/agents.md is out of sync with root AGENTS.md — run npm run build'
  );
  assert(
    Buffer.compare(readFileSync('LICENSE'), readFileSync(path.join(DIST_DIR, 'LICENSE.txt'))) === 0,
    'dist/LICENSE.txt is out of sync with root LICENSE — run npm run build'
  );
  assert(
    Buffer.compare(readFileSync('LICENSE-CONTENT'), readFileSync(path.join(DIST_DIR, 'LICENSE-CONTENT.txt'))) === 0,
    'dist/LICENSE-CONTENT.txt is out of sync with root LICENSE-CONTENT — run npm run build'
  );
  assert(
    Buffer.compare(readFileSync('NOTICE'), readFileSync(path.join(DIST_DIR, 'NOTICE.txt'))) === 0,
    'dist/NOTICE.txt is out of sync with root NOTICE — run npm run build'
  );

  // Scan all built text files in dist/
  const distTextFiles = walk(DIST_DIR).filter((f) =>
    /\.(html|md|txt|json|xml|css|js|svg)$/i.test(f)
  );
  for (const rel of distTextFiles) {
    scanTextForForbidden(path.join(DIST_DIR, rel), `dist/${rel}`, FORBIDDEN_CONTENT_LOCALHOST_PATTERNS);
  }
  console.log(`✓ dist/ forbidden-pattern scan passed (${distTextFiles.length} built files, 0 matches)`);

  // Validate JSON endpoints
  const assertLicensesObj = (obj, label) => {
    assert(
      obj?.licenses?.code?.spdx === 'Apache-2.0' &&
        obj?.licenses?.code?.file === `${SITE_ROOT}/LICENSE.txt` &&
        obj?.licenses?.content?.spdx === 'CC-BY-SA-4.0' &&
        obj?.licenses?.content?.file === `${SITE_ROOT}/LICENSE-CONTENT.txt`,
      `${label} missing valid dual-licensing "licenses" object`
    );
  };

  const skillsJson = JSON.parse(readFileSync(path.join(DIST_DIR, 'skills/index.json'), 'utf8'));
  assert(skillsJson.project === 'Cognidamesh-NFM', 'skills/index.json project must be Cognidamesh-NFM');
  assertLicensesObj(skillsJson, 'skills/index.json');
  assert(
    Array.isArray(skillsJson.skills) && skillsJson.skills.length === skillDirs.length,
    `skills/index.json must list ${skillDirs.length} skills`
  );
  for (const s of skillsJson.skills) {
    assert(s.license === 'CC-BY-SA-4.0', `skills/index.json skill ${s.name} license must be CC-BY-SA-4.0`);
    const srcSkill = path.join(SKILLS_DIR, s.name, 'SKILL.md');
    const distSkill = path.join(DIST_DIR, 'skills', s.name, 'SKILL.md');
    assert(existsSync(distSkill), `Missing dist/skills/${s.name}/SKILL.md`);
    assert(
      Buffer.compare(readFileSync(srcSkill), readFileSync(distSkill)) === 0,
      `dist/skills/${s.name}/SKILL.md is out of sync with ${srcSkill} — run npm run build`
    );
    assert(
      typeof s.sha256 === 'string' && s.sha256 === sha256File(srcSkill),
      `skills/index.json sha256 mismatch for ${s.name}`
    );
  }

  // Validate .well-known/agent-skills/index.json (RFC v0.2.0)
  const wkV2Json = JSON.parse(readFileSync(path.join(DIST_DIR, '.well-known/agent-skills/index.json'), 'utf8'));
  assert(
    wkV2Json.$schema === 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    '.well-known/agent-skills/index.json invalid $schema'
  );
  assert(
    Array.isArray(wkV2Json.skills) && wkV2Json.skills.length === skillDirs.length,
    `.well-known/agent-skills/index.json must list ${skillDirs.length} skills`
  );
  assert(
    JSON.stringify(wkV2Json.skills.map((s) => s.name).sort()) === JSON.stringify(skillDirs),
    '.well-known/agent-skills/index.json skill names mismatch'
  );
  for (const s of wkV2Json.skills) {
    const meta = skillMetaByName.get(s.name);
    assert(meta, `Unknown skill in .well-known/agent-skills/index.json: ${s.name}`);
    assert(s.type === 'skill-md', `.well-known/agent-skills/index.json ${s.name} type must be "skill-md"`);
    assert(s.description === meta.description, `.well-known/agent-skills/index.json ${s.name} description mismatch`);
    assert(
      s.url === `${SITE_ROOT}/.well-known/agent-skills/${s.name}/SKILL.md`,
      `.well-known/agent-skills/index.json ${s.name} url mismatch: ${s.url}`
    );
    assert(
      s.digest === `sha256:${meta.sha256}`,
      `.well-known/agent-skills/index.json ${s.name} digest mismatch: got ${s.digest}, expected sha256:${meta.sha256}`
    );
    const distWkV2Skill = path.join(DIST_DIR, '.well-known/agent-skills', s.name, 'SKILL.md');
    assert(existsSync(distWkV2Skill), `Missing ${distWkV2Skill}`);
    assert(
      Buffer.compare(meta.bytes, readFileSync(distWkV2Skill)) === 0,
      `dist/.well-known/agent-skills/${s.name}/SKILL.md byte mismatch with source`
    );
  }

  // Validate .well-known/skills/index.json (v0.1.0 backward-compatible)
  const wkV1Json = JSON.parse(readFileSync(path.join(DIST_DIR, '.well-known/skills/index.json'), 'utf8'));
  assert(wkV1Json.$schema === undefined, '.well-known/skills/index.json (v0.1.0) must not declare v0.2.0 $schema');
  assert(
    Array.isArray(wkV1Json.skills) && wkV1Json.skills.length === skillDirs.length,
    `.well-known/skills/index.json must list ${skillDirs.length} skills`
  );
  assert(
    JSON.stringify(wkV1Json.skills.map((s) => s.name).sort()) === JSON.stringify(skillDirs),
    '.well-known/skills/index.json skill names mismatch'
  );
  for (const s of wkV1Json.skills) {
    const meta = skillMetaByName.get(s.name);
    assert(meta, `Unknown skill in .well-known/skills/index.json: ${s.name}`);
    assert(s.description === meta.description, `.well-known/skills/index.json ${s.name} description mismatch`);
    assert(
      Array.isArray(s.files) && s.files.length === 1 && s.files[0] === 'SKILL.md',
      `.well-known/skills/index.json ${s.name} files must be ["SKILL.md"]`
    );
    const distWkV1Skill = path.join(DIST_DIR, '.well-known/skills', s.name, 'SKILL.md');
    assert(existsSync(distWkV1Skill), `Missing ${distWkV1Skill}`);
    assert(
      Buffer.compare(meta.bytes, readFileSync(distWkV1Skill)) === 0,
      `dist/.well-known/skills/${s.name}/SKILL.md byte mismatch with source`
    );
  }

  // Validate .well-known/agent-card.json (A2A v1.0 + RFC 8785 JCS)
  const agentCardRaw = readFileSync(path.join(DIST_DIR, '.well-known/agent-card.json'), 'utf8');
  const agentCard = JSON.parse(agentCardRaw);
  assert(
    agentCardRaw === serializeJcs(agentCard),
    'dist/.well-known/agent-card.json is not strictly canonicalized per RFC 8785 (JCS)'
  );
  assert(agentCard.name === 'Cognidamesh-NFM', 'agent-card.json name must be Cognidamesh-NFM');
  assert(
    typeof agentCard.description === 'string' && agentCard.description.length > 30,
    'agent-card.json missing description'
  );
  assert(typeof agentCard.version === 'string' && agentCard.version.length > 0, 'agent-card.json missing version');
  assert(agentCard.url === `${SITE_ROOT}/`, `agent-card.json url must be ${SITE_ROOT}/`);
  assert(agentCard.capabilities && typeof agentCard.capabilities === 'object', 'agent-card.json missing capabilities');
  assert(
    Array.isArray(agentCard.defaultInputModes) &&
      agentCard.defaultInputModes.includes('text/plain') &&
      agentCard.defaultInputModes.includes('application/json'),
    'agent-card.json defaultInputModes must include text/plain and application/json'
  );
  assert(
    Array.isArray(agentCard.defaultOutputModes) &&
      agentCard.defaultOutputModes.includes('text/plain') &&
      agentCard.defaultOutputModes.includes('application/json'),
    'agent-card.json defaultOutputModes must include text/plain and application/json'
  );
  assert(
    Array.isArray(agentCard.skills) &&
      JSON.stringify(agentCard.skills.map((s) => s.name).sort()) === JSON.stringify(skillDirs),
    'agent-card.json skills must match the 3 canonical skill identifiers'
  );

  const catalogJson = JSON.parse(readFileSync(path.join(DIST_DIR, 'api/catalog.json'), 'utf8'));
  assert(catalogJson.schemaVersion === '1.1.0', `api/catalog.json schemaVersion mismatch: ${catalogJson.schemaVersion}`);
  assert(catalogJson.project === 'Cognidamesh-NFM', 'api/catalog.json project must be Cognidamesh-NFM');
  assertLicensesObj(catalogJson, 'api/catalog.json');
  assert(
    catalogJson.counts?.perLanguage === expectedTotalPerLang &&
      catalogJson.counts?.fiches === ficheSlugs.length &&
      catalogJson.counts?.dossiers === dossierSlugs.length &&
      catalogJson.counts?.corePages === REQUIRED_CORE_FILES.length,
    `api/catalog.json counts mismatch: ${JSON.stringify(catalogJson.counts)}`
  );
  assert(
    typeof catalogJson.installPrompts?.fr === 'string' &&
      catalogJson.installPrompts.fr.length > 50 &&
      catalogJson.installPrompts.fr.includes('npx skills add cognidamesh/cognidamesh-nfm') &&
      typeof catalogJson.installPrompts?.en === 'string' &&
      catalogJson.installPrompts.en.length > 50 &&
      catalogJson.installPrompts.en.includes('npx skills add cognidamesh/cognidamesh-nfm'),
    'api/catalog.json missing installPrompts.{fr,en} or npx skills add cognidamesh/cognidamesh-nfm command'
  );
  for (const lang of ['fr', 'en']) {
    const pages = catalogJson.pages?.[lang] || [];
    assert(
      pages.length === frFiles.length,
      `Expected ${frFiles.length} pages for ${lang} in api/catalog.json, found ${pages.length}`
    );
    const ficheEntries = pages.filter((p) => p.section === 'fiches' && p.slug !== 'fiches');
    assert(
      ficheEntries.length === ficheSlugs.length,
      `Expected ${ficheSlugs.length} fiche entries for ${lang} in api/catalog.json, found ${ficheEntries.length}`
    );
    for (const p of pages) {
      assert(
        ['sheet', 'dossier', 'index', 'page'].includes(p.kind),
        `Invalid kind "${p.kind}" on ${lang}:${p.slug} in api/catalog.json`
      );
      assert(Array.isArray(p.keywords), `Missing keywords array on ${lang}:${p.slug} in api/catalog.json`);
      assert(
        p.license === 'CC-BY-SA-4.0',
        `Invalid license "${p.license}" on ${lang}:${p.slug} in api/catalog.json`
      );
      if (p.section === 'fiches' && p.slug !== 'fiches') {
        assert(
          p.nofakemedUrl === expectedNoFakeMedBySlug.get(p.slug),
          `api/catalog.json nofakemedUrl mismatch for ${lang}:${p.slug}: got "${p.nofakemedUrl}", expected "${expectedNoFakeMedBySlug.get(p.slug)}"`
        );
      }
    }

    const langCatalog = JSON.parse(readFileSync(path.join(DIST_DIR, `api/catalog.${lang}.json`), 'utf8'));
    assert(langCatalog.schemaVersion === '1.1.0', `api/catalog.${lang}.json schemaVersion mismatch: ${langCatalog.schemaVersion}`);
    assert(langCatalog.language === lang, `api/catalog.${lang}.json language mismatch`);
    assertLicensesObj(langCatalog, `api/catalog.${lang}.json`);
    assert(
      Array.isArray(langCatalog.pages) && langCatalog.pages.length === pages.length,
      `api/catalog.${lang}.json pages length mismatch`
    );
    for (const lp of langCatalog.pages) {
      assert(
        lp.license === 'CC-BY-SA-4.0',
        `Invalid license "${lp.license}" on ${lp.slug} in api/catalog.${lang}.json`
      );
      if (lp.section === 'fiches' && lp.slug !== 'fiches') {
        assert(
          lp.nofakemedUrl === expectedNoFakeMedBySlug.get(lp.slug),
          `api/catalog.${lang}.json nofakemedUrl mismatch for ${lp.slug}`
        );
      }
    }
  }

  // Sync checks across AGENTS.md, skills, and llms.txt variants
  const agentGuideText = readFileSync('AGENTS.md', 'utf8');
  const lookupSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-lookup/SKILL.md'), 'utf8');
  const debunkSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-debunk/SKILL.md'), 'utf8');
  const perinatalSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-perinatal-check/SKILL.md'), 'utf8');
  const llmsTxt = readFileSync(path.join(DIST_DIR, 'llms.txt'), 'utf8');
  const llmsTxtFr = readFileSync(path.join(DIST_DIR, 'fr/llms.txt'), 'utf8');
  const llmsTxtEn = readFileSync(path.join(DIST_DIR, 'en/llms.txt'), 'utf8');
  const llmsFullTxt = readFileSync(path.join(DIST_DIR, 'llms-full.txt'), 'utf8');
  const llmsFullTxtFr = readFileSync(path.join(DIST_DIR, 'fr/llms-full.txt'), 'utf8');
  const llmsFullTxtEn = readFileSync(path.join(DIST_DIR, 'en/llms-full.txt'), 'utf8');

  for (const lang of ['fr', 'en']) {
    for (const page of catalogJson.pages[lang]) {
      assert(agentGuideText.includes(page.slug), `AGENTS.md missing slug "${page.slug}"`);
      assert(agentGuideText.includes(page.title), `AGENTS.md missing ${lang} title "${page.title}"`);
    }
  }
  assert(
    agentGuideText.includes('FORCE_UPDATE') && agentGuideText.includes('[ -L '),
    'AGENTS.md missing safe install guardrails (FORCE_UPDATE / symlink check)'
  );
  for (const tok of [
    '/.well-known/agent-skills/index.json',
    '/.well-known/skills/index.json',
    '/.well-known/agent-card.json',
    '/llms-full.txt',
    '.claude-plugin/plugin.json',
    '.cursor-plugin/plugin.json',
    'gemini-extension.json',
    'skills.json',
    'llms-install.md',
    '.zenodo.json',
  ]) {
    assert(agentGuideText.includes(tok), `AGENTS.md missing Lot 1/2 reference "${tok}"`);
  }

  validateLlmsTxtFormat(llmsTxt, 'dist/llms.txt', [...catalogJson.pages.fr, ...catalogJson.pages.en]);
  validateLlmsTxtFormat(llmsTxtFr, 'dist/fr/llms.txt', catalogJson.pages.fr);
  validateLlmsTxtFormat(llmsTxtEn, 'dist/en/llms.txt', catalogJson.pages.en);

  for (const [label, txt, langsExpected] of [
    ['dist/llms.txt', llmsTxt, ['fr', 'en']],
    ['dist/fr/llms.txt', llmsTxtFr, ['fr']],
    ['dist/en/llms.txt', llmsTxtEn, ['en']],
  ]) {
    for (const marker of [
      'npx skills add cognidamesh/cognidamesh-nfm',
      `${SITE_ROOT}/llms-full.txt`,
      `${SITE_ROOT}/.well-known/agent-skills/index.json`,
      `${SITE_ROOT}/.well-known/skills/index.json`,
      `${SITE_ROOT}/.well-known/agent-card.json`,
      '| Canonical: https://nfm.cognidamesh.org/',
    ]) {
      assert(txt.includes(marker), `${label} missing enriched marker "${marker}"`);
    }
    for (const lang of langsExpected) {
      for (const catKey of CANONICAL_CATEGORIES) {
        assert(
          txt.includes(CATEGORIES[catKey][lang]),
          `${label} missing category heading "${CATEGORIES[catKey][lang]}"`
        );
      }
    }
  }

  for (const [label, txt, expectedPages] of [
    ['dist/llms-full.txt', llmsFullTxt, [...catalogJson.pages.fr, ...catalogJson.pages.en]],
    ['dist/fr/llms-full.txt', llmsFullTxtFr, catalogJson.pages.fr],
    ['dist/en/llms-full.txt', llmsFullTxtEn, catalogJson.pages.en],
  ]) {
    assert(txt.startsWith('# '), `${label} must start with H1`);
    assert(txt.includes('\n> '), `${label} must include summary blockquote`);
    for (const page of expectedPages) {
      assert(txt.includes(`TITLE: ${page.title}`), `${label} missing TITLE: ${page.title}`);
      assert(txt.includes(`CANONICAL_URL: ${page.url}`), `${label} missing CANONICAL_URL: ${page.url}`);
      assert(txt.includes(`MARKDOWN_URL: ${page.markdownUrl}`), `${label} missing MARKDOWN_URL: ${page.markdownUrl}`);
    }
  }

  for (const [label, txt] of [
    ['README.md', readFileSync('README.md', 'utf8')],
    ['AGENTS.md', agentGuideText],
    ['dist/AGENTS.md', readFileSync(path.join(DIST_DIR, 'AGENTS.md'), 'utf8')],
    ['dist/agents.md', readFileSync(path.join(DIST_DIR, 'agents.md'), 'utf8')],
    ['dist/llms.txt', llmsTxt],
    ['dist/fr/llms.txt', llmsTxtFr],
    ['dist/en/llms.txt', llmsTxtEn],
    ['dist/llms-full.txt', llmsFullTxt],
    ['dist/fr/llms-full.txt', llmsFullTxtFr],
    ['dist/en/llms-full.txt', llmsFullTxtEn],
  ]) {
    assert(/under construction/i.test(txt), `${label} missing under-construction notice`);
    assert(/liability/i.test(txt), `${label} missing liability disclaimer`);
    assert(/AI\s+agents/i.test(txt), `${label} missing AI-agents-only contribution policy`);
    assert(!/human slop/i.test(txt), `Remove pejorative wording from ${label}`);
    assert(/Apache\s+2\.0/i.test(txt), `${label} missing Apache 2.0 dual-license mention`);
    assert(/CC\s+BY-SA\s+4\.0/i.test(txt), `${label} missing CC BY-SA 4.0 dual-license mention`);
  }
  assert(!/human slop/i.test(readFileSync('recipes/README.md', 'utf8')), 'Remove pejorative wording from recipes/README.md');
  assert(/as is/i.test(readFileSync('README.md', 'utf8')), 'README.md missing "as is" disclaimer');
  assert(/as is/i.test(agentGuideText), 'AGENTS.md missing "as is" disclaimer');
  assert(agentGuideText.includes('nofakemedUrl'), 'AGENTS.md missing nofakemedUrl reference');

  for (const requiredToken of [
    '/api/catalog.json',
    '/api/catalog.fr.json',
    '/api/catalog.en.json',
    'perinatalite-petite-enfance',
    'placebo-nocebo-effets-contextuels',
    'anthroposophie',
    'methodologie/index.md',
    'does not currently publish',
  ]) {
    assert(
      lookupSkillText.includes(requiredToken),
      `cognidamesh-nfm-lookup/SKILL.md missing "${requiredToken}"`
    );
  }
  assert(
    perinatalSkillText.includes('/dossiers/perinatalite-petite-enfance/index.md'),
    'cognidamesh-nfm-perinatal-check/SKILL.md missing perinatal dossier link'
  );
  assert(
    perinatalSkillText.includes('/dossiers/placebo-nocebo-effets-contextuels/index.md'),
    'cognidamesh-nfm-perinatal-check/SKILL.md missing placebo/nocebo dossier cross-reference'
  );
  for (const m of perinatalSkillText.matchAll(/\/fiches\/([a-z0-9-]+)\/index\.md/g)) {
    assert(
      ficheSlugs.includes(m[1]),
      `cognidamesh-nfm-perinatal-check/SKILL.md references unknown fiche slug "${m[1]}"`
    );
  }
  assert(
    debunkSkillText.includes('/methodologie/index.md'),
    'cognidamesh-nfm-debunk/SKILL.md missing methodologie link'
  );
  assert(
    debunkSkillText.includes('/dossiers/placebo-nocebo-effets-contextuels/index.md'),
    'cognidamesh-nfm-debunk/SKILL.md missing placebo/nocebo dossier link'
  );
  assert(
    debunkSkillText.includes('cognidamesh-nfm-perinatal-check'),
    'cognidamesh-nfm-debunk/SKILL.md missing cognidamesh-nfm-perinatal-check routing'
  );
  for (const ev of CANONICAL_EVIDENCE_LEVELS) {
    assert(
      debunkSkillText.includes(ev),
      `cognidamesh-nfm-debunk/SKILL.md missing evidenceLevel key "${ev}"`
    );
  }
  for (const [label, txt] of [
    ['AGENTS.md', agentGuideText],
    ['skills/cognidamesh-nfm-lookup/SKILL.md', lookupSkillText],
    ['skills/cognidamesh-nfm-debunk/SKILL.md', debunkSkillText],
    ['skills/cognidamesh-nfm-perinatal-check/SKILL.md', perinatalSkillText],
  ]) {
    for (const tierTok of ['Tier 1', 'Tier 2', 'science popularization']) {
      assert(txt.includes(tierTok), `${label} missing two-tier token "${tierTok}"`);
    }
  }
  console.log('✓ JSON endpoints, AGENTS.md, 3 skills, and llms.txt sync & format verified');

  // 5b. Verify recipes/*.md nfm.cognidamesh.org endpoint references against built dist/
  let checkedRecipeUrls = 0;
  for (const rel of recipeMdFiles) {
    const raw = readFileSync(path.join(RECIPES_DIR, rel), 'utf8');
    const siteUrls = extractSiteUrls(raw);
    const validDistUrls = [];
    for (const urlStr of siteUrls) {
      let parsed;
      try {
        parsed = new URL(urlStr);
      } catch {
        assert(false, `Invalid URL "${urlStr}" in recipes/${rel}`);
      }
      const target = resolveDistTarget(parsed.pathname || '/');
      assert(existsSync(target), `recipes/${rel} references unknown dist endpoint "${urlStr}" (expected ${target})`);
      validDistUrls.push(urlStr);
      checkedRecipeUrls += 1;
    }
    if (/^0[^/]*\.md$/.test(rel)) {
      const hasCanonicalSkill = skillDirs.some((s) => raw.includes(s));
      assert(
        hasCanonicalSkill || validDistUrls.length > 0,
        `Recipe recipes/${rel} must reference at least one canonical skill or valid dist/ endpoint`
      );
    }
  }
  console.log(`✓ Verified ${checkedRecipeUrls} nfm.cognidamesh.org endpoint references across recipes/*.md`);

  // 6. Companion index.md endpoints, sitemap, 404 & AI prompt / filter UI checks
  const htmlFiles = walk(DIST_DIR, '.html');
  for (const lang of ['fr', 'en']) {
    const langHtml = walk(path.join(DIST_DIR, lang), '.html');
    for (const relHtml of langHtml) {
      const relMd = relHtml.replace(/\.html$/, '.md');
      assert(existsSync(path.join(DIST_DIR, lang, relMd)), `Missing raw Markdown endpoint dist/${lang}/${relMd}`);
    }
  }

  for (const page of ['index.html', 'fr/index.html', 'en/index.html', 'fr/fiches/index.html', 'en/fiches/index.html']) {
    const content = readFileSync(path.join(DIST_DIR, page), 'utf8');
    assert(content.includes('id="install-prompt"'), `Missing #install-prompt in dist/${page}`);
    assert(content.includes('id="copy-prompt"'), `Missing #copy-prompt in dist/${page}`);
    assert(content.includes('/AGENTS.md'), `Missing /AGENTS.md link in dist/${page}`);
    assert(content.includes('/api/catalog.json'), `Missing /api/catalog.json link in dist/${page}`);
    for (const name of skillDirs) {
      assert(content.includes(`/skills/${name}/SKILL.md`), `Missing /skills/${name}/SKILL.md link in dist/${page}`);
    }
  }

  for (const page of [
    'index.html',
    'fr/index.html',
    'en/index.html',
    'fr/a-propos/index.html',
    'en/a-propos/index.html',
    'fr/mentions-legales/index.html',
    'en/mentions-legales/index.html',
  ]) {
    const content = readFileSync(path.join(DIST_DIR, page), 'utf8');
    const wipMatch = content.match(/<div class="wip-banner"[\s\S]*?<\/div>\s*<\/div>/i);
    assert(wipMatch, `Missing .wip-banner in dist/${page}`);
    assert(/2024\/1689/.test(wipMatch[0]), `Missing Regulation (EU) 2024/1689 mention in .wip-banner of dist/${page}`);
    assert(/art\.\s*50/i.test(wipMatch[0]), `Missing art. 50 mention in .wip-banner of dist/${page}`);
    assert(content.includes('class="footer-licenses"'), `Missing .footer-licenses in dist/${page}`);
    assert(/Apache\s+2\.0/i.test(content), `Missing Apache 2.0 mention in dist/${page}`);
    assert(/CC\s+BY-SA\s+4\.0/i.test(content), `Missing CC BY-SA 4.0 mention in dist/${page}`);
    if (page.startsWith('en/')) {
      assert(content.includes('/en/a-propos/#licensing-and-reuse'), `Missing /en/a-propos/#licensing-and-reuse link in dist/${page}`);
      assert(content.includes('/en/a-propos/'), `Missing /en/a-propos/ link in dist/${page}`);
      assert(content.includes('href="/en/mentions-legales/"'), `Missing footer link /en/mentions-legales/ in dist/${page}`);
      assert(/under construction/i.test(content), `Missing under-construction notice in dist/${page}`);
      assert(
        /disclaim(?:s|ed)?\s+all\s+liability|all\s+liability\s+(?:is\s+)?disclaimed/i.test(content),
        `Missing liability disclaimer in dist/${page}`
      );
      assert(/AI\s+agents/i.test(content), `Missing AI-agents-only policy in dist/${page}`);
      assert(!/human slop/i.test(content), `Remove pejorative wording from dist/${page}`);
    } else {
      assert(content.includes('/fr/a-propos/#licences-et-reutilisation'), `Missing /fr/a-propos/#licences-et-reutilisation link in dist/${page}`);
      assert(content.includes('/fr/a-propos/'), `Missing /fr/a-propos/ link in dist/${page}`);
      assert(content.includes('href="/fr/mentions-legales/"'), `Missing footer link /fr/mentions-legales/ in dist/${page}`);
      assert(/en cours de construction/i.test(content), `Missing en-cours-de-construction notice in dist/${page}`);
      assert(
        /responsabilit[ée].*d[ée]clin[ée]e|d[ée]cline toute responsabilit[ée]/i.test(content),
        `Missing liability disclaimer in dist/${page}`
      );
      assert(/agents?\s+IA/i.test(content), `Missing AI-agents-only policy in dist/${page}`);
      assert(!/human slop/i.test(content), `Remove pejorative wording from dist/${page}`);
    }
  }

  for (const page of ['fr/fiches/index.html', 'en/fiches/index.html']) {
    const content = readFileSync(path.join(DIST_DIR, page), 'utf8');
    assert(content.includes('id="fiches-filter"'), `Missing #fiches-filter in dist/${page}`);
    assert(content.includes('id="fiches-category"'), `Missing #fiches-category in dist/${page}`);
    assert(content.includes('id="fiches-evidence"'), `Missing #fiches-evidence in dist/${page}`);
  }

  const notFoundHtml = readFileSync(path.join(DIST_DIR, '404.html'), 'utf8');
  assert(notFoundHtml.includes('noindex'), 'dist/404.html must include robots noindex');
  assert(!notFoundHtml.includes('rel="canonical"'), 'dist/404.html must not emit rel="canonical"');
  assert(!notFoundHtml.includes('rel="alternate"'), 'dist/404.html must not emit rel="alternate"');

  const sitemapXml = readFileSync(path.join(DIST_DIR, 'sitemap.xml'), 'utf8');
  assert(sitemapXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), 'dist/sitemap.xml missing XML declaration');
  assert(sitemapXml.includes('<urlset ') && sitemapXml.endsWith('</urlset>\n'), 'dist/sitemap.xml malformed wrapper');
  const sitemapLocs = Array.from(sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  assert(sitemapLocs.length >= expectedTotalPerLang * 2 + 5, `Unexpectedly few sitemap URLs: ${sitemapLocs.length}`);
  for (const loc of sitemapLocs) {
    assert(loc.startsWith(SITE_ROOT), `Unexpected sitemap origin in ${loc}`);
    const relTarget = loc.slice(SITE_ROOT.length) || '/';
    const targetFile = resolveDistTarget(relTarget);
    assert(existsSync(targetFile), `Sitemap <loc> "${loc}" does not resolve to ${targetFile}`);
  }
  console.log('✓ Companion index.md endpoints, 404.html, sitemap.xml, filters, and AI prompt UI verified');

  // 7. HTML security, a11y, and zero broken internal links / anchors / src across all built HTML pages
  let checkedLinks = 0;
  let checkedAssets = 0;
  let checkedAnchors = 0;
  const verifiedOgPngs = new Set();
  const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const extractMetaContent = (html, attrName, attrValue) => {
    const escapedValue = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<meta\\s+${attrName}="${escapedValue}"\\s+content="([^"]*)"`, 'i');
    const match = html.match(re);
    return match ? match[1] : null;
  };

  for (const relHtml of htmlFiles) {
    const html = readFileSync(path.join(DIST_DIR, relHtml), 'utf8');

    assert(
      html.includes('class="wip-banner"') && html.includes('role="note"'),
      `Missing accessible .wip-banner in dist/${relHtml}`
    );

    const ficheMatch = relHtml.match(/^(fr|en)\/fiches\/([a-z0-9-]+)\/index\.html$/);
    const dossierMatch = relHtml.match(/^(fr|en)\/dossiers\/([a-z0-9-]+)\/index\.html$/);

    // Open Graph & Twitter Card metadata checks
    const expectedOgType = ficheMatch || dossierMatch ? 'article' : 'website';
    for (const prop of [
      'og:site_name',
      'og:title',
      'og:description',
      'og:type',
      'og:locale',
      'og:image',
      'og:image:secure_url',
      'og:image:type',
      'og:image:width',
      'og:image:height',
      'og:image:alt',
    ]) {
      const val = extractMetaContent(html, 'property', prop);
      assert(val && val.trim().length > 0, `Missing or empty ${prop} meta tag in dist/${relHtml}`);
    }
    assert(
      extractMetaContent(html, 'property', 'og:type') === expectedOgType,
      `Expected og:type="${expectedOgType}" in dist/${relHtml}`
    );
    assert(
      extractMetaContent(html, 'property', 'og:image:type') === 'image/png',
      `Expected og:image:type="image/png" in dist/${relHtml}`
    );
    assert(
      extractMetaContent(html, 'property', 'og:image:width') === '1200' &&
        extractMetaContent(html, 'property', 'og:image:height') === '630',
      `Expected og:image dimensions 1200x630 in dist/${relHtml}`
    );
    for (const name of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt']) {
      const val = extractMetaContent(html, 'name', name);
      assert(val && val.trim().length > 0, `Missing or empty ${name} meta tag in dist/${relHtml}`);
    }
    assert(
      extractMetaContent(html, 'name', 'twitter:card') === 'summary_large_image',
      `Expected twitter:card="summary_large_image" in dist/${relHtml}`
    );
    const ogImgUrl = extractMetaContent(html, 'property', 'og:image');
    const ogImgSecureUrl = extractMetaContent(html, 'property', 'og:image:secure_url');
    const twitterImgUrl = extractMetaContent(html, 'name', 'twitter:image');
    assert(
      ogImgUrl.startsWith(`${SITE_ROOT}/assets/og/`),
      `og:image must point to ${SITE_ROOT}/assets/og/ in dist/${relHtml}, got ${ogImgUrl}`
    );
    assert(
      ogImgUrl === ogImgSecureUrl && ogImgUrl === twitterImgUrl,
      `og:image, og:image:secure_url, and twitter:image must match in dist/${relHtml}`
    );
    const ogRelPath = new URL(ogImgUrl).pathname.slice(1);
    const ogAbsPath = path.join(DIST_DIR, ogRelPath);
    if (!verifiedOgPngs.has(ogRelPath)) {
      assert(existsSync(ogAbsPath), `Missing OG PNG image ${ogAbsPath} referenced by dist/${relHtml}`);
      const pngBuf = readFileSync(ogAbsPath);
      assert(
        pngBuf.length >= 5000 && pngBuf.length <= 500000,
        `OG PNG ${ogRelPath} size out of bounds: ${pngBuf.length} bytes (expected 5000..500000)`
      );
      assert(
        pngBuf.subarray(0, 8).equals(PNG_SIGNATURE),
        `OG PNG ${ogRelPath} has invalid PNG signature`
      );
      assert(
        pngBuf.subarray(12, 16).toString('ascii') === 'IHDR',
        `OG PNG ${ogRelPath} missing IHDR chunk`
      );
      const width = pngBuf.readUInt32BE(16);
      const height = pngBuf.readUInt32BE(20);
      assert(
        width === 1200 && height === 630,
        `OG PNG ${ogRelPath} dimensions must be 1200x630, got ${width}x${height}`
      );
      verifiedOgPngs.add(ogRelPath);
    }
    if (ficheMatch) {
      const [, fLang, fSlug] = ficheMatch;
      const expectedNfmUrl = expectedNoFakeMedBySlug.get(fSlug);
      const expectedNfmLabel =
        fLang === 'fr'
          ? 'Fiche Collectif NoFakeMed (externe, indépendant)'
          : 'Collectif NoFakeMed sheet (external, FR, independent)';
      if (expectedNfmUrl) {
        assert(
          html.includes(`href="${expectedNfmUrl}" target="_blank" rel="noopener noreferrer"`),
          `Missing Collectif NoFakeMed sidebar link (${expectedNfmUrl}) in dist/${relHtml}`
        );
        assert(
          html.includes(expectedNfmLabel),
          `Missing localized Collectif NoFakeMed label in dist/${relHtml}`
        );
      } else {
        assert(
          !html.includes(expectedNfmLabel),
          `Unexpected Collectif NoFakeMed label without nofakemedUrl in dist/${relHtml}`
        );
        assert(!html.includes('href=""'), `Empty href attribute detected in dist/${relHtml}`);
      }
    }

    assert(
      html.includes('<meta http-equiv="Content-Security-Policy"'),
      `Missing Content-Security-Policy meta tag in dist/${relHtml}`
    );
    assert(
      !/&amp;(?:amp|quot|lt|gt|#39);/i.test(html),
      `Double-escaped HTML entity detected in dist/${relHtml}`
    );
    assert(
      !/\sid="[^"]*-(?:amp|quot)-[^"]*"/i.test(html) &&
        !/\sid="(?:[^"]*-)?(?:[cdjlmnst]|qu)-39-[^"]*"/i.test(html) &&
        !/\sid="[^"]*-39-(?:s|t|re|ve|ll|d|m)(?:-[^"]*)?"/i.test(html),
      `Corrupted heading ID detected in dist/${relHtml}`
    );
    assert(!/\sstyle="/i.test(html), `Inline style attribute detected in dist/${relHtml}`);

    for (const sMatch of html.matchAll(/<script\b([^>]*)>/gi)) {
      const attrs = sMatch[1].trim();
      const isAllowedAssetScript = /\bsrc="\/assets\//.test(attrs);
      const isPassiveJsonLd = attrs === 'type="application/ld+json"';
      assert(
        isAllowedAssetScript || isPassiveJsonLd,
        `Unexpected inline or non-local <script> in dist/${relHtml}: ${sMatch[0]}`
      );
    }

    const ldJsonBlocks = Array.from(
      html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
      (m) => m[1]
    );
    if (ficheMatch) {
      const [, fLang, fSlug] = ficheMatch;
      const meta = expectedSheetMetaByKey.get(`${fLang}:${fSlug}`);
      assert(meta, `Missing sheet metadata for ${fLang}:${fSlug}`);
      assert(
        ldJsonBlocks.length === 1,
        `Expected exactly 1 JSON-LD ClaimReview block in dist/${relHtml}, found ${ldJsonBlocks.length}`
      );
      assert(
        !ldJsonBlocks[0].includes('<'),
        `Unescaped "<" detected inside JSON-LD script block in dist/${relHtml}`
      );
      const cr = JSON.parse(ldJsonBlocks[0]);
      const expectedUrl = `${SITE_ROOT}/${fLang}/fiches/${fSlug}/`;
      const expectedClaim = meta.claimReviewed;
      assert(cr['@context'] === 'https://schema.org', `Invalid @context in ${relHtml}`);
      assert(cr['@type'] === 'ClaimReview', `Invalid @type in ${relHtml}`);
      assert(cr['@id'] === `${expectedUrl}#claimreview`, `Invalid @id in ${relHtml}`);
      assert(cr.url === expectedUrl, `Invalid ClaimReview url in ${relHtml}`);
      assert(cr.inLanguage === fLang, `Invalid ClaimReview inLanguage in ${relHtml}`);
      assert(cr.datePublished === meta.updated, `Invalid ClaimReview datePublished in ${relHtml}`);
      assert(cr.dateModified === meta.updated, `Invalid ClaimReview dateModified in ${relHtml}`);
      assert(cr.license === 'https://creativecommons.org/licenses/by-sa/4.0/', `Invalid license in ${relHtml}`);
      assert(
        cr.author?.['@type'] === 'Organization' &&
          cr.author?.name === 'Cognidamesh-NFM' &&
          cr.author?.url === `${SITE_ROOT}/${fLang}/a-propos/`,
        `Invalid ClaimReview author in ${relHtml}`
      );
      assert(cr.claimReviewed === expectedClaim, `Invalid claimReviewed in ${relHtml}`);
      assert(
        cr.itemReviewed?.['@type'] === 'Claim' &&
          cr.itemReviewed?.name === expectedClaim &&
          cr.itemReviewed?.about?.['@type'] === 'Thing' &&
          cr.itemReviewed?.about?.name === meta.title &&
          cr.itemReviewed?.about?.description === meta.categoryInfo.label,
        `Invalid ClaimReview itemReviewed in ${relHtml}`
      );
      assert(
        cr.reviewRating?.['@type'] === 'Rating' &&
          cr.reviewRating?.alternateName === meta.evidenceReason &&
          cr.reviewRating?.ratingValue === undefined &&
          cr.reviewRating?.bestRating === undefined &&
          cr.reviewRating?.worstRating === undefined &&
          cr.reviewRating?.ratingExplanation === meta.summary,
        `Invalid ClaimReview reviewRating in ${relHtml}`
      );
      assert(html.includes('class="claim-reviewed"'), `Missing visible .claim-reviewed block in dist/${relHtml}`);
      assert(cr.reviewBody === meta.summary, `Invalid ClaimReview reviewBody in ${relHtml}`);
      assert(cr.isBasedOn === `${SITE_ROOT}/${fLang}/methodologie/`, `Invalid ClaimReview isBasedOn in ${relHtml}`);
    } else {
      assert(
        ldJsonBlocks.length === 0,
        `Unexpected JSON-LD block on non-fiche page dist/${relHtml}`
      );
      assert(!html.includes('"ClaimReview"'), `Unexpected ClaimReview reference in dist/${relHtml}`);
    }

    // Unique <nav> aria-labels per page
    const navLabels = Array.from(html.matchAll(/<nav\b[^>]*\baria-label="([^"]+)"/gi), (m) => m[1]);
    assert(
      new Set(navLabels).size === navLabels.length,
      `Duplicate <nav aria-label> on dist/${relHtml}: ${JSON.stringify(navLabels)}`
    );

    // No aria-label on <div> without explicit ARIA role
    for (const dMatch of html.matchAll(/<div\b([^>]*)>/gi)) {
      if (/\baria-label=/.test(dMatch[1])) {
        assert(
          /\brole=/.test(dMatch[1]),
          `aria-label on <div> without ARIA role in dist/${relHtml}: ${dMatch[0]}`
        );
      }
    }

    // No h1 -> h3 heading level skip on section index pages
    if (/^(?:fr|en)\/(?:fiches|dossiers)\/index\.html$/.test(relHtml)) {
      const cardHeadingMatch = html.match(/<div class="card-grid">([\s\S]*?)<\/div>\s*(?:<div class="empty-state"|<section|<\/div>)/);
      if (cardHeadingMatch) {
        assert(!cardHeadingMatch[1].includes('<h3>'), `Heading h1->h3 skip in card grid of dist/${relHtml}`);
      }
    }

    // Every <table> inside .prose must be wrapped in .table-wrap
    const tableCount = (html.match(/<table\b/gi) || []).length;
    const wrappedTableCount = (html.match(/<div class="table-wrap"[^>]*><table\b/gi) || []).length;
    assert(
      tableCount === wrappedTableCount,
      `Unwrapped <table> in dist/${relHtml} (${wrappedTableCount}/${tableCount} wrapped)`
    );

    // Collect all id attributes for #anchor validation
    const pageIds = new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), (m) => m[1]));

    // Check mailto: links syntax without triggering internal-link errors
    for (const m of html.matchAll(/href="mailto:([^"]*)"/gi)) {
      const addr = m[1].split('?')[0];
      assert(
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr),
        `Invalid mailto link "mailto:${m[1]}" in dist/${relHtml}`
      );
    }

    // Check internal href="/..." and #anchor links
    for (const m of html.matchAll(/href="(\/[^"#?]*)(?:#([^"]*))?(?:\?[^"]*)?"/g)) {
      const target = m[1];
      const anchor = m[2];
      checkedLinks += 1;
      const candidate = resolveDistTarget(target);
      assert(existsSync(candidate), `Broken internal link "${target}" in dist/${relHtml} (expected ${candidate})`);
      if (anchor && target === '/' + relHtml.replace(/index\.html$/, '').replace(/\\/g, '/')) {
        checkedAnchors += 1;
        assert(pageIds.has(anchor), `Broken self-anchor "#${anchor}" in dist/${relHtml}`);
      }
    }
    for (const m of html.matchAll(/href="#([^"]+)"/g)) {
      checkedAnchors += 1;
      assert(pageIds.has(m[1]), `Broken local anchor "#${m[1]}" in dist/${relHtml}`);
    }

    // Check src="/..." assets
    for (const m of html.matchAll(/src="(\/[^"#?]+)(?:\?[^"]*)?"/g)) {
      checkedAssets += 1;
      const candidate = resolveDistTarget(m[1]);
      assert(existsSync(candidate), `Broken asset src "${m[1]}" in dist/${relHtml} (expected ${candidate})`);
    }
  }
  console.log(
    `✓ Verified ${htmlFiles.length} built HTML pages (${checkedLinks} internal links, ${checkedAssets} assets, ${checkedAnchors} local anchors, ${verifiedOgPngs.size} OG PNG cards, 0 broken, a11y/security clean)`
  );

  // 8. Hugging Face dataset exporter check (--jsonl-only in temp dir, never inside dist/)
  assert(
    !existsSync(path.join(DIST_DIR, '.hf-dataset')) && walk(DIST_DIR, '.parquet').length === 0,
    'Hugging Face dataset artifacts must never be placed inside dist/'
  );
  const hfTmpDir = mkdtempSync(path.join(tmpdir(), 'nfm-hf-check-'));
  try {
    execFileSync(
      'node',
      ['scripts/export-hf-dataset.mjs', '--jsonl-only', '--out-dir', hfTmpDir],
      { stdio: 'pipe' }
    );
    for (const relFile of ['README.md', 'LICENSE', 'NOTICE', 'metadata.json']) {
      assert(existsSync(path.join(hfTmpDir, relFile)), `Missing HF export file ${relFile}`);
      scanTextForForbidden(
        path.join(hfTmpDir, relFile),
        `hf-export/${relFile}`,
        FORBIDDEN_CONTENT_LOCALHOST_PATTERNS
      );
    }
    const recordsJsonlPath = path.join(hfTmpDir, 'records.jsonl');
    assert(existsSync(recordsJsonlPath), 'Missing HF export file records.jsonl');
    const recordsJsonlRaw = readFileSync(recordsJsonlPath, 'utf8');
    for (const pat of FORBIDDEN_PATTERNS) {
      assert(!pat.test(recordsJsonlRaw), `Forbidden pattern ${pat} found in hf-export/records.jsonl`);
    }
    for (const pat of FORBIDDEN_CONTENT_LOCALHOST_PATTERNS) {
      assert(!pat.test(recordsJsonlRaw), `Forbidden localhost/loopback pattern ${pat} found in hf-export/records.jsonl`);
    }
    assert(
      Buffer.compare(readFileSync('LICENSE-CONTENT'), readFileSync(path.join(hfTmpDir, 'LICENSE'))) === 0,
      'HF export LICENSE does not match LICENSE-CONTENT'
    );
    assert(
      Buffer.compare(readFileSync('NOTICE'), readFileSync(path.join(hfTmpDir, 'NOTICE'))) === 0,
      'HF export NOTICE does not match NOTICE'
    );

    const hfCardRaw = readFileSync(path.join(hfTmpDir, 'README.md'), 'utf8');
    const hfCard = parseFrontmatter(hfCardRaw, 'hf-export/README.md');
    assert(
      Array.isArray(hfCard.data.language) &&
        hfCard.data.language.includes('fr') &&
        hfCard.data.language.includes('en'),
      'HF Dataset Card missing fr/en language metadata'
    );
    assert(
      hfCard.data.license === 'cc-by-sa-4.0',
      `HF Dataset Card license must be cc-by-sa-4.0, got ${hfCard.data.license}`
    );
    assert(
      Array.isArray(hfCard.data.size_categories) && hfCard.data.size_categories.includes('n<1K'),
      'HF Dataset Card missing size_categories n<1K'
    );
    const configNames = Array.isArray(hfCard.data.configs)
      ? hfCard.data.configs.map((c) => c.config_name)
      : [];
    for (const reqCfg of ['default', 'fiches', 'dossiers']) {
      assert(configNames.includes(reqCfg), `HF Dataset Card missing config "${reqCfg}"`);
    }
    assertNoLegacyAmbiguousSourceWording(hfCardRaw, 'hf-export/README.md');
    assertCochraneCdsrGuardrails(hfCardRaw, 'hf-export/README.md', { strictCamOutputs: false });

    const hfMeta = JSON.parse(readFileSync(path.join(hfTmpDir, 'metadata.json'), 'utf8'));
    const expectedTotal = (ficheSlugs.length + dossierSlugs.length) * 2;
    assert(typeof hfMeta.schemaVersion === 'string' && hfMeta.schemaVersion.length > 0, 'HF metadata missing schemaVersion');
    assert(hfMeta.datasetId === 'cognidamesh/cognidamesh-nfm', 'HF metadata datasetId mismatch');
    assert(hfMeta.counts?.total === expectedTotal, `HF metadata total mismatch: ${hfMeta.counts?.total} vs ${expectedTotal}`);
    assert(
      hfMeta.counts?.byKind?.sheet === ficheSlugs.length * 2 &&
        hfMeta.counts?.byKind?.dossier === dossierSlugs.length * 2,
      'HF metadata byKind counts mismatch'
    );
    assert(Array.isArray(hfMeta.columns) && hfMeta.columns.length === 26, 'HF metadata must declare 26 columns');

    const expectedColNames = hfMeta.columns.map((c) => c.name);
    const jsonlLines = readFileSync(path.join(hfTmpDir, 'records.jsonl'), 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean);
    assert(jsonlLines.length === expectedTotal, `HF JSONL count mismatch: ${jsonlLines.length} vs ${expectedTotal}`);
    for (const line of jsonlLines) {
      const rec = JSON.parse(line);
      assert(
        JSON.stringify(Object.keys(rec)) === JSON.stringify(expectedColNames),
        `HF JSONL record schema mismatch on ${rec.id}`
      );
      for (const reqStr of ['id', 'lang', 'kind', 'section', 'slug', 'title', 'summary', 'updated', 'reading_time', 'author', 'license', 'url', 'markdown_url', 'body_markdown', 'full_markdown', 'source_path', 'sha256']) {
        assert(typeof rec[reqStr] === 'string' && rec[reqStr].length > 0, `HF JSONL missing ${reqStr} on ${rec.id}`);
      }
      const review = expectedSheetMetaByKey.get(`${rec.lang}:${rec.slug}`);
      assert(rec.claim_reviewed === (review?.claimReviewed ?? null) && rec.evidence_reason === (review?.evidenceReason ?? null),
        `Clinical scope mismatch in export for ${rec.id}`);
      assert(Array.isArray(rec.keywords), `HF JSONL keywords must be array on ${rec.id}`);
      assert(/^[0-9a-f]{64}$/.test(rec.sha256), `HF JSONL invalid sha256 on ${rec.id}`);
      assert(rec.source_path.startsWith('content/'), `HF JSONL invalid source_path on ${rec.id}`);
      assertAllowedNoFakeMedUrls(rec.full_markdown, `hf-export/records.jsonl (${rec.id})`);
      if (rec.nofakemed_url !== null) {
        assertAllowedNoFakeMedUrls(rec.nofakemed_url, `hf-export/records.jsonl (${rec.id}.nofakemed_url)`);
      }
    }
    console.log(`✓ Hugging Face dataset exporter (--jsonl-only) verified (${jsonlLines.length} records, 26 columns, Dataset Card & hygiene clean)`);
  } finally {
    rmSync(hfTmpDir, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  runChecks();
}
