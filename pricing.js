import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { PRICE_DIRECTORY } from "./catalogue";
import { read } from "./ledger";
import { isExtra } from "./pieces";
const key = "tpa-guide-v1";
const blank = () => ({ rows: {}, pending: [] });
function stored() {
  return read(key, blank());
}
function family() {
  try {
    return localStorage.getItem("tpa-family-v1");
  } catch {
    return null;
  }
}
export function usePriceGuide(page) {
  const [cache, set] = useState(stored);
  const [status, show] = useState("");
  const running = useRef(false);
  const checked = useRef(0);
  const entries = useMemo(() => {
    const map = new Map(PRICE_DIRECTORY.map((e) => [e.id, e]));
    for (const e of Object.values(cache.rows)) map.set(e.id, e);
    return [...map.values()];
  }, [cache]);
  const sync = useCallback(async () => {
    const code = family();
    if (!code) {
      show("Saved on this phone");
      return;
    }
    if (running.current) return;
    running.current = true;
    try {
      if (!navigator.onLine) throw new Error();
      let more;
      do {
        const before = stored();
        const batch = before.pending.slice(0, 100).map((id) => before.rows[id]);
        const result = await fetch("/api/family", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ access_code: code, price_changes: batch }),
        });
        if (!result.ok) throw new Error();
        const { prices } = await result.json();
        if (!Array.isArray(prices)) throw new Error();
        const latest = stored();
        const seen = new Set();
        for (const entry of prices) {
          const old = latest.rows[entry.id];
          if (!old || entry.version >= old.version) {
            latest.rows[entry.id] = entry;
            seen.add(entry.id);
          }
        }
        if (
          batch.some(
            (e) => !seen.has(e.id) && latest.rows[e.id]?.version === e.version,
          )
        )
          throw new Error();
        latest.pending = latest.pending.filter((id) => !seen.has(id));
        more = latest.pending.length > 0;
        const data = JSON.stringify(latest);
        if (localStorage.getItem(key) !== data) {
          localStorage.setItem(key, data);
          set(latest);
        }
        checked.current = Date.now();
      } while (more);
      show("Family prices synced");
    } catch {
      show(
        stored().pending.length
          ? "Saved on this phone · Sync pending"
          : "Showing saved prices · Sync unavailable",
      );
    } finally {
      running.current = false;
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (
        !document.hidden &&
        (stored().pending.length || ((page === "Prices" || page === "Total") && Date.now() - checked.current >= 25000))
      )
        sync();
    };
    const update = (e) => {
      if (e.key === key) set(stored());
    };
    refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("storage", update);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", update);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [sync, page]);
  function save(entry) {
    const latest = stored();
    const prior = latest.rows[entry.id];
    if (prior?.version !== entry.version)
      throw new Error(
        "This entry changed on another device. Reopen it to see the latest price.",
      );
    const tick = Math.max(
      Date.now(),
      Number(prior?.version.slice(0, 13) || 0) + 1,
    );
    latest.rows[entry.id] = {
      ...entry,
      version: tick + "-" + crypto.randomUUID(),
    };
    if (!latest.pending.includes(entry.id)) latest.pending.push(entry.id);
    try {
      localStorage.setItem(key, JSON.stringify(latest));
    } catch {
      throw new Error("Storage full. The price guide could not be saved.");
    }
    set(latest);
    show(family() ? "Saved · Sync pending" : "Saved on this phone");
    sync();
  }
  return { entries, save, status };
}

// Compare complete guide alternatives so Paperclip, M-Paper and Skinny Snake
// remain distinct. Prices always come from the team's current guide.
function detailKey(value) {
  const word = (value || "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/ (?:chains?|earrings?|rings?|charms?|alone|bracelets?|necklaces?)$/g, "")
    .replace(/ (?:charms?|chain)$/g, "");
  return ({
    "m paperclip": "m paper", "beaded": "bead",
    "thick slider": "thick", "twisted": "twist", "alphabet": "letter",
  })[word] || word;
}
export function suggestedPrices(entries, item, history) {
  const extra = isExtra(item);
  const usage = extra ? "addon" : "main";
  const details = [
    item.category === "Charm" && item.letter ? "Letter" : "",
    item.chain, item.style, item.series, item.shape, item.metal, item.base, item.colour,
  ].map(detailKey).filter(k => k && k !== "none" && k !== "others");
  const candidates = entries.filter(e =>
    e.kind === "price" && e.category === item.category &&
    (e.usage === "both" || e.usage === usage)
  ).map(e => {
    // A colour inside a longer product description is not enough to price it.
    const alternatives = e.name.split(/[\/()]/).map(detailKey);
    const index = details.findIndex(d => alternatives.includes(d));
    return {e, score: index < 0 ? 0 : 10 - index};
  }).sort((a,b) => b.score - a.score ||
    Number(Boolean(b.e.version)) - Number(Boolean(a.e.version)) ||
    Number(b.e.usage === usage) - Number(a.e.usage === usage));
  const amounts = candidates.map(({e}) =>
    e.cents % 100 ? (e.cents / 100).toFixed(2) : String(e.cents / 100));
  const match = candidates[0]?.score ? amounts[0] : null;
  if (!amounts.length) {
    const prior = history.filter(y => y.category === item.category &&
      isExtra(y) === extra && !y.extras.length && y.cents > 0);
    for (const y of prior.slice(0,2)) amounts.push(String(y.cents / 100));
  }
  if (item.parentId) amounts.splice(match ? 1 : 0, 0, "0");
  return { amounts: [...new Set(amounts)], match };
}
