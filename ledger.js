import { pieces } from "./pieces";
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" });
export const rm = (n) =>
  "RM " +
  (n / 100).toLocaleString("en-MY", { minimumFractionDigits: n % 100 ? 2 : 0 });
export const sum = (items) => items.reduce((n, x) => n + x.cents, 0);
export const describe = (x) =>
  [
    x.chain,
    x.style,
    x.shape,
    x.series,
    x.metal,
    x.base,
    x.colour,
    x.letter && "Letter " + x.letter,
    ...x.extras.map((y) => "+ " + y),
  ]
    .filter(Boolean)
    .join(" · ");
export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}
const db = new Promise((resolve, reject) => {
  const req = indexedDB.open("petal-counter", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("sales", { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
export async function ledger(sale, expected) {
  const conn = await db;
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("sales", sale ? "readwrite" : "readonly");
    const store = tx.objectStore("sales");
    if (sale && expected) {
      const get = store.get(sale.id);
      get.onsuccess = () => {
        if (!get.result || stamp(get.result) !== stamp(expected))
          return tx.abort();
        store.put(sale);
      };
      tx.oncomplete = () => resolve(sale.id);
      tx.onabort = () => reject(new Error("changed"));
      return;
    }
    const request = !sale
      ? store.getAll()
      : sale.voided
        ? store.put(sale)
        : store.add(sale);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
export function download(rows, json = false) {
  const header = [
    "Sale",
    "Time",
    "Date",
    "Event",
    "Organiser",
    "Location",
    "Status",
    "Payment",
    "Gender",
    "Ethnicity",
    "Age",
    "Item",
    "Chain",
    "Style",
    "Metal",
    "Shape",
    "Series",
    "Base",
    "Flower",
    "Letter",
    "Line ID","Linked line ID","Piece type",
    "Attached to",
    "Price status",
    "Final price RM",
  ];
  const data = json
    ? []
    : rows.flatMap((r) =>
        pieces(r.items).map((i) => [
          r.id,
          r.time,
          r.date,
          r.eventName,
          r.organiser,
          r.location,
          r.voided ? "Void" : "Sold",
          r.payment,
          r.gender,
          r.race,
          r.age,
          i.category,
          i.chain,
          i.style,
          i.metal,
          i.shape,
          i.series,
          i.base,
          i.colour,
          i.letter,
          i.lineId||"",i.parentId||"",i.addon ? "Add-on" : "Main",
          i.parent || "",
          i.unknown
            ? "Unknown"
            : i.unallocated
              ? "Includes unpriced extras"
              : "Recorded",
          i.unknown ? "" : (i.cents / 100).toFixed(2),
        ]),
      );
  const csv = [header, ...data]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v ?? "")
              .replace(/^([\s]*[=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([json ? JSON.stringify(rows) : "\ufeff" + csv], {
      type: json ? "application/json" : "text/csv",
    }),
  );
  a.download = "Petal-" + today() + (json ? ".json" : ".csv");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

// A void is final, including when a phone reconnects with an older copy.
export async function mergeRemote(records) {
  if (!records.length) return;
  const conn = await db;
  return new Promise((resolve, reject) => {
    const tx = conn.transaction("sales", "readwrite");
    const store = tx.objectStore("sales");
    for (const sale of records) {
      const get = store.get(sale.id);
      get.onsuccess = () => {
        if (newer(sale, get.result)) store.put(sale);
      };
    }
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

export const stamp = (r) =>
  r.deleted ? "deleted" : r.voided ? "void" : r.version || "sold";
export function newer(a, b) {
  if (!b) return true;
  if (!!a.deleted !== !!b.deleted) return !!a.deleted;
  if (!!a.voided !== !!b.voided) return !!a.voided;
  return (a.version || "") > (b.version || "");
}
export function revise(original, patch) {
  if (patch.deleted)
    return {
      id: original.id,
      date: original.date,
      time: original.time,
      voided: true,
      deleted: true,
      items: [],
      payment: "",
    };
  const ts = Math.max(
    Date.now(),
    Number(original.version?.split("-")[0] || 0) + 1,
  );
  return { ...original, ...patch, version: ts + "-" + crypto.randomUUID() };
}
