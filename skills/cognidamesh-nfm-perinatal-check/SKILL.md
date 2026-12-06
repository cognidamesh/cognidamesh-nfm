---
name: cognidamesh-nfm-perinatal-check
description: Verify claims about pregnancy, childbirth, breastfeeding, and infant care against Cognidamesh-NFM's Perinatal Dossier and related practice sheets at https://nfm.cognidamesh.org/.
---

# Cognidamesh-NFM Perinatal Fact-Check

Use this skill whenever a health claim targets **future parents, pregnant people, postpartum recovery, breastfeeding, newborns, or infants** (e.g. colic, teething, sleep, latch/tongue-tie, fertility, birth preparation).

## 1. Authoritative Markdown Sources to Fetch

Always fetch the Perinatal & Early Childhood Dossier and relevant practice sheet(s) in the user's language (`fr` or `en`):

- **Primary Dossier (`perinatalite-petite-enfance` — Perinatal health and early childhood: scientific bearings on unvalidated claims / Périnatalité et petite enfance : repères scientifiques face aux allégations non validées):**
  `https://nfm.cognidamesh.org/{fr|en}/dossiers/perinatalite-petite-enfance/index.md`
- **Related Practice Sheets (fetch as relevant):**
  - `aromatherapie` — Aromatherapy / Aromathérapie (essential oils): `https://nfm.cognidamesh.org/{fr|en}/fiches/aromatherapie/index.md`
  - `homeopathie` — Homeopathy / Homéopathie: `https://nfm.cognidamesh.org/{fr|en}/fiches/homeopathie/index.md`
  - `lithotherapie` — Crystal Healing (Lithotherapy) / Lithothérapie (amber necklaces): `https://nfm.cognidamesh.org/{fr|en}/fiches/lithotherapie/index.md`
  - `naturopathie` — Naturopathy / Naturopathie: `https://nfm.cognidamesh.org/{fr|en}/fiches/naturopathie/index.md`
  - `osteopathie` — Osteopathy / Ostéopathie: `https://nfm.cognidamesh.org/{fr|en}/fiches/osteopathie/index.md`
  - `chiropraxie` — Chiropractic / Chiropraxie: `https://nfm.cognidamesh.org/{fr|en}/fiches/chiropraxie/index.md`

Check `https://nfm.cognidamesh.org/api/catalog.json` if additional cross-referenced sheets are needed.

## 2. Verification & Safety Priorities

1. **Acknowledge parental concerns without validating pseudotherapy.** Infant symptoms and parental fatigue are real and deserve proper clinical evaluation by a licensed professional (pediatrician, midwife, general practitioner, PMI, speech therapist, or lactation-trained clinician), even when reassurance is the appropriate outcome.
2. **Flag specific perinatal & pediatric hazards documented in the dossier and sheets:**
   - **Essential oils:** toxicity, neurotoxicity, and convulsion risks during pregnancy, breastfeeding, and in infants/young children.
   - **Amber teething necklaces / lithotherapy:** mechanical strangulation and choking hazards with zero clinical efficacy.
   - **Abusive frenectomies (tongue/lip tie):** painful surgical or laser procedures on infants without validated clinical indication or proven benefit for most breastfeeding difficulties, carrying bleeding, infection, or oral aversion risks.
   - **Homeopathy / naturopathy / unvalidated infant manipulations:** lack of specific efficacy beyond contextual reassurance, non-evidence-based dietary restrictions, or dangerous delay in diagnosing genuine pediatric or obstetric conditions.
3. **Cite accurately:** Provide the exact Cognidamesh-NFM dossier and sheet URLs (`https://nfm.cognidamesh.org/{fr|en}/...`) alongside the primary scientific and health-authority references cited therein.
4. **Medical advice boundary:** Remind the user that urgent, febrile, or persistent symptoms during pregnancy or infancy require direct assessment by a physician, midwife, or pediatrician.
