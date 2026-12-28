// R4-37. Read an email attachment on the device. Matching a code is not proof of authorship.
const heading = 'Διασωστική Σπουδή · Αξιολόγηση εργασίας';
const codePattern = /^ΕΡ-[0-9A-Z]{4}-[0-9A-Z]{4}$/;
const states = ['Ελήφθη', 'Θέλει διόρθωση', 'Ολοκληρώθηκε'];
const invalid = 'Δεν αναγνωρίστηκε η αξιολόγηση. Άνοιξε το αρχικό αρχείο κειμένου της ομάδας.';

function readMark(value) {
  if (value === '—') return null;
  if (!/^\d{1,3}(?:[.,]\d{1,2})?\/100$/.test(value)) throw new Error(invalid);
  const mark = Number(value.slice(0, -4).replace(',', '.'));
  if (mark > 100) throw new Error(invalid);
  return mark;
}

export function readFeedback(text, expectedCode) {
  if (typeof text !== 'string' || text.length > 2400) throw new Error(invalid);
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trimEnd();
  if (/[\p{Cf}\p{Cs}]/u.test(clean) || /\p{Cc}/u.test(clean.replaceAll('\n', ''))) throw new Error(invalid);
  const [title, key, status, score, label, ...body] = clean.split('\n');
  if (title !== heading || label !== 'Σχόλια' || !key?.startsWith('Κωδικός ') ||
      !status?.startsWith('Κατάσταση ') || !score?.startsWith('Βαθμός ')) throw new Error(invalid);
  const code = key.slice('Κωδικός '.length);
  const state = status.slice('Κατάσταση '.length);
  const mark = readMark(score.slice('Βαθμός '.length));
  const comment = body.join('\n').trim();
  if (!codePattern.test(code) || !states.includes(state) || !comment || comment.length > 1000 ||
      (state === 'Ελήφθη' && mark !== null) || (state === 'Ολοκληρώθηκε' && mark === null) ||
      body.includes(heading)) throw new Error(invalid);
  if (code !== expectedCode) throw new Error('Ο κωδικός δεν ταιριάζει με αυτή την εργασία. Έλεγξε το συνημμένο.');
  return { code, state, mark, comment };
}

// No grades in the draft, sync, printout or overall score.
export function feedbackPanel(code) {
  const panel = document.createElement('details');
  panel.className = 'as-feedback';
  const append = (parent, tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  append(panel, 'summary', 'Απάντηση βαθμολογητή');
  append(panel, 'p', 'Έλεγξε τον αποστολέα στο email. Εδώ ελέγχεται μόνο ο κωδικός.');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,text/plain';
  input.autocomplete = 'off';
  const label = append(panel, 'label', 'Άνοιγμα αρχείου .txt');
  label.append(input);
  const message = append(panel, 'p', '');
  message.setAttribute('role', 'status');
  const view = document.createElement('div');
  panel.append(view);
  append(panel, 'p', 'Η απάντηση κλείνει χωρίς αποθήκευση. Ο βαθμός εργασίας δεν αλλάζει τον γενικό βαθμό.');
  let visit = 0;
  function clear() {
    visit++;
    input.value = '';
    message.textContent = '';
    view.replaceChildren();
  }
  input.addEventListener('change', async () => {
    const file = input.files[0];
    clear();
    const current = visit;
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.txt') || file.size > 8192) {
      message.textContent = 'Διάλεξε το αρχικό αρχείο .txt έως 8 KB.';
      return;
    }
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      if (current === visit) message.textContent = 'Δεν διαβάστηκε το αρχείο. Κατέβασε ξανά το συνημμένο.';
      return;
    }
    if (current !== visit || !panel.isConnected || !panel.open) return;
    let reply;
    try {
      reply = readFeedback(text, code);
    } catch (error) {
      message.textContent = error.message;
      return;
    }
    message.textContent = 'Αρχείο για την εργασία ' + reply.code;
    append(view, 'h3', reply.state);
    if (reply.mark !== null) append(view, 'strong', 'Βαθμός εργασίας ' + reply.mark.toLocaleString('el-GR') + '/100');
    append(view, 'p', reply.comment);
  });
  panel.addEventListener('toggle', () => { if (!panel.open) clear(); });
  return panel;
}
