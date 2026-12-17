import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import { keyFor, normalized } from "./marketKey";
import { read } from "./ledger";
import { marketRequest } from "./Family";

const cache = "tpa-markets-v1";
const queue = "tpa-markets-pending-v1";
const clean = v => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
export function details(row) {
  return { eventName: clean(row.eventName), location: clean(row.location), organiser: clean(row.organiser) };
}
const present = row => row.eventName || row.location || row.organiser;
function distinct(rows) {
  const map = new Map();
  for (const row of rows) {
    if (!row || row.deleted || row.voided) continue;
    const item = details(row);
    if (present(item) && !map.has(keyFor(item))) map.set(keyFor(item), item);
  }
  return [...map.values()];
}
export function choices(values) {
  const seen = new Set();
  return values.map(clean).filter(v => {
    const id = normalized(v);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function useMarkets(rows, date, editing, session, write) {
  const [saved, setSaved] = useState(() => read(cache, []));
  const [paired, pair] = useState(() => {
    try { return !!localStorage.getItem("tpa-family-v1"); }
    catch { return false; }
  });
  const [joined, prompt] = useState(false);
  const [pending, setPending] = useState(() => read(queue, []).length > 0);
  const [unavailable, failed] = useState(false);
  const lastFetch = useRef(0);
  const running = useRef(false), again = useRef(false);
  const list = useMemo(() => distinct([
    ...rows.filter(r => r.date === date), ...saved, ...rows,
  ]), [rows, saved, date]);
  function remember(row, share = true) {
    const item = details(row);
    if (!present(item)) return;
    const items = distinct([item, ...read(cache, [])]);
    write(cache, items);
    setSaved(items);
    if (share && (paired || localStorage.getItem("tpa-family-v1"))) {
      write(queue, distinct([item, ...read(queue, [])]));
      setPending(true);
      refresh();
    }
  }
  async function refresh() {
    if (!localStorage.getItem("tpa-family-v1")) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    try {
      do {
        again.current = false;
        const batch = read(queue, []).slice(0, 25);
        const result = await marketRequest(batch);
        if (!Array.isArray(result.markets)) throw new Error("No directory");
        const sent = new Set(batch.map(keyFor));
        const left = read(queue, []).filter(row => !sent.has(keyFor(row)));
        const next = distinct([...left, ...result.markets, ...read(cache, [])]);
        if (JSON.stringify(next) !== JSON.stringify(read(cache, []))) {
          write(cache, next);
          setSaved(next);
        }
        if (batch.length) write(queue, left);
        lastFetch.current = Date.now();
        setPending(!!left.length);
        failed(false);
        if (left.length && batch.length && !left.some(item => sent.has(keyFor(item)))) again.current = true;
      } while (again.current);
    } catch {
      failed(true);
    } finally {
      running.current = false;
    }
  }
  useEffect(() => {
    if (!paired) return;
    const wake = () => {
      if (!document.hidden && (editing || joined || read(queue, []).length)) refresh();
    };
    if (Date.now() - lastFetch.current > 5000 || read(queue, []).length) refresh();
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    const timer = setInterval(wake, 15000);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
      clearInterval(timer);
    };
  }, [paired, editing, joined]);
  return {
    list, remember, refresh, pending, unavailable, paired,
    invite: paired && list.length > 0 && (joined || !present(details(session))),
    dismiss: () => prompt(false),
    onJoin(firstPhone) {
      pair(true);
      if (firstPhone) remember(session);
      else prompt(true);
    },
  };
}

export function MarketCards({ list, session, use, invite, more }) {
  const [expanded, expand] = useState(false), [search, find] = useState("");
  if (!list.length) return null;
  const matches = expanded ? list.filter(item =>
    normalized(Object.values(item).join(" ")).includes(normalized(search))) : list.slice(0, invite ? 1 : 2);
  return (
    <section className={"markets" + (invite ? " invite" : "")} aria-label="Saved markets">
      <div className="row">
        <h3>{invite ? "Choose your market" : "Saved markets"}</h3>
        {invite ? <button className="quiet" onClick={more}>All markets <ChevronRight /></button> :
          list.length > 2 && <button className="quiet" onClick={() => expand(!expanded)}>
            {expanded ? "Show less" : "See all (" + list.length + ")"}
          </button>}
      </div>
      {expanded && <input type="search" placeholder="Market, venue or organiser" aria-label="Search markets"
        value={search} onChange={e => find(e.target.value)} />}
      <div className="marketList">
        {matches.map(item => {
          const selected = keyFor(item) === keyFor(session);
          const [name, ...rest] = Object.values(item).filter(Boolean);
          return (
            <button key={keyFor(item)} className="marketRow" onClick={() => use(item)}>
              <span><b>{name}</b>{rest.length > 0 && <small>{rest.join(" · ")}</small>}</span>
              <strong>{selected ? <><Check /> Current</> : "Use market"}</strong>
            </button>
          );
        })}
        {!matches.length && <p>No matching markets.</p>}
      </div>
    </section>
  );
}

export function MarketField({ title, value, options, change }) {
  const [typing, type] = useState(false);
  const values = choices(options);
  const match = values.find(v => normalized(v) === normalized(value));
  const manual = typing || !values.length || (!!value && !match);
  return (
    <div className="marketField">
      <label>{title}
        {manual ? <input type="text" value={value || ""} maxLength={160} aria-label={title}
          placeholder={"Enter " + title.toLowerCase()} onChange={e => { type(true); change(e.target.value); }} /> :
          <select aria-label={title} value={match || ""} onChange={e => {
            if (e.target.selectedOptions[0].dataset.new) { type(true); change(""); }
            else change(e.target.value);
          }}>
            <option value="">Choose {title.toLowerCase()}</option>
            {values.map(v => <option key={v} value={v}>{v}</option>)}
            <option data-new="true" value=" ">+ New {title.toLowerCase()}</option>
          </select>}
      </label>
      {manual && values.length > 0 && <button className="quiet" onClick={() => { type(false); change(match || ""); }}>
        Choose saved {title.toLowerCase()}
      </button>}
    </div>
  );
}
