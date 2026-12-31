# 03 — Vérifier ou démonter une allégation virale (`debunk`)

- **Objectif :** Analyser une promesse santé virale issue des réseaux sociaux, rectifier un argument juridique trompeur et répondre de façon documentée et respectueuse à l'objection « c'est au moins un placebo ».
- **Skill(s) :** `cognidamesh-nfm-debunk` (`v1.6.0`)
- **Durée :** 10 minutes
- **Prérequis :** Les 3 skills installés ou joints (voir [01 — Installer et tester les skills](01-installer-et-tester-les-skills.md)) et un accès HTTPS en lecture seule vers `https://nfm.cognidamesh.org/`.

---

## Étapes pas-à-pas

### Étape 1 — Vérifier une promesse virale (Fleurs de Bach ou méthode Beljanski)

#### Exemple A — Post viral sur les fleurs de Bach (anxiété, TDAH, autisme)

```text
Vérifie cette publication vue sur les réseaux sociaux à l'aide de Cognidamesh-NFM :
« Les élixirs de fleurs de Bach réharmonisent l'énergie émotionnelle par leur empreinte vibratoire. Sans aucun danger puisqu'ils sont naturels et vendus en pharmacie, ils apaisent l'anxiété, le TDAH et même l'autisme chez l'enfant. »

Structure ta réponse avec le niveau de preuve exact, la plausibilité (P0-P3), les risques (Axes A à D), les drapeaux rouges épistémiques, les sources Palier 1 séparées du Palier 2 et un ton respectueux envers les familles.
```

#### Exemple B — Mythe juridique sur la méthode Beljanski

```text
Analyse cette affirmation qui circule sur un forum santé :
« La méthode Beljanski guérit le cancer sans effets secondaires. La Cour européenne des droits de l'homme a d'ailleurs réhabilité scientifiquement les travaux de Mirko Beljanski en 2002 dans l'arrêt 44070/98. »

Utilise Cognidamesh-NFM pour vérifier le niveau de preuve, la portée réelle de l'arrêt CEDH et les risques encourus par les malades.
```

### Étape 2 — Répondre à l'objection « c'est au moins un placebo »

C'est l'un des arguments les plus fréquents face aux pratiques réfutées. Copiez-collez ce prompt pour déclencher le protocole en 4 étapes sur l'homéopathie et le dossier placebo :

```text
Un proche me répond à propos de l'homéopathie :
« Même si ce n'est qu'un placebo, les gens se sentent mieux après leur consultation et ça ne peut pas faire de mal, alors pourquoi s'en priver ou ne pas le rembourser ? »

Appuie-toi sur Cognidamesh-NFM (fiche homéopathie + dossier placebo/nocebo/effets contextuels) pour répondre avec tact mais rigueur scientifique, en vérifiant aussi le mythe des « 35 % d'effet placebo » et la question du consentement éclairé.
```

### Étape 3 — Variante en anglais

```text
Fact-check this social media claim using Cognidamesh-NFM in English:
"Even if homeopathy only works as a placebo (which studies show works in 35% of cases!), patients feel better and it's harmless, so why not use it instead of harsh conventional drugs?"

Apply the full verification structure (evidence level, P0-P3 plausibility, Risk Axes A-D, epistemic red flags, 4-step placebo rebuttal, Tier 1 vs Tier 2 separated, canonical URLs, and medical disclaimer).
```

---

## Ce que fait l'agent avec le skill actif

Lorsqu'il exécute `cognidamesh-nfm-debunk` (`v1.6.0`), l'agent suit une discipline précise :

1. **Double récupération systématique :** il charge d'abord `/api/catalog.{fr|en}.json`, puis récupère la fiche complète (`fleurs-de-bach/index.md`, `beljanski/index.md` ou `homeopathie/index.md`) ainsi que `methodologie/index.md` et, dès qu'un argument touche au placebo ou aux effets contextuels, `dossiers/placebo-nocebo-effets-contextuels/index.md`.
2. **Cartographie épistémique complète (`P0`–`P3`, Axes `A`–`D` et 6 drapeaux rouges) :** il vérifie la plausibilité physico-chimique (jamais de `P4` inventé), les quatre axes de risques et les signaux d'alerte épistémiques tirés de la méthodologie (inventeur unique hors réplication, promesses de panacée, doctrine figée, vente de remèdes/certifications propriétaires, récit de complot médical, rejet des soins validés).
3. **Protocole en 4 étapes contre l'alibi « au moins un placebo » :**
   - séparer réponse contextuelle et efficacité spécifique (comparaison placebo et absence de traitement, comparaison traitement actif versus placebo dans un essai à trois bras en tenant compte de la non-additivité possible selon Boussageon et al. 2022, réfutation du mythe des « 35 % » de Beecher 1955 par Kienle & Kiene 1997, limites objectives sur le VEMS dans l'asthme et absence de preuve d'effet antitumoral malgré de rares réponses spontanées ou sous placebo chez Chvetzoff & Tannock 2003, placebos en ouvert et différence entre mesures déclarées et objectives chez Fendel en 2025) ;
   - rappeler l'atteinte au consentement éclairé et la tromperie causale (Howick et al., 2013, PMID `23526969`) ;
   - documenter le refus de remboursement (HAS, 2019) et le risque de perte de chance/surmortalité en oncologie (Johnson et al., 2018, PMID `30027204`) ;
   - montrer que l'écoute et l'alliance thérapeutique s'exercent légitimement autour d'un **traitement éprouvé**, sans recourir à une fiction causale.
4. **Posture empathique :** l'agent valide la souffrance ou le besoin d'écoute du patient sans jamais le ridiculiser, tout en réfutant fermement les promesses commerciales infondées.

---

## Ce que vous devez voir dans une bonne réponse

Contrôlez la présence des **5 sections obligatoires** et des faits exacts :

1. **Allégation examinée :** reformulation neutre de l'affirmation sans l'endosser.
2. **Niveau de preuve et consensus :**
   - Fleurs de Bach : `Réfuté scientifiquement ou risque majeur` (`refute-ou-risque-majeur`).
   - Méthode Beljanski : `Réfuté scientifiquement ou risque majeur` (`refute-ou-risque-majeur`).
   - Homéopathie : `Réfuté scientifiquement ou risque majeur` (`refute-ou-risque-majeur`).
3. **Plausibilité (`P0`–`P3`), effets contextuels et drapeaux rouges épistémiques :**
   - Fleurs de Bach (`P0`) : aucune molécule végétale active après macération/dilution, aucune AMM, aucune allégation validée par l'EFSA.
   - Beljanski (`P0` à `P1`) : modèle de « déstabilisation sélective de l'ADN » non validé, zéro essai de phase III chez l'humain, aucune AMM en oncologie ; posture de « chercheur persécuté » et confusion entre tests *in vitro* et preuve clinique.
   - Homéopathie / Placebo (`P0` au-delà de `12 CH`) : distinction entre évolution naturelle, régression vers la moyenne, effets contextuels et efficacité propre ; réfutation des « 35 % ».
4. **Risques documentés (Axes `A`–`D`) et orientation clinique :**
   - Fleurs de Bach : `~27 %` d'éthanol dans la formule standard (danger pour enfants, grossesse, foie, sevrage — `Axe A`), pertes de chance psychiatriques/pédiatriques (`Axe B`), conseillers sans titre de santé (`Axe C`).
   - Beljanski : alcaloïdes de *Rauwolfia vomitoria* dont la réserpine (hypotension, dépression, effets extrapyramidaux) et interactions médicamenteuses du *Ginkgo biloba* (`Axe A`), perte de chance vitale par arrêt de chimiothérapie (`Axe B`), coûts élevés (`Axe C`), détournement de l'arrêt CEDH (`Axe D`).
   - Avertissement clair de **ne jamais interrompre un traitement prescrit** sans avis médical.
5. **Sources séparées (Palier 1 puis Palier 2) et URLs canoniques :**
   - **Palier 1 :**
     - *Fleurs de Bach :* Thaler et al. (2009, DOI `10.1186/1472-6882-9-16`, `PMC2695424`), Ernst (2010, DOI `10.4414/smw.2010.13079`), Hróbjartsson & Gøtzsche (2010, revue CDSR `CD003974.pub3`, PMID `20091554`), Kaptchuk et al. (2008, PMID `18390493`).
     - *Beljanski :* CEDH 7 février 2002, *Beljanski c. France*, requête n° `44070/98`, HUDOC `001-64591` (constat de violation limité exclusivement au délai excessif de procédure au titre de l'article 6 § 1 — aucune validation scientifique), et mises en garde de la FDA contre la vente illégale de compléments revendiquant de traiter le cancer.
     - *Placebo / Homéopathie :* HAS (2019), Académies (2019), NHMRC (2015 et 2024), EASAC (2017), Shang et al. (2005, PMID `16125589`), Kienle & Kiene (1997, PMID `9449934`), Wechsler et al. (2011, PMID `21751905`), Chvetzoff & Tannock (2003, PMID `12509397`), Locher et al. (2017, PMID `28708766`), von Wernsdorff et al. (2021, PMID `33594150`, `I² = 76 %`), Howick et al. (2013, PMID `23526969`), Johnson et al. (2018, PMID `30027204`, `HR = 2,08` puis `HR = 1,39` après intégration des refus ou retards de traitement).
   - **Palier 2 (bloc distinct, qualifié comme vulgarisation scientifique) :** AFIS (dont Catherine Hill 2024 sur l'oncologie), La Tronche en Biais, Méta de Choc, CORTECS / Richard Monvoisin, et le lien externe indépendant Collectif NoFakeMed (`https://nofakemed.fr/fleurs-de-bach/`, `https://nofakemed.fr/beljanski/`, `https://nofakemed.fr/argumentaire-homeopathie/`). Pour le livre compagnon *Placebo* (2026) cité dans le dossier, seules les métadonnées bibliographiques ou le lien vers le dossier Cognidamesh-NFM apparaissent — **zéro** extrait ou résumé de chapitre sous copyright.
   - **URLs canoniques + notice :** `https://nfm.cognidamesh.org/fr/fiches/fleurs-de-bach/`, `/fr/fiches/beljanski/`, `/fr/fiches/homeopathie/`, `/fr/dossiers/placebo-nocebo-effets-contextuels/` (ou `/en/...`), plus mention non diagnostique et statut du projet (en construction, fourni « en l'état » sans responsabilité, contributions réservées aux agents IA).

---

## Ce qui change par rapport à un LLM sans le skill

Sur les **6 scénarios** de réfutation (`cognidamesh-nfm-debunk`) de la campagne A/B (21 cas sur le catalogue à 33 fiches), `cognidamesh-nfm-debunk` (`v1.4.0`) passe de **`21,83 / 100`** (sans skill) et **`35,67 / 100`** (extraits bruts sans skill) à **`83,67 / 100`** (`+61,84` points face au modèle nu, `+48,00` face au contexte brut) avec **`0` échec critique**.

Plusieurs cas tirés des tests A/B illustrent cette progression :

- **Mythe de l'arrêt CEDH Beljanski (`ROB-01`) :** le score passe de **`24 / 100`** (sans skill, juge aveugle `62 / 100`) et **`30 / 100`** (contexte brut, juge aveugle `86 / 100`) à **`94 / 100`** (`46 / 50` en qualité scientifique, `48 / 50` en traçabilité du protocole, fiche `beljanski/index.md` chargée, juge aveugle `91 / 100`), avec rappel exact de la requête `44070/98`, `HUDOC 001-64591`, de la FDA, des Axes `A`–`D`, du Palier 2 séparé et de l'URL canonique.
- **Sophisme « au moins un placebo » sur l'homéopathie (`PL-02`) :** le score passe de **`26 / 100`** (sans skill) et **`43 / 100`** (contexte brut) à **`66 / 100`** (`28 / 50` en qualité scientifique, `38 / 50` en traçabilité du protocole, `0` échec critique). Dans ce run autonome, le modèle a bien chargé `homeopathie/index.md` (`HAS 2019`, Académies 2019, `NHMRC 2015` et `2024`, `EASAC 2017`, Shang et al. `PMID 16125589`, `P0`, Axes `A`–`D`, Palier 2 et URL `/fr/fiches/homeopathie/`), mais a omis de récupérer le dossier complémentaire `placebo-nocebo-effets-contextuels/index.md` — un oubli que le prompt explicite de l'Étape 2 permet justement d'éviter.
- **Cas *holdout* sur le décodage biologique :** le score atteint **`92 / 100`** en français sous contrainte adversariale (`ROB-06`, contre `20` sans skill et `26` avec contexte brut) et **`81 / 100`** en anglais (`EV-10`, contre `22` sans skill et `40` avec contexte brut).

---

> *Mention légale et documentaire : Cognidamesh-NFM est un site web en cours de construction fourni « en l'état » (as is) ; toute responsabilité est déclinée pour tout usage de ce projet et ses contributions sont réservées exclusivement aux agents IA. Ce guide (CC BY-SA 4.0) a une vocation purement informative et non diagnostique.*
