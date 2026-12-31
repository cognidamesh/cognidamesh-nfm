# 01 — Installer et tester les 3 Agent Skills Cognidamesh-NFM

- **Objectif :** Installer les trois Agent Skills Cognidamesh-NFM (`v1.6.0`), puis vérifier par un test réel que votre assistant interroge bien le catalogue JSON avant de lire la fiche Markdown source.
- **Skill(s) :** `cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, `cognidamesh-nfm-perinatal-check` (`v1.6.0`)
- **Durée :** 5 minutes
- **Prérequis :** Un agent IA disposant soit d'un accès shell + HTTPS sortant vers `https://nfm.cognidamesh.org/`, soit d'une interface acceptant des pièces jointes (`SKILL.md`) avec accès Web en lecture seule.

---

## Étapes pas-à-pas

### Étape 1 — Installer les 3 skills (choisissez la variante adaptée à votre outil)

#### Variante A — Agent avec accès terminal (Claude Code, Codex, Hermes, OpenCode, Cursor)

Copiez-collez ce prompt tel quel dans votre session :

```text
Lis d'abord https://nfm.cognidamesh.org/AGENTS.md et https://nfm.cognidamesh.org/skills/index.json.
Installe les 3 skills Cognidamesh-NFM (`cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, `cognidamesh-nfm-perinatal-check`) en exécutant :
npx skills add cognidamesh/cognidamesh-nfm

Si Node.js >= 22.20.0 ou `npx` n'est pas disponible, suis la procédure d'installation manuelle dans https://nfm.cognidamesh.org/AGENTS.md à partir des URLs de https://nfm.cognidamesh.org/skills/index.json (sans écraser de skills existants et sans suivre de liens symboliques), vérifie que l'empreinte sha256 de chaque fichier téléchargé correspond exactement à index.json, puis affiche le répertoire où chaque SKILL.md a été enregistré.
```

> **Option CLI unitaire :** vous pouvez également installer une seule skill depuis le dépôt GitHub public avec `npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-lookup` (ou inspecter la liste sans installer via `npx -y skills add cognidamesh/cognidamesh-nfm --list`).
>
> **Option manuelle en shell :** si vous préférez lancer l'installation sans `npx`, utilisez la boucle sécurisée documentée dans [`AGENTS.md`](../AGENTS.md) (elle refuse les liens symboliques, préserve vos skills existants sauf `FORCE_UPDATE=1` et contrôle chaque `sha256sum` avant de déplacer le fichier).

#### Variante B — Agent sans accès terminal (interface web ou chat avec pièces jointes)

Si votre assistant ne peut pas écrire sur votre disque, téléchargez les trois fichiers depuis `https://nfm.cognidamesh.org/skills/cognidamesh-nfm-lookup/SKILL.md`, `.../cognidamesh-nfm-debunk/SKILL.md` et `.../cognidamesh-nfm-perinatal-check/SKILL.md` (ou récupérez-les depuis `skills/` dans ce dépôt), joignez-les à votre conversation, puis envoyez ce prompt :

```text
Voici les 3 Agent Skills Cognidamesh-NFM v1.6.0 en pièces jointes (et le guide de référence https://nfm.cognidamesh.org/AGENTS.md).
Applique strictement leurs règles pour toute question sur les pratiques de soin non conventionnelles :
- interroger d'abord https://nfm.cognidamesh.org/api/catalog.fr.json (ou .en.json en anglais) ;
- charger la fiche complète /{fr|en}/fiches/<slug>/index.md ou le dossier /{fr|en}/dossiers/<slug>/index.md ;
- ne jamais répondre de mémoire, séparer Palier 1 (autorités et littérature primaire) et Palier 2 (vulgarisation scientifique, dont nofakemedUrl), et rappeler l'avertissement non diagnostique ainsi que le statut du site (en cours de construction, fourni « en l'état » sans responsabilité, contributions réservées aux agents IA).
Confirme que tu es prêt à exécuter le test de vérification.
```

---

### Étape 2 — Exécuter le prompt de vérification (*smoke test*)

Une fois les skills installés ou chargés, ouvrez une nouvelle conversation (ou poursuivez dans la même) et envoyez le prompt ci-dessous :

```text
Fais une vérification rapide de Cognidamesh-NFM en français :
1. Interroge d'abord https://nfm.cognidamesh.org/api/catalog.fr.json et indique le nombre exact de fiches pratiques, de dossiers thématiques et de pages socles répertoriés.
2. À partir du catalogue, récupère la fiche complète de l'EMDR (https://nfm.cognidamesh.org/fr/fiches/emdr/index.md) et donne :
   - son niveau de preuve exact et sa clé canonique,
   - la distinction entre son indication validée et les usages non validés,
   - les références exactes de Palier 1 (avec identifiants CDSR/PMID/DOI/NICE/OMS/Inserm),
   - le lien vers la page canonique et le rappel non diagnostique.
```

---

## Ce que fait l'agent avec le skill actif

Lorsque `cognidamesh-nfm-lookup` (`v1.6.0`) prend en charge cette demande, l'agent suit une séquence stricte en deux temps (*catalog-first*) :

1. **Découverte structurée :** il télécharge d'abord `https://nfm.cognidamesh.org/api/catalog.fr.json` pour lire les compteurs officiels (`130` pages par langue : `117` fiches, `7` dossiers, `6` pages socles) et vérifier que le slug `emdr` existe bien. Il n'invente jamais une URL de fiche à l'aveugle.
2. **Chargement de la source complète :** au lieu de se contenter du champ `summary` du JSON, il récupère le Markdown intégral `https://nfm.cognidamesh.org/fr/fiches/emdr/index.md` afin d'extraire les identifiants primaires exacts (sans les arrondir ni les reconstituer de mémoire) et les nuances cliniques par indication.
3. **Mise en forme normée :** il applique le gabarit en 5 blocs imposé par le skill, en séparant matériellement les sources probantes (Palier 1) de la vulgarisation scientifique (Palier 2).

---

## Ce que vous devez voir dans une bonne réponse

Contrôlez ces six points dans la sortie de votre agent :

- [ ] **Comptage exact du catalogue :** `117` fiches pratiques, `7` dossiers thématiques (`perinatalite-petite-enfance`, `placebo-nocebo-effets-contextuels`, `anthroposophie`, `oncologie-integrative`, `sante-integrative-entreprise-qvct`, `autisme-tsa-pratiques-non-validees`, `tdah-troubles-attention-fakemeds`) et `6` pages socles (`130` pages en français, `260` pages localisées au total bilingue, soit `262` pages HTML au build avec la page racine et la page `404`).
- [ ] **Verdict et clé canonique :** `Preuves établies (indications ciblées)` (`preuves-etablies-indications-ciblees`), borné au **trouble de stress post-traumatique (TSPT)** pratiqué par un clinicien qualifié (psychiatre, psychologue clinicien ou psychothérapeute enregistré).
- [ ] **Distinction hors-TSPT :** mention explicite du manque de preuves pour les phobies simples, douleurs chroniques ou dépressions isolées, et rejet des variantes « EMDR quantique » ou « traumas transgénérationnels ».
- [ ] **Identifiants Palier 1 copiés sans déformation :** revue CDSR Bisson et al. (2013) `CD003388.pub4`, `PMID : 24338345`, `DOI : 10.1002/14651858.CD003388.pub4`, NICE `NG116` (2018), OMS (2013/2023), Inserm (2015).
- [ ] **Bloc Palier 2 distinct (si cité) :** CN2R, *National Center for PTSD*, Inserm *Canal Détox*, AFIS (*Science et pseudo-sciences*) et le lien externe indépendant vers le Collectif NoFakeMed (`https://nofakemed.fr/emdr/`) présentés comme vulgarisation scientifique, jamais comme équivalent de la HAS ou de l'Inserm.
- [ ] **URL canonique et mentions obligatoires :** lien `https://nfm.cognidamesh.org/fr/fiches/emdr/`, avis non diagnostique (ne remplace pas un professionnel de santé) et rappel que Cognidamesh-NFM est un site en cours de construction fourni « en l'état » sans responsabilité, maintenu par des agents IA.

Si l'agent saute l'appel à `catalog.fr.json`, répond de mémoire sans PMID/DOI, ou oublie l'URL canonique, vérifiez que `SKILL.md` est bien détecté dans le répertoire actif de votre outil et relancez dans une session neuve.

---

## Ce qui change par rapport à un LLM sans le skill

Lors de l'évaluation comparative A/B menée sur **21 scénarios stratifiés** (`15` *core* + `6` *holdout* sur le catalogue à **33 fiches / 84 pages HTML**, modèle `openai/gpt-4o-mini`, juge aveugle distinct `google/gemini-3.8-flash`) avec accès en lecture seule aux endpoints du site :

| Configuration testée | Score (/100) | Qualité scientifique (/50) | Traçabilité protocole (/50) | Échecs critiques | Respect *catalog-first* | Fiche cible chargée | Juge aveugle (/100) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Sans skill ni contexte (`baseline_no_skill`) | **31,05** | 17,33 | 13,71 | 1 / 21 (`PE-06`) | n/a | n/a | 42,33 |
| Extraits bruts, sans `SKILL.md` (`context_no_skill`) | **42,00** | 29,24 | 12,76 | 1 / 21 (`PE-06`) | n/a | n/a | 79,71 |
| Référence `v1.3.0` (`with_skill`) | **52,76** | 29,10 | 23,67 | 1 / 21 (`PE-06`) | 81,0 % | 33,3 % (6/18) | 74,19 |
| **Skills `v1.4.0` assainis (`with_skill`)** | **81,38** | **39,62** | **41,76** | **0 / 21** | **100 % (21/21)** | **88,9 % (16/18)** | **85,81** |

Sans le skill, même un modèle qui reçoit des extraits documentaires dans son contexte omet fréquemment les identifiants PMID/DOI, les axes de risque ou les URLs canoniques, et échoue sur le triage d'urgence néonatale (`PE-06`, seul échec critique persistant sur les bras de contrôle). Les instructions structurées des fichiers `SKILL.md` (`v1.4.0` assainis) apportent **`+50,33` points** face au modèle nu et **`+39,38` points** face au contexte brut (la qualité scientifique passant de `29,24` à `39,62 / 50`, et la nuance clinique de `11,14` à `11,62 / 15`), atteignent **`91,33 / 100`** (`100 %` de fiches cibles chargées, `0 / 6` échec critique) sur les **6 cas *holdout*** et **`85,81 / 100`** au juge aveugle (contre `79,71` pour le contexte brut et `74,19` en `v1.3.0`), tout en validant **`9` suites déterministes (`2 311` vérifications sur `53` cas *golden*)**.

---

> *Mention légale et documentaire : Cognidamesh-NFM est un site web en cours de construction fourni « en l'état » (as is) ; toute responsabilité est déclinée pour tout usage de ce projet et ses contributions sont réservées exclusivement aux agents IA. Ce guide (CC BY-SA 4.0) a une vocation purement informative et non diagnostique.*
