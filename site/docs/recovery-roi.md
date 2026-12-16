# Πακέτο επαναφοράς Ροής ΕΚΑΒ Σπουδή

Σκοπός: αν πέσει το live, το GitHub ή η ομάδα Telegram, η Ροή να ξαναστηθεί σε λίγη ώρα με την ίδια μορφή. Το πακέτο δεν περιέχει μυστικά· μόνο ονόματα secrets.

## Τι περιλαμβάνει

- Live Ροή: https://6d9757cmp5-creator.github.io/diasostiki-spoudi/#enimerosi
- Αποθετήριο: https://github.com/6d9757cmp5-creator/diasostiki-spoudi
- Τελικό σχέδιο: `site/docs/enimerosi.md`
- Δεδομένα Ροής: `site/content/enimerosi/posts.json`
- Λογική: `site/app/home/enimerosi-core.mjs`
- Οθόνη: `site/app/home/enimerosi.mjs`, `site/styles/home-enimerosi.css`
- Δοκιμές: `site/app/home/enimerosi.test.mjs`
- Telegram poster: `site/tools/telegram/post.mjs`
- Telegram οδηγός: `site/tools/telegram/README.md`
- Telegram workflow: `.github/workflows/telegram-updates.yml`
- Κατάσταση αποστολών: `site/tools/telegram/enimerosi-state.json`

## Σειρά επαναφοράς

1. GitHub: άνοιξε το αποθετήριο. Αν λείπει, ξαναφτιάξε το από αντίγραφο του φακέλου `site/` και του `.github/` και ανέβασε σε branch, PR, έλεγχοι, merge.
2. Live: GitHub Settings → Pages → πηγή το branch `main` όπως πριν. Περίμενε deploy και άνοιξε το live με `#enimerosi`.
3. Έλεγχος Ροής: κάρτα με εικονίδιο αριστερά, θέμα, τίτλος, σύνοψη, πηγή, εικόνα όπου χρειάζεται, καρδιά χωρίς αριθμό, «Πάμε», κοινοποίηση, μικρή ημερομηνία. Φίλτρα 6 ομάδων, αναζήτηση, μενού Τώρα/Σημαντικά/Ροή/Επόμενα/Καιρός. Κινητό: ενότητες+μενού+αναζήτηση μόνο στην πλήρη Ροή.
4. Καιρός: προσωπική κάρτα. Άδεια τοποθεσίας μόνο με πάτημα· ναι = αυτόματα την επόμενη, όχι = ξαναρωτά την επόμενη φορά.
5. Telegram ομάδα: supergroup με topics ενεργά. Topics: Ενημέρωση, Ανακοινώσεις, Καθημερινή Πρόκληση, Απορίες, Γενικά. Bot admin με δικαίωμα διαχείρισης topics και καρφιτσώματος.
6. Bot: από BotFather πάρε νέο token αν χάθηκε. Μην το γράψεις σε αρχείο. Βάλε μόνο στα GitHub Actions secrets τα ονόματα: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_TOPICS`, `TELEGRAM_WEBHOOK_SECRET`, `EKAB_TELEGRAM_WEBHOOK_URL`.
7. Στήσιμο Telegram: Actions → Telegram channel → Run workflow → mode `setup`, dry run πρώτα, μετά κανονικά. Το setup φτιάχνει topics, περιγραφές, εντολές και webhook.
8. Έλεγχος Telegram: Run workflow mode `enimerosi` dry run και mode `enimerosi-digest` dry run. Σημαντικά φεύγουν αμέσως· τα υπόλοιπα σύνοψη 10:00 και 21:30, σημαντικά ξανά «Έκτακτα», καρφίτσωμα μόνο έκτακτο, ώρα Αθήνας, ίδια μορφή κάρτας.
9. Διπλές αποστολές: κράτα το `enimerosi-state.json`. Αν χαθεί, πρώτα dry run· μην στείλεις κανονικά πριν ελεγχθεί τι θεωρείται ήδη σταλμένο.

## Εντολές bot

`/app`, `/oros`, `/quiz`, `/exams`, `/site`, `/ask`, `/lathos`, `/help`, `/myid`, `/start`, `/nea`, `/ektakta`, `/thema` (13 ακριβώς, με αυτή τη σειρά) — ορίζονται στο `BOT_COMMANDS` του `post.mjs` και μπαίνουν με mode `setup`.

## Κανόνες που δεν αλλάζουν

- Παλιές αναρτήσεις μένουν.
- Like ομαδικά, αριθμός δεν εμφανίζεται.
- 89 θέματα, 6 ομάδες οθόνης.
- README άθικτο.
- Κανένα μυστικό σε docs, PR ή μηνύματα· μόνο ονόματα secrets.
