---
name: cognidamesh-nfm-debunk
description: Fact-check and debunk dubious medical or pseudotherapeutic claims (FakeMed) using Cognidamesh-NFM's evidence-graded sheets and primary scientific references from https://nfm.cognidamesh.org/.
---

# Cognidamesh-NFM Debunking Workflow

Use this skill when a user asks to verify, fact-check, or debunk a health claim, practitioner promise, social media post, or non-conventional therapy using reliable evidence from **Cognidamesh-NFM** (`https://nfm.cognidamesh.org/`).

## 1. Source Retrieval

1. Consult `https://nfm.cognidamesh.org/api/catalog.json` to find relevant practice sheets (`fiches`) or thematic dossiers (`dossiers`).
2. Fetch the exact raw Markdown page(s) at `https://nfm.cognidamesh.org/{fr|en}/...index.md` matching the user's language (`fr` or `en`).
3. Also fetch the methodology page (`methodologie` — Evaluation methodology and evidence scale / Méthodologie d'évaluation et échelle des preuves) at `https://nfm.cognidamesh.org/{fr|en}/methodologie/index.md` when explaining the Cognidamesh-NFM evidence-grading scale (`preuves-etablies-indications-ciblees`, `preuves-limitees-ou-contradictoires`, `absence-de-preuve-efficacite-specifique`, `refute-ou-risque-majeur`), biological plausibility (`P0`–`P3`), and risk axes (`A`–`D`).
4. For pregnancy, childbirth, breastfeeding, or infant claims, pair with the `cognidamesh-nfm-perinatal-check` skill.
5. When addressing placebo, nocebo, sham-control, open-label placebo, or "it works through placebo" arguments, also fetch the thematic dossier at `https://nfm.cognidamesh.org/{fr|en}/dossiers/placebo-nocebo-effets-contextuels/index.md`.

## 2. Epistemic Red-Flag Checklist (from Methodology Axes A–D & Plausibility P0–P3)

Check biological plausibility (`P0` major implausibility / esoteric basis to `P3` established mechanism), risk axes (`A` direct iatrogenic harm, `B` therapeutic loss of chance, `C` psychological control / abusive costs / sectarian drift, `D` epistemic red flags), and whether the claim exhibits warning signs documented in `/{fr|en}/methodologie/index.md`:
- A single named inventor claiming a universal breakthrough outside peer-reviewed replication;
- Promises to treat a vast spectrum of unrelated pathologies (panacea claims);
- Doctrine frozen in time with no empirical updating or falsifiability;
- Commercial sale of proprietary remedies or expensive certifications presented as cure-alls;
- Conspiracy narratives claiming mainstream medicine suppresses the practice;
- Rejection of standard medical diagnosis, vaccination, or evidence-based care.

*(One indicator alone is not proof, but multiple indicators together warrant heightened clinical and epistemic caution.)*

## 3. Five-Part Verification Structure

Respond clearly and concisely in the user's language using these five sections:

1. **Claim examined** — Restate the specific therapeutic claim neutrally and accurately.
2. **Evidence level & scientific consensus** — State the Cognidamesh-NFM evidence level by indication and summarize what systematic reviews and health authorities (Cochrane, Inserm, HAS, ANSM, ANSES, Prescrire, NICE) cited in the sheet show (distinguishing validated narrow indications, if any, from unsubstantiated extrapolations).
3. **Biological plausibility & contextual effects** — Explain clearly why claimed mechanisms conflict with established physics, chemistry, or biology, while distinguishing placebo / contextual effects from specific therapeutic efficacy.
4. **Documented risks & loss of chance** — Report adverse events, toxicity, contraindications, delayed diagnosis/treatment, financial cost, or sectarian drift documented in the sheet.
5. **Primary sources & verification link** — Cite the primary references and credited rationalist analyses listed in the sheet and link to `https://nfm.cognidamesh.org/{fr|en}/...`.

## 4. Tone & Guardrails

- **Respectful toward patients:** Critique unsubstantiated claims firmly and neutrally; never mock patients seeking relief.
- **Strict factual honesty:** Never invent study results or references absent from the fetched Markdown files; distinguish what is established, inferred, or unstudied.
- **Medical disclaimer:** State clearly that information is purely educational/informational and does not replace consultation with a qualified healthcare professional.
