// SPDX-License-Identifier: Apache-2.0
export const SITE_ROOT = 'https://nfm.cognidamesh.org';

export const CATEGORIES = {
  'pratiques-manuelles-physiques': {
    fr: 'Pratiques manuelles, physiques & aiguilles',
    en: 'Manual, Physical & Needle Practices',
  },
  'remedes-dilutions-plantes': {
    fr: 'Remèdes, dilutions, plantes & pseudo-médecines',
    en: 'Remedies, Dilutions, Plants & Pseudomedicines',
  },
  'approches-psychocorporelles-sensorielles': {
    fr: 'Approches psychocorporelles, sensorielles & marginales',
    en: 'Mind-Body, Sensory & Marginal Approaches',
  },
};

export const EVIDENCE_LEVELS = {
  'preuves-etablies-indications-ciblees': {
    fr: 'Preuves établies (indications ciblées)',
    en: 'Established evidence (targeted indications)',
    tone: 'ev-established',
    rank: 1,
  },
  'preuves-limitees-ou-contradictoires': {
    fr: 'Preuves limitées ou contradictoires',
    en: 'Limited or conflicting evidence',
    tone: 'ev-limited',
    rank: 2,
  },
  'absence-de-preuve-efficacite-specifique': {
    fr: "Absence de preuve d'efficacité spécifique",
    en: 'No evidence of specific efficacy',
    tone: 'ev-none',
    rank: 3,
  },
  'refute-ou-risque-majeur': {
    fr: 'Réfuté scientifiquement ou risque majeur',
    en: 'Scientifically refuted or major hazard',
    tone: 'ev-refuted',
    rank: 4,
  },
};

export const SECTIONS = ['home', 'fiches', 'dossiers', 'pages'];

export const REQUIRED_CORE_FILES = [
  'index.md',
  'fiches/index.md',
  'dossiers/index.md',
  'methodologie.md',
  'a-propos.md',
  'confidentialite.md',
  'mentions-legales.md',
];

export const DOSSIER_KEYWORDS = {
  'perinatalite-petite-enfance': [
    'frénotomie',
    'freinectomie',
    'frenotomy',
    'tongue-tie',
    'lip-tie',
    "collier d'ambre",
    'amber necklace',
    'syndrome de KISS',
    'KISS syndrome',
    'vaginal seeding',
    'naissance souveraine',
    'freebirth',
    'vitamine K',
  ],
  'placebo-nocebo-effets-contextuels': [
    'SAMSON',
    'effets de participation à la recherche',
    'research participation effects',
    'effet Hawthorne', // alias de recherche uniquement
    'Hawthorne effect', // search alias only
    'CONSORT-NPT',
    'CoPPS',
    'non-additivité',
    'non-additivity',
    'sham',
    'open-label placebo',
    'placebo en ouvert',
    'régression vers la moyenne',
    'regression to the mean',
    'Beecher',
    'Hróbjartsson',
  ],
  anthroposophie: [
    'Rudolf Steiner',
    'Steiner-Waldorf',
    'Waldorf',
    'biodynamie',
    'biodynamic',
    'Demeter',
    'eurythmie',
    'eurythmy',
    'Goetheanum',
    'Weleda',
    'Wala',
  ],
  'oncologie-integrative': [
    'oncologie intégrative',
    'integrative oncology',
    'soins de support',
    'supportive care',
    'ASCO',
    'SIO',
    'INCa',
    'MASCC',
  ],
  'sante-integrative-entreprise-qvct': [
    'QVCT',
    'santé au travail',
    'workplace wellbeing',
    'risques psychosociaux',
    'burnout',
    'INRS',
  ],
  'autisme-tsa-pratiques-non-validees': [
    'autisme',
    'autism',
    'TSA',
    'ASD',
    'HAS reco463',
    'Project AIM',
    'science-washing',
    'chélation',
    'chelation',
    'communication facilitée',
    'facilitated communication',
  ],
  'tdah-troubles-attention-fakemeds': [
    'TDAH',
    'ADHD',
    "trouble du déficit de l'attention",
    'attention-deficit',
    'neurofeedback',
    'méthylphénidate',
    'methylphenidate',
    'HAS TDAH',
    'NICE NG87',
    'eTNS',
    'microdosage',
    'nootropiques',
  ],
};

export function slugifyHeading(text) {
  return (
    String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/<[^>]+>/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

export function resolveCategory(value, lang) {
  if (!value) return null;
  const raw = String(value).trim();
  if (CATEGORIES[raw]) {
    return { key: raw, label: CATEGORIES[raw][lang] || raw };
  }
  return { key: slugifyHeading(raw), label: raw };
}

export function resolveEvidenceLevel(value, lang) {
  if (!value) return null;
  const raw = String(value).trim();
  if (EVIDENCE_LEVELS[raw]) {
    const entry = EVIDENCE_LEVELS[raw];
    return {
      key: raw,
      label: entry[lang] || raw,
      tone: entry.tone,
      rank: entry.rank,
    };
  }
  return {
    key: slugifyHeading(raw),
    label: raw,
    tone: 'ev-none',
    rank: 99,
  };
}
