// Original receipts used inclusive prices with an optional price allocation.
// Only those records need splitting. New receipts have a price on each line.
export const isExtra = (x) =>
  Boolean(x.parentId || (x.addOn ?? x.style === "Add-on"));
const uid = () => crypto.randomUUID();
export function split(x) {
  const charges = x.extras.map((_, i) => {
    const v = x.extraPrices?.[i];
    return v == null || v === "" ? null : Math.round(Number(v) * 100);
  });
  const base = x.cents - charges.reduce((s, n) => s + (n || 0), 0);
  return [
    {
      ...x,
      extras: [],
      addon: isExtra(x),
      cents: base,
      unallocated: charges.includes(null) || x.unallocated,
    },
    ...x.extras.map((name, i) => ({
      category: name,
      extras: [],
      addon: true,
      parent: x.category,
      parentId: x.lineId,
      cents: charges[i] ?? 0,
      unknown: charges[i] === null,
    })),
  ];
}
export function pieces(items) {
  const parents = new Map(
    items.filter((x) => x.lineId).map((x) => [x.lineId, x.category]),
  );
  return items
    .flatMap(split)
    .map((x) =>
      x.parentId ? { ...x, parent: parents.get(x.parentId) || x.parent } : x,
    );
}
export function newLine(category, parentId) {
  return {
    category,
    lineId: uid(),
    parentId,
    addOn: !!parentId,
    price: "",
    cents: 0,
    extras: [],
  };
}
export function editable(items) {
  return items.flatMap((x) => {
    // Keep old receipt tags out of the actual style choices.
    if (["Standalone", "Add-on"].includes(x.style))
      x = { ...x, addOn: isExtra(x), style: "" };
    const lineId = x.lineId || uid();
    if (!x.extras.length) return [{ ...x, lineId }];
    return split({ ...x, lineId }).map((p, i) => {
      const { extraPrices, addon, parent, ...rest } = p;
      const letter = /^Letter ([A-Z])$/.exec(p.category);
      const charm = letter || /charm$/i.test(p.category);
      return {
        ...rest,
        price: p.unknown ? "" : String(p.cents / 100),
        lineId: i ? uid() : lineId,
        addOn: addon,
        ...(i && charm
          ? {
              category: "Charm",
              style: letter ? "Letter" : p.category.replace(/ charm$/i, ""),
              letter: letter?.[1],
            }
          : {}),
        legacy: true,
      };
    });
  });
}
export function grouped(items) {
  const mains = items.filter((x) => !x.parentId);
  return mains.flatMap((x) => [
    x,
    ...items.filter((y) => y.parentId === x.lineId),
  ]);
}
export function duplicate(items, x) {
  // Add-ons are always chosen explicitly for their own parent.
  return isExtra(x) ? items : [...items, { ...x, lineId: uid() }];
}
export const complete = (x) =>
  x.cents > 0 ||
  (x.price === "0" && !!x.parentId) ||
  x.unknown ||
  (x.legacy && x.cents === 0 && x.price === "0");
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
