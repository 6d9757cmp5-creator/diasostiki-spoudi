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
      matches: needle => matchesPage(text,needle)
    }];
  }));
}

function matchesPage(text,needle) {
  if (/[0-9]/u.test(needle)) return false;
  const words = needle.replaceAll('ς', 'σ').match(/[α-ωa-z]+/gu)?.filter(word => word.length >= 3);
  return !!words?.length && words.every(word => text.includes(word));
}

export function handbookPages(index, chapters) {
  if (!chapters.length) throw Error('Missing course links');
  const source = new URL(chapters[0].href);
  if (source.origin !== 'https://gsvetlly.minedu.gov.gr' || !source.pathname.endsWith('.pdf')) throw Error('Invalid handbook');
  const starts = chapters.map(row => ({ page:Number(new URL(row.href).hash.slice(6)), name:row.name }));
  return Object.entries(index).map(([key,text])=>{
    const page = Number(key);
    if (!Number.isInteger(page) || page < 7 || page > 199 || typeof text !== 'string') throw Error('Invalid handbook page');
    const references = page >= 187 && page <= 197;
    const topic = starts.filter(item=>item.page<=page).at(-1);
    let name = topic?.name || 'Εισαγωγή';
    if (page >= 162) name = 'Κατάρτιση και πρακτική';
    if (references) name = 'Βιβλιογραφία εγχειριδίου';
    if (page >= 198) name = 'Εθνική νομοθεσία';
    const url = new URL(source);
    url.hash = 'page=' + page;
    return {
      kind:references?'Βιβλιογραφία':'Εγχειρίδιο',
      name:name+' · Σελίδα '+page,
      note:'Εκπαιδευτικό εγχειρίδιο · Νέα καρτέλα',
      href:url.href, external:true,
      matches:needle=>matchesPage(text,needle)
    };
  });
}
