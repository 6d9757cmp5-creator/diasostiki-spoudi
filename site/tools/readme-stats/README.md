# Αριθμοί του README

Μετράει την ύλη και γράφει το `readme-stats.json`. Τα badges του README διαβάζουν το αρχείο από τη δημοσιευμένη σελίδα, άρα οι αριθμοί αλλάζουν μόνοι τους σε κάθε δημοσίευση.

- **Χρήση:** `node site/tools/readme-stats/build-stats.mjs > readme-stats.json` (τυπώνει τους αριθμούς· δεν δέχεται διαδρομή).
- **Δεδομένα:** μόνο ανάγνωση από `site/content/eoppep`, `site/content/saek`, `site/content/glossary` και τις πηγαίες σελίδες.
- **Δημοσίευση:** το workflow «Publish site» γράφει το αρχείο στη ρίζα του site.
- **Έλεγχος:** `node --test site/tools/readme-stats/build-stats.test.mjs`.
- **Δεν ανήκει εδώ:** οτιδήποτε αλλάζει την ύλη.

## Ερώτηση της ημέρας

`build-qotd.mjs` φτιάχνει την κάρτα SVG του README με την ίδια ερώτηση που στέλνει το Telegram εκείνη τη μέρα (`quizPool`/`quizOfDay`). Η κάρτα «answer» δείχνει τη σωστή επιλογή και το κεφάλαιο.

- **Χρήση:** `node site/tools/readme-stats/build-qotd.mjs question|answer wide|narrow > κάρτα.svg` (τυπώνει την κάρτα· δεν δέχεται διαδρομή).
- **Δημοσίευση:** το «Publish site» γράφει τις τέσσερις κάρτες στο `readme/` και τρέχει κάθε μέρα λίγο μετά τα μεσάνυχτα UTC.
- **Έλεγχος:** `node --test site/tools/readme-stats/build-qotd.test.mjs`.
