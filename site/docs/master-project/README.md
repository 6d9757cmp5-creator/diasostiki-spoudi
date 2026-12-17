# ΕΚΑΒ Σπουδή — Ενιαίο Master Project

Κατάσταση: τοπικό preflight και additive implementation. Δεν είναι δημόσιος ισχυρισμός ακαδημαϊκού τίτλου, επίσημου αποτελέσματος ή κλινικής άδειας.

## 00. Κεντρικός στόχος και κανόνες έργου

Ένας κοινός, versioned learning kernel με τέσσερις χωριστές προβολές: ΣΑΕΚ, διαμορφωτική προετοιμασία ΕΟΠΠΕΠ, Σεμινάρια και Διεθνές πρότυπο. Κάθε προβολή κρατά δικό της owner, scope, progress και completion rule. Δεν διαγράφεται ιστορικό και δεν γίνεται σιωπηλή μεταγραφή εκδόσεων.

## 01. Υφιστάμενη LIVE/GitHub κατάσταση

Το repository είναι static Jekyll με πραγματικά filename routes και generated shell. Η απογραφή route γίνεται από `site/tools/ci/page-layout.mjs`. Η LIVE και το `main` δεν αλλάζουν από αυτό το preflight branch.

## 02. Master Blueprint λειτουργιών και εκπαίδευσης

Κάθε μονάδα ακολουθεί: στόχος → διδασκαλία → εξάσκηση → έλεγχος → feedback → evidence/progress → επόμενο βήμα/retry/retrieval. Ο learning kernel περιλαμβάνει outcomes, competencies, assessments, cases, εργαλεία, logbook, πηγές, δικαιώματα, εκδόσεις, migration και sync.

## 03. UI/UX Blueprint

Το `tokens.css` και το generated shell είναι η semantic βάση. Desktop/projector και mobile/tablet έχουν διαφορετικό layout. Κάθε route χρειάζεται explicit context, μία κύρια ενέργεια, ελληνικά states, keyboard/focus, 200% zoom, 320px και reduced-motion έλεγχο.

## 04. Διεθνές Πρότυπο και ακαδημαϊκή δομή

Το υπάρχον διεθνές dataset διατηρεί 6 επίπεδα, 34 μαθήματα και 7 exam configurations. Η ακαδημαϊκού τύπου δομή είναι εκπαιδευτική οργάνωση και όχι πανεπιστημιακός τίτλος. Κάθε αντιστοίχιση χρησιμοποιεί typed relation και named issuer/edition/jurisdiction όταν υπάρχει.

## 05. Τεχνική αρχιτεκτονική και υποδομή

Local-first persistence, authoritative writer ανά domain, versioned events, offline queue, conflict handling και tested restore. Η συμφωνημένη μελλοντική υποδομή είναι 3 × CPX32 στο HEL1, αλλά δεν γίνεται provisioning χωρίς τρέχουσα τιμή, budget check και ρητή έγκριση.

## 06. Deep Research, πηγές και επιστημονική επικύρωση

Πηγή και claim είναι διαφορετικά records. Κάθε high-risk claim απαιτεί locator, δικαιοδοσία, rights, owner, qualified reviewer, δεύτερο reviewer, review date και limitation. Τα heuristics/adaptive models δεν ονομάζονται ψυχομετρικά επικυρωμένα χωρίς πραγματικά pilot data.

## 07. Traceability 01 ↔ 02 ↔ κώδικας

Το [crosswalk.json](crosswalk.json) συνδέει canonical records με outcomes/projections. Το [validation-registry.json](validation-registry.json) κρατά source, claim, owner, reviewer, rights, status, version και limitation. Το [master-project-validate.mjs](../tools/ci/master-project-validate.mjs) ελέγχει schema, IDs, relations και completeness.

## 08. Implementation roadmap

1. Freeze και golden fixture.
2. Stable IDs, schema και migration map.
3. Persistence/sync/restore.
4. Πλήρες ΣΑΕΚ vertical slice.
5. ΕΟΠΠΕΠ, Σεμινάρια και Διεθνές πρότυπο.
6. Cases, ΗΚΓ, φάρμακα, ATMIST, logbook, supervisor και instructor read model.
7. Media/library, accessibility, research και integration.

## 09. Validation, QA, release και rollback

Release μόνο με schema-valid, μηδέν duplicate/broken mandatory refs, πλήρη source/reviewer coverage, accessibility, permissions, offline, migration, backup/restore, monitoring και rollback rehearsal. Rollback σημαίνει feature flag off, restore verified checkpoint, queue reconciliation και διατήρηση learner history.

## 10. Ανοιχτά θέματα και αποφάσεις

- Πλήρης outcome/competency/assessment crosswalk για όλα τα tracks.
- Εξωτερικοί clinical και academic reviewers.
- Research preregistration, ανώνυμο dataset και reproducible analysis.
- Windows-compatible runtime dependencies για OpenSSL/symlink tests.
- Τρέχουσα Hetzner τιμή και διαθεσιμότητα μόνο πριν από order.

## Έλεγχοι

```text
node site/tools/ci/master-project-validate.mjs site
node --test site/tools/ci/master-project-validate.test.mjs
```

Η ύπαρξη route ή κάρτας δεν θεωρείται ολοκλήρωση χωρίς persistence, states, permissions, evidence και acceptance test.
