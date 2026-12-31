#!/usr/bin/env node
/**
 * Checks the page-anatomy rules (docs/page-anatomy.md) on every main page: phone 390 px and desktop 1366 px,
 * light and dark. Prints each failure with an example element and writes the status table into the document.
 * Usage: node tools/ci/visual-rules.mjs http://127.0.0.1:8799 [--write]
 */
import { chromium } from 'playwright';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const base = process.argv[2] || 'http://127.0.0.1:8799';
const write = process.argv.includes('--write');
// Every published HTML route is classified. Redirects lead to an active page; callbacks
// and the radio widget have their own UI contracts and are covered by page smoke checks.
const SPECIAL = new Set(['oauth-callback.html', 'telegram-callback.html', 'contact-verification.html', 'radio-widget.html']);
const published = readdirSync('.').filter(path => path.endsWith('.html')).sort();
const redirects = published.filter(path => /<meta\s+http-equiv=["']refresh["']/i.test(readFileSync(path, 'utf8')));
const active = published.filter(path => !redirects.includes(path) && !SPECIAL.has(path));
if (published.length < 93 || active.length < 68 || SPECIAL.size !== [...SPECIAL].filter(path => published.includes(path)).length) {
  throw Error(`Visual route inventory incomplete: ${published.length} public routes, ${active.length} active pages`);
}
const variants = ['study.html?type=eoppep', 'practice.html?type=skills', 'theory.html?view=catalog',
  'theory.html?mode=exam&section=practice', 'seminar-prep.html?section=study&unit=1#bls',
  'seminar-prep.html?section=practice#bls', 'study.html?type=saek', 'study.html?type=seminars',
  'practice.html?type=seminars', 'saek-course-10.html#lesson-7', 'saek-course-16.html#lesson-7'];
const PAGES = process.env.ONLY ? process.env.ONLY.split(',') : [...active, 'ui-tools/anatomy-3d/index.html', 'ui-tools/anatomy-3d/exploded/index.html', ...variants];
const RULES = {
  D4: 'Μέγεθος τίτλου και μενού, πλάτος περιεχομένου και κοινό στυλ',
  A3: 'Ειδοποιήσεις και ενημέρωση χωρίς επικάλυψη ή χαμένες εγγραφές',
  A1: 'Πάνω μπάρα ημιδιάφανη με θόλωμα, χωρίς σκιά', A2: 'Αναζήτηση ως εικονίδιο, χωρίς ετικέτα έκδοσης δίπλα στο λογότυπο', B1: 'Πλαϊνό μενού στο φόντο της σελίδας, χωρίς θόλωμα',
  B3: 'Τρέχουσα ενότητα: απαλό μπλε, ίδια παντού', G1: 'Κάτω μπάρα κινητού με θόλωμα', G2: 'Πέντε ίσες καρτέλες κινητού χωρίς κενό',
  D1: 'Φόντο σελίδας #f5f5f7 / #000', D2: 'Ένας τίτλος h1, χωρίς ετικέτα από πάνω', D3: 'Όχι μακριά παράγραφος κάτω από τον τίτλο',
  E1: 'Κάρτες συμπαγείς #fff / #1c1c1e', E2: 'Χωρίς γυαλάδα, διαβαθμίσεις, λάμψη, θόλωμα σε κάρτες',
  Z1: 'Κύριο κουμπί απλό μπλε χωρίς λάμψη', Z3: 'Κουμπιά ≥ 44 px', H1: 'Χωρίς emoji', H2: 'Χωρίς ΚΕΦΑΛΑΙΑ', H3: 'Αντίθεση κειμένου ≥ 3:1',
  H4: 'Χωρίς παλιά πράσινα/navy επιφάνειες', H5: 'Μεγάλοι αριθμοί 26px και βοηθητικό κείμενο 13,5px', F1: 'Στην Αρχική φαίνεται μόνο η προεπισκόπηση της Ενημέρωσης',
  F5: 'Σημειώσεις και αναφορά στις ερωτήσεις ανάπτυξης και πολλαπλής επιλογής',
  F4: 'Επείγοντα τηλέφωνα, κατάλογοι νοσοκομείων και πηγές ανά περιοχή',
  F3: 'Αναζήτηση φαρμάκων, ενδείξεις και φίλτρα',
  F2: 'Συνέχεια, πλάνο, διαδρομές μελέτης και αγαπημένα εργαλεία',
  S1: 'Μία ενότητα πηγών στο τέλος, χωριστά από τις σημειώσεις και την πλοήγηση',
  L1: 'Αυτοέλεγχος μαθήματος στη δεξιά στήλη ή πλήρης οθόνη με επιστροφή στο κινητό' };

// A previous document can interrupt navigation. Retry once from a blank document.
// HTTP errors and a missing second response must still fail the check.
async function openRoute(page, url) {
  let response = await page.goto(url, {waitUntil:'commit'}).catch(error => {
    console.warn('Interrupted navigation', url, error.message.slice(0,120));
    return null;
  });
  if (!response) {
    // Let Chromium finish committing its network error page before retrying.
    await page.waitForTimeout(500);
    await page.goto('about:blank');
    response = await page.goto(url, {waitUntil:'commit', timeout:30000});
  }
  if (!response?.ok()) throw Error('Αποτυχία φόρτωσης ' + (response?.status() ?? url));
  await page.waitForLoadState('domcontentloaded', {timeout:30000});
}

async function checkGuide(page) {
  const size = page.viewportSize();
  try {
    await page.setViewportSize({width:320,height:568});
    await page.evaluate(() => {
      const topics = [...document.querySelectorAll('details.man-card')];
      if (!topics.length) throw Error('Δεν βρέθηκαν ενότητες οδηγού');
      for (const open of [false, true]) {
        for (const topic of topics) topic.open = open;
        if (document.documentElement.scrollWidth > innerWidth || topics.some(t => t.scrollWidth > t.clientWidth + 1)) {
          throw Error('Οριζόντια κύλιση στα 320 px');
        }
      }
    });
  } finally { await page.setViewportSize(size); }
}

async function startPractice(page, format) {
  await page.locator('#begin').waitFor({state:'visible', timeout:7000});
  await page.evaluate(value => {
    const type = document.querySelector('#qtype');
    type.value = value;
    type.dispatchEvent(new Event('change', {bubbles:true}));
    document.querySelector('#begin').click();
  }, format);
}

async function checkSeminarQuestions(page) {
  const link = page.locator('#seminars a[href^="theory.html"]');
  await link.press('Enter');
  await page.waitForURL(/\/theory\.html\?/);
  await page.locator('#matches').filter({hasText: /ερωτήσεις/}).waitFor();
  if (await page.locator('#qtype').inputValue() !== 'mcq' ||
      !/^121 /.test(await page.locator('#matches').innerText()))
    throw Error('Το Υλικό των σεμιναρίων πρέπει να ανοίγει τις 121 ερωτήσεις πολλαπλής επιλογής.');
}

async function checkSupplementaryNotes(page) {
  await startPractice(page, 'mcq');
  const panel = page.locator('#supplementaryPanel');
  const prompt = panel.locator('#additionalQuestionNote');
  const solution = panel.locator('#additionalExplanationNote');
  const flag = panel.locator('#additionalExplanationReport');
  await prompt.waitFor({state:'visible', timeout:6000});
  const question = panel.locator('#additionalQuestion');
  const first = await question.getAttribute('data-report-question');
  if (!first || await solution.count() || await flag.count()) throw Error('Πρόωρη εμφάνιση εξήγησης');
  await panel.locator('.supplementary-mixed-options button').first().evaluate(button => button.click());
  await solution.waitFor({state:'visible', timeout:6000});
  const references = panel.locator('details.compact-sources');
  await references.waitFor({state:'attached', timeout:6000});
  const valid = await references.evaluate(el => {
    const icon = el.querySelector('summary');
    return !el.open && icon.offsetWidth === 44 && icon.offsetHeight === 44
      && getComputedStyle(icon, '::before').fontSize === '14px' && !!el.querySelector('p small');
  });
  if (!valid) throw Error('Πηγές συμπληρωματικής άσκησης');
  await flag.waitFor({state:'visible', timeout:6000});
  const key = await flag.getAttribute('data-explanation-report');
  if (!key || key === first || await references.getAttribute('data-points') !== first + ' ' + key) {
    throw Error('Η αναφορά της εξήγησης δεν αντιστοιχεί στην τεκμηρίωσή της');
  }
  await panel.getByRole('button', {name:'Επόμενη ερώτηση', exact:true}).evaluate(button => button.click());
  await prompt.waitFor({state:'visible', timeout:6000});
  if (await question.getAttribute('data-report-question') === first || await solution.count() || await flag.count() || await references.count()) {
    throw Error('Η προηγούμενη άσκηση διατήρησε την εξήγηση ή τις πηγές της');
  }
  await panel.getByRole('button', {name:'Ρυθμίσεις εξάσκησης'}).evaluate(button => button.click());
}

async function checkPracticeNotes(page) {
  await startPractice(page, 'written');
  const title = page.locator('#qtitle');
  const note = page.locator('#qtitleNote');
  await note.waitFor({state:'visible', timeout:6000});
  const first = await title.getAttribute('data-report-question');
  const compact = await note.evaluate(button => {
    const r = button.getBoundingClientRect();
    const flag = document.querySelector('#qtitleReport').getBoundingClientRect();
    return r.width >= 44 && r.height >= 44 && flag.width >= 44 && flag.height >= 44
      && r.right <= flag.left && Math.abs(r.top - flag.top) < 2;
  });
  if (!first || !compact || await page.locator('#solutionTextNote,#solutionTextReport').count()) throw Error('Ενέργειες ερώτησης');
  await page.locator('#showAnswer').evaluate(button => button.click());
  await page.locator('#solutionTextNote').waitFor({state:'visible', timeout:6000});
  await page.locator('#solutionTextReport').waitFor({state:'visible', timeout:6000});
  const answerKey = 'L-e-' + first.slice(4).replace('-', '') + '-a';
  if (await page.locator('#solutionText').getAttribute('data-catalog-point') !== answerKey) {
    throw Error('Η ενδεικτική απάντηση χρειάζεται ξεχωριστή αναφορά');
  }
  await page.locator('#next').evaluate(button => button.click());
  await note.waitFor({state:'visible', timeout:6000});
  if (await title.getAttribute('data-report-question') === first || await page.locator('#solutionTextNote,#solutionTextReport').count()) {
    throw Error('Η προηγούμενη λύση έμεινε στην επόμενη ερώτηση');
  }
  await page.locator('#end').evaluate(button => button.click());
}

async function checkChapterMenu(page) {
  const menu = page.locator('.b-menu');
  await menu.press('Enter', {timeout:4000});
  await page.waitForFunction(() => history.state?.ekabLayer &&
    document.querySelector('#b-side').contains(document.activeElement), null, {timeout:4000});
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !history.state?.ekabLayer, null, {timeout:4000});
  // A chapter fragment can clear the focus after popstate.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  if (!await menu.evaluate(b => b === document.activeElement && b.getAttribute('aria-expanded') === 'false')) {
    throw Error('Η εστίαση δεν επέστρεψε στο κουμπί του μενού');
  }
}

async function checkRoleCard(page, phone) {
  const create = page.getByRole('button', {name:'Δημιουργία άσκησης', exact:true});
  const join = page.getByRole('button', {name:'Συμμετοχή σε άσκηση', exact:true});
  await create.waitFor({timeout:5000});
  const ready = await page.locator('#entry').evaluate((entry, mobile) => {
    const buttons = [...entry.querySelectorAll('button')].map(button => button.getBoundingClientRect());
    if (buttons.length !== 2) return false;
    const [first, second] = buttons;
    return (mobile ? first.bottom <= second.top : first.right <= second.left) &&
      buttons.every(box => box.width >= 44 && box.height >= 44 && box.bottom <= innerHeight && box.right <= innerWidth);
  }, phone);
  if (!ready) throw Error('Τράπουλα · πρώτη οθόνη');
  await join.press('Enter');
  const code = page.locator('#joinCode');
  if (!await code.evaluate(input => input === document.activeElement)) throw Error('Τράπουλα · κωδικός');
  await code.fill('123');
  await code.press('Enter');
  if (await code.evaluate(input => input.validity.valid)) throw Error('Τράπουλα · μη έγκυρος κωδικός');
  await page.locator('#cancelJoin').press('Enter');
  const endpoint = '**/deck/api';
  const config = {cases:[{title:'Άσκηση',source:'Δοκιμή πηγής',roles:['medic1','patient']}],
    roles:[{id:'medic1',name:'Διασώστης'},{id:'patient',name:'Ασθενής'}]};
  const respond = route => route.fulfill({json:config,headers:{'Access-Control-Allow-Origin':'*'}});
  await page.route(endpoint, respond);
  try {
    await create.press('Enter');
    const roles = page.locator('#config .roles input');
    await roles.first().waitFor({timeout:5000});
    await roles.first().press('Space');
    if (!await page.locator('#create').isDisabled()) throw Error('Τράπουλα · πλήθος ρόλων');
    await roles.first().press('Space');
    if (!await page.locator('#create').isEnabled()) throw Error('Τράπουλα · επιλογή ρόλου');
    const info = page.locator('#guide summary');
    const source = page.locator('#scenarioSource');
    if (!await info.evaluate(node => {
      const box = node.getBoundingClientRect();
      return node.textContent === 'ⓘ' && node.hasAttribute('aria-label') &&
        getComputedStyle(node).fontSize === '14px' && box.width >= 44 && box.height >= 44;
    }) || await source.isVisible() || (await page.locator('#source').innerText()).includes(config.cases[0].source))
      throw Error('Τράπουλα · κλειστές πηγές');
    await info.press('Enter');
    if (!await source.isVisible() || !(await source.innerText()).includes(config.cases[0].source))
      throw Error('Τράπουλα · πηγή περιστατικού');
    await info.press('Space');
    if (await source.isVisible()) throw Error('Τράπουλα · κλείσιμο πηγών');
  } finally {
    await page.unroute(endpoint, respond);
  }
}

async function checkDirectory(page, phone) {
  await page.evaluate(isPhone => {
    const picker = document.querySelector('#areaSelect');
    const emergency = document.querySelector('.contact-emergency');
    const contacts = document.querySelector('#hospitalResults');
    const keys = Array.from(picker.options, option => option.value);
    const numbers = Array.from(emergency.querySelectorAll('a[href^="tel:"]'));
    const rect = element => element.getBoundingClientRect();
    const fits = element => rect(element).height >= 44 && rect(element).width >= 44;
    if (numbers.map(a => a.href).join() !== 'tel:112,tel:166' || !numbers.every(fits)
        || rect(emergency).bottom > rect(picker).top) throw Error('Επείγοντα τηλέφωνα');
    const positioned = isPhone ? rect(picker).bottom <= rect(contacts).top : rect(picker).right <= rect(contacts).left;
    if (picker.disabled || !fits(picker) || !positioned) throw Error('Επιλογή περιοχής');
    const panels = [...contacts.querySelectorAll('[data-hospital-area]')];
    const refs = [...document.querySelectorAll('[data-area-sources]')];
    if (!keys.length || keys.length !== new Set(keys).size || keys.length !== panels.length
        || keys.length !== refs.length) throw Error('Πλήθος καταλόγων');
    const initial = picker.value;
    const select = key => {
      picker.value = key;
      picker.dispatchEvent(new Event('change', {bubbles:true}));
    };
    function verify(key) {
      select(key);
      const shown = panels.filter(p => !p.hidden);
      const sources = refs.filter(r => !r.hidden);
      if (shown.length !== 1 || shown[0].dataset.hospitalArea !== key
          || sources.length !== 1 || sources[0].dataset.areaSources !== key) throw Error('Περιοχή ' + key);
      const calls = [...shown[0].querySelectorAll('a.contact-call')];
      const valid = a => /^tel:\+30\d{10}$/.test(a.href) && a.href.slice(7) === a.querySelector('small').textContent.replace(/\D/g, '') && fits(a);
      if (!calls.length || !calls.every(valid)) throw Error('Τηλέφωνα ' + key);
      const date = sources[0].querySelector('time')?.dateTime;
      if (!sources[0].querySelector('a[href^="https://"]') || !/^\d{4}-\d{2}-\d{2}$/.test(date)
          || !Number.isFinite(Date.parse(date))) throw Error('Πηγή ή ημερομηνία ' + key);
    }
    function checkSearch() {
      const field = document.querySelector('#hospitalFilter');
      if (!field || !fits(field)) throw Error('Αναζήτηση στον κατάλογο');
      function search(text, expected) {
        field.value = text;
        field.dispatchEvent(new Event('input', {bubbles:true}));
        const found = panels.filter(p => !p.hidden).map(p => p.dataset.hospitalArea).sort((a,b) => a.localeCompare(b));
        const linked = refs.filter(r => !r.hidden).map(r => r.dataset.areaSources).sort((a,b) => a.localeCompare(b));
        if (found.join() !== expected || linked.join() !== expected) throw Error('Αναζήτηση και πηγές ' + text);
      }
      select('attiki');
      search('Ιπποκρατειο', 'attiki,kos,thessaloniki4');
      search('ΠΑΤΡΑ καραμανδ', 'patra');
      search('δενυπαρχειαυτο', '');
      search('', 'attiki');
      search('213 207 9100', 'piraeus');
      verify('ioannina');
      if (field.value) throw Error('Καθαρισμός αναζήτησης κατά την αλλαγή περιοχής');
    }
    try {
      keys.forEach(verify);
      checkSearch();
    } finally { select(initial); }
  }, phone);
}

async function checkPassageMenu(page) {
  const passage = page.locator('#seminarUnitAvoid .gs-passage');
  await passage.waitFor({state:'visible', timeout:6000});
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const hold = async () => {
    await passage.evaluate(e => e.scrollIntoView({block:'center', behavior:'instant'}));
    await passage.scrollIntoViewIfNeeded({timeout:4000});
    return passage.evaluate(async e => {
      // A scroll during a hold is intentionally treated as a cancelled gesture.
      let moved = false;
      const onScroll = () => { moved = true; };
      const touch = {bubbles:true, isPrimary:true, pointerType:'touch', pointerId:41, button:0};
      window.addEventListener('scroll', onScroll, true);
      try {
        e.dispatchEvent(new PointerEvent('pointerdown', touch));
        await new Promise(resolve => setTimeout(resolve, 520));
        e.dispatchEvent(new PointerEvent('pointerup', touch));
      } finally { window.removeEventListener('scroll', onScroll, true); }
      const menu = document.querySelector('.ls-touch-actions:popover-open');
      if (!menu) return moved ? 'scroll' : 'missing';
      // Simulate the release landing on the last option before a new press.
      menu.lastElementChild.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true, detail:1}));
      return menu.matches(':popover-open') ? 'open' : 'activated';
    });
  };
  const first = await hold();
  const result = first === 'scroll' ? await hold() : first;
  if (result === 'activated') throw new Error('Η παρατεταμένη αφή ενεργοποίησε επιλογή του μενού');
  if (result !== 'open') throw new Error('Δεν άνοιξε το μενού κειμένου · ' + result);
  const menu = page.locator('.ls-touch-actions:popover-open');
  await menu.getByRole('button', {name:'Κλείσιμο'}).click({timeout:4000});
  if (await menu.count()) throw new Error('Η νέα επιλογή δεν έκλεισε το μενού');
}

async function checkSearchForm(page, phone) {
  const selector = page.locator('#globalSearchType');
  const summary = page.locator('#searchOptions > summary');
  const input = page.locator('#globalSearchPageInput');
  const ready = await page.evaluate(phone => {
    const rect = s => document.querySelector(s).getBoundingClientRect();
    const button = rect('#globalSearchForm button');
    const choices = rect('#searchOptions > summary');
    const reachable = innerWidth > 540 || innerHeight < 600 || innerWidth >= innerHeight ||
        (button.bottom >= innerHeight / 2 && button.bottom < innerHeight);
      return reachable && button.height >= 44 && choices.height >= 44 &&
      (phone ? choices.top >= button.bottom : choices.left >= button.right);
  }, phone);
  if (!ready || await selector.isVisible()) throw new Error('Θέση επιλογών στην αναζήτηση');
  const initial = page.url();
  await input.fill('ΚΑΡΠΑ');
  await summary.press('Enter');
  await selector.selectOption('saek');
  await summary.press('Space');
  if (page.url() !== initial || await selector.isVisible() ||
      !(await summary.innerText()).includes('Μαθήματα ΣΑΕΚ') ||
      await input.inputValue() !== 'ΚΑΡΠΑ' ||
      await input.evaluate(e => new FormData(e.form).get('type')) !== 'saek') {
    throw new Error('Χάθηκε η κατηγορία ή ο όρος πριν από την αναζήτηση');
  }
}

async function checkDrugCatalog(page, phone) {
  // A note must target only the exercise prompt, never a choice or the result.
  await page.waitForFunction(() => {
    const matches = (selector, prefix) => {
      const row = document.querySelector(selector);
      const prompt = row?.querySelector('h3[data-study-point]');
      return prompt?.dataset.studyPoint.startsWith(prefix) &&
        prompt.querySelector('.gs-passage')?.textContent === prompt.textContent &&
        row.querySelectorAll('.ls-note').length === 1 && row.querySelectorAll('.lab-report').length === 1;
    };
    return matches('#quiz .ph-task', 'L-ph-') && matches('#clinicalThinking .ph-task', 'P-');
  }, null, {timeout:5000});
  const count = await page.locator('#drugResults .ph-card').count();
  const controls = page.locator('#drugOptions > summary');
  const search = page.locator('#drugSearch');
  const category = page.locator('#categoryFilter');
  if (!count || await category.isVisible()) throw new Error('Κατάλογος ή αρχική θέση φίλτρων');
  const ready = await page.evaluate(phone => {
    const rect = s => document.querySelector(s).getBoundingClientRect();
    const notice = rect('.ph-study-notice');
    const options = rect('#catalog');
    return notice.height > 0 && rect('#drugSearch').bottom < innerHeight &&
      (phone ? options.top >= notice.bottom : options.left >= notice.right) &&
      Array.from(document.querySelectorAll('#drugResults .ph-tag')).every(e => e.scrollWidth <= e.clientWidth + 1);
  }, phone);
  if (!ready) throw new Error('Αναζήτηση, επαγγελματικά όρια ή κομμένες ενδείξεις');
  await search.fill('epinephrine');
  const matches = await page.locator('#drugResults .ph-card').count();
  if (!matches || matches >= count) throw new Error('Αναζήτηση καταλόγου');
  await controls.press('Enter');
  await category.selectOption({index:1}, {timeout:3000});
  if (!phone) {
    const alongside = await page.evaluate(() => {
      const results = document.querySelector('#drugResults').getBoundingClientRect();
      const options = document.querySelector('#catalog').getBoundingClientRect();
      return results.right <= options.left && results.top < options.bottom;
    });
    if (!alongside) throw new Error('Οι ρυθμίσεις σπρώχνουν τον κατάλογο κάτω από την πρώτη οθόνη');
  }
  await controls.press('Space');
  await page.locator('#clearDrugFilters').click({timeout:4000});
  if (await search.inputValue() !== 'epinephrine' || await page.locator('#drugResults .ph-card').count() !== matches) {
    throw new Error('Απώλεια αναζήτησης μετά την αφαίρεση φίλτρου');
  }
  await search.press('Enter');
  await page.waitForFunction(() => {
    const heading = document.activeElement;
    const bottom = document.querySelector('.ph-quick-search').getBoundingClientRect().bottom;
    const rect = heading.getBoundingClientRect();
    return heading.matches('#drugResults .ph-section h2') && rect.top >= bottom - 1 && rect.bottom < innerHeight;
  }, null, {timeout:4000});
}

async function checkHomeQuiz(page) {
  const keys = ['ekab.home.widgets.v1','ekab.home.quiz.v1'];
  const saved = await page.evaluate(keys => keys.map(k => localStorage.getItem(k)), keys);
  try {
    await page.evaluate(key => {
      localStorage.setItem(key, JSON.stringify(['quiz']));
      window.dispatchEvent(new Event('ekab:progress-changed'));
    }, keys[0]);
    const quiz = page.locator('.wid-quiz');
    await quiz.locator('#homeQuestionNote').waitFor({state:'visible', timeout:6500});
    const id = await quiz.locator('.w-q').getAttribute('data-quiz-id');
    await quiz.locator('.w-opt').first().evaluate(b => b.click());
    await quiz.locator('#homeExplanationNote').waitFor({state:'visible', timeout:6500});
    await page.evaluate(() => window.dispatchEvent(new Event('ekab:progress-changed')));
    const references = page.locator('main .b-wrap > details.compact-sources');
    if (!id || await quiz.locator('.w-q').getAttribute('data-quiz-id') !== id ||
        !await quiz.locator('.w-opt').first().isDisabled() || !await quiz.locator('[data-next]').isVisible() ||
        !await references.evaluate(el => !el.open && !!el.querySelector('a[href]'))) {
      throw Error('Η ανανέωση άλλαξε την απάντηση ή τις πηγές του κουίζ');
    }
    await quiz.locator('[data-next]').evaluate(b => b.click());
    if (await quiz.locator('.w-q').getAttribute('data-quiz-id') === id || await references.count()) {
      throw Error('Η επόμενη ερώτηση κράτησε στοιχεία της προηγούμενης');
    }
  } finally {
    await page.evaluate(({keys, saved}) => {
      keys.forEach((key, i) => saved[i] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[i]));
      window.dispatchEvent(new Event('ekab:progress-changed'));
    }, {keys, saved});
  }
}

async function checkHome(page, phone) {
  await page.locator('.b-peek-item').first().waitFor({state:'visible', timeout:6000});
  await page.evaluate(async phone => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const hero = box('#cont-go'), today = box('.b-today [data-w="today"]');
    const routes = box('.b-home-routes'), news = box('.b-peek'), cards = box('.b-widgets-sec');
    if (hero.bottom > today.top + 1 || today.bottom > routes.top + 1 ||
        (phone ? routes.bottom > news.top + 1 || news.bottom > cards.top + 1 :
          hero.right > cards.left || Math.abs(news.left - cards.left) > 1)) {
      throw new Error('Σειρά συνέχειας, πλάνου, διαδρομών και Ενημέρωσης');
    }
    const links = [...document.querySelectorAll('.b-home-routes a')];
    const expected = ['saek.html', 'eoppep.html', 'study.html?type=seminars', 'global-standard.html'];
    if (links.length !== expected.length || links.some((a,i) =>
      a.getAttribute('href') !== expected[i] || a.offsetHeight < 44 || a.scrollWidth > a.clientWidth + 1)) {
      throw new Error('Οι τέσσερις διαδρομές μελέτης δεν είναι διαθέσιμες');
    }
    // Read the actual catalogue so a newly added tool cannot silently disappear.
    const html = await (await fetch('tools.html')).text();
    const tools = [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('.b-toolpage .b-glist>a')];
    const key = 'ekab.tools.starred.v1', saved = localStorage.getItem(key);
    const refresh = () => dispatchEvent(new StorageEvent('storage', {key}));
    try {
      localStorage.setItem(key, JSON.stringify(tools.map(a => a.getAttribute('href'))));
      refresh();
      const items = [...document.querySelectorAll('.b-mytools-list > *')];
      if (!tools.length || items.length !== tools.length || items.some((item, i) => {
        const tool = tools[i], path = tool.getAttribute('href');
        return item.textContent !== tool.querySelector('b').textContent.trim() ||
          (path.startsWith('#') ? item.tagName !== 'BUTTON' : item.getAttribute('href') !== path);
      })) throw new Error('Δεν εμφανίστηκαν όλα τα αγαπημένα εργαλεία');
    } finally {
      if (saved === null) localStorage.removeItem(key);
      else localStorage.setItem(key, saved);
      refresh();
    }
  }, phone);
}

async function checkBell(page) {
  const button = page.locator('.b-top .b-bell');
  const panel = page.locator('#b-bell-sheet');
  const key = 'ekab.ui.notifications.v1';
  const original = await page.evaluate(k => localStorage.getItem(k), key);
  try {
    await button.waitFor({state:'visible', timeout:7000});
    await page.evaluate(k => {
      const rows = Array.from({length:21}, (_,i) => ({
        id:'check-'+i, title:'Δοκιμή '+i, body:'α'.repeat(90), at:Date.now(), read:false
      }));
      localStorage.setItem(k, JSON.stringify(rows));
      dispatchEvent(new StorageEvent('storage', {key:k}));
    }, key);
    await button.click({timeout:5000});
    await panel.waitFor({state:'visible', timeout:4000});
    const usable = await panel.evaluate(s => {
      const counter = document.querySelector('.b-bell-n').getBoundingClientRect();
      const dot = document.querySelector('.b-bell .b-news-dot')?.getBoundingClientRect();
      const separate = !dot || dot.right <= counter.left || counter.right <= dot.left || dot.bottom <= counter.top || counter.bottom <= dot.top;
      return separate && counter.width > 0 && s.querySelectorAll('li').length === 21 &&
        s.querySelector('.b-bell-all')?.offsetHeight >= 44 && s.scrollWidth <= s.clientWidth+1;
    });
    if (!usable) throw new Error('Επικάλυψη, κομμένο κείμενο ή ελλιπής λίστα');
    await panel.locator('[data-id="check-0"]').press('Enter', {timeout:3000});
    if (await panel.locator('li.is-new').count() !== 20) throw new Error('Δεν σημειώθηκε η ανάγνωση');
    await panel.locator('.b-bell-all').click({timeout:4000});
    if (await button.locator('.b-bell-n').isVisible()) throw new Error('Παρέμεινε ο αριθμός');
  } finally {
    await page.evaluate(([k, value]) => {
      document.querySelector('#b-bell-sheet:popover-open')?.hidePopover();
      if (value === null) localStorage.removeItem(k); else localStorage.setItem(k,value);
      dispatchEvent(new StorageEvent('storage',{key:k}));
    }, [key,original]);
  }
}

// Page dimensions at the default reading size. The full-screen model viewer has its own toolbar.
function checkDimensions(phone) {
  const issues = [];
  if (document.documentElement.scrollWidth > innerWidth + 1) issues.push('οριζόντια κύλιση');
  if (Array.from(document.styleSheets).some(sheet => /\/legacy\.css(?:[?#]|$)/i.test(sheet.href))) {
    issues.push('φορτώθηκε το legacy.css');
  }
  if (location.pathname.endsWith('/ui-tools/anatomy-3d/exploded/index.html')) return issues;
  const title = Array.from(document.querySelectorAll('.b-page-title')).find(e => e.checkVisibility());
  const size = title && Number.parseFloat(getComputedStyle(title).fontSize);
  if (!size || size < 22 || size > 26) issues.push('τίτλος ' + size + 'px');
  for (const [selector, max] of [['.b-home .b-wrap', 960], ['main.reader-main.ls-wide', 1160]]) {
    if (document.querySelector(selector)?.getBoundingClientRect().width > max + 1) issues.push(selector + ' πάνω από ' + max + 'px');
  }
  if (phone) {
    const tabs = Array.from(document.querySelectorAll('.b-tabbar > a')).filter(a => a.getBoundingClientRect().width > 0 && a.checkVisibility({opacityProperty:true, visibilityProperty:true}));
    if (tabs.length !== 5) issues.push(tabs.length + ' ορατές καρτέλες');
  } else {
    const expected = /\/saek-course-\d{2}\.html$/.test(location.pathname) ? 66 : 216;
    const width = document.querySelector('.b-side')?.getBoundingClientRect().width;
    if (width !== expected) issues.push('πλαϊνό μενού ' + width + 'px αντί ' + expected + 'px');
  }
  return issues;
}

function audit([scheme, phone]) {
  const out = {}; const bad = (r, e) => { (out[r] ||= []).push(typeof e === 'string' ? e : describe(e)); };
  const describe = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.textContent || '').trim().slice(0, 24) + '"');
  const rgb = c => { const m = (c || '').match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
  const alpha = c => { const m = rgb(c); return m.length > 3 ? m[3] : 1; };
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && !e.closest('[hidden],dialog:not([open]),[popover]:not(:popover-open)'); };
  const dark = scheme === 'dark';
  const pageBg = dark ? [0, 0, 0] : [245, 245, 247], cardBg = dark ? [28, 28, 30] : [255, 255, 255];
  const near = (a, b, t = 6) => Math.abs(a[0] - b[0]) <= t && Math.abs(a[1] - b[1]) <= t && Math.abs(a[2] - b[2]) <= t;
  // A1 top bar
  const top = document.querySelector('.b-top');
  if (top) { const s = getComputedStyle(top); if (!/blur/.test(s.backdropFilter || s.webkitBackdropFilter || '')) bad('A1', 'χωρίς θόλωμα'); if (alpha(s.backgroundColor) > 0.95) bad('A1', 'αδιαφανής'); if (s.boxShadow !== 'none') bad('A1', 'σκιά ' + s.boxShadow.slice(0, 40)); } else bad('A1', 'λείπει');
  if (top) { const icon=top.querySelector('.b-search-btn'), field=top.querySelector('.b-search'), version=top.querySelector('.b-ver'); if (!icon || !vis(icon)) bad('A2', 'λείπει το εικονίδιο αναζήτησης'); if (field && vis(field)) bad('A2', 'μόνιμο πεδίο αναζήτησης'); if (version && vis(version)) bad('A2', 'ετικέτα έκδοσης δίπλα στο λογότυπο'); }
  for (const e of document.querySelectorAll('.b-menu-version,.brand-version,#currentAppVersion,#footerAppVersion')) {
    if (vis(e) && e.textContent.trim()) bad('A2', 'αριθμός έκδοσης δίπλα στο περιεχόμενο');
  }
  // B1/B3 side menu (desktop)
  const side = document.querySelector('.b-side');
  if (!phone && side) {
    const s = getComputedStyle(side);
    if (!near(rgb(s.backgroundColor), pageBg) || alpha(s.backgroundColor) < 0.95) bad('B1', 'φόντο ' + s.backgroundColor);
    if (/blur/.test(s.backdropFilter || '')) bad('B1', 'θόλωμα');
    if (s.backgroundImage !== 'none') bad('B1', 'εικόνα φόντου');
    const cur = side.querySelector('a[aria-current="page"]');
    if (cur) { const c = rgb(getComputedStyle(cur).backgroundColor); if (!(c[2] > c[0] + 40 && alpha(getComputedStyle(cur).backgroundColor) < 0.3)) bad('B3', 'τρέχουσα ' + getComputedStyle(cur).backgroundColor); }
  }
  // G1 tab bar (phone)
  const bar = document.querySelector('.b-tabbar');
  if (phone && bar && vis(bar)) {
    const s = getComputedStyle(bar);
    if (!/blur/.test(s.backdropFilter || '')) bad('G1', 'χωρίς θόλωμα');
    if (bar.querySelectorAll('a').length !== 5 || s.gridTemplateColumns.split(' ').filter(Boolean).length !== 5)
      bad('G2', 'οι καρτέλες δεν γεμίζουν πέντε ίσες στήλες');
    // White paper in dark mode and a black photo in light mode give the worst backing colours.
    const luminance = channels => {
      const [r,g,b] = channels.map(v => v/255).map(v => v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
      return 0.2126*r + 0.7152*g + 0.0722*b;
    };
    const opacity = alpha(s.backgroundColor);
    const bg = luminance(rgb(s.backgroundColor).map(c => opacity*c + (1-opacity)*(dark ? 255 : 0)));
    for (const label of bar.querySelectorAll('a span')) {
      const fg = luminance(rgb(getComputedStyle(label).color));
      if ((Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05) < 4.5)
        bad('G1','χαμηλή αντίθεση στην καρτέλα ' + label.textContent.trim());
    }
  }
  if (side && phone) {
    const named = (selector, label) => side.querySelector(selector)?.textContent.includes(label);
    if (!named('.b-side-theme', 'Θέμα') || !named('.b-side-tg', 'Telegram')) bad('G2', 'λείπει το θέμα ή το Telegram από το μενού');
  }
  if (side) {
    const file = location.pathname.split('/').pop();
    const expected = /^saek-course-\d{2}\.html$/.test(file) ? 'Μελέτη'
      : {'algorithms.html':'Μελέτη','case-roleplay.html':'Εργαλεία','pentalepto.html':'Εξάσκηση'}[file];
    const current = document.querySelector((phone ? '.b-tabbar' : '.b-side') + ' > a[aria-current="page"]');
    if (expected && current?.textContent.trim() !== expected) bad('B3', 'αναμένεται η ενότητα ' + expected);
  }
  // D1 page background
  { const b = rgb(getComputedStyle(document.body).backgroundColor), h = rgb(getComputedStyle(document.documentElement).backgroundColor); const bg = alpha(getComputedStyle(document.body).backgroundColor) > 0.5 ? b : h; if (!near(bg, pageBg, 4)) bad('D1', 'φόντο ' + bg.slice(0, 3).join(',')); }
  // D2/D3 title
  const main = document.querySelector('main') || document.body;
  const titles = [...main.querySelectorAll('.b-page-title')].filter(vis);
  const bigOthers = [...main.querySelectorAll('h1,h2,h3')].filter(e => vis(e) && !e.classList.contains('b-page-title') && Number.parseFloat(getComputedStyle(e).fontSize) >= 24);
  if (titles.length !== 1) bad('D2', titles.length + ' τίτλοι σελίδας');
  for (const e of bigOthers) bad('D2', e);
  const h1s = titles;
  if (h1s[0]) { let n = h1s[0].nextElementSibling; for (let i = 0; i < 2 && n; i++, n = n.nextElementSibling) if (n.tagName === 'P' && vis(n) && n.textContent.trim().length > 110) bad('D3', n); }
  // E1/E2 cards
  const CARD = '.b-glist>a,.b-stat,.b-feature,.b-fcard,.b-continue,.b-course-row,.b-cards>a,.panel,.card,article,.source-card,.ph-card,.contact-call,.viewer-column,.inspector,.vs-panel,details.law-item';
  for (const e of main.querySelectorAll(CARD)) {
    if (!vis(e) || e.getBoundingClientRect().width < 120) continue;
    const s = getComputedStyle(e), bgc = rgb(s.backgroundColor), img = s.backgroundImage;
    if (/radial-gradient/.test(img)) bad('E2', e);
    if (/blur/.test(s.backdropFilter || '')) bad('E2', e);
    if (/rgba\(0, 113, 227|rgba\(10, 132, 255/.test(s.boxShadow)) bad('E2', e);
    // Each branch of the alternation consumes at least one character, so this cannot backtrack
    // exponentially. The previous form nested a star over a group that could match nothing.
    const grads = img.match(/linear-gradient\((?:[^()]|\([^()]*\))*\)/g) || [];
    for (const g of grads) { const cols = g.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/gi) || []; if (new Set(cols).size > 1 && !/transparent/.test(g)) { bad('E2', e); break; } }
    const filled = alpha(s.backgroundColor) > 0.5 ? bgc : null;
    const fromImg = (img.match(/rgba?\([^)]*\)/g) || []).find(c => alpha(c) > 0.5);
    const effective = filled || (fromImg ? rgb(fromImg) : null);
    if (e.matches('.b-glist>a,.b-stat,.b-feature,.b-fcard,.ph-card,.source-card,.contact-call,.viewer-column,.inspector') && !(effective && near(effective, cardBg, 8))) bad('E1', e);
  }
  // Z1 primary buttons
  for (const e of main.querySelectorAll('.b-btn:not(.ghost),.btn:not(.ghost):not(.secondary):not(.compact)')) {
    if (!vis(e)) continue; const s = getComputedStyle(e);
    if (/radial-gradient/.test(s.backgroundImage) || /0, 113, 227, 0\.[3-9]|10, 132, 255, 0\.[3-9]/.test(s.boxShadow)) bad('Z1', e);
  }
  // Z3 touch targets
  for (const e of main.querySelectorAll('button,a.btn,a.b-btn,[role=button],select,[role=tab],[role=radio],:is(.man-card,.ph-basics,.ph-disclosure,.saek-visual-fold)>summary')) {
    if (!vis(e) || e.closest('.monitor,svg,.b-tip')) continue; const r = e.getBoundingClientRect();
    if (!phone) {
      if (r.height < 32 && !e.matches('.b-info,.b-finfo')) bad('Z3', e);
      continue;
    }
    // Compact pills use a transparent hit area. A scrolling strip can clip it.
    if (r.width < 44) bad('Z3', e);
    if (r.height >= 44) continue;
    const hit = getComputedStyle(e, '::after');
    const strip = e.closest('#protocol-categories');
    if (hit.content === 'none' || hit.pointerEvents === 'none' || !(parseFloat(hit.height) >= 44)
      || (strip && strip.clientHeight < 44)) bad('Z3', e);
  }
  // H1/H2/H3/H4 text
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const bgOf = e => { while (e) { const s = getComputedStyle(e); if (alpha(s.backgroundColor) > 0.6) return rgb(s.backgroundColor); if (s.backgroundImage !== 'none' && !/url/.test(s.backgroundImage)) { const c = (s.backgroundImage.match(/rgba?\([^)]*\)/g) || []).find(x => alpha(x) > 0.6); if (c) return rgb(c); return null; } e = e.parentElement; } return pageBg; };
  const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const e = n.parentElement; const t = n.textContent.trim(); if (!e || !t || !vis(e) || e.closest('script,style,svg,canvas,iframe,code,kbd,.monitor,textarea,option')) continue;
    if (/\p{Extended_Pictographic}/u.test(t.replace(/[©®™]/g, '')) && !/^[✓✗→←↗›‹·•–—…+−×÷=≥≤±°⌕⌖◈↻⟲⛶]+$/u.test(t)) bad('H1', e);
    const s = getComputedStyle(e), shown = s.textTransform === 'uppercase' ? t.toUpperCase() : t;
    const caps = shown.match(/(?<![Α-ΩΆ-Ώ])[Α-ΩΆ-Ώ]{4,}[\s·,]+[Α-ΩΆ-Ώ]{4,}/);
    if (caps && !/^(ΣΑΕΚ|ΕΟΠΠΕΠ|ΕΚΑΒ|ΠΑΓΝΗ|ΚΑΡΠΑ|ΗΚΓ|ΤΕΠ|ΑΕΑ|ΦΕΚ|ΥΠΕ|ΑΠ|ΜΑΠ|ΣΑΕΚ ΕΚΑΒ|ΕΟΠΠΕΠ ΣΑΕΚ|ΕΟΠΠΕΠ ↔ ΣΑΕΚ)$/.test(caps[0])) bad('H2', e);
    if (+s.opacity < 0.3) continue; const bg = bgOf(e); if (!bg) continue;
    const L1 = lum(rgb(s.color)), L2 = lum(bg), cr = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); if (cr < 3 && e.getBoundingClientRect().width > 4) bad('H3', e.tagName.toLowerCase() + ' "' + t.slice(0, 24) + '" ' + cr.toFixed(1));
  }
  // old V6 greens: any green-tinted large surface or green text/edge that is not a status mark
  const SEMANTIC = '.monitor,.b-hist,.b-calib,.b-week,.b-month,.b-score,.b-ring,.b-labstep,.sl-ok,.sl-verdict,.ok,.correct,.is-correct,.b-wk,.b-day,.lb-icon,.ph-scope-dot,.b-stat-bar,.vs-monitor,.vs-wave,[class*="hl-"],.ecg,canvas,svg';
  const greenish = c => { const [R, G, B] = rgb(c); return alpha(c) > 0.3 && G >= R && G >= B && G - Math.min(R, B) >= 5 && !(B > R + 20); };
  for (const e of main.querySelectorAll('*')) {
    if (!vis(e) || e.closest(SEMANTIC)) continue; const st = getComputedStyle(e), r = e.getBoundingClientRect();
    if (r.width >= 120 && r.height >= 30 && greenish(st.backgroundColor)) bad('H4', e);
    else if (e.childElementCount === 0 && e.textContent.trim() && greenish(st.color) && rgb(st.color)[1] - Math.min(rgb(st.color)[0], rgb(st.color)[2]) >= 15) bad('H4', e);
    else if (r.width >= 120 && greenish(st.borderLeftColor) && Number.parseFloat(st.borderLeftWidth) >= 3) bad('H4', e);
  }
  for (const e of main.querySelectorAll('*')) {
    if (!vis(e) || e.getBoundingClientRect().width < 60 || e.getBoundingClientRect().height < 24) continue;
    const c = getComputedStyle(e).backgroundColor; if (alpha(c) < 0.5) continue; const [R, G, B] = rgb(c);
    if ((G > R + 25 && G > B + 10 && G > 60 && R < 120 && !e.closest('.monitor,.b-hist,.b-calib,.b-week,.b-month,.b-score')) || (B > R + 35 && B > G + 5 && R < 40 && B < 90)) bad('H4', e);
  }
  for (const e of main.querySelectorAll('.b-stat > strong,.b-stat-s')) {
    if (!vis(e)) continue;
    const expected = e.matches('strong') ? 26 : 13.5;
    if (Math.abs(Number.parseFloat(getComputedStyle(e).fontSize) - expected) > 0.1) bad('H5', e);
  }
  const feed=document.querySelector('.enimerosi'); if(feed&&feed.textContent.includes('undefined'))bad('F1','undefined στη Ροή'); if(feed){const vs=s=>{const e=feed.querySelector(s);return !!e&&vis(e);}; const menu=[...feed.querySelectorAll('.enimerosi-menu button')].filter(vis).length; if(vs('.enimerosi-selector-label')||menu!==0)bad('F1','ετικέτα/μενού '+menu); for(const s of ['.enimerosi-head','.enimerosi-tools','.enimerosi-list','.enimerosi-weather','.enimerosi-section','.enimerosi-card'])if(vs(s))bad('F1',feed.querySelector(s));} return out;
}

const browser = await chromium.launch({ timeout: 20000 });
const deadline = setTimeout(() => { void browser.close().catch(() => {}); }, 20 * 60 * 1000);
try {
const totals = Object.fromEntries(Object.keys(RULES).map(k => [k, { fail: 0, examples: [] }]));
let checks = 0, errors = 0;
// The four combinations run at the same time, each in its own context; results are tallied
// afterwards in the fixed order below, so the report reads the same as a one-by-one run.
const combos = [];
for (const scheme of ['light', 'dark']) for (const [name, vp, phone] of [['desktop', { width: 1366, height: 860 }, false], ['phone', { width: 390, height: 844 }, true]]) combos.push({ scheme, name, vp, phone });
const runs = await Promise.all(combos.map(async ({ scheme, vp, phone }) => {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme }); const page = await ctx.newPage(); const results = [];
  page.setDefaultNavigationTimeout(15000);
  try {
  // A saved choice also triggers data-theme selectors that OS emulation alone misses.
  await ctx.addInitScript(choice => {
    if (window.top === window && location.protocol !== 'about:') localStorage.setItem('ekab.theme.v1', choice);
  }, scheme);
  for (const p of PAGES) {
    try {
      await openRoute(page, base + '/' + p);
    } catch (error) {
      results.push([p, { ERR: [String(error).slice(0,160)] }]);
      continue;
    }
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1400);
    // The title is built by script after load; on a busy runner it can take longer than the fixed wait.
    await page.waitForSelector('.b-page-title', { state: 'visible', timeout: 6000 }).catch(() => {});
    const findings = await page.evaluate(audit, [scheme, phone]).catch(e => ({ ERR: [String(e).slice(0, 80)] }));
    const dimensions = await page.evaluate(checkDimensions, phone);
    if (dimensions.length) findings.D4 = dimensions;
    if (p === 'saek-course-02.html' && !findings.ERR) {
      try {
        const chapter = page.locator('details.reader-fold[open]').first();
        await chapter.locator('.ls-acs-quiz .ls-check .ls-note').first().waitFor({state:'attached', timeout:6000});
        const readable = await chapter.evaluate(el => {
          const paragraph = el.querySelector('.ls-acs-core > p');
          const passages = [...paragraph.querySelectorAll(':scope > .ls-passage')];
          const tools = paragraph.nextElementSibling;
          return passages.length > 1 && passages.map(part => part.textContent).join('') === paragraph.textContent &&
            passages.every(part => getComputedStyle(part).display === 'block' &&
              getComputedStyle(part).fontSize === getComputedStyle(paragraph).fontSize) &&
            parseFloat(getComputedStyle(passages[1]).marginBlockStart) > 0 &&
            tools.querySelectorAll('.ls-note').length === 1 && tools.querySelectorAll('.ls-report').length === 1;
        });
        if (!readable) (findings.L1 ||= []).push('έλεγξε τα κενά ανάμεσα στις προτάσεις και τα εργαλεία της παραγράφου');
        const prompts = await chapter.evaluate(el => [...el.querySelectorAll('.ls-acs-quiz .ls-check,.atlas-chapter-practice-inner')]
          .map(item => {
            const row = item.querySelector(':scope > .ls-tools');
            if (row?.querySelectorAll('.ls-note').length !== 1) return 0;
            return Number(row.querySelector('.ls-report')?.dataset.reportPoint);
          }).sort((a,b) => a - b));
        if (prompts.join(',') !== '90,101,102,103,104,105,106') {
          (findings.L1 ||= []).push('λείπει σημείωση ή ακριβής αναφορά στην ανάκληση ή τον αυτοέλεγχο');
        }
        const reasons = await chapter.evaluate(el => [...el.querySelectorAll('.ls-acs-quiz .ls-reason')].filter(p=>{
          const passage = p.querySelector('[data-reason-point]');
          return passage && !passage.querySelector('button') && p.querySelector('.ls-note') &&
            p.querySelector('.ls-report')?.dataset.reasonReport === passage.dataset.reasonPoint;
        }).length);
        if (reasons !== 12) (findings.L1 ||= []).push('λείπει ενέργεια σε εξήγηση αυτοελέγχου');
        const chapterId = (await chapter.getAttribute('id', {timeout: 6000})).slice(7);
        const sources = page.locator('.course-sources .compact-sources .ls-review:not([hidden])[data-chapter="' + chapterId + '"]');
        await sources.waitFor({state:'attached', timeout:6000});
        const discreet = await page.locator('.course-sources details.compact-sources > summary').first().evaluate(s => {
          const r = s.getBoundingClientRect();
          const icon = getComputedStyle(s, '::before');
          return !s.parentNode.open && r.width === 44 && r.height === 44 &&
            icon.width === '14px' && icon.height === '14px' && getComputedStyle(s).overflow === 'hidden';
        });
        if (!discreet) (findings.L1 ||= []).push('το κλειστό ⓘ χρειάζεται σύμβολο 14 px και περιοχή αφής 44 × 44 px');
        const compactTitle = await page.locator('.course-sources details.compact-sources').first().evaluate(panel => {
          const label = panel.querySelector(':scope > summary');
          const heading = label.querySelector('h2');
          const wasOpen = panel.open;
          try {
            panel.open = true;
            const size = parseFloat(getComputedStyle(label).fontSize);
            const target = Math.max(13, .8 * parseFloat(getComputedStyle(document.documentElement).fontSize));
            return Math.abs(size - target) < .1 && label.offsetHeight >= 44 &&
              (!heading || Math.abs(parseFloat(getComputedStyle(heading).fontSize) - size) < .1);
          } finally {
            panel.open = wasOpen;
          }
        });
        if (!compactTitle) (findings.L1 ||= []).push('ο τίτλος των πηγών πρέπει να ακολουθεί το μικρό κείμενο και να κλείνει με πάτημα 44 px');
        if (!await sources.locator('a[href]').count() || await chapter.locator('.ls-acs-quiz a[href]').count()) {
          (findings.L1 ||= []).push('οι πηγές της άσκησης λείπουν από το τέλος του μαθήματος ή εμφανίζονται στις απαντήσεις');
        }
        if (phone) {
          const summary = page.locator('details.reader-fold[open] .knowledge-check > summary').first();
          await summary.waitFor({ state: 'visible', timeout: 6000 });
          await summary.scrollIntoViewIfNeeded();
          const before = await page.evaluate(() => scrollY);
          await summary.dispatchEvent('click');
          const full = await page.locator('dialog.ls-exercise-dialog[open]').evaluate(d => {
            const r = d.getBoundingClientRect(); return r.width >= innerWidth - 1 && r.height >= innerHeight - 1;
          });
          if (!full) (findings.L1 ||= []).push('η άσκηση δεν γέμισε την οθόνη');
          const questions = page.locator('dialog.ls-exercise-dialog[open] .ls-acs-quiz .ls-check');
          await questions.first().locator('summary').click({timeout:5000});
          const choice = questions.first().locator('label').first();
          await choice.click({timeout:5000});
          const size = await choice.boundingBox();
          await questions.nth(1).locator('summary').click({timeout:5000});
          const grouped = await questions.evaluateAll(items =>
            items.length === 6 && items[1].open && items.filter(item => item.open).length === 1 &&
            items[0].querySelector('input').checked);
          if (!grouped || !size || size.height < 52) (findings.L1 ||= []).push('αυτοέλεγχος: μία ανοιχτή ερώτηση, διατήρηση επιλογής και ύψος απάντησης');

          await page.goBack({ waitUntil: 'domcontentloaded' });
          await page.locator('dialog.ls-exercise-dialog[open]').waitFor({ state: 'detached', timeout: 6000 });
          await page.waitForTimeout(550);
          const after = await page.evaluate(() => ({ y: scrollY, restored: !!document.querySelector('details.reader-fold[open] .b-group .knowledge-check') }));
          if (!after.restored || Math.abs(after.y - before) > 8) (findings.L1 ||= []).push('το Πίσω δεν επέστρεψε στην ίδια θέση');
          // A delayed history correction must not undo new reading input.
          await summary.dispatchEvent('click');
          await page.locator('.ls-exercise-back').click();
          await page.waitForFunction(() => !history.state?.__lessonExercise);
          const chosen = await page.evaluate(() => {
            const deltaY = scrollY > 200 ? -160 : 160;
            dispatchEvent(new WheelEvent('wheel', { deltaY }));
            scrollBy({ top: deltaY, behavior: 'instant' });
            return scrollY;
          });
          await page.waitForTimeout(550);
          const finalY = await page.evaluate(() => scrollY);
          if (Math.abs(chosen - after.y) < 80 || Math.abs(finalY - chosen) > 8) {
            (findings.L1 ||= []).push('η επιστροφή από άσκηση ακύρωσε τη νέα κύλιση');
          }
        } else {
          const aside = page.locator('details.reader-fold[open] .ls-exercise-aside').first();
          await aside.waitFor({ state: 'attached', timeout: 6000 });
          const initial = await aside.evaluate(e => ({ moved: !!e.querySelector(':scope>.knowledge-check'), imageFirst: !!e.parentElement.querySelector('.saek-study-images.ls-aside-on') }));
          if (!initial.moved || !initial.imageFirst) (findings.L1 ||= []).push('η άσκηση δεν βρίσκεται δεξιά ή η εικόνα δεν εμφανίστηκε πρώτη');
          // Check actual positions. A visible grid cell can still scroll above the viewport.
          await chapter.locator('.ls-acs-core').first().evaluate(el => el.scrollIntoView({block:'start', behavior:'instant'}));
          await page.waitForTimeout(200);
          const alongside = await chapter.evaluate(el => {
            const tabs = el.querySelector('.ls-aside-tabs');
            const images = el.querySelector('.saek-study-images.ls-aside-on');
            if (!tabs || !images) return false;
            const controls = tabs.getBoundingClientRect();
            const panel = images.getBoundingClientRect();
            return controls.top >= 54 && controls.bottom <= panel.top && panel.bottom <= innerHeight &&
              panel.width > 0 && panel.height > 0 && [...tabs.querySelectorAll('button')].every(button => {
                const b = button.getBoundingClientRect();
                return button.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2));
              });
          });
          if (!alongside) (findings.L1 ||= []).push('στην κύλιση η δεξιά στήλη ή οι επιλογές της χάνονται από την οθόνη');
          await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
          await page.waitForTimeout(200);
          if (!(await aside.evaluate(e => e.classList.contains('ls-aside-on') && getComputedStyle(e).display !== 'none')))
            (findings.L1 ||= []).push('η άσκηση δεν εμφανίστηκε αυτόματα δεξιά στο τέλος της ανάγνωσης');
        }
        // Check before queued toggle events can hide a stale bibliography.
        const switched = await page.evaluate(async () => {
          const panel = document.querySelector('.course-sources details.compact-sources');
          const current = document.querySelector('details.reader-fold[open]');
          const other = document.querySelector('details.reader-fold[id^="lesson-"]:not([open])');
          const id = other.id.slice(7);
          try {
            panel.open = true;
            current.open = false;
            other.open = true;
            await Promise.resolve();
            const notes = panel.querySelectorAll('.ls-review:not([hidden])');
            const images = panel.querySelectorAll('.saek-chapter-credits:not([hidden])');
            return !panel.open && notes.length === 1 && notes[0].dataset.chapter === id &&
              [...images].every(group => group.dataset.chapter === id);
          } finally {
            panel.open = false;
            other.open = false;
            current.open = true;
          }
        });
        if (!switched) (findings.L1 ||= []).push('έμειναν πηγές του προηγούμενου κεφαλαίου');
      } catch (e) { (findings.L1 ||= []).push('ο αυτοέλεγχος δεν λειτούργησε: ' + String(e).slice(0, 80)); }
    }
    if (p === 'theory.html?view=catalog' && !findings.ERR) {
      try {
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.locator('#allQuestionsList .all-question-item').first().evaluate(e => e.click(), null, {timeout:8000});
        const notes = page.locator('#catalogReaderNotes > summary');
        const details = page.locator('#catalogReferences');
        await notes.waitFor({state:'visible', timeout:5000});
        if (await notes.evaluate(e => e.parentNode.classList.contains('compact-sources'))) {
          (findings.S1 ||= []).push('οι σημειώσεις εμφανίζονται ως πηγές');
        }
        const question = page.locator('#catalogReaderQuestion');
        const first = await question.getAttribute('data-report-question');
        await page.locator('#catalogReaderReadySos .catalog-more').first().waitFor({state:'visible', timeout:6000});
        const prefix = 'L-e-' + first.slice(4).replace('-', '') + '-';
        const passages = await page.locator('#catalogReaderContent [data-catalog-point]').evaluateAll(nodes =>
          nodes.map(node => node.dataset.catalogPoint));
        if (passages[0] !== first || passages[1] !== prefix + 'a' ||
            passages.slice(2).some((key, i) => key !== prefix + 's' + (i + 1))) {
          throw Error('Λάθος αντιστοίχιση ενδεικτικής απάντησης ή SOS');
        }
        await details.locator('summary').evaluate(e => e.click());
        await page.locator('#catalogReaderNext').evaluate(e => e.click());
        if (!first || await question.getAttribute('data-report-question') === first || await details.evaluate(e => e.open)) {
          (findings.S1 ||= []).push('η επόμενη ερώτηση δεν άλλαξε μαζί με τις πηγές σε μειωμένη κίνηση');
        }
      } catch (e) { (findings.S1 ||= []).push('κατάλογος ΕΟΠΠΕΠ · ' + String(e).slice(0,80)); }
      finally { await page.emulateMedia({reducedMotion:'no-preference'}); }
    }
    if (p === 'seminar-prep.html?section=study&unit=1#bls' && !findings.ERR) {
      try { await checkPassageMenu(page); }
      catch (e) { (findings.S1 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'theory.html?mode=exam&section=practice' && !findings.ERR) {
      try { await checkPracticeNotes(page); await checkSupplementaryNotes(page); }
      catch (e) { (findings.F5 ||= []).push(String(e).slice(0,120)); }
    }
    if (phone && ['manual.html','legal.html'].includes(p) && !findings.ERR) {
      try { await checkGuide(page); }
      catch (e) { (findings.D4 ||= []).push(String(e).slice(0,120)); }
    }
    if (phone && p === 'saek-course-10.html#lesson-7' && !findings.ERR) {
      try { await checkChapterMenu(page); }
      catch (e) { (findings.F4 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'case-roleplay.html' && !findings.ERR) {
      try { await checkRoleCard(page, phone); }
      catch (e) { (findings.F4 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'contacts.html' && !findings.ERR) {
      try { await checkDirectory(page, phone); }
      catch (e) { (findings.F4 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'search.html' && !findings.ERR) {
      try { await checkSearchForm(page, phone); }
      catch (e) { (findings.F3 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'farmaka.html' && !findings.ERR) {
      try { await checkDrugCatalog(page, phone); }
      catch (e) { (findings.F3 ||= []).push(String(e).slice(0,120)); }
    }
    if (['practical_exam.html','global-standard.html','mentor-ecg.html'].includes(p) && !findings.ERR) {
      const touch = await page.evaluate(route => {
        const [selector, count] = {
          'practical_exam.html':['.practical-jump a,.practical-external-video',12],
          'global-standard.html':['#tab-learn,#tab-exam',2],
          'mentor-ecg.html':['#ecg-rate',1]
        }[route];
        const targets = [...document.querySelectorAll(selector)];
        // Check the minimum on collapsed controls without opening third-party video frames.
        return targets.length === count && targets.every(el => {
          const box = el.getBoundingClientRect();
          return el.closest('details:not([open])') ? parseFloat(getComputedStyle(el).minHeight) >= 44
            : box.width >= 44 && box.height >= 44;
        });
      }, p);
      if (!touch) (findings.Z3 ||= []).push('λείπει χειριστήριο ή η περιοχή αφής του είναι μικρότερη από 44 px');
    }
    if ((p === 'farmaka.html' || p === 'practical_exam.html') && !findings.ERR) {
      if (await page.locator('details.compact-sources').count() !== 1) {
        (findings.S1 ||= []).push('αναμένεται ένα μόνο ⓘ για τις πηγές');
      }
    }
    if (p === 'study.html?type=seminars' && !findings.ERR) {
      try { await checkSeminarQuestions(page); }
      catch (e) { (findings.F5 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'study.html' && !findings.ERR) {
      try { await checkBell(page); }
      catch (e) { (findings.A3 ||= []).push(String(e).slice(0,120)); }
    }
    if (p === 'index.html' && !findings.ERR) {
      try { await checkHome(page, phone); await checkHomeQuiz(page); }
      catch (e) { (findings.F2 ||= []).push(String(e).slice(0,120)); }
      try {
        await page.locator('.b-search-btn').click();
        if (!(await page.locator('#b-q').evaluate(e => document.activeElement === e)) || !(await page.locator('.b-search').isVisible()))
          (findings.A2 ||= []).push('το εικονίδιο δεν άνοιξε την αναζήτηση');
        const fits = await page.locator('#b-finder').evaluate(dialog => {
          const r = dialog.getBoundingClientRect();
          const centered = Math.abs(r.x * 2 + r.width - innerWidth) <= 2 &&
            Math.abs(r.y * 2 + r.height - innerHeight) <= 2;
          const mobile = Math.abs(r.height - (visualViewport?.height || innerHeight)) <= 2 &&
            Math.abs(r.width - innerWidth) <= 2;
          return dialog.matches(':modal') && dialog.scrollWidth <= dialog.clientWidth + 1 &&
            (innerWidth < 900 ? mobile : centered && r.width < innerWidth);
        });
        if (!fits) (findings.A2 ||= []).push('η αναζήτηση δεν χωρά στο παράθυρο ή δεν είναι στο κέντρο');
        await page.locator('.b-search-cancel').click();
        if (await page.locator('.b-search').isVisible())
          (findings.A2 ||= []).push('το Άκυρο δεν έκλεισε την αναζήτηση');
      } catch (e) { (findings.A2 ||= []).push('η αναζήτηση δεν λειτούργησε: ' + String(e).slice(0, 80)); }
    }
    results.push([p, findings]);
  }
  return results;
  } finally { await ctx.close(); }
}));
combos.forEach(({ scheme, name }, i) => {
  for (const [p, r] of runs[i]) {
    checks++;
    if (r.ERR) { console.log('ERR', p, r.ERR[0]); errors++; } for (const [k, list] of Object.entries(r)) { if (!totals[k]) continue; totals[k].fail += list.length; if (totals[k].examples.length < (process.env.MANY ? 60 : 6)) totals[k].examples.push(`${p} [${scheme}/${name}] ${list[0]}${list.length > 1 ? ` (+${list.length - 1})` : ''}`); }
  }
});
const lines = ['| Κανόνας | Κατάσταση |', '|---|---|'];
let failed = 0;
for (const [k, label] of Object.entries(RULES)) { const t = totals[k]; if (t.fail) failed++; lines.push(`| ${k} · ${label} | ${t.fail ? '✗ ' + t.fail : '✓'} |`); }
console.log(`${PAGES.length} προβολές × 4 (κινητό/υπολογιστής × ανοιχτό/σκούρο) = ${checks} έλεγχοι\n` + lines.join('\n'));
for (const [k, t] of Object.entries(totals)) if (t.fail) console.log(`\n✗ ${k} ${RULES[k]}\n  ` + t.examples.join('\n  '));
if (write) {
  const f = 'docs/page-anatomy.md', doc = readFileSync(f, 'utf8');
  writeFileSync(f, doc.replace(/<!-- status:start -->[\s\S]*<!-- status:end -->/, `<!-- status:start -->\n${PAGES.length} προβολές × κινητό/υπολογιστής × ανοιχτό/σκούρο.\n\n${lines.join('\n')}\n<!-- status:end -->`));
}
if (errors) console.log(`\n✗ ${errors} σελίδες δεν ελέγχθηκαν (σφάλμα ελεγκτή)`);
process.exitCode = failed || errors ? 1 : 0;
} finally {
  clearTimeout(deadline);
  await browser.close();
}
