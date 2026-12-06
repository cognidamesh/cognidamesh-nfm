import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';

const CONTENT_DIR = path.resolve('content');
const SKILLS_DIR = path.resolve('skills');
const DIST_DIR = path.resolve('dist');
const SCAFFOLD_ONLY = process.argv.includes('--scaffold-only');

const EXPECTED_SKILLS = [
  'cognidamesh-nfm-debunk',
  'cognidamesh-nfm-lookup',
  'cognidamesh-nfm-perinatal-check',
];

const REQUIRED_CORE_FILES = [
  'index.md',
  'fiches/index.md',
  'dossiers/index.md',
  'methodologie.md',
  'a-propos.md',
  'confidentialite.md',
];

const EXPECTED_DOSSIER_SLUGS = [
  'perinatalite-petite-enfance',
  'placebo-nocebo-effets-contextuels',
];

const EXPECTED_FICHE_SLUGS = [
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
];

const CANONICAL_CATEGORIES = [
  'pratiques-manuelles-physiques',
  'remedes-dilutions-plantes',
  'approches-psychocorporelles-sensorielles',
];

const CANONICAL_EVIDENCE_LEVELS = [
  'preuves-etablies-indications-ciblees',
  'preuves-limitees-ou-contradictoires',
  'absence-de-preuve-efficacite-specifique',
  'refute-ou-risque-majeur',
];

// Encoded forbidden patterns so scripts/check.mjs itself contains zero literal forbidden strings.
const FORBIDDEN_B64_SPEC = [
  ['bm9mYWtlbWVk', 'i'],
  ['bm9ccytmYWtlbWVk', 'i'],
  ['bm8tZmFrZW1lZA==', 'i'],
  ['ZmFrZWRleA==', 'i'],
  ['Y29sbGVjdGlmbm9mYWtlbWVk', 'i'],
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
];

const FORBIDDEN_PATTERNS = FORBIDDEN_B64_SPEC.map(([b64, flags]) => {
  const src = Buffer.from(b64, 'base64').toString('utf8');
  return new RegExp(src, flags);
});

function walk(dir, ext = null, base = dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full, ext, base));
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

function scanTextForForbidden(filePath, label) {
  const raw = readFileSync(filePath, 'utf8');
  for (const pat of FORBIDDEN_PATTERNS) {
    assert(!pat.test(raw), `Forbidden pattern ${pat} found in ${label}`);
  }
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

// 1. JS syntax checks
for (const file of ['build.mjs', 'src/app.js', 'scripts/check.mjs']) {
  execFileSync('node', ['--check', file], { stdio: 'inherit' });
}
console.log('✓ JS syntax check passed');

// 2. Repository-wide forbidden-pattern scan (excluding node_modules and dist)
const repoFilesToScan = [
  'agent.md',
  'build.mjs',
  'README.md',
  'package.json',
  'package-lock.json',
  'CONTENT-SCHEMA.md',
  '.gitignore',
  ...walk(path.resolve('src')).map((f) => path.join('src', f)),
  ...walk(path.resolve('scripts')).map((f) => path.join('scripts', f)),
  ...walk(SKILLS_DIR).map((f) => path.join('skills', f)),
  ...walk(path.resolve('.github')).map((f) => path.join('.github', f)),
  ...walk(CONTENT_DIR).map((f) => path.join('content', f)),
];

for (const rel of repoFilesToScan) {
  if (existsSync(rel)) {
    scanTextForForbidden(rel, rel);
  }
}
console.log(`✓ Repository source hygiene scan passed (${repoFilesToScan.length} files, 0 forbidden matches)`);

// 3. AI Agent guide & Skills source checks
assert(existsSync('agent.md'), 'Missing root agent.md');
const skillDirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();
assert(
  JSON.stringify(skillDirs) === JSON.stringify(EXPECTED_SKILLS),
  `Expected skills ${EXPECTED_SKILLS.join(', ')}, found ${skillDirs.join(', ')}`
);
for (const name of skillDirs) {
  const skillPath = path.join(SKILLS_DIR, name, 'SKILL.md');
  assert(existsSync(skillPath), `Missing ${skillPath}`);
  const raw = readFileSync(skillPath, 'utf8');
  const parsed = matter(raw);
  assert(parsed.data.name === name, `Skill frontmatter name mismatch in ${skillPath}`);
  assert(
    typeof parsed.data.description === 'string' && parsed.data.description.trim().length > 20,
    `Missing description in ${skillPath}`
  );
}
console.log(`✓ Root agent.md and ${skillDirs.length} Cognidamesh-NFM skills verified`);

if (SCAFFOLD_ONLY) {
  console.log('✓ Scaffold-only verification complete (content/ and dist/ skipped)');
  process.exit(0);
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
  JSON.stringify(dossierSlugs) === JSON.stringify(EXPECTED_DOSSIER_SLUGS),
  `Expected dossiers ${EXPECTED_DOSSIER_SLUGS.join(', ')}, found ${dossierSlugs.join(', ')}`
);
const ficheSlugs = frFiles
  .filter((f) => f.startsWith('fiches/') && f !== 'fiches/index.md')
  .map((f) => f.slice('fiches/'.length, -'.md'.length))
  .sort();
assert(
  JSON.stringify(ficheSlugs) === JSON.stringify(EXPECTED_FICHE_SLUGS),
  `Expected ${EXPECTED_FICHE_SLUGS.length} fiches, found ${ficheSlugs.length}: missing=[${EXPECTED_FICHE_SLUGS.filter((s) => !ficheSlugs.includes(s)).join(', ')}], extra=[${ficheSlugs.filter((s) => !EXPECTED_FICHE_SLUGS.includes(s)).join(', ')}]`
);
const expectedTotalPerLang =
  REQUIRED_CORE_FILES.length + EXPECTED_DOSSIER_SLUGS.length + EXPECTED_FICHE_SLUGS.length;
assert(
  frFiles.length === expectedTotalPerLang,
  `Expected ${expectedTotalPerLang} files per language, found ${frFiles.length}`
);
console.log(`✓ FR/EN 1:1 file parity verified (${frFiles.length} files each: ${REQUIRED_CORE_FILES.length} core, ${EXPECTED_DOSSIER_SLUGS.length} dossiers, ${EXPECTED_FICHE_SLUGS.length} fiches)`);

for (const rel of frFiles) {
  const parsedByLang = {};
  for (const lang of ['fr', 'en']) {
    const full = path.join(CONTENT_DIR, lang, rel);
    const raw = readFileSync(full, 'utf8');
    const parsed = matter(raw);
    parsedByLang[lang] = parsed;

    for (const key of ['title', 'slug', 'section', 'summary', 'readingTime', 'author']) {
      assert(
        typeof parsed.data[key] === 'string' && parsed.data[key].trim().length > 0,
        `Missing frontmatter "${key}" in ${lang}/${rel}`
      );
    }
    assert(
      ['home', 'fiches', 'dossiers', 'pages'].includes(parsed.data.section),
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
    const updatedStr = formatDateValue(parsed.data.updated);
    assert(
      /^\d{4}-\d{2}-\d{2}$/.test(updatedStr),
      `Invalid or missing "updated" YYYY-MM-DD in ${lang}/${rel}: "${updatedStr}"`
    );

    const isPracticeSheet = rel.startsWith('fiches/') && rel !== 'fiches/index.md';
    if (isPracticeSheet) {
      for (const key of ['category', 'evidenceLevel']) {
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
    }

    assert(!/^#\s+/m.test(parsed.content), `Markdown body must not contain H1 heading in ${lang}/${rel}`);
    assert(parsed.content.trim().length > 80, `Body suspiciously short in ${lang}/${rel}`);
  }
  for (const syncKey of ['section', 'category', 'evidenceLevel', 'order']) {
    assert(
      parsedByLang.fr.data[syncKey] === parsedByLang.en.data[syncKey],
      `FR/EN metadata mismatch on "${syncKey}" for ${rel}: fr=${parsedByLang.fr.data[syncKey]} vs en=${parsedByLang.en.data[syncKey]}`
    );
  }
  const frLen = statSync(path.join(CONTENT_DIR, 'fr', rel)).size;
  const enLen = statSync(path.join(CONTENT_DIR, 'en', rel)).size;
  const ratio = enLen / frLen;
  assert(ratio >= 0.45 && ratio <= 1.8, `Abnormal EN/FR byte ratio (${ratio.toFixed(2)}) for ${rel}`);
}
console.log('✓ Content hygiene, frontmatter schema, FR/EN metadata parity, and length ratios passed');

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
  'agent.md',
  'agents.md',
  'llms.txt',
  'api/catalog.json',
  'skills/index.json',
  'assets/style.css',
  'assets/app.js',
  'assets/logo.svg',
  'assets/favicon.svg',
]) {
  assert(existsSync(path.join(DIST_DIR, required)), `Missing dist/${required}`);
}

const cname = readFileSync(path.join(DIST_DIR, 'CNAME'), 'utf8').trim();
assert(cname === 'nfm.cognidamesh.org', `Unexpected CNAME: "${cname}"`);

// Scan all built text files in dist/
const distTextFiles = walk(DIST_DIR).filter((f) =>
  /\.(html|md|txt|json|xml|css|js|svg)$/i.test(f)
);
for (const rel of distTextFiles) {
  scanTextForForbidden(path.join(DIST_DIR, rel), `dist/${rel}`);
}
console.log(`✓ dist/ forbidden-pattern scan passed (${distTextFiles.length} built files, 0 matches)`);

// Validate JSON endpoints
const skillsJson = JSON.parse(readFileSync(path.join(DIST_DIR, 'skills/index.json'), 'utf8'));
assert(skillsJson.project === 'Cognidamesh-NFM', 'skills/index.json project must be Cognidamesh-NFM');
assert(Array.isArray(skillsJson.skills) && skillsJson.skills.length === 3, 'skills/index.json must list 3 skills');
for (const s of skillsJson.skills) {
  assert(existsSync(path.join(DIST_DIR, 'skills', s.name, 'SKILL.md')), `Missing dist/skills/${s.name}/SKILL.md`);
}

const expectedFicheCount = frFiles.filter((f) => f.startsWith('fiches/') && f !== 'fiches/index.md').length;
const catalogJson = JSON.parse(readFileSync(path.join(DIST_DIR, 'api/catalog.json'), 'utf8'));
assert(catalogJson.project === 'Cognidamesh-NFM', 'api/catalog.json project must be Cognidamesh-NFM');
assert(
  catalogJson.counts?.perLanguage === expectedTotalPerLang &&
    catalogJson.counts?.fiches === EXPECTED_FICHE_SLUGS.length &&
    catalogJson.counts?.dossiers === EXPECTED_DOSSIER_SLUGS.length &&
    catalogJson.counts?.corePages === REQUIRED_CORE_FILES.length,
  `api/catalog.json counts mismatch: ${JSON.stringify(catalogJson.counts)}`
);
for (const lang of ['fr', 'en']) {
  const pages = catalogJson.pages?.[lang] || [];
  assert(
    pages.length === frFiles.length,
    `Expected ${frFiles.length} pages for ${lang} in api/catalog.json, found ${pages.length}`
  );
  const ficheEntries = pages.filter((p) => p.section === 'fiches' && p.slug !== 'fiches');
  assert(
    ficheEntries.length === expectedFicheCount,
    `Expected ${expectedFicheCount} fiche entries for ${lang} in api/catalog.json, found ${ficheEntries.length}`
  );
}

// Sync checks across agent.md, skills, and dist/llms.txt
const agentGuideText = readFileSync('agent.md', 'utf8');
const lookupSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-lookup/SKILL.md'), 'utf8');
const debunkSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-debunk/SKILL.md'), 'utf8');
const perinatalSkillText = readFileSync(path.join(SKILLS_DIR, 'cognidamesh-nfm-perinatal-check/SKILL.md'), 'utf8');
const llmsTxt = readFileSync(path.join(DIST_DIR, 'llms.txt'), 'utf8');

for (const lang of ['fr', 'en']) {
  for (const page of catalogJson.pages[lang]) {
    assert(agentGuideText.includes(page.slug), `agent.md missing slug "${page.slug}"`);
    assert(agentGuideText.includes(page.title), `agent.md missing ${lang} title "${page.title}"`);
    assert(lookupSkillText.includes(page.slug), `cognidamesh-nfm-lookup/SKILL.md missing slug "${page.slug}"`);
    assert(lookupSkillText.includes(page.title), `cognidamesh-nfm-lookup/SKILL.md missing ${lang} title "${page.title}"`);
    assert(llmsTxt.includes(page.markdownUrl), `dist/llms.txt missing markdownUrl "${page.markdownUrl}"`);
    assert(llmsTxt.includes(page.title), `dist/llms.txt missing ${lang} title "${page.title}"`);
  }
}
assert(
  perinatalSkillText.includes('/dossiers/perinatalite-petite-enfance/index.md'),
  'cognidamesh-nfm-perinatal-check/SKILL.md missing perinatal dossier link'
);
for (const m of perinatalSkillText.matchAll(/\/fiches\/([a-z0-9-]+)\/index\.md/g)) {
  assert(
    EXPECTED_FICHE_SLUGS.includes(m[1]),
    `cognidamesh-nfm-perinatal-check/SKILL.md references unknown fiche slug "${m[1]}"`
  );
}
assert(
  debunkSkillText.includes('/methodologie/index.md'),
  'cognidamesh-nfm-debunk/SKILL.md missing methodologie link'
);
for (const ev of CANONICAL_EVIDENCE_LEVELS) {
  assert(
    debunkSkillText.includes(ev),
    `cognidamesh-nfm-debunk/SKILL.md missing evidenceLevel key "${ev}"`
  );
}
console.log('✓ JSON endpoints (api/catalog.json, skills/index.json), agent.md, 3 skills, and dist/llms.txt sync verified');

// 6. Companion index.md endpoints & AI prompt / filter UI checks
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
  assert(content.includes('/agent.md'), `Missing /agent.md link in dist/${page}`);
  assert(content.includes('/api/catalog.json'), `Missing /api/catalog.json link in dist/${page}`);
  for (const name of skillDirs) {
    assert(content.includes(`/skills/${name}/SKILL.md`), `Missing /skills/${name}/SKILL.md link in dist/${page}`);
  }
}

for (const page of ['fr/fiches/index.html', 'en/fiches/index.html']) {
  const content = readFileSync(path.join(DIST_DIR, page), 'utf8');
  assert(content.includes('id="fiches-filter"'), `Missing #fiches-filter in dist/${page}`);
  assert(content.includes('id="fiches-category"'), `Missing #fiches-category in dist/${page}`);
  assert(content.includes('id="fiches-evidence"'), `Missing #fiches-evidence in dist/${page}`);
}
console.log('✓ Companion index.md endpoints, directory filters, and AI prompt UI verified');

// 7. Zero broken internal links across all built HTML pages
let checkedLinks = 0;
for (const relHtml of htmlFiles) {
  const html = readFileSync(path.join(DIST_DIR, relHtml), 'utf8');
  const hrefMatches = html.matchAll(/href="(\/[^"#?]*)(?:#[^"]*)?"/g);
  for (const m of hrefMatches) {
    const target = m[1];
    checkedLinks += 1;
    let candidate;
    if (target === '/') {
      candidate = path.join(DIST_DIR, 'index.html');
    } else if (target.endsWith('/')) {
      candidate = path.join(DIST_DIR, target.slice(1), 'index.html');
    } else {
      candidate = path.join(DIST_DIR, target.slice(1));
    }
    assert(existsSync(candidate), `Broken internal link "${target}" in dist/${relHtml} (expected ${candidate})`);
  }
}
console.log(`✓ Verified ${htmlFiles.length} built HTML pages and ${checkedLinks} internal links (0 broken)`);
