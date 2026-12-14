# Global Standard curriculum audit — 14 December 2026

## Scope

This is the opening audit for the university-level Paramedic curriculum. It covers the current `global-standard` data model, all lesson identifiers, the examination map, and the supplementary material in `C:\Users\Ppdks\Desktop\erotisi2026`. It is an audit record, not a completion claim.

## Current structural findings

- The curriculum currently contains 34 lesson records (`L1-01` through `L5-09` and `SP-01` through `SP-05`).
- The first JSON level currently contains both the six `L1-*` lessons and the six `L2-*` lessons. Its title is only «Βασικές Ιατρικές Επιστήμες».
- The exam registry already contains a separate exam key `2`. The level structure therefore needs an explicit level 2 object for «Κλινική Εκτίμηση και EMS» before the curriculum can be presented as six coherent levels plus specialist material.
- Existing lessons vary substantially in depth and formative-question count. The build rules require chapter-depth theory and 8–12 formative questions per lesson; this must be checked and corrected lesson by lesson.
- The existing page architecture supports a bottom ⓘ sources fold. Source labels must remain out of lesson prose, answer explanations, and question text.

## Supplementary exam-material audit

The folder `C:\Users\Ppdks\Desktop\erotisi2026` is supplementary material only. The relevant records are:

- `01_Exams\Paramedic\README.md`: catalog blueprint for IBSC CCP-C, CP-C, FP-C, TP-C and NREMT Paramedic (4,650 catalog questions across 39 subjects).
- `01_Exams\Emergency\paramedic-emergency-related.txt`: 176 broader emergency/safety records, not a dedicated Paramedic question bank.
- `01_Exams\README.md`: search vocabulary for Paramedic/EMS coverage.
- `02_Questions`, `04_Reports`, and their indexes: extraction and provenance records.

The local APK payloads do not establish that the 4,650 catalog questions are present locally. The material is therefore used for topic mapping, assessment design, difficulty calibration, and gap discovery—not as an authority and not for verbatim reproduction.

## Authority and safety rule

When supplementary material conflicts with an official standard or Greek scope-of-practice requirement, the official and locally applicable source controls the lesson. All new questions, answers, cases, and explanations must be original and must be checked against NREMT, NHTSA, CAAHEP/CoAEMSP, ERC/Resuscitation Council, NICE, WHO, JRCALC, relevant specialty guidance, and Greek ΕΚΑΒ limits/protocols.

## Level 1 completion gate

Level 1 is not complete until each `L1-*` lesson has an audited and corrected theory, assessment pathway, differential diagnosis, red flags, protocol boundary, pharmacology where applicable, original cases, practical skills, OSCE station, 8–12 formative questions, and a validated summative exam contribution. The level must also pass JSON, source-registry, pharmacology, site, accessibility, and content checks.

## Next implementation order

1. Split the JSON level structure so level 1 and level 2 are explicit without changing lesson IDs or exam keys.
2. Complete the six level-1 lessons in order, preserving legacy material for review and recording every material correction.
3. Run the level-1 audit and CI gates.
4. Report level 1 only after the evidence above is complete; then continue to level 2.
