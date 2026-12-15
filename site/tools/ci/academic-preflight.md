# Academic upgrade — preflight (no deployment)
 
This is a preparation tool, not a completed curriculum, clinical review or cloud worker. The existing project policies and canonical content remain authoritative. No production files or student data are changed. This directory is excluded from the student site.

## Decisions
- Federated master blueprint: one cross-track contract, separate canonical track blueprints and assessment rules. Preserve stable IDs and existing progress. SAEK is introductory: no 3,200-word requirement, advanced content optional. Preserve every correct existing video/image; fix only evidenced problems. International stays distinct. No accreditation or clinical certification claim.
- Proposed relation for future mappings: track ID → official outcome ID + exact source section/version → chapter ID → competency (knowledge, skill, judgment) → actual assessment item/OSCE ID → evidence and review status. Store references, not duplicate lessons. Do not mark coverage from an ID match alone. Distinguish intended allocation from actual question coverage and observed performance.
- Use the existing source registries listed in the plan. Add source-specific evidence only after reading the actual publication, with jurisdiction, version/date, section, access date, license and independent second source check. Candidate discovery is not verification. The 2024 study guide and 2026 supporting handbook are distinct. Follow existing safety and release gates.
- For each image: hash actual bytes, verify render and correct labels/leader lines, placement, rights and source. For each video: verify availability, duration, audio, narration, full visual content, rights and lesson fit. Sampling/ASR may flag defects, not approve a video. Existing correct bytes are retained. External video URLs are inventoried without network requests.

## Run locally before renting a VM
From a clean checkout with Node 22 and Git:
```sh
node --test site/tools/ci/academic-preflight.test.mjs
node site/tools/ci/academic-preflight.mjs --out /absolute/path/outside-checkout
node site/tools/ci/prepare-site.mjs /absolute/path/empty-staging/ekab-spoudi
```
Run existing CI and browser checks as documented in CONTRIBUTING. Inventory is read-only and offline. It lists tracked media and deduplicated literal MP4 URLs from the SAEK catalog, not every dynamic or remote asset. Inventory does not download, decode, check rights or verify clinical claims. Check missing files and placements before proceeding. No credentials or student records in output.

Checkpoint: retain the external output directory, exact checkout SHA and fingerprint. The initial checkpoint has no reviewed tasks. Record only actual review with status, reviewer, evidence path and SHA-256; a blocked task stays blocked. Re-run the command to validate structure and obtain dependency-ready tasks. A changed input revision requires a new output directory and explicit revalidation of old evidence. Evidence references are not themselves verified by the script. Back up outputs outside the VM before stopping it.

## Three-worker CPX32 readiness gate
The authoritative allocation, queue, priority, recovery and final gates are in academic-preflight-plan.json and section E of academic-quality-contract.md. HEL1 is the preferred location subject to verified all-inclusive price and availability. Before purchase, reconcile the current main and active features, verify clean checkout, Node/Git, FFmpeg/ffprobe and browser dependencies, local build, source access/rights, representative workload throughput, lease/reassignment and checkpoint recovery tests, export/backup, and explicit budget and provisioning approval. Compute the rental deadline from confirmed rates and reserve for extras and teardown; do not assume 120 hours. No GPU or paid APIs without separate approval. No automatic provision or publication. Power-off alone may still bill; delete temporary resources only after verified backup and authorization, and verify residual charges.

## Completion
Small → medium → large, partial before missing when dependencies permit; safety issues override. The plan describes acceptance evidence. The final gate requires actual source/visual review, regression checks, staging and project release procedure. No change to live routes, progress, media or content in this preparation. Existing independent educational review policy applies; clinical accreditation and empirical psychometrics are separate claims.

## Offline queue core
Run `node --test site/tools/ci/academic-queue.test.mjs`. The deterministic transition engine covers compatible idle-worker assistance, record-level exclusion, dependencies, fencing, expiry, recovery inspection, review separation and deadline/budget calculations. It is not a persistent or networked coordinator. Before rental implement and test transactional persistence, authenticated worker transport, real evidence verification and workload adapters, coordinator restart/concurrency, deployment-free local benchmark and budget/teardown controls. The budget calculation is a conservative planning window with explicit extras reserve, not a provider-enforced cap. Nothing in this tool provisions cloud resources or publishes the site. NO-GO remains until all gates are independently verified and explicitly approved.
