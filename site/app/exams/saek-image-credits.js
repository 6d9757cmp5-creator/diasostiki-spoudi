/* Shared attribution for the SAEK reader and image gallery. */
(function () {
  'use strict';
  const fallback = new Map([
    ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/'],
    ['CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
    ['Public domain', 'https://creativecommons.org/publicdomain/mark/1.0/']
  ]);

  function link(label, address) {
    if (!/^https:\/\/[^/?#\s]+(?:[/?#]|$)/i.test(address || '')) return document.createTextNode(label);
    const anchor = document.createElement('a');
    anchor.textContent = label;
    anchor.href = address;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    return anchor;
  }

  function sourceLabel(asset) {
    if (asset.originalArtwork) {
      return /^https:\/\/www\.ems\.gov\/what-is-ems\.html(?:[?#].*)?$/i.test(asset.page)
        ? 'Γενικό πλαίσιο, χωρίς τεκμηρίωση του σχήματος'
        : 'Θεματική αναφορά';
    }
    return 'Πηγή εικόνας';
  }

  window.saekImageCredits = function (entries) {
    const list = document.createElement('ol');
    list.className = 'saek-image-credits';
    for (const {asset, context} of entries) {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = asset.title;
      if (context) row.append(context + ' · ');
      row.append(title, ' · ' + asset.author + ' · ', link(sourceLabel(asset), asset.page),
        ' · ', link(asset.license, asset.licenseUrl || fallback.get(asset.license)));
      list.append(row);
    }
    return list;
  };
})();
