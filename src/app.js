// SPDX-License-Identifier: Apache-2.0
// Progressive enhancement: nav drawer, instant practice directory filter, active TOC, prompt copy, and optional WebMCP tools.

export function normalizeText(str) {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenize(str) {
  const norm = normalizeText(str);
  return norm ? norm.split(' ') : [];
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;
  const prev = new Array(lb + 1);
  const curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j += 1) prev[j] = j;
  for (let i = 1; i <= la; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= lb; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lb; j += 1) prev[j] = curr[j];
  }
  return prev[lb];
}

export function matchesToken(token, haystackNorm, haystackWords) {
  if (!token) return true;
  if (haystackNorm.includes(token)) return true;
  if (token.length < 6) return false;
  for (const word of haystackWords) {
    if (Math.abs(word.length - token.length) <= 1 && levenshtein(token, word) <= 1) {
      return true;
    }
  }
  return false;
}

function isIndexEntry(page) {
  return (
    page.kind === 'index' ||
    page.slug === 'index' ||
    page.slug === 'fiches' ||
    page.slug === 'dossiers'
  );
}

export function searchCatalog(
  catalog,
  { query = '', language, category = '', evidenceLevel = '', section = '', limit = 100 } = {},
  defaultLang = 'fr'
) {
  const safeStr = (val) => (typeof val === 'string' ? val.trim() : '');
  const lang = language === 'en' || language === 'fr' ? language : (defaultLang === 'en' ? 'en' : 'fr');
  const qTokens = tokenize(safeStr(query).slice(0, 200));
  const cat = normalizeText(safeStr(category));
  const ev = normalizeText(safeStr(evidenceLevel));
  const sec = normalizeText(safeStr(section));
  const maxResults =
    typeof limit === 'number' && Number.isInteger(limit) ? Math.min(Math.max(limit, 1), 100) : 100;

  const matched = (catalog?.pages?.[lang] || []).filter((p) => {
    if (sec === 'fiches') {
      if (p.section !== 'fiches' || isIndexEntry(p)) return false;
    } else if (sec === 'dossiers') {
      if (p.section !== 'dossiers' || isIndexEntry(p)) return false;
    } else if (sec === 'pages') {
      if (p.section !== 'pages') return false;
    } else if (sec === 'all') {
      if (isIndexEntry(p)) return false;
    } else {
      if (isIndexEntry(p)) return false;
      if (!qTokens.length && p.section !== 'fiches' && p.section !== 'dossiers') return false;
    }

    if (cat && normalizeText(p.category) !== cat) return false;
    if (ev && normalizeText(p.evidenceLevel) !== ev) return false;
    if (!qTokens.length) return true;

    const kw = Array.isArray(p.keywords) ? p.keywords.join(' ') : '';
    const hayNorm = normalizeText(
      `${p.slug} ${p.title} ${p.summary || ''} ${p.evidenceReason || ''} ${kw} ${p.category || ''} ${p.categoryLabel || ''} ${p.evidenceLevel || ''} ${p.evidenceLevelLabel || ''}`
    );
    const hayWords = hayNorm ? hayNorm.split(' ') : [];
    return qTokens.every((tok) => matchesToken(tok, hayNorm, hayWords));
  });

  const results = matched.slice(0, maxResults);
  return { language: lang, count: results.length, results };
}

export function registerWebMcpTools({
  doc = typeof document !== 'undefined' ? document : undefined,
  nav = typeof navigator !== 'undefined' ? navigator : undefined,
  fetchImpl = typeof fetch !== 'undefined' ? fetch.bind(globalThis) : undefined,
  origin = typeof location !== 'undefined' ? location.origin : 'https://nfm.cognidamesh.org',
} = {}) {
  const modelContext =
    (doc?.modelContext && typeof doc.modelContext.registerTool === 'function' ? doc.modelContext : null) ||
    (nav?.modelContext && typeof nav.modelContext.registerTool === 'function' ? nav.modelContext : null);

  if (!modelContext || typeof fetchImpl !== 'function') {
    return false;
  }

  let cachedCatalog = null;
  const getCatalog = async (signal) => {
    if (!cachedCatalog) {
      const res = await fetchImpl('/api/catalog.json', signal ? { signal } : undefined);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cachedCatalog = await res.json();
    }
    return cachedCatalog;
  };

  const safeRegister = (toolDef) => {
    try {
      Promise.resolve(modelContext.registerTool(toolDef)).catch(() => {});
    } catch {
      // Ignore registration failures on partial browser harnesses
    }
  };

  const docLang = () => (doc?.documentElement?.lang === 'en' ? 'en' : 'fr');

  safeRegister({
    name: 'search_cognidamesh_nfm',
    title: 'Search Cognidamesh-NFM Catalog',
    description:
      'Search Cognidamesh-NFM evaluated practice sheets, thematic dossiers, and methodology in French or English.',
    annotations: {
      readOnlyHint: true,
      untrustedContentHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          maxLength: 200,
          description: 'Practice name, keyword, or slug',
        },
        language: {
          type: 'string',
          enum: ['fr', 'en'],
          description: 'Catalog language (fr or en)',
        },
        category: {
          type: 'string',
          enum: [
            'pratiques-manuelles-physiques',
            'remedes-dilutions-plantes',
            'approches-psychocorporelles-sensorielles',
          ],
          description: 'Optional category slug filter',
        },
        evidenceLevel: {
          type: 'string',
          enum: [
            'preuves-etablies-indications-ciblees',
            'preuves-limitees-ou-contradictoires',
            'absence-de-preuve-efficacite-specifique',
            'refute-ou-risque-majeur',
          ],
          description: 'Optional evidenceLevel slug filter',
        },
        section: {
          type: 'string',
          enum: ['fiches', 'dossiers', 'pages', 'all'],
          description: 'Optional section filter',
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of results to return (default 100)',
        },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['language', 'count', 'results'],
      properties: {
        language: { type: 'string', enum: ['fr', 'en'] },
        count: { type: 'integer' },
        results: { type: 'array', items: { type: 'object' } },
      },
    },
    async execute(input = {}, options = {}) {
      const catalog = await getCatalog(options?.signal);
      return searchCatalog(catalog, input || {}, docLang());
    },
  });

  safeRegister({
    name: 'list_cognidamesh_nfm_skills',
    title: 'List Cognidamesh-NFM Agent Skills',
    description:
      'List downloadable Cognidamesh-NFM Agent Skills, taxonomies, and machine-readable entry points.',
    annotations: {
      readOnlyHint: true,
      untrustedContentHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
    outputSchema: {
      type: 'object',
      required: ['endpoints', 'taxonomies', 'skills'],
      properties: {
        endpoints: { type: 'object' },
        taxonomies: { type: 'object' },
        skills: { type: 'array', items: { type: 'object' } },
      },
    },
    async execute(_input = {}, options = {}) {
      const catalog = await getCatalog(options?.signal);
      return {
        endpoints: catalog.endpoints,
        taxonomies: catalog.taxonomies,
        skills: catalog.skills,
      };
    },
  });

  safeRegister({
    name: 'get_install_prompt',
    title: 'Get Cognidamesh-NFM Install Prompt',
    description:
      'Return the ready-to-use AI agent installation prompt for Cognidamesh-NFM skills in French or English.',
    annotations: {
      readOnlyHint: true,
      untrustedContentHint: false,
    },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        language: {
          type: 'string',
          enum: ['fr', 'en'],
          description: 'Prompt language (fr or en)',
        },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['language', 'agentGuideUrl', 'prompt'],
      properties: {
        language: { type: 'string', enum: ['fr', 'en'] },
        agentGuideUrl: { type: 'string' },
        prompt: { type: 'string' },
      },
    },
    async execute(input = {}, options = {}) {
      const reqLang = input?.language;
      const lang = reqLang === 'en' || reqLang === 'fr' ? reqLang : docLang();
      let prompt = '';
      try {
        const catalog = await getCatalog(options?.signal);
        prompt = catalog?.installPrompts?.[lang] || '';
      } catch {
        prompt = '';
      }
      if (!prompt && doc) {
        const domPrompt = doc.getElementById('install-prompt');
        if (domPrompt) prompt = domPrompt.textContent || '';
      }
      return {
        language: lang,
        agentGuideUrl: `${origin}/AGENTS.md`,
        prompt,
      };
    },
  });

  return true;
}

if (typeof document !== 'undefined') {
  const toggle = document.getElementById('nav-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const siteHeader = document.querySelector('.site-header');

  if (toggle && drawer) {
    const closeDrawer = () => {
      drawer.classList.remove('open');
      drawer.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      drawer.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    });

    for (const link of drawer.querySelectorAll('a')) {
      link.addEventListener('click', closeDrawer);
    }

    document.addEventListener('click', (event) => {
      if (drawer.classList.contains('open') && siteHeader && !siteHeader.contains(event.target)) {
        closeDrawer();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && drawer.classList.contains('open')) {
        closeDrawer();
        toggle.focus();
      }
    });

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(min-width: 781px)');
      const handleMq = (e) => {
        if (e.matches && drawer.classList.contains('open')) closeDrawer();
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', handleMq);
      }
    }
  }

  // Instant search & multi-criteria filter on practices directory
  const filterInput = document.getElementById('fiches-filter');
  const categorySelect = document.getElementById('fiches-category');
  const evidenceSelect = document.getElementById('fiches-evidence');
  const filterCount = document.getElementById('fiches-count');
  const filterReset = document.getElementById('fiches-reset');
  const filterEmpty = document.getElementById('fiches-empty');
  const homeSearch = document.getElementById('home-search');
  const homeMatches = document.getElementById('home-matches');
  const cards = Array.from(document.querySelectorAll('[data-fiche-card]'));

  if (cards.length > 0 && (filterInput || categorySelect || evidenceSelect)) {
    const updateFilter = () => {
      const qTokens = tokenize(filterInput ? filterInput.value.trim() : '');
      if (homeMatches) homeMatches.hidden = !qTokens.length;
      const cat = categorySelect ? categorySelect.value : '';
      const ev = evidenceSelect ? evidenceSelect.value : '';
      let visible = 0;

      for (const card of cards) {
        const hayNorm = normalizeText(card.dataset.search || card.textContent || '');
        const hayWords = hayNorm ? hayNorm.split(' ') : [];
        const cardCat = card.dataset.category || '';
        const cardEv = card.dataset.evidence || '';

        const matchQuery = !qTokens.length || qTokens.every((tok) => matchesToken(tok, hayNorm, hayWords));
        const matchCat = !cat || cardCat === cat;
        const matchEv = !ev || cardEv === ev;
        const match = matchQuery && matchCat && matchEv;

        card.hidden = !match;
        if (match) visible += 1;
      }

      if (filterCount) {
        if (homeSearch) filterCount.hidden = !qTokens.length;
        const template = filterCount.dataset.template || '{n} / {total}';
        filterCount.textContent = template
          .replace('{n}', String(visible))
          .replace('{total}', String(cards.length));
      }

      if (filterEmpty) {
        filterEmpty.hidden = homeSearch ? (!qTokens.length || visible > 0) : visible > 0;
      }

      if (filterReset) {
        filterReset.hidden = !(qTokens.length || cat || ev);
      }
    };

    if (filterInput) filterInput.addEventListener('input', updateFilter);
    if (categorySelect) categorySelect.addEventListener('change', updateFilter);
    if (evidenceSelect) evidenceSelect.addEventListener('change', updateFilter);
    if (filterReset) {
      filterReset.addEventListener('click', () => {
        if (filterInput) filterInput.value = '';
        if (categorySelect) categorySelect.value = '';
        if (evidenceSelect) evidenceSelect.value = '';
        updateFilter();
        if (filterInput) filterInput.focus();
      });
    }

    updateFilter();
    if (homeSearch) homeSearch.hidden = false;
  }

  // Copy-to-clipboard for AI agent skill installation prompt
  const copyButton = document.getElementById('copy-prompt');
  const promptCode = document.getElementById('install-prompt');
  const copyStatus = document.getElementById('copy-status');

  if (copyButton && promptCode) {
    copyButton.hidden = false;
    copyButton.addEventListener('click', async () => {
      const text = promptCode.textContent || '';
      const successMsg = copyStatus?.dataset.success || 'Prompt copied.';
      const failureMsg = copyStatus?.dataset.failure || 'Copy unavailable; text selected.';
      try {
        await navigator.clipboard.writeText(text);
        if (copyStatus) copyStatus.textContent = successMsg;
      } catch {
        const range = document.createRange();
        range.selectNodeContents(promptCode);
        const selection = window.getSelection();
        if (selection) {
          selection.removeAllRanges();
          selection.addRange(range);
        }
        if (copyStatus) copyStatus.textContent = failureMsg;
      }
    });
  }

  // Subtle active section highlight in sidebar table of contents
  const tocLinks = Array.from(document.querySelectorAll('.toc-list a[href^="#"]'));
  if (tocLinks.length > 1 && 'IntersectionObserver' in window) {
    const map = new Map();
    for (const link of tocLinks) {
      const id = link.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (target) map.set(target, link);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            for (const link of tocLinks) {
              link.classList.remove('active');
              link.removeAttribute('aria-current');
            }
            const active = map.get(entry.target);
            if (active) {
              active.classList.add('active');
              active.setAttribute('aria-current', 'location');
            }
          }
        }
      },
      { rootMargin: '-96px 0px -70% 0px', threshold: 0.01 }
    );

    for (const target of map.keys()) observer.observe(target);
  }

  registerWebMcpTools();
}
