// A checkout line owns one inclusive price. Splitting it into pieces must
// preserve that price even if multiple charms have the same name.
export const isExtra = (x) => x.addOn ?? x.style === "Add-on";
export function amounts(x) {
  return x.extras.map((_, i) => x.extraPrices?.[i] ?? null);
}
export const toCents = (v) =>
  v === null || v === "" || v === "." ? null : Math.round(Number(v) * 100);
export function split(x) {
  const charges = amounts(x).map(toCents);
  const base = x.cents - charges.reduce((s, n) => s + (n || 0), 0);
  return [
    {
      ...x,
      extras: [],
      addon: isExtra(x),
      cents: base,
      unallocated: charges.includes(null),
    },
    ...x.extras.map((name, i) => ({
      category: name,
      extras: [],
      addon: true,
      parent: x.category,
      cents: charges[i] ?? 0,
      unknown: charges[i] === null,
    })),
  ];
}
export const pieces = (items) => items.flatMap(split);
export const complete = (x) =>
  x.cents > 0 &&
  split(x)[0].cents >= 0 &&
  amounts(x).every((v) => v === null || (v !== "" && v !== "."));
export function upsell(items) {
  const all = pieces(items),
    addons = all.filter((i) => i.addon);
  return {
    count: addons.length,
    units: all.length,
    addons,
    unpriced: addons.filter((i) => i.unknown).length,
    paid: addons.filter((i) => i.cents > 0).length,
    free: addons.filter((i) => !i.unknown && !i.cents).length,
    revenue: addons.reduce((s, i) => s + i.cents, 0),
  };
}
