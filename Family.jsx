import React, { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, Loader2, X, RefreshCw, Copy } from "lucide-react";
import { pendingSales, savedCursor, listenForChanges, mergeRemote, stamp } from "./ledger";

import { choiceBatch, acceptChoices, choiceWrite } from "./choiceSync";

const endpoint = "/api/family";
const storage = "tpa-family-v1";
const clean = (s) => s.trim().toLowerCase().replace(/[\s-]/g, "");
const display = (s) => s.match(/.{1,4}/g)?.join("-") || "";
async function request(body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    if (r.status === 409) throw new Error("changed");
    if (r.status === 502) throw new Error("server");
    if (!r.ok)
      throw new Error([401, 403].includes(r.status) ? "code" : "network");
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
export function marketRequest(market_changes) {
  return request({ access_code: localStorage.getItem(storage), market_changes });
}
function deviceId() {
  const key = "tpa-alert-device";
  const id = localStorage.getItem(key) || crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}
function call(code, after = 0, changes = []) {
  return request({
    access_code: code, since_rev: after, changes,
    device_id: changes[0]?.dayAction ? deviceId() : undefined,
  });
}
const hex = (bytes) =>
  Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
async function connect(candidate) {
  const temp = storage + "-pending";
  try {
    await call(candidate);
    return candidate;
  } catch (e) {
    if (e.message !== "code") throw e;
  }
  // Save before claiming so a lost response can be retried on the first phone.
  let secret = localStorage.getItem(temp);
  if (secret) {
    try {
      await call(secret);
      return secret;
    } catch (e) {
      if (e.message !== "code") throw e;
    }
  }
  secret = hex(crypto.getRandomValues(new Uint8Array(16)));
  localStorage.setItem(temp, secret);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  if (
    !(await request({
      setup_code: candidate,
      family_hash: hex(new Uint8Array(digest)),
    }))
  ) {
    localStorage.removeItem(temp);
    throw new Error("code");
  }
  return secret;
}
export async function changeDay(date, rows, closedAt, revision, previous) {
  const code = localStorage.getItem(storage);
  if (!code) return null;
  if (!navigator.onLine) throw new Error("offline");
  const snapshot = Object.fromEntries(
    rows
      .filter((r) => r.date === date && !r.deleted)
      .map((r) => [r.id, stamp(r)]),
  );
  const result = await call(code, 0, [
    {
      dayAction: previous ? "start" : closedAt ? "reopen" : "close",
      date, closedAt, snapshot, previous,
      expectedRev: revision >= 0 ? revision : undefined,
    },
  ]);
  if (
    !result.days ||
    !Number.isInteger(result.dayRev) ||
    (previous ? result.activeDay !== date || !!result.days[date] : Boolean(result.days[date]) === Boolean(closedAt))
  )
    throw new Error("update");
  return result;
}
function DayAlerts({ code }) {
  const supported = "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
  const [enabled, setEnabled] = useState(() => supported && Notification.permission === "granted" &&
    localStorage.getItem("tpa-alerts") === "on");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  function send(alerts, details) {
    return request({ access_code: code, device_id: deviceId(), alerts, details });
  }
  async function toggle() {
    setWorking(true);
    setError("");
    try {
      if (!enabled && await Notification.requestPermission() !== "granted") {
        setError("Allow notifications in your phone or browser settings. In-app updates stay on.");
        return;
      }
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => setTimeout(reject, 6000)),
      ]);
      const manager = registration.pushManager;
      const current = await manager.getSubscription();
      if (enabled) {
        await send("unsubscribe");
        if (current) await current.unsubscribe();
      } else {
        const { key } = await send("key");
        if (!key) throw new Error("Missing key");
        const subscription = current || await manager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
        await send("subscribe", subscription.toJSON());
      }
      localStorage.setItem("tpa-alerts", enabled ? "off" : "on");
      setEnabled(!enabled);
    } catch {
      setError("Couldn’t change phone alerts. Reopen the app online and retry. In-app updates stay on.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <>
      <p>{supported
        ? "Get a notification on this phone when family starts, closes or reopens a trading day."
        : "Day updates appear in the app. Phone alerts require a browser or installed app that supports push."}</p>
      {supported && (
        <button className="wide" disabled={working} onClick={toggle}>
          {working ? "Updating…" : enabled ? "Turn off day alerts" : "Enable day alerts"}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

export default function Family({ receive, reload, acceptDays, wakeId, onJoin }) {
  const [code, setCode] = useState(() => {
    try {
      return localStorage.getItem(storage) || "";
    } catch {
      return "";
    }
  });
  const [status, setStatus] = useState("Connecting"),
    [input, I] = useState(""),
    [message, M] = useState(""),
    [checking, C] = useState(false);
  const modal = useRef(),
    cursor = useRef(null),
    [count, setCount] = useState(0),
    running = useRef(false),
    again = useRef(false);
  async function sync() {
    if (!code) return;
    if (!navigator.onLine) {
      setStatus("Offline · saved locally");
      return;
    }
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    setStatus(s => s === "Family synced" ? s : "Syncing");
    try {
      if (cursor.current === null) cursor.current = await savedCursor();
      // Pull before pushing to reconcile local offline changes against remote voids.
      let closed = {},
        blocked = new Set();
      let choicesPending = false;
      async function exchange(batch = [], includeChoices = false) {
        let result;
        do {
          if (includeChoices) {
            includeChoices = false;
            const fields = choiceBatch();
            try {
              result = await request({ access_code: code, since_rev: cursor.current, changes: [], ...fields });
            } catch (err) {
              // A choice error must never block pending receipts or day updates.
              if (err.message !== "server") throw err;
              result = await call(code, cursor.current);
              choicesPending = true;
            }
            try {
              const left = acceptChoices(result);
              if (left) {
                choicesPending = true;
                if (fields.choice_changes.length === 50 && result.choices) again.current = true;
              }
            } catch { choicesPending = true; }
          } else result = await call(code, cursor.current, batch);
          if (result.days) {
            closed = result.days;
            acceptDays(result);
          }
          for (const day of result.blocked || []) blocked.add(day);
          batch = [];
          const changed = await mergeRemote(result.records, result.cursor);
          cursor.current = result.cursor;
          if (changed.length) receive(changed);
        } while (result.more);
      }
      await exchange([], true);
      const queued = await pendingSales();
      setCount(queued.length);
      const pending = queued.filter((r) => {
        if (closed[r.date]) {
          blocked.add(r.date);
          return false;
        }
        return true;
      });
      for (let i = 0; i < pending.length; i += 25)
        await exchange(pending.slice(i, i + 25));
      const remaining = pending.length ? await pendingSales() : queued;
      setCount(remaining.length);
      setStatus(
        blocked.size
          ? "Pending · reopen " + [...blocked].join(", ")
          : remaining.length ? "Sync pending · saved locally"
          : choicesPending ? "Choice sync pending" : "Family synced",
      );
    } catch (e) {
      pendingSales().then(q => setCount(q.length)).catch(() => {});
      setStatus(
        e.message === "code"
          ? "Check family code"
          : "Sync pending · saved locally",
      );
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        sync();
      }
    }
  }
  useEffect(() => {
    if (!code) return;
    const wake = () => {
      if (!document.hidden) sync();
    };
    const interval = setInterval(wake, 10000);
    const edited = () => {
      if (navigator.onLine) setStatus("Syncing");
      sync();
    };
    window.addEventListener(choiceWrite, edited);
    window.addEventListener("focus", wake);
    navigator.serviceWorker?.addEventListener("message", wake);
    window.addEventListener("online", wake);
    window.addEventListener("offline", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearInterval(interval);
      window.removeEventListener(choiceWrite, edited);
      window.removeEventListener("focus", wake);
      navigator.serviceWorker?.removeEventListener("message", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [code]);
  useEffect(() => listenForChanges(() => {
    if (!code) return;
    setStatus(navigator.onLine ? "Syncing" : "Offline · saved locally");
    if (!navigator.onLine) pendingSales().then(q => setCount(q.length)).catch(() => {});
    sync();
  }, reload), [code]);
  useEffect(() => {
    if (code && !navigator.onLine)
      pendingSales().then(q => setCount(q.length)).catch(() => {});
    sync();
  }, [code, wakeId]);
  async function join(e) {
    e.preventDefault();
    const candidate = clean(input);
    if (!/^[a-f0-9]{32}$/.test(candidate)) {
      M("Enter the full family code.");
      return;
    }
    C(true);
    try {
      const secret = await connect(candidate);
      localStorage.setItem(storage, secret);
      localStorage.removeItem(storage + "-pending");
      setCode(secret);
      I("");
      M("");
      modal.current.close();
      onJoin(secret !== candidate);
    } catch (err) {
      M(
        err.message === "code"
          ? "Incorrect family code."
          : "Connection failed. Your records are still on this device.",
      );
    } finally {
      C(false);
    }
  }
  const ok = status === "Family synced";
  const loading = code && ["Connecting", "Syncing"].includes(status);
  const Icon = loading ? Loader2 : !code || ok ? Cloud : CloudOff;
  return (
    <>
      <button
        className="family"
        onClick={() => {
          M("");
          modal.current.showModal();
        }}
      >
        <Icon className={loading ? "spin" : ""} />
        {code ? status : "Connect family sync"}{code && count > 0 && !ok && " · " + count + " pending"}
      </button>
      <dialog ref={modal} className="pair" aria-label="Family sync">
        <div className="row">
          <h2>Family sync</h2>
          <button
            className="quiet close"
            aria-label="Close"
            onClick={() => modal.current.close()}
          >
            <X />
          </button>
        </div>
        {!code || status === "Check family code" ? (
          <form onSubmit={join}>
            <p>
              Use the one-time setup code on the first phone. For additional
              phones, copy the family code from a connected device. This adds
              existing sales on this phone to the family ledger.
            </p>
            <label>
              Setup or family code
              <input
                autoComplete="off"
                spellCheck="false"
                type="password"
                placeholder="Paste the code"
                value={input}
                onChange={(e) => I(e.target.value)}
              />
            </label>
            <button className="dark wide" disabled={!input.trim() || checking}>
              {checking ? "Checking…" : "Connect and sync"}
            </button>
          </form>
        ) : (
          <>
            <p>
              {status}. Sales save locally first. Shared updates arrive every 10
              seconds while the app is open.
            </p>
            <button className="dark wide" onClick={sync} disabled={loading}>
              <RefreshCw />
              Sync now
            </button>
            <DayAlerts code={code} />
            <details>
              <summary>Connect another phone</summary>
              <p>
                Anyone with this code can view, add and void sales. Share only
                with trusted family members.
              </p>
              <code>{display(code)}</code>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(display(code));
                    M("Code copied");
                  } catch {
                    M("Select the code above to copy it.");
                  }
                }}
              >
                <Copy />
                Copy code
              </button>
            </details>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </dialog>
    </>
  );
}
