// Progressive enhancement: nav drawer, instant practice directory filter, active TOC, prompt copy, and optional WebMCP tools.

const toggle = document.getElementById('nav-toggle');
const drawer = document.getElementById('mobile-drawer');

if (toggle && drawer) {
  const closeDrawer = () => {
    drawer.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };

  toggle.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drawer.classList.contains('open')) {
      closeDrawer();
      toggle.focus();
    }
  });
}

// Instant search & multi-criteria filter on practices directory
const filterInput = document.getElementById('fiches-filter');
const categorySelect = document.getElementById('fiches-category');
const evidenceSelect = document.getElementById('fiches-evidence');
const filterCount = document.getElementById('fiches-count');
const filterReset = document.getElementById('fiches-reset');
const filterEmpty = document.getElementById('fiches-empty');
const cards = Array.from(document.querySelectorAll('[data-fiche-card]'));

if (cards.length > 0 && (filterInput || categorySelect || evidenceSelect)) {
  const normalize = (str) =>
    String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  const updateFilter = () => {
    const q = normalize(filterInput ? filterInput.value.trim() : '');
    const cat = categorySelect ? categorySelect.value : '';
    const ev = evidenceSelect ? evidenceSelect.value : '';
    let visible = 0;

    for (const card of cards) {
      const haystack = normalize(card.dataset.search || card.textContent || '');
      const cardCat = card.dataset.category || '';
      const cardEv = card.dataset.evidence || '';

      const matchQuery = !q || haystack.includes(q);
      const matchCat = !cat || cardCat === cat;
      const matchEv = !ev || cardEv === ev;
      const match = matchQuery && matchCat && matchEv;

      card.hidden = !match;
      if (match) visible += 1;
    }

    if (filterCount) {
      const template = filterCount.dataset.template || '{n} / {total}';
      filterCount.textContent = template
        .replace('{n}', String(visible))
        .replace('{total}', String(cards.length));
    }

    if (filterEmpty) {
      filterEmpty.hidden = visible > 0;
    }

    if (filterReset) {
      filterReset.hidden = !(q || cat || ev);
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
          for (const link of tocLinks) link.classList.remove('active');
          const active = map.get(entry.target);
          if (active) active.classList.add('active');
        }
      }
    },
    { rootMargin: '-96px 0px -70% 0px', threshold: 0.01 }
  );

  for (const target of map.keys()) observer.observe(target);
}

// Optional WebMCP tool registration when supported by browser agent harness
if (typeof navigator !== 'undefined' && navigator.modelContext && typeof navigator.modelContext.registerTool === 'function') {
  let cachedCatalog = null;
  const getCatalog = async () => {
    if (!cachedCatalog) {
      const res = await fetch('/api/catalog.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cachedCatalog = await res.json();
    }
    return cachedCatalog;
  };
  const wrapTool = (data) => ({
    ...data,
    content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  });
  const normalize = (str) =>
    String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

  navigator.modelContext.registerTool({
    name: 'search_cognidamesh_nfm',
    description: 'Search Cognidamesh-NFM evaluated practice sheets and thematic dossiers in French or English.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Practice name, keyword, or slug' },
        language: { type: 'string', enum: ['fr', 'en'] },
        category: { type: 'string', description: 'Optional category slug filter' },
        evidenceLevel: { type: 'string', description: 'Optional evidenceLevel slug filter' },
      },
    },
    async execute({ query = '', language, category = '', evidenceLevel = '' } = {}) {
      const catalog = await getCatalog();
      const lang = language === 'en' || language === 'fr' ? language : (document.documentElement.lang === 'en' ? 'en' : 'fr');
      const q = normalize(query.trim());
      const cat = normalize(category.trim());
      const ev = normalize(evidenceLevel.trim());
      const pages = (catalog.pages?.[lang] || []).filter((p) => {
        if (cat && normalize(p.category) !== cat) return false;
        if (ev && normalize(p.evidenceLevel) !== ev) return false;
        if (!q && !cat && !ev) return p.section === 'fiches' || p.section === 'dossiers';
        if (!q) return true;
        const hay = normalize(`${p.slug} ${p.title} ${p.summary} ${p.category || ''} ${p.categoryLabel || ''} ${p.evidenceLevel || ''} ${p.evidenceLevelLabel || ''}`);
        return hay.includes(q);
      });
      return wrapTool({ language: lang, count: pages.length, results: pages });
    },
  });

  navigator.modelContext.registerTool({
    name: 'list_cognidamesh_nfm_skills',
    description: 'List downloadable Cognidamesh-NFM Agent Skills, taxonomies, and machine-readable entry points.',
    inputSchema: { type: 'object', properties: {} },
    async execute() {
      const catalog = await getCatalog();
      return wrapTool({
        endpoints: catalog.endpoints,
        taxonomies: catalog.taxonomies,
        skills: catalog.skills,
      });
    },
  });

  navigator.modelContext.registerTool({
    name: 'get_install_prompt',
    description: 'Return the ready-to-use AI agent installation prompt for Cognidamesh-NFM skills.',
    inputSchema: { type: 'object', properties: {} },
    async execute() {
      return wrapTool({
        language: document.documentElement.lang || 'fr',
        agentGuideUrl: `${location.origin}/agent.md`,
        prompt: promptCode ? promptCode.textContent : '',
      });
    },
  });
}
