// Both home cards use one question bank. No history is sent to the server.
let pending;
export function homeBank() {
  if (!pending) pending = fetch('saek-exams-bank.json').then(async response => {
    if (!response.ok) throw new Error('Question bank unavailable');
    const { items } = await response.json();
    if (!Array.isArray(items) || !items.length) throw new Error('Empty question bank');
    return items;
  }).catch(error => { pending = undefined; throw error; });
  return pending;
}

export function currentRange(model, items, now = Date.now()) {
  if (items.filter(item => item.n > 0).length < model.MIN_FOR_RANGE) return null;
  const ability = model.ability(items, now);
  return model.gradeRange(model.forecast(items, ability, { now, n: 20 }));
}
