const books = [
  { title: 'Θέματα ΕΟΠΠΕΠ', url: 'eoppep-source.pdf', size: '1 MB' },
  { title: 'Βοήθημα μελέτης Α΄ εξαμήνου', url: 'original.pdf', size: '12,9 MB' }
];

export function pdfPages(index) {
  if (!Array.isArray(index) || index.length !== books.length) throw Error('Invalid PDF index');
  return index.flatMap((pages, i) => pages.flatMap((text, j) => {
    if (typeof text !== 'string') throw Error('Invalid PDF page');
    if (!text) return [];
    const { title, url, size } = books[i];
    return [{
      kind: 'PDF', name: title + ' · Σελίδα ' + (j + 1), note: size + " · Νέα καρτέλα",
      href: url + '#page=' + (j + 1), external: true,
      matches: needle => {
        if (/[0-9]/u.test(needle)) return false;
        const words = needle.replaceAll('ς', 'σ').match(/[α-ωa-z]+/gu)?.filter(word => word.length >= 3);
        return !!words?.length && words.every(word => text.includes(word));
      }
    }];
  }));
}
