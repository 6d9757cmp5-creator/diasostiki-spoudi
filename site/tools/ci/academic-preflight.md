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

## Transactional coordinator and failure readiness (2026-12-15)
The SQLite coordinator in academic-coordinator.mjs replaces unsafe read/modify/write of shared JSON for dispatch: BEGIN IMMEDIATE, durable state, unique request IDs, revision/configuration hash, lease fencing, role separation and actual evidence BLOBs verified at submission, review and audit. All workers must use ONE trusted coordinator and ONE private local database; never replicate a writable DB across workers, expose the DB directly, or mount it on NFS. Evidence reports are limited to 4 MiB each; a report digest is not proof of original video bytes or educational correctness. The caller must authenticate worker/reviewer/operator identities; direct module calls are trusted-only. No network service is started by importing this module. Node 22.16.0 was used for local tests; node:sqlite is experimental in that runtime, so pin and test the exact release before renting.
Run:
    node --test site/tools/ci/academic-preflight.test.mjs site/tools/ci/academic-queue.test.mjs site/tools/ci/academic-coordinator.test.mjs

Local verification: 12/12 tests passed, including three separate processes contending for the same task (exactly one claim), missing/wrong evidence, corruption before review and after approval, unauthorized roles, replay after lost response, expired lease/fencing, retry exhaustion, deadline override refusal, backwards coordinator clock, revision mismatch, corrupt state, and SIGKILL during an uncommitted transaction (rollback and successful reopening). Tests use synthetic tasks/evidence, not independent hosts or real academic workloads.

## Failure response and remaining controls
- Network interruption: retain request ID for retry; old or expired claim rejected. Workers must isolate output by revision/task/lease and stop when renewal fails. Authenticated transport and enforced worker-side shutdown still require implementation and tests.
- Coordinator process crash: SQLite rolls back uncommitted transactions; reopen same config and private local DB. Do not start a second independent coordinator. Disk/host loss requires verified off-host backup and restoration rehearsal; not yet implemented.
- Missing/corrupted evidence: stop acceptance and final audit; recover only verified bytes, never invent PASS. Store actual source/media hash with evidence and separately review educational meaning.
- Database full, filesystem failure or persistent contention: abort transaction, stop new dispatch; diagnose disk capacity/locks, preserve existing evidence and resume only after verification. Real ENOSPC and network tests still pending.
- Budget/deadline: coordinator-owned deadline and reserve cannot be changed by worker requests. A software stop is not a provider billing cap; confirm actual all-inclusive rates, external teardown/checkpoint and explicit owner approval.
- Credentials and access: use private authenticated transport and external secrets, no public API or secrets in Git. Unauthorized roles are rejected by the module but end-to-end authentication is not yet verified.
- Reconcile current main before execution; do not merge or publish. NO-GO until the remaining preflight gates have evidence and the owner explicitly approves.

## Additional failure hardening
Verify all completed ancestors' actual evidence on dependent dispatch, submission, review and claim replay, deduplicating repeated digests per transaction. A lost ancestor blocks dependent work without consuming an attempt. A replayed submission/review must recheck the evidence; a heartbeat replay returns the current lease and rejects expiry. Five additional Node 22.16.0 local tests pass in academic-coordinator-hardening.test.mjs. Run this suite alongside the existing three suites. Measure verification overhead on representative workloads before rental; a large graph can increase lock duration. Do not retry integrity failures blindly.

### Incident playbook before any rental
- **Worker unreachable or lease expired:** stop local child processes on renewal loss, isolate output by lease token, require operator verification that the previous process stopped before a no-output recovery. Fencing alone prevents stale commits, not duplicate CPU work. This worker-side termination and authenticated transport are pending.
- **Lost or corrupt coordinator host/disk:** quiesce workers, obtain a consistent SQLite backup outside the host, verify checksum, revision and all evidence, rehearse restoring on an isolated copy. Never overwrite newer state with an old backup or start two coordinators. Backup/restore rehearsal is pending.
- **Disk full/slow locks:** check free space, estimate worst-case report volume and retry queue, stop new dispatch on persistent SQLite failures; do not delete evidence to regain space without verified backup. Test ENOSPC and sustained contention before rental.
- **Rate limit, broken source, incompatible codec/browser:** classify transient versus permanent, bounded retries with backoff, separate blocked work and continue independent tasks, capture exact source/asset and error. Verify actual dependencies and benchmark with representative data before renting.
- **Budget/deadline:** confirm final provider invoice rates, reserve export and teardown time, stop dispatch before deadline and verify resources removed after explicit authorization. Never treat calculated budget as a provider-enforced cap.
- **Source revision changes:** freeze the approved snapshot, reject mismatched config, review main divergence and revalidate affected evidence before a new candidate. Never auto-merge or publish.
No claim of zero future delays. Existing NO-GO gate remains in force.
