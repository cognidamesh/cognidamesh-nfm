// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Marked } from 'marked';

const read = (file) => readFileSync(file, 'utf8');
const register = (name) => JSON.parse(read(`qa/editorial/${name}.json`));
const marked = new Marked();

function references(text) {
  const pattern = /(?:PMID\s*[:#]?\s*[\x60*\[]*|pubmed\.ncbi\.nlm\.nih\.gov\/)(\d{5,9})\b/gi;
  return new Set([...text.matchAll(pattern)].map((match) => match[1]));
}

function doiReferences(text) {
  // Retain balanced parentheses in DOI suffixes, e.g. Lancet identifiers.
  const pattern = /\b10\.\d{4,9}\/(?:[\w/.:+-]|\([^()\s]+\))+/gi;
  return new Set([...text.matchAll(pattern)].map(([doi]) => doi.toLowerCase().replace(/\.+$/, '')));
}

function normalizeReadingUrl(url) {
  return url
    .replace(/^\/fr\//, '/en/')
    .replace('https://www.cochrane.org/fr/evidence/', 'https://www.cochrane.org/evidence/')
    .replace('https://www.ema.europa.eu/fr/documents/', 'https://www.ema.europa.eu/en/documents/')
    .replace('_fr.pdf', '_en.pdf')
    .replace('https://eur-lex.europa.eu/legal-content/FR/', 'https://eur-lex.europa.eu/legal-content/EN/');
}

const LANG_MARKER_RE = /(?:·\s*([A-Z]{2}(?:\/[A-Z]{2})+)|·\s*(FR|EN|NL|DE)\b|\((FR|EN|NL|DE)(?:\/(FR|EN|NL|DE))?\))/g;

function splitReadingSection(text, lang, file) {
  const header = lang === 'fr'
    ? '### Lectures complémentaires et vulgarisation scientifique'
    : '### Further reading and science communication';
  const contextHeaderRe = lang === 'fr'
    ? /^#### Contexte et témoignages$/m
    : /^#### Background and personal accounts$/m;
  const parts = text.split(header);
  assert.equal(parts.length, 2, `Missing or duplicated ${header}`);
  const contextParts = parts[1].split(contextHeaderRe);
  assert(contextParts.length <= 2, `Duplicate context heading in ${file}`);
  return {
    tier2Text: parts[1],
    mainText: contextParts[0],
    contextText: contextParts[1] ?? '',
    hasContext: contextParts.length === 2,
  };
}

function extractLinks(markdown) {
  const links = [];
  marked.walkTokens(marked.lexer(markdown), (token) => {
    if (token.type === 'link') links.push(token.href);
  });
  return links;
}

export function classifyTier2Item(item) {
  const links = [];
  marked.walkTokens([item], (token) => {
    if (token.type === 'link') links.push(token.href);
  });
  if (links.length === 0) return null;
  if (links.some((href) => /(?:^|\/\/)(?:[a-z0-9-]+\.)*nofakemed\.fr(?:\/|$)/i.test(href))) {
    return links.some((href) => href.includes('tribune-homeopathie-english')) ? 'en' : 'fr';
  }
  const langs = new Set();
  let multiLangCombo = false;
  for (const match of item.text.matchAll(LANG_MARKER_RE)) {
    if (match[1]) {
      multiLangCombo = true;
      for (const part of match[1].split('/')) langs.add(part);
    } else if (match[4]) {
      multiLangCombo = true;
      langs.add(match[3]);
      langs.add(match[4]);
    } else {
      langs.add(match[2] || match[3]);
    }
  }
  if (multiLangCombo || langs.size !== 1) return 'other';
  const [only] = langs;
  if (only === 'FR') return 'fr';
  if (only === 'EN') return 'en';
  return 'other';
}

function checkTier2LanguageOrder(tier2Text, lang, file) {
  marked.walkTokens(marked.lexer(tier2Text), (token) => {
    if (token.type !== 'list') return;
    let seenOtherLang = false;
    for (const item of token.items) {
      const itemLang = classifyTier2Item(item);
      if (itemLang === null) continue;
      if (itemLang === lang) {
        assert(
          !seenOtherLang,
          `Tier 2 language order violation in ${file}: "${lang}" item appears after non-"${lang}" item (${item.text.slice(0, 80)})`,
        );
      } else {
        seenOtherLang = true;
      }
    }
  });
}

function tier1Links(text, lang) {
  const sourcesSplit = text.split(/^## (?:6\. )?Sources /m);
  if (sourcesSplit.length !== 2) return new Set();
  const header = lang === 'fr'
    ? '### Lectures complémentaires et vulgarisation scientifique'
    : '### Further reading and science communication';
  const tier1Part = sourcesSplit[1].split(header)[0];
  const links = new Set();
  marked.walkTokens(marked.lexer(tier1Part), (token) => {
    if (token.type === 'link') links.add(token.href);
  });
  return links;
}

function loadPublications() {
  const publications = new Map();
  const dois = new Set();
  const rows = read('qa/editorial/publications.tsv').trimEnd().split('\n').slice(1);
  for (const row of rows) {
    const [pmid, doi, types, noticeFor, study] = row.split('\t');
    assert(types && study && !publications.has(pmid), `Invalid or duplicate publication ${pmid}`);
    publications.set(pmid, { doi, types, noticeFor, study });
    if (doi) {
      assert(!dois.has(doi), `Duplicate DOI ${doi}`);
      dois.add(doi);
    }
  }
  for (const [pmid, { noticeFor, types }] of publications) {
    if (noticeFor !== '-') {
      assert(publications.has(noticeFor) && noticeFor !== pmid && /Erratum|Retraction Notice/.test(types),
        `Unlinked correction or retraction ${pmid}`);
    }
  }

  return publications;
}

function checkReviews(publications, reviews) {
  const ids = new Set();
  for (const record of register('cdsr')) {
    const { id, pmid, doi, checked } = record;
    assert(!ids.has(id) && doi.includes(id) && publications.get(pmid)?.doi === doi.toLowerCase(), `CDSR mismatch ${id}`);
    assert(/^\d{4}-\d{2}-\d{2}$/.test(checked), `Missing check date ${id}`);
    for (const field of ['group', 'funding', 'interests', 'bias', 'certainty', 'status']) {
      assert(record[field]?.trim(), `CDSR ${id} lacks ${field}`);
    }
    ids.add(id);
  }
  assert.deepEqual(ids, reviews, 'Synchronize qa/editorial/cdsr.json with cited CDSR reviews');
}

function checkDoiPairs(publications, text, file) {
  // Compare each DOI, including link targets, to the PMID of the citation.
  for (const line of text.split('\n')) {
    for (const segment of line.split(';')) {
      if (!segment.includes('10.')) continue;
      const ids = references(segment);
      if (ids.size !== 1) continue;
      const [pmid] = ids;
      for (const doi of doiReferences(segment)) {
        assert.equal(doi, publications.get(pmid)?.doi, `DOI mismatch for PMID ${pmid} in ${file}`);
      }
    }
  }
}

function checkClaim(claim, lang, body, file) {
  const label = `${file} — ${claim.source}`;
  // Values and qualifiers must occur in the same paragraph, before the bibliography.
  const match = body.split(/\n\s*\n/).some((paragraph) => {
    const thousands = lang === 'fr' ? /(\d)[ \u00a0\u202f](?=\d{3}\b)/g : /(\d)[ ,\u00a0\u202f](?=\d{3}\b)/g;
    const numbers = paragraph.replace(thousands, '$1')
      .replace(/−/g, '-').replace(/(\d),(\d)/g, '$1.$2').match(/-?\d+(?:\.\d+)?/g) ?? [];
    return claim.values.every((value) => numbers.includes(value)) &&
      claim[lang].every((regex) => new RegExp(regex, 'iu').test(paragraph));
  });
  assert(match, `Missing or inconsistent clinical result in ${label}`);
}

export function checkEditorial(pages) {
  const claims = register('claims');
  const publications = loadPublications();
  const notices = [...publications].filter(([, entry]) => entry.noticeFor !== '-');
  const pmids = new Set();
  const reviews = new Set();
  for (const claim of claims) {
    for (const key of ['locator', 'population', 'intervention', 'comparator', 'outcome', 'duration', 'result', 'limitations']) {
      assert(claim[key]?.trim(), `Missing ${key} for ${claim.source}`);
    }
    assert(claim.pages.length && claim.pages.every((page) => pages.includes(page)), `Unknown page for ${claim.source}`);
  }
  for (const page of pages) {
    let french;
    for (const lang of ['fr', 'en']) {
      const file = `content/${lang}/${page}.md`;
      const text = read(file);
      checkDoiPairs(publications, text, file);
      const body = text.split(/^## (?:6\. )?Sources /m)[0];
      assert(body.length < text.length, `No source boundary in ${file}`);
      const referencesOnPage = references(text);
      const { tier2Text, mainText, contextText, hasContext } = splitReadingSection(text, lang, file);
      const mainLinks = extractLinks(mainText);
      const contextLinks = contextText ? extractLinks(contextText) : [];
      const links = [...mainLinks, ...contextLinks];
      const t1Links = tier1Links(text, lang);
      for (const link of links) {
        assert(!t1Links.has(link), `Cross-tier duplicate link in Tier 1 and Tier 2 on ${file}: ${link}`);
      }
      const cdsr = new Set(text.match(/\bCD\d{6}\b/g) ?? []);
      assert.equal(new Set(links).size, links.length, `Duplicate reading on ${file}`);
      checkTier2LanguageOrder(tier2Text, lang, file);
      const current = {
        pmids: referencesOnPage,
        dois: doiReferences(text),
        cdsr,
        hasContext,
        mainLinks: new Set(mainLinks.map(normalizeReadingUrl)),
        contextLinks: new Set(contextLinks.map(normalizeReadingUrl)),
      };
      if (lang === 'fr') french = current;
      else assert.deepEqual(current, french, `FR/EN publication or reading mismatch on ${page}`);
      referencesOnPage.forEach((pmid) => pmids.add(pmid));
      for (const [notice, { noticeFor }] of notices) {
        assert.equal(referencesOnPage.has(notice), referencesOnPage.has(noticeFor),
          `Cite notice ${notice} alongside PMID ${noticeFor} in ${file}`);
      }
      cdsr.forEach((id) => reviews.add(id));
      if (referencesOnPage.has('25881019')) {
        assert(referencesOnPage.has('30978236') && /25881019.{0,150}(rétractée|retracted)/i.test(body),
          `Include the retraction notice for Gotink in ${file}`);
      }
      assert.doesNotMatch(text, /\b99\s+(?:cas\b|intoxications|décès|confirmed|poisonings|cases\b|deaths)/i,
        `Do not turn safety reports into confirmed cases in ${file}`);
      for (const claim of claims.filter((item) => item.pages.includes(page))) {
        const pmid = claim.source.match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/)?.[1];
        assert(pmid ? referencesOnPage.has(pmid) : text.includes(claim.source), `Source missing in ${file}: ${claim.source}`);
        checkClaim(claim, lang, body, file);
      }
    }
  }
  assert.deepEqual(new Set(publications.keys()), pmids, 'Synchronize qa/editorial/publications.tsv with cited PMIDs');
  checkReviews(publications, reviews);
  console.log(`✓ Editorial checks passed (${pages.length} bilingual pairs, ${claims.length} results, ${pmids.size} PMIDs, ${reviews.size} CDSR records)`);
}
