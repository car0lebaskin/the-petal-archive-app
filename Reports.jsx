import { pieces, upsell, split } from "./pieces";
import Comparison from "./Comparison";
import { keyFor, normalized } from "./marketKey";
import { sample } from "./sample";
import React, { useState } from "react";
import {
  Download,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Lightbulb,
  BarChart3,
  BookOpen,
  Search,
  ArrowDownUp,
  Pencil,
  X,
} from "lucide-react";
import { byTime, saleNumbers, today, rm, sum, describe, download, ledger, read, revise } from "./ledger";
import Summary from "./Summary";
export const inSession = (r, s, date) =>
  r.date === date && keyFor(r) === keyFor(s);
function filterOptions(rows, k) {
  const choices = new Map();
  for (const row of rows) {
    const key = normalized(row[k]);
    if (key && !choices.has(key)) choices.set(key, row[k].trim());
  }
  return [...choices];
}
const pct = (n, d) => Math.round((n * 100) / (d || 1)) + "%";
const palette = [
  "#156550",
  "#e4ab63",
  "#9283bb",
  "#99c8b1",
  "#bf7375",
  "#788ba2",
];
const localHour = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", hourCycle: "h23", timeZone: "Asia/Kuala_Lumpur",
});
const hour = r => Number(localHour.format(new Date(r.time)));
const clock = (h) => (h % 12 || 12) + (h % 24 < 12 ? "am" : "pm");
const tally = (a, key, measure = () => 1) => {
  const m = new Map();
  for (const x of a) {
    const name = key(x);
    if (name) m.set(name, (m.get(name) || 0) + measure(x));
  }
  return [...m].sort((a, b) => b[1] - a[1]);
};
function Bars({ data, total, format = String }) {
  const [more, M] = useState(false);
  if (!data.length) return <p>No entries for this field.</p>;
  return (
    <>
      {data.slice(0, more ? undefined : 5).map(([k, n]) => (
        <div className="bar" key={k}>
          <div className="row">
            <span>{k}</span>
            <b>
              {format(n)} <small>{pct(n, total)}</small>
            </b>
          </div>
          <div>
            <i style={{ width: (n / (total || 1)) * 100 + "%" }} />
          </div>
        </div>
      ))}
      {data.length > 5 && (
        <button className="quiet" onClick={() => M(!more)}>
          {more ? "Show less" : "Show all " + data.length}
          <ChevronDown />
        </button>
      )}
    </>
  );
}
function Donut({ data, total }) {
  let end = 0;
  const slices = data
    .map(([, v], i) => {
      const start = end;
      end += (v * 100) / total;
      return palette[i % palette.length] + " " + start + "% " + end + "%";
    })
    .join(",");
  return (
    <div className="mix">
      <div
        className="donut"
        style={{ background: "conic-gradient(" + slices + ")" }}
      >
        <div>
          <small>Total</small>
          <b>{rm(total)}</b>
        </div>
      </div>
      <div>
        {data.map(([k, v], i) => (
          <div key={k}>
            <small>
              <i style={{ background: palette[i % palette.length] }} />
              {k}
            </small>
            <b>{rm(v)}</b> · {pct(v, total)}
          </div>
        ))}
      </div>
    </div>
  );
}
const product = {
  Category: "category",
  Combination: "combo",
  Chain: "chain",
  Style: "style",
  Shape: "shape",
  Design: "series",
  Metal: "metal",
  Base: "base",
  Flower: "colour",
  Letter: "letter",
  "Add-ons": "extras",
};
const Charts = React.memo(function Charts({ sales, comparison = sales, session, history, daily = false }) {
  const [field, F] = useState("Category"),
    [rev, V] = useState(false),
    [segment, G] = useState("age");
  const items = pieces(sales.flatMap((s) => s.items)),
    total = sum(items),
    multi = sales.filter((s) => pieces(s.items).length > 1).length;
  const payments = tally(
    sales,
    (x) => x.payment,
    (x) => sum(x.items),
  );
  const combos = tally(items, (i) =>
    [i.category, describe(i)].filter(Boolean).join(" · "),
  );
  const get = (i) =>
    field === "Combination"
      ? [i.category, describe(i)].filter(Boolean).join(" · ")
      : i[product[field]];
  const extras = field === "Add-ons",
    values = extras ? items.filter((x) => x.addon) : items;
  const ranking = tally(
    values,
    extras ? (x) => x.category : get,
    rev ? (i) => i.cents : () => 1,
  );
  const labels = new Map();
  const groups = tally(sales, (x) => {
    const raw = (x[segment] || "").trim().replace(/\s+/g, " ");
    if (!raw) return "Unrecorded";
    if (segment === "gender")
      return raw === "M" ? "Male" : raw === "F" ? "Female" : raw;
    const key = raw.toLowerCase();
    if (!labels.has(key)) labels.set(key, raw);
    return labels.get(key);
  });
  const hours = tally(sales, (r) => String(hour(r))),
    peak = Number(hours[0][0]),
    start = Math.min(...hours.map(([h]) => Number(h))),
    end = Math.max(...hours.map(([h]) => Number(h)));
  const [time, H] = useState(null),
    focus = time !== null && time >= start && time <= end ? time : peak;
  const period = sales.filter((x) => hour(x) === focus);
  const pairs = tally(
    sales.filter((s) => pieces(s.items).length > 1),
    (s) =>
      pieces(s.items)
        .map((x) => x.category)
        .sort()
        .join(" + "),
  );
  const frequent = combos.filter(([k, n]) => n >= 2 && k.includes(" · "))[0];
  const places = tally(
    sales,
    (x) => x.location || "Unspecified",
    (x) => sum(x.items),
  );
  return (
    <div className="charts">
      {!daily && <Summary rows={sales} title="Total revenue" subtitle="Sales overview" />}
      <Upsell sales={sales} />
      {!daily && <Comparison
        key={history ? "session" : "all"}
        sales={comparison}
        session={session}
        history={history}
      />}
      <article className="note">
        <h2>
          <Lightbulb />
          What to check
        </h2>
        {frequent ? (
          <p>
            <b>Check stock first.</b> {frequent[0]} sold {frequent[1]} times.
            Match the remaining parts against your next event’s stock list.
          </p>
        ) : (
          <p>
            No detailed combination has sold twice yet. Check the product mix
            before changing stock levels.
          </p>
        )}
        <p>
          <b>
            {multi} of {sales.length} {sales.length === 1 ? "sale" : "sales"}
          </b>{" "}
          included multiple pieces ({pct(multi, sales.length)}).{" "}
          {pairs[0]?.[1] >= 2
            ? "Display " +
              pairs[0][0] +
              " together. They appeared in " +
              pairs[0][1] +
              " sales."
            : ""}
        </p>
      </article>
      <article>
        <div className="row">
          <h2>Product mix</h2>
          <select
            aria-label="Product breakdown"
            value={field}
            onChange={(e) => F(e.target.value)}
          >
            {Object.keys(product).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        {
          <div className="switch">
            {["Pieces", "Revenue"].map((x, i) => (
              <button key={x} aria-pressed={rev === !!i} onClick={() => V(!!i)}>
                {x}
              </button>
            ))}
          </div>
        }
        <Bars
          key={field}
          data={ranking}
          total={rev ? sum(values) : values.length}
          format={rev ? rm : String}
        />
        <small>
          {extras
            ? rev
              ? "Share of recorded add-on revenue"
              : "Share of add-on pieces"
            : rev
              ? "Share of revenue"
              : "Share of all pieces"}
          {!extras && values.some((i) => !get(i))
            ? " · Missing fields excluded from bars"
            : ""}
        </small>
      </article>
      <article>
        <h2>Payment split</h2>
        <Donut data={payments} total={total} />
        <p>
          Cash to reconcile{" "}
          <b>{rm(payments.find(([p]) => p === "Cash")?.[1] || 0)}</b>
        </p>
      </article>
      <article>
        <h2>Sales by hour</h2>
        {hours[0][1] > 1 &&
          hours.filter((x) => x[1] === hours[0][1]).length === 1 && (
            <p>
              <b>{clock(peak)} was busiest</b> with{" "}
              {pct(hours[0][1], sales.length)} of sales. Have packaging ready
              before that hour.
            </p>
          )}
        <p>
          {clock(focus)} – {clock(focus + 1)} · {period.length} sales ·{" "}
          {rm(sum(period.flatMap((s) => s.items)))}
        </p>
        <div className="hours">
          {Array.from({ length: end - start + 1 }, (_, i) => {
            const h = start + i,
              n = hours.find(([k]) => +k === h)?.[1] || 0;
            return (
              <button
                key={h}
                aria-label={clock(h) + " · " + n + " sales"}
                aria-pressed={focus === h}
                onClick={() => H(h)}
              >
                <b>{n || ""}</b>
                <i style={{ height: Math.max(2, (90 * n) / hours[0][1]) }} />
                <small>{clock(h)}</small>
              </button>
            );
          })}
        </div>
        <small>
          Malaysia time · Recorded at checkout, including backdated sales
        </small>
      </article>
      <article>
        <div className="row">
          <h2>Customers</h2>
          <select
            aria-label="Customer breakdown"
            value={segment}
            onChange={(e) => G(e.target.value)}
          >
            <option value="age">Age</option>
            <option value="gender">Gender</option>
            <option value="race">Background</option>
          </select>
        </div>
        <Bars data={groups} total={sales.length} />
        <small>One profile per sale · {sales.length} sales</small>
      </article>
      {places.length > 1 && (
        <article>
          <h2>Revenue by place</h2>
          <Bars data={places} total={total} format={rm} />
        </article>
      )}
    </div>
  );
});
function Paper({ rows }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="sheetWrap" onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>
        View as paper sheet
        <ChevronDown />
      </summary>
      {open && <div className="sheet" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {[
                "Item",
                "Chain",
                "Style",
                "Shape",
                "Design",
                "Metal",
                "Base",
                "Flower / letter",
                "Customer",
                "Payment",
                "Price (RM)",
                "Total (RM)",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) => !r.voided)
              .flatMap((r) =>
                pieces(r.items).map((x, i, all) => (
                  <tr key={r.id + "-" + i}>
                    {[
                      (x.addon ? "＋ " : "") +
                        x.category +
                        (x.parent ? " → " + x.parent : ""),
                      x.chain,
                      x.style,
                      x.shape,
                      x.series,
                      x.metal,
                      x.base,
                      [x.colour, x.letter, ...x.extras]
                        .filter(Boolean)
                        .join(" + "),
                      [r.gender, r.race, r.age].filter(Boolean).join(" / "),
                      r.payment,
                      x.unknown ? "Unknown" : (x.cents / 100).toFixed(2),
                      i === all.length - 1
                        ? (sum(r.items) / 100).toFixed(2)
                        : "",
                    ].map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                )),
              )}
          </tbody>
        </table>
      </div>}
      <small>
        Completed sales only · Each total appears on the last piece.
      </small>
    </details>
  );
}
// Report navigation never writes to the trading session or changes day locks.
function previousDate(iso) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
const formatDay = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});
const dayName = iso => formatDay.format(new Date(iso + "T00:00:00Z"));

function DayReport({ rows, sales, days, active, viewed, pick, breakdown, toggle, manage }) {
  const index = React.useMemo(() => {
    const totals = new Map();
    for (const r of rows) {
      if (!r.date || !/^\d{4}-\d\d-\d\d$/.test(r.date)) continue;
      totals.set(r.date, (totals.get(r.date) || 0) + (r.voided ? 0 : sum(r.items)));
    }
    const dates = [...new Set([active, viewed, ...Object.keys(days), ...totals.keys()])].sort().reverse();
    return { totals, dates };
  }, [rows, days, active, viewed]);
  const { totals, dates } = index;
  const at = dates.indexOf(viewed);
  const payments = React.useMemo(() => {
    const byMethod = new Map([["Cash",0], ["Card",0], ["Grab / QR",0]]);
    for (const r of sales) {
      const key = r.payment || "Other";
      byMethod.set(key, (byMethod.get(key) || 0) + sum(r.items));
    }
    return [...byMethod];
  }, [sales]);
  return (
    <section className="dayReport" aria-label="Sales by day">
      <div className="reportDates">
        <button aria-label="Previous trading day" disabled={!dates[at+1]}
          onClick={() => pick(dates[at+1])}><ChevronLeft /></button>
        <label className="reportPick">
          <CalendarDays />{dayName(viewed)}<ChevronDown />
          <select aria-label="Sales date" value={viewed} onChange={e => pick(e.target.value)}>
            {dates.map(d => (
              <option key={d} value={d}>
                {dayName(d)} · {rm(totals.get(d) || 0)}{d === active ? " · Active" : ""}
              </option>
            ))}
          </select>
        </label>
        <button aria-label="Next trading day" disabled={!dates[at-1]}
          onClick={() => pick(dates[at-1])}><ChevronRight /></button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <Summary rows={sales} title="Total revenue"
          subtitle={["All places", days[viewed] ? "Closed" : viewed === active ? "Active day" : "Open"].join(" · ")} />
      </div>
      <div className="reportPayments">
        {payments.map(([method,amount]) => (
          <div key={method}><small>{method}</small><b>{rm(amount)}</b></div>
        ))}
      </div>
      {!manage && sales.length > 0 && (
        <div className="switch dayTabs">
          <button aria-pressed={!breakdown} onClick={() => toggle(false)}>Sales list</button>
          <button aria-pressed={breakdown} onClick={() => toggle(true)}>Breakdown</button>
        </div>
      )}
    </section>
  );
}

const sortModes = {
  latest: "Latest first",
  oldest: "Oldest first",
  type: "Item type A–Z",
  payment: "Payment A–Z",
  high: "Highest amount",
  low: "Lowest amount",
};
function sortReceipts(rows, mode) {
  if (mode === "oldest") return [...rows].sort(byTime);
  const key = mode === "type" ? r => r.items[0]?.category || ""
    : mode === "payment" ? r => r.payment || ""
    : mode === "high" || mode === "low" ? r => sum(r.items) : null;
  const keys = key && new Map(rows.map(r => [r, key(r)]));
  return [...rows].sort((a,b) => {
    if (keys) {
      const x = keys.get(a), y = keys.get(b);
      const delta = typeof x === "string" ? x.localeCompare(y)
        : mode === "high" ? y - x : x - y;
      if (delta) return delta;
    }
    return byTime(b,a);
  });
}

export default function Reports({
  rows,
  allRows,
  session,
  date,
  reload,
  initialScope,
  days,
  day,
  correct,
  receive,
  manage,
}) {
  const [demo, D] = useState(false);
  const [scope, S] = useState(initialScope),
    [place, P] = useState(""),
    [bazaar, B] = useState(""),
    [from, F] = useState(""),
    [to, T] = useState(""),
    [limit, L] = useState(15),
    [search, Q] = useState("");
  const [paymentSale, selectSale] = useState(null);
  const paymentDialog = React.useRef(null);
  const [savingPayment, setSavingPayment] = useState(false);
  React.useEffect(() => {
    if (paymentSale) paymentDialog.current.showModal();
  }, [paymentSale]);
  async function changePayment(payment) {
    const sale = paymentSale;
    if (!sale || savingPayment) return;
    if (days[sale.date] || sale.voided) {
      selectSale(null);
      alert("This sale is locked. Review the latest ledger.");
      return;
    }
    if (payment === sale.payment) return selectSale(null);
    setSavingPayment(true);
    try {
      const updated = revise(sale, {payment});
      await ledger(updated, sale);
      receive([updated]);
    } catch {
      await reload();
      alert("Payment unchanged. Review the latest receipt and try again.");
    } finally {
      setSavingPayment(false);
      selectSale(null);
    }
  }
  async function remove(r, del) {
    if (
      !confirm(
        (del
          ? "Delete this sale from the ledger and exports?"
          : "Void this sale and keep it in the ledger?") +
          " " +
          r.date +
          " · " +
          rm(sum(r.items)),
      )
    )
      return;
    try {
      await ledger(revise(r, { voided: true, deleted: del }), r);
      await reload();
    } catch {
      await reload();
      alert(
        "Sale changed or unavailable. Review the ledger before trying again.",
      );
    }
  }
  const [sort, setSort] = useState(() => read("tpa-ledger-sort", "latest"));
  const numbers = React.useMemo(() => saleNumbers(allRows), [allRows]);
  const [picked, setPicked] = useState("");
  const [breakdown, toggle] = useState(false);
  const [onlyAdd, only] = useState(false);
  const daily = scope === "Day";
  const viewed = daily && picked ? picked : date;
  const yesterday = previousDate(today());
  function resetList() {
    only(false);
    Q("");
    L(15);
  }
  function pick(d) {
    setPicked(d === date ? "" : d);
    resetList();
  }
  const pending = read("petal_archive_pending_queue_v1", []);
  const filtered = React.useMemo(() => rows.filter((r) =>
    scope === "Day" ? r.date === viewed : scope === "Session"
      ? inSession(r, session, date)
      : (!place || normalized(r.location) === place) &&
        (!bazaar || normalized(r.eventName) === bazaar) &&
        (!from || r.date >= from) &&
        (!to || r.date <= to),
  ), [rows, scope, viewed, date, session, place, bazaar, from, to]);
  const sales = React.useMemo(() => filtered.filter((r) => !r.voided), [filtered]);
  const dayCharts = daily && breakdown && sales.length > 0 && !manage;
  const sorted = React.useMemo(() => sortReceipts(filtered, sort), [filtered,sort]);
  const query = search.trim().toLowerCase();
  const number = /^#\d+$/.test(query) ? Number(query.slice(1)) : null;
  const shown = !onlyAdd && !query ? sorted : sorted.filter(
    (r) =>
      (!onlyAdd || upsell(r.items).count > 0) &&
      (number !== null ? numbers.get(r.id) === number : [
        r.location,
        r.eventName,
        r.payment,
        r.date,
        ...r.items.flatMap((x) => [x.category, describe(x)]),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)),
  );
  const listControls = (<>
        <button
          className="onlyAdd"
          aria-pressed={onlyAdd}
          onClick={() => only(!onlyAdd)}
        >
          With add-ons
        </button>
        <label className="search">
          <Search />
          <input
            aria-label="Search by sale number, piece, place or payment"
            placeholder="Sale #, piece, place or payment"
            value={search}
            onChange={(e) => Q(e.target.value)}
          />
        </label>
  </>);
  if (demo)
    return (
      <div className="enter">
        <div className="row">
          <h1>Insights</h1>
          <button
            onClick={() => {
              D(false);
              window.scrollTo(0, 0);
            }}
          >
            Exit sample
          </button>
        </div>
        <div className="sample">
          <b>Sample data</b>
          <small>Illustrative sales only. Your records are unchanged.</small>
        </div>
        <Charts sales={sample} />
      </div>
    );
  return (
    <div className="enter">
      <div className="row">
        <h1>{manage ? "Manage sales" : "Insights"}</h1>
        <button disabled={!filtered.length} onClick={() => download(sorted, false, numbers)}>
          <Download />
          Export CSV
        </button>
      </div>
      {paymentSale && (
        <dialog className="pair paymentEdit" ref={paymentDialog} aria-label="Change payment"
          onCancel={e => savingPayment ? e.preventDefault() : selectSale(null)}>
          <div className="row">
            <h2>Change payment</h2>
            <button className="quiet close" aria-label="Cancel payment change"
              disabled={savingPayment} onClick={() => selectSale(null)}><X /></button>
          </div>
          <p>#{numbers.get(paymentSale.id)} · {dayName(paymentSale.date)} · {rm(sum(paymentSale.items))}</p>
          <small>Choose a method to save the change.</small>
          <div className="payment">
            {["Grab / QR","Card","Cash"].map(method =>
              <button key={method} aria-pressed={method === paymentSale.payment}
                disabled={savingPayment} onClick={() => changePayment(method)}>{method}</button>
            )}
          </div>
        </dialog>
      )}
      <div className="row filters">
        <div className="switch">
          {["All sales", "Day", "Session"].map((v) => (
            <button key={v} aria-pressed={scope === v} onClick={() => { if (v !== scope) { S(v); resetList(); toggle(false); } }}>
              {v}
            </button>
          ))}
        </div>
        {daily ? (
          viewed !== date ? (
            <button className="quiet dateShortcut" onClick={() => pick(date)}>Active day</button>
          ) : yesterday !== date ? (
            <button className="quiet dateShortcut" onClick={() => pick(yesterday)}>Yesterday</button>
          ) : null
        ) : scope === "Session" ? (
          <small>
            {[date, session.eventName, session.location]
              .filter(Boolean)
              .join(" · ")}
          </small>
        ) : (
          <details>
            <summary>
              Filters {place || bazaar || from || to ? "•" : ""}
            </summary>
            <div>
              {[
                [place, P, "location", "Place"],
                [bazaar, B, "eventName", "Bazaar"],
              ].map(([v, set, k, t]) => (
                <label key={k}>
                  {t}
                  <select value={v} onChange={(e) => set(e.target.value)}>
                    <option value="">All</option>
                    {filterOptions(rows, k).map(([key, x]) => (
                      <option key={key} value={key}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                From
                <input
                  type="date"
                  value={from}
                  onChange={(e) => F(e.target.value)}
                />
              </label>
              <label>
                Until
                <input
                  type="date"
                  min={from}
                  value={to}
                  onChange={(e) => T(e.target.value)}
                />
              </label>
              <button
                onClick={() => {
                  P("");
                  B("");
                  F("");
                  T("");
                }}
              >
                Reset
              </button>
            </div>
          </details>
        )}
      </div>
      {daily && <DayReport {...{ rows, sales, days, viewed, pick, breakdown, toggle, manage }} active={date} />}
      {dayCharts && <Charts key={viewed} sales={sales} daily session={session} />}
      {!manage && !daily &&
        (sales.length ? (
          <Charts
            sales={sales}
            comparison={scope === "Session" ? rows : sales}
            session={session}
            history={scope === "Session"}
          />
        ) : (
          <article className="empty">
            <BarChart3 />
            <h2>No completed sales</h2>
            <p>
              {rows.length
                ? "Check the date, place and bazaar filters."
                : "Your first sale will show the product mix, payment split, busiest hours and customer profiles here."}
            </p>
            <button
              className="dark"
              onClick={() => {
                D(true);
                window.scrollTo(0, 0);
              }}
            >
              Explore sample insights
            </button>
          </article>
        ))}
      {!manage && scope === "Session" && !sales.length && (
        <Comparison sales={rows} session={session} history />
      )}
      {!dayCharts && <article key={daily ? viewed : scope} className={daily ? "ledger dayList" : "ledger"}>
        <div className="row">
          <h2>
            <BookOpen />
            {daily ? "Receipts" : "Ledger"}
          </h2>
          {daily && viewed !== date ? <small>{dayName(viewed)}</small> : (
            <button className="quiet" onClick={() => day(date)}>Day close</button>
          )}
        </div>
        {filtered.length > 0 && (
          <div className="ledgerSort">
            <small>Daily sale #</small>
            <label>
              <ArrowDownUp />
              <select aria-label="Sort sales" value={sort} onChange={e => {
                const mode = e.target.value;
                setSort(mode);
                L(15);
                try { localStorage.setItem("tpa-ledger-sort", JSON.stringify(mode)); }
                catch { /* Keep sorting available without persistent storage. */ }
              }}>
                {Object.entries(sortModes).map(([key,label]) =>
                  <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
          </div>
        )}
        {daily && filtered.length > 0 && (
          <details className="receiptFilters">
            <summary><Search /> Search by # or details{onlyAdd || search ? " · " + shown.length + " results" : ""}<ChevronDown /></summary>
            {listControls}
          </details>
        )}
        {!daily && listControls}
        {!shown.length && <p>{daily && !filtered.length ? "No sales recorded for this date." : "No matching sales"}</p>}
        {!daily && shown.length > 0 && <Paper rows={shown} />}
        {shown.slice(0, limit).map((r) => (
          <details key={r.id} className="receipt">
            <summary>
              <span>
                <span className="saleNumber">#{numbers.get(r.id)}</span>
                {r.items.map((i) => i.category).join(" + ")}
                {upsell(r.items).count > 0 && (
                  <small className="extraCount">
                    {upsell(r.items).count} add-on
                    {upsell(r.items).count === 1 ? "" : "s"}
                  </small>
                )}
                <small>
                  {!daily && r.date + " · "}
                  {new Date(r.time).toLocaleTimeString("en-GB", {
                    timeZone: "Asia/Kuala_Lumpur",
                    timeStyle: "short",
                  })}{" "}
                  {r.location && "· " + r.location}
                </small>
              </span>
              <span className="receiptAmount">
                <b>{r.voided ? "Void" : rm(sum(r.items))}</b>
                {days[r.date] || r.voided ? <small>{r.payment}</small> : (
                  <button className="paymentLink" aria-label={"Change payment for sale #" + numbers.get(r.id) + " · " + r.payment}
                    onClick={e => {
                      e.preventDefault();
                      e.stopPropagation();
                      selectSale(r);
                    }}>
                    {r.payment || "Payment"} <Pencil aria-hidden="true" />
                  </button>
                )}
              </span>
              <ChevronDown />
            </summary>
            <p>
              {[r.eventName, r.organiser, r.gender, r.race, r.age]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <Receipt items={r.items} />
            {days[r.date] ? (
              <button onClick={() => day(r.date)}>Closed · Review day</button>
            ) : (
              <div className="manage">
                {!r.voided && (
                  <>
                    <button onClick={() => correct(r)}>Edit sale</button>
                    <button onClick={() => remove(r, false)}>Void sale</button>
                  </>
                )}
                <button onClick={() => remove(r, true)}>Delete sale</button>
              </div>
            )}
          </details>
        ))}
        {shown.length > limit && (
          <button onClick={() => L(limit + 15)}>More sales</button>
        )}
        {daily && shown.some(r => !r.voided) && <Paper rows={shown} />}
        {daily ? filtered.some(r => r.voided) && (
          <p>Voided receipts are listed and exported but excluded from revenue.</p>
        ) : (
          <p>Export includes voided rows marked “Void”. Charts exclude them. Back
          up this device before clearing browser data.</p>
        )}
        {pending.length > 0 && (
          <button onClick={() => download(pending, true)}>
            Export previous queue ({pending.length})
          </button>
        )}
      </article>}
    </div>
  );
}

function Receipt({ items }) {
  const u = upsell(items);
  return (
    <div className="bill">
      {items.map((x, i) => (
        <div key={i}>
          {split(x).map((part, j) => (
            <div
              key={j}
              className={"billRow " + (part.addon ? "attached" : "")}
            >
              <span>
                {part.addon ? "＋ " : u.count ? i + 1 + ". " : ""}
                {part.category}
                {part.parentId && (
                  <small>
                    For {items.findIndex((m) => m.lineId === part.parentId) + 1}
                    . {items.find((m) => m.lineId === part.parentId)?.category}
                  </small>
                )}
                {!j && <small>{describe(part)}</small>}
                {part.unallocated && <small>Includes unpriced extras</small>}
              </span>
              <b>
                {part.unknown
                  ? "Unknown"
                  : part.addon && !part.cents
                    ? "Free"
                    : rm(part.cents)}
              </b>
            </div>
          ))}
        </div>
      ))}
      {u.count > 0 && (
        <div className="billRow billSum">
          <span>
            {u.units} {u.units === 1 ? "piece" : "pieces"} · {u.count} add-on
            {u.count === 1 ? "" : "s"}
            {u.unpriced > 0 && <small>{u.unpriced} unpriced</small>}
          </span>
          <b>
            {u.unpriced === u.count ? "Unknown" : rm(u.revenue)}
            <small>Upsell</small>
          </b>
        </div>
      )}
    </div>
  );
}
function Upsell({ sales }) {
  const u = upsell(sales.flatMap((s) => s.items));
  const withExtra = sales.filter((s) => upsell(s.items).count > 0).length;

  const unknown = u.count > 0 && u.unpriced === u.count;
  const total = sum(sales.flatMap((s) => s.items));
  const byType = tally(u.addons, (x) => x.category);
  const byParent = tally(
    sales.flatMap((s) => pieces(s.items)).filter((x) => x.addon && x.cents > 0),
    (x) =>
      x.parent ? x.parent + " → " + x.category : "Unlinked · " + x.category,
    (x) => x.cents,
  );
  const paidOrders = sales.filter((s) => upsell(s.items).paid > 0).length;

  return (
    <article className="upsell">
      <h2>Add-ons & upselling</h2>
      <div className="upRevenue">
        <div className="row">
          <span>Main items</span>
          <b>{rm(total - u.revenue)}</b>
        </div>
        <div className="row">
          <span>Add-on revenue</span>
          <b>{unknown ? "Unknown" : rm(u.revenue)}</b>
        </div>
        <div className="row">
          <span>Total revenue</span>
          <b>{rm(total)}</b>
        </div>
        {u.revenue > 0 && (
          <small>Add-ons account for {pct(u.revenue, total)} of revenue.</small>
        )}
      </div>
      <div className="upMetrics">
        {[
          [u.count, "Add-on pieces"],
          [paidOrders, "Paid add-on sales"],
          [(u.count / sales.length).toFixed(2), "Add-ons per sale"],
          [
            unknown ? "Unknown" : rm(Math.round(u.revenue / sales.length)),
            "Upsell per sale",
          ],
        ].map(([value, label]) => (
          <div key={label}>
            <b>{value}</b>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <div className="row">
        <span>Sales with add-ons</span>
        <b>
          {withExtra} / {sales.length} · {pct(withExtra, sales.length)}
        </b>
      </div>
      <div className="attachTrack">
        <i style={{ width: pct(withExtra, sales.length) }} />
      </div>
      <p>
        {u.paid} paid · {u.free} free · {u.unpriced} unpriced
      </p>
      {u.unpriced > 0 && (
        <small>
          {u.unpriced} add-on{u.unpriced === 1 ? " has" : "s have"} no recorded
          price. Revenue stays with the main piece until you edit the sale.
        </small>
      )}
      {byParent.length > 0 && (
        <details open>
          <summary>
            Upsell by pairing <ChevronDown />
          </summary>
          <Bars data={byParent} total={u.revenue} format={rm} />
        </details>
      )}
      {u.count > 0 && (
        <details>
          <summary>
            Top add-ons <ChevronDown />
          </summary>
          <Bars data={byType} total={u.count} />
        </details>
      )}
      <small>
        Each checkout counts as one customer visit. Averages include visits
        without add-ons.
      </small>
    </article>
  );
}
