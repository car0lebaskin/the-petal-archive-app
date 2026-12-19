import { read } from "./ledger";

const cacheKey = "tpa-product-choices-v2";
const event = "petal-choice-state";
export const choiceWrite = "petal-choice-write";
export const normalize = v => v.trim().replace(/\s+/g, " ").toLowerCase();
const identity = row => JSON.stringify([row.field, normalize(row.name)]);

function cache() {
  const saved = read(cacheKey, null);
  if (saved) return saved;
  // Existing preferences have no timestamp. A past removal wins over a past
  // restore, and any explicit change in the shared picker supersedes both.
  const pending = [];
  for (const [field, prefs] of Object.entries(read("tpa-product-choices-v1", {}))) {
    for (const hidden of [false, true]) {
      const version = (hidden ? "0000000000001" : "0000000000000") +
        "-00000000-0000-0000-0000-000000000000";
      for (const name of (hidden ? prefs.removed : prefs.restored) || [])
        pending.push({field, name, hidden, version});
    }
  }
  return { rev: 0, entries: [], pending };
}

function persist(state) {
  localStorage.setItem(cacheKey, JSON.stringify(state));
  window.dispatchEvent(new Event(event));
}

export function paired() {
  try { return !!localStorage.getItem("tpa-family-v1"); }
  catch { return false; }
}

export function choiceView() {
  const state = cache();
  const rows = new Map();
  for (const row of [...state.entries, ...state.pending])
    rows.set(identity(row),row);
  const fields = Object.create(null);
  for (const {field, name, hidden, order} of rows.values()) {
    if (field.startsWith("order:")) {
      const key = field.slice(6);
      fields[key] ||= {removed: [], restored: []};
      fields[key].order = [...new Set(order)];
      continue;
    }
    fields[field] ||= {removed: [], restored: []};
    fields[field][hidden ? "removed" : "restored"].push(name);
  }
  return {fields, pending: state.pending.length > 0};
}

export function watchChoices(refresh) {
  const onStorage = e => { if (e.key === cacheKey || !e.key) refresh(); };
  window.addEventListener(event,refresh);
  window.addEventListener("storage",onStorage);
  refresh();
  return () => {
    window.removeEventListener(event,refresh);
    window.removeEventListener("storage",onStorage);
  };
}

export function changeChoice(field, name, hidden, order) {
  if (order) field = "order:" + field;
  const state = cache();
  const id = identity({field,name});
  let tick = Date.now();
  for (const row of [...state.entries,...state.pending])
    if (identity(row) === id)
      tick = Math.max(tick, Number(row.version.slice(0,13)) + 1);
  state.pending = state.pending.filter(row => identity(row) !== id);
  state.pending.push({field, name, hidden, order, version: tick + "-" + crypto.randomUUID()});
  persist(state);
  window.dispatchEvent(new Event(choiceWrite));
}

export function choiceBatch() {
  const {rev,pending} = cache();
  return {choice_rev: rev, choice_changes: pending.slice(0,50)};
}

export function acceptChoices(result) {
  const state = cache();
  if (!Array.isArray(result.choices) || !Number.isSafeInteger(result.choiceRev) ||
      result.choiceRev < state.rev) return state.pending.length;
  const versions = new Map(result.choices.map(row => [identity(row),row.version]));
  // An edit made while this pull was in flight must survive the response.
  const pending = state.pending.filter(row => (versions.get(identity(row)) || "") < row.version);
  persist({rev: result.choiceRev, entries: result.choices, pending});
  return pending.length;
}
