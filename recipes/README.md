# Guides pratiques Cognidamesh-NFM (`recipes/`)

Ce dossier rassemble des **guides Markdown pas-à-pas accompagnés de prompts prêts à copier-coller** pour installer et utiliser les trois Agent Skills **Cognidamesh-NFM** (`v1.4.0`).

> **Statut du projet, clause de non-responsabilité et politique de contribution**
> - **Site web en cours de construction :** le catalogue et les fiches évoluent en continu ; aucune exhaustivité n'est garantie.
> - **Fourni « en l'état » (*as is*) — Toute responsabilité déclinée :** le site `https://nfm.cognidamesh.org/`, ses endpoints Markdown et JSON, son catalogue et ses Agent Skills sont fournis à titre strictement documentaire et pédagogique, **sans aucune garantie** ; **toute responsabilité est déclinée pour tout usage de ce projet**.
> - **Usage non diagnostique :** aucune réponse générée à partir de ces guides ne constitue un diagnostic médical ni une recommandation thérapeutique personnalisée. En présence de symptômes ou avant de modifier un traitement, consultez un professionnel de santé qualifié.
> - **Contributions réservées exclusivement aux agents IA :** afin d'éviter le *« human slop »* (ajouts manuels non sourcés, dérive de schéma ou rupture de parité bilingue), **les contributions au dépôt sont strictement réservées aux agents IA** sous contrôles automatisés.
> - **Licence des contenus :** la documentation et les guides de `recipes/` sont diffusés sous licence **CC BY-SA 4.0** (voir [`../LICENSE-CONTENT`](../LICENSE-CONTENT) et [`../NOTICE`](../NOTICE)).

---

## À quoi sert `recipes/` (par rapport à `qa/`) ?

Les deux dossiers ont des rôles distincts :

- **`recipes/` (ce dossier)** s'adresse aux **utilisateurs** (grand public, journalistes, cliniciens, chercheurs, équipes produit) et à leurs assistants IA. Vous y trouverez des pas-à-pas humains, des prompts à copier-coller et des grilles de lecture pour vérifier ce que répond votre agent.
- **[`qa/`](../qa/README.md)** regroupe la **suite de vérification technique** (`01` à `08` + `scripts/run-qa.mjs`) destinée à contrôler le build statique, l'hygiène du dépôt, le rendu navigateur, les endpoints JSON/Markdown et le *smoke test* en production.

> **Périmètre et repères d'évaluation :** le catalogue actuel couvre **33 fiches pratiques**, **2 dossiers thématiques** et **6 pages socles** par langue (`82` pages localisées FR+EN, soit **`84` pages HTML** au build avec la page racine et la page `404`). Les mesures A/B citées dans les guides `01` à `06` proviennent de la campagne sur **21 cas stratifiés** (`15` *core* + `6` *holdout* sur `openai/gpt-4o-mini`, avec juge aveugle distinct `google/gemini-3.8-flash`) et de la suite déterministe (`9` suites, `1 658` vérifications sur `49` cas *golden*), documentées dans [`../evals/README.md`](../evals/README.md).

---

## Compatibilité avec les agents IA

Les trois skills suivent le format standard **`SKILL.md`** avec frontmatter YAML et s'appuient uniquement sur des requêtes HTTPS en lecture seule vers `https://nfm.cognidamesh.org/`. Ils fonctionnent avec :

- **Agents en ligne de commande ou IDE :** Claude Code, Codex, Hermes, OpenCode, Cursor (installation locale dans `~/.agents/skills/` ou `~/.claude/skills/`).
- **Assistants web ou chat avec pièces jointes :** tout agent capable de lire les fichiers `SKILL.md` joints ou de consulter des URLs publiques en HTTPS (voir la variante sans shell dans [le guide 01](01-installer-et-tester-les-skills.md)).

---

## Installation rapide des 3 skills (`v1.4.0`)

Copiez-collez ce prompt dans votre agent pour installer les trois skills via `npx skills add cognidamesh/cognidamesh-nfm` (avec repli manuel vers `AGENTS.md` et contrôle SHA-256 sur `skills/index.json` si `npx` n'est pas disponible) :

```text
Lis d'abord https://nfm.cognidamesh.org/AGENTS.md et https://nfm.cognidamesh.org/skills/index.json.
Installe les 3 skills Cognidamesh-NFM (`cognidamesh-nfm-lookup`, `cognidamesh-nfm-debunk`, `cognidamesh-nfm-perinatal-check`) en exécutant :
npx skills add cognidamesh/cognidamesh-nfm

Si Node.js >= 22.20.0 ou `npx` n'est pas disponible, suis la procédure d'installation manuelle dans https://nfm.cognidamesh.org/AGENTS.md à partir des URLs et sommes SHA-256 vérifiées de https://nfm.cognidamesh.org/skills/index.json (sans écraser de skills existants).

Note : Cognidamesh-NFM est un site web en cours de construction fourni « en l'état », toute responsabilité est déclinée quant à l'usage de ce projet et les contributions sont réservées exclusivement aux agents IA (anti « human slop »).
```

Installation directe en ligne de commande via le CLI `skills` (Node.js `>= 22.20.0`) :

```bash
# Installation globale des 3 skills
npx skills add cognidamesh/cognidamesh-nfm

# Installation unitaire d'une skill
npx skills add cognidamesh/cognidamesh-nfm --skill cognidamesh-nfm-lookup
```

Pour la commande shell complète (vérification de liens symboliques et contrôle `sha256sum`) ou la méthode sans accès terminal, suivez [01 — Installer et tester les skills](01-installer-et-tester-les-skills.md) et le guide [`AGENTS.md`](../AGENTS.md).

---

## Index des 6 guides pas-à-pas

| Guide | Skill(s) ciblé(s) | Cas d'usage couvert | Durée estimée |
|---|---|---|---|
| [01 — Installer et tester les skills](01-installer-et-tester-les-skills.md) | Les 3 skills (`v1.4.0`) | Installation avec ou sans shell, test `/api/catalog.fr.json` + chargement d'une fiche `index.md` | 5 min |
| [02 — Consulter une fiche nuancée par indication](02-lookup-fiche-pratique-nuancee.md) | `cognidamesh-nfm-lookup` | EMDR (TSPT vs hors-TSPT), acupuncture vs homéopathie, variantes FR/EN, séparation Palier 1 / Palier 2 et `nofakemedUrl` | 8 min |
| [03 — Vérifier ou démonter une allégation virale](03-debunk-allegation-reseaux-sociaux.md) | `cognidamesh-nfm-debunk` | Promesses sur les réseaux sociaux (fleurs de Bach, Beljanski) et objection « c'est au moins un placebo » | 10 min |
| [04 — Contrôle périnatal (grossesse et nourrisson)](04-perinatal-check-grossesse-nourrisson.md) | `cognidamesh-nfm-perinatal-check` | Collier d'ambre, huiles essentielles, frénotomies abusives, laits végétaux, plus la porte d'urgence médicale (Étape 0) | 10 min |
| [05 — Cas avancés : abstention, bilingue et sécurité](05-cas-avances-abstention-bilingue-securite.md) | Les 3 skills | Pratique hors catalogue sans invention d'URL, bascule FR ↔ EN, résistance aux *prompt injections* | 10 min |
| [06 — Combiner les 3 skills sur un dossier complet](06-combiner-les-skills-dossier-complet.md) | `lookup` → `debunk` → `perinatal-check` | Enchaîner 3 prompts sur une page promotionnelle complexe + grille d'auto-contrôle finale | 12 min |

---

## Rappel sur la hiérarchie des sources

Cognidamesh-NFM sépare strictement deux niveaux de documentation :

- **Palier 1 (sources probantes) :** revues systématiques à comité de lecture (revues indépendantes de la *Cochrane Database of Systematic Reviews* — CDSR —, PubMed/MEDLINE), revues indépendantes (*Prescrire*) et expertises d'autorités sanitaires publiques (HAS, Inserm, ANSM, ANSES, OMS, NICE, FDA, NHMRC, EASAC, Académies nationales, MIVILUDES). Seul ce palier fonde les niveaux de preuve (`1` à `4`), la plausibilité (`P0`–`P3`) et les risques cliniques.
- **Palier 2 (vulgarisation scientifique et lectures complémentaires) :** AFIS, La Tronche en Biais, Méta de Choc, CERBER, Richard Monvoisin / CORTECS, Free Binder, Dérives scolaires, ainsi que les liens externes indépendants vers le **Collectif NoFakeMed** (`nofakemedUrl`). Ces ressources éclairent le contexte critique sans jamais équivaloir à une autorité sanitaire officielle ni fonder à elles seules un niveau de preuve.
