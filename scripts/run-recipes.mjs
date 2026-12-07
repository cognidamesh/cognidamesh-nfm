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
  RECIPES_DIR,
  REPO_ROOT,
  startStaticServer,
} from '../recipes/lib/helpers.mjs';

const RESULTS_DIR = path.join(RECIPES_DIR, 'results');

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
  console.log(`Cognidamesh-NFM Recipes Runner

Usage:
  node scripts/run-recipes.mjs --list
  node scripts/run-recipes.mjs <id> --manual [--base-url <url>]
  node scripts/run-recipes.mjs <id> [--base-url <url>] [--strict]
  node scripts/run-recipes.mjs --all [--include-live] [--strict] [--out <path>]

Examples:
  npm run recipe -- --list
  npm run recipe -- 02 --manual
  npm run recipe -- 08-post-deploy-live-smoke --base-url https://nfm.cognidamesh.org
  npm run test:recipes
`);
}

async function discoverRecipes() {
  const entries = readdirSync(RECIPES_DIR, { withFileTypes: true })
    .filter((e) => e.isFile() && /^\d{2}-.*\.mjs$/.test(e.name))
    .map((e) => e.name)
    .sort();

  const recipes = [];
  for (const file of entries) {
    const mod = await import(pathToFileURL(path.join(RECIPES_DIR, file)).href);
    const recipe = mod.default;
    if (!recipe || !recipe.id || !Array.isArray(recipe.steps)) {
      throw new Error(`Invalid recipe module: recipes/${file}`);
    }
    recipes.push({ file, ...recipe });
  }
  return recipes;
}

function resolveRecipe(recipes, query) {
  if (!query) return null;
  const trimmed = String(query).trim();
  const padded = /^\d+$/.test(trimmed) ? trimmed.padStart(2, '0') : trimmed;
  return (
    recipes.find((r) => r.id === trimmed) ||
    recipes.find((r) => r.number === padded) ||
    recipes.find((r) => r.id.startsWith(`${padded}-`)) ||
    null
  );
}

function printRecipesList(recipes) {
  console.log('Cognidamesh-NFM — Recipes disponibles :\n');
  for (const r of recipes) {
    console.log(
      `  ${r.id.padEnd(36)} [${r.scope.padEnd(5)}] (${r.steps.length} étapes) — ${r.objective}`
    );
  }
  console.log('\nCommandes :');
  console.log('  npm run recipe -- <id> --manual   Afficher le guide manuel pas à pas');
  console.log('  npm run recipe -- <id>            Exécuter la recipe');
  console.log('  npm run test:recipes              Exécuter toutes les recipes locales (01..07)');
}

function printManualGuide(recipe, explicitBaseUrl) {
  const baseUrl =
    explicitBaseUrl ||
    recipe.defaultBaseUrl ||
    (recipe.scope === 'live' ? DEFAULT_LIVE_URL : 'http://127.0.0.1:8080');

  console.log(`================================================================`);
  console.log(`RECIPE ${recipe.id} — MODE MANUEL`);
  console.log(`Titre    : ${recipe.title}`);
  console.log(`Scope    : ${recipe.scope}`);
  console.log(`Objectif : ${recipe.objective}`);
  console.log(`Cible    : ${baseUrl}`);
  if (recipe.scope === 'local' && !explicitBaseUrl) {
    console.log(`Serveur  : lancer "npm run preview" dans un autre terminal (port 8080)`);
  }
  console.log(`================================================================`);

  if (Array.isArray(recipe.prerequisites) && recipe.prerequisites.length > 0) {
    console.log('\nPrérequis :');
    for (const p of recipe.prerequisites) {
      console.log(`  - ${p}`);
    }
  }

  recipe.steps.forEach((step, idx) => {
    const manual = step.manual || {};
    console.log(`\n--- Étape ${idx + 1}/${recipe.steps.length} : ${step.title} (${step.id}) ---`);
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

async function executeRecipe(recipe, { baseUrl, strict }) {
  const start = Date.now();
  const tempDirs = new Set();
  const stepResults = [];
  const state = {};
  let failed = false;

  console.log(`\n▶ [${recipe.id}] ${recipe.title} (baseUrl=${baseUrl})`);

  try {
    const ctx = {
      baseUrl,
      strict,
      repoRoot: REPO_ROOT,
      distDir: DIST_DIR,
      state,
      trackTempDir: (prefix) => createTempDir(prefix, tempDirs),
    };

    for (const step of recipe.steps) {
      if (failed) {
        stepResults.push({
          id: step.id,
          title: step.title,
          status: 'skipped',
          durationMs: 0,
          detail: 'Skipped due to earlier step failure in recipe',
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
    id: recipe.id,
    number: recipe.number,
    title: recipe.title,
    scope: recipe.scope,
    status: failedSteps === 0 ? 'passed' : 'failed',
    durationMs: Date.now() - start,
    totalSteps: recipe.steps.length,
    passedSteps,
    failedSteps,
    skippedSteps,
    warningsCount,
    steps: stepResults,
  };
}

function formatMarkdownSummary(report) {
  const lines = [
    `## Cognidamesh-NFM Recipes (${report.mode}) — ${report.status.toUpperCase()}`,
    '',
    `- **Recipes:** ${report.summary.passedRecipes}/${report.summary.totalRecipes} passed (${report.summary.failedRecipes} failed)`,
    `- **Steps:** ${report.summary.passedSteps}/${report.summary.totalSteps} passed (${report.summary.failedSteps} failed, ${report.summary.warningsCount} warnings)`,
    `- **Duration:** ${report.durationMs} ms`,
    '',
    '| Recipe | Scope | Status | Steps | Duration | Summary |',
    '|---|---|---|---:|---:|---|',
  ];

  for (const r of report.recipes) {
    const failedStep = r.steps.find((s) => s.status === 'failed');
    const summaryText = failedStep
      ? `Failed at \`${failedStep.id}\`: ${failedStep.error}`
      : r.steps.map((s) => s.detail).filter(Boolean).slice(-1)[0] || 'OK';
    lines.push(
      `| \`${r.id}\` | ${r.scope} | ${r.status} | ${r.passedSteps}/${r.totalSteps} | ${r.durationMs} ms | ${summaryText.replace(/\|/g, '\\|')} |`
    );
  }
  lines.push('');

  if (report.recipes.length === 1) {
    const single = report.recipes[0];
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
  const recipes = await discoverRecipes();

  if (args.list) {
    printRecipesList(recipes);
    return;
  }

  if (!args.all) {
    if (!args.target) {
      printUsage();
      process.exit(1);
    }
    const recipe = resolveRecipe(recipes, args.target);
    if (!recipe) {
      throw new Error(`Unknown recipe "${args.target}". Run --list to see available recipes.`);
    }

    if (args.manual) {
      printManualGuide(recipe, args.baseUrl);
      return;
    }

    let serverHandle = null;
    try {
      let baseUrl = args.baseUrl || recipe.defaultBaseUrl;
      if (!baseUrl && recipe.scope === 'local') {
        if (!existsSync(DIST_DIR)) {
          execFileSync('npm', ['run', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
        }
        serverHandle = await startStaticServer(DIST_DIR);
        baseUrl = serverHandle.baseUrl;
      }
      if (!baseUrl) {
        baseUrl = DEFAULT_LIVE_URL;
      }

      const result = await executeRecipe(recipe, { baseUrl, strict: args.strict });
      const singleReport = {
        schemaVersion: '1.0.0',
        mode: recipe.scope,
        status: result.status,
        timestamp: new Date().toISOString(),
        durationMs: result.durationMs,
        summary: {
          totalRecipes: 1,
          passedRecipes: result.status === 'passed' ? 1 : 0,
          failedRecipes: result.status === 'passed' ? 0 : 1,
          totalSteps: result.totalSteps,
          passedSteps: result.passedSteps,
          failedSteps: result.failedSteps,
          warningsCount: result.warningsCount,
        },
        recipes: [result],
      };

      if (args.outExplicit) {
        writeReport(singleReport, args.out);
      } else if (process.env.GITHUB_STEP_SUMMARY) {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, formatMarkdownSummary(singleReport) + '\n', 'utf8');
      }

      console.log(
        `\nRecipe ${result.id}: ${result.status.toUpperCase()} (${result.passedSteps}/${result.totalSteps} steps, ${result.durationMs}ms)`
      );
      if (result.status !== 'passed') {
        process.exitCode = 1;
      }
    } finally {
      if (serverHandle) await serverHandle.close();
    }
    return;
  }

  // --all mode (automated test suite for recipes 01..07 by default)
  const selected = args.includeLive
    ? recipes
    : recipes.filter((r) => r.scope === 'local');

  const runStart = Date.now();
  let serverHandle = null;
  const results = [];

  try {
    if (!existsSync(DIST_DIR)) {
      execFileSync('npm', ['run', 'build'], { cwd: REPO_ROOT, stdio: 'inherit' });
    }
    serverHandle = await startStaticServer(DIST_DIR);
    console.log(`Serving dist/ on ephemeral local server ${serverHandle.baseUrl}`);

    for (const recipe of selected) {
      const targetUrl =
        recipe.scope === 'live'
          ? args.baseUrl || recipe.defaultBaseUrl || DEFAULT_LIVE_URL
          : args.baseUrl || serverHandle.baseUrl;
      const res = await executeRecipe(recipe, { baseUrl: targetUrl, strict: args.strict });
      results.push(res);
    }
  } finally {
    if (serverHandle) await serverHandle.close();
  }

  const passedRecipes = results.filter((r) => r.status === 'passed').length;
  const failedRecipes = results.length - passedRecipes;
  const totalSteps = results.reduce((acc, r) => acc + r.totalSteps, 0);
  const passedSteps = results.reduce((acc, r) => acc + r.passedSteps, 0);
  const failedSteps = results.reduce((acc, r) => acc + r.failedSteps, 0);
  const warningsCount = results.reduce((acc, r) => acc + r.warningsCount, 0);

  const report = {
    schemaVersion: '1.0.0',
    mode: args.includeLive ? 'local+live' : 'local',
    status: failedRecipes === 0 ? 'passed' : 'failed',
    timestamp: new Date().toISOString(),
    durationMs: Date.now() - runStart,
    summary: {
      totalRecipes: results.length,
      passedRecipes,
      failedRecipes,
      totalSteps,
      passedSteps,
      failedSteps,
      warningsCount,
    },
    recipes: results,
  };

  writeReport(report, args.out);
  console.log(
    `\nRecipes summary: ${passedRecipes}/${results.length} recipes passed, ${passedSteps}/${totalSteps} steps passed (${report.durationMs}ms). Report: ${path.relative(REPO_ROOT, args.out)}`
  );

  if (failedRecipes > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
