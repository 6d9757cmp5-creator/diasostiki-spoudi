// The estimates are for planning only. They are never added to activity totals.
const format = minutes => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return rest + '′';
  return hours + (hours === 1 ? ' ώρα' : ' ώρες') + (rest ? ' και ' + rest + '′' : '');
};

function spent(seconds) {
  return Number.isSafeInteger(seconds) && seconds > 0 ? Math.floor(seconds / 60) : 0;
}

export function remaining(minutes, active) {
  if (!Number.isSafeInteger(minutes) || minutes <= 0) return null;
  const study = Math.max(0, minutes - spent(active?.study));
  const practice = Math.max(0, minutes - spent(active?.exam));
  // A long reading session cannot replace exercises, a case or revision.
  return {study, practice, low:study + practice + 50, high:study + practice + 90};
}

export function studyPlan(lesson) {
  const fold = document.createElement('details');
  fold.className = 'gs-workload';
  const label = document.createElement('summary');
  label.textContent = 'Εκτίμηση για το επόμενο μάθημα';
  const text = document.createElement('div');
  fold.append(label, text);
  fold.addEventListener('toggle', () => {
    if (!fold.open) return;
    text.replaceChildren();
    const line = value => {
      const p = document.createElement('p');
      p.textContent = value;
      text.append(p);
    };
    const plan = remaining(lesson.minutes, window.EkabActivityTimer?.lessonTime?.(lesson.id));
    if (plan) {
      const adjusted = plan.study < lesson.minutes || plan.practice < lesson.minutes;
      const title = adjusted ? 'Απομένουν περίπου ' : 'Συνολικά ';
      line(title + format(plan.low) + ' έως ' + format(plan.high));
      line('Μελέτη ' + plan.study + '′ · Εξάσκηση ' + plan.practice + '′');
      if (adjusted) line('Αφαιρέθηκε ο χρόνος που αφιέρωσες στο μάθημα σε αυτή την επίσκεψη.');
    } else {
      line('Ως γενικό οδηγό, υπολόγισε 2,5 έως 3,5 ώρες. Δεν υπάρχει ειδική εκτίμηση για αυτό το μάθημα.');
    }
    line('Περιστατικό 20–30′ · Επανάληψη 30–60′');
    line('Στην πρόοδο μετρά μόνο ο ενεργός χρόνος στην εφαρμογή.');
  });
  return fold;
}
