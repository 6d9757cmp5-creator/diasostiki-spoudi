# Ποιος γράφει και ποιος διαβάζει κάθε κλειδί αποθήκευσης (0.3)

Αυτόματη καταγραφή από τον κώδικα (2026-12-19). Είναι πίνακας ελέγχου, όχι εγγύηση: δείχνει **ποια αρχεία αγγίζουν κάθε κλειδί**. Ένας υπεύθυνος ανά κλειδί = ένα αρχείο που γράφει. Όπου γράφουν περισσότερα από ένα αρχεία, το κλειδί σημειώνεται με ⚠ και περιμένει απόφαση για έναν υπεύθυνο. Δεν άλλαξε καμία αποθήκευση.

Κλειδιά που αφορούν πρόοδο και συγχρονίζονται (`ekab.saek.read.v1.*`, `ekab.saek.lastchapter.*`, `ekab.activity.v1.*`, `ekab.saek.exams.v1`, `ekab.pdf.page.*`, `ekab.theme.v1`) περνούν από `services/sync/sync-local.js`.

| Κλειδί | Γράφουν | Διαβάζουν | Σβήνουν | Υπεύθυνος |
|---|---|---|---|---|
| `ekab-ai-queue` | — | `app/grading/ai-grading-client.js` | — | — (μόνο ανάγνωση) |
| `ekab-all-progress-v22` | — | `app/progress/progress.js` | `app/progress/progress.js` | — (μόνο ανάγνωση) |
| `ekab-eoppep-official-v15` | `app/account/account-ui.js`, `services/notes/notes-panel.js` | `app/progress/progress-v6.mjs`, `app/progress/progress.js`, `atla/student/profile.mjs`, `mentor/core/legacy-readonly.mjs` (+4) | — | ⚠ να οριστεί |
| `ekab-is-dragging` | `services/notes/notes-panel.js` | — | `services/notes/notes-panel.js` | `services/notes/notes-panel.js` |
| `ekab-notice-center-ready` | — | `ui-components/notification-center.js` | — | — (μόνο ανάγνωση) |
| `ekab-personal-pdf-v1` | — | `services/sync/sync-local.js` | — | — (μόνο ανάγνωση) |
| `ekab-saek-read-v1` | — | `app/study/reader.js` | — | — (μόνο ανάγνωση) |
| `ekab-spoudi-private-backups` | — | `app/progress/progress.js` | — | — (μόνο ανάγνωση) |
| `ekab.account.session-hint` | `app/account/account-ui.js` | `app/home/site-rating.mjs` | — | `app/account/account-ui.js` |
| `ekab.activity.v1.` | `services/sync/sync-local.js` | — | — | `services/sync/sync-local.js` |
| `ekab.ai.done.v1` | `app/exams/app.js`, `app/exams/saek-exams.js`, `app/ui/shell.js` | — | `app/exams/app.js`, `app/exams/saek-exams.js`, `app/ui/shell.js` | ⚠ να οριστεί |
| `ekab.ai.drain.lock` | `app/ui/shell.js` | — | `app/ui/shell.js` | `app/ui/shell.js` |
| `ekab.ai.grades.v1` | — | `app/grading/ai-grading-client.js` | — | — (μόνο ανάγνωση) |
| `ekab.ai.queue.v1` | — | `app/ui/shell.js` | — | — (μόνο ανάγνωση) |
| `ekab.analytics.consent` | `services/analytics/analytics.mjs` | — | — | `services/analytics/analytics.mjs` |
| `ekab.beta.last` | — | `pages/source/home/index.html` | — | — (μόνο ανάγνωση) |
| `ekab.board.v1` | `services/community/community.mjs` | — | — | `services/community/community.mjs` |
| `ekab.examsim.` | — | `tools/exam-sim/app.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.examsim.history.v1` | — | `tools/exam-sim/app.mjs`, `tools/exam-sim/practical.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.examsim.practical.v1` | — | `tools/exam-sim/practical.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.feedback.week.v1` | — | `services/report/weekly.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.groups.v1` | `services/community/community.mjs` | — | — | `services/community/community.mjs` |
| `ekab.gs.answers.v1` | — | `pages/source/study/global-standard.html` | — | — (μόνο ανάγνωση) |
| `ekab.gs.master` | `pages/source/study/global-standard.html` | — | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` |
| `ekab.gs.skills.v1` | `pages/source/study/global-standard.html` | — | `pages/source/study/global-standard.html` | `pages/source/study/global-standard.html` |
| `ekab.gs.unlocked` | `pages/source/study/global-standard.html` | — | — | `pages/source/study/global-standard.html` |
| `ekab.home.quiz.v1` | `app/home/home-tools.js` | — | — | `app/home/home-tools.js` |
| `ekab.labs.v1` | — | `tools/lab-guide.mjs`, `tools/skills-lab/app.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.learning-goal.v1` | `app/study/learning-surface.mjs` | — | — | `app/study/learning-surface.mjs` |
| `ekab.mentor.guest-tab.v1` | `mentor/core/identity.mjs` | — | — | `mentor/core/identity.mjs` |
| `ekab.mentor.next-library-v1` | — | `atla/student/practice.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.mentor.next-v1` | — | `atla/student/practice.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.mobile.low-data.v1` | — | `app/ui/mobile-experience.js` | — | — (μόνο ανάγνωση) |
| `ekab.notes.fab.hidden.v1` | — | `services/notes/notes-position.js` | — | — (μόνο ανάγνωση) |
| `ekab.pdf.page.` | `services/sync/sync-local.js`, `tools/pdf-library/app/pdf-library.js` | — | — | ⚠ να οριστεί |
| `ekab.personal-notes.v1` | — | `app/progress/progress.js` | — | — (μόνο ανάγνωση) |
| `ekab.placement.v1` | `pages/source/study/placement.html` | `pages/source/home/index.html` | — | `pages/source/study/placement.html` |
| `ekab.practice.tab` | `pages/source/practice/practice.html` | — | — | `pages/source/practice/practice.html` |
| `ekab.saek.exams.v1` | `app/exams/saek-exams.js`, `services/sync/sync-local.js` | `app/progress/progress-v6.mjs`, `atla/student/profile.mjs`, `pages/source/home/index.html`, `services/learning-model/next-best.mjs` | `services/sync/sync-local.js` | ⚠ να οριστεί |
| `ekab.saek.hub.semester.v1` | — | `app/exams/saek-hub.js` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.` | `services/sync/sync-local.js` | — | — | `services/sync/sync-local.js` |
| `ekab.saek.lastchapter.01` | — | `pages/source/saek/saek-course-01.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.02` | — | `pages/source/saek/saek-course-02.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.03` | — | `pages/source/saek/saek-course-03.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.04` | — | `pages/source/saek/saek-course-04.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.05` | — | `pages/source/saek/saek-course-05.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.06` | — | `pages/source/saek/saek-course-06.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.07` | — | `pages/source/saek/saek-course-07.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.08` | — | `pages/source/saek/saek-course-08.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.09` | — | `pages/source/saek/saek-course-09.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.10` | — | `pages/source/saek/saek-course-10.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.11` | — | `pages/source/saek/saek-course-11.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.12` | — | `pages/source/saek/saek-course-12.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.13` | — | `pages/source/saek/saek-course-13.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.14` | — | `pages/source/saek/saek-course-14.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.15` | — | `pages/source/saek/saek-course-15.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.16` | — | `pages/source/saek/saek-course-16.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.17` | — | `pages/source/saek/saek-course-17.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.18` | — | `pages/source/saek/saek-course-18.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.19` | — | `pages/source/saek/saek-course-19.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.lastchapter.20` | — | `pages/source/saek/saek-course-20.html` | — | — (μόνο ανάγνωση) |
| `ekab.saek.read.` | — | `services/recall/popup.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.saek.read.v1.` | — | `app/account/account-ui.js`, `app/exams/saek-hub.js`, `app/progress/progress.js` | — | — (μόνο ανάγνωση) |
| `ekab.seminar-prep.local.v1` | `app/account/account-ui.js` | `services/notes/notes-delete.js`, `tools/seminars/seminar-prep.js` | `app/account/account-ui.js` | `app/account/account-ui.js` |
| `ekab.shift.geo` | `app/home/home-widgets.js`, `app/radio/shift-presence.js` | — | — | ⚠ να οριστεί |
| `ekab.shift.id` | `app/radio/shift-presence.js` | — | — | `app/radio/shift-presence.js` |
| `ekab.study.days.v1` | `app/ui/shell.js` | `app/ui/theme-init.js` | — | `app/ui/shell.js` |
| `ekab.study.exams.v1` | `services/study-plan/plan.mjs` | `app/progress/progress-v6.mjs` | — | `services/study-plan/plan.mjs` |
| `ekab.study.practical.v1` | — | `services/study-plan/page.mjs` | — | — (μόνο ανάγνωση) |
| `ekab.study.resume.v1` | `app/ui/shell.js` | `atla/student/profile.mjs`, `pages/source/home/index.html` | — | `app/ui/shell.js` |
| `ekab.study.tab` | `pages/source/study/study.html` | — | — | `pages/source/study/study.html` |
| `ekab.studymap.sem` | `app/study/study-map-tabs.js` | — | — | `app/study/study-map-tabs.js` |
| `ekab.sync.device.v1` | `services/sync/cloud-sync.js` | — | — | `services/sync/cloud-sync.js` |
| `ekab.sync.owner.v1` | `services/sync/cloud-sync.js` | — | — | `services/sync/cloud-sync.js` |
| `ekab.text.v1` | `pages/source/account/progress.html` | `app/ui/shell.js`, `app/ui/theme-init.js` | — | `pages/source/account/progress.html` |
| `ekab.tg.miniapp.v1` | — | `app/ui/telegram-miniapp.js` | — | — (μόνο ανάγνωση) |
| `ekab.theme.v1` | `app/ui/shell-compatibility.js`, `app/ui/shell.js`, `app/ui/updates.js`, `services/sync/sync-local.js` (+1) | `app/ui/telegram-miniapp.js`, `app/ui/theme-apply.js`, `app/ui/theme-init.js`, `tools/ecg-lab/monitor.html` | `services/sync/sync-local.js` | ⚠ να οριστεί |
| `ekab.ui.notifications.v1` | — | `app/ui/shell.js` | — | — (μόνο ανάγνωση) |
| `ekab.written.v1` | `app/exams/old_type_written.js` | — | — | `app/exams/old_type_written.js` |
| `ekab.you.pass.v1` | — | `app/progress/progress-v6.mjs` | — | — (μόνο ανάγνωση) |
| `ekab:cloud-applied` | — | `app/exams/saek-exams.js`, `app/home/home-activity.mjs`, `services/sync/sync-local.js` | — | — (μόνο ανάγνωση) |
| `ekab:home-ready` | — | `app/home/home-activity.mjs` | — | — (μόνο ανάγνωση) |
| `ekab:labs` | `tools/skills-lab/app.mjs` | — | — | `tools/skills-lab/app.mjs` |
| `ekabNotesEditStatus` | — | `services/notes/notes-panel.js` | — | — (μόνο ανάγνωση) |
| `spoudi-tests` | — | `workers/hetzner-guard/src/index.js` | — | — (μόνο ανάγνωση) |

Σύνολο: 85 κλειδιά, 6 με περισσότερους από έναν εγγραφείς (⚠).

Νέα κλειδιά της αναβάθμισης: `ekab.study.resume.v1` (A1, γράφει το `shell.js` όταν ανοίγει κεφάλαιο) και `ekab.placement.v1` (A4, γράφει μόνο η `placement.html`, διαβάζει η αρχική). Το πρόγραμμα μελέτης (A5) κρατά μέσα στην εγγραφή κάθε εξέτασης και τα `done0` και `postponed`.
