// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { serializeJcs } from '../src/lib/jcs.mjs';
import { fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

function assertCorsAndMime(res, expectedKind, label) {
  assert.equal(
    res.headers.get('access-control-allow-origin'),
    '*',
    `Expected Access-Control-Allow-Origin: * on ${label}`
  );
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (expectedKind === 'json') {
    assert.ok(
      ct === 'application/json' || ct === 'application/json; charset=utf-8',
      `Unexpected JSON Content-Type on ${label}: ${ct}`
    );
  } else if (expectedKind === 'markdown') {
    assert.equal(ct, 'text/markdown; charset=utf-8', `Unexpected Markdown Content-Type on ${label}: ${ct}`);
  } else if (expectedKind === 'text') {
    assert.equal(ct, 'text/plain; charset=utf-8', `Unexpected text Content-Type on ${label}: ${ct}`);
  } else if (expectedKind === 'html') {
    assert.equal(ct, 'text/html; charset=utf-8', `Unexpected HTML Content-Type on ${label}: ${ct}`);
  }
}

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
        assertCorsAndMime(agentRes, 'markdown', '/AGENTS.md');
        assertCorsAndMime(aliasRes, 'markdown', '/agents.md');
        const agentMd = await agentRes.text();
        const aliasMd = await aliasRes.text();
        assert.equal(agentMd, aliasMd, '/agents.md differs from /AGENTS.md');
        assert.ok(agentMd.includes('Cognidamesh-NFM'));

        for (const p of ['/llms.txt', '/fr/llms.txt', '/en/llms.txt']) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, p));
          assert.equal(res.status, 200, `Expected 200 on ${p}`);
          assertCorsAndMime(res, 'text', p);
          assertLlmsFormat(await res.text(), p);
        }
        return '/AGENTS.md == /agents.md et 3 fichiers llms.txt conformes (CORS + MIME)';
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
          'schemaVersion === "1.1.0", counts: { perLanguage: 130, fiches: 117, dossiers: 7, corePages: 6 }',
          'catalog.fr.json (130 pages FR) et catalog.en.json (130 pages EN) valides',
          'Les 3 skills dans /skills/index.json ont un sha256 correspondant au /skills/<name>/SKILL.md téléchargé',
        ],
      },
      async run(ctx) {
        const catRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'));
        assert.equal(catRes.status, 200);
        assertCorsAndMime(catRes, 'json', '/api/catalog.json');
        const catalog = await catRes.json();
        assert.equal(catalog.schemaVersion, '1.1.0');
        assert.equal(catalog.project, 'Cognidamesh-NFM');
        assert.deepEqual(catalog.counts, { perLanguage: 130, fiches: 117, dossiers: 7, corePages: 6 });
        assert.ok(catalog.installPrompts?.fr?.length > 50);
        assert.ok(catalog.installPrompts?.en?.length > 50);
        assert.equal(catalog.installPrompts.fr.includes('npx skills add cognidamesh/cognidamesh-nfm'), true);
        assert.equal(catalog.installPrompts.en.includes('npx skills add cognidamesh/cognidamesh-nfm'), true);

        for (const lang of ['fr', 'en']) {
          const r = await fetchWithTimeout(joinUrl(ctx.baseUrl, `/api/catalog.${lang}.json`));
          assert.equal(r.status, 200, `Expected 200 on /api/catalog.${lang}.json`);
          assertCorsAndMime(r, 'json', `/api/catalog.${lang}.json`);
          const lc = await r.json();
          assert.equal(lc.language, lang);
          assert.equal(lc.pages?.length, 130);
        }

        const idxRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/skills/index.json'));
        assert.equal(idxRes.status, 200);
        assertCorsAndMime(idxRes, 'json', '/skills/index.json');
        const idx = await idxRes.json();
        assert.equal(idx.skills?.length, 3);
        for (const s of idx.skills) {
          const skRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, `/skills/${s.name}/SKILL.md`));
          assert.equal(skRes.status, 200, `Expected 200 on /skills/${s.name}/SKILL.md`);
          assertCorsAndMime(skRes, 'markdown', `/skills/${s.name}/SKILL.md`);
          const body = Buffer.from(await skRes.arrayBuffer());
          const sha = createHash('sha256').update(body).digest('hex');
          assert.equal(s.sha256, sha, `SHA-256 mismatch for ${s.name}`);
        }
        return 'Catalogues JSON (global + FR + EN) et 3 checksums SHA-256 vérifiés';
      },
    },
    {
      id: 'companion-markdown-routes',
      title: 'Vérifier les 260 endpoints Markdown bruts <route>index.md + /index.md',
      manual: {
        description: 'Vérifier que chaque page HTML dispose de son miroir Markdown brut directement consommable.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/fiches/homeopathie/index.md" | head -n 15`,
          `curl -sS "${baseUrl}/en/dossiers/placebo-nocebo-effets-contextuels/index.md" | head -n 15`,
        ],
        expected: [
          'HTTP 200 sur /index.md et sur les 260 markdownUrl',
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
        assert.equal(count, 260, `Expected 260 markdown endpoints, checked ${count}`);
        return `${count}/260 endpoints <route>index.md + /index.md vérifiés (HTTP 200 + YAML frontmatter)`;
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
    {
      id: 'well-known-discovery-and-jcs',
      title: 'Valider /.well-known/agent-skills/* (v0.2.0 + SHA-256), /.well-known/skills/* (v0.1.0) et agent-card.json (A2A JCS)',
      manual: {
        description: 'Vérifier HTTP 200, CORS, MIME, digests SHA-256 et canonicalisation RFC 8785 (JCS) des endpoints .well-known.',
        commands: (baseUrl) => [
          `curl -fsSL "${baseUrl}/.well-known/agent-skills/index.json" | head -n 30`,
          `curl -fsSL "${baseUrl}/.well-known/skills/index.json" | head -n 30`,
          `curl -fsSL "${baseUrl}/.well-known/agent-card.json" | head -c 300`,
        ],
        expected: [
          'HTTP 200, Access-Control-Allow-Origin: * et MIME exacts',
          'Chaque digest sha256:<hex> correspond aux octets de /.well-known/agent-skills/<id>/SKILL.md',
          '/.well-known/agent-card.json strictement conforme RFC 8785 (JCS)',
        ],
      },
      async run(ctx) {
        const expectedNames = [
          'cognidamesh-nfm-debunk',
          'cognidamesh-nfm-lookup',
          'cognidamesh-nfm-perinatal-check',
        ];

        // 1. RFC v0.2.0
        const v2Res = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/.well-known/agent-skills/index.json'));
        assert.equal(v2Res.status, 200);
        assertCorsAndMime(v2Res, 'json', '/.well-known/agent-skills/index.json');
        const v2 = await v2Res.json();
        assert.equal(v2.$schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
        assert.deepEqual(
          v2.skills.map((s) => s.name).sort(),
          expectedNames
        );
        for (const s of v2.skills) {
          assert.equal(s.type, 'skill-md');
          assert.equal(s.url, `https://nfm.cognidamesh.org/.well-known/agent-skills/${s.name}/SKILL.md`);
          const skRes = await fetchWithTimeout(
            joinUrl(ctx.baseUrl, `/.well-known/agent-skills/${s.name}/SKILL.md`)
          );
          assert.equal(skRes.status, 200);
          assertCorsAndMime(skRes, 'markdown', `/.well-known/agent-skills/${s.name}/SKILL.md`);
          const rawBytes = Buffer.from(await skRes.arrayBuffer());
          const actualDigest = `sha256:${createHash('sha256').update(rawBytes).digest('hex')}`;
          assert.equal(s.digest, actualDigest, `Digest mismatch for ${s.name}`);
        }

        // 2. v0.1.0 backward-compatible
        const v1Res = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/.well-known/skills/index.json'));
        assert.equal(v1Res.status, 200);
        assertCorsAndMime(v1Res, 'json', '/.well-known/skills/index.json');
        const v1 = await v1Res.json();
        assert.equal(v1.$schema, undefined);
        assert.deepEqual(
          v1.skills.map((s) => s.name).sort(),
          expectedNames
        );
        for (const s of v1.skills) {
          assert.deepEqual(s.files, ['SKILL.md']);
          const skRes = await fetchWithTimeout(
            joinUrl(ctx.baseUrl, `/.well-known/skills/${s.name}/SKILL.md`)
          );
          assert.equal(skRes.status, 200);
          assertCorsAndMime(skRes, 'markdown', `/.well-known/skills/${s.name}/SKILL.md`);
        }

        // 3. A2A Agent Card (RFC 8785 JCS)
        const cardRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/.well-known/agent-card.json'));
        assert.equal(cardRes.status, 200);
        assertCorsAndMime(cardRes, 'json', '/.well-known/agent-card.json');
        const cardRaw = await cardRes.text();
        const card = JSON.parse(cardRaw);
        assert.equal(cardRaw, serializeJcs(card), 'agent-card.json is not valid RFC 8785 JCS');
        assert.equal(card.name, 'Cognidamesh-NFM');
        assert.equal(card.url, 'https://nfm.cognidamesh.org/');
        assert.ok(card.capabilities && typeof card.capabilities === 'object');
        assert.deepEqual(card.defaultInputModes, ['text/plain', 'application/json']);
        assert.deepEqual(card.defaultOutputModes, ['text/plain', 'application/json']);
        assert.deepEqual(
          card.skills.map((s) => s.name).sort(),
          expectedNames
        );

        return 'Endpoints .well-known/* (RFC v0.2.0, v0.1.0, A2A JCS) et digests SHA-256 vérifiés';
      },
    },
    {
      id: 'llms-full-corpus',
      title: 'Valider /llms-full.txt, /fr/llms-full.txt et /en/llms-full.txt',
      manual: {
        description: 'Vérifier la compilation intégrale llms-full.txt (HTTP 200, CORS, text/plain; charset=utf-8, couverture complète).',
        commands: (baseUrl) => [
          `for p in /llms-full.txt /fr/llms-full.txt /en/llms-full.txt; do printf "%-18s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
        ],
        expected: [
          'HTTP 200, CORS * et text/plain; charset=utf-8 sur les 3 fichiers',
          'Toutes les pages du catalogue (130 FR + 130 EN dans /llms-full.txt) présentes',
        ],
      },
      async run(ctx) {
        const catalog = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'))).json();
        for (const [route, expectedPages] of [
          ['/llms-full.txt', [...catalog.pages.fr, ...catalog.pages.en]],
          ['/fr/llms-full.txt', catalog.pages.fr],
          ['/en/llms-full.txt', catalog.pages.en],
        ]) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, route));
          assert.equal(res.status, 200, `Expected 200 on ${route}`);
          assertCorsAndMime(res, 'text', route);
          const body = await res.text();
          assert.ok(body.startsWith('# '), `${route} missing H1`);
          for (const page of expectedPages) {
            assert.equal(body.includes(page.markdownUrl), true, `${route} missing ${page.markdownUrl}`);
          }
        }
        return '3 flux /llms-full.txt vérifiés (HTTP 200, CORS *, text/plain; charset=utf-8, 260/260 pages)';
      },
    },
    {
      id: 'html-jsonld-claimreview',
      title: 'Valider JSON-LD ClaimReview sur les 234 fiches HTML (117 FR + 117 EN)',
      manual: {
        description: 'Extraire <script type="application/ld+json"> de chaque fiche HTML et vérifier Schema.org ClaimReview.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/fiches/emdr/" | sed -n 's/.*<script type="application\\/ld+json">\\(.*\\)<\\/script>.*/\\1/p' | node -e 'console.log(JSON.parse(require("fs").readFileSync(0,"utf8")))'`,
        ],
        expected: [
          '234/234 fiches HTML contiennent exactement 1 bloc JSON-LD ClaimReview valide',
          'reviewRating.alternateName reprend le résultat ciblé et non la note globale, URL, datePublished et author conformes',
          '0 bloc ClaimReview sur les pages non-fiches',
        ],
      },
      async run(ctx) {
        const catalog = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'))).json();
        let checked = 0;
        for (const lang of ['fr', 'en']) {
          const fiches = catalog.pages[lang].filter((p) => p.section === 'fiches' && p.slug !== 'fiches');
          for (const page of fiches) {
            const pathPart = new URL(page.url).pathname;
            const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, pathPart));
            assert.equal(res.status, 200);
            assertCorsAndMime(res, 'html', pathPart);
            const html = await res.text();
            const matches = Array.from(
              html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
              (m) => m[1]
            );
            assert.equal(matches.length, 1, `Expected 1 JSON-LD block on ${pathPart}`);
            const cr = JSON.parse(matches[0]);
            assert.equal(cr['@context'], 'https://schema.org');
            assert.equal(cr['@type'], 'ClaimReview');
            assert.equal(cr.url, page.url);
            assert.equal(cr.inLanguage, lang);
            assert.equal(cr.datePublished, page.updated);
            assert.ok(page.claimReviewed && page.evidenceReason);
            assert.equal(cr.claimReviewed, page.claimReviewed);
            assert.equal(cr.reviewRating?.alternateName, page.evidenceReason);
            assert.equal(cr.reviewRating?.ratingExplanation, page.summary);
            assert.equal(cr.reviewRating?.ratingValue, undefined);
            assert.equal(cr.reviewRating?.bestRating, undefined);
            assert.equal(cr.reviewRating?.worstRating, undefined);
            assert.equal(cr.itemReviewed?.['@type'], 'Claim');
            assert.equal(cr.author?.name, 'Cognidamesh-NFM');
            checked += 1;
          }
        }
        assert.equal(checked, 234, `Expected 234 practice sheets, checked ${checked}`);

        for (const nonSheet of ['/', '/fr/methodologie/', '/en/dossiers/perinatalite-petite-enfance/', '/fr/dossiers/anthroposophie/']) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, nonSheet));
          assert.equal(res.status, 200);
          const html = await res.text();
          assert.equal(html.includes('application/ld+json'), false, `Unexpected JSON-LD on ${nonSheet}`);
        }
        return `${checked}/234 fiches HTML validées (JSON-LD ClaimReview + CORS + text/html)`;
      },
    },
  ],
};
