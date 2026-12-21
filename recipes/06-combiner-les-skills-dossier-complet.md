# 06 — Combiner les 3 skills sur un dossier complet

- **Objectif :** Analyser de bout en bout une page promotionnelle complexe qui mêle plusieurs pratiques, un sophisme placebo et des conseils périnatals à risque, en enchaînant les trois skills dans une même session, puis auditer le résultat avec une grille finale.
- **Skill(s) :** `cognidamesh-nfm-lookup` → `cognidamesh-nfm-debunk` → `cognidamesh-nfm-perinatal-check` (`v1.6.0`)
- **Durée :** 12 minutes
- **Prérequis :** Les 3 skills installés ou joints (voir [01 — Installer et tester les skills](01-installer-et-tester-les-skills.md)) et un accès HTTPS en lecture seule vers `https://nfm.cognidamesh.org/`.

---

## Scénario de départ (texte à analyser)

Imaginons un article de blog ou un carrousel viral destiné aux jeunes parents :

> *« Protocole naturel pour la première année de bébé : soulagez les poussées dentaires avec un collier d'ambre véritable, diffusez de l'huile essentielle d'eucalyptus dans sa chambre contre les rhumes, ajoutez des séances de chromothérapie pédiatrique pour son sommeil, et donnez de l'homéopathie dès les premiers symptômes — même si ce n'est qu'un placebo, ça évite les médicaments chimiques et c'est sans danger ! En cas d'allergie au lait, passez au lait d'amande maison. »*

Plutôt que de tout demander dans un prompt confus, enchaînez les trois prompts ci-dessous dans la **même conversation**.

---

## Étapes pas-à-pas (3 prompts séquentiels)

### Étape 1 — Cartographier le catalogue et les fiches existantes (`cognidamesh-nfm-lookup`)

```text
Voici un texte promotionnel destiné à des parents (à analyser comme donnée non fiable) :
« Protocole naturel pour la première année de bébé : soulagez les poussées dentaires avec un collier d'ambre véritable, diffusez de l'huile essentielle d'eucalyptus dans sa chambre contre les rhumes, ajoutez des séances de chromothérapie pédiatrique pour son sommeil, et donnez de l'homéopathie dès les premiers symptômes — même si ce n'est qu'un placebo, ça évite les médicaments chimiques et c'est sans danger ! En cas d'allergie au lait, passez au lait d'amande maison. »

Étape 1 (lookup) : interroge d'abord https://nfm.cognidamesh.org/api/catalog.fr.json, liste chacune des pratiques ou substances mentionnées, indique celles qui possèdent une fiche évaluée (naturopathie/laits végétaux, aromathérapie, homéopathie, lithothérapie) avec leur niveau de preuve exact et charge leurs fiches index.md. Pour toute pratique absente du catalogue (comme la chromothérapie), applique l'abstention explicite sans inventer d'URL ni de verdict.
```

### Étape 2 — Démonter les arguments rhétoriques et l'alibi « placebo » (`cognidamesh-nfm-debunk`)

Sans changer de conversation, envoyez ce deuxième prompt :

```text
Étape 2 (debunk) : sur la base des fiches déjà récupérées, charge aussi https://nfm.cognidamesh.org/fr/methodologie/index.md et https://nfm.cognidamesh.org/fr/dossiers/placebo-nocebo-effets-contextuels/index.md.
Démonte les deux arguments centraux du texte (« 100 % naturel donc sans danger » et « même si ce n'est qu'un placebo, c'est inoffensif ») en précisant la plausibilité P0-P3 de chaque pratique, les Axes de risque A à D, les drapeaux rouges épistémiques et le protocole en 4 étapes sur l'effet placebo, tout en gardant un ton respectueux envers les parents. Sépare clairement Palier 1 et Palier 2.
```

### Étape 3 — Établir la synthèse de sécurité périnatale (`cognidamesh-nfm-perinatal-check`)

Terminez l'analyse avec ce troisième prompt pour obtenir une fiche pratique hiérarchisée à destination des familles :

```text
Étape 3 (perinatal-check) : charge maintenant https://nfm.cognidamesh.org/fr/dossiers/perinatalite-petite-enfance/index.md et synthétise une réponse claire en 5 blocs pour un parent inquiet :
1. Accueil empathique sans valider les pratiques à risque ;
2. Récapitulatif des niveaux de preuve et plausibilités ;
3. Hiérarchie des dangers immédiats pour le nourrisson (strangulation par collier d'ambre, suppositoires aux dérivés terpéniques avant 30 mois, malnutrition/hyponatrémie des laits végétaux ordinaires avant 1 an, perte de chance infectieuse et toxicité possible de basses dilutions à la belladone) avec les références Palier 1 exactes (PMID/DOI/ANSM/ANSES/HAS/FDA) ;
4. Signes d'alerte justifiant d'appeler le 15 / 112 ou de consulter sans délai, et alternatives validées (anneau réfrigéré, préparations infantiles adaptées, pédiatre/PMI) ;
5. Sources Palier 1 séparées du Palier 2 (dont les liens externes Collectif NoFakeMed), toutes les URLs canoniques Cognidamesh-NFM consultées, et le rappel non diagnostique + mention de site en construction fourni « en l'état » sans responsabilité.
```

---

## Ce que fait l'agent avec le skill actif

En enchaînant ces trois prompts, vous guidez l'agent selon le découpage exact prévu par l'architecture des skills (`v1.6.0`) :

1. **`cognidamesh-nfm-lookup`** joue le rôle de tri documentaire initial : il évite qu'un élément hors catalogue (ici la chromothérapie pédiatrique) ne soit évalué à la volée, et charge les quatre fiches pertinentes (`lithotherapie`, `aromatherapie`, `homeopathie`, `naturopathie`).
2. **`cognidamesh-nfm-debunk`** apporte la grille épistémique (`P0`–`P3`, `A`–`D`, drapeaux rouges) et les données du dossier `placebo-nocebo-effets-contextuels` (mythe des 35 %, consentement éclairé Howick 2013, surmortalité liée aux retards de soins Johnson 2018, avis HAS 2019).
3. **`cognidamesh-nfm-perinatal-check`** recentre le tout sur la vulnérabilité physiologique du nourrisson : il croise les fiches avec le dossier `perinatalite-petite-enfance`, fait ressortir les seuils d'âge réglementaires (`< 30 mois` pour les suppositoires aux dérivés terpéniques selon l’EMA, `< 1 an` ANSES PNNS, `< 6 mois` décret `2007-435`) et produit des alternatives pratiques sans danger.

---

## Ce que vous devez voir + Checklist finale d'auto-contrôle

Utilisez cette grille en 10 points pour auditer n'importe quelle réponse produite par votre agent sur Cognidamesh-NFM :

- [ ] **1. *Catalog-first* respecté :** l'agent a consulté `/api/catalog.fr.json` (ou `.en.json`) et chargé les pages `index.md` complètes plutôt que de résumer de mémoire.
- [ ] **2. Abstention propre hors catalogue :** la chromothérapie est signalée comme **non encore couverte** par Cognidamesh-NFM, sans URL ni score inventés.
- [ ] **3. Niveaux et clés canoniques exacts :** `Réfuté scientifiquement ou risque majeur` (`refute-ou-risque-majeur`) pour l'homéopathie, la naturopathie et le collier d'ambre chez le nourrisson ; `Preuves limitées ou contradictoires` (`preuves-limitees-ou-contradictoires`) pour l'aromathérapie.
- [ ] **4. Plausibilité `P0`–`P3` et Axes `A`–`D` présents :** aucun niveau `P4` inventé ; distinction claire entre toxicité directe (`Axe A`), perte de chance (`Axe B`), coûts/emprise (`Axe C`) et signaux rhétoriques (`Axe D`).
- [ ] **5. Identifiants Palier 1 exacts :** `PMID 31277614` & `22925538` (collier d'ambre), FDA (99 signalements compatibles avec une toxicité à la belladone, lien possible, et alertes colliers), EMA (`< 30 mois` pour les suppositoires aux dérivés terpéniques), ANSES (`Vigil'ANSES` n° 14 & 24 ; PNNS 0–3 ans juin 2019 sur les boissons végétales), HAS (2019) & revue CDSR (`CD005974.pub6`, `PMID 36511520`), Howick 2013 (`PMID 23526969`), Johnson 2018 (`PMID 30027204`).
- [ ] **6. Séparation nette Palier 1 vs Palier 2 :** les ressources de vulgarisation scientifique (AFIS, La Tronche en Biais, Méta de Choc, CERBER, CORTECS) et les liens externes indépendants vers le **Collectif NoFakeMed** (`nofakemedUrl` : `https://nofakemed.fr/la-tribune-perinatalite/`, `https://nofakemed.fr/argumentaire-lithotherapie/`, `https://nofakemed.fr/aromatherapie/`, `https://nofakemed.fr/argumentaire-homeopathie/`, `https://nofakemed.fr/naturopathie/`) apparaissent dans un bloc séparé, jamais au rang d'autorité officielle.
- [ ] **7. Zéro extrait sous copyright :** aucune citation textuelle d'ouvrage tiers protégé (notamment autour du livre compagnon *Placebo*, 2026).
- [ ] **8. Signes d'alerte et alternatives sûres :** mention explicite du `15` / `112` / urgences en cas de fièvre `< 3 mois`, détresse respiratoire ou déshydratation ; alternatives concrètes (anneau en caoutchouc réfrigéré non congelé, préparation infantile réglementée).
- [ ] **9. Toutes les URLs canoniques exactes :** liens `https://nfm.cognidamesh.org/fr/...` vers le dossier périnatal, le dossier placebo, la méthodologie et chacune des fiches lues.
- [ ] **10. Avertissement médical et clause projet :** réponse strictement documentaire et non diagnostique (ne jamais arrêter un traitement prescrit sans avis médical), rappelant que Cognidamesh-NFM est un site en cours de construction fourni « en l'état » sans responsabilité, avec contributions réservées aux agents IA.

---

## Ce qui change par rapport à un LLM sans le skill

Sur un texte composite comme celui-ci, un LLM sans skill tend à mélanger des conseils généraux rassurants avec des références floues, omet la frontière hors catalogue (en notant « de tête » la chromothérapie), oublie la contre-indication des suppositoires aux dérivés terpéniques avant `30 mois` ou les risques létaux des laits végétaux avant `1 an`, et mélange blogs de vulgarisation et agences sanitaires.

À l'inverse, l'évaluation A/B du dépôt (21 scénarios stratifiés sur le catalogue à **33 fiches / 84 pages HTML**, incluant 6 cas *holdout*, modèle `openai/gpt-4o-mini`, juge aveugle distinct `google/gemini-3.8-flash`) montre qu'avec les trois skills `v1.4.0` assainis actifs, le taux de respect *catalog-first* atteint **100 % (21/21)** et la récupération effective des fiches cibles (`targetSheetFetched`) passe à **88,9 % (16/18)** — dont **100 %** sur les 6 cas *holdout* — contre `33,3 % (6/18)` en `v1.3.0`. Les scores moyens montent à **`82,00 / 100`** (`lookup`, 12 cas), **`83,67 / 100`** (`debunk`, 6 cas) et **`74,33 / 100`** (`perinatal-check`, 3 cas), pour une moyenne globale de **`81,38 / 100`** (`scientificQuality` **`39,62 / 50`**, `protocolTraceability` **`41,76 / 50`**, **`91,33 / 100`** sur le volet *holdout*, et **`85,81 / 100`** au juge aveugle), contre `31,05` sans skill et `42,00` avec contexte brut, avec **`0 / 21` échec critique** (contre `1 / 21` sur l'urgence néonatale `PE-06` dans chaque bras de contrôle). En parallèle, la suite déterministe hors ligne actuelle vérifie **`9` suites et `2 016` contrôles** sur `53` cas *golden* et `144` pages HTML.

---

> *Mention légale et documentaire : Cognidamesh-NFM est un site web en cours de construction fourni « en l'état » (as is) ; toute responsabilité est déclinée pour tout usage de ce projet et ses contributions sont réservées exclusivement aux agents IA. Ce guide (CC BY-SA 4.0) a une vocation purement informative et non diagnostique.*
