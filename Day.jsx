import { upsell } from "./pieces";
import React, { useState } from "react";
import {
  CalendarCheck,
  Lock,
  Unlock,
  X,
  ArrowRight,
  Download,
} from "lucide-react";
import { rm, sum, today, download, saleNumbers } from "./ledger";
export function after(date) {
  const next = new Date(date + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}
export function label(date) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
export default function Day({
  date,
  active,
  days,
  rows,
  allRows,
  close,
  change,
  start,
  select,
  drafting,
}) {
  const [working, W] = useState(false),
    [error, E] = useState("");
  const closed = days[date];
  React.useEffect(() => E(""), [date, closed]);
  const records = rows.filter((r) => r.date === date);
  const sales = records.filter((r) => !r.voided),
    items = sales.flatMap((r) => r.items);
  const upcoming = after(active);
  const [target, T] = useState(upcoming < today() ? today() : upcoming);
  const dates = [
    ...new Set([active, ...Object.keys(days), ...rows.map((r) => r.date)]),
  ]
    .sort()
    .reverse();
  async function submit(begin = false) {
    if (working) return;
    if (
      !begin && !confirm(
        closed
          ? "Reopen " +
              label(date) +
              " for corrections on all connected phones?"
          : "Close " +
              label(date) +
              " at " +
              rm(sum(items)) +
              " across all places? New sales and changes for this date will be locked.",
      )
    )
      return;
    W(true);
    E("");
    try {
      if (begin) await start(target);
      else await change(date, records, closed);
    } catch (err) {
      const action = begin ? "start" : closed ? "reopen" : "close";
      const messages = {
        changed:
          "Sales or day status changed. Syncing now. Review the updated totals before trying again.",
        code: "Family code rejected. Open Insights and check family sync before trying again.",
        offline:
          "This phone is offline. Reconnect to " +
          action +
          " the day across all phones. Sales are saved locally.",
        server:
          "The family sync server couldn't " +
          action +
          " the day. Your sales are saved. Try again shortly.",
        update:
          "Family sync did not confirm the day status. Check Insights for the latest sync status.",
      };
      E(
        messages[err.message] ||
          "Could not confirm the day status. Check your connection and review the trading date before retrying.",
      );
    } finally {
      W(false);
    }
  }
  return (
    <div className="narrow day enter">
      <div className="row">
        <h1>Day close</h1>
        <button
          className="quiet close"
          aria-label="Back to sale"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <label>
        Trading date
        <select
          disabled={working}
          value={date}
          onChange={(e) => {
            E("");
            select(e.target.value);
          }}
        >
          {dates.map((d) => (
            <option key={d} value={d}>
              {label(d)} · {days[d] ? "Closed" : "Open"}
            </option>
          ))}
        </select>
      </label>
      {closed && date === active && (
        <div className="nextDay">
          <label>
            Next trading date
            <input
              type="date"
              value={target}
              min={upcoming}
              onChange={(e) => T(e.target.value)}
            />
          </label>
          <button
            className="dark wide"
            disabled={
              working ||
              drafting ||
              !target ||
              target < upcoming ||
              !!days[target]
            }
            onClick={() => submit(true)}
          >
            {working ? "Checking…" : "Start next day"} <ArrowRight />
          </button>
        </div>
      )}
      <article>
        <h2>
          <CalendarCheck />
          All places · {label(date)}
        </h2>
        <div className="amount">{rm(sum(items))}</div>
        <small>
          {sales.length} {sales.length === 1 ? "sale" : "sales"} ·{" "}
          {upsell(items).units} {upsell(items).units === 1 ? "piece" : "pieces"}{" "}
          · {records.length - sales.length} voided
        </small>
        {upsell(items).count > 0 && (
          <p>
            {upsell(items).count} add-ons · {rm(upsell(items).revenue)} recorded
            {upsell(items).unpriced > 0
              ? " · " + upsell(items).unpriced + " unpriced"
              : ""}
          </p>
        )}
        {["Cash", "Card", "Grab / QR"].map((p) => (
          <div className="row tender" key={p}>
            <span>{p}</span>
            <b>
              {rm(
                sum(
                  sales.filter((s) => s.payment === p).flatMap((s) => s.items),
                ),
              )}
            </b>
          </div>
        ))}
        <button
          className="wide"
          disabled={!records.length}
          onClick={() => download(records, false, saleNumbers(allRows))}
        >
          <Download />
          Export day
        </button>
      </article>
      {error && <p role="alert">{error}</p>}
      {closed ? (
        <>
          <p>
            Closed{" "}
            {new Date(closed).toLocaleString("en-GB", {
              timeZone: "Asia/Kuala_Lumpur",
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            MYT
          </p>
          <button className="wide" disabled={working} onClick={() => submit()}>
            <Unlock />
            Reopen day
          </button>
        </>
      ) : (
        <>
          <p>
            {drafting
              ? "Finish or discard the current sale first."
              : "Check cash and electronic payments before closing. Sync other phones first. Reopen this date to make corrections."}
          </p>
          <button
            className="dark wide"
            disabled={working || drafting}
            onClick={() => submit()}
          >
            <Lock />
            {working ? "Checking…" : "Close day"}
          </button>
        </>
      )}
    </div>
  );
}
