import { bounded, pushSupported, pushOptions, pushCall } from './community.mjs?v=5';
import { TOPIC_GROUPS } from '../../app/home/enimerosi-core.mjs?v=7';

const scope = new URL('./', import.meta.url).href;
const script = new URL('./news-sw.js', import.meta.url).href;
const api = (action, sub, settings) => pushCall('news-' + action, { endpoint: sub.endpoint, ...settings });

async function existing() {
 const sw = navigator.serviceWorker;
 const reg = await bounded(sw.getRegistration(script));
 if (reg?.scope !== scope) return null;
 return bounded(reg.pushManager.getSubscription());
}

async function activate() {
 const reg = await bounded(navigator.serviceWorker.register(script, { scope }));
 if (reg.scope !== scope) throw new Error('Δεν βρέθηκε ξεχωριστή συνδρομή.');
 const worker = reg.active || reg.waiting || reg.installing;
 if (!worker) throw new Error('Η συσκευή δεν είναι έτοιμη.');
 let check;
 try {
  await bounded(new Promise((resolve,reject) => {
   check = () => {
    if (worker.state === 'activated') resolve();
    if (worker.state === 'redundant') reject(new Error('Απέτυχε η ενεργοποίηση.'));
   };
   worker.addEventListener('statechange',check);
   check();
  }));
 } finally { worker.removeEventListener('statechange',check); }
 return bounded(reg.pushManager.subscribe(pushOptions()));
}

function renderTopics(container) {
 for (const group of TOPIC_GROUPS) {
  const section = document.createElement('details');
  const title = document.createElement('summary');
  const inputs = [];
  const update = () => {
   const n = inputs.filter(i => i.checked).length;
   title.textContent = group.label + (n ? ' (' + n + ')' : '');
  };
  section.append(title);
  for (const topic of group.topics) {
   const label = document.createElement('label');
   const input = document.createElement('input');
   input.type = 'checkbox';
   input.value = topic;
   inputs.push(input);
   label.append(input,topic);
   section.append(label);
  }
  section.addEventListener('change',update);
  update();
  container.append(section);
 }
}

async function stop() {
 const sub = await existing();
 if (!sub) return 'Δεν υπάρχει συνδρομή στη συσκευή.';
 const [remote,local] = await Promise.allSettled([
  api('unsubscribe',sub), bounded(Promise.resolve().then(() => sub.unsubscribe()))
 ]);
 if (remote.status === 'rejected' && !local.value) throw remote.reason;
 if (remote.status === 'rejected') return 'Διακοπή στη συσκευή. Η υπηρεσία δεν επιβεβαίωσε τη διαγραφή.';
 if (!local.value) return 'Διακοπή στην υπηρεσία. Η συσκευή δεν επιβεβαίωσε τη διαγραφή.';
 return 'Οι ειδοποιήσεις Ενημέρωσης σταμάτησαν.';
}

async function save(settings) {
 if (!settings.urgent && !settings.topics.length) return 'Επίλεξε τουλάχιστον ένα θέμα ή έκτακτες ανακοινώσεις.';
 if (await Notification.requestPermission() !== 'granted') return 'Χρειάζεται άδεια ειδοποιήσεων στις ρυθμίσεις της συσκευής.';
 const sub = await existing() || await activate();
 const result = await api('subscribe',sub,settings);
 return confirmation(result.until);
}

function confirmation(until) {
 return 'Ενεργές ειδοποιήσεις έως ' + new Date(until * 1000).toLocaleDateString('el-GR') + '.';
}

export async function setupNews(root) {
 const status = root.querySelector('#newsStatus');
 if (!pushSupported()) {
  status.textContent = 'Οι ειδοποιήσεις δεν υποστηρίζονται σε αυτή τη συσκευή.';
  return;
 }
 const field = root.querySelector('fieldset');
 const urgent = root.querySelector('#newsUrgent');
 const container = root.querySelector('#newsTopics');
 renderTopics(container);
 const inputs = [...container.querySelectorAll('input')];
 function show(settings) {
  urgent.checked = Boolean(settings?.urgent);
  for (const input of inputs) input.checked = !!settings?.topics.includes(input.value);
  for (const section of container.children) section.dispatchEvent(new Event('change'));
 }
 async function run(operation) {
  field.disabled = true;
  status.textContent = 'Έλεγχος συνδρομής…';
  try { status.textContent = await operation(); }
  catch {
   status.textContent = submit.disabled
    ? 'Δεν φορτώθηκαν οι επιλογές. Άνοιξε ξανά τη σελίδα για να τις αλλάξεις. Η διακοπή είναι διαθέσιμη.'
    : 'Δεν επιβεβαιώθηκε η κατάσταση. Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.';
  }
  finally { field.disabled = false; }
 }
 const submit = root.querySelector('#newsSave');
 submit.disabled = true;
 submit.onclick = () => run(() => save({
  urgent: urgent.checked, topics: inputs.filter(i => i.checked).map(i => i.value)
 }));
 root.querySelector('#newsStop').onclick = () => run(async () => {
  const message = await stop();
  show(null);
  submit.disabled = false;
  return message;
 });
 await run(async () => {
  const sub = await existing();
  const settings = sub && (await api('status',sub)).settings;
  show(settings);
  submit.disabled = false;
  if (!settings) return 'Οι ειδοποιήσεις Ενημέρωσης είναι κλειστές.';
  if (Notification.permission !== 'granted') return 'Η άδεια είναι κλειστή. Πάτησε «Διακοπή» για διαγραφή.';
  return confirmation(settings.until);
 });
}
