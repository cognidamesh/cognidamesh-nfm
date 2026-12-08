// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

function assertLlmsFormat(txt, label) {
  const lines = txt.split(/\r?\n/);
  assert.ok(lines[0]?.startsWith('# '), `${label} must start with H1`);
  assert.equal(txt.includes('\n> '), true, `${label} missing summary blockquote`);
  assert.equal(/^###\s+/m.test(txt), false, `${label} must not contain ### headings`);
  assert.equal(/^## Optional$/m.test(txt), true, `${label} missing ## Optional`);
  for (const line of lines) {
    if (line.startsWith('- ')) {
      assert.match(
        line,
        /^- \[[^\]]+\]\(https:\/\/nfm\.cognidamesh\.org\/[^\s)]+\)(?:: .+)?$/,
        `${label} invalid bullet: ${line}`
      );
    }
  }
}

export default {
  id: '04-ai-endpoints-discovery',
  number: '04',
  title: 'Découverte agentique : AGENTS.md, llms.txt, catalog.json, skills et link rel',
  scope: 'local',
  objective:
    'Vérifier tous les points d’entrée lisibles par machine (/AGENTS.md, /agents.md, /llms.txt, /fr|en/llms.txt, /api/catalog*.json, /skills/index.json, <route>index.md et balises <link rel="alternate|describedby">).',
  prerequisites: ['Build présent dans dist/ (npm run build)'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'agent-guides-and-llms',
      title: 'Vérifier /AGENTS.md, /agents.md, /llms.txt, /fr/llms.txt et /en/llms.txt',
      manual: {
        description: 'Télécharger les guides agents et index llms.txt et vérifier le format llmstxt.org.',
        commands: (baseUrl) => [
          `for p in /AGENTS.md /agents.md /llms.txt /fr/llms.txt /en/llms.txt; do printf "%-16s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
          `diff -u <(curl -sS "${baseUrl}/AGENTS.md") <(curl -sS "${baseUrl}/agents.md") && echo "OK: AGENTS.md == agents.md"`,
          `curl -sS "${baseUrl}/llms.txt" | head -n 20`,
        ],
        expected: [
          'HTTP 200 sur les 5 endpoints',
          '/AGENTS.md et /agents.md sont identiques',
          'llms.txt respecte H1, blockquote >, sections ## plates et ## Optional',
        ],
      },
      async run(ctx) {
        const agentRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/AGENTS.md'));
        const aliasRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/agents.md'));
        assert.equal(agentRes.status, 200);
        assert.equal(aliasRes.status, 200);
        const agentMd = await agentRes.text();
        const aliasMd = await aliasRes.text();
        assert.equal(agentMd, aliasMd, '/agents.md differs from /AGENTS.md');
        assert.ok(agentMd.includes('Cognidamesh-NFM'));

        for (const p of ['/llms.txt', '/fr/llms.txt', '/en/llms.txt']) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, p));
          assert.equal(res.status, 200, `Expected 200 on ${p}`);
          assertLlmsFormat(await res.text(), p);
        }
        return '/AGENTS.md == /agents.md et 3 fichiers llms.txt conformes';
      },
    },
    {
      id: 'catalog-and-skills-json',
      title: 'Valider /api/catalog.json, catalog.{fr,en}.json et /skills/index.json (SHA-256)',
      manual: {
        description: 'Contrôler les schémas JSON, compteurs, installPrompts et empreintes SHA-256 des skills.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log({schemaVersion:d.schemaVersion, counts:d.counts, skills:d.skills.length});'`,
          `curl -sS "${baseUrl}/skills/index.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log(d.skills.map(s=>({name:s.name, sha256:s.sha256.slice(0,12)})));'`,
        ],
        expected: [
          'schemaVersion === "1.0.0", counts: { perLanguage: 41, fiches: 33, dossiers: 2, corePages: 6 }',
          'catalog.fr.json (41 pages FR) et catalog.en.json (41 pages EN) valides',
          'Les 3 skills dans /skills/index.json ont un sha256 correspondant au /skills/<name>/SKILL.md téléchargé',
        ],
      },
      async run(ctx) {
        const catRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'));
        assert.equal(catRes.status, 200);
        const catalog = await catRes.json();
        assert.equal(catalog.schemaVersion, '1.0.0');
        assert.equal(catalog.project, 'Cognidamesh-NFM');
        assert.deepEqual(catalog.counts, { perLanguage: 41, fiches: 33, dossiers: 2, corePages: 6 });
        assert.ok(catalog.installPrompts?.fr?.length > 50);
        assert.ok(catalog.installPrompts?.en?.length > 50);

        for (const lang of ['fr', 'en']) {
          const r = await fetchWithTimeout(joinUrl(ctx.baseUrl, `/api/catalog.${lang}.json`));
          assert.equal(r.status, 200, `Expected 200 on /api/catalog.${lang}.json`);
          const lc = await r.json();
          assert.equal(lc.language, lang);
          assert.equal(lc.pages?.length, 41);
        }

        const idxRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/skills/index.json'));
        assert.equal(idxRes.status, 200);
        const idx = await idxRes.json();
        assert.equal(idx.skills?.length, 3);
        for (const s of idx.skills) {
          const skRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, `/skills/${s.name}/SKILL.md`));
          assert.equal(skRes.status, 200, `Expected 200 on /skills/${s.name}/SKILL.md`);
          const body = await skRes.text();
          const sha = createHash('sha256').update(body, 'utf8').digest('hex');
          assert.equal(s.sha256, sha, `SHA-256 mismatch for ${s.name}`);
        }
        return 'Catalogues JSON (global + FR + EN) et 3 checksums SHA-256 vérifiés';
      },
    },
    {
      id: 'companion-markdown-routes',
      title: 'Vérifier les 82 endpoints Markdown bruts <route>index.md + /index.md',
      manual: {
        description: 'Vérifier que chaque page HTML dispose de son miroir Markdown brut directement consommable.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/fiches/homeopathie/index.md" | head -n 15`,
          `curl -sS "${baseUrl}/en/dossiers/placebo-nocebo-effets-contextuels/index.md" | head -n 15`,
        ],
        expected: [
          'HTTP 200 sur /index.md et sur les 82 markdownUrl',
          'Chaque fichier localisé commence par un frontmatter YAML "---" valide',
        ],
      },
      async run(ctx) {
        const rootMdRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/index.md'));
        assert.equal(rootMdRes.status, 200, 'Expected 200 on /index.md');
        const rootMd = await rootMdRes.text();
        assert.ok(rootMd.length > 50, '/index.md unexpectedly short');

        const catalog = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'))).json();
        let count = 0;
        for (const lang of ['fr', 'en']) {
          for (const page of catalog.pages[lang]) {
            const mdPath = new URL(page.markdownUrl).pathname;
            const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, mdPath));
            assert.equal(res.status, 200, `Expected 200 on ${mdPath}, got ${res.status}`);
            const text = await res.text();
            assert.equal(text.startsWith('---\n'), true, `${mdPath} missing YAML frontmatter`);
            assert.ok(text.length > 100, `${mdPath} unexpectedly short`);
            count += 1;
          }
        }
        assert.equal(count, 82, `Expected 82 markdown endpoints, checked ${count}`);
        return `${count}/82 endpoints <route>index.md + /index.md vérifiés (HTTP 200 + YAML frontmatter)`;
      },
    },
    {
      id: 'html-discovery-link-tags',
      title: 'Vérifier les balises <link rel="describedby"> et <link rel="alternate"> dans le HTML',
      manual: {
        description: 'Inspecter le <head> des pages HTML pour vérifier la découverte agentique automatique.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/fiches/homeopathie/" | grep -E '<link rel="(describedby|alternate)"'`,
        ],
        expected: [
          '<link rel="describedby" type="text/markdown" href="https://nfm.cognidamesh.org/AGENTS.md">',
          '<link rel="alternate" type="text/markdown" href="https://nfm.cognidamesh.org/<route>index.md">',
        ],
      },
      async run(ctx) {
        const routes = [
          ['/', 'https://nfm.cognidamesh.org/index.md'],
          ['/fr/', 'https://nfm.cognidamesh.org/fr/index.md'],
          ['/en/', 'https://nfm.cognidamesh.org/en/index.md'],
          ['/fr/fiches/', 'https://nfm.cognidamesh.org/fr/fiches/index.md'],
          ['/en/fiches/', 'https://nfm.cognidamesh.org/en/fiches/index.md'],
          ['/fr/fiches/homeopathie/', 'https://nfm.cognidamesh.org/fr/fiches/homeopathie/index.md'],
          [
            '/en/dossiers/placebo-nocebo-effets-contextuels/',
            'https://nfm.cognidamesh.org/en/dossiers/placebo-nocebo-effets-contextuels/index.md',
          ],
        ];
        for (const [route, expectedAltMd] of routes) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          assert.equal(
            html.includes('<link rel="describedby" type="text/markdown" href="https://nfm.cognidamesh.org/AGENTS.md"'),
            true,
            `Missing rel="describedby" on ${route}`
          );
          assert.equal(
            html.includes(`<link rel="alternate" type="text/markdown" href="${expectedAltMd}"`),
            true,
            `Missing rel="alternate" markdown link ${expectedAltMd} on ${route}`
          );
        }
        return `${routes.length} pages HTML vérifiées (describedby + alternate text/markdown)`;
      },
    },
  ],
};
