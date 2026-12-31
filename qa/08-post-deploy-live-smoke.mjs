// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { serializeJcs } from '../src/lib/jcs.mjs';
import { parseFrontmatter } from '../src/lib/markdown.mjs';
import { DEFAULT_LIVE_URL, fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

const KEY_LIVE_ROUTES = [
  '/',
  '/fr/',
  '/en/',
  '/fr/fiches/',
  '/en/fiches/',
  '/fr/dossiers/',
  '/en/dossiers/',
  '/fr/dossiers/perinatalite-petite-enfance/',
  '/en/dossiers/perinatalite-petite-enfance/',
  '/fr/dossiers/placebo-nocebo-effets-contextuels/',
  '/en/dossiers/placebo-nocebo-effets-contextuels/',
  '/fr/methodologie/',
  '/en/methodologie/',
  '/fr/a-propos/',
  '/en/a-propos/',
  '/fr/confidentialite/',
  '/en/confidentialite/',
];

export default {
  id: '08-post-deploy-live-smoke',
  number: '08',
  title: 'Smoke-test post-déploiement en production (TLS/HTTPS, routes et endpoints IA)',
  scope: 'live',
  objective:
    'Vérifier la disponibilité TLS/HTTPS, les routes clés FR/EN et les endpoints machine (/api/catalog.json, /llms.txt, /AGENTS.md, /skills/index.json) sur https://nfm.cognidamesh.org.',
  prerequisites: ['Accès réseau HTTPS sortant vers https://nfm.cognidamesh.org'],
  defaultBaseUrl: DEFAULT_LIVE_URL,
  steps: [
    {
      id: 'tls-and-https',
      title: 'Vérifier TLS/HTTPS, en-têtes de sécurité et absence de cookie sur la cible live',
      manual: {
        description: 'Contrôler les en-têtes HTTP/2 et TLS de l’URL de production.',
        commands: (baseUrl) => [
          `curl -fsSI "${baseUrl}/" | head -n 15`,
        ],
        expected: [
          'HTTP/2 200 en HTTPS avec strict-transport-security',
          'Aucun en-tête Set-Cookie',
        ],
      },
      async run(ctx) {
        const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/'));
        assert.equal(res.status, 200, `Expected HTTP 200 on ${ctx.baseUrl}/, got ${res.status}`);
        assert.equal(res.url.startsWith('https://'), true, `Expected HTTPS final URL, got ${res.url}`);
        assert.equal(res.headers.get('set-cookie'), null, 'Unexpected Set-Cookie header in live response');
        const hsts = res.headers.get('strict-transport-security') || 'absent';
        const server = res.headers.get('server') || 'unknown';
        return `HTTPS 200 OK (server=${server}, hsts=${hsts}, 0 Set-Cookie)`;
      },
    },
    {
      id: 'live-key-routes',
      title: 'Vérifier HTTP 200 sur toutes les routes clés FR/EN en production',
      manual: {
        description: 'Sonder accueil, fiches, dossiers (périnatalité & placebo), méthodologie, à propos et confidentialité.',
        urls: (baseUrl) => KEY_LIVE_ROUTES.map((r) => joinUrl(baseUrl, r)),
        commands: (baseUrl) => [
          `for p in / /fr/ /en/ /fr/fiches/ /en/fiches/ /fr/dossiers/ /en/dossiers/ /fr/dossiers/perinatalite-petite-enfance/ /en/dossiers/perinatalite-petite-enfance/ /fr/dossiers/placebo-nocebo-effets-contextuels/ /en/dossiers/placebo-nocebo-effets-contextuels/ /fr/methodologie/ /en/methodologie/ /fr/a-propos/ /en/a-propos/ /fr/confidentialite/ /en/confidentialite/; do printf "%-50s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
        ],
        expected: ['HTTP 200 sur les 17 routes clés'],
      },
      async run(ctx) {
        for (const route of KEY_LIVE_ROUTES) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, route));
          assert.equal(res.status, 200, `Expected HTTP 200 on live ${route}, got ${res.status}`);
        }
        return `${KEY_LIVE_ROUTES.length}/${KEY_LIVE_ROUTES.length} routes clés live en HTTP 200`;
      },
    },
    {
      id: 'live-ai-endpoints',
      title: 'Vérifier /AGENTS.md, /agents.md, /llms.txt, /api/catalog.json, /skills/index.json et SKILL.md',
      manual: {
        description: 'Tester les endpoints agentiques et contrôler le JSON et les frontmatters des skills en ligne.',
        commands: (baseUrl) => [
          `for p in /AGENTS.md /agents.md /llms.txt /api/catalog.json /skills/index.json /fr/fiches/homeopathie/index.md /en/dossiers/placebo-nocebo-effets-contextuels/index.md; do printf "%-55s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
          `curl -fsSL "${baseUrl}/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log({project:d.project, counts:d.counts, skills:d.skills?.length});'`,
        ],
        expected: [
          'HTTP 200 sur tous les endpoints AI et Markdown échantillons',
          'catalog.json valide : project="Cognidamesh-NFM", fiches >= 26, dossiers >= 2, skills >= 3',
          'skills/index.json et chaque SKILL.md valides',
        ],
      },
      async run(ctx) {
        const agentMd = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/AGENTS.md'))).text();
        const agentsMd = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/agents.md'))).text();
        assert.ok(agentMd.includes('Cognidamesh-NFM'), 'Live /AGENTS.md missing project name');
        assert.equal(agentMd, agentsMd, 'Live /agents.md differs from /AGENTS.md');

        const llmsRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/llms.txt'));
        assert.equal(llmsRes.status, 200, `Live /llms.txt HTTP ${llmsRes.status}`);
        const llmsText = await llmsRes.text();
        assert.ok(llmsText.startsWith('# '), 'Live /llms.txt missing H1');

        const catRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'));
        assert.equal(catRes.status, 200, `Live /api/catalog.json HTTP ${catRes.status}`);
        const catalog = await catRes.json();
        assert.equal(catalog.project, 'Cognidamesh-NFM');
        assert.ok((catalog.counts?.fiches || 0) >= 26, `Unexpected live fiches count: ${catalog.counts?.fiches}`);
        assert.ok((catalog.counts?.dossiers || 0) >= 2, `Unexpected live dossiers count: ${catalog.counts?.dossiers}`);

        const idxRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/skills/index.json'));
        assert.equal(idxRes.status, 200, `Live /skills/index.json HTTP ${idxRes.status}`);
        const idx = await idxRes.json();
        assert.ok((idx.skills?.length || 0) >= 3, 'Expected >= 3 skills in live /skills/index.json');

        for (const s of idx.skills) {
          const skRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, `/skills/${s.name}/SKILL.md`));
          assert.equal(skRes.status, 200, `Live /skills/${s.name}/SKILL.md HTTP ${skRes.status}`);
          const parsed = parseFrontmatter(await skRes.text(), `live:${s.name}`);
          assert.equal(parsed.data.name, s.name);
        }

        for (const sampleMd of [
          '/fr/fiches/homeopathie/index.md',
          '/en/dossiers/placebo-nocebo-effets-contextuels/index.md',
        ]) {
          const mdRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, sampleMd));
          assert.equal(mdRes.status, 200, `Live ${sampleMd} HTTP ${mdRes.status}`);
          assert.ok((await mdRes.text()).startsWith('---\n'), `Live ${sampleMd} missing YAML frontmatter`);
        }

        ctx.state.catalog = catalog;
        ctx.state.skillsIdx = idx;
        return `Endpoints live OK (fiches=${catalog.counts.fiches}, dossiers=${catalog.counts.dossiers}, skills=${idx.skills.length})`;
      },
    },
    {
      id: 'live-next-release-parity',
      title: 'Comparer les ajouts de la release locale non encore poussée (Lot 1 & Lot 2 : .well-known/*, llms-full.txt, ClaimReview, CORS/MIME)',
      manual: {
        description: 'Vérifier si la production sert déjà les ajouts locaux (Lots 1 & 2) ou signaler les différences attendues avant git push (utiliser --strict après déploiement).',
        commands: (baseUrl) => [
          `for p in /fr/llms.txt /en/llms.txt /api/catalog.fr.json /api/catalog.en.json /llms-full.txt /fr/llms-full.txt /en/llms-full.txt /.well-known/agent-skills/index.json /.well-known/skills/index.json /.well-known/agent-card.json /fr/mentions-legales/ /en/mentions-legales/ /fr/mentions-legales/index.md /en/mentions-legales/index.md /NOTICE.txt; do printf "%-38s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
        ],
        expected: [
          'Avant push : différences signalées explicitement en avertissement (404 sur nouveaux endpoints, etc.)',
          'Après déploiement (mode --strict) : HTTP 200, CORS *, MIME exacts, /fr/mentions-legales/, /en/mentions-legales/, /NOTICE.txt, SHA-256 /.well-known/*, A2A JCS et JSON-LD ClaimReview valides',
        ],
      },
      async run(ctx) {
        const warnings = [];
        const checkEndpoint = async (pathItem, expectedMime) => {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, pathItem));
          if (res.status !== 200) {
            warnings.push(`${pathItem} -> HTTP ${res.status} (pending deploy)`);
            return null;
          }
          if (res.headers.get('access-control-allow-origin') !== '*') {
            warnings.push(`${pathItem} missing CORS Access-Control-Allow-Origin: *`);
          }
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (expectedMime === 'json' && ct !== 'application/json' && ct !== 'application/json; charset=utf-8') {
            warnings.push(`${pathItem} unexpected MIME: ${ct}`);
          } else if (expectedMime === 'text' && ct !== 'text/plain; charset=utf-8') {
            warnings.push(`${pathItem} unexpected MIME: ${ct}`);
          }
          return res;
        };

        for (const pathItem of [
          '/fr/llms.txt',
          '/en/llms.txt',
          '/llms-full.txt',
          '/fr/llms-full.txt',
          '/en/llms-full.txt',
        ]) {
          await checkEndpoint(pathItem, 'text');
        }
        for (const pathItem of ['/api/catalog.fr.json', '/api/catalog.en.json']) {
          await checkEndpoint(pathItem, 'json');
        }

        const wkV2Res = await checkEndpoint('/.well-known/agent-skills/index.json', 'json');
        if (wkV2Res) {
          const wkV2 = await wkV2Res.json();
          for (const s of wkV2.skills || []) {
            const skRes = await fetchWithTimeout(
              joinUrl(ctx.baseUrl, `/.well-known/agent-skills/${s.name}/SKILL.md`)
            );
            if (skRes.status !== 200) {
              warnings.push(`/.well-known/agent-skills/${s.name}/SKILL.md -> HTTP ${skRes.status}`);
            } else {
              const rawBytes = Buffer.from(await skRes.arrayBuffer());
              const actualDigest = `sha256:${createHash('sha256').update(rawBytes).digest('hex')}`;
              if (s.digest !== actualDigest) {
                warnings.push(`/.well-known/agent-skills/${s.name}/SKILL.md digest mismatch`);
              }
            }
          }
        }

        await checkEndpoint('/.well-known/skills/index.json', 'json');

        const cardRes = await checkEndpoint('/.well-known/agent-card.json', 'json');
        if (cardRes) {
          const cardRaw = await cardRes.text();
          try {
            const cardObj = JSON.parse(cardRaw);
            if (cardRaw !== serializeJcs(cardObj)) {
              warnings.push('/.well-known/agent-card.json is not strictly RFC 8785 JCS canonical');
            }
          } catch {
            warnings.push('/.well-known/agent-card.json invalid JSON');
          }
        }

        for (const sheetRoute of ['/fr/fiches/homeopathie/', '/en/fiches/emdr/']) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, sheetRoute));
          if (res.status === 200) {
            const html = await res.text();
            if (!html.includes('application/ld+json') || !html.includes('ClaimReview')) {
              warnings.push(`${sheetRoute} missing JSON-LD ClaimReview (pending deploy)`);
            }
          }
        }

        for (const ogRoute of ['/', '/fr/fiches/integration-reflexes-archaiques/', '/en/fiches/emdr/']) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, ogRoute));
          if (res.status !== 200) {
            warnings.push(`${ogRoute} -> HTTP ${res.status} (OG check skipped)`);
            continue;
          }
          const html = await res.text();
          if (!html.includes('name="twitter:card" content="summary_large_image"')) {
            warnings.push(`${ogRoute} missing twitter:card=summary_large_image (pending deploy)`);
          }
          const ogImgMatch = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
          if (!ogImgMatch) {
            warnings.push(`${ogRoute} missing og:image meta tag (pending deploy)`);
            continue;
          }
          const ogImgUrl = ogImgMatch[1];
          const imgRes = await fetchWithTimeout(ogImgUrl);
          if (imgRes.status !== 200) {
            warnings.push(`${ogImgUrl} -> HTTP ${imgRes.status} (pending deploy)`);
          } else {
            const imgCt = (imgRes.headers.get('content-type') || '').toLowerCase();
            if (!imgCt.includes('image/png')) {
              warnings.push(`${ogImgUrl} unexpected content-type: ${imgCt}`);
            }
          }
        }

        const cat = ctx.state.catalog || {};
        if ((cat.counts?.fiches || 0) < 117) {
          warnings.push(`api/catalog.json counts.fiches=${cat.counts?.fiches ?? 0} < 117 (pending deploy)`);
        }
        if ((cat.counts?.dossiers || 0) < 7) {
          warnings.push(`api/catalog.json counts.dossiers=${cat.counts?.dossiers ?? 0} < 7 (pending deploy)`);
        }
        if ((cat.counts?.corePages || 0) < 7) {
          warnings.push(`api/catalog.json counts.corePages=${cat.counts?.corePages ?? 0} < 7 (pending deploy)`);
        }
        if ((cat.counts?.perLanguage || 0) < 131) {
          warnings.push(`api/catalog.json counts.perLanguage=${cat.counts?.perLanguage ?? 0} < 131 (pending deploy)`);
        }
        await checkEndpoint('/NOTICE.txt', 'text');
        for (const legalRoute of [
          '/fr/mentions-legales/',
          '/en/mentions-legales/',
          '/fr/mentions-legales/index.md',
          '/en/mentions-legales/index.md',
        ]) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, legalRoute));
          if (res.status !== 200) {
            warnings.push(`${legalRoute} -> HTTP ${res.status} (pending deploy)`);
          }
        }
        for (const dossierRoute of [
          '/fr/dossiers/anthroposophie/',
          '/en/dossiers/anthroposophie/',
          '/fr/dossiers/anthroposophie/index.md',
          '/fr/dossiers/oncologie-integrative/',
          '/en/dossiers/oncologie-integrative/',
          '/fr/dossiers/oncologie-integrative/index.md',
          '/fr/dossiers/sante-integrative-entreprise-qvct/',
          '/en/dossiers/sante-integrative-entreprise-qvct/',
          '/fr/dossiers/sante-integrative-entreprise-qvct/index.md',
          '/fr/dossiers/autisme-tsa-pratiques-non-validees/',
          '/en/dossiers/autisme-tsa-pratiques-non-validees/',
          '/fr/dossiers/autisme-tsa-pratiques-non-validees/index.md',
          '/fr/dossiers/tdah-troubles-attention-fakemeds/',
          '/en/dossiers/tdah-troubles-attention-fakemeds/',
          '/fr/dossiers/tdah-troubles-attention-fakemeds/index.md',
        ]) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, dossierRoute));
          if (res.status !== 200) {
            warnings.push(`${dossierRoute} -> HTTP ${res.status} (pending deploy)`);
          }
        }
        if (!cat.schemaVersion) warnings.push('api/catalog.json missing schemaVersion (pending deploy)');
        if (!cat.installPrompts) warnings.push('api/catalog.json missing installPrompts (pending deploy)');

        const idx = ctx.state.skillsIdx || { skills: [] };
        if (!idx.skills.every((s) => typeof s.sha256 === 'string' && s.sha256.length === 64)) {
          warnings.push('skills/index.json missing sha256 checksums (pending deploy)');
        }

        if (ctx.strict && warnings.length > 0) {
          assert.fail(`Live parity strict check failed:\n- ${warnings.join('\n- ')}`);
        }

        return {
          detail:
            warnings.length === 0
              ? 'Parité complète avec la release locale (0 écart)'
              : `${warnings.length} écart(s) attendu(s) avant déploiement relevé(s)`,
          warnings,
        };
      },
    },
  ],
};
