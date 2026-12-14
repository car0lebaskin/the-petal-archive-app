import React, { useMemo, useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import { rm, sum } from "./ledger";
import { upsell } from "./pieces";

const clean = (v) => (v || "").trim().replace(/\s+/g, " ");
export const normalized = (v) => clean(v).toLowerCase();
export const keyFor = (r) =>
  JSON.stringify([r.eventName, r.location, r.organiser].map(normalized));
const dayLabel = (date) =>
  new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const stats = () => ({ revenue: 0, orders: 0, units: 0, extra: 0 });
function aggregate(sales) {
  const groups = new Map();
  for (const r of sales) {
    if (!r.date || r.voided || r.deleted) continue;
    const key = keyFor(r);
    if (!groups.has(key)) {
      const title =
        clean(r.eventName) ||
        clean(r.location) ||
        clean(r.organiser) ||
        "Unspecified bazaar";
      const detail = [clean(r.location), clean(r.organiser)]
        .filter((t) => t && t !== title)
        .join(" · ");
      groups.set(key, { ...stats(), key, title, detail, days: new Map() });
    }
    const group = groups.get(key);
    if (!group.days.has(r.date))
      group.days.set(r.date, {
        ...stats(),
        key: r.date,
        title: dayLabel(r.date),
      });
    const u = upsell(r.items),
      total = sum(r.items);
    for (const target of [group, group.days.get(r.date)]) {
      target.revenue += total;
      target.orders++;
      target.units += u.units;
      target.extra += u.revenue;
    }
  }
  return [...groups.values()]
    .map((g) => {
      const days = [...g.days.values()].sort((a, b) =>
        b.key.localeCompare(a.key),
      );
      return { ...g, days, latest: days[0].key };
    })
    .sort((a, b) => b.latest.localeCompare(a.latest));
}
const metrics = {
  revenue: "Revenue",
  daily: "Revenue / day",
  orders: "Sales",
  units: "Pieces",
  basket: "Avg. sale",
  extra: "Add-on revenue",
};
const count = (n, label) => n + " " + label + (n === 1 ? "" : "s");
export default function Comparison({ sales, session, history = false }) {
  const groups = useMemo(() => aggregate(sales), [sales]);
  const [id, select] = useState(""),
    [ranking, rank] = useState(false),
    [metric, measure] = useState("revenue"),
    [expanded, expand] = useState(false);
  const group =
    groups.find((g) => g.key === id) ||
    groups.find((g) => g.key === keyFor(session || {})) ||
    groups[0];
  if (!group) return null;
  const byDay = ranking && metric === "daily";
  const value = (r) =>
    byDay
      ? r.revenue / r.days.length
      : metric === "basket"
        ? r.revenue / r.orders
        : r[metric === "daily" ? "revenue" : metric];
  const format = (n) =>
    ["units", "orders"].includes(metric) ? String(n) : rm(Math.round(n));
  const data = ranking
    ? [...groups].sort((a, b) => value(b) - value(a))
    : group.days;
  const max = Math.max(...data.map(value));
  const best = data.filter((x) => value(x) === max);
  function change(i) {
    const prev = data[i + 1];
    if (!prev || !value(prev)) return "";
    const diff = Math.round(100 * (value(data[i]) / value(prev) - 1));
    return (diff > 0 ? "+" : "") + diff + "%";
  }
  function showDays(key) {
    if (key) select(key);
    if (metric === "daily") measure("revenue");
    rank(false);
    expand(false);
  }
  return (
    <article className="comparison">
      <h2>Bazaar performance</h2>
      {history && (
        <small>All dates and bazaars · Only this chart spans sessions.</small>
      )}
      <div className="switch">
        <button aria-pressed={!ranking} onClick={() => showDays()}>
          Daily sales
        </button>
        <button
          aria-pressed={ranking}
          onClick={() => {
            rank(true);
            expand(false);
          }}
        >
          Compare bazaars
        </button>
      </div>
      <div className="compareControls">
        {!ranking && (
          <select
            aria-label="Daily sales bazaar"
            value={group.key}
            onChange={(e) => showDays(e.target.value)}
          >
            {groups.map((g) => (
              <option key={g.key} value={g.key}>
                {[g.title, g.detail].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Comparison metric"
          value={metric}
          onChange={(e) => measure(e.target.value)}
        >
          {Object.entries(metrics)
            .filter(([k]) => ranking || k !== "daily")
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </select>
      </div>
      {!ranking && (
        <div className="compareIntro">
          {group.title.length + group.detail.length > 25 && (
            <small>
              {[group.title, group.detail].filter(Boolean).join(" · ")}
            </small>
          )}
          <span>
            {rm(group.revenue)} across {count(data.length, "day")} ·{" "}
            {rm(Math.round(group.revenue / data.length))}/day
          </span>
        </div>
      )}
      {data.length > 1 && max > 0 && (
        <p className="compareLead">
          {best.length > 1
            ? count(best.length, ranking ? "bazaar" : "day") + " tied for first"
            : (ranking ? "Leading bazaar · " : "Best day · ") +
              best[0].title}{" "}
          · <b>{format(max)}</b>
        </p>
      )}
      {data.slice(0, expanded ? undefined : 5).map((r, i) => {
        const Tag = ranking ? "button" : "div";
        return (
          <Tag
            key={r.key}
            className="compareRow"
            onClick={ranking ? () => showDays(r.key) : undefined}
          >
            <span className="row">
              <b>{r.title}</b>
              <strong>
                {format(value(r))}
                {ranking && <ChevronRight />}
              </strong>
            </span>
            {r.detail && <small>{r.detail}</small>}
            <span className="compareBar">
              <i style={{ width: (100 * value(r)) / (max || 1) + "%" }} />
            </span>
            <small className="row">
              <span>
                {[
                  ranking && count(r.days.length, "day"),
                  metric !== "orders" && count(r.orders, "sale"),
                  metric !== "units" && count(r.units, "piece"),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <b>
                {ranking
                  ? byDay
                    ? rm(r.revenue) + " total"
                    : rm(Math.round(r.revenue / r.days.length)) + "/day"
                  : change(i)}
              </b>
            </small>
          </Tag>
        );
      })}
      {data.length > 5 && (
        <button className="quiet" onClick={() => expand(!expanded)}>
          {expanded ? "Show less" : "Show all " + data.length}
          <ChevronDown />
        </button>
      )}
      <small className="compareHint">
        {data.length === 1
          ? (ranking
              ? "Only one bazaar has sales in this view."
              : "Only one day has sales here.") + " "
          : ""}
        {ranking
          ? "Tap a bazaar for daily sales. "
          : data.length > 1
            ? "Change is versus the previous selling day. "
            : ""}
        Only days with completed sales count. Open days include sales so far.
      </small>
    </article>
  );
}
