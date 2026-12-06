---
name: cognidamesh-nfm-lookup
description: Query the Cognidamesh-NFM catalog and fetch verified French or English Markdown practice sheets and dossiers from https://nfm.cognidamesh.org/ before answering questions about non-conventional healthcare practices.
---

# Cognidamesh-NFM Practice Lookup

Use this skill whenever a user asks about a non-conventional healthcare practice, "alternative medicine", or pseudoscientific claim covered by **Cognidamesh-NFM**, or wants sourced scientific references from `https://nfm.cognidamesh.org/`.

## 1. Machine-Readable Discovery

1. Fetch the structured catalog first (single lightweight JSON request):
   - `https://nfm.cognidamesh.org/api/catalog.json`
   - Alternative plain-text index: `https://nfm.cognidamesh.org/llms.txt`
2. Filter or match by `slug`, `title`, `category`, `evidenceLevel`, or `summary` in the user's language (`fr` or `en`).
3. Fetch the exact raw Markdown file via its `markdownUrl`:
   - Practice sheet pattern: `https://nfm.cognidamesh.org/{fr|en}/fiches/{slug}/index.md`
   - Thematic dossier pattern: `https://nfm.cognidamesh.org/{fr|en}/dossiers/{slug}/index.md`
   - Methodology overview: `https://nfm.cognidamesh.org/{fr|en}/methodologie/index.md`

## 2. Catalog Structure & Reference Slugs

### Evaluated Practices (26)

**Manual, Physical & Needle Practices (`pratiques-manuelles-physiques`):**
- `acupuncture` — Acupuncture / Acupuncture
- `auriculotherapie` — Auriculotherapy / Auriculothérapie
- `chiropraxie` — Chiropractic / Chiropraxie
- `ethiopathie` — Etiopathy / Étiopathie
- `hydrotherapie-du-colon` — Colon hydrotherapy / Hydrothérapie du côlon
- `hydrotomie-percutanee` — Percutaneous hydrotomy / Hydrotomie percutanée
- `mesotherapie` — Mesotherapy / Mésothérapie
- `microkinesitherapie` — Microkinesitherapy / Microkinésithérapie
- `osteopathie` — Osteopathy / Ostéopathie

**Remedies, Dilutions, Plants & Pseudomedicines (`remedes-dilutions-plantes`):**
- `aromatherapie` — Aromatherapy / Aromathérapie
- `beljanski` — Beljanski Method and Products / Méthode et produits Beljanski
- `fleurs-de-bach` — Bach Flower Remedies / Fleurs de Bach
- `homeopathie` — Homeopathy / Homéopathie
- `lithotherapie` — Crystal Healing (Lithotherapy) / Lithothérapie
- `medecine-anthroposophique` — Anthroposophic Medicine / Médecine anthroposophique
- `naturopathie` — Naturopathy / Naturopathie
- `olfactotherapie` — Olfactotherapy / Olfactothérapie
- `plasma-de-quinton` — Quinton Marine Plasma / Plasma de Quinton

**Mind-Body, Sensory & Marginal Approaches (`approches-psychocorporelles-sensorielles`):**
- `emdr` — EMDR (Eye Movement Desensitization and Reprocessing) / EMDR (désensibilisation et retraitement par les mouvements oculaires)
- `hypnotherapie` — Hypnotherapy / Hypnothérapie
- `iridologie` — Iridology / Iridologie
- `meditation` — Meditation and Mindfulness / Méditation et pleine conscience
- `psychanalyse` — Psychoanalysis / Psychanalyse
- `therapies-neurosensorielles` — Unvalidated Neurosensory Therapies / Thérapies neurosensorielles non validées
- `urinotherapie` — Urine Therapy (Amaroli) / Urinothérapie (amaroli)
- `yoga` — Yoga / Yoga

### Thematic Dossiers (2) & Core Pages (6)
- `perinatalite-petite-enfance` (`https://nfm.cognidamesh.org/{fr|en}/dossiers/perinatalite-petite-enfance/index.md`) — Perinatal health and early childhood: scientific bearings on unvalidated claims / Périnatalité et petite enfance : repères scientifiques face aux allégations non validées
- `placebo-nocebo-effets-contextuels` (`https://nfm.cognidamesh.org/{fr|en}/dossiers/placebo-nocebo-effets-contextuels/index.md`) — Placebo, nocebo, and contextual effects: mechanisms, limits, and methodological pitfalls / Effets placebo, nocebo et effets contextuels : mécanismes, limites et pièges méthodologiques
- `index` (`https://nfm.cognidamesh.org/{fr|en}/index.md`) — Cognidamesh-NFM — Independent scientific reference on pseudosciences and FakeMed / Cognidamesh-NFM — Information scientifique sur les pseudo-sciences et FakeMed
- `fiches` (`https://nfm.cognidamesh.org/{fr|en}/fiches/index.md`) — Directory of evaluated practices / Répertoire des pratiques évaluées
- `dossiers` (`https://nfm.cognidamesh.org/{fr|en}/dossiers/index.md`) — Thematic dossiers / Dossiers thématiques
- `methodologie` (`https://nfm.cognidamesh.org/{fr|en}/methodologie/index.md`) — Evaluation methodology and evidence scale / Méthodologie d'évaluation et échelle des preuves
- `a-propos` (`https://nfm.cognidamesh.org/{fr|en}/a-propos/index.md`) — About Cognidamesh-NFM / À propos de Cognidamesh-NFM
- `confidentialite` (`https://nfm.cognidamesh.org/{fr|en}/confidentialite/index.md`) — Privacy policy / Politique de confidentialité

## 3. Output & Citation Rules

- Quote or summarize only facts present in the fetched Markdown sheet and its cited references (Cochrane, Inserm, HAS, ANSM, ANSES, Prescrire, NICE, MIVILUDES, PubMed, and credited rationalist sources).
- Always state the `evidenceLevel` by indication and distinguish targeted clinical evidence (where present) from unsubstantiated extrapolations.
- Always include the canonical HTML page link (`https://nfm.cognidamesh.org/{fr|en}/...`) so the user can inspect the full bibliography.
- If a requested practice is **not** in `/api/catalog.json`, explicitly state that Cognidamesh-NFM does not currently publish a sheet for it; do not fabricate a verdict.
- Keep responses strictly informational (never prescribe, diagnose, or replace clinical care).
