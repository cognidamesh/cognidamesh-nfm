# Registres de vérification scientifique

Révision du 13 au 21 décembre 2026 pour les 47 fiches et les trois dossiers de [Cognidamesh-NFM](https://nfm.cognidamesh.org/fr/), en français et en anglais. Le corpus, les choix de lecture et les annotations sont sous CC BY-SA 4.0. Les publications citées conservent leurs droits.

## Ce que vérifie la commande `npm run check`

- Le [registre des publications](publications.tsv) recense 598 notices PubMed, dont 585 avec DOI. Le champ `types` reprend les catégories de PubMed avec l’exception documentée ci-dessous. Le champ `notice_for` rattache quatorze correctifs et deux rétractations à leur article. Le contrôle exige que chaque page citant l’un mentionne aussi l’autre. Le champ `study` réunit les rapports identifiés d’un même essai, notamment MISTRAL et le suivi de Shallcross. Un tiret signifie que le lien n’a pas été renseigné. Le nombre de notices ne mesure ni le nombre d’essais indépendants ni la qualité des preuves.
- Le [registre des résultats cliniques](claims.json) précise la population, la comparaison, le critère, la durée, le résultat, son incertitude et le passage source de soixante-six résultats prioritaires. Le contrôle cherche les chiffres et les précautions dans un même paragraphe avant la bibliographie. Il vérifie également la présence de la source dans les deux langues. Le scénario `npm run qa -- 07` injecte dans une copie temporaire des erreurs de chiffres, de dénominateurs, de traduction et de références pour vérifier leur rejet.
- [Revues Cochrane](cdsr.json) associe chaque référence CDSR à sa version, à son groupe, aux informations bibliographiques sur le financement, aux déclarations d’intérêts, aux risques de biais, à la certitude des résultats et au statut éditorial. Les identifiants sont rapprochés de PubMed. Les notices et les métadonnées des groupes ne suffisent pas à certifier l’indépendance d’une revue. Les points ouverts, dont la confirmation du statut auprès de l’éditeur, restent explicites. Une revue incomplètement vérifiée ne fonde aucune note ni alerte.
- Pour chaque paire de pages, le contrôle compare les ensembles de PMID, de DOI et d’identifiants CDSR ainsi que les adresses des lectures complémentaires dans leur ordre d’apparition. Les liens en double dans une même sélection sont refusés.

## Vérifier les références et leurs correctifs

Séparer les citations de publications différentes par un point-virgule ou un retour à la ligne. Dans chaque segment contenant un seul PMID, le contrôle compare tous les DOI repérés à celui du registre, y compris les cibles des liens. Un DOI ou un PMCID isolé ne déclenche aucune recherche en ligne. Ajouter le PMID lorsqu’il existe.

L’indexation de PREVENT inverse le sens de la relation dans les notices consultées le 15 décembre 2026. Le registre attribue le type `Published Erratum` au [correctif du Lancet de 2016](https://pubmed.ncbi.nlm.nih.gov/27707494/) et conserve les types de l’[essai de 2015](https://pubmed.ncbi.nlm.nih.gov/25907157/) liés à la recherche clinique. Le champ `notice_for` du correctif pointe vers l’essai. La [lettre de Van Dam et coll.](https://pubmed.ncbi.nlm.nih.gov/32750262/) conserve ses deux types, lettre et correctif.

## Mettre à jour une fiche

1. Lire l’article ou l’évaluation de l’autorité compétente et documenter les limites des données consultées. Rechercher la notice par PMID sur [PubMed](https://pubmed.ncbi.nlm.nih.gov/). Vérifier le DOI, le type, les mises à jour et les liens vers les corrections. Pour les rapports multiples, vérifier le protocole et la population avant de les regrouper. Compléter les registres et les deux textes ensemble.
2. En cas de recherche infructueuse, conserver la date, la base, les champs et les termes recherchés. Une interrogation ciblée ne garantit pas l’exhaustivité. Pour une nouvelle synthèse CDSR, consulter aussi l’éditeur et les déclarations intégrales avant toute utilisation probante.
3. Vérifier la concordance du résumé, du tableau et du texte. Dans le catalogue, `claimReviewed` décrit une allégation à examiner et `evidenceReason` explique la conclusion ou le risque. Le niveau global reste distinct. La détection automatique de quelques formulations contradictoires ne remplace pas la relecture.
4. Pour une lecture complémentaire, expliquer son apport au lecteur et indiquer sa langue. Réserver les témoignages et les archives à la rubrique de contexte. Les [59 occurrences à examiner](lectures-a-verifier.csv) sont retirées des sélections concernées en attendant la vérification du contenu, de la date, des références et des éventuels conflits d’intérêts. Une vidéo non visionnée ou un accès refusé ne motive aucun jugement sur la personne qui l’a publiée.
5. Exécuter `npm run build`, `npm run check`, `npm run eval`, `npm run test:qa` et `npm run hf:export`. Les contrôles sont locaux. Ils ne valident ni la disponibilité future des liens externes ni la justesse de toutes les interprétations médicales.

Le site est en construction et fourni « en l’état ». Toute responsabilité quant à son utilisation est déclinée. Pour une décision de santé, consulter un professionnel qualifié.
