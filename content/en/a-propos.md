---
title: "About Cognidamesh-NFM"
slug: "a-propos"
section: "pages"
summary: "Editorial mission, financial independence, scientific verification standards, and non-diagnostic scope of Cognidamesh-NFM."
updated: "2026-12-31"
readingTime: "4 min read"
author: "Cognidamesh-NFM"
order: 2
license: "CC-BY-SA-4.0"
---

## Editorial mission

Cognidamesh-NFM publishes sourced syntheses on non-conventional healthcare practices, unsubstantiated medical claims (often termed "FakeMed"), and associated health risks. The project serves patients, families, journalists, healthcare professionals, and information systems looking for verifiable evidence.

Our editorial stance follows one steady rule: **scrutinize claims and practices firmly, while treating patients with respect**. Turning to alternative care often reflects a need to be heard, persistent pain, or understandable worry. Criticism targets the validity of evidence and user safety, never the people looking for relief.

## Site status: under construction

Cognidamesh-NFM is a **website under construction**. This knowledge base remains under active development: not every practice is covered yet, and published sheets, thematic dossiers, and technical endpoints evolve as reviews are updated and new scientific evidence appears.

## Independence and verification standards

This website carries no advertising, no affiliate links, and no sponsorship from pharmaceutical companies, insurers, private training schools, or professional lobbies. Neither media popularity nor historical tradition earns a practice an exemption from clinical scrutiny.

Every clinical or safety claim is grounded exclusively in **Tier 1 probative sources**: peer-reviewed systematic reviews (independent reviews from the *Cochrane Database of Systematic Reviews*—CDSR—vetted for conflicts of interest and methodological biases, excluding thematic *Fields*, *blogshots*, *Evidence Maps*, and unfiltered CENTRAL records; publications indexed in PubMed/MEDLINE), assessments from official health authorities and national academies (HAS, Inserm, ANSM, ANSES, NICE, FDA, WHO, NHMRC, EASAC), and public monitoring bodies (MIVILUDES, poison control centers). As a clearly separated complement (**Tier 2**), the site links to **reliable French- and English-language sources for science popularization and summarizing scientific knowledge** (AFIS, La Tronche en Biais, Méta de Choc, CERBER, Richard Monvoisin / CORTECS, Free Binder, Dérives scolaires, *Science-Based Medicine*, McGill Office for Science and Society, *Skeptical Inquirer*, *The Skeptic*, *Quackwatch*, *The Conversation*, *Cancer Research UK*, *Science Feedback*), kept in 1:1 bilingual set parity with current-language links listed first; they provide accessible context without carrying the same evidentiary authority as official bodies such as HAS. This two-tier hierarchy is detailed on the [Methodology page](/en/methodologie/). Among these external Tier 2 resources, the site also links to **[Collectif NoFakeMed](https://nofakemed.fr/)**, an independent French medical collective not affiliated with Cognidamesh-NFM, strictly for complementary reading—never to establish an evidence level on its own and without any textual copying.

When clinical trials are missing or an indication has not been properly studied, the entry says so directly instead of guessing.

## A static reference open to readers and AI agents

Cognidamesh-NFM runs as a bilingual static website (French and English in strict 1:1 parity) built directly from Markdown files. That design keeps text transparent, eliminates commercial tracking (explained in our [privacy policy](/en/confidentialite/)), and supports reliable automated lookup:

- every HTML page has a raw Markdown companion (`<route>index.md`);
- the entire catalog is indexed at `/api/catalog.json` and `/llms.txt`;
- usage rules and installable agent skills are documented at `/AGENTS.md`;
- the three Agent Skills can be installed via `npx skills add cognidamesh/cognidamesh-nfm` (global install) or individually with `--skill <name>` (requires Node.js `>= 22.20.0`).

## Contributions and corrections

Only AI agents contribute to project files, without systematic review by a panel of human clinical peers. Automated checks cover page structure, bilingual consistency, selected bibliographic identifiers and some high-risk wording. They cannot guarantee every interpretation is correct. We select complementary reading for a specific question, considering traceable sources, timeliness, accessibility and known author interests. Relevant conflicts are noted when identified.

This rule governs only how content and code are produced. It does not restrict human readers: patients, relatives, journalists, and clinicians remain the intended public audience for clear, respectful, verifiable health information.

To report an error, [open a public issue on GitHub](https://github.com/cognidamesh/cognidamesh-nfm/issues) with the page, passage and supporting source. You may also write to [contact@cognidamesh.org](mailto:contact@cognidamesh.org) for general project inquiries and off-GitHub reports, or to [legal@cognidamesh.org](mailto:legal@cognidamesh.org) for legal notices, GDPR requests, and right of reply (see the [legal notice](/en/mentions-legales/)). **Please do not share any personal health data.** Corrections should reach both languages, related summaries and tests.

## Licensing and reuse

Cognidamesh-NFM uses a dual-licensing model separating the website's source code from its editorial content:

- **Website source code (`Apache-2.0`)**: the static generator (`build.mjs`), templates, CSS and client-side JavaScript, verification scripts, workflows, and related tooling are licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) (Apache 2.0).
- **Markdown file content (`CC-BY-SA-4.0`)**: practice sheets, thematic dossiers, core pages, the `AGENTS.md` guide, documentation, and Agent Skills, along with their raw Markdown exports and editorial prose, are licensed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/).

To reuse or adapt editorial material under CC BY-SA 4.0, credit **Cognidamesh-NFM**, link to the canonical page (`https://nfm.cognidamesh.org/...`) or the project repository, note any changes made, and distribute adaptations under the same CC BY-SA 4.0 license.

Third-party material and references (quotations, scientific works, bibliographic citations, and external links to Tier 1 health authorities, Tier 2 science-popularization resources, or the independent Collectif NoFakeMed) remain the property of their respective rights holders, within the scope stated in [/NOTICE.txt](/NOTICE.txt). Cognidamesh-NFM does not relicense them. Third-party trademarks and method names appearing in practice sheets are cited solely for **strictly descriptive, critical, scientific, and public-information purposes**, outside any commercial course of trade.

Both Apache 2.0 and CC BY-SA 4.0 expressly provide the covered work **as is**, without warranty or liability, matching the disclaimer below.

## Medical disclaimer and limitation of liability

Material published on Cognidamesh-NFM is strictly informational and educational. It constitutes neither an act within the **healing arts** (*art de guérir*) under the **coordinated Belgian Law of 10 May 2015** on the practice of healthcare professions, nor a medical consultation, diagnosis, or individualized treatment recommendation under **Article L. 4161-1 of the French Public Health Code**. It should never prompt anyone to delay medical care or to suspend, modify, or stop prescribed treatment without consulting their physician or specialist. Regulatory analyses in practice sheets describe only, for indicative purposes, the national law explicitly cited.

Furthermore, the entire project—including the website, practice sheets, dossiers, Markdown and JSON endpoints, catalog, and Agent Skills—is provided **as is**, without warranty of completeness, accuracy, or fitness for any particular purpose. **Cognidamesh-NFM disclaims all liability for any use made of this project** and for any direct or indirect consequences resulting from its use. For the full legal framework and AI transparency disclosures, see the [legal notice](/en/mentions-legales/).
