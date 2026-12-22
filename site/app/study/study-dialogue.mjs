// Only read the fixed example using an installed English voice. Keep the text usable on its own.
const engine = window.speechSynthesis;
let current;
function reset(item) {
  if (current !== item) return;
  current.button.removeAttribute('data-speaking');
  current.button.textContent = 'Άκουσε τον διάλογο';
  current = null;
}
function stop() {
  if (!current) return;
  reset(current);
  engine.cancel();
}
function speak(block, button, status) {
  const wasActive = current?.button === button;
  stop();
  if (wasActive) return;
  status.textContent = '';
  const voice = englishVoice();
  if (!voice) {
    status.textContent = 'Δεν βρέθηκε τοπική αγγλική φωνή.';
    return;
  }
  const lines = [...block.querySelectorAll('.study-pair > div')].map(e => e.textContent.trim());
  const phrase = new SpeechSynthesisUtterance(lines.join(' '));
  phrase.voice = voice;
  phrase.lang = voice.lang;
  phrase.rate = 0.9;
  const item = {button, phrase};
  current = item;
  button.setAttribute('data-speaking','');
  button.textContent = 'Διακοπή';
  phrase.onend = () => reset(item);
  phrase.onerror = () => {
    if (item !== current) return;
    status.textContent = 'Η αναπαραγωγή δεν είναι διαθέσιμη.';
    reset(item);
  };
  try { engine.speak(phrase); } catch { phrase.onerror(); }
}
function englishVoice() {
  const voices = engine.getVoices().filter(v => v.localService && /^en(?:[-_]|$)/i.test(v.lang));
  return voices.find(v => /^en[-_]GB/i.test(v.lang)) || voices[0];
}
function install() {
  if (!englishVoice()) return;
  for (const block of document.querySelectorAll('.study-dialogue')) {
    if (block.querySelector('.study-listen')) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'study-listen';
    button.textContent = 'Άκουσε τον διάλογο';
    const status = document.createElement('span');
    status.setAttribute('role','status');
    button.addEventListener('click', () => speak(block, button, status));
    block.querySelector('.study-pair').after(button, status);
    block.closest('details.reader-fold')?.addEventListener('toggle', e => {
      if (!e.target.open && current?.button === button) stop();
    });
  }
}
if (engine && window.SpeechSynthesisUtterance) {
  engine.addEventListener('voiceschanged', install);
  install();
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}
