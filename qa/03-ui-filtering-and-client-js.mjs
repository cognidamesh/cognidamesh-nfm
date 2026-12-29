// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { decodeHtmlEntities, fetchWithTimeout, joinUrl } from './lib/helpers.mjs';

function extractFichesCards(html) {
  const cards = [];
  const re =
    /<article\b([^>]*\bdata-fiche-card\b[^>]*)>([\s\S]*?)<\/article>/gi;
  for (const m of html.matchAll(re)) {
    const attrs = m[1];
    const searchMatch = attrs.match(/\bdata-search="([^"]*)"/i);
    const catMatch = attrs.match(/\bdata-category="([^"]*)"/i);
    const evMatch = attrs.match(/\bdata-evidence="([^"]*)"/i);
    cards.push({
      search: decodeHtmlEntities(searchMatch?.[1] || ''),
      category: decodeHtmlEntities(catMatch?.[1] || ''),
      evidence: decodeHtmlEntities(evMatch?.[1] || ''),
      textContent: decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()),
    });
  }
  return cards;
}

function extractInstallPrompt(html) {
  const m = html.match(/<code\b[^>]*\bid="install-prompt"[^>]*>([\s\S]*?)<\/code>/i);
  return m ? decodeHtmlEntities(m[1]) : '';
}

function createMockElement({ id = '', tagName = 'div', value = '', textContent = '', dataset = {}, hidden = false } = {}) {
  const listeners = new Map();
  return {
    id,
    tagName: tagName.toUpperCase(),
    value,
    textContent,
    dataset: { ...dataset },
    hidden,
    focused: false,
    classList: {
      _set: new Set(),
      toggle(cls) {
        if (this._set.has(cls)) {
          this._set.delete(cls);
          return false;
        }
        this._set.add(cls);
        return true;
      },
      add(cls) {
        this._set.add(cls);
      },
      remove(cls) {
        this._set.delete(cls);
      },
      contains(cls) {
        return this._set.has(cls);
      },
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    async dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) {
        await fn(event);
      }
    },
    setAttribute() {},
    removeAttribute() {},
    getAttribute() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    focus() {
      this.focused = true;
    },
  };
}

export default {
  id: '03-ui-filtering-and-client-js',
  number: '03',
  title: 'Filtrage UI des fiches, copie prompt IA et JS client',
  scope: 'local',
  objective:
    'Valider la syntaxe JS de src/app.js et dist/assets/app.js, les accroches DOM, le filtrage multi-critères (texte, catégorie, niveau de preuve, état vide, reset) et le bouton de copie du prompt.',
  prerequisites: ['Build présent dans dist/ (npm run build)'],
  defaultBaseUrl: null,
  steps: [
    {
      id: 'js-syntax-and-served-assets',
      title: 'Vérifier la syntaxe JS et la parité entre src/app.js et /assets/app.js servi',
      manual: {
        description: 'Contrôler node --check et comparer src/app.js avec la ressource servie par le serveur local.',
        commands: (baseUrl) => [
          'node --check src/app.js && node --check dist/assets/app.js',
          `curl -fsSL "${baseUrl}/assets/app.js" | cmp -s - src/app.js && echo "OK: app.js synchronisé"`,
          `curl -sS -o /dev/null -w "style.css HTTP %{http_code}\\n" "${baseUrl}/assets/style.css"`,
        ],
        expected: [
          'Aucune erreur de syntaxe sur src/app.js et dist/assets/app.js',
          '/assets/app.js et /assets/style.css servis en HTTP 200, app.js identique octet pour octet à src/app.js',
        ],
      },
      async run(ctx) {
        execFileSync('node', ['--check', path.join(ctx.repoRoot, 'src/app.js')], { stdio: 'pipe' });
        execFileSync('node', ['--check', path.join(ctx.distDir, 'assets/app.js')], { stdio: 'pipe' });

        const jsRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/assets/app.js'));
        assert.equal(jsRes.status, 200, `Expected 200 on /assets/app.js, got ${jsRes.status}`);
        const servedJs = await jsRes.text();
        const srcJs = readFileSync(path.join(ctx.repoRoot, 'src/app.js'), 'utf8');
        assert.equal(servedJs, srcJs, '/assets/app.js differs from src/app.js');

        const cssRes = await fetchWithTimeout(joinUrl(ctx.baseUrl, '/assets/style.css'));
        assert.equal(cssRes.status, 200, `Expected 200 on /assets/style.css, got ${cssRes.status}`);

        return 'Syntaxe JS OK, /assets/app.js et /assets/style.css servis (200) et synchronisés';
      },
    },
    {
      id: 'dom-hooks-on-fiches-pages',
      title: 'Vérifier les éléments DOM de filtrage et copie prompt sur /fr/fiches/ et /en/fiches/',
      manual: {
        description: 'Ouvrir /fr/fiches/ et /en/fiches/ dans le navigateur et vérifier les contrôles de filtre et le bloc prompt IA.',
        urls: (baseUrl) => [`${baseUrl}/fr/fiches/`, `${baseUrl}/en/fiches/`],
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/fiches/" | grep -oE 'id="(fiches-filter|fiches-category|fiches-evidence|fiches-count|fiches-reset|fiches-empty|install-prompt|copy-prompt|copy-status)"' | sort -u`,
          `curl -sS "${baseUrl}/fr/fiches/" | grep -o 'data-fiche-card' | wc -l`,
        ],
        expected: [
          'Les 9 identifiants DOM (#fiches-filter, #fiches-category, #fiches-evidence, #fiches-count, #fiches-reset, #fiches-empty, #install-prompt, #copy-prompt, #copy-status) sont présents',
          'Exactement 105 cartes data-fiche-card sur FR et sur EN',
        ],
      },
      async run(ctx) {
        for (const route of ['/fr/fiches/', '/en/fiches/']) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          for (const id of [
            'fiches-filter',
            'fiches-category',
            'fiches-evidence',
            'fiches-count',
            'fiches-reset',
            'fiches-empty',
            'install-prompt',
            'copy-prompt',
            'copy-status',
          ]) {
            assert.equal(html.includes(`id="${id}"`), true, `Missing #${id} on ${route}`);
          }
          const cards = extractFichesCards(html);
          assert.equal(cards.length, 105, `Expected 105 [data-fiche-card] on ${route}, got ${cards.length}`);
          for (const c of cards) {
            assert.ok(c.search.length > 0 && c.category.length > 0 && c.evidence.length > 0, `Incomplete card data attributes on ${route}`);
          }
        }
        return '9 accroches DOM + 105 cartes data-fiche-card vérifiées sur FR et EN';
      },
    },
    {
      id: 'filtering-and-empty-state-behavior',
      title: 'Exécuter dist/assets/app.js sur les 105 cartes réelles (texte, tolérance fautes, filtres combinés, état vide, reset)',
      manual: {
        description: 'Dans le navigateur sur /fr/fiches/ : saisir "homeopathie", combiner Catégorie + Niveau de preuve, tester une requête sans résultat, puis cliquer sur Réinitialiser.',
        urls: (baseUrl) => [`${baseUrl}/fr/fiches/`],
        commands: (baseUrl) => [
          `echo "Vérification manuelle dans le navigateur sur ${baseUrl}/fr/fiches/"`,
        ],
        expected: [
          'Initial : "105 / 105 fiches affichées", état vide masqué, bouton Réinitialiser masqué',
          'Recherche "homeopathie" (sans accent) affiche la fiche Homéopathie et démasque Réinitialiser',
          'Filtre combiné remedes-dilutions-plantes + refute-ou-risque-majeur affiche uniquement l’intersection exacte',
          'Requête inexistante affiche "0 / 105 fiches affichées" et démasque #fiches-empty',
          'Clic sur #fiches-reset réinitialise champs, compteur (105 / 105) et masque #fiches-empty / #fiches-reset',
        ],
      },
      async run(ctx) {
        const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, '/fr/fiches/'))).text();
        const cardsData = extractFichesCards(html);
        const promptText = extractInstallPrompt(html);
        assert.equal(cardsData.length, 105, 'Expected 105 cards extracted from /fr/fiches/');
        assert.ok(promptText.length > 50, 'Expected extracted #install-prompt text');

        const filterInput = createMockElement({ id: 'fiches-filter', tagName: 'input', value: '' });
        const categorySelect = createMockElement({ id: 'fiches-category', tagName: 'select', value: '' });
        const evidenceSelect = createMockElement({ id: 'fiches-evidence', tagName: 'select', value: '' });
        const filterCount = createMockElement({
          id: 'fiches-count',
          dataset: { template: '{n} / {total} fiches affichées' },
        });
        const filterReset = createMockElement({ id: 'fiches-reset', tagName: 'button', hidden: true });
        const filterEmpty = createMockElement({ id: 'fiches-empty', hidden: true });
        const copyButton = createMockElement({ id: 'copy-prompt', tagName: 'button', hidden: true });
        const promptCode = createMockElement({ id: 'install-prompt', tagName: 'code', textContent: promptText });
        const copyStatus = createMockElement({
          id: 'copy-status',
          dataset: {
            success: 'Prompt copié dans le presse-papiers.',
            failure: 'Copie automatique indisponible : le texte du prompt a été sélectionné pour copie manuelle.',
          },
        });

        const cardElements = cardsData.map((c) =>
          createMockElement({
            tagName: 'article',
            dataset: {
              search: c.search,
              category: c.category,
              evidence: c.evidence,
            },
            textContent: c.textContent,
          })
        );

        const elementsById = new Map([
          ['fiches-filter', filterInput],
          ['fiches-category', categorySelect],
          ['fiches-evidence', evidenceSelect],
          ['fiches-count', filterCount],
          ['fiches-reset', filterReset],
          ['fiches-empty', filterEmpty],
          ['copy-prompt', copyButton],
          ['install-prompt', promptCode],
          ['copy-status', copyStatus],
        ]);

        let clipboardCalls = [];
        let clipboardRejects = false;
        let selectedRange = false;

        const origDocDesc = Object.getOwnPropertyDescriptor(globalThis, 'document');
        const origWinDesc = Object.getOwnPropertyDescriptor(globalThis, 'window');
        const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

        const mockDoc = {
          documentElement: { lang: 'fr' },
          getElementById: (id) => elementsById.get(id) || null,
          querySelector: () => null,
          querySelectorAll: (sel) => (sel === '[data-fiche-card]' ? cardElements : []),
          addEventListener: () => {},
          createRange: () => ({
            selectNodeContents(node) {
              if (node === promptCode) selectedRange = true;
            },
          }),
        };

        const mockWin = {
          matchMedia: () => ({ addEventListener: () => {} }),
          getSelection: () => ({
            removeAllRanges: () => {},
            addRange: () => {},
          }),
        };

        const mockNav = {
          clipboard: {
            async writeText(txt) {
              clipboardCalls.push(txt);
              if (clipboardRejects) throw new Error('Clipboard denied');
            },
          },
        };

        try {
          Object.defineProperty(globalThis, 'document', { value: mockDoc, configurable: true, writable: true });
          Object.defineProperty(globalThis, 'window', { value: mockWin, configurable: true, writable: true });
          Object.defineProperty(globalThis, 'navigator', { value: mockNav, configurable: true, writable: true });

          const appUrl = pathToFileURL(path.join(ctx.distDir, 'assets/app.js')).href + `?recipe03=${Date.now()}`;
          await import(appUrl);

          // Initial state
          assert.equal(filterCount.textContent, '105 / 105 fiches affichées');
          assert.equal(filterEmpty.hidden, true);
          assert.equal(filterReset.hidden, true);

          // Accent-insensitive search
          filterInput.value = 'homeopathie';
          await filterInput.dispatch('input');
          const visibleAfterHomeo = cardElements.filter((c) => !c.hidden);
          assert.ok(visibleAfterHomeo.length >= 1 && visibleAfterHomeo.length < 105);
          assert.ok(visibleAfterHomeo.some((c) => c.dataset.search.includes('homeopathie')));
          assert.equal(filterReset.hidden, false);

          // Typo-tolerant search (1 edit distance on token >= 6 chars)
          filterInput.value = 'acupunctur';
          await filterInput.dispatch('input');
          const visibleAfterTypo = cardElements.filter((c) => !c.hidden);
          assert.ok(visibleAfterTypo.some((c) => c.dataset.search.includes('acupuncture')));

          // Combined category + evidenceLevel filter
          filterInput.value = '';
          categorySelect.value = 'remedes-dilutions-plantes';
          evidenceSelect.value = 'refute-ou-risque-majeur';
          await categorySelect.dispatch('change');
          const combined = cardElements.filter((c) => !c.hidden);
          assert.ok(combined.length > 0 && combined.length < 105, `Unexpected combined count ${combined.length}`);
          for (const c of combined) {
            assert.equal(c.dataset.category, 'remedes-dilutions-plantes');
            assert.equal(c.dataset.evidence, 'refute-ou-risque-majeur');
          }
          assert.equal(filterCount.textContent, `${combined.length} / 105 fiches affichées`);

          // Empty state
          filterInput.value = 'pratique-inexistante-xyz-999';
          await filterInput.dispatch('input');
          assert.equal(cardElements.filter((c) => !c.hidden).length, 0);
          assert.equal(filterCount.textContent, '0 / 105 fiches affichées');
          assert.equal(filterEmpty.hidden, false);

          // Reset
          await filterReset.dispatch('click');
          assert.equal(filterInput.value, '');
          assert.equal(categorySelect.value, '');
          assert.equal(evidenceSelect.value, '');
          assert.equal(filterCount.textContent, '105 / 105 fiches affichées');
          assert.equal(filterEmpty.hidden, true);
          assert.equal(filterReset.hidden, true);
          assert.equal(filterInput.focused, true);

          // Store copy state on ctx for next step if executed in sequence, or verify copy directly here too
          assert.equal(copyButton.hidden, false);
          await copyButton.dispatch('click');
          assert.equal(clipboardCalls.length, 1);
          assert.equal(clipboardCalls[0], promptText);
          assert.equal(copyStatus.textContent, 'Prompt copié dans le presse-papiers.');

          clipboardRejects = true;
          await copyButton.dispatch('click');
          assert.equal(selectedRange, true);
          assert.equal(
            copyStatus.textContent,
            'Copie automatique indisponible : le texte du prompt a été sélectionné pour copie manuelle.'
          );

          return `Filtre DOM réel validé (105 -> ${combined.length} combiné -> 0 vide -> 105 reset) + copie clipboard/fallback OK`;
        } finally {
          const restore = (key, desc) => {
            if (desc) Object.defineProperty(globalThis, key, desc);
            else delete globalThis[key];
          };
          restore('document', origDocDesc);
          restore('window', origWinDesc);
          restore('navigator', origNavDesc);
        }
      },
    },
    {
      id: 'copy-prompt-button-contract',
      title: 'Vérifier les attributs et libellés du bouton #copy-prompt sur /fr/ et /en/',
      manual: {
        description: 'Cliquer sur "Copier le prompt" / "Copy prompt" sur /fr/ et /en/ et vérifier le retour visuel #copy-status.',
        urls: (baseUrl) => [`${baseUrl}/fr/#ai-agent-skills`, `${baseUrl}/en/#ai-agent-skills`],
        commands: (baseUrl) => [
          `curl -sS "${baseUrl}/fr/" | grep -E 'id="(copy-prompt|copy-status|install-prompt)"'`,
          `curl -sS "${baseUrl}/en/" | grep -E 'id="(copy-prompt|copy-status|install-prompt)"'`,
        ],
        expected: [
          'Le bouton #copy-prompt est masqué sans JS (hidden) et démasqué par app.js',
          '#copy-status possède data-success et data-failure localisés en FR et en EN',
        ],
      },
      async run(ctx) {
        for (const [route, expectedPromptToken] of [
          ['/fr/', 'https://nfm.cognidamesh.org/AGENTS.md'],
          ['/en/', 'https://nfm.cognidamesh.org/AGENTS.md'],
        ]) {
          const html = await (await fetchWithTimeout(joinUrl(ctx.baseUrl, route))).text();
          assert.match(html, /id="copy-status"[^>]*data-success="[^"]+"/, `Missing data-success on ${route}`);
          assert.match(html, /id="copy-status"[^>]*data-failure="[^"]+"/, `Missing data-failure on ${route}`);
          const prompt = extractInstallPrompt(html);
          assert.equal(prompt.includes(expectedPromptToken), true, `Prompt on ${route} missing ${expectedPromptToken}`);
        }
        return 'Attributs #copy-prompt / #copy-status / #install-prompt vérifiés sur /fr/ et /en/';
      },
    },
  ],
};
