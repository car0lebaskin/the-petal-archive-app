import React, { useState } from "react";
import { download, ledger, read, sum, rm, describe } from "./ledger";
function split(values) {
  const counts = new Map();
  for (const v of values.filter(Boolean))
    counts.set(v, (counts.get(v) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6);
}
const hour = (r) =>
  new Date(r.time).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
  }) + ":00";
export default function Reports({ rows, page, session, date, reload }) {
  const [all, A] = useState(false),
    [limit, L] = useState(20);
  const pending = read("petal_archive_pending_queue_v1", []);
  const sales = rows.filter(
    (r) =>
      !r.voided &&
      (all ||
        (r.date === date &&
          ["location", "organiser", "eventName"].every(
            (k) => (r[k] || "") === (session[k] || ""),
          ))),
  );
  const items = sales.flatMap((r) => r.items),
    total = sum(items);
  if (page === "Sales")
    return (
      <>
        <h1>Sales</h1>
        <p>
          Only on this device. Export before clearing browser data or changing
          phones. Cloud sync is off.
        </p>
        {pending.length > 0 && (
          <article>
            {pending.length} pending sales from the previous version are stored
            separately.{" "}
            <button onClick={() => download(pending, true)}>
              Export previous queue
            </button>
          </article>
        )}
        <button
          className="primary"
          disabled={!rows.length}
          onClick={() => download(rows)}
        >
          Export all sales · CSV
        </button>
        <h3>{rows.length} records</h3>
        {rows.slice(0, limit).map((r) => (
          <article key={r.id}>
            <div className="row">
              <b>
                {r.payment} · {r.voided ? "Void" : rm(sum(r.items))}
              </b>
              <small>
                {r.date}{" "}
                {new Date(r.time).toLocaleTimeString("en-GB", {
                  timeZone: "Asia/Kuala_Lumpur",
                  timeStyle: "short",
                })}
              </small>
            </div>
            {r.items.map((i, n) => (
              <p key={n}>
                {i.category} · {rm(i.cents)}
                <small>{describe(i)}</small>
              </p>
            ))}
            <small>
              {[r.location, r.eventName, r.organiser, r.gender, r.race, r.age]
                .filter(Boolean)
                .join(" · ")}
            </small>
            {!r.voided && (
              <button
                onClick={async () => {
                  if (confirm("Void this sale and exclude it from insights?"))
                    try {
                      await ledger({ ...r, voided: true });
                      reload();
                    } catch {
                      alert("Void failed");
                    }
                }}
              >
                Void sale
              </button>
            )}
          </article>
        ))}
        {rows.length > limit && (
          <button onClick={() => L(limit + 20)}>Show more</button>
        )}
      </>
    );
  return (
    <>
      <h1>Insights</h1>
      <div className="chips">
        <button aria-pressed={!all} onClick={() => A(false)}>
          Session
        </button>
        <button aria-pressed={all} onClick={() => A(true)}>
          All sales
        </button>
      </div>
      <p>
        {all
          ? "All dates"
          : [date, session.location, session.eventName, session.organiser]
              .filter(Boolean)
              .join(" · ")}{" "}
        · This device
      </p>
      <article>
        <h1>{rm(total)}</h1>
        {sales.length} sales · {items.length} pieces
        <p>
          Average order {rm(Math.round(total / (sales.length || 1)))} ·{" "}
          {(items.length / (sales.length || 1)).toFixed(1)} pieces per sale
        </p>
      </article>
      <article>
        <h2>Payment split</h2>
        {["Grab / QR", "Card", "Cash"].map((p) => {
          const n = sum(
            sales.filter((r) => r.payment === p).flatMap((r) => r.items),
          );
          return (
            <div key={p}>
              <p className="row">
                {p}
                <b>{rm(n)}</b>
              </p>
              <meter min="0" max={total || 1} value={n} />
            </div>
          );
        })}
      </article>
      {Object.entries({
        "Top items": items.map((x) => x.category),
        "Add-ons": items.flatMap((x) => x.extras),
        Chains: items.map((x) => x.chain),
        Shapes: items.map((x) => x.shape),
        Materials: items.map((x) => x.metal),
        Colours: items.map((x) => x.colour),
        Initials: items.map((x) => x.letter),
        Styles: items.map((x) => x.style),
        Series: items.map((x) => x.series),
        Bases: items.map((x) => x.base),
        Age: sales.map((x) => x.age),
        Gender: sales.map((x) => x.gender),
        Ethnicity: sales.map((x) => x.race),
        "Sales by hour": sales.map(hour),
        "Sales by location": sales.map((x) => x.location),
      }).map(([title, v]) => {
        const pairs = split(v);
        return (
          pairs.length > 0 && (
            <article key={title}>
              <h2>{title}</h2>
              {pairs.map(([k, n]) => (
                <p key={k} className="row">
                  {k}
                  <b>{n}</b>
                </p>
              ))}
            </article>
          )
        );
      })}
    </>
  );
}
