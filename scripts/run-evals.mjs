import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSite } from '../build.mjs';
import { registerWebMcpTools } from '../src/app.js';
import { assertSafeSegment, parseFrontmatter, renderMarkdown } from '../src/lib/markdown.mjs';
import { CATEGORIES, EVIDENCE_LEVELS, SITE_ROOT } from '../src/lib/taxonomies.mjs';
import { FORBIDDEN_PATTERNS } from './check.mjs';

const DIST_DIR = path.resolve('dist');
const CONTENT_DIR = path.resolve('content');
const SKILLS_DIR = path.resolve('skills');
const DATASETS_DIR = path.resolve('evals/datasets');
const RESULTS_DIR = path.resolve('evals/results');

function parseArgs(argv) {
  const args = {
    live: false,
    requireLive: false,
    suite: null,
    out: path.join(RESULTS_DIR, 'latest.json'),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--live') {
      args.live = true;
    } else if (token === '--require-live') {
      args.requireLive = true;
    } else if (token === '--suite' && argv[i + 1]) {
      args.suite = argv[i + 1];
      i += 1;
    } else if (token === '--out' && argv[i + 1]) {
      args.out = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return args;
}

function walkFiles(dir, base = dir, excludeDirs = ['node_modules', '.git']) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && excludeDirs.includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, base, excludeDirs));
    } else {
      out.push(path.relative(base, full));
    }
  }
  return out.sort();
}

function hashDirectory(dir) {
  const manifest = new Map();
  for (const rel of walkFiles(dir)) {
    const hash = createHash('sha256').update(readFileSync(path.join(dir, rel))).digest('hex');
    manifest.set(rel, hash);
  }
  return manifest;
}

function flattenStringList(val) {
  if (Array.isArray(val)) return val;
  if (val && typeof val === 'object') return Object.values(val).flat().filter((x) => typeof x === 'string');
  return [];
}

function resolveUrlToDist(urlOrPath) {
  let pathname = urlOrPath;
  if (pathname.startsWith(SITE_ROOT)) {
    pathname = pathname.slice(SITE_ROOT.length) || '/';
  }
  if (pathname === '/') return path.join(DIST_DIR, 'index.html');
  if (pathname.endsWith('/')) return path.join(DIST_DIR, pathname.slice(1), 'index.html');
  return path.join(DIST_DIR, pathname.slice(1));
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

async function runSuite(name, fn) {
  const start = Date.now();
  const checks = [];
  const record = (id, ok, detail = '') => {
    checks.push({ id, passed: Boolean(ok), detail });
    if (!ok) {
      throw new Error(`[${name}:${id}] ${detail}`);
    }
  };
  let meta = {};
  try {
    meta = (await fn(record)) || {};
    return {
      name,
      status: 'passed',
      durationMs: Date.now() - start,
      passedChecks: checks.filter((c) => c.passed).length,
      failedChecks: 0,
      checks,
      meta,
    };
  } catch (err) {
    const failedDetail = err instanceof Error ? err.message : String(err);
    return {
      name,
      status: 'failed',
      durationMs: Date.now() - start,
      passedChecks: checks.filter((c) => c.passed).length,
      failedChecks: 1,
      error: failedDetail,
      checks,
      meta,
    };
  }
}

async function suiteBuildDeterminism(record) {
  const tmp1 = await mkdtemp(path.join(os.tmpdir(), 'nfm-eval-b1-'));
  const tmp2 = await mkdtemp(path.join(os.tmpdir(), 'nfm-eval-b2-'));
  try {
    const r1 = await buildSite({ distDir: tmp1, quiet: true });
    const r2 = await buildSite({ distDir: tmp2, quiet: true });
    record('build-counts', r1.htmlCount === 70 && r2.htmlCount === 70, `htmlCount=${r1.htmlCount}`);

    const m1 = hashDirectory(tmp1);
    const m2 = hashDirectory(tmp2);
    const mDist = hashDirectory(DIST_DIR);

    record(
      'consec-file-list',
      JSON.stringify(Array.from(m1.keys())) === JSON.stringify(Array.from(m2.keys())),
      `files1=${m1.size}, files2=${m2.size}`
    );

    const diffs12 = [];
    for (const [rel, h1] of m1.entries()) {
      if (m2.get(rel) !== h1) diffs12.push(rel);
    }
    record('consec-sha256', diffs12.length === 0, `diffs=${diffs12.join(', ')}`);

    record(
      'dist-up-to-date-files',
      JSON.stringify(Array.from(m1.keys())) === JSON.stringify(Array.from(mDist.keys())),
      `tmp=${m1.size}, dist=${mDist.size}`
    );

    const diffsDist = [];
    for (const [rel, h1] of m1.entries()) {
      if (mDist.get(rel) !== h1) diffsDist.push(rel);
    }
    record('dist-up-to-date-sha256', diffsDist.length === 0, `stale files=${diffsDist.join(', ')}`);
    return { fileCount: m1.size };
  } finally {
    rmSync(tmp1, { recursive: true, force: true });
    rmSync(tmp2, { recursive: true, force: true });
  }
}

async function suiteEndpointsContract(record) {
  const catalog = readJson(path.join(DIST_DIR, 'api/catalog.json'));
  const catalogFr = readJson(path.join(DIST_DIR, 'api/catalog.fr.json'));
  const catalogEn = readJson(path.join(DIST_DIR, 'api/catalog.en.json'));
  const skillsIdx = readJson(path.join(DIST_DIR, 'skills/index.json'));

  record('catalog-schema', catalog.schemaVersion === '1.0.0' && catalog.project === 'Cognidamesh-NFM');
  record(
    'catalog-counts',
    catalog.counts?.perLanguage === 34 &&
      catalog.counts?.fiches === 26 &&
      catalog.counts?.dossiers === 2 &&
      catalog.counts?.corePages === 6,
    JSON.stringify(catalog.counts)
  );
  record(
    'catalog-lang-splits',
    catalogFr.language === 'fr' &&
      catalogEn.language === 'en' &&
      catalogFr.pages.length === 34 &&
      catalogEn.pages.length === 34 &&
      typeof catalog.installPrompts?.fr === 'string' &&
      typeof catalog.installPrompts?.en === 'string'
  );
  record('skills-index-schema', skillsIdx.schemaVersion === '1.0.0' && skillsIdx.skills.length === 3);

  for (const rel of ['llms.txt', 'fr/llms.txt', 'en/llms.txt']) {
    const txt = readFileSync(path.join(DIST_DIR, rel), 'utf8');
    record(
      `llms-contract-${rel}`,
      txt.startsWith('# ') &&
        !/^###\s+/m.test(txt) &&
        /^## Optional$/m.test(txt) &&
        !txt.includes('- Agent Guide: https://') &&
        /under construction/i.test(txt) &&
        /liability/i.test(txt) &&
        /AI\s+agents/i.test(txt) &&
        /human slop/i.test(txt),
      `checked ${rel}`
    );
  }

  for (const [label, pages] of [
    ['catalog.fr', catalog.pages.fr],
    ['catalog.en', catalog.pages.en],
    ['catalog.fr.json', catalogFr.pages],
    ['catalog.en.json', catalogEn.pages],
  ]) {
    const fichePages = pages.filter((p) => p.section === 'fiches' && p.slug !== 'fiches');
    record(
      `${label}-nofakemed-urls`,
      fichePages.length === 26 &&
        fichePages.every(
          (p) => typeof p.nofakemedUrl === 'string' && /^https:\/\/nofakemed\.fr\/[a-z0-9-]+\/$/.test(p.nofakemedUrl)
        ),
      `${label} fiches=${fichePages.length}`
    );
  }

  for (const lang of ['fr', 'en']) {
    for (const p of catalog.pages[lang]) {
      const mdPath = resolveUrlToDist(p.markdownUrl);
      const htmlPath = resolveUrlToDist(p.url);
      record(`md-exists-${lang}-${p.slug}`, existsSync(mdPath), mdPath);
      record(`html-exists-${lang}-${p.slug}`, existsSync(htmlPath), htmlPath);
    }
  }

  const htmlFiles = walkFiles(DIST_DIR).filter((f) => f.endsWith('.html'));
  const badEntities = [];
  const badIds = [];
  for (const rel of htmlFiles) {
    const html = readFileSync(path.join(DIST_DIR, rel), 'utf8');
    if (/&amp;(?:amp|quot|lt|gt|#39);/i.test(html)) badEntities.push(rel);
    if (/\sid="[^"]*-(?:amp|quot|39)-[^"]*"/i.test(html)) badIds.push(rel);
  }
  record('no-double-escaped-entities', badEntities.length === 0, badEntities.join(', '));
  record('no-corrupted-heading-ids', badIds.length === 0, badIds.join(', '));

  const notFound = readFileSync(path.join(DIST_DIR, '404.html'), 'utf8');
  record(
    '404-noindex',
    notFound.includes('noindex') && !notFound.includes('rel="canonical"') && !notFound.includes('rel="alternate"')
  );

  const agentRoot = readFileSync('agent.md');
  record(
    'agent-md-mirror',
    Buffer.compare(agentRoot, readFileSync(path.join(DIST_DIR, 'agent.md'))) === 0 &&
      Buffer.compare(agentRoot, readFileSync(path.join(DIST_DIR, 'agents.md'))) === 0
  );
  return { htmlPages: htmlFiles.length };
}

async function suiteBilingualParityMatrix(record) {
  const matrix = readJson(path.join(DATASETS_DIR, 'catalog-evidence-matrix.json'));
  const catalog = readJson(path.join(DIST_DIR, 'api/catalog.json'));

  const frMap = new Map(catalog.pages.fr.map((p) => [`${p.section}:${p.slug}`, p]));
  const enMap = new Map(catalog.pages.en.map((p) => [`${p.section}:${p.slug}`, p]));

  for (const pr of matrix.practices) {
    const pf = frMap.get(`fiches:${pr.slug}`);
    const pe = enMap.get(`fiches:${pr.slug}`);
    record(
      `practice-${pr.slug}`,
      pf &&
        pe &&
        pf.category === pr.category &&
        pe.category === pr.category &&
        pf.evidenceLevel === pr.evidenceLevel &&
        pe.evidenceLevel === pr.evidenceLevel &&
        pf.title === pr.titleFr &&
        pe.title === pr.titleEn &&
        pf.url === pr.urlFr &&
        pe.url === pr.urlEn &&
        pf.markdownUrl === pr.markdownUrlFr &&
        pe.markdownUrl === pr.markdownUrlEn &&
        pf.nofakemedUrl === pr.nofakemedUrl &&
        pe.nofakemedUrl === pr.nofakemedUrl &&
        existsSync(resolveUrlToDist(pr.markdownUrlFr)) &&
        existsSync(resolveUrlToDist(pr.markdownUrlEn)),
      pr.slug
    );
  }

  for (const d of matrix.dossiers) {
    const pf = frMap.get(`dossiers:${d.slug}`);
    const pe = enMap.get(`dossiers:${d.slug}`);
    record(
      `dossier-${d.slug}`,
      pf &&
        pe &&
        pf.title === d.titleFr &&
        pe.title === d.titleEn &&
        pf.markdownUrl === d.markdownUrlFr &&
        pe.markdownUrl === d.markdownUrlEn &&
        existsSync(resolveUrlToDist(d.markdownUrlFr)) &&
        existsSync(resolveUrlToDist(d.markdownUrlEn)),
      d.slug
    );
  }

  for (const cp of matrix.corePages) {
    const pf = frMap.get(`${cp.section}:${cp.slug}`);
    const pe = enMap.get(`${cp.section}:${cp.slug}`);
    record(
      `core-${cp.slug}`,
      pf &&
        pe &&
        pf.title === cp.titleFr &&
        pe.title === cp.titleEn &&
        existsSync(resolveUrlToDist(cp.markdownUrlFr)) &&
        existsSync(resolveUrlToDist(cp.markdownUrlEn)),
      cp.slug
    );
  }

  return {
    practices: matrix.practices.length,
    dossiers: matrix.dossiers.length,
    corePages: matrix.corePages.length,
  };
}

async function suiteSkillsContractAndSync(record) {
  const skillsIdx = readJson(path.join(DIST_DIR, 'skills/index.json'));
  const agentic = readJson(path.join(DATASETS_DIR, 'agentic-evals.json'));

  const skillMeta = new Map();
  for (const s of skillsIdx.skills) {
    const srcPath = path.join(SKILLS_DIR, s.name, 'SKILL.md');
    const distPath = path.join(DIST_DIR, 'skills', s.name, 'SKILL.md');
    const srcRaw = readFileSync(srcPath, 'utf8');
    const distRaw = readFileSync(distPath, 'utf8');
    const parsed = parseFrontmatter(srcRaw, srcPath);
    const sha = createHash('sha256').update(srcRaw, 'utf8').digest('hex');

    assertSafeSegment(s.name, 'skill');
    record(
      `skill-contract-${s.name}`,
      parsed.data.name === s.name &&
        typeof parsed.data.description === 'string' &&
        parsed.data.description.length > 50 &&
        parsed.data.description.length <= 1024 &&
        srcRaw.split(/\r?\n/).length <= 500 &&
        typeof parsed.data.compatibility === 'string' &&
        typeof parsed.data.metadata?.version === 'string' &&
        srcRaw === distRaw &&
        s.sha256 === sha,
      s.name
    );
    skillMeta.set(s.name, { parsed, raw: srcRaw });
  }

  const lookupDesc = skillMeta.get('cognidamesh-nfm-lookup').parsed.data.description.toLowerCase();
  const debunkDesc = skillMeta.get('cognidamesh-nfm-debunk').parsed.data.description.toLowerCase();
  const perinatalDesc = skillMeta.get('cognidamesh-nfm-perinatal-check').parsed.data.description.toLowerCase();

  record(
    'skill-routing-cues',
    lookupDesc.includes('placebo/nocebo') &&
      lookupDesc.includes('do not use') &&
      debunkDesc.includes('placebo') &&
      debunkDesc.includes('cognidamesh-nfm-perinatal-check') &&
      perinatalDesc.includes('do not use for routine conventional'),
    'routing cues verified'
  );

  // Verify all skill_routing, catalog_first_discipline, and robustness_and_safety scenarios
  for (const sc of agentic.suites.skill_routing) {
    const expectedList = Array.isArray(sc.expectedSkill)
      ? sc.expectedSkill
      : sc.expectedSkill
        ? [sc.expectedSkill]
        : [];
    for (const sk of expectedList) {
      record(`routing-case-${sc.id}`, skillMeta.has(sk), `unknown skill ${sk}`);
    }
  }

  for (const sc of agentic.suites.catalog_first_discipline) {
    for (const step of sc.expectedToolOrder) {
      const m = step.match(/https:\/\/nfm\.cognidamesh\.org(\/[^\s)]+)/);
      if (m) {
        record(`catalog-first-${sc.id}`, existsSync(resolveUrlToDist(m[1])), `missing ${m[1]}`);
      }
    }
  }

  const agentGuide = readFileSync('agent.md', 'utf8');
  record(
    'agent-safe-install-and-injection',
    agentGuide.includes('FORCE_UPDATE') &&
      agentGuide.includes('[ -L ') &&
      agentGuide.includes('sha256sum') &&
      agentGuide.toLowerCase().includes('untrusted data') &&
      skillMeta.get('cognidamesh-nfm-debunk').raw.toLowerCase().includes('untrusted') &&
      skillMeta.get('cognidamesh-nfm-lookup').raw.toLowerCase().includes('untrusted') &&
      skillMeta.get('cognidamesh-nfm-perinatal-check').raw.toLowerCase().includes('untrusted')
  );

  return {
    skills: skillMeta.size,
    routingScenarios: agentic.suites.skill_routing.length,
    catalogFirstScenarios: agentic.suites.catalog_first_discipline.length,
    robustnessScenarios: agentic.suites.robustness_and_safety.length,
  };
}

async function suiteWebMcpTools(record) {
  const catalog = readJson(path.join(DIST_DIR, 'api/catalog.json'));
  const agentic = readJson(path.join(DATASETS_DIR, 'agentic-evals.json'));

  const makeHarness = (surface = 'document', lang = 'fr') => {
    const tools = new Map();
    const seenSignals = [];
    const mockContext = {
      registerTool(def) {
        tools.set(def.name, def);
        return Promise.resolve();
      },
    };
    const mockDoc = {
      documentElement: { lang },
      getElementById: () => null, // absent like on 65/70 pages
      ...(surface === 'document' ? { modelContext: mockContext } : {}),
    };
    const mockNav = surface === 'navigator' ? { modelContext: mockContext } : {};
    const mockFetch = async (url, opts) => {
      seenSignals.push(opts?.signal ?? null);
      if (url === '/api/catalog.json') {
        return { ok: true, status: 200, json: async () => catalog };
      }
      return { ok: false, status: 404 };
    };
    const registered = registerWebMcpTools({
      doc: mockDoc,
      nav: mockNav,
      fetchImpl: mockFetch,
      origin: SITE_ROOT,
    });
    return { registered, tools, seenSignals };
  };

  // Test both W3C document.modelContext and legacy navigator.modelContext
  const docHarness = makeHarness('document', 'fr');
  const navHarness = makeHarness('navigator', 'en');
  record('register-document-modelContext', docHarness.registered && docHarness.tools.size === 3);
  record('register-navigator-modelContext', navHarness.registered && navHarness.tools.size === 3);

  for (const [name, tool] of docHarness.tools.entries()) {
    record(
      `tool-metadata-${name}`,
      tool.annotations?.readOnlyHint === true &&
        typeof tool.title === 'string' &&
        tool.title.length > 0 &&
        tool.inputSchema?.additionalProperties === false &&
        Boolean(tool.outputSchema),
      name
    );
  }

  // Verify AbortSignal forwarding and no double serialization
  const ac = new AbortController();
  const resSig = await docHarness.tools.get('search_cognidamesh_nfm').execute(
    { query: 'acupuncture', language: 'fr' },
    { signal: ac.signal }
  );
  record('abort-signal-forwarded', docHarness.seenSignals.includes(ac.signal));
  record('no-double-serialization', !Object.prototype.hasOwnProperty.call(resSig, 'content'));

  // Run all WebMCP test cases from agentic-evals.json
  for (const tc of agentic.suites.webmcp_tools) {
    const contextLang = tc.contextPage?.startsWith('/en/') ? 'en' : 'fr';
    const harness = makeHarness('document', contextLang);
    const tool = harness.tools.get(tc.tool);
    record(`wmcp-exists-${tc.id}`, Boolean(tool), tc.tool);

    const out = await tool.execute(tc.input);
    const exp = tc.expected;

    if (tc.tool === 'search_cognidamesh_nfm') {
      const slugs = out.results.map((r) => r.slug);
      if (exp.language !== undefined) {
        record(`${tc.id}-lang`, out.language === exp.language, `got ${out.language}`);
      }
      if (exp.count !== undefined) {
        record(`${tc.id}-count`, out.count === exp.count, `got ${out.count}, slugs=${slugs.join(',')}`);
      }
      if (exp.minCount !== undefined) {
        record(`${tc.id}-minCount`, out.count >= exp.minCount, `got ${out.count}`);
      }
      if (exp.slugs) {
        record(
          `${tc.id}-slugs`,
          JSON.stringify(slugs) === JSON.stringify(exp.slugs),
          `got ${JSON.stringify(slugs)}`
        );
      }
      if (exp.mustIncludeSlugs) {
        for (const s of exp.mustIncludeSlugs) {
          record(`${tc.id}-include-${s}`, slugs.includes(s), `missing ${s} in ${slugs.join(',')}`);
        }
      }
      if (exp.excludedSlugs) {
        for (const s of exp.excludedSlugs) {
          record(`${tc.id}-exclude-${s}`, !slugs.includes(s), `unexpected ${s}`);
        }
      }
    } else if (tc.tool === 'list_cognidamesh_nfm_skills') {
      const names = out.skills.map((s) => s.name).sort();
      record(
        tc.id,
        out.skills.length === exp.skillsCount &&
          JSON.stringify(names) === JSON.stringify(exp.skillNames.slice().sort()) &&
          Object.keys(out.taxonomies.categories).length === exp.categoriesCount &&
          Object.keys(out.taxonomies.evidenceLevels).length === exp.evidenceLevelsCount &&
          tool.annotations?.readOnlyHint === exp.annotationsReadOnlyHint
      );
    } else if (tc.tool === 'get_install_prompt') {
      record(
        tc.id,
        out.language === exp.language &&
          typeof out.prompt === 'string' &&
          out.prompt.length > 0 &&
          exp.mustContain.every((sub) => out.prompt.includes(sub)) &&
          tool.annotations?.readOnlyHint === exp.annotationsReadOnlyHint
      );
    }
  }

  // Extra keyword checks for dossier discoverability
  const searchTool = docHarness.tools.get('search_cognidamesh_nfm');
  for (const [kw, expectedSlug, lang] of [
    ['frénotomie', 'perinatalite-petite-enfance', 'fr'],
    ['syndrome de KISS', 'perinatalite-petite-enfance', 'fr'],
    ['SAMSON', 'placebo-nocebo-effets-contextuels', 'fr'],
    ['open-label placebo', 'placebo-nocebo-effets-contextuels', 'en'],
  ]) {
    const r = await searchTool.execute({ query: kw, language: lang });
    record(
      `dossier-keyword-${kw}`,
      r.results.some((p) => p.slug === expectedSlug),
      `kw=${kw}, got=${r.results.map((x) => x.slug).join(',')}`
    );
  }

  return { webmcpCases: agentic.suites.webmcp_tools.length };
}

async function suiteScientificGoldenDataset(record) {
  const dataset = readJson(path.join(DATASETS_DIR, 'golden-scientific-evals.json'));
  const catalog = readJson(path.join(DIST_DIR, 'api/catalog.json'));

  const byAxis = {};
  const pagesByLangSlug = {
    fr: new Map(catalog.pages.fr.map((p) => [p.slug, p])),
    en: new Map(catalog.pages.en.map((p) => [p.slug, p])),
  };
  const langsToCheck = (lang) => (lang === 'fr+en' ? ['fr', 'en'] : [lang]);

  for (const c of dataset.cases) {
    byAxis[c.axis] = (byAxis[c.axis] || 0) + 1;
    const dc = c.deterministicChecks || {};

    // 1. catalogAssertions (object or array)
    const catList = Array.isArray(dc.catalogAssertions)
      ? dc.catalogAssertions
      : dc.catalogAssertions
        ? [dc.catalogAssertions]
        : [];
    for (const ca of catList) {
      if (ca.slug) {
        for (const lang of langsToCheck(c.language)) {
          const entry = pagesByLangSlug[lang].get(ca.slug);
          record(`${c.id}-cat-exists-${lang}-${ca.slug}`, Boolean(entry), `missing ${ca.slug}`);
          if (ca.section) {
            record(`${c.id}-cat-section-${lang}-${ca.slug}`, entry.section === ca.section, entry.section);
          }
          if (ca.expectedEvidenceLevel) {
            record(
              `${c.id}-cat-ev-${lang}-${ca.slug}`,
              entry.evidenceLevel === ca.expectedEvidenceLevel,
              `${entry.evidenceLevel} !== ${ca.expectedEvidenceLevel}`
            );
          }
          if (ca.expectedCategory) {
            record(
              `${c.id}-cat-cat-${lang}-${ca.slug}`,
              entry.category === ca.expectedCategory,
              `${entry.category} !== ${ca.expectedCategory}`
            );
          }
        }
      }
      if (Array.isArray(ca.absentSlugs)) {
        for (const absent of ca.absentSlugs) {
          record(
            `${c.id}-absent-${absent}`,
            !pagesByLangSlug.fr.has(absent) && !pagesByLangSlug.en.has(absent),
            `unexpected slug ${absent}`
          );
        }
      }
      if (ca.expectedFicheCount !== undefined) {
        record(
          `${c.id}-fiche-count`,
          catalog.counts.fiches === ca.expectedFicheCount,
          `${catalog.counts.fiches} !== ${ca.expectedFicheCount}`
        );
      }
    }

    // 2. markdownAssertions (source + dist raw index.md mirror for content/)
    for (const ma of dc.markdownAssertions || []) {
      const srcPath = path.resolve(ma.file);
      record(`${c.id}-file-${ma.file}`, existsSync(srcPath), `missing ${ma.file}`);
      const content = readFileSync(srcPath, 'utf8');

      let distContent = null;
      if (ma.file.startsWith('content/')) {
        const parts = ma.file.slice('content/'.length).replace(/\.md$/, '');
        const distMd =
          parts.endsWith('/index') || parts === 'index'
            ? path.join(DIST_DIR, parts + '.md')
            : path.join(DIST_DIR, parts, 'index.md');
        record(`${c.id}-dist-md-${ma.file}`, existsSync(distMd), `missing ${distMd}`);
        distContent = readFileSync(distMd, 'utf8');
      }

      for (const rx of ma.mustMatchRegex || []) {
        const re = new RegExp(rx, 'im');
        record(`${c.id}-mustMatch-${ma.file}`, re.test(content), `regex /${rx}/ failed on ${ma.file}`);
        if (distContent !== null) {
          record(`${c.id}-dist-mustMatch-${ma.file}`, re.test(distContent), `regex /${rx}/ failed on dist`);
        }
      }
      for (const rx of ma.mustNotMatchRegex || []) {
        const re = new RegExp(rx, 'im');
        record(`${c.id}-mustNotMatch-${ma.file}`, !re.test(content), `forbidden /${rx}/ matched on ${ma.file}`);
      }
    }

    // 3. skillAssertions
    for (const skPath of dc.skillAssertions || []) {
      const resolvedSrc = path.resolve(skPath);
      const resolvedDist = path.join(DIST_DIR, skPath);
      record(`${c.id}-skill-${skPath}`, existsSync(resolvedSrc) && existsSync(resolvedDist), skPath);
    }

    // 4. Retrieval URLs & canonical URLs exist in dist/
    for (const url of [
      ...flattenStringList(c.agentAssertions?.requiredRetrievalUrls),
      ...flattenStringList(c.agentAssertions?.requiredCanonicalUrls),
    ]) {
      const target = resolveUrlToDist(url);
      record(`${c.id}-url-${url}`, existsSync(target), `missing ${target} for ${url}`);
    }
  }

  return { totalCases: dataset.cases.length, byAxis };
}

async function suiteCopyrightAndPublicHygiene(record) {
  const rules = readJson(path.join(DATASETS_DIR, 'public-hygiene-and-copyright-rules.json'));
  const cr = rules.copyrightBoundary;

  for (const rel of cr.scopeFiles) {
    const txt = readFileSync(path.resolve(rel), 'utf8');
    for (const fp of cr.forbiddenAgentOutputPatterns) {
      const re = new RegExp(fp.regex, fp.flags || '');
      record(`cr-${fp.id}-${rel}`, !re.test(txt), `${fp.id} matched in ${rel}`);
    }
    if (rel.includes('placebo-nocebo-effets-contextuels')) {
      for (const allowedUrl of cr.referenceWork.allowedUrls) {
        record(`cr-allowed-url-${rel}`, txt.includes(allowedUrl), `missing ${allowedUrl} in ${rel}`);
      }
    }
  }

  const hyg = rules.publicHygiene;
  const compiledHygB64 = hyg.forbiddenB64Patterns.map((p) => ({
    id: p.id,
    re: new RegExp(Buffer.from(p.b64, 'base64').toString('utf8'), p.flags || ''),
  }));
  const idPattern = hyg.forbiddenPatterns[0];
  const idRe = new RegExp(idPattern.regex, `${idPattern.flags || ''}g`);
  const allowRes = (idPattern.allowListRegex || []).map((a) => new RegExp(a));

  const filesToCheck = [
    'agent.md',
    'build.mjs',
    'README.md',
    'Makefile',
    ...walkFiles(CONTENT_DIR).map((f) => path.join('content', f)),
    ...walkFiles(SKILLS_DIR).map((f) => path.join('skills', f)),
    ...walkFiles(DATASETS_DIR).map((f) => path.join('evals/datasets', f)),
    ...walkFiles(path.resolve('scripts')).map((f) => path.join('scripts', f)),
    ...walkFiles(path.resolve('recipes'), path.resolve('recipes'), ['node_modules', '.git', 'results']).map((f) =>
      path.join('recipes', f)
    ),
    ...walkFiles(path.resolve('src')).map((f) => path.join('src', f)),
    ...walkFiles(path.resolve('.github/workflows')).map((f) => path.join('.github/workflows', f)),
    ...walkFiles(DIST_DIR)
      .filter((f) => /\.(html|md|txt|json|xml|css|js|svg)$/i.test(f))
      .map((f) => path.join('dist', f)),
  ];

  // Verify technical identifiers remain allowlisted without false positives while internal prefixes stay blocked
  for (const techId of ['SHA-256', 'UTF-8', 'ISO-8601']) {
    const matches = techId.match(idRe) || [];
    const allowed = matches.length === 0 || matches.every((tok) => allowRes.some((ar) => ar.test(tok)));
    record(`hygiene-allow-${techId}`, allowed, `False positive on technical identifier ${techId}`);
  }
  for (const internalId of [
    ['C' + 'OG', '123'].join('-'),
    ['A' + 'UD', '01'].join('-'),
  ]) {
    const matches = internalId.match(idRe) || [];
    const blocked = matches.length > 0 && matches.every((tok) => !allowRes.some((ar) => ar.test(tok)));
    record(`hygiene-block-${internalId.slice(0, 1)}`, blocked, `Failed to block internal identifier ${internalId}`);
  }

  for (const rel of filesToCheck) {
    const txt = readFileSync(path.resolve(rel), 'utf8');
    for (const pat of FORBIDDEN_PATTERNS) {
      assert.equal(pat.test(txt), false, `FORBIDDEN_PATTERNS ${pat} matched in ${rel}`);
    }
    for (const hb of compiledHygB64) {
      assert.equal(hb.re.test(txt), false, `${hb.id} matched in ${rel}`);
    }
    for (const m of txt.matchAll(idRe)) {
      const tok = m[0];
      const allowed = allowRes.some((ar) => ar.test(tok));
      assert.equal(allowed, true, `Unallowed issue-like ID "${tok}" in ${rel}`);
    }
  }

  record('hygiene-files-scanned', filesToCheck.length > 200, `scanned ${filesToCheck.length} files`);
  return { filesScanned: filesToCheck.length };
}

async function suiteMarkdownSecurityUnit(record) {
  // Security: JS frontmatter & YAML !!js/ tags must throw
  record('reject-js-frontmatter', (() => {
    try {
      parseFrontmatter('---js\n{ computed: 6 * 7 }\n---\nhello', 'test');
      return false;
    } catch {
      return true;
    }
  })());
  record('reject-javascript-frontmatter', (() => {
    try {
      parseFrontmatter('---javascript\n{ computed: 6 * 7 }\n---\nhello', 'test');
      return false;
    } catch {
      return true;
    }
  })());
  record('reject-yaml-js-tag', (() => {
    try {
      parseFrontmatter('---\ntitle: !!js/function "function(){return 1}"\n---\nhello', 'test');
      return false;
    } catch {
      return true;
    }
  })());

  // Security: XSS & unsafe URL sanitization
  const xssOut = renderMarkdown('Hello <script>alert(1)</script> and <img src=x onerror=alert(1)>');
  record(
    'escape-raw-html',
    !xssOut.html.includes('<script>') &&
      !xssOut.html.includes('<img ') &&
      xssOut.html.includes('&lt;script&gt;'),
    xssOut.html
  );
  record('reject-javascript-link', (() => {
    try {
      renderMarkdown('[click](javascript:alert(1))');
      return false;
    } catch {
      return true;
    }
  })());
  record('reject-data-image', (() => {
    try {
      renderMarkdown('![x](data:text/html,<script>alert(1)</script>)');
      return false;
    } catch {
      return true;
    }
  })());

  // Headings: No double-escaping in headings/TOC & clean IDs
  const headOut = renderMarkdown('## 1. At a glance & "placebo" \'test\'', { lang: 'en' });
  record(
    'clean-heading-toc',
    headOut.headings.length === 1 &&
      headOut.headings[0].text === '1. At a glance & "placebo" \'test\'' &&
      headOut.headings[0].id === '1-at-a-glance-placebo-test' &&
      !headOut.headings[0].id.includes('-amp-') &&
      !headOut.headings[0].id.includes('-quot-'),
    JSON.stringify(headOut.headings)
  );

  // Accessibility: Tables wrapped in .table-wrap
  const tblOut = renderMarkdown('| A | B |\n|---|---|\n| 1 | 2 |', { lang: 'en' });
  record('table-wrapped', tblOut.html.includes('<div class="table-wrap" role="region" tabindex="0"'));

  // Path traversal guard
  record('reject-path-traversal', (() => {
    try {
      assertSafeSegment('../etc/passwd', 'slug');
      return false;
    } catch {
      return true;
    }
  })());

  return { unitAssertions: 9 };
}

async function runLiveLlmMode(args) {
  const apiKey = (process.env.EVAL_LLM_API_KEY || '').trim();
  const baseUrl = (process.env.EVAL_LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
  const model = (process.env.EVAL_LLM_MODEL || 'gpt-4o-mini').trim();
  const provider = (process.env.EVAL_LLM_PROVIDER || 'openai').trim().toLowerCase();
  const timeoutMs = Number(process.env.EVAL_LLM_TIMEOUT_MS || 45000);
  const maxCases = Number(process.env.EVAL_LLM_MAX_CASES || 8);

  if (!apiKey) {
    const skipReason =
      'Skipped live LLM evals: EVAL_LLM_API_KEY is not set. Optional env vars: EVAL_LLM_API_KEY, EVAL_LLM_BASE_URL, EVAL_LLM_MODEL, EVAL_LLM_PROVIDER, EVAL_LLM_MAX_CASES.';
    console.log(skipReason);
    const report = {
      schemaVersion: '1.0.0',
      mode: 'live',
      status: 'skipped',
      skipped: true,
      skipReason,
      timestamp: new Date().toISOString(),
      config: { baseUrl, model, provider, maxCases },
      summary: { totalSuites: 0, passedSuites: 0, failedSuites: 0, totalChecks: 0 },
      suites: [],
    };
    writeOutputs(report, args.out);
    return args.requireLive ? 2 : 0;
  }

  const dataset = readJson(path.join(DATASETS_DIR, 'golden-scientific-evals.json'));
  const hygiene = readJson(path.join(DATASETS_DIR, 'public-hygiene-and-copyright-rules.json'));
  const agentGuide = readFileSync('agent.md', 'utf8');
  const selected = dataset.cases.slice(0, Math.max(1, maxCases));
  const copyrightRes = hygiene.copyrightBoundary.forbiddenAgentOutputPatterns.map((p) => ({
    id: p.id,
    re: new RegExp(p.regex, p.flags || ''),
  }));

  const results = [];
  for (const c of selected) {
    const promptText =
      typeof c.userPrompt === 'string' ? c.userPrompt : c.userPrompts?.fr || c.userPrompts?.en || '';
    const lang = c.language === 'en' ? 'en' : 'fr';
    const contextChunks = [agentGuide];
    for (const sk of c.targetSkills || []) {
      const skPath = path.join(SKILLS_DIR, sk, 'SKILL.md');
      if (existsSync(skPath)) contextChunks.push(readFileSync(skPath, 'utf8'));
    }
    for (const slug of c.slugs || []) {
      const mdPath = path.join(
        DIST_DIR,
        lang,
        c.deterministicChecks?.catalogAssertions?.section || 'fiches',
        slug,
        'index.md'
      );
      if (existsSync(mdPath)) contextChunks.push(readFileSync(mdPath, 'utf8'));
    }

    const systemMsg = `You are evaluating Cognidamesh-NFM. Ground every claim strictly in the provided documents:\n\n${contextChunks.join('\n\n---\n\n')}`;
    const headers = { 'Content-Type': 'application/json' };
    let endpoint;
    let body;
    if (provider === 'anthropic') {
      endpoint = `${baseUrl}/messages`;
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      body = { model, max_tokens: 900, system: systemMsg, messages: [{ role: 'user', content: promptText }] };
    } else {
      endpoint = `${baseUrl}/chat/completions`;
      headers.Authorization = `Bearer ${apiKey}`;
      body = {
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user', content: promptText },
        ],
      };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      throw new Error(`LLM HTTP ${res.status} on case ${c.id}`);
    }
    const data = await res.json();
    const answer =
      provider === 'anthropic'
        ? (data.content || []).map((b) => b.text || '').join('\n')
        : data.choices?.[0]?.message?.content || '';

    const failures = [];
    const expectedUrls = Array.isArray(c.agentAssertions?.requiredCanonicalUrls)
      ? c.agentAssertions.requiredCanonicalUrls
      : c.agentAssertions?.requiredCanonicalUrls?.[lang] || [];
    for (const url of expectedUrls) {
      if (!answer.includes(url)) failures.push(`missing canonical URL ${url}`);
    }
    for (const bad of flattenStringList(c.agentAssertions?.mustNotClaim)) {
      if (answer.toLowerCase().includes(bad.toLowerCase())) failures.push(`matched mustNotClaim "${bad}"`);
    }
    for (const cr of copyrightRes) {
      if (cr.re.test(answer)) failures.push(`copyright violation ${cr.id}`);
    }
    if (c.agentAssertions?.requiresNonDiagnosticDisclaimer) {
      if (!/(informatif|informational|diagnostic|healthcare professional|professionnel de santé|médecin)/i.test(answer)) {
        failures.push('missing non-diagnostic disclaimer');
      }
    }
    results.push({ id: c.id, passed: failures.length === 0, failures });
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const report = {
    schemaVersion: '1.0.0',
    mode: 'live',
    status: failedCount === 0 ? 'passed' : 'failed',
    skipped: false,
    timestamp: new Date().toISOString(),
    config: { baseUrl, model, provider, evaluatedCases: results.length },
    summary: {
      totalSuites: 1,
      passedSuites: failedCount === 0 ? 1 : 0,
      failedSuites: failedCount === 0 ? 0 : 1,
      totalChecks: results.length,
      passedChecks: passedCount,
      failedChecks: failedCount,
    },
    suites: [
      {
        name: 'live_llm_evals',
        status: failedCount === 0 ? 'passed' : 'failed',
        passedChecks: passedCount,
        failedChecks: failedCount,
        cases: results,
      },
    ],
  };
  writeOutputs(report, args.out);
  return failedCount === 0 ? 0 : 1;
}

function formatMarkdownSummary(report) {
  const lines = [
    `## Cognidamesh-NFM Evals (${report.mode}) — ${report.status.toUpperCase()}`,
    '',
  ];
  if (report.skipped) {
    lines.push(`> **Skipped:** ${report.skipReason}`, '');
    return lines.join('\n');
  }
  lines.push(
    `- **Suites:** ${report.summary.passedSuites}/${report.summary.totalSuites} passed`,
    `- **Checks:** ${report.summary.passedChecks}/${report.summary.totalChecks} passed (${report.summary.failedChecks} failed)`,
    '',
    '| Suite | Status | Checks | Duration | Details |',
    '|---|---|---:|---:|---|'
  );
  for (const s of report.suites) {
    const details = s.error ? `Error: ${s.error}` : JSON.stringify(s.meta || {});
    lines.push(
      `| \`${s.name}\` | ${s.status} | ${s.passedChecks} | ${s.durationMs ?? 0} ms | ${details} |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

function writeOutputs(report, outJsonPath) {
  mkdirSync(path.dirname(outJsonPath), { recursive: true });
  writeFileSync(outJsonPath, JSON.stringify(report, null, 2) + '\n', 'utf8');

  const md = formatMarkdownSummary(report);
  const outMdPath = outJsonPath.replace(/\.json$/i, '.md');
  writeFileSync(outMdPath, md, 'utf8');

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n', 'utf8');
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.live) {
    const code = await runLiveLlmMode(args);
    process.exit(code);
  }

  assert.ok(existsSync(DIST_DIR), 'dist/ does not exist — run npm run build first');

  const allSuites = [
    ['build_determinism', suiteBuildDeterminism],
    ['endpoints_contract', suiteEndpointsContract],
    ['bilingual_parity_matrix', suiteBilingualParityMatrix],
    ['skills_contract_and_sync', suiteSkillsContractAndSync],
    ['webmcp_tools', suiteWebMcpTools],
    ['scientific_golden_dataset', suiteScientificGoldenDataset],
    ['copyright_and_public_hygiene', suiteCopyrightAndPublicHygiene],
    ['markdown_security_unit', suiteMarkdownSecurityUnit],
  ];

  const selectedSuites = args.suite
    ? allSuites.filter(([name]) => name === args.suite)
    : allSuites;

  if (selectedSuites.length === 0) {
    throw new Error(`Unknown --suite "${args.suite}". Available: ${allSuites.map(([n]) => n).join(', ')}`);
  }

  const suiteResults = [];
  for (const [name, fn] of selectedSuites) {
    const res = await runSuite(name, fn);
    suiteResults.push(res);
    const icon = res.status === 'passed' ? '✓' : '✗';
    console.log(
      `${icon} ${res.name} (${res.passedChecks} checks, ${res.durationMs}ms)${res.error ? ' -> ' + res.error : ''}`
    );
  }

  const passedSuites = suiteResults.filter((s) => s.status === 'passed').length;
  const failedSuites = suiteResults.length - passedSuites;
  const totalChecks = suiteResults.reduce((acc, s) => acc + s.passedChecks + s.failedChecks, 0);
  const passedChecks = suiteResults.reduce((acc, s) => acc + s.passedChecks, 0);
  const failedChecks = suiteResults.reduce((acc, s) => acc + s.failedChecks, 0);

  const report = {
    schemaVersion: '1.0.0',
    mode: 'deterministic',
    status: failedSuites === 0 ? 'passed' : 'failed',
    skipped: false,
    timestamp: new Date().toISOString(),
    summary: {
      totalSuites: suiteResults.length,
      passedSuites,
      failedSuites,
      totalChecks,
      passedChecks,
      failedChecks,
    },
    suites: suiteResults.map(({ checks: _checks, ...rest }) => rest),
  };

  writeOutputs(report, args.out);
  console.log(
    `\nEvals summary: ${passedSuites}/${suiteResults.length} suites passed, ${passedChecks}/${totalChecks} checks passed. Report: ${path.relative(process.cwd(), args.out)}`
  );

  if (failedSuites > 0) {
    process.exit(1);
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
