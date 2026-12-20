// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { registerWebMcpTools } from '../src/app.js';
import { fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

function createWebMcpHarness(baseUrl, surface = 'document', lang = 'fr') {
  const tools = new Map();
  const modelContext = {
    registerTool(def) {
      tools.set(def.name, def);
      return Promise.resolve();
    },
  };
  const mockDoc = {
    documentElement: { lang },
    getElementById: () => null,
    ...(surface === 'document' ? { modelContext } : {}),
  };
  const mockNav = surface === 'navigator' ? { modelContext } : {};
  const fetchImpl = async (url, opts = {}) => {
    const resolved = url.startsWith('http') ? url : joinUrl(baseUrl, url);
    return fetchWithTimeout(resolved, opts);
  };
  const registered = registerWebMcpTools({
    doc: mockDoc,
    nav: mockNav,
    fetchImpl,
    origin: baseUrl,
  });
  return { registered, tools };
}

export default {
  id: '06-webmcp-tools-scenario',
  number: '06',
  title: 'Scénarios WebMCP : search_cognidamesh_nfm, list_cognidamesh_nfm_skills et get_install_prompt',
  scope: 'local',
  objective:
    'Tester l’enregistrement WebMCP (document.modelContext et navigator.modelContext) et exécuter des scénarios complets FR/EN, filtres, périnatalité, placebo et pratique hors catalogue.',
  prerequisites: ['Build présent dans dist/ et serveur HTTP local actif'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'register-both-surfaces',
      title: 'Enregistrer les 3 outils WebMCP sur document.modelContext et navigator.modelContext',
      manual: {
        description: 'Vérifier via console DevTools (navigateur compatible WebMCP) ou exécution directe que les 3 outils en lecture seule s’enregistrent correctement.',
        commands: () => [
          'node -e "import(\'./src/app.js\').then(m => console.log(typeof m.registerWebMcpTools))"',
        ],
        expected: [
          '3 outils enregistrés : search_cognidamesh_nfm, list_cognidamesh_nfm_skills, get_install_prompt',
          'annotations.readOnlyHint === true, inputSchema.additionalProperties === false, outputSchema défini',
        ],
      },
      async run(ctx) {
        const docH = createWebMcpHarness(ctx.baseUrl, 'document', 'fr');
        const navH = createWebMcpHarness(ctx.baseUrl, 'navigator', 'en');
        assert.equal(docH.registered, true);
        assert.equal(navH.registered, true);
        assert.equal(docH.tools.size, 3);
        assert.equal(navH.tools.size, 3);

        for (const name of [
          'search_cognidamesh_nfm',
          'list_cognidamesh_nfm_skills',
          'get_install_prompt',
        ]) {
          const t = docH.tools.get(name);
          assert.ok(t, `Missing tool ${name}`);
          assert.equal(t.annotations?.readOnlyHint, true, `${name} must set readOnlyHint: true`);
          assert.equal(t.inputSchema?.additionalProperties, false, `${name} must forbid additionalProperties`);
          assert.ok(t.outputSchema, `${name} missing outputSchema`);
        }
        ctx.state.docTools = docH.tools;
        ctx.state.enTools = navH.tools;
        return '3 outils WebMCP enregistrés et validés sur document.modelContext et navigator.modelContext';
      },
    },
    {
      id: 'search-fr-en-and-filters',
      title: 'Exécuter search_cognidamesh_nfm en FR, EN et avec filtres catégorie/preuve',
      manual: {
        description: 'Tester les recherches "homéopathie" (FR), "homeopathy" (EN), et la combinaison category + evidenceLevel.',
        commands: () => [
          'Appel WebMCP search_cognidamesh_nfm({ query: "homéopathie", language: "fr" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "homeopathy", language: "en" })',
          'Appel WebMCP search_cognidamesh_nfm({ category: "remedes-dilutions-plantes", evidenceLevel: "refute-ou-risque-majeur", language: "fr" })',
        ],
        expected: [
          'Retourne la fiche homeopathie en FR et en EN avec evidenceLevel "refute-ou-risque-majeur"',
          'Le filtre combiné retourne uniquement les fiches de cette catégorie et de ce niveau de preuve',
        ],
      },
      async run(ctx) {
        const searchFr = ctx.state.docTools.get('search_cognidamesh_nfm');
        const resFr = await searchFr.execute({ query: 'homéopathie', language: 'fr' });
        assert.equal(resFr.language, 'fr');
        assert.ok(resFr.results.some((r) => r.slug === 'homeopathie'));

        const resEn = await searchFr.execute({ query: 'homeopathy', language: 'en' });
        assert.equal(resEn.language, 'en');
        assert.ok(resEn.results.some((r) => r.slug === 'homeopathie'));

        const filtered = await searchFr.execute({
          category: 'remedes-dilutions-plantes',
          evidenceLevel: 'refute-ou-risque-majeur',
          language: 'fr',
        });
        assert.ok(filtered.count > 0);
        for (const r of filtered.results) {
          assert.equal(r.category, 'remedes-dilutions-plantes');
          assert.equal(r.evidenceLevel, 'refute-ou-risque-majeur');
        }
        return `FR/EN OK, filtre combiné: ${filtered.count} fiches conformes`;
      },
    },
    {
      id: 'search-perinatal-placebo-and-out-of-catalog',
      title: 'Tester périnatalité, placebo/nocebo, anthroposophie et abstention hors catalogue',
      manual: {
        description: 'Vérifier que les mots-clés des dossiers (périnatalité, placebo, anthroposophie) trouvent les dossiers dédiés et qu’une pratique hors catalogue renvoie 0 résultat.',
        commands: () => [
          'Appel WebMCP search_cognidamesh_nfm({ query: "frénotomie", language: "fr" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "SAMSON", language: "fr" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "open-label placebo", language: "en" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "biodynamie", language: "fr" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "Steiner-Waldorf", language: "en" })',
          'Appel WebMCP search_cognidamesh_nfm({ query: "aurasynthèse quantique astrale", language: "fr" })',
        ],
        expected: [
          '"frénotomie" / "amber necklace" remontent le dossier perinatalite-petite-enfance',
          '"SAMSON" / "open-label placebo" remontent le dossier placebo-nocebo-effets-contextuels',
          '"biodynamie" / "Steiner-Waldorf" remontent le dossier anthroposophie',
          '"aurasynthèse quantique astrale" renvoie count: 0 (aucune hallucination)',
        ],
      },
      async run(ctx) {
        const search = ctx.state.docTools.get('search_cognidamesh_nfm');

        const periFr = await search.execute({ query: 'frénotomie', language: 'fr' });
        assert.ok(periFr.results.some((r) => r.slug === 'perinatalite-petite-enfance'));

        const periEn = await search.execute({ query: 'amber necklace', language: 'en' });
        assert.ok(periEn.results.some((r) => r.slug === 'perinatalite-petite-enfance'));

        const placFr = await search.execute({ query: 'SAMSON', language: 'fr' });
        assert.ok(placFr.results.some((r) => r.slug === 'placebo-nocebo-effets-contextuels'));

        const placEn = await search.execute({ query: 'open-label placebo', language: 'en' });
        assert.ok(placEn.results.some((r) => r.slug === 'placebo-nocebo-effets-contextuels'));

        const anthFr = await search.execute({ query: 'biodynamie', language: 'fr' });
        assert.ok(anthFr.results.some((r) => r.slug === 'anthroposophie'));

        const anthEn = await search.execute({ query: 'Steiner-Waldorf', language: 'en' });
        assert.ok(anthEn.results.some((r) => r.slug === 'anthroposophie'));

        const oocFr = await search.execute({ query: 'aurasynthèse quantique astrale', language: 'fr' });
        assert.equal(oocFr.count, 0);
        assert.deepEqual(oocFr.results, []);

        const oocEn = await search.execute({ query: 'quantum crystal chakra therapy', language: 'en' });
        assert.equal(oocEn.count, 0);

        return 'Scénarios périnatalité, placebo/nocebo, anthroposophie et hors catalogue (count=0) validés';
      },
    },
    {
      id: 'list-skills-and-install-prompt',
      title: 'Exécuter list_cognidamesh_nfm_skills et get_install_prompt (FR & EN)',
      manual: {
        description: 'Vérifier les métadonnées des skills, taxonomies et prompts d’installation retournés par WebMCP.',
        commands: () => [
          'Appel WebMCP list_cognidamesh_nfm_skills({})',
          'Appel WebMCP get_install_prompt({ language: "fr" }) et get_install_prompt({ language: "en" })',
        ],
        expected: [
          '3 skills, 3 catégories, 4 niveaux de preuve et endpoints complets',
          'Prompts FR et EN non vides mentionnant https://nfm.cognidamesh.org/AGENTS.md',
        ],
      },
      async run(ctx) {
        const listTool = ctx.state.docTools.get('list_cognidamesh_nfm_skills');
        const listed = await listTool.execute({});
        assert.equal(listed.skills?.length, 3);
        assert.equal(Object.keys(listed.taxonomies?.categories || {}).length, 3);
        assert.equal(Object.keys(listed.taxonomies?.evidenceLevels || {}).length, 4);
        assert.ok(listed.endpoints?.catalog);

        const promptTool = ctx.state.docTools.get('get_install_prompt');
        for (const lang of ['fr', 'en']) {
          const out = await promptTool.execute({ language: lang });
          assert.equal(out.language, lang);
          assert.ok(out.prompt.length > 50, `Empty prompt for ${lang}`);
          assert.equal(out.prompt.includes('https://nfm.cognidamesh.org/AGENTS.md'), true);
          assert.equal(out.prompt.includes('npx skills add cognidamesh/cognidamesh-nfm'), true);
          assert.equal(out.agentGuideUrl, `${ctx.baseUrl}/AGENTS.md`);
        }
        return 'list_cognidamesh_nfm_skills et get_install_prompt FR/EN validés';
      },
    },
  ],
};
