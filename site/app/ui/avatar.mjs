/* Avatar διασώστη: μία κατάσταση ανά ενότητα/γεγονός, οργανωμένες σε ομάδες.
   Assets: media/avatar/{header,sections,events,system}/<state>.{webp,mp4}
   Η αντικατάσταση αρχείων κίνησης αργότερα γίνεται με ίδιο όνομα, χωρίς αλλαγή λογικής.
   Χρήση από άλλες σελίδες: window.setAvatarState('correct') ή
   document.dispatchEvent(new CustomEvent('ekab:avatar-state',{detail:{state:'wrong',holdMs:4000}}))
   Αρνητικές καταστάσεις (wrong/failure/timeout/offline) είναι ενθαρρυντικές, όχι κοροϊδευτικές. */

const GROUPS = {
  header: ['avatar'],
  sections: ['greeting', 'idle', 'news', 'study', 'cpr-practice', 'tools', 'guide', 'exams', 'pentalepto', 'challenge', 'aed'],
  events: ['correct', 'wrong', 'failure', 'completion', 'timeout', 'streak', 'welcome-back', 'radio'],
  system: ['loading', 'empty', 'offline', 'search', 'lost-map', 'coffee', 'sleepy'],
};

const ALT = {
  avatar: 'Ο διασώστης της Διασωστικής Σπουδής',
  greeting: 'Ο διασώστης χαιρετάει',
  idle: 'Ο διασώστης περιμένει ήρεμα',
  news: 'Ο διασώστης διαβάζει την Ενημέρωση',
  study: 'Ο διασώστης μελετάει',
  'cpr-practice': 'Ο διασώστης εξασκείται στην ΚΑΡΠΑ σε πρόπλασμα',
  tools: 'Ο διασώστης χρησιμοποιεί τα εργαλεία',
  guide: 'Ο διασώστης δείχνει και εξηγεί',
  exams: 'Ο διασώστης προετοιμάζεται για εξετάσεις',
  pentalepto: 'Ο διασώστης κρατάει χρονόμετρο για το Πεντάλεπτο',
  challenge: 'Ο διασώστης σημαδεύει τον στόχο της Πρόκλησης',
  aed: 'Ο διασώστης κρατάει απινιδωτή AED',
  correct: 'Ο διασώστης πανηγυρίζει για σωστή απάντηση',
  wrong: 'Ο διασώστης ενθαρρύνει μετά από λάθος απάντηση',
  failure: 'Ο διασώστης ενθαρρύνει μετά από αποτυχία',
  completion: 'Ο διασώστης κρατάει μετάλλιο ολοκλήρωσης',
  timeout: 'Ο διασώστης δείχνει ότι τελείωσε ο χρόνος',
  streak: 'Ο διασώστης πανηγυρίζει σερί σωστών απαντήσεων',
  'welcome-back': 'Ο διασώστης καλωσορίζει ξανά',
  radio: 'Ο διασώστης μιλάει στον ασύρματο',
  loading: 'Ο διασώστης περιμένει να φορτώσει η σελίδα',
  empty: 'Ο διασώστης δείχνει ότι δεν βρέθηκε κάτι',
  offline: 'Ο διασώστης δείχνει πρόβλημα σύνδεσης',
  search: 'Ο διασώστης ψάχνει με μεγεθυντικό φακό',
  'lost-map': 'Ο διασώστης κοιτάει μπερδεμένος τον χάρτη',
  coffee: 'Ο διασώστης κάνει διάλειμμα για καφέ',
  sleepy: 'Ο διασώστης νυστάζει',
};

// Ενότητα (αρχείο σελίδας) → κατάσταση. Μία κατάσταση ανά ενότητα.
const SECTION_STATE = {
  'index.html': 'greeting',
  'study.html': 'study',
  'practice.html': 'cpr-practice',
  'tools.html': 'tools',
  'progress-v6.html': 'idle',
  'global-standard.html': 'guide',
  'study-plan.html': 'exams',
};

const groupOf = (state) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(state)) || null;
// Μόνο ρητή προτίμηση μειωμένης κίνησης κάνει το avatar στατικό· το data-lite
// (αυτόματο σε αδύναμες συσκευές) δεν κρύβει την κίνηση του διασώστη.
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let root = null; // βάση URL του site, δίνεται από το shell
let stage = null; // στοιχείο γωνίας με την τρέχουσα κατάσταση ενότητας/γεγονότος
let sectionState = 'idle';
let holdTimer = 0;
let currentState = null;

function mediaEl(state, { header = false } = {}) {
  const group = groupOf(state);
  if (!group || !root) return null;
  const base = new URL(`media/avatar/${group}/${state}`, root).href;
  const still = header ? `${base}-128.png` : `${base}.webp`;
  if (reducedMotion()) {
    const img = document.createElement('img');
    img.src = still;
    img.alt = ALT[state] || ALT.avatar;
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
  }
  const video = document.createElement('video');
  video.src = `${base}.mp4`;
  video.poster = still;
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';
  video.setAttribute('autoplay', '');
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-label', ALT[state] || ALT.avatar);
  video.addEventListener('error', () => {
    const img = document.createElement('img');
    img.src = still;
    img.alt = ALT[state] || ALT.avatar;
    img.loading = 'lazy';
    video.replaceWith(img);
  }, { once: true });
  return video;
}

function playWhenVisible(el) {
  if (!el || el.tagName !== 'VIDEO') return;
  const tryPlay = () => { if (!document.hidden) el.play().catch(() => {}); };
  tryPlay();
  el.addEventListener('canplay', tryPlay);
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !document.hidden) tryPlay();
      else if (!e.isIntersecting) el.pause();
    }
  }, { threshold: 0 });
  io.observe(el);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) el.pause();
    else if (el.isConnected) el.play().catch(() => {});
  });
}

/** Αλλάζει την κατάσταση στη γωνία· μετά από holdMs επιστρέφει στην κατάσταση ενότητας. */
export function setAvatarState(state, { holdMs = 4000 } = {}) {
  if (!stage || !groupOf(state) || state === 'avatar') return false;
  clearTimeout(holdTimer);
  currentState = state;
  stage.replaceChildren(mediaEl(state));
  stage.dataset.state = state;
  playWhenVisible(stage.firstElementChild);
  if (holdMs > 0 && state !== sectionState) {
    holdTimer = setTimeout(() => setAvatarState(sectionState, { holdMs: 0 }), holdMs);
  }
  return true;
}

function headerAvatar() {
  const wrap = document.createElement('span');
  wrap.className = 'b-avatar';
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', ALT.avatar);
  const el = mediaEl('avatar', { header: true });
  if (el) wrap.append(el);
  playWhenVisible(el);
  return wrap;
}

/**
 * Τοποθετεί avatar κεφαλίδας δεξιά από το όνομα και κατάσταση ενότητας στη γωνία.
 * @param {{root: URL, here: string, section: string}} opts
 */
export function mountAvatar({ root: siteRoot, here, section }) {
  root = siteRoot;
  const top = document.querySelector('.b-top');
  const brand = top?.querySelector('.b-brand');
  if (!top || !brand || top.querySelector('.b-avatar')) return;
  brand.after(headerAvatar());

  // Κατάσταση ενότητας: hash/παράμετροι κερδίζουν το αρχείο σελίδας.
  const q = `${location.hash} ${location.search}`.toLowerCase();
  sectionState =
    here === 'index.html' && q.includes('enimerosi') ? 'news'
    : q.includes('pentalepto') ? 'pentalepto'
    : q.includes('challenge') || q.includes('proklisi') ? 'challenge'
    : q.includes('aed') ? 'aed'
    : SECTION_STATE[here] || SECTION_STATE[section] || 'idle';

  stage = document.createElement('div');
  stage.className = 'b-avatar-stage';
  stage.setAttribute('aria-hidden', 'true');
  // Top layer (popover manual): ορατό και πάνω από overlay πλήρους οθόνης,
  // π.χ. Ενημέρωση. Χωρίς κλικ (pointer-events:none στο CSS).
  stage.setAttribute('popover', 'manual');
  document.body.append(stage);
  const frontStage = () => {
    try { if (stage.matches(':popover-open')) stage.hidePopover(); stage.showPopover(); } catch { /* παλιός browser: μένει το z-index */ }
  };
  frontStage();
  // Όταν ανοίγει overlay/dialog/popover μετά από εμάς, ξαναφέρνουμε τη γωνία μπροστά.
  let frontTimer = 0;
  const frontSoon = () => { clearTimeout(frontTimer); frontTimer = setTimeout(frontStage, 80); };
  new MutationObserver(frontSoon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
  document.addEventListener('toggle', frontSoon, true);
  addEventListener('hashchange', () => {
    frontSoon();
    if (location.hash.toLowerCase().includes('enimerosi')) setAvatarState('news', { holdMs: 0 });
  });

  // Επιστροφή μετά από απουσία (>3 ημέρες) στην Αρχική: καλωσόρισμα, μετά greeting→idle.
  let welcome = false;
  try {
    const last = Number(localStorage.getItem('ekab.avatar.lastVisit') || 0);
    welcome = here === 'index.html' && last > 0 && Date.now() - last > 3 * 24 * 3600 * 1000;
    localStorage.setItem('ekab.avatar.lastVisit', String(Date.now()));
  } catch { /* ιδιωτική περιήγηση: χωρίς καλωσόρισμα */ }

  if (welcome) {
    setAvatarState('welcome-back', { holdMs: 4000 });
    setTimeout(() => { if (currentState === 'welcome-back') setAvatarState(sectionState, { holdMs: 0 }); }, 4000);
  } else if (sectionState === 'greeting') {
    // Greeting μία φορά στην πρώτη φόρτωση, μετά idle loop.
    setAvatarState('greeting', { holdMs: 0 });
    sectionState = 'idle';
    holdTimer = setTimeout(() => setAvatarState('idle', { holdMs: 0 }), 4000);
  } else {
    setAvatarState(sectionState, { holdMs: 0 });
  }

  // Πραγματικά hooks του shell: σύνδεση, αναζήτηση, πρόοδος, εξωτερικά γεγονότα.
  addEventListener('offline', () => setAvatarState('offline', { holdMs: 0 }));
  addEventListener('online', () => setAvatarState(sectionState, { holdMs: 0 }));
  if (!navigator.onLine) setAvatarState('offline', { holdMs: 0 });
  const search = document.getElementById('b-q');
  let searchTimer = 0;
  search?.addEventListener('input', () => {
    if (!search.value.trim()) return;
    setAvatarState('search', { holdMs: 0 });
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => setAvatarState(sectionState, { holdMs: 0 }), 3000);
  });
  addEventListener('ekab:progress-changed', () => setAvatarState('completion', { holdMs: 3000 }));
  document.addEventListener('ekab:avatar-state', (e) => {
    const { state, holdMs } = e.detail || {};
    if (state) setAvatarState(state, { holdMs: holdMs ?? 4000 });
  });
  window.setAvatarState = setAvatarState;
}
