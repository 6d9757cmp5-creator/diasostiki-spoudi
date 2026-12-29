/* Diasostiki Spoudi pharmacology interactive reader. Local, offline-ready, no remote services. */
(function () {
  'use strict';
  var lib = window.EKAB_PHARMA;
  var byId = function (id) { return document.getElementById(id); };
  if (!lib || !Array.isArray(lib.medicines)) {
    byId('resultCount').textContent = 'Δεν φορτώθηκε ο κατάλογος. Δοκίμασε επανεκκίνηση / ανανέωση της εφαρμογής.';
    return;
  }
  var list = lib.medicines;
  var scopeNames = {
    basic: 'Βασική γνώση / πρώτες βοήθειες',
    protocol: 'Μόνο με εκπαίδευση και εξουσιοδότηση',
    advanced: 'Εξειδικευμένη ομάδα / ιατρική καθοδήγηση'
  };
  var normalize = function (value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ').toLowerCase(); };
  var el = function (tag, cls, value) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = String(value);
    return n;
  };
  var groups = Array.from(new Set(list.map(function (m) { return m.category; })));
  byId('drugTotal').textContent = list.length;
  byId('groupTotal').textContent = groups.length;
  groups.forEach(function (g) { var o = el('option', '', g); o.value = g; byId('categoryFilter').append(o); });

  function addPoint(container, title, record, field, warn) {
    var p = el('p', warn ? 'ph-warning' : '');
    p.dataset.medicineField = field;
    p.append(el('strong', '', title));
    p.append(document.createTextNode(record[field]));
    container.append(p);
  }
  function createCard(m) {
    var card = el('details', 'ph-card');
    card.id = 'drug-' + m.id;
    var summary = el('summary');
    var heading = el('span');
    heading.append(el('span', 'ph-card-name', m.name));
    heading.append(el('div', 'ph-card-en', m.english));
    // Most cards are in the specialist group: a coloured dot (explained once in the legend) instead of the same label on every card.
    if (m.scope === 'advanced') { const dot = el('span', 'ph-scope-dot advanced', ''); dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', scopeNames[m.scope]); dot.title = scopeNames[m.scope]; heading.append(dot); }
    else heading.append(el('span', 'ph-tag ' + m.scope, scopeNames[m.scope]));
    summary.append(heading);
    card.append(summary);
    var body = el('div', 'ph-card-body');
    addPoint(body, 'Πώς δρα', m, 'mechanism');
    addPoint(body, 'Πότε συναντάται / ένδειξη', m, 'indication');
    addPoint(body, 'Κίνδυνοι, αντενδείξεις και σφάλματα', m, 'caution', true);
    addPoint(body, 'Τι παρακολουθούμε', m, 'monitor');
    addPoint(body, 'Εκπαιδευτική σημείωση', m, 'notes');
    /* Expanded clinical fields are separate from the introductory study summary.
       No record is marked clinically approved until an authorized reviewer signs off. */
    if (m.clinical) {
      var info=m.clinical;
      var extended=el('details','ph-extended');
      var title=el('summary','','Κλινική επέκταση · Οδοί, δόσεις και ασφάλεια');
      extended.append(title);
      var detailBody=el('div','ph-extended-body');
      addPoint(detailBody,'Δοσολογική πληροφορία ενηλίκου — μόνο για μελέτη',info, 'adultDose');
      addPoint(detailBody,'Παιδιατρική αναφορά / ειδικός έλεγχος',info, 'paediatricDose');
      addPoint(detailBody,'Οδός χορήγησης / περιορισμοί',info, 'route');
      addPoint(detailBody,'Κρίσιμες αντενδείξεις και σφάλματα',info, 'contraindications',true);
      addPoint(detailBody,'Αλληλεπιδράσεις και συγχορηγήσεις',info, 'interactions');
      addPoint(detailBody,'Κύηση και γαλουχία',info, 'pregnancy');
      addPoint(detailBody,'Νεφρική / ηπατική λειτουργία',info, 'renalLiver');
      addPoint(detailBody,'Φύλαξη, συγκέντρωση και αραίωση',info, 'storage');
      addPoint(detailBody,'Ελληνικό πλαίσιο επαγγελματικής πράξης',info, 'governance',true);
      addPoint(detailBody,'Όρια της πληροφορίας',info, 'evidenceLevel');
      addPoint(detailBody,'Απαραίτητη κλινική επικύρωση',info, 'clinicalApproval',true);
      if(info.extraNote) addPoint(detailBody,'Σημείωση επαλήθευσης',info, 'extraNote');
      extended.append(detailBody);
      body.append(extended);
    }
    card.append(body);
    return card;
  }
  // The closing disclosure follows every open medicine, including restored
  // cards and direct links. Shared entries retain both roles in a single row.
  function medicineSources(m) {
    var referenceBody = el('article');
    referenceBody.dataset.medicine = m.id;
    referenceBody.append(el('h3', '', m.name));
    var rows = new Map();
    function include(key, role) {
      var source = lib.sources[key];
      if (!source) return;
      var row = rows.get(key);
      if (!row) {
        row = { source: source, roles: new Set() };
        rows.set(key, row);
      }
      row.roles.add(role);
    }
    include(m.source, 'Καρτέλα');
    if (m.clinical) {
      include(m.clinical.evidenceKey, 'Κλινική επέκταση');
      include(m.clinical.extraEvidenceKey, 'Κλινική επέκταση');
    }
    rows.forEach(function (row) {
      var line = el('p');
      var link = el('a', '', row.source.title + ' ↗');
      link.href = row.source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      line.append(Array.from(row.roles).join(' και ') + ' · ', link);
      referenceBody.append(line);
    });
    if (lib.sources[m.source]) {
      if (m.source === 'EMA') {
        referenceBody.append(el('p', 'ph-small', 'Προς κλινικό έλεγχο: Η παραπομπή στον EMA είναι γενική και δεν επαληθεύει ειδική ένδειξη ή δόση. Συμβουλεύσου την ΠΧΠ του συγκεκριμένου φαρμάκου.'));
      } else {
        referenceBody.append(el('p', 'ph-small', 'Η πηγή αφορά την κλινική ενότητα· έλεγξε την αντιστοιχία με την ισχύουσα έκδοση/το τοπικό πρωτόκολλο.'));
      }
    }
    return referenceBody;
  }

  function syncSources() {
    var host = byId('medicineSources');
    var panel = byId('references');
    // Keep the original reading controls usable if an older cached page is open.
    if (!host || !panel) return;
    host.replaceChildren();
    if (!panel.open) return;
    list.forEach(function (m) {
      if (byId('drug-' + m.id)?.open) host.append(medicineSources(m));
    });
  }

  function render() {
    var q = normalize(byId('drugSearch').value.trim());
    var category = byId('categoryFilter').value;
    var scope = byId('scopeFilter').value;
    byId('clearDrugFilters').hidden = category === 'all' && scope === 'all';
    var selected = list.filter(function (m) {
      return (category === 'all' || m.category === category) &&
        (scope === 'all' || m.scope === scope) &&
        (!q || normalize([m.name, m.english, m.category, m.mechanism, m.indication, m.caution, m.notes, m.clinical&&m.clinical.adultDose, m.clinical&&m.clinical.route, m.clinical&&m.clinical.contraindications].join(' ')).includes(q));
    });
    var root = byId('drugResults');
    root.replaceChildren();
    syncSources();
    if (!selected.length) {
      root.append(el('p', 'ph-empty', 'Δεν βρέθηκαν φάρμακα με αυτά τα φίλτρα. Δοκίμασε διαφορετική ελληνική ή αγγλική λέξη.'));
    } else {
      groups.forEach(function (g) {
        var items = selected.filter(function (m) { return m.category === g; });
        if (!items.length) return;
        var wrapper = el('div', 'ph-section');
        var h = el('h2', '', g);
        wrapper.append(h); wrapper.append(el('small', '', items.length + ' καρτέλες'));
        var grid = el('div', 'ph-grid');
        items.forEach(function (m) { grid.append(createCard(m)); });
        root.append(wrapper, grid);
      });
    }
    root.dispatchEvent(new Event('pharma:render'));
    byId('resultCount').textContent = 'Εμφανίζονται ' + selected.length + ' από ' + list.length + ' καρτέλες.';
  }
  byId('clearDrugFilters').addEventListener('click', function () {
    byId('categoryFilter').value = 'all';
    byId('scopeFilter').value = 'all';
    render();
    var count = byId('resultCount');
    count.tabIndex = -1;
    count.focus({preventScroll:true});
    count.scrollIntoView({block:'center'});
  });
  byId('drugSearch').addEventListener('input', render);
  byId('categoryFilter').addEventListener('change', render);
  byId('scopeFilter').addEventListener('change', render);
  // The catalogue is independent of the scored round. Keep typed terms in this tab only.
  const readerKey = 'ekab.pharma.reader.v1';
  const catalog = byId('drugResults');
  const controls = ['drugSearch', 'categoryFilter', 'scopeFilter'].map(byId);
  const entry = history.state?.pharmaEntry || Date.now().toString(36);
  const points = 'summary, p';
  function readerContext() {
    try { return localStorage.getItem('ekab.gs.context.v1'); } catch { return null; }
  }
  let owner = readerContext();
  function saveReader() {
    if (location.hash && location.hash !== '#catalog') return;
    if (owner !== readerContext()) return;
    if (!catalog.querySelector('.ph-card')) {
      try { sessionStorage.removeItem(readerKey); } catch { /* Optional storage. */ }
      return;
    }
    try {
      if (history.state?.pharmaEntry !== entry) history.replaceState({...history.state, pharmaEntry:entry}, '');
      const open = Array.from(catalog.querySelectorAll('.ph-card[open]'), card => ({
        id:card.id, nested:Array.from(card.querySelectorAll('details'), d => d.open)
      }));
      const anchor = visiblePoint();
      sessionStorage.setItem(readerKey, JSON.stringify({
        at:Date.now(), entry, owner, filters:controls.map(c => c.value), open, anchor
      }));
    } catch { /* Reading also works without storage. */ }
  }
  function visiblePoint() {
    const center = innerHeight / 2;
    let nearest = null, distance = Infinity;
    for (const card of catalog.querySelectorAll('.ph-card[open]')) {
      const box = card.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) continue;
      card.querySelectorAll(points).forEach((point,index) => {
        const rect = point.getBoundingClientRect();
        if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
        const delta = Math.max(0, rect.top-center, center-rect.bottom);
        if (delta < distance) { nearest = {id:card.id,index}; distance = delta; }
      });
    }
    return nearest;
  }
  function readReader() {
    if (location.hash && location.hash !== '#catalog') return null;
    if (!['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) return null;
    try {
      const state = JSON.parse(sessionStorage.getItem(readerKey));
      const age = Date.now()-state.at;
      if (!(age>=0 && age<43200000) || state.entry!==entry || state.owner!==owner) return null;
      if (!Array.isArray(state.open) || !Array.isArray(state.filters) || state.filters.length!==3) return null;
      if (!controls.every((c,i) => typeof state.filters[i]==='string' &&
        (!c.options || Array.from(c.options).some(o=>o.value===state.filters[i])))) return null;
      controls.forEach((c,i) => { c.value=state.filters[i]; });
      return state;
    } catch { return null; }
  }
  function restoreReader(state) {
    for (const item of state.open) {
      const card = byId(item?.id);
      if (!card || !catalog.contains(card) || !card.matches('.ph-card') || !Array.isArray(item.nested)) continue;
      card.open = true;
      card.querySelectorAll('details').forEach((d,i)=>{ d.open=item.nested[i]===true; });
    }
    const card = byId(state.anchor?.id);
    if (!card || !catalog.contains(card) || !card.matches('.ph-card[open]')) return;
    const point = card.querySelectorAll(points)[state.anchor.index];
    if (!point?.getClientRects().length) return;
    catalog.dataset.restoredPoint='true';
    const stop = new AbortController();
    for (const name of ['pointerdown','wheel','keydown','touchstart','hashchange']) {
      window.addEventListener(name,()=>stop.abort(),{signal:stop.signal,once:true});
    }
    window.addEventListener('pageshow',()=>requestAnimationFrame(()=>{
      if (!stop.signal.aborted && point.isConnected) point.scrollIntoView({block:'center',behavior:'instant'});
      stop.abort();
    }),{once:true});
  }
  byId('references')?.addEventListener('toggle', syncSources);
  catalog.addEventListener('toggle', function (event) {
    if (event.target.matches('.ph-card') && byId('references')?.open) syncSources();
  }, true);
  const previous = readReader();
  render();
  if (previous) restoreReader(previous);
  let readerTimer;
  function scheduleReader() {
    clearTimeout(readerTimer);
    readerTimer=setTimeout(flushReader,150);
  }
  window.addEventListener('scroll',scheduleReader,{passive:true});
  catalog.addEventListener('toggle',scheduleReader,true);
  controls.forEach(c=>c.addEventListener(c.type==='search'?'input':'change',scheduleReader));
  byId('clearDrugFilters').addEventListener('click',saveReader);
  function flushReader() {
    if (!readerTimer) return;
    clearTimeout(readerTimer);
    readerTimer=null;
    saveReader();
  }
  window.addEventListener('pagehide',flushReader);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flushReader();});
  window.addEventListener('ekab:pharma-reset',()=>{
    clearTimeout(readerTimer);
    readerTimer=null;
    try { sessionStorage.removeItem(readerKey); } catch { /* Optional storage. */ }
    owner=readerContext();
    controls.forEach(c=>{c.value=c.options?'all':'';});
    render();
  });
  // A link from the app-wide search (farmaka.html#drug-N) opens that card.
  function findCard(id) {
    var card = byId('drug-' + id);
    if (card) return card;
    byId('drugSearch').value = '';
    byId('categoryFilter').value = 'all';
    byId('scopeFilter').value = 'all';
    render();
    return byId('drug-' + id);
  }
  import('./medicine-actions.mjs?v=2').then(m=>m.medicineActions(catalog,findCard)).catch(()=>{});
  function openFromHash() {
    var m = /^#drug-(\d+)$/.exec(location.hash);
    if (!m) return;
    var card = findCard(m[1]);
    if (card) { card.open = true; card.scrollIntoView({ block: 'start' }); setTimeout(function () { card.scrollIntoView({ block: 'start' }); }, 500); }
  }
  openFromHash();
  window.addEventListener('hashchange', openFromHash);

  Object.keys(lib.sources).forEach(function (key) {
    var source = lib.sources[key];
    var article = el('article');
    var a = el('a', '', source.title + ' ↗');
    a.href = source.url; a.rel = 'noopener noreferrer'; a.target = '_blank';
    article.append(a, el('small', '', source.detail));
    byId('sourceList').append(article);
  });

  var quiz = [
    {id:'ph-01',q:'Σε αναφυλαξία ενηλίκου με πρόβλημα αεραγωγού, ποια είναι η θεραπεία πρώτης γραμμής;',a:['Αντιισταμινικό από το στόμα','Αδρεναλίνη ενδομυϊκά','Διττανθρακικό'],correct:1,why:'Η IM αδρεναλίνη είναι πρώτης γραμμής κατά ERC 2025. Τα αντιισταμινικά δεν αντιμετωπίζουν το επείγον πρόβλημα ABC.'},
    {id:'ph-02',q:'Ποια δήλωση για την αδρεναλίνη είναι σωστή;',a:['Ίδια οδός/δόση σε αναφυλαξία και ανακοπή','Η δόση ανακοπής μπορεί να χρησιμοποιηθεί σε κάθε δύσπνοια','Η οδός, η συγκέντρωση και η ένδειξη πρέπει να ελέγχονται ξεχωριστά'],correct:2,why:'Η σύγχυση IM αναφυλαξίας με IV/IO ανακοπής αποτελεί επικίνδυνο σφάλμα.'},
    {id:'ph-03',q:'Σε ανακοπή ενηλίκου με απινιδώσιμο ρυθμό, πότε δίνεται αδρεναλίνη στον ERC ALS 2025;',a:['Μετά το τρίτο shock','Πριν από την πρώτη απινίδωση','Μόνο μετά από ROSC'],correct:0,why:'ERC 2025: μετά το τρίτο shock. Προηγούνται ποιοτική ΚΑΡΠΑ και έγκαιρη απινίδωση.'},
    {id:'ph-04',q:'Στην υπογλυκαιμία, σε ποιον ΔΕΝ δίνουμε γλυκόζη από το στόμα;',a:['Σε ασθενή ξύπνιο και με ασφαλή κατάποση','Σε ασθενή μη ανταποκρινόμενο','Σε ασθενή που καταπίνει ασφαλώς'],correct:1,why:'Κίνδυνος εισρόφησης. Πρώτα ABC και κατάλληλος τρόπος θεραπείας σύμφωνα με εκπαίδευση.'},
    {id:'ph-05',q:'Ποιο είναι το κύριο πρόβλημα σε ύποπτη υπερδοσολογία οπιοειδών;',a:['Μόνο η μυδρίαση','Η αναπνευστική καταστολή','Μόνο ο πόνος'],correct:1,why:'Στήριξη αεραγωγού/αερισμού και ναλοξόνη όπου εκπαιδευμένος, με επιτήρηση για υποτροπή.'},
    {id:'ph-06',q:'Σε πολυτραυματία με βαριά αιμορραγία, το TXA:',a:['Αντικαθιστά την αιμόσταση','Συνδέεται με περιορισμένο χρονικό παράθυρο και σωστή επιλογή ασθενούς','Δίνεται ανεξαρτήτως χρονικού διαστήματος'],correct:1,why:'NICE: IV TXA έγκαιρα σε μείζον τραύμα με αιμορραγία· γενικά όχι μετά 3 ώρες χωρίς ειδική ένδειξη.'},
    {id:'ph-07',q:'Ποιο φάρμακο ΔΕΝ χρησιμοποιείται ρουτίνα σε καρδιακή ανακοπή;',a:['Διττανθρακικό νάτριο','Αδρεναλίνη με τον κατάλληλο αλγόριθμο','Αμιοδαρόνη σε ανθεκτική VF/pVT'],correct:0,why:'ERC 2025: όχι ασβέστιο, διττανθρακικά ή κορτικοστεροειδή ως ρουτίνα στην ανακοπή.'},
    {id:'ph-08',q:'Επίμονοι γενικευμένοι σπασμοί επί 5 λεπτά:',a:['Απαιτούν άμεση αντιμετώπιση ως status epilepticus','Παρακολουθούνται πάντα χωρίς θεραπεία για 30 λεπτά','Αντιμετωπίζονται πάντα με αντιβιοτικό'],correct:0,why:'NICE NG217: ≥5 λεπτά γενικευμένων σπασμών είναι επείγουσα επιληπτική κατάσταση.'},
    {id:'ph-09',q:'Η μιδαζολάμη και η φαιντανύλη μαζί μπορεί:',a:['Να βελτιώνουν πάντα τον αερισμό','Να αυξήσουν τον κίνδυνο αναπνευστικής καταστολής','Να μην έχουν αλληλεπιδράσεις'],correct:1,why:'Ο συνδυασμός κατασταλτικών χρειάζεται εξειδικευμένο πρωτόκολλο, αεραγωγό και παρακολούθηση.'},
    {id:'ph-10',q:'Σε άσθμα και σοβαρή επιδείνωση, το σωστό είναι:',a:['Μόνο ένα στεροειδές και καθυστέρηση μεταφοράς','Άμεση αναγνώριση βαρύτητας, εισπνεόμενη επείγουσα αγωγή και έγκαιρη μεταφορά','Να αγνοηθεί πιθανή αναφυλαξία'],correct:1,why:'GINA 2026: αρχική αντιμετώπιση και παραπομπή χωρίς καθυστέρηση. Αν συνυπάρχει αναφυλαξία προέχει αδρεναλίνη.'},
    {id:'ph-11',q:'Οι δόσεις των φαρμάκων στα παιδιά:',a:['Είναι ίδιες με των ενηλίκων','Προσαρμόζονται σε βάρος/ηλικία/συγκεκριμένο πρωτόκολλο','Υπολογίζονται πάντα διαιρώντας τη δόση ενηλίκου διά δύο'],correct:1,why:'Παιδιατρική επείγουσα φροντίδα απαιτεί ελεγμένο παιδιατρικό δοσολόγιο, μέγιστες δόσεις και επιβεβαίωση μονάδων.'},
    {id:'ph-12',q:'Η παρουσία διεθνούς οδηγίας για ένα φάρμακο:',a:['Δίνει αυτόματα άδεια στον Έλληνα διασώστη να το χορηγεί','Δεν υποκαθιστά επαγγελματική εξουσιοδότηση και εγκεκριμένο τοπικό πρωτόκολλο','Καταργεί την ανάγκη κλινικού ελέγχου'],correct:1,why:'Επαγγελματικά δικαιώματα, εκπαίδευση και πρωτόκολλα ελληνικής υπηρεσίας καθορίζουν την πράξη.'}
  ];
  // Put the linked question first while keeping every original question and report ID.
  var requested = location.hash === '#quiz' && new URLSearchParams(location.search).get('question');
  var startAt = quiz.findIndex(function (item) { return item.id === requested; });
  if (startAt > 0) quiz.unshift(quiz.splice(startAt, 1)[0]);
  var pos = 0, score = 0, answered = false;
  var rounds = window.EkabPharmaRound;
  var choices = [];
  function saveQuiz() { rounds?.save('quiz',quiz,pos,choices); }
  function restartQuiz() {
    pos = 0; score = 0; choices = [];
    rounds?.discard('quiz');
    window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'farmaka.html',reset:true,correct:0,total:0}}));
    showQuestion(true);
  }
  let questionVisit;
  function showQuestion(move) {
    questionVisit?.abort();
    questionVisit = new AbortController();
    const signal = questionVisit.signal;
    answered = false;
    byId('quizFeedback').hidden = true;
    byId('quizFeedback').replaceChildren();
    byId('quizNext').hidden = true;
    byId('quizRestart').hidden = true;
    var item = quiz[pos];
    byId('quizProgress').textContent = 'Ερώτηση ' + (pos + 1) + ' / ' + quiz.length + ' · Σωστές ' + score;
    var heading = byId('quizQuestion');
    heading.textContent = item.q;
    if (move) {
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start',behavior:'instant'});
    }
    if (heading.nextElementSibling?.classList.contains('lab-report')) heading.nextElementSibling.remove();
    import('./pharma-review.mjs?v=3').then(({practiceActions}) => {
      practiceActions(heading, 'L-' + item.id, 'Αυτοέλεγχος', signal);
    }).catch(async () => {
      const module = await import('../../services/report/lab-button.mjs');
      if (!signal.aborted) module.labButton(heading, item.id, 'Αυτοέλεγχος');
    }).catch(() => { /* Keep the quiz usable on an older offline copy. */ });
    byId('quizOptions').replaceChildren();
    function explain(i) {
      answered = true;
      Array.from(byId('quizOptions').children).forEach(function (b, j) {
        b.disabled = true;
        if (j === item.correct) b.classList.add('correct');
        else if (j === i) b.classList.add('wrong');
      });
      const reason = el('p', '', item.why);
      byId('quizFeedback').replaceChildren(i === item.correct ? 'Σωστά!' : 'Χρειάζεται επανάληψη.', reason);
      import('./pharma-review.mjs?v=3').then(m => m.reasonActions(reason,'L-' + item.id,signal))
        .catch(() => { /* Keep the explanation readable offline. */ });
      byId('quizFeedback').hidden = false;
      byId('quizProgress').textContent = 'Ερώτηση ' + (pos + 1) + ' / ' + quiz.length + ' · Σωστές ' + score;
      if (pos === quiz.length - 1) {
        byId('quizRestart').hidden = false;
        byId('quizFeedback').append(' Τελικό σκορ: ' + score + ' / ' + quiz.length + '.');
      } else byId('quizNext').hidden = false;
    }
    item.a.forEach(function (answer, i) {
      var button = el('button', '', 'ΑΒΓΔΕΖ'.charAt(i) + '. ' + answer);
      button.type = 'button';
      button.addEventListener('click', function () {
        if (answered) return;
        choices.push(i);
        if (i === item.correct) score++;
        saveQuiz();
        explain(i);
        window.dispatchEvent(new CustomEvent('ekab:lab-progress',{detail:{tool:'farmaka.html',goal:item.id,points:[Number(i===item.correct),1],correct:score,total:pos+1}}));
      });
      byId('quizOptions').append(button);
    });
    if (choices.length > pos) explain(choices[pos]);
  }
  byId('quizNext').addEventListener('click', function () { if (answered && pos < quiz.length - 1) { pos++; saveQuiz(); showQuestion(true); } });
  byId('quizRestart').addEventListener('click',restartQuiz);
  window.addEventListener('ekab:pharma-reset',function(){pos=0;score=0;choices=[];if (!byId('phReview') || byId('phReview').hidden) showQuestion(false);});
  var quick = document.querySelector('.ph-quick-search');
  if (quick && window.ResizeObserver) {
    var measure = function () {
      var limit = quick.getBoundingClientRect().height + (parseFloat(getComputedStyle(quick).top) || 0) + 12;
      document.querySelector('.ph-main').style.setProperty('--ph-offset', Math.ceil(limit) + 'px');
    };
    new ResizeObserver(measure).observe(quick);
    measure();
  }
  function enableQuiz() {
    var saved = rounds?.restore('quiz',quiz);
    if (saved) {
      quiz = saved.order;
      pos = saved.index;
      score = saved.score;
      choices = saved.answers;
    }
    showQuestion(startAt >= 0);
  }

  // A correction is a separate reading view. Boot both scored exercises only
  // if the learner explicitly leaves it, after the deferred banks have loaded.
  const params = new URLSearchParams(location.search);
  if (!params.has('review')) {
    enableQuiz();
    return;
  }
  const panel = byId('phReview');
  const button = byId('phResume');
  const point = params.get('review');
  const exercises = [byId('quiz'), byId('clinicalThinking')];
  for (const section of exercises) section.hidden = true;
  panel.hidden = false;
  button.disabled = true;
  async function review() {
    let found = false;
    try {
      const {showReview} = await import('./pharma-review.mjs?v=3');
      found = showReview(panel,point,quiz,window.EKAB_PHARMA_ADAPTIVE_BANK?.all);
    } catch { /* The ordinary exercises are still available on an older offline copy. */ }
    if (!found) {
      const missing = el('p','ph-tip','Δεν βρέθηκε η συγκεκριμένη ερώτηση.');
      missing.setAttribute('role','status');
      panel.prepend(missing);
    }
    button.disabled = false;
    shortcut?.addEventListener('click',openQuiz);
  }
  const shortcut = document.querySelector('.ph-quiz-link');
  function openQuiz(event) {
    event.preventDefault();
    resume(false);
  }
  function resume(cases) {
    shortcut?.removeEventListener('click',openQuiz);
    history.replaceState({...history.state,pharmaResume:true},'',location.pathname + (cases ? '#clinicalThinking' : '#quiz'));
    panel.dispatchEvent(new Event('pharma:close'));
    panel.remove();
    for (const section of exercises) section.hidden = false;
    enableQuiz();
    window.dispatchEvent(new Event('ekab:pharma-practice'));
    if (cases) byId('clinicalThinking').open = true;
    const target = cases ? byId('clinicalThinking').querySelector('summary') : byId('quizQuestion');
    if (!cases) target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'center',behavior:'instant'});
  }
  button.addEventListener('click',() => resume(point.startsWith('P-')),{once:true});
  if (document.readyState === 'complete') void review();
  else document.addEventListener('DOMContentLoaded',review,{once:true});
})();
