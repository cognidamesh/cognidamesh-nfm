// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

const CORE_BILINGUAL_ROUTES = [
  ['/fr/', '/en/'],
  ['/fr/fiches/', '/en/fiches/'],
  ['/fr/dossiers/', '/en/dossiers/'],
  ['/fr/methodologie/', '/en/methodologie/'],
  ['/fr/a-propos/', '/en/a-propos/'],
  ['/fr/confidentialite/', '/en/confidentialite/'],
  ['/fr/mentions-legales/', '/en/mentions-legales/'],
  ['/fr/dossiers/perinatalite-petite-enfance/', '/en/dossiers/perinatalite-petite-enfance/'],
  ['/fr/dossiers/placebo-nocebo-effets-contextuels/', '/en/dossiers/placebo-nocebo-effets-contextuels/'],
  ['/fr/dossiers/anthroposophie/', '/en/dossiers/anthroposophie/'],
  ['/fr/dossiers/oncologie-integrative/', '/en/dossiers/oncologie-integrative/'],
  ['/fr/dossiers/sante-integrative-entreprise-qvct/', '/en/dossiers/sante-integrative-entreprise-qvct/'],
  ['/fr/dossiers/autisme-tsa-pratiques-non-validees/', '/en/dossiers/autisme-tsa-pratiques-non-validees/'],
  ['/fr/dossiers/tdah-troubles-attention-fakemeds/', '/en/dossiers/tdah-troubles-attention-fakemeds/'],
];

export default {
  id: '02-local-site-navigation-bilingual',
  number: '02',
  title: 'Navigation locale bilingue FR/EN, dossiers et bascule de langue',
  scope: 'local',
  objective:
    'Vérifier sur un serveur HTTP local que toutes les routes FR/EN répondent en HTTP 200, avec bascule de langue fonctionnelle, contenu périnatalité et dossier placebo conformes.',
  prerequisites: ['Build présent dans dist/ (npm run build)'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'root-and-localized-homes',
      title: 'Contrôler accueil racine (/), /fr/ et /en/ (HTTP 200, lang, title, h1)',
      manual: {
        description: 'Ouvrir les trois pages d’accueil dans le navigateur ou via curl et vérifier la langue HTML.',
        urls: (baseUrl) => [`${baseUrl}/`, `${baseUrl}/fr/`, `${baseUrl}/en/`],
        commands: (baseUrl) => [
          `for p in / /fr/ /en/; do echo "=== $p ==="; curl -sS -o /dev/null -w "HTTP %{http_code}\\n" "${baseUrl}$p"; done`,
          `curl -sS "${baseUrl}/fr/" | grep -oE '<html[^>]*>|<h1[^>]*>[^<]*</h1>'`,
          `curl -sS "${baseUrl}/en/" | grep -oE '<html[^>]*>|<h1[^>]*>[^<]*</h1>'`,
        ],
        expected: [
          'HTTP 200 sur /, /fr/ et /en/',
          '<html lang="fr"> sur /fr/ et <html lang="en"> sur /en/',
          'Un <h1> et un <title> non vides sur chaque page',
        ],
      },
      async run(ctx) {
        const checks = [
          ['/', 'fr'],
          ['/fr/', 'fr'],
          ['/en/', 'en'],
        ];
        for (const [route, expectedLang] of checks) {
          const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, route));
          assert.equal(res.status, 200, `Expected 200 on ${route}, got ${res.status}`);
          const html = await res.text();
          assert.match(html, new RegExp(`<html[^>]*lang="${expectedLang}"`), `Wrong lang on ${route}`);
          assert.match(html, /<title>[^<]+<\/title>/, `Missing <title> on ${route}`);
          assert.match(html, /<h1\b[^>]*>[\s\S]*?<\/h1>/, `Missing <h1> on ${route}`);
          assert.equal(html.includes('class="wip-banner"'), true, `Missing .wip-banner on ${route}`);
          if (route !== '/') {
            assert.match(html, /id="home-search" hidden/);
            assert.match(html, /aria-controls="home-matches"/);
            assert.equal((html.match(/data-fiche-card/g) ?? []).length, 117);
          }
        }
        return '/, /fr/ et /en/ vérifiés (HTTP 200, lang, title, h1, wip-banner)';
      },
    },
    {
      id: 'bilingual-core-and-switch',
      title: 'Parcourir les pages clés FR/EN et vérifier la bascule de langue',
      manual: {
        description: 'Tester fiches, dossiers, méthodologie, à propos, confidentialité et vérifier que chaque page FR pointe vers son miroir EN (et inversement).',
        urls: (baseUrl) => [
          `${baseUrl}/fr/fiches/`,
          `${baseUrl}/en/fiches/`,
          `${baseUrl}/fr/methodologie/`,
          `${baseUrl}/en/methodologie/`,
          `${baseUrl}/fr/a-propos/`,
          `${baseUrl}/fr/confidentialite/`,
          `${baseUrl}/fr/mentions-legales/`,
        ],
        commands: (baseUrl) => [
          `for p in /fr/fiches/ /en/fiches/ /fr/dossiers/ /en/dossiers/ /fr/methodologie/ /en/methodologie/ /fr/a-propos/ /en/a-propos/ /fr/confidentialite/ /en/confidentialite/ /fr/mentions-legales/ /en/mentions-legales/; do printf "%-26s " "$p"; curl -sS -o /dev/null -w "%{http_code}\\n" "${baseUrl}$p"; done`,
          `curl -sS "${baseUrl}/fr/methodologie/" | grep -E 'href="/en/methodologie/"|hreflang="en"'`,
        ],
        expected: [
          'HTTP 200 sur l’ensemble des pages cœur FR et EN',
          'Chaque page FR contient le lien de bascule vers la route EN exacte et les balises hreflang="fr" / hreflang="en"',
        ],
      },
      async run(ctx) {
        for (const [frRoute, enRoute] of CORE_BILINGUAL_ROUTES) {
          const frRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, frRoute));
          assert.equal(frRes.status, 200, `Expected 200 on ${frRoute}, got ${frRes.status}`);
          const frHtml = await frRes.text();
          assert.match(frHtml, /<html[^>]*lang="fr"/, `Expected lang="fr" on ${frRoute}`);
          assert.equal(
            frHtml.includes(`href="${enRoute}"`),
            true,
            `Missing EN language switch href="${enRoute}" on ${frRoute}`
          );
          assert.equal(
            frHtml.includes('hreflang="fr"') && frHtml.includes('hreflang="en"'),
            true,
            `Missing hreflang alternate tags on ${frRoute}`
          );

          const enRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, enRoute));
          assert.equal(enRes.status, 200, `Expected 200 on ${enRoute}, got ${enRes.status}`);
          const enHtml = await enRes.text();
          assert.match(enHtml, /<html[^>]*lang="en"/, `Expected lang="en" on ${enRoute}`);
          assert.equal(
            enHtml.includes(`href="${frRoute}"`),
            true,
            `Missing FR language switch href="${frRoute}" on ${enRoute}`
          );
          assert.equal(
            enHtml.includes('hreflang="fr"') && enHtml.includes('hreflang="en"'),
            true,
            `Missing hreflang alternate tags on ${enRoute}`
          );
        }
        return `${CORE_BILINGUAL_ROUTES.length} paires FR/EN vérifiées (HTTP 200 + bascule de langue + hreflang)`;
      },
    },
    {
      id: 'perinatal-and-placebo-dossiers',
      title: 'Vérifier les 7 dossiers thématiques (périnatalité, placebo/nocebo, anthroposophie, oncologie intégrative, QVCT, autisme TSA, TDAH) (FR & EN)',
      manual: {
        description: 'Vérifier la présence des repères scientifiques primaires et liens bibliographiques officiels dans les sept dossiers.',
        urls: (baseUrl) => [
          `${baseUrl}/fr/dossiers/perinatalite-petite-enfance/`,
          `${baseUrl}/en/dossiers/perinatalite-petite-enfance/`,
          `${baseUrl}/fr/dossiers/placebo-nocebo-effets-contextuels/`,
          `${baseUrl}/en/dossiers/placebo-nocebo-effets-contextuels/`,
          `${baseUrl}/fr/dossiers/anthroposophie/`,
          `${baseUrl}/en/dossiers/anthroposophie/`,
          `${baseUrl}/fr/dossiers/oncologie-integrative/`,
          `${baseUrl}/en/dossiers/oncologie-integrative/`,
          `${baseUrl}/fr/dossiers/sante-integrative-entreprise-qvct/`,
          `${baseUrl}/en/dossiers/sante-integrative-entreprise-qvct/`,
          `${baseUrl}/fr/dossiers/autisme-tsa-pratiques-non-validees/`,
          `${baseUrl}/en/dossiers/autisme-tsa-pratiques-non-validees/`,
          `${baseUrl}/fr/dossiers/tdah-troubles-attention-fakemeds/`,
          `${baseUrl}/en/dossiers/tdah-troubles-attention-fakemeds/`,
        ],
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/dossiers/perinatalite-petite-enfance/" | grep -iE "vitamine K|frénotomie|KISS" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/placebo-nocebo-effets-contextuels/" | grep -iE "SAMSON|Hróbjartsson|monvoisin\\.xyz/placebo" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/anthroposophie/" | grep -iE "Steiner-Waldorf|Demeter|biodynam" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/oncologie-integrative/" | grep -iE "INCa|DGOS|MASCC" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/sante-integrative-entreprise-qvct/" | grep -iE "CD006237|QVCT|CIAOSN" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/autisme-tsa-pratiques-non-validees/" | grep -iE "reco463|Project AIM|CD009260" | head -n 5`,
          `curl -sS "${baseUrl}/fr/dossiers/tdah-troubles-attention-fakemeds/" | grep -iE "Westwood|NG87|39661381|HAS" | head -n 5`,
        ],
        expected: [
          'Dossier périnatalité : mentionne vitamine K, frénotomie/frenotomy, syndrome de KISS',
          'Dossier placebo/nocebo : cite les références primaires (Hróbjartsson, SAMSON, Beecher) et le site compagnon (monvoisin.xyz/placebo/) sans lien marchand',
          'Dossier anthroposophie : couvre Steiner-Waldorf, biodynamie/Demeter, volet santé et hiérarchie Palier 1 / Palier 2',
          'Dossiers oncologie intégrative, QVCT, autisme TSA et TDAH : hiérarchie Palier 1 / Palier 2 canonique et repères primaires en FR/EN',
        ],
      },
      async run(ctx) {
        const periFr = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/fr/dossiers/perinatalite-petite-enfance/'))).text();
        const periEn = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/en/dossiers/perinatalite-petite-enfance/'))).text();
        function checkTopics(html) {
          const list = html.match(/<ol class="dossier-topics">(.+?)<\/ol>/)?.[1];
          assert.equal((list?.match(/<li>/g) ?? []).length, 6);
        }
        checkTopics(periFr);
        checkTopics(periEn);
        assert.match(periFr, /vitamine\s*K/i, 'FR perinatal dossier missing vitamin K');
        assert.match(periFr, /fr[ée]notomie/i, 'FR perinatal dossier missing frenotomy');
        assert.match(periEn, /vitamin\s*K/i, 'EN perinatal dossier missing vitamin K');
        assert.match(periEn, /frenotomy/i, 'EN perinatal dossier missing frenotomy');
        assert.equal(
          periFr.includes('Évaluations, études et textes officiels') &&
            periFr.includes('Lectures complémentaires et vulgarisation scientifique'),
          true,
          'FR perinatal dossier missing Tier 1 / Tier 2 canonical headings'
        );
        assert.equal(
          periEn.includes('Evidence reviews, studies and official documents') &&
            periEn.includes('Further reading and science communication'),
          true,
          'EN perinatal dossier missing Tier 1 / Tier 2 canonical headings'
        );

        for (const route of [
          '/fr/dossiers/placebo-nocebo-effets-contextuels/',
          '/en/dossiers/placebo-nocebo-effets-contextuels/',
        ]) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          assert.match(html, /Hróbjartsson/i, `${route} missing Hróbjartsson reference`);
          checkTopics(html);
          assert.match(html, /<details class="background-reading"><summary>/);
          assert.match(html, /SAMSON/, `${route} missing SAMSON trial reference`);
          assert.match(html, /Beecher/, `${route} missing Beecher reference`);
          assert.equal(html.includes('https://www.monvoisin.xyz/placebo/'), true, `${route} missing monvoisin.xyz link`);
          assert.equal(html.includes('https://arenes.fr/livre/la-verite-sur-le-placebo/'), false, `${route} unexpected publisher link`);
          if (route.startsWith('/fr/')) {
            assert.equal(
              html.includes('Évaluations, études et textes officiels') &&
                html.includes('Lectures complémentaires et vulgarisation scientifique'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          } else {
            assert.equal(
              html.includes('Evidence reviews, studies and official documents') &&
                html.includes('Further reading and science communication'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          }
        }

        for (const route of [
          '/fr/dossiers/anthroposophie/',
          '/en/dossiers/anthroposophie/',
        ]) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          checkTopics(html);
          assert.match(html, /Steiner-Waldorf/i, `${route} missing Steiner-Waldorf reference`);
          assert.match(html, /Demeter/i, `${route} missing Demeter reference`);
          assert.match(html, /biodynami/i, `${route} missing biodynamics reference`);
          if (route.startsWith('/fr/')) {
            assert.equal(
              html.includes('Évaluations, études et textes officiels') &&
                html.includes('Lectures complémentaires et vulgarisation scientifique'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          } else {
            assert.equal(
              html.includes('Evidence reviews, studies and official documents') &&
                html.includes('Further reading and science communication'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          }
        }
        for (const [route, expectedCount, pattern] of [
          ['/fr/dossiers/oncologie-integrative/', 6, /INCa|DGOS|MASCC/i],
          ['/en/dossiers/oncologie-integrative/', 6, /INCa|DGOS|MASCC/i],
          ['/fr/dossiers/sante-integrative-entreprise-qvct/', 5, /CD006237|QVCT|CIAOSN/i],
          ['/en/dossiers/sante-integrative-entreprise-qvct/', 5, /CD006237|wellbeing|CIAOSN/i],
          ['/fr/dossiers/autisme-tsa-pratiques-non-validees/', 5, /reco463|Project AIM|CD009260/i],
          ['/en/dossiers/autisme-tsa-pratiques-non-validees/', 5, /reco463|Project AIM|CD009260/i],
          ['/fr/dossiers/tdah-troubles-attention-fakemeds/', 5, /Westwood|NG87|39661381|HAS/i],
          ['/en/dossiers/tdah-troubles-attention-fakemeds/', 5, /Westwood|NG87|39661381|HAS/i],
        ]) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          const list = html.match(/<ol class="dossier-topics">(.+?)<\/ol>/)?.[1];
          assert.equal((list?.match(/<li>/g) ?? []).length, expectedCount, `Unexpected topic count on ${route}`);
          assert.match(html, pattern, `${route} missing expected dossier reference`);
          if (route.startsWith('/fr/')) {
            assert.equal(
              html.includes('Évaluations, études et textes officiels') &&
                html.includes('Lectures complémentaires et vulgarisation scientifique'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          } else {
            assert.equal(
              html.includes('Evidence reviews, studies and official documents') &&
                html.includes('Further reading and science communication'),
              true,
              `${route} missing Tier 1 / Tier 2 canonical headings`
            );
          }
        }
        return '7 dossiers FR/EN (périnatalité, placebo/nocebo, anthroposophie, oncologie intégrative, QVCT, autisme TSA, TDAH) complets, sourcés et hiérarchisés (Palier 1 / Palier 2)';
      },
    },
    {
      id: 'all-catalog-routes-and-404',
      title: 'Vérifier HTTP 200 sur les 262 routes du catalogue et HTTP 404 noindex sur route absente',
      manual: {
        description: 'Parcourir programmatiquement toutes les routes de /api/catalog.json et tester la page 404.',
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/api/catalog.json" | node -e 'const d=JSON.parse(require("fs").readFileSync(0,"utf8")); console.log("FR:", d.pages.fr.length, "EN:", d.pages.en.length);'`,
          `curl -sS -i "${baseUrl}/fr/route-inexistante/" | head -n 12`,
        ],
        expected: [
          '262/262 routes HTML (131 FR + 131 EN) répondent HTTP 200',
          '/fr/route-inexistante/ répond HTTP 404 avec balise meta robots noindex',
        ],
      },
      async run(ctx) {
        const catRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/api/catalog.json'));
        assert.equal(catRes.status, 200, `Expected 200 on /api/catalog.json, got ${catRes.status}`);
        const catalog = await catRes.json();

        let checked = 0;
        for (const lang of ['fr', 'en']) {
          for (const page of catalog.pages[lang]) {
            const pathPart = new URL(page.url).pathname;
            const res = await fetchWithTimeout(joinUrl(ctx.baseUrl, pathPart));
            assert.equal(res.status, 200, `Expected 200 on ${pathPart}, got ${res.status}`);
            const html = await res.text();
            assert.match(html, new RegExp(`<html[^>]*lang="${lang}"`), `Wrong lang on ${pathPart}`);
            checked += 1;
          }
        }
        assert.equal(checked, 262, `Expected 262 catalog routes, checked ${checked}`);

        const notFoundRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/fr/route-inexistante-recipe-check/'));
        assert.equal(notFoundRes.status, 404, `Expected 404 on nonexistent route, got ${notFoundRes.status}`);
        const notFoundHtml = await notFoundRes.text();
        assert.equal(notFoundHtml.includes('noindex'), true, '404 response must include noindex');

        return `${checked}/262 routes catalogue en HTTP 200 + 404 noindex vérifiée`;
      },
    },
  ],
};
