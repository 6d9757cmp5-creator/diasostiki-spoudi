# Κάρτα κοινοποίησης

Όταν στέλνεις σύνδεσμο σελίδας σε Telegram, Messenger ή άλλη εφαρμογή, εμφανίζεται η κάρτα `site/media/ekab-share-card.jpg` με τον τίτλο της σελίδας.

- **Πώς:** το `prepare-site.mjs` καλεί το `withShareCard` για κάθε σελίδα. Προσθέτει ετικέτες Open Graph/Twitter μόνο σε όσες δεν έχουν ήδη `og:image`.
- **Δεδομένα:** τίτλος και `description` της ίδιας της σελίδας. Οι πηγαίες σελίδες δεν αλλάζουν.
- **Έλεγχος:** `node --test site/tools/share-card/share-card.test.mjs`.
- **Δεν ανήκει εδώ:** η ίδια η εικόνα (μένει στο `site/media/`).
