# CONTENT-SCHEMA.md — Contrat éditorial et technique Cognidamesh-NFM

Ce document spécifie l'arborescence exacte et le format YAML/Markdown attendus par le générateur statique (`build.mjs`) et le script de vérification (`scripts/check.mjs`) à la racine du dépôt.

Tout fichier produit sous `content/fr/` et `content/en/` doit respecter strictement ce contrat pour garantir un build sans erreur et une parité bilingue 1:1.

---

## 1. Arborescence exacte attendue (`content/fr/` et `content/en/`)

La parité **1:1** entre `content/fr/` et `content/en/` est obligatoire : chaque fichier relatif sous `content/fr/` doit avoir exactement le même chemin relatif sous `content/en/`.

Total attendu à terme : **131 fichiers FR + 131 fichiers EN = 262 fichiers Markdown** :

### Pages socle & index (7 FR + 7 EN)

| Chemin relatif | `section` | `slug` | Route générée (`{lang}` = `fr` ou `en`) | Endpoint Markdown brut |
|---|---|---|---|---|
| `index.md` | `home` | `index` | `/{lang}/` (et `/` pour FR) | `/{lang}/index.md` (et `/index.md`) |
| `methodologie.md` | `pages` | `methodologie` | `/{lang}/methodologie/` | `/{lang}/methodologie/index.md` |
| `a-propos.md` | `pages` | `a-propos` | `/{lang}/a-propos/` | `/{lang}/a-propos/index.md` |
| `confidentialite.md` | `pages` | `confidentialite` | `/{lang}/confidentialite/` | `/{lang}/confidentialite/index.md` |
| `mentions-legales.md` | `pages` | `mentions-legales` | `/{lang}/mentions-legales/` | `/{lang}/mentions-legales/index.md` |
| `fiches/index.md` | `fiches` | `fiches` | `/{lang}/fiches/` | `/{lang}/fiches/index.md` |
| `dossiers/index.md` | `dossiers` | `dossiers` | `/{lang}/dossiers/` | `/{lang}/dossiers/index.md` |

### Dossiers thématiques (7 FR + 7 EN)

| Chemin relatif | `section` | `slug` | Route générée | Endpoint Markdown brut |
|---|---|---|---|---|
| `dossiers/perinatalite-petite-enfance.md` | `dossiers` | `perinatalite-petite-enfance` | `/{lang}/dossiers/perinatalite-petite-enfance/` | `/{lang}/dossiers/perinatalite-petite-enfance/index.md` |
| `dossiers/placebo-nocebo-effets-contextuels.md` | `dossiers` | `placebo-nocebo-effets-contextuels` | `/{lang}/dossiers/placebo-nocebo-effets-contextuels/` | `/{lang}/dossiers/placebo-nocebo-effets-contextuels/index.md` |
| `dossiers/anthroposophie.md` | `dossiers` | `anthroposophie` | `/{lang}/dossiers/anthroposophie/` | `/{lang}/dossiers/anthroposophie/index.md` |
| `dossiers/oncologie-integrative.md` | `dossiers` | `oncologie-integrative` | `/{lang}/dossiers/oncologie-integrative/` | `/{lang}/dossiers/oncologie-integrative/index.md` |
| `dossiers/sante-integrative-entreprise-qvct.md` | `dossiers` | `sante-integrative-entreprise-qvct` | `/{lang}/dossiers/sante-integrative-entreprise-qvct/` | `/{lang}/dossiers/sante-integrative-entreprise-qvct/index.md` |
| `dossiers/autisme-tsa-pratiques-non-validees.md` | `dossiers` | `autisme-tsa-pratiques-non-validees` | `/{lang}/dossiers/autisme-tsa-pratiques-non-validees/` | `/{lang}/dossiers/autisme-tsa-pratiques-non-validees/index.md` |
| `dossiers/tdah-troubles-attention-fakemeds.md` | `dossiers` | `tdah-troubles-attention-fakemeds` | `/{lang}/dossiers/tdah-troubles-attention-fakemeds/` | `/{lang}/dossiers/tdah-troubles-attention-fakemeds/index.md` |

### Fiches pratiques évaluées (117 FR + 117 EN)

Chaque fichier sous `content/{fr,en}/fiches/<slug>.md` génère la route `/{lang}/fiches/<slug>/` et l'endpoint `/{lang}/fiches/<slug>/index.md`.

**Lot 1 — Pratiques manuelles, physiques & aiguilles (`category: "pratiques-manuelles-physiques"`) — 35 fiches :**
1. `fiches/acupuncture.md` (`slug: "acupuncture"`, `order: 1`)
2. `fiches/auriculotherapie.md` (`slug: "auriculotherapie"`, `order: 2`)
3. `fiches/chiropraxie.md` (`slug: "chiropraxie"`, `order: 3`)
4. `fiches/osteopathie.md` (`slug: "osteopathie"`, `order: 4`)
5. `fiches/ethiopathie.md` (`slug: "ethiopathie"`, `order: 5`)
6. `fiches/microkinesitherapie.md` (`slug: "microkinesitherapie"`, `order: 6`)
7. `fiches/mesotherapie.md` (`slug: "mesotherapie"`, `order: 7`)
8. `fiches/hydrotomie-percutanee.md` (`slug: "hydrotomie-percutanee"`, `order: 8`)
9. `fiches/hydrotherapie-du-colon.md` (`slug: "hydrotherapie-du-colon"`, `order: 9`)
10. `fiches/fasciatherapie.md` (`slug: "fasciatherapie"`, `order: 29`)
11. `fiches/reflexologie.md` (`slug: "reflexologie"`, `order: 31`)
12. `fiches/ventouses-hijama.md` (`slug: "ventouses-hijama"`, `order: 41`)
13. `fiches/kinesiologie.md` (`slug: "kinesiologie"`, `order: 47`)
14. `fiches/qi-gong-tai-chi.md` (`slug: "qi-gong-tai-chi"`, `order: 50`)
15. `fiches/methode-wim-hof-bains-glaces.md` (`slug: "methode-wim-hof-bains-glaces"`, `order: 51`)
16. `fiches/shiatsu.md` (`slug: "shiatsu"`, `order: 52`)
17. `fiches/cures-thermales.md` (`slug: "cures-thermales"`, `order: 61`)
18. `fiches/packing.md` (`slug: "packing"`, `order: 62`)
19. `fiches/oxygenotherapie-hyperbare-hors-indication.md` (`slug: "oxygenotherapie-hyperbare-hors-indication"`, `order: 66`)
20. `fiches/photobiomodulation-lllt.md` (`slug: "photobiomodulation-lllt"`, `order: 68`)
21. `fiches/methode-poyet.md` (`slug: "methode-poyet"`, `order: 69`)
22. `fiches/technique-neuro-cutanee-tnc.md` (`slug: "technique-neuro-cutanee-tnc"`, `order: 70`)
23. `fiches/integration-reflexes-archaiques.md` (`slug: "integration-reflexes-archaiques"`, `order: 72`)
24. `fiches/methode-naet.md` (`slug: "methode-naet"`, `order: 79`)
25. `fiches/oligoscan-mesures-tissulaires.md` (`slug: "oligoscan-mesures-tissulaires"`, `order: 84`)
26. `fiches/methode-niromathe.md` (`slug: "methode-niromathe"`, `order: 85`)
27. `fiches/cryotherapie-corps-entier.md` (`slug: "cryotherapie-corps-entier"`, `order: 86`)
28. `fiches/kinesiotaping.md` (`slug: "kinesiotaping"`, `order: 94`)
29. `fiches/ozonotherapie.md` (`slug: "ozonotherapie"`, `order: 101`)
30. `fiches/biokinergie-methode-gesret.md` (`slug: "biokinergie-methode-gesret"`, `order: 102`)
31. `fiches/magnetotherapie-earthing.md` (`slug: "magnetotherapie-earthing"`, `order: 103`)
32. `fiches/bougies-auriculaires-hopi.md` (`slug: "bougies-auriculaires-hopi"`, `order: 105`)
33. `fiches/jin-shin-jyutsu.md` (`slug: "jin-shin-jyutsu"`, `order: 110`)
34. `fiches/methode-feldenkrais-alexander.md` (`slug: "methode-feldenkrais-alexander"`, `order: 114`)
35. `fiches/hirudotherapie-sangsues.md` (`slug: "hirudotherapie-sangsues"`, `order: 117`)

**Lot 2 — Remèdes, dilutions, plantes & pseudo-médecines (`category: "remedes-dilutions-plantes"`) — 38 fiches :**
36. `fiches/homeopathie.md` (`slug: "homeopathie"`, `order: 10`)
37. `fiches/naturopathie.md` (`slug: "naturopathie"`, `order: 11`)
38. `fiches/aromatherapie.md` (`slug: "aromatherapie"`, `order: 12`)
39. `fiches/fleurs-de-bach.md` (`slug: "fleurs-de-bach"`, `order: 13`)
40. `fiches/lithotherapie.md` (`slug: "lithotherapie"`, `order: 14`)
41. `fiches/olfactotherapie.md` (`slug: "olfactotherapie"`, `order: 15`)
42. `fiches/medecine-anthroposophique.md` (`slug: "medecine-anthroposophique"`, `order: 16`)
43. `fiches/beljanski.md` (`slug: "beljanski"`, `order: 17`)
44. `fiches/plasma-de-quinton.md` (`slug: "plasma-de-quinton"`, `order: 18`)
45. `fiches/medecine-integrative.md` (`slug: "medecine-integrative"`, `order: 30`)
46. `fiches/mms-dioxyde-de-chlore.md` (`slug: "mms-dioxyde-de-chlore"`, `order: 36`)
47. `fiches/jeune-therapeutique-crudivorisme.md` (`slug: "jeune-therapeutique-crudivorisme"`, `order: 37`)
48. `fiches/medecine-traditionnelle-chinoise.md` (`slug: "medecine-traditionnelle-chinoise"`, `order: 38`)
49. `fiches/ayurveda.md` (`slug: "ayurveda"`, `order: 39`)
50. `fiches/medecine-quantique.md` (`slug: "medecine-quantique"`, `order: 40`)
51. `fiches/phytotherapie-herboristerie.md` (`slug: "phytotherapie-herboristerie"`, `order: 48`)
52. `fiches/oeuf-de-yoni-yoni-steam.md` (`slug: "oeuf-de-yoni-yoni-steam"`, `order: 49`)
53. `fiches/medecine-prophetique.md` (`slug: "medecine-prophetique"`, `order: 57`)
54. `fiches/apitherapie-apipuncture.md` (`slug: "apitherapie-apipuncture"`, `order: 60`)
55. `fiches/micronutrition-nutritherapie.md` (`slug: "micronutrition-nutritherapie"`, `order: 63`)
56. `fiches/bol-d-air-jacquier.md` (`slug: "bol-d-air-jacquier"`, `order: 64`)
57. `fiches/eau-dynamisee-structuree.md` (`slug: "eau-dynamisee-structuree"`, `order: 65`)
58. `fiches/epigenetique-emotionnelle-micro-immunotherapie.md` (`slug: "epigenetique-emotionnelle-micro-immunotherapie"`, `order: 67`)
59. `fiches/mycotherapie-champignons-medicinaux.md` (`slug: "mycotherapie-champignons-medicinaux"`, `order: 76`)
60. `fiches/argent-colloidal.md` (`slug: "argent-colloidal"`, `order: 77`)
61. `fiches/chelation-metaux-lourds-hors-indication.md` (`slug: "chelation-metaux-lourds-hors-indication"`, `order: 78`)
62. `fiches/regimes-sans-gluten-caseine-seignalet.md` (`slug: "regimes-sans-gluten-caseine-seignalet"`, `order: 80`)
63. `fiches/corossol-remedes-anticancer.md` (`slug: "corossol-remedes-anticancer"`, `order: 81`)
64. `fiches/amygdaline-vitamine-b17-laetrile.md` (`slug: "amygdaline-vitamine-b17-laetrile"`, `order: 82`)
65. `fiches/tests-intolerance-alimentaire-igg.md` (`slug: "tests-intolerance-alimentaire-igg"`, `order: 87`)
66. `fiches/bleu-de-methylene-dmso-peroxyde.md` (`slug: "bleu-de-methylene-dmso-peroxyde"`, `order: 88`)
67. `fiches/complements-alimentaires-allegations.md` (`slug: "complements-alimentaires-allegations"`, `order: 92`)
68. `fiches/gemmotherapie.md` (`slug: "gemmotherapie"`, `order: 97`)
69. `fiches/oligotherapie-sels-schussler.md` (`slug: "oligotherapie-sels-schussler"`, `order: 98`)
70. `fiches/cbd-cannabidiol-allegations-sante.md` (`slug: "cbd-cannabidiol-allegations-sante"`, `order: 100`)
71. `fiches/argilotherapie-zeolithe-silicium-g5.md` (`slug: "argilotherapie-zeolithe-silicium-g5"`, `order: 104`)
72. `fiches/spagyrie.md` (`slug: "spagyrie"`, `order: 107`)
73. `fiches/medecine-tibetaine.md` (`slug: "medecine-tibetaine"`, `order: 108`)

**Lot 3 — Approches psychocorporelles, sensorielles & marginales (`category: "approches-psychocorporelles-sensorielles"`) — 44 fiches :**
74. `fiches/emdr.md` (`slug: "emdr"`, `order: 19`)
75. `fiches/hypnotherapie.md` (`slug: "hypnotherapie"`, `order: 20`)
76. `fiches/meditation.md` (`slug: "meditation"`, `order: 21`)
77. `fiches/psychanalyse.md` (`slug: "psychanalyse"`, `order: 22`)
78. `fiches/yoga.md` (`slug: "yoga"`, `order: 23`)
79. `fiches/iridologie.md` (`slug: "iridologie"`, `order: 24`)
80. `fiches/therapies-neurosensorielles.md` (`slug: "therapies-neurosensorielles"`, `order: 25`)
81. `fiches/urinotherapie.md` (`slug: "urinotherapie"`, `order: 26`)
82. `fiches/art-therapie.md` (`slug: "art-therapie"`, `order: 27`)
83. `fiches/decodage-biologique.md` (`slug: "decodage-biologique"`, `order: 28`)
84. `fiches/sophrologie.md` (`slug: "sophrologie"`, `order: 32`)
85. `fiches/therapie-transgenerationnelle.md` (`slug: "therapie-transgenerationnelle"`, `order: 33`)
86. `fiches/communication-non-violente.md` (`slug: "communication-non-violente"`, `order: 34`)
87. `fiches/reiki.md` (`slug: "reiki"`, `order: 35`)
88. `fiches/magnetisme-coupeurs-de-feu.md` (`slug: "magnetisme-coupeurs-de-feu"`, `order: 42`)
89. `fiches/access-bars.md` (`slug: "access-bars"`, `order: 43`)
90. `fiches/programmation-neuro-linguistique.md` (`slug: "programmation-neuro-linguistique"`, `order: 44`)
91. `fiches/chamanisme-neochamanisme.md` (`slug: "chamanisme-neochamanisme"`, `order: 45`)
92. `fiches/eft.md` (`slug: "eft"`, `order: 46`)
93. `fiches/enneagramme.md` (`slug: "enneagramme"`, `order: 53`)
94. `fiches/sonotherapie.md` (`slug: "sonotherapie"`, `order: 54`)
95. `fiches/geobiologie.md` (`slug: "geobiologie"`, `order: 55`)
96. `fiches/gestalt-rebirth.md` (`slug: "gestalt-rebirth"`, `order: 56`)
97. `fiches/respirianisme-pranisme.md` (`slug: "respirianisme-pranisme"`, `order: 58`)
98. `fiches/sylvotherapie.md` (`slug: "sylvotherapie"`, `order: 59`)
99. `fiches/theorie-polyvagale-vulgarisee.md` (`slug: "theorie-polyvagale-vulgarisee"`, `order: 71`)
100. `fiches/gelotherapie-yoga-du-rire.md` (`slug: "gelotherapie-yoga-du-rire"`, `order: 73`)
101. `fiches/focusing-gendlin.md` (`slug: "focusing-gendlin"`, `order: 74`)
102. `fiches/radiesthesie-communication-animale.md` (`slug: "radiesthesie-communication-animale"`, `order: 75`)
103. `fiches/communication-facilitee-psychophanie.md` (`slug: "communication-facilitee-psychophanie"`, `order: 83`)
104. `fiches/neurofeedback.md` (`slug: "neurofeedback"`, `order: 89`)
105. `fiches/coaching-bien-etre-therapeutique.md` (`slug: "coaching-bien-etre-therapeutique"`, `order: 90`)
106. `fiches/pensee-positive-loi-attraction.md` (`slug: "pensee-positive-loi-attraction"`, `order: 91`)
107. `fiches/toucher-therapeutique.md` (`slug: "toucher-therapeutique"`, `order: 93`)
108. `fiches/tantra-therapeutique.md` (`slug: "tantra-therapeutique"`, `order: 95`)
109. `fiches/coherence-cardiaque.md` (`slug: "coherence-cardiaque"`, `order: 96`)
110. `fiches/doulas-accompagnement-perinatal-non-reglemente.md` (`slug: "doulas-accompagnement-perinatal-non-reglemente"`, `order: 99`)
111. `fiches/methode-simonton.md` (`slug: "methode-simonton"`, `order: 106`)
112. `fiches/chromotherapie.md` (`slug: "chromotherapie"`, `order: 109`)
113. `fiches/analyse-transactionnelle.md` (`slug: "analyse-transactionnelle"`, `order: 111`)
114. `fiches/methode-vittoz.md` (`slug: "methode-vittoz"`, `order: 112`)
115. `fiches/equitherapie-mediation-animale-allegations.md` (`slug: "equitherapie-mediation-animale-allegations"`, `order: 113`)
116. `fiches/brainspotting-somatic-experiencing.md` (`slug: "brainspotting-somatic-experiencing"`, `order: 115`)
117. `fiches/human-design-design-humain.md` (`slug: "human-design-design-humain"`, `order: 116`)

---

## 2. Spécification du frontmatter YAML

Tous les champs ci-dessous sont lus par `build.mjs` (via `gray-matter`) et exportés dans `/api/catalog.json` ainsi que dans les interfaces de filtrage.

| Champ | Type | Requis | Valeurs / Format attendus | Usage dans `build.mjs` & `scripts/check.mjs` |
|---|---|---|---|---|
| `title` | `string` | **Oui (toutes pages)** | Titre clair de la page ou pratique (ex. `"Homéopathie"` / `"Homeopathy"`) | Balise `<h1>`, `<title>`, cartes, index alphabétique, `catalog.json` |
| `slug` | `string` | **Oui (toutes pages)** | Identifiant ASCII kebab-case identique au nom du fichier sans `.md` (ou nom du dossier parent pour `*/index.md`, `"index"` pour la racine) | Contrôle de cohérence `check.mjs`, recherche WebMCP, `catalog.json` |
| `section` | `string` | **Oui (toutes pages)** | Enum strict : `"home"` \| `"fiches"` \| `"dossiers"` \| `"pages"` | Routage des templates, fil d'Ariane, `llms.txt`, `catalog.json` |
| `category` | `string` | **Oui sur `fiches/<slug>.md`** (omettre ou laisser absent ailleurs) | Clé canonique recommandée (voir table § 3) ; toute chaîne non vide est tolérée en repli | Badge carte/article, filtre instantané `#fiches-category`, `catalog.json` |
| `evidenceLevel` | `string` | **Oui sur `fiches/<slug>.md`** (omettre ou laisser absent ailleurs) | Clé canonique recommandée (voir table § 3) ; toute chaîne non vide est tolérée en repli | Badge couleur sémantique, filtre `#fiches-evidence`, `llms.txt`, `catalog.json` |
| `claimReviewed` | `string` | Oui pour une fiche | Allégation précise, dans la langue de la fiche, avec la population ou l’indication utile | Catalogue, JSON-LD `ClaimReview` et export `claim_reviewed` |
| `evidenceReason` | `string` | Oui pour une fiche | Réponse courte à cette allégation ou justification de sécurité. Expliciter le danger si le risque motive le classement | Répertoire, fiche, catalogue, `reviewRating.alternateName` et export `evidence_reason` |
| `summary` | `string` | **Oui (toutes pages)** | 1 à 2 phrases synthétiques (max ~240 car. recommandé) | Meta description, chapô, cartes, `llms.txt`, `catalog.json` |
| `updated` | `string` (date ISO) | **Oui (toutes pages)** | Format `"YYYY-MM-DD"` entre guillemets (ex. `"2026-12-05"`) | Métadonnée d'en-tête (`Mis à jour le` / `Updated`), `catalog.json` |
| `readingTime` | `string` | **Oui (toutes pages)** | Durée lisible courte : `"6 min"` (FR) / `"6 min read"` (EN) | Pied de carte, métadonnée d'en-tête, `catalog.json` |
| `author` | `string` | **Oui (toutes pages)** | Valeur exacte : `"Cognidamesh-NFM"` | Métadonnée d'en-tête, `catalog.json`, vérifié par `check.mjs` |
| `license` | `string` | **Oui (toutes pages)** | Valeur canonique exacte : `"CC-BY-SA-4.0"` (obligatoire et synchronisée FR/EN sur les 262 pages Markdown) | Métadonnée de licence éditoriale exposée dans `/api/catalog*.json`, vérifiée par `check.mjs` |
| `nofakemedUrl` | `string` (URL) | **Oui sur les 26 fiches historiques** (ou toute fiche disposant d'une page vérifiée sur `nofakemed.fr`) ; **optionnel / à omettre** sinon et hors `fiches/<slug>.md` | URL canonique `https://nofakemed.fr/<slug>/` issue de la liste blanche vérifiée, strictement identique entre FR et EN | Lien externe indépendant Palier 2 dans la barre latérale de la fiche et dans `api/catalog*.json`, contrôlé par `check.mjs` |
| `order` | `integer` | Optionnel (recommandé sur `dossiers/*` et `pages`) | Entier positif (ex. `1`, `2`, `3`) | Tri d'affichage dans les dossiers et pages socle, `catalog.json` |

---

## 3. Valeurs canoniques de `category` et `evidenceLevel`

L'utilisation exacte des clés canoniques ci-dessous garantit des libellés bilingues harmonisés, le tri par niveau de preuve dans le filtre `/fr/fiches/` & `/en/fiches/`, et la coloration sémantique automatique des badges.

### `category` (3 clés canoniques)

| Clé YAML (`category`) | Libellé affiché FR | Libellé affiché EN |
|---|---|---|
| `"pratiques-manuelles-physiques"` | Pratiques manuelles, physiques & aiguilles | Manual, Physical & Needle Practices |
| `"remedes-dilutions-plantes"` | Remèdes, dilutions, plantes & pseudo-médecines | Remedies, Dilutions, Plants & Pseudomedicines |
| `"approches-psychocorporelles-sensorielles"` | Approches psychocorporelles, sensorielles & marginales | Mind-Body, Sensory & Marginal Approaches |

### `evidenceLevel` (4 clés canoniques)

| Clé YAML (`evidenceLevel`) | Libellé affiché FR | Libellé affiché EN | Classe CSS badge |
|---|---|---|---|
| `"preuves-etablies-indications-ciblees"` | Preuves établies (indications ciblées) | Established evidence (targeted indications) | `ev-established` (vert) |
| `"preuves-limitees-ou-contradictoires"` | Preuves limitées ou contradictoires | Limited or conflicting evidence | `ev-limited` (ambre) |
| `"absence-de-preuve-efficacite-specifique"` | Absence de preuve d'efficacité spécifique | No evidence of specific efficacy | `ev-none` (neutre) |
| `"refute-ou-risque-majeur"` | Réfuté scientifiquement ou risque majeur | Scientifically refuted or major hazard | `ev-refuted` (rouge) |

> **Note de compatibilité :** si la grille méthodologique de référence introduit un libellé spécifique non listé ci-dessus, `build.mjs` l'affiche tel quel sans faire échouer le build, mais les clés canoniques ci-dessus restent fortement recommandées pour l'alignement FR/EN et le filtrage unifié.

---

## 4. Modèles prêts à copier

### 4.1 Fiche pratique (`content/fr/fiches/homeopathie.md` et `content/en/fiches/homeopathie.md`)

FR :
```yaml
---
title: "Homéopathie"
slug: "homeopathie"
section: "fiches"
category: "remedes-dilutions-plantes"
evidenceLevel: "refute-ou-risque-majeur"
summary: "Aucun bénéfice clinique robuste face au placebo. Les faibles signaux sur deux critères ne justifient pas de remplacer un traitement éprouvé ou une vaccination. Les basses dilutions peuvent contenir des substances actives."
claimReviewed: "Les nosodes homéopathiques protègent de la rougeole et peuvent remplacer la vaccination."
evidenceReason: "Remplacer une vaccination par des nosodes laisse la personne sans protection démontrée."
updated: "2026-12-14"
readingTime: "9 min"
author: "Cognidamesh-NFM"
order: 10
nofakemedUrl: "https://nofakemed.fr/argumentaire-homeopathie/"
license: "CC-BY-SA-4.0"
---
```

EN :
```yaml
---
title: "Homeopathy"
slug: "homeopathie"
section: "fiches"
category: "remedes-dilutions-plantes"
evidenceLevel: "refute-ou-risque-majeur"
summary: "No robust clinical benefit over placebo. Low-certainty findings on two outcomes offer no basis for replacing effective care or vaccination. Low dilutions may contain active substances."
claimReviewed: "Homeopathic nosodes protect against measles and can replace vaccination."
evidenceReason: "Replacing vaccination with nosodes leaves people without proven protection."
updated: "2026-12-14"
readingTime: "9 min read"
author: "Cognidamesh-NFM"
order: 10
nofakemedUrl: "https://nofakemed.fr/argumentaire-homeopathie/"
license: "CC-BY-SA-4.0"
---
```

### 4.2 Dossier thématique (`content/fr/dossiers/perinatalite-petite-enfance.md`)

```yaml
---
title: "Périnatalité et petite enfance : repères scientifiques face aux allégations non validées"
slug: "perinatalite-petite-enfance"
section: "dossiers"
summary: "Synthèse des risques documentés et de l'état des preuves autour de la grossesse, de l'allaitement et du nourrisson."
updated: "2026-12-05"
readingTime: "10 min"
author: "Cognidamesh-NFM"
order: 1
license: "CC-BY-SA-4.0"
---
```

### 4.3 Index de section (`fiches/index.md` et `dossiers/index.md`)

```yaml
---
title: "Répertoire des pratiques évaluées"
slug: "fiches"
section: "fiches"
summary: "Catalogue bilingue des pratiques de soin non conventionnelles évaluées selon l'échelle de preuves Cognidamesh-NFM."
updated: "2026-12-05"
readingTime: "3 min"
author: "Cognidamesh-NFM"
license: "CC-BY-SA-4.0"
---
```

### 4.4 Accueil (`index.md`) et pages socle (`methodologie.md`, `a-propos.md`, `confidentialite.md`, `mentions-legales.md`)

Accueil (`content/fr/index.md`) :
```yaml
---
title: "Cognidamesh-NFM — Information scientifique sur les pseudo-sciences et FakeMed"
slug: "index"
section: "home"
summary: "Base de connaissances indépendante et sourcée évaluant les pratiques de santé non conventionnelles à la lumière du consensus scientifique."
updated: "2026-12-05"
readingTime: "2 min"
author: "Cognidamesh-NFM"
license: "CC-BY-SA-4.0"
---
```

Page socle (`content/fr/methodologie.md`) :
```yaml
---
title: "Méthodologie d'évaluation et échelle des preuves"
slug: "methodologie"
section: "pages"
summary: "Principes d'analyse des preuves cliniques, plausibilité biologique, effets contextuels et grille de risques utilisée par Cognidamesh-NFM."
updated: "2026-12-05"
readingTime: "7 min"
author: "Cognidamesh-NFM"
order: 1
license: "CC-BY-SA-4.0"
---
```

---

## 5. Conventions Markdown & règles d'hygiène éditoriale

1. **Titres dans le corps Markdown :** ne jamais mettre de `# H1` dans le corps du fichier Markdown — `build.mjs` génère automatiquement le `<h1>` depuis le champ YAML `title`. Commencer le corps par des sections `##` (et sous-sections `###`), qui alimentent automatiquement le sommaire latéral (`toc`).
2. **Longueur & parité FR/EN :**
   - Chaque document doit contenir un corps substantiel (> 80 caractères ; les fiches complètes visent typiquement 800 à 2 500 mots).
   - Le ratio d'octets `EN / FR` d'un même fichier relatif doit rester compris entre **`0.45` et `1.80`** (contrôlé automatiquement par `scripts/check.mjs`).
3. **Architecture attendue des fiches (`fiches/<slug>.md`) :**
   1. En bref & niveau de preuve Cognidamesh-NFM
   2. Origines et promesses thérapeutiques
   3. Plausibilité biologique et cadre réglementaire
   4. État des preuves cliniques
   5. Risques documentés, pertes de chance et vigilance
   6. Sources et lectures complémentaires *(EN : `Sources and further reading`)*, obligatoirement structurée en deux sous-sections H3 dans cet ordre :
      - **Palier 1 (toujours en premier — seules sources probantes) :** `### Évaluations, études et textes officiels` *(EN : `### Evidence reviews, studies and official documents`)* — autorités sanitaires officielles (HAS, Inserm, ANSM, ANSES, OMS, NICE, FDA, NHMRC, EASAC, Académies nationales, MIVILUDES), cadre réglementaire/ordinal et littérature primaire à comité de lecture (PubMed/MEDLINE, revues indépendantes de synthèse clinique telles *Prescrire*, et revues systématiques évaluées par les pairs de la *Cochrane Database of Systematic Reviews* — CDSR — issues de groupes cliniques indépendants et vérifiées contre les conflits d'intérêts et biais géographiques ; à l'exclusion des *Fields* thématiques, *blogshots*, *Evidence Maps* et notices brutes CENTRAL).
      - **Palier 2.** Utiliser `### Lectures complémentaires et vulgarisation scientifique` ou `### Further reading and science communication` puis la note de cadrage. Choisir les lectures article par article en intégrant de manière équilibrée des sources francophones et des sources anglophones vérifiées de vulgarisation scientifique (*Science-Based Medicine*, McGill Office for Science and Society, *Skeptical Inquirer*, *The Skeptic*, *Quackwatch*, *The Conversation*, *Cancer Research UK*, *Science Feedback*), et préciser la langue. Maintenir la **parité 1:1 d'ensemble** des URLs normalisées entre `/fr/` et `/en/` (vérifiée séparément pour le bloc principal Palier 2 et le bloc contexte, avec zéro doublon intra-page ni inter-paliers) et appliquer le **tri obligatoire langue en cours en premier** dans chaque liste à puces (liste principale et chaque sous-liste de `Contexte et témoignages` / `Background and personal accounts`) : `FR` puis `EN`/autres sur `/fr/` ; `EN` puis `FR`/autres sur `/en/`. Les archives, débats et témoignages figurent à la fin sous `#### Contexte et témoignages` ou `#### Background and personal accounts`. Ils se déplient sur le site. Les liens en attente restent dans `qa/editorial/lectures-a-verifier.csv`. Aucun de ces textes ne fonde le niveau de preuve.
      - **Contrôles communs aux fiches et dossiers.** Mettre les deux langues à jour ensemble et suivre le [registre éditorial](qa/editorial/README.md) pour les PMID, DOI, revues CDSR et résultats sensibles. Pour une recherche sans résultat, préciser la date, la base, les termes et les limites.
4. **Liens internes :**
   - Toujours utiliser des liens absolus avec barre oblique finale : `/fr/fiches/homeopathie/`, `/fr/methodologie/`, `/en/dossiers/perinatalite-petite-enfance/`.
   - Tous les liens internes dans `dist/` sont vérifiés par `scripts/check.mjs` (0 lien cassé toléré).
5. **Hygiène, gouvernance de contribution, double licence & interdictions strictes :**
   - **Règle de double licence (dual-licensing) :** le code source du site (`build.mjs`, `src/`, `scripts/`, `qa/`, `evals/`, `.github/workflows/`, `Makefile`, `package.json`) est régi par la licence **Apache 2.0** (`Apache-2.0`, fichier `LICENSE`, publié en `/LICENSE.txt`) ; tous les contenus Markdown (`content/{fr,en}/**/*.md`, `README.md`, `AGENTS.md`, `CONTENT-SCHEMA.md`, `evals/README.md`, `qa/README.md`) et les Agent Skills (`skills/*/SKILL.md`) sont publiés sous **CC BY-SA 4.0** (`CC-BY-SA-4.0`, fichier `LICENSE-CONTENT`, publié en `/LICENSE-CONTENT.txt`), comme précisé dans `NOTICE` (publié en `/NOTICE.txt`). Chaque fichier Markdown sous `content/{fr,en}/` doit déclarer `license: "CC-BY-SA-4.0"` dans son frontmatter YAML.
   - **Contacts officiels :** pour le contact général et les signalements hors GitHub, `contact@cognidamesh.org` ; pour les notifications juridiques, demandes RGPD et droit de réponse, `legal@cognidamesh.org` (sans donnée personnelle de santé).
   - **Politique de contribution (agents IA uniquement) :** pour préserver le schéma et la traçabilité des références, seules les contributions produites et vérifiées par des agents IA dans ce pipeline automatisé sont acceptées.
   - **Statut en cours de construction & clause de non-responsabilité :** le site et l'ensemble de ses sorties (pages, endpoints, catalogue et skills) sont en cours de construction et fournis « en l'état », avec déclin complet de toute responsabilité quant à leur usage.
   - **Liens externes indépendants vers le Collectif NoFakeMed (Palier 2 uniquement) :** lorsqu'une page vérifiée existe sur `nofakemed.fr`, la fiche pratique déclare `nofakemedUrl` dans son frontmatter (obligatoire sur les 26 fiches historiques et identique en FR et EN ; optionnel et omis pour les pratiques sans fiche dédiée sur `nofakemed.fr`) et peut renvoyer en Palier 2 vers les URLs canoniques vérifiées (`https://nofakemed.fr/<slug>/`) strictement listées dans la liste blanche de `scripts/check.mjs`. Toute URL hors liste blanche (boutique, adhésion, contact, pages administratives/CMS, assets WordPress) est rejetée par `scripts/check.mjs`, et toute reprise textuelle des fiches externes est proscrite.
   - **Contrôle qualité des revues CDSR :** toute citation d'une revue CDSR doit comporter son identifiant exact (`CD...`), son PMID/DOI, et avoir passé la grille de vigilance (groupe éditorial indépendant, absence de financement ou de pilotage par des structures de promotion TCIM, contrôle des biais géographiques/de publication, fidélité au score GRADE, statut éditorial actif non retiré).
   - **Aucun changelog ni journal des corrections sur les pages du site :** ne jamais ajouter de section changelog, journal des corrections ou historique des changements sur les pages du site Web (`content/fr/` et `content/en/`). L'historique des commits GitHub suffit largement à suivre les révisions ; seule la date `updated` du frontmatter est tenue à jour.
   - Aucune mention de boutiques externes héritées ; zéro référence interne de suivi de tickets ou d'ingestion.
   - Aucun shortcode CMS, balise de traceur, cookie ou hotlink d'image externe non maîtrisé.
   - Inclure un rappel clair du caractère purement informatif et non diagnostique sur les fiches et dossiers.

---

## 6. Commande de validation locale

Une fois les fichiers rédigés dans `content/{fr,en}/`, exécuter depuis la racine du dépôt :

```bash
npm run build && npm run check
```

Le script `npm run check` valide la syntaxe JS, la parité 1:1 FR/EN, tous les champs frontmatter (dont `license: "CC-BY-SA-4.0"` sur les 262 pages, `nofakemedUrl` requis sur les 26 fiches historiques et optionnel sur les autres fiches sans page `nofakemed.fr` vérifiée), les en-têtes `SPDX-License-Identifier: Apache-2.0` sur le code source et l'intégrité des fichiers `LICENSE`, `LICENSE-CONTENT` et `NOTICE` (et leur parité byte-for-byte avec `dist/LICENSE.txt`, `dist/LICENSE-CONTENT.txt` et `dist/NOTICE.txt`), la liste blanche stricte des URLs `https://nofakemed.fr/<slug>/`, la présence du bandeau `wip-banner` (avec mention AI Act art. 50 / `(UE) 2024/1689`), du lien footer vers `/{lang}/mentions-legales/`, du déclin de responsabilité et de la politique de contribution réservée aux agents IA, la structure canonique à deux paliers des sections de références (Palier 1 probant avant Palier 2 vulgarisation avec phrase de cadrage) et l'absence d'anciens libellés ambigus, l'absence de motifs interdits sur l'ensemble du dépôt et de `dist/`, la validité JSON de `/api/catalog.json` et `/skills/index.json`, l'existence des endpoints `<route>index.md`, la syntaxe des liens `mailto:`, et l'intégrité de 100 % des liens internes.
