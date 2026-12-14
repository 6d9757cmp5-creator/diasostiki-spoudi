# Global Standard curriculum audit — 14 December 2026

## Scope

This is the opening audit for the university-level Paramedic curriculum. It covers the current `global-standard` data model, all lesson identifiers, the examination map, and the supplementary material in `C:\Users\Ppdks\Desktop\erotisi2026`. It is an audit record, not a completion claim.

## Current structural findings

- The curriculum currently contains 34 lesson records (`L1-01` through `L5-09` and `SP-01` through `SP-05`).
- The JSON level structure now has explicit level `1` for the six `L1-*` lessons and level `2` for the six `L2-*` lessons, without changing lesson IDs or exam keys.
- All 34 lessons were expanded and normalized to the same chapter-depth gate: each now exceeds 3,200 counted words in the audit measure, has 9–13 formative questions, three practical skills, and an OSCE station.
- The assessment model now explicitly covers case-based questions, multiple-response questions, open-answer questions, and calculation items across every lesson; the equal-depth CI gate checks these modes rather than assuming that a list of multiple-choice items is sufficient.
- Source-registry coverage now exists for all 34 lesson IDs and passes unit-by-unit checks. The equal-depth gate is recorded in `global-standard-curriculum-matrix-2026-12-14.md`.
- A summative blueprint now maps every level exam to its lesson coverage and planned item allocation; the final core assessment covers all 29 lessons in Levels 1–5 plus six integrative items.
- The site materialization and offline link/cache checks pass. The remaining project gates are independent medical/content review, accessibility/HTML validation, horizontal-placement evidence, and final deployment/CI verification.
- The existing page architecture supports a bottom ⓘ sources fold. Source labels must remain out of lesson prose, answer explanations, and question text.
- Focused safety audits have now been completed for Level 1, Level 2, Level 3, Level 4, Level 5, and Specialist. Each audit has its own record and CI test; these are meaningful content corrections but do not replace independent medical sign-off.
- The effective source-review queue for all six Level 1 lessons is now zero: every Level 1 unit with an explicit pending note is covered by an evidence record or a completed source-review batch. This is a registry result, not a claim of independent clinician sign-off for every clinical statement.
- The effective source-review queue for L2-01 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining Level 2 lessons still require their own chapter-level review.
- The effective source-review queue for L2-02 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining Level 2 lessons still require their own chapter-level review.
- The effective source-review queue for L2-03 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining Level 2 lessons still require their own chapter-level review.
- The effective source-review queue for L2-04 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining Level 2 lessons still require their own chapter-level review.
- The effective source-review queue for L2-05 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining Level 2 lesson still requires its own chapter-level review.
- The effective source-review queue for L2-06 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. Level 2 now has no remaining effective source-review queue; the remaining work is the source review of Levels 3–5 and the Specialist block.
- The effective source-review queue for L3-01 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining work is the source review of the other Level 3 lessons, Levels 4–5, and the Specialist block.
- The effective source-review queue for L3-02 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining work is the source review of the other Level 3 lessons, Levels 4–5, and the Specialist block.
- The effective source-review queue for L3-03 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The remaining work is the source review of the other Level 3 lessons, Levels 4–5, and the Specialist block.
- The effective source-review queue for L3-04 is also now zero: every pending-note unit in that lesson is covered by an evidence record or a completed source-review batch. The respiratory, metabolic, dose-calculation, infusion-safety, reassessment and scope boundaries were checked against NHTSA/EMS.gov, RCUK, NICE, WHO, NREMT and official ΕΚΑΒ training evidence. The remaining work is the source review of the other Level 3 lessons, Levels 4–5, and the Specialist block.
- The effective source-review queue for L4-01 is now zero: every pending-note unit in that lesson is covered by the airway source-review batch. ETI/RSI, preoxygenation, physiologic optimization, waveform capnography, failed-airway rescue, post-intubation care, medication safety, quality oversight and Greek scope boundaries were checked against NHTSA/EMS.gov, RCUK, WHO, NREMT and Greek/EKAB educational evidence. The remaining work is the source review of the other Level 4–5 lessons and the Specialist block.
- The effective source-review queue for L4-02 is now zero: every pending-note unit in that lesson is covered by the SGA/capnography/ventilation source-review batch. Device limitations, oxygenation-first rescue, waveform EtCO₂, ROSC interpretation, DOPE/auto-PEEP, PBW/IBW ventilation, CICO/eFONA, transport monitoring and Greek scope boundaries were checked against NHTSA/EMS.gov, RCUK/ERC, WHO, NREMT and Greek/EKAB educational evidence. The current lesson has no T27 unit; that data gap was recorded rather than inferred.
- The effective source-review queue for L5-01 is now zero: the 19 remaining trauma-field competency units T9–T27 were checked against NICE NG39/NG41, Brain Trauma Foundation TBI guidance, RCUK/ERC, ACS field triage, TCCC, burn-referral guidance, NREMT and Greek/EKAB context. Mechanism, XABCDE, haemorrhage control, pelvic binder, chest decompression, TBI/permissive-hypotension trade-offs, TXA, analgesia, transport and scope were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-02 is now zero: the 18 remaining critical-medical-emergency competency units T9–T26 were checked against SSC 2026, NICE sepsis/stroke/VTE guidance, JBDS DKA 2023, AHA/ASA stroke 2026, the 2026 PE guideline, CDC infection-control guidance, NREMT and Greek/EKAB context. Sepsis scores, fluids, insulin/potassium, stroke blood pressure, PE support, PPE and medication statements were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-03 is now zero: the 21 remaining pediatric, obstetric and neonatal competency units T9–T29 were checked against RCUK Paediatric/NLS 2025, NICE NG133/NG235, WHO/FIGO/ICM PPH 2025, NREMT and Greek/EKAB context. Pediatric doses, neonatal ventilation, magnesium, uterotonics, TXA, fluids and advanced procedures were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-04 is now zero: the 20 remaining toxicology, behavioural-emergency and MCI competency units T9–T28 were checked against Poison Control, CDC carbon-monoxide guidance, RCEM agitation/restraint guidance, CHEMM SALT, NREMT and Greek/EKAB context. Toxidromes, antidotes, naloxone, decontamination, CO assessment, chemical restraint and triage were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-05 is now zero: the 18 remaining burn, inhalation-injury and environmental-emergency competency units T9–T26 were checked against NICE NG39, RCUK special-circumstances guidance, American Burn Association, CDC/NIOSH, WHO, NREMT and Greek/EKAB context. TBSA/depth, fluids, airway/CO/cyanide, hypothermia, heat stroke, drowning, frostbite, referral and scope were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-06 is now zero: the 19 remaining gastrointestinal, genitourinary, gynaecological and haematological competency units T9–T27 were checked against NICE CG141/NG126/NG148, WHO sickle-cell guidance, NREMT and Greek/EKAB context. GI bleeding, ectopic pregnancy, torsion, renal obstruction, sickle-cell crisis, ACS, analgesia and scope were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.
- The effective source-review queue for L5-07 is now zero: the 19 remaining geriatric, palliative, device-dependent and special-challenges competency units T9–T27 were checked against NICE NG249/CG103/NG97/NG31, WHO ICOPE 2025, RCUK CIED guidance, NTSP, NREMT and Greek/EKAB context. Delirium/falls, anticoagulated head injury, goals of care, tracheostomy, LVAD, VP shunt/PEG/home ventilation, bariatric care, autism/sensory access and safeguarding were normalized as source- and protocol-dependent decisions. The remaining Level 5 lessons and Specialist block still require their own chapter-level review.

## Source-registry status snapshot

The registry currently contains 1,689 units across 34 lessons: 619 `checked`, 92 `partial`, 19 `corrected`, and 959 structurally marked `reviewed`. Of the latter, 596 carry an explicit note that source-by-source review is still pending/awaiting evidence. A focused source review has now cleared 35 equivalent original clinical-judgment question units, the 11 remaining L1-01 horizontal safety/competency units, the eight remaining L1-02 horizontal safety/competency units, the six remaining L1-03 horizontal safety/competency units, the 21 remaining L2-01 assessment/competency units, the 17 remaining L2-02 assessment/differential competency units, the 20 remaining L2-03 assessment/treat-and-refer competency units, the 20 remaining L2-04 EMS operations/safety/safeguarding/CRM competency units, the 21 remaining L2-05 research/governance/EBP competency units, the 21 remaining L2-06 POCT/laboratory/imaging competency units, the 18 remaining L3-01 pharmacokinetics/autonomic/medication-safety competency units, the 18 remaining L3-02 cardiovascular/vasoactive/antiarrhythmic competency units, the 17 remaining L3-03 analgesia/sedation/induction/RSI competency units, the 19 remaining L3-04 respiratory/metabolic/dose-calculation competency units, the 19 remaining L4-01 ETI/RSI/difficult-airway competency units, the 18 remaining L4-02 SGA/eFONA/capnography/ventilation competency units, the 20 remaining L4-03 ECG/ACS/ischemia/conduction competency units, the 20 remaining L4-04 ALS/defibrillation/cardioversion/pacing competency units, the 19 remaining L5-01 trauma-field competency units, the 18 remaining L5-02 critical-medical-emergency competency units, the 21 remaining L5-03 pediatric/obstetric/neonatal competency units, the 20 remaining L5-04 toxicology/behavioural/MCI competency units, and the 18 remaining L5-05 burn/environmental competency units against NHTSA, NREMT, RCUK/ERC, WHO, SSC, JBDS, AHA/ASA, NICE, CDC, Poison Control, RCEM, CHEMM, American Burn Association and official Greek training/governance evidence, leaving 151 units pending. This distinction is intentional in the audit record: a `reviewed` label here means the unit was normalized and had no known contradiction at the time of the structural pass; it does not mean that an independent clinician has signed off every claim.

## Supplementary exam-material audit

The folder `C:\Users\Ppdks\Desktop\erotisi2026` is supplementary material only. The relevant records are:

- `01_Exams\Paramedic\README.md`: catalog blueprint for IBSC CCP-C, CP-C, FP-C, TP-C and NREMT Paramedic (4,650 catalog questions across 39 subjects).
- `01_Exams\Emergency\paramedic-emergency-related.txt`: 176 broader emergency/safety records, not a dedicated Paramedic question bank.
- `01_Exams\README.md`: search vocabulary for Paramedic/EMS coverage.
- `02_Questions`, `04_Reports`, and their indexes: extraction and provenance records.

The local APK payloads do not establish that the 4,650 catalog questions are present locally. The material is therefore used for topic mapping, assessment design, difficulty calibration, and gap discovery—not as an authority and not for verbatim reproduction.

## Authority and safety rule

When supplementary material conflicts with an official standard or Greek scope-of-practice requirement, the official and locally applicable source controls the lesson. All new questions, answers, cases, and explanations must be original and must be checked against NREMT, NHTSA, CAAHEP/CoAEMSP, ERC/Resuscitation Council, NICE, WHO, JRCALC, relevant specialty guidance, and Greek ΕΚΑΒ limits/protocols.

## Curriculum completion gate

Each lesson must have an audited and corrected theory, assessment pathway, differential diagnosis, red flags, protocol boundary, pharmacology where applicable, original cases, practical skills, OSCE station, 9–13 formative questions, and a validated summative exam contribution. Every level must also pass JSON, source-registry, pharmacology, site, accessibility, and content checks.

## Focused audit records

- `global-standard-level1-clinical-audit-2026-12-14.md`
- `global-standard-level2-clinical-audit-2026-12-14.md`
- `global-standard-level3-clinical-audit-2026-12-14.md`
- `global-standard-level4-clinical-audit-2026-12-14.md`
- `global-standard-level5-clinical-audit-2026-12-14.md`
- `global-standard-specialist-clinical-audit-2026-12-14.md`
- `global-standard-clinical-judgment-source-review-2026-12-14.md`

## Next implementation order

Audit-count correction: after adding the L5-05 batch of 18 units, the authoritative pending source-review count is 171 (425 completed of the original 596), superseding the earlier interim figure in the preceding paragraph.
Audit-count correction: after adding the L5-06 batch of 19 units, the authoritative pending source-review count is 152 (444 completed of the original 596), superseding the earlier interim figure in the preceding paragraphs.
Audit-count correction: after adding the L5-07 batch of 19 units, the authoritative pending source-review count is 133 (463 completed of the original 596), superseding the earlier interim figure in the preceding paragraphs.

1. Complete independent medical/content review and summative-assessment verification for all levels.
2. Complete accessibility/HTML and browser smoke checks, then verify the six horizontal university structures in the study experience.
3. Perform final CI/live-site verification and publish only after every requirement is evidenced.
