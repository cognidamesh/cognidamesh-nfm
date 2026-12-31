---
title: "À propos de Cognidamesh-NFM"
slug: "a-propos"
section: "pages"
summary: "Mission éditoriale, indépendance financière, principes de vérification scientifique et cadre d'usage non diagnostique de Cognidamesh-NFM."
updated: "2026-12-31"
readingTime: "4 min"
author: "Cognidamesh-NFM"
order: 2
license: "CC-BY-SA-4.0"
---

## Mission éditoriale

Cognidamesh-NFM rassemble des synthèses documentaires consacrées aux pratiques de soin non conventionnelles, aux allégations médicales non fondées (souvent regroupées sous le terme « FakeMed ») et aux risques de dérives thérapeutiques. Le projet s'adresse aux patients, aux proches, aux journalistes, aux professionnels de santé et aux systèmes d'information qui recherchent des repères vérifiables.

Notre ligne éditoriale repose sur un principe constant : **examiner rigoureusement les pratiques et les discours, tout en respectant les personnes**. Recourir à une médecine dite alternative répond souvent à une attente d'écoute, à des douleurs rebelles ou à une inquiétude légitime. La critique porte donc sur la solidité des preuves et la sécurité des usagers, jamais sur celles et ceux qui cherchent à aller mieux.

## Statut du site : en cours de construction

Cognidamesh-NFM est un **site web en cours de construction**. La base de connaissances reste en développement actif : certaines pratiques ne sont pas encore traitées, tandis que les fiches publiées, les dossiers thématiques et les interfaces techniques évoluent au fil des révisions méthodologiques et des nouvelles publications scientifiques.

## Indépendance et méthode de vérification

Le site est édité sans publicité, sans lien d'affiliation commerciale et sans financement de laboratoires, de mutuelles, d'écoles privées ou de syndicats professionnels. Aucune pratique ne bénéficie d'un traitement de faveur lié à sa popularité médiatique ou à son ancienneté.

Chaque affirmation clinique ou sanitaire est fondée exclusivement sur des **sources probantes de Palier 1** : revues systématiques évaluées par les pairs (revues indépendantes de la *Cochrane Database of Systematic Reviews* — CDSR — soumises à un contrôle des conflits d'intérêts et des biais méthodologiques, à l'exclusion des *Fields* thématiques, *blogshots*, *Evidence Maps* et du registre brut CENTRAL ; publications indexées sur PubMed/MEDLINE), expertises d'autorités sanitaires et académies officielles (HAS, Inserm, ANSM, ANSES, NICE, FDA, OMS, NHMRC, EASAC, Académies nationales) et organismes publics de vigilance (MIVILUDES, Centres antipoison). En complément clairement distingué (**Palier 2**), le site renvoie vers des **sources fiables de vulgarisation scientifique et de résumé des connaissances** francophones et anglophones (AFIS, La Tronche en Biais, Méta de Choc, CERBER, Richard Monvoisin / CORTECS, Free Binder, Dérives scolaires, *Science-Based Medicine*, McGill Office for Science and Society, *Skeptical Inquirer*, *The Skeptic*, *Quackwatch*, *The Conversation*, *Cancer Research UK*, *Science Feedback*), maintenues en parité bilingue 1:1 d'ensemble avec les liens de la langue en cours affichés en premier ; elles éclairent le sujet sans disposer du même niveau d'autorité probante que la HAS ou les autres agences officielles. Cette hiérarchie est détaillée sur la page [Méthodologie](/fr/methodologie/). Parmi ces ressources externes de Palier 2 figure également le **[Collectif NoFakeMed](https://nofakemed.fr/)**, collectif médical indépendant et non affilié à Cognidamesh-NFM : ses pages correspondantes sont liées pour lecture complémentaire, sans jamais fonder à elles seules un niveau de preuve ni impliquer aucune reprise textuelle.

Lorsqu'une donnée manque dans la littérature ou qu'une indication reste insuffisamment étudiée, la fiche l'indique explicitement plutôt que de trancher sans preuve.

## Un site statique ouvert aux lecteurs et aux agents IA

Cognidamesh-NFM fonctionne comme un site statique bilingue (français et anglais, en parité stricte) généré directement depuis des fichiers Markdown. Cette architecture garantit la transparence des textes, l'absence de pistage publicitaire (détaillée dans notre [politique de confidentialité](/fr/confidentialite/)) et une lecture fiable par les assistants numériques :

- chaque page HTML possède son équivalent brut en Markdown (`<route>index.md`) ;
- l'ensemble du répertoire est indexé dans `/api/catalog.json` et `/llms.txt` ;
- les règles de lecture et les compétences associées sont documentées dans `/AGENTS.md` ;
- les trois Agent Skills peuvent être installées via le CLI `npx skills add cognidamesh/cognidamesh-nfm` (installation globale) ou unitairement avec `--skill <nom>` (prérequis Node.js `>= 22.20.0`).

## Contribution et corrections

Seuls les agents IA contribuent aux fichiers du projet, sans revue systématique par un comité de pairs cliniciens humains. Les contrôles automatisés vérifient notamment la structure des pages, leur correspondance dans les deux langues, des identifiants bibliographiques et certaines formulations à risque. Ils ne garantissent pas la justesse de chaque interprétation. Une lecture complémentaire est choisie pour une question précise, selon sa traçabilité, son actualité, son accessibilité et les intérêts connus de l’auteur. Les liens d’intérêts pertinents sont signalés lorsqu’ils sont identifiés.

Cette règle régit uniquement le processus de production du site et de ses données. Les patients, proches, journalistes et professionnels de santé restent au cœur de la démarche : le site est conçu pour leur offrir une information claire, sobre et vérifiable, sans jamais tourner en dérision leurs questions.

Pour signaler une erreur, [ouvrir un signalement public sur GitHub](https://github.com/cognidamesh/cognidamesh-nfm/issues) avec la page, le passage et la référence à vérifier. Vous pouvez aussi écrire à [contact@cognidamesh.org](mailto:contact@cognidamesh.org) pour le contact général du projet et les signalements hors GitHub, ou à [legal@cognidamesh.org](mailto:legal@cognidamesh.org) pour les notifications juridiques, les demandes RGPD et le droit de réponse (voir les [mentions légales](/fr/mentions-legales/)). **Ne communiquez aucune donnée personnelle de santé.** Les corrections doivent être reportées dans les deux langues, les résumés et les tests associés.

## Licences et réutilisation

Cognidamesh-NFM applique une double licence distincte afin de séparer le code technique du site et ses contenus éditoriaux :

- **Code source du site Web (`Apache-2.0`)** : le générateur (`build.mjs`), les gabarits, les feuilles de style CSS, le JavaScript client, les scripts de vérification, les workflows et l'ensemble de l'outillage sont publiés sous [licence Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0).
- **Contenu des fichiers Markdown (`CC-BY-SA-4.0`)** : les fiches pratiques, les dossiers thématiques, les pages socle, le guide `AGENTS.md`, la documentation et les Agent Skills, ainsi que leurs exports Markdown et textes éditoriaux, sont publiés sous licence [Creative Commons Attribution - Partage dans les Mêmes Conditions 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).

Pour réutiliser ou adapter un contenu éditorial sous licence CC BY-SA 4.0, il convient de créditer **Cognidamesh-NFM**, d'indiquer un lien vers la page canonique concernée (sous `https://nfm.cognidamesh.org/...`) ou vers le dépôt du projet, de signaler les modifications éventuellement apportées et de diffuser toute œuvre dérivée sous la même licence CC BY-SA 4.0.

Les contenus et références de tiers (citations, travaux scientifiques, références bibliographiques et liens externes vers les autorités sanitaires de Palier 1, les ressources de vulgarisation de Palier 2 ou le Collectif NoFakeMed indépendant) restent la propriété de leurs titulaires respectifs, selon le périmètre précisé dans [/NOTICE.txt](/NOTICE.txt). Cognidamesh-NFM ne les relicencie pas. Les marques commerciales et noms de méthodes de tiers mentionnés dans les fiches ne sont cités qu'à des fins **strictement descriptives, critiques, scientifiques et d'information du public**, hors de toute vie des affaires.

Enfin, les licences Apache 2.0 et CC BY-SA 4.0 prévoient toutes deux expressément une mise à disposition « en l'état » (*as is*), sans garantie ni responsabilité, en cohérence avec la clause ci-dessous.

## Avertissement médical et clause de non-responsabilité

Les contenus de Cognidamesh-NFM sont fournis à titre purement informatif et documentaire. Ils ne constituent ni un acte relevant de l'**art de guérir** au sens de la **loi belge coordonnée du 10 mai 2015** relative à l'exercice des professions des soins de santé, ni une consultation, un diagnostic ou une recommandation thérapeutique personnalisée au sens de l'**article L. 4161-1 du Code de la santé publique français**. Ils ne doivent jamais conduire à retarder une prise en charge ni à suspendre, modifier ou interrompre un traitement prescrit sans l'avis du médecin ou du spécialiste qui vous suit. Les analyses réglementaires présentées dans les fiches décrivent uniquement, à titre indicatif, le droit national expressément cité.

En outre, le projet dans son ensemble (site web, fiches pratiques, dossiers, endpoints Markdown et JSON, catalogue et Agent Skills) est fourni **« en l'état » (*as is*)**, sans garantie d'exhaustivité, d'absence d'erreur ou d'adéquation à un usage particulier. **Cognidamesh-NFM décline toute responsabilité quant à l'usage fait de ce projet** et aux conséquences directes ou indirectes résultant de son utilisation. Pour le cadre juridique complet et les informations de transparence relatives à l'IA, consultez les [mentions légales](/fr/mentions-legales/).
