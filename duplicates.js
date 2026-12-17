import { keyFor, normalized } from "./marketKey";
import { isExtra } from "./pieces";

const windowMs = 120000;
const fields = ["category","chain","style","shape","series","metal","base","colour","letter"];
export function registerId() {
  const key = "tpa-register";
  let existing;
  try { existing = localStorage.getItem(key); } catch { return crypto.randomUUID(); }
  if (existing) return existing;
  const id = crypto.randomUUID();
  try { localStorage.setItem(key, id); } catch { /* Session only. */ }
  return id;
}
function line(x) {
  return JSON.stringify([x.cents, isExtra(x), ...fields.map(k => normalized(x[k])),
    [...(x.extras || [])].sort()]);
}
// Compare the contents of each group, ignoring generated line IDs and entry order.
export function signature(row) {
  const groups = row.items.filter(x => !x.parentId).map(x => [
    line(x), x.lineId ? row.items.filter(y => y.parentId === x.lineId).map(line).sort() : []
  ]).map(g => JSON.stringify(g)).sort();
  return JSON.stringify([row.date, keyFor(row), row.payment, groups]);
}
export const pairKey = (a,b) => [a.id,b.id].sort().join("/");
function possible(a,b) {
  return a.id !== b.id && a.register !== b.register &&
    !a.voided && !b.voided && a.date === b.date && a.payment === b.payment &&
    Math.abs(Date.parse(a.time)-Date.parse(b.time)) <= windowMs &&
    !a.separateSales?.includes(b.id) && !b.separateSales?.includes(a.id);
}
export function matches(sale, rows) {
  const key = signature(sale);
  return rows.filter(r => possible(sale, r) && signature(r) === key);
}
// A second check covers simultaneous entry and late arrivals after offline sales.
// Only flag pairs involving this phone on the open trading day.
export function findPair(rows, register, dismissed) {
  const seen = new Map();
  for (const a of rows) {
    const time = Date.parse(a.time);
    if (!Number.isFinite(time)) continue;
    const bucket = a.payment + "/" + a.items.length + "/" + a.items.reduce((n,x) => n + x.cents, 0);
    const candidates = seen.get(bucket) || [];
    while (candidates.length && Date.parse(candidates[0].time) - time > windowMs) candidates.shift();
    for (const b of candidates) {
      if (a.register !== register && b.register !== register) continue;
      if (possible(a,b) && !dismissed.includes(pairKey(a,b)) && signature(a) === signature(b)) {
        // Resolve a simultaneous review to the same receipt on both phones.
        return [a,b].sort((x,y) => Date.parse(y.time)-Date.parse(x.time) || y.id.localeCompare(x.id));
      }
    }
    candidates.push(a);
    seen.set(bucket, candidates);
  }
  return null;
}
