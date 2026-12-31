# Ποιος γράφει και ποιος διαβάζει κάθε κλειδί αποθήκευσης (0.3)

Έλεγχος κώδικα στις 22/12/2026. Η απογραφή συνδυάζει τις υπάρχουσες αναφορές με νέα σάρωση κλήσεων `localStorage`/`sessionStorage` και των βοηθητικών `store`/`storage`, καθώς και χειροκίνητο έλεγχο σταθερών και δυναμικών κλειδιών. Οι δυναμικές οικογένειες εμφανίζονται ως πρόθεμα. Το `—` σημαίνει ότι δεν εντοπίστηκε χρήση αυτής της κατηγορίας στην απογραφή, όχι απόδειξη ανυπαρξίας.

**Υπεύθυνος** είναι το ένα αρχείο που διατηρεί το συμβόλαιο δεδομένων του κλειδιού και ελέγχει τις μελλοντικές αλλαγές του. Οι άλλες διαδρομές εγγραφής, όπως εισαγωγή αντιγράφου και εφαρμογή συγχρονισμού, παραμένουν καταγεγραμμένες. Αλλαγή σχήματος περνά από τον υπεύθυνο και από τον συνθετικό χρήστη του βήματος 0.2.

Στο ΣΑΕΚ 08 οι δύο επιπλέον παράγραφοι της βασικής εξήγησης χρησιμοποιούν τα αναγνωριστικά `material-69` και `material-70` μέσα στο ίδιο κεφάλαιο. Τα παλαιότερα σημεία σημειώσεων και αναφορών κρατούν την αρίθμησή τους. Το `ekab.place.v1` αναγνωρίζει την προσθήκη του ζεύγους από τη θέση και το πλήθος των παραγράφων, χωρίς αποθήκευση του κειμένου.

| Κλειδί / οικογένεια | Γράφουν | Διαβάζουν | Σβήνουν | Υπεύθυνος |
|---|---|---|---|---|
| `ekab-eoppep-official-v15` | `app/account/account-ui.js`, `services/notes/notes-panel.js`, `services/sync/sync-local.js`, `app/exams/app.js`, `services/notes/notes-delete.js` | `app/progress/progress-v6.mjs`, `app/progress/progress.js`, `atla/student/profile.mjs`, `mentor/core/legacy-readonly.mjs`, `ui-components/notification-center.js`, `app/exams/eoppep-hub.js`, `app/progress/overall-result.mjs`, `services/sync/sync-local.js` | `app/home/home-progress-panel.js` | `app/exams/app.js` |
| `ekab-radio-launcher-position-v1` | Παλιό κλειδί θέσης, παραμένει ανενεργό στη συσκευή | — | — | — |
| `ekab-saek-read-v1` | `app/study/reader.js` | `app/study/reader.js` | — | `app/study/reader.js` |
| `ekab-verified-stats-v1` | `app/exams/practice-additional.js` | `app/exams/practice-additional.js` | — | `app/exams/practice-additional.js` |
| `ekab.account.session-hint` | `app/account/account-ui.js` | `app/home/site-rating.mjs`, `app/account/account-ui.js` | — | `app/account/account-ui.js` |
| `ekab.activity.v1.` | `services/sync/sync-local.js`, `app/progress/activity-time.js` | `app/progress/activity-time.js`, `services/sync/sync-local.js` | `services/sync/sync-local.js` | `app/progress/activity-time.js` |
| `ekab.ai.done.v1` | `app/exams/app.js`, `app/exams/saek-exams.js`, `app/ui/shell.js` | `app/exams/app.js`, `app/exams/saek-exams.js`, `app/ui/shell.js` | `app/exams/app.js`, `app/exams/saek-exams.js`, `app/ui/shell.js` | `app/ui/shell.js` |
| `ekab.ai.drain.lock` | `app/ui/shell.js` | `app/ui/shell.js` | `app/ui/shell.js` | `app/ui/shell.js` |
| `ekab.ai.grades.v1` | `app/grading/ai-grading-client.js` | `app/grading/ai-grading-client.js` | — | `app/grading/ai-grading-client.js` |
| `ekab.ai.queue.v1` | `app/grading/ai-grading-client.js` | `app/ui/shell.js`, `app/grading/ai-grading-client.js` | — | `app/grading/ai-grading-client.js` |
| `ekab.algorithms.tab.v1` | `tools/algorithms/app.mjs` | `tools/algorithms/app.mjs` | — | `tools/algorithms/app.mjs` |
| `ekab.analytics.consent` | `services/analytics/analytics.mjs` | `services/analytics/analytics.mjs` | `services/analytics/analytics.mjs` | `services/analytics/analytics.mjs` |
| `ekab.assignment.v1` | `app/exams/assignment.mjs` | `app/exams/assignment.mjs` | — | `app/exams/assignment.mjs` |
| `ekab.beta.last` | — | `pages/source/home/index.html` | — | `pages/source/home/index.html` |
| `ekab.board.v1` | `services/community/community.mjs` | — | `services/community/community.mjs` | `services/community/community.mjs` |
| `ekab.cases.session.v1` (sessionStorage, μόνο στην ίδια καρτέλα και στο ίδιο πλαίσιο μελέτης) | `app/exams/case-session.mjs` | `app/exams/case-engine.mjs`, `app/ui/section-start.mjs` | — | `app/exams/case-session.mjs`, `app/study/standard-attempt.mjs` |
| `ekab.activity.v1.<device>.gs.study`, `.gs.exam` (μόνο στη συσκευή) | `app/progress/activity-time.js` | `app/progress/learning-record.mjs` | — | — |
| `ekab.activity.v1.<device>.<subject>.case`, `.review` (τοπική ανάλυση, οι χρόνοι περιλαμβάνονται σε exam και study) | `app/progress/activity-time.js` | `app/progress/learning-record.mjs` | — | — |
| `ekab.cases.v1` | `app/exams/case-engine.mjs` | `app/exams/case-engine.mjs` | — | `app/exams/case-engine.mjs` |
| `ekab.cert.login.v1` (sessionStorage, πάροχος, κωδικός σελίδας ή αριθμοί μαθήματος και κεφαλαίου ΣΑΕΚ, ώρα εκκίνησης, έως 10 λεπτά. Καθαρίζεται και κατά την επιστροφή στην εφαρμογή μετά από ακύρωση) | app/account/certificate-return.mjs | app/account/certificate-return.mjs | app/account/certificate-return.mjs | app/account/certificate-return.mjs |
| `ekab.certname.v1` | `app/progress/certificate.mjs` | `app/progress/certificate.mjs` | — | `app/progress/certificate.mjs` |
| `ekab.enimerosi.device.v1` | `app/home/enimerosi.mjs` | `app/home/enimerosi.mjs` | — | `app/home/enimerosi.mjs` |
| `ekab.enimerosi.liked.v1` | `app/home/enimerosi.mjs` | `app/home/enimerosi.mjs` | — | `app/home/enimerosi.mjs` |
| `ekab.enimerosi.seen.v2` | `app/ui/news-dot.mjs` | `app/ui/news-dot.mjs` | — | `app/ui/news-dot.mjs` |
| `ekab.eoppep.session.v1` | `app/exams/app.js` | `app/exams/app.js` | `app/exams/app.js` | `app/exams/app.js` |
| `ekab.examsim.` | — | `tools/exam-sim/app.mjs` | — | `tools/exam-sim/app.mjs` |
| `ekab.examsim.history.v1` | `tools/exam-sim/history.mjs` | `tools/exam-sim/history.mjs` | — | `tools/exam-sim/history.mjs` |
| `ekab.examsim.practical.v1` | `tools/exam-sim/practical.mjs` | `tools/exam-sim/practical.mjs` | `tools/exam-sim/practical.mjs` | `tools/exam-sim/practical.mjs` |
| `ekab.feedback.week.v1` | — | `services/report/weekly.mjs` | — | `services/report/weekly.mjs` |
| `ekab.groups.v1` | `services/community/community.mjs` | — | — | `services/community/community.mjs` |
| `ekab.gs.answers.v1` | — | `pages/source/study/global-standard.html` | — | `pages/source/study/global-standard.html` |
| `ekab.gs.master` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` |
| `ekab.study.reading.v1` (sessionStorage, έως 6 θέσεις στην ίδια καρτέλα για 2 ώρες, με αναγνωριστικό παραγράφου και κατάσταση υποενοτήτων) | `app/study/study-reading.mjs` | `app/study/study-reading.mjs` | — | `app/study/standard-attempt.mjs` |
| `ekab.gs.attempt.v1.<set>` (sessionStorage, πρόχειρη απάντηση στην ίδια καρτέλα, επαναφορά έως 12 ώρες) | `app/study/standard-attempt.mjs` | `app/study/standard-attempt.mjs` | — | `app/study/standard-attempt.mjs` |
| `ekab.gs.context.v1` (τυχαία τιμή που αλλάζει στη σύνδεση, αποσύνδεση και πλήρη μηδενισμό) | `app/study/standard-attempt.mjs` | `app/study/standard-attempt.mjs` | — | `app/account/account-ui.js` |
| `ekab.gs.scores.v1` | `pages/source/study/global-standard.html` | `app/progress/overall-result.mjs` | — | `pages/source/study/global-standard.html` |
| `ekab.gs.skills.v1` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` |
| `ekab.gs.unlocked` | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` | — | `pages/source/study/global-standard.html` |
| `ekab.home.events.v1` | `app/home/home-tools.js` | — | — | `app/home/home-tools.js` |
| `ekab.home.quiz.v1` | `app/home/home-tools.js` | — | — | `app/home/home-tools.js` |
| `ekab.home.widgets.v1` | `app/home/home-widgets.js` | — | — | `app/home/home-widgets.js` |
| `ekab.keep-progress.v1` | `app/study/keep-progress.mjs` | — | — | `app/study/keep-progress.mjs` |
| `ekab.lab.intro.` | `tools/lab-guide.mjs` | `tools/lab-guide.mjs` | — | `tools/lab-guide.mjs` |
| `ekab.labs.v1` | `tools/skills-lab/app.mjs` | `tools/lab-guide.mjs`, `tools/skills-lab/app.mjs` | — | `tools/skills-lab/app.mjs` |
| `ekab.learning-goal.v1` | `app/study/learning-surface.mjs` | `app/study/learning-surface.mjs` | — | `app/study/learning-surface.mjs` |
| `ekab.mentor.chat.v1` | `atla/student/memory.mjs` | `atla/student/memory.mjs` | `atla/student/memory.mjs` | `atla/student/memory.mjs` |
| `ekab.mentor.ecg-practice.v1` | `tools/ecg-lab/core/ecg-practice.mjs` | `tools/ecg-lab/core/ecg-practice.mjs` | `tools/ecg-lab/core/ecg-practice.mjs` | `tools/ecg-lab/core/ecg-practice.mjs` |
| `ekab.mentor.guest-tab.v1` | `mentor/core/identity.mjs` | — | — | `mentor/core/identity.mjs` |
| `ekab.mentor.learning.v1` | `atla/student/memory.mjs` | `atla/student/memory.mjs` | — | `atla/student/memory.mjs` |
| `ekab.mentor.next-library-v1` | — | `atla/student/practice.mjs` | — | `atla/student/practice.mjs` |
| `ekab.mentor.next-v1` | — | `atla/student/practice.mjs` | — | `atla/student/practice.mjs` |
| `ekab.mentor.preferences.v1` | `mentor/core/study-goals.mjs` | `mentor/core/study-goals.mjs` | — | `mentor/core/study-goals.mjs` |
| `ekab.mobile.low-data.v1` | — | `app/ui/mobile-experience.js` | — | `app/ui/mobile-experience.js` |
| `ekab.motion.v1` | `app/ui/shell.js` | `app/ui/shell.js` | — | `app/ui/shell.js` |
| `ekab.notes.fab.hidden.v1` | `services/notes/notes-position.js` | `services/notes/notes-position.js` | `services/notes/notes-position.js` | `services/notes/notes-position.js` |
| `ekab.onboarding.seen.v1` | `app/home/ekab-first-run.js`, `app/ui/ui-guide.js` | `app/home/ekab-first-run.js`, `app/ui/ui-guide.js` | — | `app/home/ekab-first-run.js` |
| `ekab.pdf.page.` | `services/sync/sync-local.js`, `tools/pdf-library/app/pdf-library.js` | `tools/pdf-library/app/pdf-library.js`, `services/sync/sync-local.js` | `services/sync/sync-local.js` | `tools/pdf-library/app/pdf-library.js` |
| `ekab.pentalepto.live.v1` | `pages/source/study/pentalepto.html` | `pages/source/study/pentalepto.html` | `pages/source/study/pentalepto.html` | `pages/source/study/pentalepto.html` |
| `ekab.pentalepto.v1` | `app/exams/saek-exams.js`, `app/study/lesson-quiz.mjs`, `pages/source/study/pentalepto.html` | `app/exams/saek-exams.js`, `app/study/lesson-quiz.mjs`, `pages/source/study/pentalepto.html` | — | `app/exams/saek-exams.js` |
| `ekab.note-return.v1` (μόνο στην καρτέλα, ισχύει για μία μετάβαση έως 60 δευτερόλεπτα, χωρίς κείμενο σημείωσης) | `app/study/note-return.mjs` | `app/progress/my-notes.mjs` | — | `app/study/note-return.mjs` |
| `ekab.personal-notes.v1` | `services/notes/notes-store.js` | `app/progress/progress.js`, `services/notes/notes-store.js` | `services/notes/notes-store.js` | `services/notes/notes-store.js` |
| `ekab.pharma.round.v1.quiz`, `ekab.pharma.round.v1.cases` | `tools/pharmacology/farmaka-round.js` | ίδια καρτέλα, έως 12 ώρες, κωδικοί ερωτήσεων και αριθμοί επιλογών | — | νέα επίσκεψη ή αλλαγή λογαριασμού |
| `ekab.pharma.adaptive.v1` | `tools/pharmacology/farmaka-cases.js` | `tools/pharmacology/farmaka-cases.js` | — | `tools/pharmacology/farmaka-cases.js` |
| `ekab.place.v1` | `app/ui/resume-place.mjs` | `app/ui/resume-place.mjs` | — | `app/ui/resume-place.mjs` |
| `ekab.placement.v1` (ΣΑΕΚ και ΕΟΠΠΕΠ, τρέχουσα και δεύτερη διαδρομή `alternate`, τοπικά) | `pages/source/study/placement.html` | `services/study-plan/placement.mjs`, `pages/source/home/index.html`, `pages/source/study/study.html` | `app/account/account-ui.js` ανά διαδρομή ή συνολικά | `pages/source/study/placement.html` |
| `ekab.practice.tab` | `pages/source/practice/practice.html` | `pages/source/practice/practice.html` | — | `pages/source/practice/practice.html` |
| `ekab.practicelog.v1` | `app/exams/practice-log.mjs` | `app/exams/practice-log.mjs` | — | `app/exams/practice-log.mjs` |
| `ekab.quick-access.pins.v1` | `app/ui/quick-access.js` | `app/ui/quick-access.js` | — | `app/ui/quick-access.js` |
| `ekab.quick-access.visits.v1` | `app/ui/quick-access.js` | `app/ui/quick-access.js` | — | `app/ui/quick-access.js` |
| `ekab.radio.live` | `app/radio/radio-channels.js` | `app/radio/radio-channels.js` | `app/radio/radio-channels.js` | `app/radio/radio-channels.js` |
| `ekab.reminder.v1` | — | — | `services/community/community.mjs` | `services/community/community.mjs` |
| `ekab.return-to-lesson.v1` | `app/ui/return-chip.mjs` | `app/ui/return-chip.mjs` | `app/ui/return-chip.mjs` | `app/ui/return-chip.mjs` |
| `ekab.saek.exams.v1` | `app/exams/saek-exams.js`, `services/sync/sync-local.js` | `app/progress/progress-v6.mjs`, `atla/student/profile.mjs`, `pages/source/home/index.html`, `services/learning-model/next-best.mjs`, `services/sync/sync-local.js` | `services/sync/sync-local.js` | `app/exams/saek-exams.js` |
| `ekab.saek.hub.semester.v1` | `app/exams/saek-hub.js` | `app/exams/saek-hub.js` | — | `app/exams/saek-hub.js` |
| `ekab.saek.lastchapter.` | `services/sync/sync-local.js` | `app/study/study-resume.js`, `services/sync/sync-local.js` | `services/sync/sync-local.js` | `app/study/study-resume.js` |
| `ekab.saek.lastchapter.01` | `pages/source/saek/saek-course-01.html` | `pages/source/saek/saek-course-01.html` | — | `pages/source/saek/saek-course-01.html` |
| `ekab.saek.lastchapter.02` | `pages/source/saek/saek-course-02.html` | `pages/source/saek/saek-course-02.html` | — | `pages/source/saek/saek-course-02.html` |
| `ekab.saek.lastchapter.03` | `pages/source/saek/saek-course-03.html` | `pages/source/saek/saek-course-03.html` | — | `pages/source/saek/saek-course-03.html` |
| `ekab.saek.lastchapter.04` | `pages/source/saek/saek-course-04.html` | `pages/source/saek/saek-course-04.html` | — | `pages/source/saek/saek-course-04.html` |
| `ekab.saek.lastchapter.05` | `pages/source/saek/saek-course-05.html` | `pages/source/saek/saek-course-05.html` | — | `pages/source/saek/saek-course-05.html` |
| `ekab.saek.lastchapter.06` | `pages/source/saek/saek-course-06.html` | `pages/source/saek/saek-course-06.html` | — | `pages/source/saek/saek-course-06.html` |
| `ekab.saek.lastchapter.07` | `pages/source/saek/saek-course-07.html` | `pages/source/saek/saek-course-07.html` | — | `pages/source/saek/saek-course-07.html` |
| `ekab.saek.lastchapter.08` | `pages/source/saek/saek-course-08.html` | `pages/source/saek/saek-course-08.html` | — | `pages/source/saek/saek-course-08.html` |
| `ekab.saek.lastchapter.09` | `pages/source/saek/saek-course-09.html` | `pages/source/saek/saek-course-09.html` | — | `pages/source/saek/saek-course-09.html` |
| `ekab.saek.lastchapter.10` | `pages/source/saek/saek-course-10.html` | `pages/source/saek/saek-course-10.html` | — | `pages/source/saek/saek-course-10.html` |
| `ekab.saek.lastchapter.11` | `pages/source/saek/saek-course-11.html` | `pages/source/saek/saek-course-11.html` | — | `pages/source/saek/saek-course-11.html` |
| `ekab.saek.lastchapter.12` | `pages/source/saek/saek-course-12.html` | `pages/source/saek/saek-course-12.html` | — | `pages/source/saek/saek-course-12.html` |
| `ekab.saek.lastchapter.13` | `pages/source/saek/saek-course-13.html` | `pages/source/saek/saek-course-13.html` | — | `pages/source/saek/saek-course-13.html` |
| `ekab.saek.lastchapter.14` | `pages/source/saek/saek-course-14.html` | `pages/source/saek/saek-course-14.html` | — | `pages/source/saek/saek-course-14.html` |
| `ekab.saek.lastchapter.15` | `pages/source/saek/saek-course-15.html` | `pages/source/saek/saek-course-15.html` | — | `pages/source/saek/saek-course-15.html` |
| `ekab.saek.lastchapter.16` | `pages/source/saek/saek-course-16.html` | `pages/source/saek/saek-course-16.html` | — | `pages/source/saek/saek-course-16.html` |
| `ekab.saek.lastchapter.17` | `pages/source/saek/saek-course-17.html` | `pages/source/saek/saek-course-17.html` | — | `pages/source/saek/saek-course-17.html` |
| `ekab.saek.lastchapter.18` | `pages/source/saek/saek-course-18.html` | `pages/source/saek/saek-course-18.html` | — | `pages/source/saek/saek-course-18.html` |
| `ekab.saek.lastchapter.19` | `pages/source/saek/saek-course-19.html` | `pages/source/saek/saek-course-19.html` | — | `pages/source/saek/saek-course-19.html` |
| `ekab.saek.lastchapter.20` | `pages/source/saek/saek-course-20.html` | `pages/source/saek/saek-course-20.html` | — | `pages/source/saek/saek-course-20.html` |
| `ekab.saek.read.` | — | `services/recall/popup.mjs` | — | `services/recall/popup.mjs` |
| `ekab.saek.read.v1.` | `services/sync/sync-local.js`, `app/ui/shell.js` | `app/account/account-ui.js`, `app/exams/saek-hub.js`, `app/progress/progress.js`, `app/home/home-tools.js`, `app/home/home-widgets.js`, `app/ui/shell.js`, `services/sync/sync-local.js` | `services/sync/sync-local.js` | `app/ui/shell.js` |
| `ekab.practice.seminar.v1` (sessionStorage, θέση χωρίς απαντήσεις, για το ίδιο πλαίσιο μελέτης και την ίδια έκδοση μηδενισμού του σεμιναρίου) | `tools/seminars/seminar-prep.js` | `app/ui/section-start.mjs` | — | `app/ui/section-start.mjs`, `app/study/standard-attempt.mjs`, `app/account/account-ui.js` |
| `ekab.seminar-exam.v1` | `tools/seminars/seminar-exam.js` | `tools/seminars/seminar-exam.js` | — | `tools/seminars/seminar-exam.js` |
| `ekab.seminar-prep.local.v1` | `app/account/account-ui.js`, `app/seminars/seminar-prep.js`, `app/seminars/seminar-sync.js`, `tools/seminars/seminar-prep.js`, `services/notes/notes-delete.js` | `services/notes/notes-delete.js`, `tools/seminars/seminar-prep.js`, `app/account/account-ui.js`, `app/seminars/seminar-prep.js`, `app/seminars/seminar-sync.js` | `app/account/account-ui.js`, `app/seminars/seminar-sync.js` | `app/seminars/seminar-sync.js` |
| `ekab.shift.geo` | `app/home/home-widgets.js`, `app/radio/shift-presence.js` | `app/radio/shift-presence.js` | — | `app/radio/shift-presence.js` |
| `ekab.shift.id` | `app/radio/shift-presence.js` | `app/radio/shift-presence.js` | — | `app/radio/shift-presence.js` |
| `ekab.study.days.v1` | `app/ui/shell.js`, `app/ui/theme-init.js` | `app/ui/theme-init.js`, `app/ui/shell.js` | — | `app/ui/shell.js` |
| `ekab.study.exams.v1` | `services/study-plan/plan.mjs` | `app/progress/progress-v6.mjs` | — | `services/study-plan/plan.mjs` |
| `ekab.study.practical.v1` | — | `services/study-plan/page.mjs` | — | `services/study-plan/page.mjs` |
| `ekab.study.resume.dismissed.v1` | `app/study/study-resume.js` | — | — | `app/study/study-resume.js` |
| `ekab.study.resume.history.v1` | `app/study/study-resume.js` | — | — | `app/study/study-resume.js` |
| `ekab.study.resume.v1` | `app/ui/shell.js`, `app/study/study-resume.js` | `atla/student/profile.mjs`, `pages/source/home/index.html` | — | `app/ui/shell.js` |
| `ekab.study.tab` | `pages/source/study/study.html` | `pages/source/study/study.html` | — | `pages/source/study/study.html` |
| `ekab.studymap.sem` | `app/study/study-map-tabs.js` | `app/study/study-map-tabs.js` | — | `app/study/study-map-tabs.js` |
| `ekab.sync.device.v1` | `services/sync/cloud-sync.js` | `services/sync/cloud-sync.js` | — | `services/sync/cloud-sync.js` |
| `ekab.sync.owner.v1` | `services/sync/cloud-sync.js` | `services/sync/cloud-sync.js` | — | `services/sync/cloud-sync.js` |
| `ekab.text.v1` | `pages/source/account/progress.html`, `app/ui/shell.js` | `app/ui/shell.js`, `app/ui/theme-init.js`, `pages/source/account/progress.html` | — | `app/ui/shell.js` |
| `ekab.tg.miniapp.v1` | `app/ui/telegram-miniapp.js` | `app/ui/telegram-miniapp.js` | — | `app/ui/telegram-miniapp.js` |
| `ekab.theme.v1` | `app/ui/shell-compatibility.js`, `app/ui/shell.js`, `app/ui/updates.js`, `services/sync/sync-local.js` | `app/ui/telegram-miniapp.js`, `app/ui/theme-apply.js`, `app/ui/theme-init.js`, `tools/ecg-lab/monitor.html`, `services/sync/sync-local.js`, `app/ui/shell.js` | `services/sync/sync-local.js` | `app/ui/shell.js` |
| `ekab.tools.last.v1` | `app/ui/tool-stars.mjs` | `app/ui/tool-stars.mjs` | — | `app/ui/tool-stars.mjs` |
| `ekab.tools.starred.v1` | `app/ui/tool-stars.mjs` | `app/ui/tool-stars.mjs` | — | `app/ui/tool-stars.mjs` |
| `ekab.tour.seen.v1` | `app/ui/tour.mjs` | `app/ui/tour.mjs` | — | `app/ui/tour.mjs` |
| `ekab.ui.notifications.v1` | `ui-components/notification-center.js`, `app/ui/shell.js` | `app/ui/shell.js`, `ui-components/notification-center.js` | — | `ui-components/notification-center.js` |
| `ekab.written.v1` | `app/exams/old_type_written.js` | `app/exams/old_type_written.js` | — | `app/exams/old_type_written.js` |
| `ekab.you.pass.v1` | `app/progress/progress-v6.mjs` | `app/progress/progress-v6.mjs` | — | `app/progress/progress-v6.mjs` |

Σύνολο: **110 κλειδιά/οικογένειες browser storage**, με ακριβώς έναν ονομασμένο υπεύθυνο ανά γραμμή. Οι έξι οικογένειες που είχαν σημειωθεί με ⚠ (`ekab-eoppep-official-v15`, `ekab.ai.done.v1`, `ekab.pdf.page.`, `ekab.saek.exams.v1`, `ekab.shift.geo`, `ekab.theme.v1`) έχουν πλέον ρητή τεχνική ευθύνη. Ο πίνακας είναι απογραφή και κανόνας συντήρησης, όχι αλλαγή στη μορφή αποθήκευσης.

## IndexedDB

| Βάση | Χρήση | Υπεύθυνος |
|---|---|---|
| `ekab-personal-pdf-v1` | Προσωπικά PDF, object store `documents`· ανοίγουν `tools/pdf-library/app/pdf-library.js` και `services/sync/sync-local.js` | `tools/pdf-library/app/pdf-library.js` |
| `ekab-spoudi-private-backups` | Τοπικά αντίγραφα προόδου, object store `snapshots` | `app/progress/progress.js` |
| `ekab-cloud-sync-v1` | Κατάσταση και αντίγραφα συγχρονισμού, object stores `state`, `backups` | `services/sync/sync-local.js` |

## Ονόματα που είχαν καταγραφεί λανθασμένα ως κλειδιά

`ekab-ai-queue` είναι Background Sync tag· `ekab-all-progress-v22` είναι σχήμα αρχείου αντιγράφου· `ekab-is-dragging` και `ekab-notice-center-ready` είναι CSS classes· `ekab:cloud-applied`, `ekab:home-ready` και `ekab:labs` είναι συμβάντα· `ekabNotesEditStatus` είναι DOM ID· `spoudi-tests` είναι όνομα έργου Hetzner. Αυτά δεν είναι κλειδιά browser storage.

Η σάρωση είναι στατική και δεν εκτελεί όλες τις οθόνες. Οι λειτουργικές ροές και η απουσία απώλειας προόδου επαληθεύονται στα επόμενα βήματα με τον δοκιμαστικό χρήστη.

Στο `ekab.pentalepto.v1` το αναγνωριστικό `saek-10-7-check-1` αντιστοιχεί στην πρώτη ερώτηση αυτοελέγχου του 10/7. Η εγγραφή κεφαλαίου `saek-10-7` παραμένει χωριστή. Στο `ekab.pentalepto.live.v1` το `promptEdition` διατηρεί τη διατύπωση του γύρου. Τιμή 0 σημαίνει αρχική ερώτηση, 1 σημαίνει νέες εκφωνήσεις μόνο για το 10/7 και 2 περιλαμβάνει επιπλέον τα 11 κεφάλαια του 08. Η έκδοση 3 προσθέτει τις εκφωνήσεις των Αγγλικών στα 06 και 11. Η έκδοση 4 προσθέτει τις εκφωνήσεις της Επικοινωνίας στο 07. Η έκδοση 5 προσθέτει τις εκφωνήσεις για τον επαγγελματικό ρόλο του διασώστη στο 03 και τη λήψη επείγουσας κλήσης στο 13. Η έκδοση 6 προσθέτει τις εκφωνήσεις για το όχημα και τη διακομιδή στο 09. Η έκδοση 7 προσθέτει την Ανατομία (01) και τις Βασικές Αρχές Δημόσιας Υγείας (04). Η έκδοση 8 προσθέτει τη Φυσιολογία (02) και την Εισαγωγή στην Προνοσοκομειακή Εκτίμηση (05). Η έκδοση 9 συμπληρώνει το μάθημα 10 με 96 εκφωνήσεις σε 16 κεφάλαια. Οι έξι εκφωνήσεις του 10/7 παραμένουν διαθέσιμες από την έκδοση 1. Η έκδοση 10 προσθέτει τις εκφωνήσεις των μαθημάτων 12 και 14. Η έκδοση 11 προσθέτει τις εκφωνήσεις των μαθημάτων 15 έως 20. Σε παλιότερη εγγραφή χωρίς αυτό το πεδίο, το `newPrompts` διακρίνει την έκδοση 1 από την 0. Οι εγγραφές δεν περιέχουν κείμενο ερωτήσεων ή απαντήσεων.

### Φαρμακολογία · θέση στον κατάλογο
Το `ekab.pharma.reader.v1` στο sessionStorage κρατά ανά καρτέλα την τελευταία αναζήτηση με αποτελέσματα, τα φίλτρα, κωδικούς ανοιχτών καρτών, δείκτες ενοτήτων και θέση ανάγνωσης. Χρησιμοποιείται σε επαναφόρτωση ή επιστροφή στην ίδια εγγραφή ιστορικού για έως 12 ώρες. Καθαρίζεται όταν αλλάζει ο χρήστης. Δεν αποστέλλεται στον διακομιστή.

### Εργαστήρια δεξιοτήτων
Το `ekab.skills.draft.v1.<lab>` στο sessionStorage διατηρεί την τελευταία υποενότητα ανά εργαστήριο για επαναφορά στην ίδια καρτέλα έως 12 ώρες. Αποθηκεύονται κωδικοί ασκήσεων, επιλογές, αριθμητικές απαντήσεις, θέσεις, σειρά βημάτων και προσωρινό σκορ. Η επαναφορά της εξήγησης δεν καταγράφει νέα προσπάθεια. Η αλλαγή χρήστη καθαρίζει το πρόχειρο.

### Ζωτικά σημεία και Παράδοση περιστατικού
Τα `ekab.lab.draft.v1.vitals` και `ekab.lab.draft.v1.handover` διατηρούν στο sessionStorage την τελευταία προσπάθεια για επιστροφή ή επαναφόρτωση μέσα σε 12 ώρες. Κρατούν αριθμητικές τιμές, επιλογές, βήματα, σειρά και προσωρινή επίδοση. Εξαιρείται το ελεύθερο κείμενο. Η αλλαγή χρήστη καθαρίζει την προσπάθεια.

### Θέση γραπτής απάντησης

`ekab.examsim.{saek,eoppep}.v1.positions` στο sessionStorage. Χρόνος έναρξης, αριθμός θέματος, όρια και φορά επιλογής, μήκος και θέση κύλισης. Δεν αντιγράφεται κείμενο. Αγνοείται σε νέα προσπάθεια και αφαιρείται στην παράδοση.

### Θέση μέσα στην εργασία

Το `ekab.assignment.v1.positions` στο sessionStorage κρατά για την ίδια καρτέλα τα όρια και τη φορά επιλογής, την κύλιση και το μήκος κάθε πεδίου, χωρίς αντίγραφο κειμένου. Ο τυχαίος αριθμός έκδοσης `revision` αλλάζει με κάθε αποθήκευση του τοπικού προχείρου. Οι θέσεις άλλης έκδοσης αγνοούνται. Με τη διαγραφή του προχείρου αφαιρούνται και οι θέσεις της καρτέλας. Αν το παλιό πρόχειρο δεν διαβάζεται, ο χρήστης μπορεί να κατεβάσει το αρχικό περιεχόμενο σε τοπικό αρχείο κειμένου και να επιβεβαιώσει ξεχωριστά την αντικατάστασή του.

Στο `ekab.cases.session.v1` η τελευταία προσπάθεια παραμένει στο αρχικό επίπεδο. Το προαιρετικό `other` περιέχει τις υπόλοιπες ημιτελείς προσπάθειες της καρτέλας. Κάθε εγγραφή κρατά κωδικό και έκδοση περιστατικού, αριθμούς ενεργειών, το τυχαίο πλαίσιο μελέτης και, αν χρειάζεται, ένδειξη παύσης. Η συνέχεια ανασυνθέτει την άσκηση από τα δημοσιευμένα δεδομένα. Η ολοκλήρωση αφαιρεί μόνο τη συγκεκριμένη διαδρομή. Η αλλαγή πλαισίου ακυρώνει ολόκληρη την εγγραφή.
