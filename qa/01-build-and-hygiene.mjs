// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { FORBIDDEN_PATTERNS } from '../scripts/check.mjs';
import { fetchWithTimeout, joinUrl, walkFiles } from './lib/helpers.mjs';

const TRACKER_OR_FONT_PATTERNS = [
  /googletagmanager\.com/i,
  /google-analytics\.com/i,
  /fonts\.googleapis\.com/i,
  /fonts\.gstatic\.com/i,
  /doubleclick\.net/i,
  /connect\.facebook\.net/i,
  /\bmatomo\b/i,
  /plausible\.io/i,
  /hotjar\.com/i,
  /segment\.com/i,
];

export default {
  id: '01-build-and-hygiene',
  number: '01',
  title: 'Build propre, contrôle global et hygiène zéro tracker',
  scope: 'local',
  objective:
    'Vérifier que npm run build et npm run check réussissent sans erreur, sans tracker tiers, sans cookie ni motif interdit.',
  prerequisites: ['Node.js >= 22', 'Dépendances npm installées (npm ci)'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'clean-build',
      title: 'Exécuter npm run build et vérifier les artefacts critiques de dist/',
      manual: {
        description: 'Générer le site statique dans dist/ et contrôler la présence des fichiers racines.',
        commands: () => [
          'npm run build',
          'ls -la dist/ dist/api/ dist/skills/',
        ],
        expected: [
          'Code de sortie 0',
          'dist/index.html, dist/api/catalog.json, dist/api/catalog.{fr,en}.json, dist/llms.txt, dist/{fr,en}/llms.txt, dist/skills/index.json, dist/LICENSE.txt, dist/LICENSE-CONTENT.txt, dist/NOTICE.txt, dist/CNAME, dist/sitemap.xml et dist/404.html existent',
        ],
      },
      async run(ctx) {
        const out = execFileSync('npm', ['run', 'build'], {
          cwd: ctx.repoRoot,
          encoding: 'utf8',
        });
        const required = [
          'index.html',
          'api/catalog.json',
          'api/catalog.fr.json',
          'api/catalog.en.json',
          'llms.txt',
          'fr/llms.txt',
          'en/llms.txt',
          'llms-full.txt',
          'fr/llms-full.txt',
          'en/llms-full.txt',
          'skills/index.json',
          '.well-known/agent-skills/index.json',
          '.well-known/skills/index.json',
          '.well-known/agent-card.json',
          'LICENSE.txt',
          'LICENSE-CONTENT.txt',
          'NOTICE.txt',
          'CNAME',
          'sitemap.xml',
          '404.html',
        ];
        for (const rel of required) {
          assert.equal(existsSync(path.join(ctx.distDir, rel)), true, `Missing dist/${rel}`);
        }
        assert.match(out, /Built\s+\d+\s+HTML pages/i, 'Expected build summary line');
        return `${required.length} artefacts critiques vérifiés dans dist/`;
      },
    },
    {
      id: 'full-check',
      title: 'Exécuter npm run check (syntaxe JS, parité FR/EN, schémas, liens, a11y)',
      manual: {
        description: 'Lancer la vérification automatisée complète du dépôt et du build.',
        commands: () => ['npm run check'],
        expected: [
          'Code de sortie 0',
          'Toutes les étapes ✓ (syntaxe JS, hygiène sources, parité FR/EN, dist/, endpoints, liens internes 0 cassé)',
        ],
      },
      async run(ctx) {
        const out = execFileSync('npm', ['run', 'check'], {
          cwd: ctx.repoRoot,
          encoding: 'utf8',
        });
        assert.match(out, /JS syntax check passed/, 'Missing JS syntax check confirmation');
        assert.match(out, /FR\/EN 1:1 file parity verified/, 'Missing FR/EN parity confirmation');
        assert.match(out, /0 broken, a11y\/security clean/, 'Missing HTML links/a11y confirmation');
        return 'npm run check passé (0 erreur)';
      },
    },
    {
      id: 'zero-trackers-cookies-csp',
      title: 'Vérifier absence de trackers tiers, cookies, polices externes et présence CSP',
      manual: {
        description: 'Contrôler que les pages HTML/JS/CSS n’embarquent aucun tracker ni cookie et exposent une CSP stricte.',
        commands: (baseUrl) => [
          `curl -sSI "${baseUrl}/" | grep -i set-cookie || echo "OK: aucun Set-Cookie"`,
          `grep -rnE "googletagmanager|google-analytics|fonts\\.googleapis|matomo|plausible|document\\.cookie" dist/ || echo "OK: 0 tracker"`,
          `grep -c "Content-Security-Policy" dist/fr/index.html`,
        ],
        expected: [
          'Aucun en-tête Set-Cookie sur HTTP /',
          '0 référence à un tracker tiers, police distante ou document.cookie',
          'Balise meta Content-Security-Policy présente sur 100 % des pages HTML',
        ],
      },
      async run(ctx) {
        const distFiles = walkFiles(ctx.distDir);
        const textFiles = distFiles.filter((f) => /\.(html|js|css)$/i.test(f));
        const htmlFiles = distFiles.filter((f) => f.endsWith('.html'));
        assert.ok(htmlFiles.length >= 264, `Expected >= 264 HTML files, got ${htmlFiles.length}`);

        for (const rel of textFiles) {
          const raw = readFileSync(path.join(ctx.distDir, rel), 'utf8');
          for (const pat of TRACKER_OR_FONT_PATTERNS) {
            assert.equal(pat.test(raw), false, `Tracker/font pattern ${pat} found in dist/${rel}`);
          }
          if (rel.endsWith('.js')) {
            assert.equal(/document\.cookie/i.test(raw), false, `document.cookie found in dist/${rel}`);
          }
        }

        for (const relHtml of htmlFiles) {
          const html = readFileSync(path.join(ctx.distDir, relHtml), 'utf8');
          assert.equal(
            html.includes('<meta http-equiv="Content-Security-Policy"'),
            true,
            `Missing CSP meta tag in dist/${relHtml}`
          );
        }

        const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/'));
        assert.equal(res.status, 200, `Expected HTTP 200 on /, got ${res.status}`);
        assert.equal(res.headers.get('set-cookie'), null, 'Unexpected Set-Cookie header on /');

        return `${textFiles.length} fichiers dist/ scannés, ${htmlFiles.length} CSP vérifiées, 0 Set-Cookie`;
      },
    },
    {
      id: 'forbidden-patterns-hygiene',
      title: 'Vérifier zéro motif interdit dans dist/, scripts/, qa/, recipes/ et Makefile',
      manual: {
        description: 'Contrôler qu’aucun motif sensible ou interne ne fuite dans les fichiers générés ou les scripts.',
        commands: () => ['node -e "import(\'./scripts/check.mjs\').then(m => m.runChecks())"'],
        expected: ['0 correspondance avec FORBIDDEN_PATTERNS sur l’ensemble des fichiers contrôlés'],
      },
      async run(ctx) {
        const targets = [
          ...walkFiles(ctx.distDir)
            .filter((f) => /\.(html|md|txt|json|xml|css|js|svg)$/i.test(f))
            .map((f) => path.join('dist', f)),
          ...walkFiles(path.join(ctx.repoRoot, 'scripts')).map((f) => path.join('scripts', f)),
          ...walkFiles(path.join(ctx.repoRoot, 'qa'), undefined, {
            excludeDirs: ['node_modules', '.git', 'results'],
          }).map((f) => path.join('qa', f)),
          ...walkFiles(path.join(ctx.repoRoot, 'recipes'), undefined, {
            excludeDirs: ['node_modules', '.git', 'results'],
          }).map((f) => path.join('recipes', f)),
          'Makefile',
        ];
        let scanned = 0;
        for (const rel of targets) {
          const full = path.join(ctx.repoRoot, rel);
          if (!existsSync(full)) continue;
          const raw = readFileSync(full, 'utf8');
          scanned += 1;
          for (const pat of FORBIDDEN_PATTERNS) {
            assert.equal(pat.test(raw), false, `Forbidden pattern ${pat} matched in ${rel}`);
          }
        }
        return `${scanned} fichiers scannés contre FORBIDDEN_PATTERNS (0 match)`;
      },
    },
  ],
};
