// SPDX-License-Identifier: Apache-2.0
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  cleanupTempDirs,
  createTempDir,
  DEFAULT_LIVE_URL,
  DIST_DIR,
  QA_DIR,
  REPO_ROOT,
  startStaticServer,
} from '../qa/lib/helpers.mjs';

const RESULTS_DIR = path.join(QA_DIR, 'results');

function parseArgs(argv) {
  const args = {
    list: false,
    all: false,
    manual: false,
    includeLive: false,
    strict: false,
    baseUrl: null,
    out: path.join(RESULTS_DIR, 'latest.json'),
    outExplicit: false,
    target: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--list' || token === '-l') {
      args.list = true;
    } else if (token === '--all' || token === '-a') {
      args.all = true;
    } else if (token === '--manual' || token === '-m') {
      args.manual = true;
    } else if (token === '--include-live') {
      args.includeLive = true;
    } else if (token === '--strict') {
      args.strict = true;
    } else if (token === '--base-url' && argv[i + 1]) {
      args.baseUrl = argv[i + 1].replace(/\/+$/, '');
      i += 1;
    } else if (token === '--out' && argv[i + 1]) {
      args.out = path.resolve(argv[i + 1]);
      args.outExplicit = true;
      i += 1;
    } else if (token === '--help' || token === '-h') {
      printUsage();
      process.exit(0);
    } else if (!token.startsWith('-') && !args.target) {
      args.target = token;
    } else {
      throw new Error(`Unknown or incomplete argument: ${token}`);
    }
  }
  return args;
}

function printUsage() {
  console.log(`Cognidamesh-NFM QA Runner

Usage:
  node scripts/run-qa.mjs --list
  node scripts/run-qa.mjs <id> --manual [--base-url <url>]
  node scripts/run-qa.mjs <id> [--base-url <url>] [--strict]
  node scripts/run-qa.mjs --all [--include-live] [--strict] [--out <path>]

Examples:
  npm run qa -- --list
  npm run qa -- 02 --manual
  npm run qa -- 08-post-deploy-live-smoke --base-url https://nfm.cognidamesh.org
  npm run test:qa
`);
}

async function discoverQaModules() {
  const entries = readdirSync(QA_DIR, { withFileTypes: true })
    .filter((e) => e.isFile() && /^\d{2}-.*\.mjs$/.test(e.name))
    .map((e) => e.name)
    .sort();

  const modules = [];
  for (const file of entries) {
    const mod = await import(pathToFileURL(path.join(QA_DIR, file)).href);
    const qaModule = mod.default;
    if (!qaModule || !qaModule.id || !Array.isArray(qaModule.steps)) {
      throw new Error(`Invalid QA module: qa/${file}`);
    }
    modules.push({ file, ...qaModule });
  }
  return modules;
}

function resolveQaModule(modules, query) {
  if (!query) return null;
  const trimmed = String(query).trim();
  const padded = /^\d+$/.test(trimmed) ? trimmed.padStart(2, '0') : trimmed;
  return (
    modules.find((r) => r.id === trimmed) ||
    modules.find((r) => r.number === padded) ||
    modules.find((r) => r.id.startsWith(`${padded}-`)) ||
    null
  );
}

function printQaList(modules) {
  console.log('Cognidamesh-NFM — Suites QA disponibles :\n');
  for (const r of modules) {
    console.log(
      `  ${r.id.padEnd(36)} [${r.scope.padEnd(5)}] (${r.steps.length} étapes) — ${r.objective}`
    );
  }
  console.log('\nCommandes :');
  console.log('  npm run qa -- <id> --manual   Afficher le guide manuel pas à pas');
  console.log('  npm run qa -- <id>            Exécuter le scénario QA');
  console.log('  npm run test:qa               Exécuter tous les scénarios QA locaux (01..07)');
}

function printManualGuide(qaModule, explicitBaseUrl) {
  const baseUrl =
    explicitBaseUrl ||
    qaModule.defaultBaseUrl ||
    (qaModule.scope === 'live' ? DEFAULT_LIVE_URL : 'http://127.0.0.1:8080');

  console.log(`================================================================`);
  console.log(`QA ${qaModule.id} — MODE MANUEL`);
  console.log(`Titre    : ${qaModule.title}`);
  console.log(`Scope    : ${qaModule.scope}`);
  console.log(`Objectif : ${qaModule.objective}`);
  console.log(`Cible    : ${baseUrl}`);
  if (qaModule.scope === 'local' && !explicitBaseUrl) {
    console.log(`Serveur  : lancer "npm run preview" dans un autre terminal (port 8080)`);
  }
  console.log(`================================================================`);

  if (Array.isArray(qaModule.prerequisites) && qaModule.prerequisites.length > 0) {
    console.log('\nPrérequis :');
    for (const p of qaModule.prerequisites) {
      console.log(`  - ${p}`);
    }
  }

  qaModule.steps.forEach((step, idx) => {
    const manual = step.manual || {};
    console.log(`\n--- Étape ${idx + 1}/${qaModule.steps.length} : ${step.title} (${step.id}) ---`);
    if (manual.description) {
      console.log(manual.description);
    }
    const urls = typeof manual.urls === 'function' ? manual.urls(baseUrl) : manual.urls || [];
    if (urls.length > 0) {
      console.log('\nURLs à ouvrir / vérifier :');
      for (const u of urls) console.log(`  ${u}`);
    }
    const cmds =
      typeof manual.commands === 'function' ? manual.commands(baseUrl) : manual.commands || [];
    if (cmds.length > 0) {
      console.log('\nCommandes :');
      for (const c of cmds) console.log(`  ${c}`);
    }
    const exp = manual.expected || [];
    if (exp.length > 0) {
      console.log('\nCritères de succès attendus :');
      for (const e of exp) console.log(`  [ ] ${e}`);
    }
  });
  console.log('');
}

async function executeQaModule(qaModule, { baseUrl, strict }) {
  const start = Date.now();
  const tempDirs = new Set();
  const stepResults = [];
  const state = {};
  let failed = false;

  console.log(`\n▶ [${qaModule.id}] ${qaModule.title} (baseUrl=${baseUrl})`);

  try {
    const ctx = {
      baseUrl,
      strict,
      repoRoot: REPO_ROOT,
      distDir: DIST_DIR,
      state,
      trackTempDir: (prefix) => createTempDir(prefix, tempDirs),
    };

    for (const step of qaModule.steps) {
      if (failed) {
        stepResults.push({
          id: step.id,
          title: step.title,
          status: 'skipped',
          durationMs: 0,
          detail: 'Skipped due to earlier step failure in QA scenario',
          warnings: [],
        });
        console.log(`  - SKIP ${step.id}`);
        continue;
      }

      const stepStart = Date.now();
      try {
        const res = await step.run(ctx);
        const detail = typeof res === 'string' ? res : res?.detail || 'OK';
        const warnings = Array.isArray(res?.warnings) ? res.warnings : [];
        const durationMs = Date.now() - stepStart;
        stepResults.push({
          id: step.id,
          title: step.title,
          status: 'passed',
          durationMs,
          detail,
          warnings,
        });
        console.log(`  ✓ ${step.id} (${durationMs}ms) — ${detail}`);
        for (const w of warnings) {
          console.log(`    ⚠ ${w}`);
        }
      } catch (err) {
        failed = true;
        const durationMs = Date.now() - stepStart;
        const msg = err instanceof Error ? err.message : String(err);
        stepResults.push({
          id: step.id,
          title: step.title,
          status: 'failed',
          durationMs,
          error: msg,
          warnings: [],
        });
        console.error(`  ✗ ${step.id} (${durationMs}ms) — ${msg}`);
      }
    }
  } finally {
    cleanupTempDirs(tempDirs);
  }

  const passedSteps = stepResults.filter((s) => s.status === 'passed').length;
  const failedSteps = stepResults.filter((s) => s.status === 'failed').length;
  const skippedSteps = stepResults.filter((s) => s.status === 'skipped').length;
  const warningsCount = stepResults.reduce((acc, s) => acc + (s.warnings?.length || 0), 0);

  return {
    id: qaModule.id,
    number: qaModule.number,
    title: qaModule.title,
    scope: qaModule.scope,
    status: failedSteps === 0 ? 'passed' : 'failed',
    durationMs: Date.now() - start,
    totalSteps: qaModule.steps.length,
    passedSteps,
    failedSteps,
    skippedSteps,
    warningsCount,
    steps: stepResults,
  };
}

function formatMarkdownSummary(report) {
  const scenarios = report.scenarios || report.recipes || [];
  const passedCount = report.summary.passedScenarios ?? report.summary.passedRecipes;
  const totalCount = report.summary.totalScenarios ?? report.summary.totalRecipes;
  const failedCount = report.summary.failedScenarios ?? report.summary.failedRecipes;
  const lines = [
    `## Cognidamesh-NFM QA (${report.mode}) — ${report.status.toUpperCase()}`,
    '',
    `- **Scenarios:** ${passedCount}/${totalCount} passed (${failedCount} failed)`,
    `- **Steps:** ${report.summary.passedSteps}/${report.summary.totalSteps} passed (${report.summary.failedSteps} failed, ${report.summary.warningsCount} warnings)`,
    `- **Duration:** ${report.durationMs} ms`,
    '',
    '| Scenario | Scope | Status | Steps | Duration | Summary |',
    '|---|---|---|---:|---:|---|',
  ];

  for (const r of scenarios) {
    const failedStep = r.steps.find((s) => s.status === 'failed');
    const summaryText = failedStep
      ? `Failed at \`${failedStep.id}\`: ${failedStep.error}`
      : r.steps.map((s) => s.detail).filter(Boolean).slice(-1)[0] || 'OK';
    lines.push(
      `| \`${r.id}\` | ${r.scope} | ${r.status} | ${r.passedSteps}/${r.totalSteps} | ${r.durationMs} ms | ${summaryText.replace(/\|/g, '\\|')} |`
    );
  }
  lines.push('');

  if (scenarios.length === 1) {
    const single = scenarios[0];
    lines.push('### Step details', '', '| Step | Status | Duration | Detail |', '|---|---|---:|---|');
    const warnings = [];
    for (const s of single.steps) {
      const detailText = (s.error ? `Error: ${s.error}` : s.detail || 'OK').replace(/\|/g, '\\|');
      lines.push(`| \`${s.id}\` | ${s.status} | ${s.durationMs} ms | ${detailText} |`);
      for (const w of s.warnings || []) {
        warnings.push(`${s.id}: ${w}`);
      }
    }
    lines.push('');
    if (warnings.length > 0) {
      lines.push('### Warnings', '');
      for (const w of warnings) {
        lines.push(`- ${w}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n');
}

function writeReport(report, outJsonPath) {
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
  const modules = await discoverQaModules();

  if (args.list) {
    printQaList(modules);
    return;
  }

  if (!args.all) {
    if (!args.target) {
      printUsage();
      process.exit(1);
    }
    const qaModule = resolveQaModule(modules, args.target);
    if (!qaModule) {
      throw new Error(`Unknown QA scenario "${args.target}". Run --list to see available scenarios.`);
    }

    if (args.manual) {
      printManualGuide(qaModule, args.baseUrl);
      return;
    }

    let serverHandle = null;
    try {
      let baseUrl = args.baseUrl || qaModule.defaultBaseUrl;
      if (!baseUrl && qaModule.scope === 'local') {
        if (!existsSync(DIST_DIR)) {
          execFileSync('npm', ['run', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
        }
        serverHandle = await startStaticServer(DIST_DIR);
        baseUrl = serverHandle.baseUrl;
      }
      if (!baseUrl) {
        baseUrl = DEFAULT_LIVE_URL;
      }

      const result = await executeQaModule(qaModule, { baseUrl, strict: args.strict });
      const singleReport = {
        schemaVersion: '1.0.0',
        mode: qaModule.scope,
        status: result.status,
        timestamp: new Date().toISOString(),
        durationMs: result.durationMs,
        summary: {
          totalScenarios: 1,
          passedScenarios: result.status === 'passed' ? 1 : 0,
          failedScenarios: result.status === 'passed' ? 0 : 1,
          totalSteps: result.totalSteps,
          passedSteps: result.passedSteps,
          failedSteps: result.failedSteps,
          warningsCount: result.warningsCount,
        },
        scenarios: [result],
      };

      if (args.outExplicit) {
        writeReport(singleReport, args.out);
      } else if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, formatMarkdownSummary(singleReport) + '\n', 'utf8');
      }

      console.log(
        `\nQA ${result.id}: ${result.status.toUpperCase()} (${result.passedSteps}/${result.totalSteps} steps, ${result.durationMs}ms)`
      );
      if (result.status !== 'passed') {
        process.exitCode = 1;
      }
    } finally {
      if (serverHandle) await serverHandle.close();
    }
    return;
  }

  // --all mode (automated test suite for QA scenarios 01..07 by default)
  const selected = args.includeLive
    ? modules
    : modules.filter((r) => r.scope === 'local');

  const runStart = Date.now();
  let serverHandle = null;
  const results = [];

  try {
    if (!existsSync(DIST_DIR)) {
      execFileSync('npm', ['run', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
    }
    serverHandle = await startStaticServer(DIST_DIR);
    console.log(`Serving dist/ on ephemeral local server ${serverHandle.baseUrl}`);

    for (const qaModule of selected) {
      const targetUrl =
        qaModule.scope === 'live'
          ? args.baseUrl || qaModule.defaultBaseUrl || DEFAULT_LIVE_URL
          : args.baseUrl || serverHandle.baseUrl;
      const res = await executeQaModule(qaModule, { baseUrl: targetUrl, strict: args.strict });
      results.push(res);
    }
  } finally {
    if (serverHandle) await serverHandle.close();
  }

  const passedScenarios = results.filter((r) => r.status === 'passed').length;
  const failedScenarios = results.length - passedScenarios;
  const totalSteps = results.reduce((acc, r) => acc + r.totalSteps, 0);
  const passedSteps = results.reduce((acc, r) => acc + r.passedSteps, 0);
  const failedSteps = results.reduce((acc, r) => acc + r.failedSteps, 0);
  const warningsCount = results.reduce((acc, r) => acc + r.warningsCount, 0);

  const report = {
    schemaVersion: '1.0.0',
    mode: args.includeLive ? 'local+live' : 'local',
    status: failedScenarios === 0 ? 'passed' : 'failed',
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - runStart,
    summary: {
      totalScenarios: results.length,
      passedScenarios,
      failedScenarios,
      totalSteps,
      passedSteps,
      failedSteps,
      warningsCount,
    },
    scenarios: results,
  };

  writeReport(report, args.out);
  console.log(
    `\nQA summary: ${passedScenarios}/${results.length} scenarios passed, ${passedSteps}/${totalSteps} steps passed (${report.durationMs}ms). Report: ${path.relative(REPO_ROOT, args.out)}`
  );

  if (failedScenarios > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
