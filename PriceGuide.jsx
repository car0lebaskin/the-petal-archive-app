import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { Pencil, Plus, X, Search, Check } from "lucide-react";
import { PRICE_DIRECTORY, MAIN_ITEMS } from "./catalogue";
import { rm, read } from "./ledger";
import { isExtra } from "./pieces";

const key = "tpa-guide-v1";
const clean = (s) => s.trim().replace(/\s+/g, " ");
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
        localStorage.setItem(key, JSON.stringify(latest));
        set(latest);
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
        (page === "Prices" || page === "Total" || stored().pending.length)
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

export function suggestedPrices(entries, item, history) {
  const usage = isExtra(item) ? "addon" : "main";
  const candidates = entries.filter(
    (e) =>
      e.kind === "price" &&
      e.category === item.category &&
      (e.usage === "both" || e.usage === usage),
  );
  const amounts = candidates
    .sort((a, b) => Number(Boolean(b.version)) - Number(Boolean(a.version)))
    .map((e) =>
      e.cents % 100 ? (e.cents / 100).toFixed(2) : String(e.cents / 100),
    );

  if (!amounts.length)
    return history
      .filter(
        (y) =>
          y.category === item.category &&
          isExtra(y) === isExtra(item) &&
          !y.extras.length &&
          y.cents > 0,
      )
      .slice(0, 2)
      .map((y) => String(y.cents / 100));
  return amounts;
}

function sectionType(entries, id) {
  const types = new Set(
    entries.filter((e) => e.section === id).map((e) => e.category),
  );
  return types.size === 1 ? [...types][0] : "";
}
function Editor({ initial, sections, entries, save, close }) {
  const dialog = useRef(null);
  const [draft, set] = useState(initial);
  const [amount, price] = useState(
    initial.cents ? String(initial.cents / 100) : "",
  );
  const [error, fail] = useState("");
  const section = draft.kind === "section";
  const title = (draft.id ? "Edit " : "Add ") + (section ? "section" : "price");
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const change = (key) => (e) => set({ ...draft, [key]: e.target.value });
  function submit(e) {
    e.preventDefault();
    const name = clean(draft.name);
    if (!name) return fail("Enter a name.");
    if (
      entries.some(
        (row) =>
          row.id !== draft.id &&
          row.kind === draft.kind &&
          row.section === draft.section &&
          row.category === draft.category &&
          row.usage === draft.usage &&
          clean(row.name).toLowerCase() === name.toLowerCase(),
      )
    )
      return fail(
        "This name already exists. Edit that entry or choose another name.",
      );
    const cents = Math.round(Number(amount.replace(",", ".")) * 100);
    if (!section && (!/^\d{1,6}([.,]\d{1,2})?$/.test(amount) || cents <= 0))
      return fail("Enter a positive RM amount with up to two decimal places.");
    try {
      save({
        ...draft,
        id: draft.id || crypto.randomUUID(),
        name,
        ...(section ? {} : { cents }),
      });
      close();
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="pair guideForm"
      aria-label={title}
      onCancel={close}
    >
      <div className="row">
        <h2>{title}</h2>
        <button className="quiet close" aria-label="Cancel" onClick={close}>
          <X />
        </button>
      </div>
      <form onSubmit={submit}>
        <label>
          {section ? "Section name" : "Item name"}
          <input
            maxLength={120}
            value={draft.name}
            onChange={change("name")}
            placeholder={section ? "e.g. Gift sets" : "e.g. Pearl drop"}
          />
        </label>
        {!section && (
          <>
            <label>
              Price (RM)
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => price(e.target.value)}
              />
            </label>
            <label>
              Section
              <select
                value={draft.section}
                onChange={(e) => {
                  const section = e.target.value;
                  set({
                    ...draft,
                    section,
                    category: draft.id
                      ? draft.category
                      : sectionType(entries, section),
                  });
                }}
              >
                {sections.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Product type
              <select value={draft.category} onChange={change("category")}>
                <option value="">Guide only</option>
                {MAIN_ITEMS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            {draft.category && (
              <label>
                Suggest at checkout
                <select value={draft.usage} onChange={change("usage")}>
                  <option value="both">Main items and add-ons</option>
                  <option value="main">Main items only</option>
                  <option value="addon">Add-ons only</option>
                </select>
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="dark wide">
          <Check />
          {section ? "Save section" : "Save price"}
        </button>
      </form>
    </dialog>
  );
}

export default function PriceGuide({ entries, save, status }) {
  const [query, search] = useState("");
  const [editor, edit] = useState(null);
  const sections = entries.filter((e) => e.kind === "section");
  const matches = clean(query).toLowerCase();
  const visible = sections
    .map((s) => ({
      ...s,
      prices: entries.filter(
        (e) =>
          e.kind === "price" &&
          e.section === s.id &&
          [s.name, e.name, e.category, rm(e.cents)]
            .join(" ")
            .toLowerCase()
            .includes(matches),
      ),
    }))
    .filter(
      (s) =>
        !matches || s.prices.length || s.name.toLowerCase().includes(matches),
    );
  function add(section) {
    edit({
      name: "",
      kind: "price",
      section,
      category: sectionType(entries, section),
      usage: "both",
    });
  }
  return (
    <div className="narrow enter guide">
      <div className="row">
        <h1>Price guide</h1>
        <button className="dark" onClick={() => add(sections[0].id)}>
          <Plus />
          Add price
        </button>
      </div>
      <small>{status || "Reference prices in RM"}</small>
      <div className="search">
        <Search />
        <input
          type="search"
          placeholder="Search prices"
          aria-label="Search prices"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="row guideTools">
        <small>Tap a price to edit</small>
        <button
          className="quiet"
          onClick={() => edit({ kind: "section", name: "" })}
        >
          <Plus />
          Add section
        </button>
      </div>
      {!visible.length && <p>No matching prices.</p>}
      {visible.map((group) => (
        <article key={group.id} id={"guide-" + group.id}>
          <div className="row">
            <h2>{group.name}</h2>
            <button
              className="quiet close"
              aria-label={"Edit section " + group.name}
              onClick={() =>
                edit({
                  kind: "section",
                  id: group.id,
                  name: group.name,
                  version: group.version,
                })
              }
            >
              <Pencil />
            </button>
          </div>
          {group.prices.map((row) => (
            <button
              key={row.id}
              id={"guide-" + row.id}
              className="guideRow"
              onClick={() => edit(row)}
            >
              <span>{row.name}</span>
              <b>{rm(row.cents)}</b>
            </button>
          ))}
          <button
            className="quiet guideAdd"
            aria-label={"Add price to " + group.name}
            onClick={() => add(group.id)}
          >
            <Plus />
            Add price
          </button>
        </article>
      ))}
      {editor && (
        <Editor
          entries={entries}
          initial={editor}
          sections={sections}
          save={(entry) => {
            save(entry);
            search("");
            requestAnimationFrame(() =>
              document
                .getElementById("guide-" + entry.id)
                ?.scrollIntoView({
                  block: "center",
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                }),
            );
          }}
          close={() => edit(null)}
        />
      )}
    </div>
  );
}
