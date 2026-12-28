// The exam plan and its baseline must use the same complete, official set.
export function theoryBank(data) {
  const rows = Array.isArray(data) ? data : data?.questions;
  if (!Array.isArray(rows) || rows.length !== 314) return null;
  const seen = new Set();
  for (const row of rows) {
    const {group, number, id} = row ?? {};
    const max = group === 'A' ? 105 : group === 'B' ? 209 : 0;
    if (!Number.isInteger(number) || number < 1 || number > max) return null;
    if (id !== 'EOP-' + group + '-' + String(number).padStart(3, '0') || seen.has(id)) return null;
    seen.add(id);
  }
  return rows;
}
