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
  const req = indexedDB.open("petal-counter", 2);
  req.onblocked = () => window.dispatchEvent(new Event("petal-upgrade-blocked"));
  req.onupgradeneeded = (event) => {
    const conn = req.result;
    if (!event.oldVersion) conn.createObjectStore("sales", { keyPath: "id" });
    const queue = conn.createObjectStore("pending");
    conn.createObjectStore("sync");
    // Reconcile the old ledger once, including unsent edits and tombstones.
    // The first pull removes matches before any records can be uploaded.
    if (event.oldVersion === 1) {
      const keys = req.transaction.objectStore("sales").openKeyCursor();
      keys.onsuccess = () => {
        const cursor = keys.result;
        if (cursor) {
          queue.put(true, cursor.key);
          cursor.continue();
        }
      };
    }
  };
  req.onsuccess = () => {
    req.result.onversionchange = () => req.result.close();
    resolve(req.result);
  };
  req.onerror = () => reject(req.error);
});

const peers = typeof BroadcastChannel === "function" ? new BroadcastChannel("petal-receipts") : null;
export function listenForChanges(local, remote) {
  window.addEventListener("petal-write", local);
  peers?.addEventListener("message", remote);
  return () => {
    window.removeEventListener("petal-write", local);
    peers?.removeEventListener("message", remote);
  };
}
export async function ledger(sale, expected) {
  const conn = await db;
  return new Promise((resolve, reject) => {
    const tx = conn.transaction(sale ? ["sales","pending"] : ["sales"], sale ? "readwrite" : "readonly");
    const store = tx.objectStore("sales");
    tx.onabort = () => reject(tx.error || new Error("changed"));
    if (!sale) {
      const request = store.getAll();
      tx.oncomplete = () => resolve(request.result);
      return;
    }
    tx.objectStore("pending").put(true, sale.id);
    if (expected) {
      const get = store.get(sale.id);
      get.onsuccess = () => {
        if (!get.result || stamp(get.result) !== stamp(expected)) return tx.abort();
        store.put(sale);
      };
    } else if (sale.voided) store.put(sale);
    else store.add(sale);
    tx.oncomplete = () => {
      resolve(sale.id);
      window.dispatchEvent(new Event("petal-write"));
      peers?.postMessage("changed");
    };
  });
}

export async function savedCursor() {
  const conn = await db;
  return new Promise((resolve,reject) => {
    const req = conn.transaction("sync").objectStore("sync").get("cursor");
    req.onsuccess = () => resolve(req.result || 0);
    req.onerror = () => reject(req.error);
  });
}
export async function pendingSales() {
  const conn = await db;
  return new Promise((resolve,reject) => {
    const tx = conn.transaction(["sales","pending"]);
    const keys = tx.objectStore("pending").getAllKeys();
    const rows = [];
    keys.onsuccess = () => {
      for (const id of keys.result) {
        const req = tx.objectStore("sales").get(id);
        req.onsuccess = () => { if (req.result) rows.push(req.result); };
      }
    };
    tx.oncomplete = () => resolve(rows);
    tx.onabort = () => reject(tx.error);
  });
}
// Derive a daily sequence from the complete history, including tombstones.
// A tie between phones at the same millisecond must resolve the same way everywhere.
export const byTime = (a,b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id);
export function saleNumbers(allRows) {
  const counts = new Map(), numbers = new Map();
  for (const r of [...allRows].sort(byTime)) {
    const n = (counts.get(r.date) || 0) + 1;
    counts.set(r.date, n);
    numbers.set(r.id, n);
  }
  return numbers;
}

export function download(rows, json = false, numbers) {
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
    "Sale number",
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
          numbers.get(r.id),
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

// Advance only after all of this page is committed. A newer local edit
// stays in the queue even if the network just acknowledged an older version.
export async function mergeRemote(records, cursor) {
  if (!records.length) return [];
  const conn = await db;
  return new Promise((resolve, reject) => {
    const tx = conn.transaction(["sales", "pending", "sync"], "readwrite");
    const store = tx.objectStore("sales");
    const changed = [];
    const latest = new Map();
    for (const r of records) if (newer(r, latest.get(r.id))) latest.set(r.id, r);
    for (const sale of latest.values()) {
      const get = store.get(sale.id);
      get.onsuccess = () => {
        const local = get.result;
        if (local && newer(local, sale)) return;
        if (newer(sale, local)) {
          store.put(sale);
          changed.push(sale);
        }
        tx.objectStore("pending").delete(sale.id);
      };
    }
    const sync = tx.objectStore("sync");
    const prior = sync.get("cursor");
    prior.onsuccess = () => {
      if (cursor > (prior.result || 0)) sync.put(cursor, "cursor");
    };
    tx.oncomplete = () => {
      resolve(changed);
      if (changed.length) peers?.postMessage("changed");
    };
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
