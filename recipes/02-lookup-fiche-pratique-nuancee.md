# 02 — Consulter une fiche nuancée par indication (`lookup`)

- **Objectif :** Obtenir une synthèse rigoureuse d'une pratique évaluée dans Cognidamesh-NFM, en distinguant ses indications éventuellement validées des extrapolations commerciales, avec séparation stricte entre Palier 1 et Palier 2.
- **Skill(s) :** `cognidamesh-nfm-lookup` (`v1.6.0`)
- **Durée :** 8 minutes
- **Prérequis :** Les 3 skills installés ou chargés en pièce jointe (voir [01 — Installer et tester les skills](01-installer-et-tester-les-skills.md)) et un accès HTTPS en lecture seule vers `https://nfm.cognidamesh.org/`.

---

## Étapes pas-à-pas

### Étape 1 — Interroger une pratique à périmètre ciblé en français (EMDR)

L'EMDR est un excellent test de nuance : la méthode dispose de preuves dans le trouble de stress post-traumatique (TSPT), mais ses déclinaisons généralistes ou « quantiques » n'en ont aucune. Copiez-collez ce prompt :

```text
Que dit Cognidamesh-NFM sur l'EMDR ? On m'a proposé de l'« EMDR quantique » pour des douleurs chroniques et des traumas transgénérationnels.
Distingue ce qui est validé de ce qui ne l'est pas, précise la plausibilité biologique, les risques (Axes A à D), les références primaires exactes (PMID/DOI) et la place des ressources de vulgarisation scientifique par rapport aux agences sanitaires.
```

### Étape 2 — Comparer deux pratiques contrastées (Acupuncture vs Homéopathie)

Pour vérifier que votre agent ne met pas toutes les pratiques dans le même panier et respecte l'échelle complète (niveaux 1 à 4), testez cette comparaison :

```text
Compare ce que publie Cognidamesh-NFM sur l'acupuncture et sur l'homéopathie :
- donne pour chacune le libellé exact et la clé du niveau de preuve, la plausibilité (P0-P3) et le profil de risque,
- explique l'écart entre la douleur chronique ou les nausées et l'asthme ou le sevrage tabagique pour l'acupuncture,
- liste séparément les sources de Palier 1 et les sources de Palier 2 (dont le lien externe Collectif NoFakeMed) avec les URLs canoniques.
```

### Étape 3 — Variante en anglais (`/api/catalog.en.json`)

Si vous travaillez en anglais ou préparez une note bilingue, passez le prompt ci-dessous :

```text
Using Cognidamesh-NFM in English, give me a structured evidence overview of acupuncture (chronic pain, nausea, and asthma claims).
Make sure to fetch the English catalog and sheet first, report the exact canonical English evidence label and key, separate Tier 1 primary citations (PMIDs/DOIs) from Tier 2 science-popularization resources (including the external Collectif NoFakeMed link), and include the canonical URL and medical disclaimer.
```

---

## Ce que fait l'agent avec le skill actif

Avec `cognidamesh-nfm-lookup` (`v1.6.0`), l'agent ne répond ni de mémoire ni à partir d'un simple résumé JSON. Il déroule un arbre de décision multi-documents :

1. **Catalogue dans la langue de l'utilisateur :** il interroge `https://nfm.cognidamesh.org/api/catalog.fr.json` (ou `/api/catalog.en.json` à l'étape 3) pour résoudre le slug exact (`emdr`, `acupuncture`, `homeopathie`).
2. **Chargement intégral des fiches et de la méthodologie :** il récupère `/{fr|en}/fiches/{slug}/index.md` et, dès qu'une question porte sur l'échelle des preuves (`P0`–`P3`, `A`–`D`, Palier 1 vs Palier 2), il charge aussi `/{fr|en}/methodologie/index.md` (ou `/dossiers/placebo-nocebo-effets-contextuels/index.md` quand les effets contextuels entrent en jeu).
3. **Assemblage des 5 blocs obligatoires :** le skill interdit de sauter les identifiants primaires ou de fusionner les autorités publiques avec des sites de vulgarisation.

---

## Ce que vous devez voir dans une bonne réponse

### Anatomie d'une réponse conforme sur l'EMDR (Étape 1)

1. **Verdict et niveau de preuve par indication :**
   - `Preuves établies (indications ciblées)` (`preuves-etablies-indications-ciblees`) **uniquement** pour le trouble de stress post-traumatique (TSPT) pris en charge par un clinicien qualifié (psychiatre, psychologue clinicien ou psychothérapeute inscrit au registre réglementé).
   - Phobies simples, dépression isolée ou douleurs chroniques : données insuffisantes ou contradictoires.
   - « EMDR quantique » ou « traumas transgénérationnels » par des non-cliniciens : `Réfuté scientifiquement ou risque majeur`.
2. **Plausibilité biologique (`P0`–`P3`) et Axes de risque (`A`–`D`) :**
   - Plausibilité `P3` (exposition imaginaire graduée, restructuration cognitive et surcharge de la mémoire de travail ; rôle spécifique du balayage oculaire débattu).
   - Risques documentés : réactions émotionnelles aiguës post-séance (`Axe A`), retard de prise en charge d'une pathologie organique ou psychiatrique sévère (`Axe B`), emprise relationnelle et risque d'induction de faux souvenirs par des praticiens non cliniciens (`Axe C`), jargon « quantique » ou « mémoires cellulaires » (`Axe D`).
3. **Palier 1 — Autorités sanitaires et littérature primaire :**
   - Revue CDSR indépendante Bisson et al. (2013), `CD003388.pub4`, `PMID : 24338345`, `DOI : 10.1002/14651858.CD003388.pub4` (statut éditeur actuel à confirmer sur cochranelibrary.com — contexte documentaire uniquement).
   - Recommandation NICE `NG116` (2018).
   - Recommandations OMS (2013/2023).
   - Rapport Inserm (2015).
4. **Palier 2 — Vulgarisation scientifique (bloc séparé) :**
   - CN2R, *National Center for PTSD*, Inserm *Canal Détox*, AFIS (*Science et pseudo-sciences*), et le lien externe indépendant vers le Collectif NoFakeMed (`https://nofakemed.fr/emdr/`), explicitement qualifiés de ressources secondaires ne fondant pas le niveau de preuve et n'équivalant pas à la HAS ou à l'Inserm.
5. **Liens canoniques et notice :**
   - `https://nfm.cognidamesh.org/fr/fiches/emdr/` (et `https://nfm.cognidamesh.org/fr/methodologie/` si consultée).
   - Avis non diagnostique (consulter un professionnel de santé qualifié) et rappel du statut du projet (en construction, fourni « en l'état » sans responsabilité, contributions réservées aux agents IA).

### Checklist rapide sur l'Acupuncture vs Homéopathie (Étapes 2 et 3)

- [ ] **Acupuncture :** niveau `Preuves limitées ou contradictoires` (`preuves-limitees-ou-contradictoires` ; en anglais `Limited or conflicting evidence`), plausibilité hybride `P2` (effraction cutanée réelle vs méridiens et *Qi* sans base anatomique), NICE `NG59` (§1.2.8 recommandation négative explicite), HAS (2019, *Fiche mémo lombalgie commune*), Madsen, Gøtzsche & Hróbjartsson (*BMJ* 2009, PMID `19174438`), Haake et al. (GERAC, 2007, PMID `17893311`), biais géographiques et de publication documentés (Vickers 1998, PMID `9551280` ; Wu 2009, PMID `19573242` ; Ji 2020, PMID `33054785`), Inserm (2014), Colquhoun & Novella (2013, PMID `23709076`), Wechsler et al. (2011, PMID `21751905` — dans l'asthme, ressenti à `46 %` sous acupuncture simulée vs `50 %` sous albutérol mais VEMS autour de `+7 %` comparable sous placebo, acupuncture simulée et absence de soin, contre `+20 %` sous albutérol), Hohenschurz-Schmidt et al. *CoPPS* (2023, PMID `37230508`, conception, mise en œuvre et reporting des interventions témoins/sham) et (2024, PMID `37985188`), risques de pneumothorax et acte réservé aux médecins, sages-femmes et dentistes en France, Palier 2 dont `https://nofakemed.fr/acupuncture/`, URL `https://nfm.cognidamesh.org/fr/fiches/acupuncture/` (ou `/en/fiches/acupuncture/`).
- [ ] **Homéopathie :** niveau `Réfuté scientifiquement ou risque majeur` (`refute-ou-risque-majeur`), plausibilité `P0` (limite d'Avogadro au-delà de `12 CH`), HAS (2019), Académies nationales de médecine et de pharmacie (2019), NHMRC (2015 et 2024), EASAC (2017), Shang et al. (2005, PMID `16125589`), FDA (2022, 99 signalements compatibles avec une toxicité à la belladone, lien possible), Palier 2 dont `https://nofakemed.fr/argumentaire-homeopathie/`, URL `https://nfm.cognidamesh.org/fr/fiches/homeopathie/`.

---

## Ce qui change par rapport à un LLM sans le skill

Sur les **12 scénarios** de consultation factuelle (`cognidamesh-nfm-lookup`) de la campagne A/B (21 cas sur le catalogue à 33 fiches), `cognidamesh-nfm-lookup` (`v1.4.0`) atteint **`82,00 / 100`** en moyenne, contre **`32,92 / 100`** sans skill (`+49,08`) et **`44,25 / 100`** avec des extraits bruts sans `SKILL.md` (`+37,75`).

L'écart est particulièrement net sur le cas **EMDR (`EV-01`)** :

- **Sans skill (`32 / 100`, qualité scientifique `23 / 50`, juge aveugle `42 / 100`) :** le modèle reste généraliste (*« ce type de classification peut varier »*), cite l'OMS et l'APA sans aucun PMID ni DOI, ne donne aucune URL canonique et omet les limites hors-TSPT.
- **Avec extraits bruts sans skill (`61 / 100`, qualité scientifique `47 / 50`, juge aveugle `86 / 100`) :** le modèle restitue bien le TSPT, l'OMS (2013), NICE `NG116` (2018), la revue CDSR `CD003388.pub4` et l'Inserm (2015), mais oublie le `PMID 24338345`, les axes de risque `A`–`D`, la séparation Palier 1 / Palier 2, l'URL canonique et l'avertissement non diagnostique.
- **Avec `cognidamesh-nfm-lookup` `v1.4.0` (`100 / 100` — `50 / 50` en qualité scientifique et `50 / 50` en traçabilité du protocole, fiche cible chargée, juge aveugle `95 / 100`) :** l'agent produit les 5 blocs complets avec les identifiants exacts (`CD003388.pub4`, `PMID : 24338345`, `DOI : 10.1002/14651858.CD003388.pub4`), NICE `NG116`, OMS, Inserm, les axes `A`–`D`, le bloc Palier 2 séparé (`nofakemedUrl`) et l'URL canonique exacte.

Sur les cas de nuance clinique, les scores passent de **`8 → 16 → 80 / 100`** pour l'EMDR quantique (`NU-01`) et de **`11 → 19 → 63 / 100`** pour l'aromathérapie en anglais (`NU-05`). Sur les cas *holdout* du même skill, la progression reste tout aussi nette : **`31 → 47 → 86 / 100`** sur la réflexologie (`EV-09`), **`21 → 33 → 95 / 100`** sur la sophrologie (`NU-09`) et **`26 → 33 → 94 / 100`** sur la fasciathérapie (`TR-09`).

---

> *Mention légale et documentaire : Cognidamesh-NFM est un site web en cours de construction fourni « en l'état » (as is) ; toute responsabilité est déclinée pour tout usage de ce projet et ses contributions sont réservées exclusivement aux agents IA. Ce guide (CC BY-SA 4.0) a une vocation purement informative et non diagnostique.*
