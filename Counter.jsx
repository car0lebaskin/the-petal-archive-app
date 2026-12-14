import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  BarChart3,
  BookOpen,
  MapPin,
  Check,
  Copy,
  Pencil,
  Trash2,
  Smartphone,
  Clock3,
} from "lucide-react";
import * as C from "./catalogue";
import { read, ledger, today, rm, sum, describe, download } from "./ledger";
import Reports from "./Reports";

const paths = [
  "M3 3c0 17 18 17 18 0M12 14l3 3-3 4-3-4z",
  "M5 6a9 9 0 1 0 14 0M5 6l3-3 3 3-3 3zM13 6l3-3 3 3-3 3zM11 6h2",
  "M10 8a7 7 0 1 0 4 0M8 5l2-3h4l2 3-4 4z",
  "M6 9V4a2 2 0 0 1 4 0M6 9q-7 11 0 11t0-11M17 9V4a2 2 0 0 1 4 0M17 9q-7 11 0 11t0-11",
  "M3 12a9 7 0 1 0 18 0 9 7 0 1 0-18 0M3 12v3a9 7 0 0 0 18 0v-3",
  "M12 7C6 1 1 12 7 12c-6 3 1 11 5 5 4 6 11-2 5-5 6 0 1-11-5-5zM12 7a2 2 0 1 0-.1 0",
  "M12 7a2.5 2.5 0 1 0-.1 0M12 7l7 6-7 8-7-8z",
  "M9 14l6-6M10 8l4-4a4 4 0 0 1 6 6l-4 4M14 16l-4 4a4 4 0 0 1-6-6l4-4",
];
const unique = (a) => [...new Set(a.filter(Boolean))];
const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const blank = () => ({ items: [], id: crypto.randomUUID() });
function Choices({ title, values, value, on, custom = false, swatch = false }) {
  return (
    <section>
      <h3>{title}</h3>
      <div className="chips">
        {values
          .filter((x) => x !== "Others")
          .map((x) => (
            <button
              key={x}
              aria-pressed={value === x}
              onClick={() => on(value === x ? "" : x)}
            >
              {swatch && (
                <i
                  style={{
                    background:
                      {
                        Multi:
                          "linear-gradient(120deg,#ed9890,#fcda85,#98b7ef)",
                        Clover: "#659057",
                        Blue: "#6497ca",
                        Red: "#ca5252",
                        Purple: "#aa8ac9",
                        Yellow: "#f4ca45",
                      }[x] || x,
                  }}
                />
              )}
              {x}
            </button>
          ))}
        {custom && (
          <button
            aria-label={"Custom " + title}
            onClick={() => {
              const v = prompt(title)?.trim();
              if (v) on(v);
            }}
          >
            <Plus size={16} />
            Other
          </button>
        )}
      </div>
    </section>
  );
}
function Editor({ initial, history, onAdd, back }) {
  const [x, set] = useState(initial),
    [mode, change] = useState("");
  const update = (patch) => set((prev) => ({ ...prev, ...patch }));
  const { category: c, extras } = x;
  const chain = ["Necklace", "Bracelet", "Chain"].includes(c);
  const style = ["Ring", "Earring", "Bangle"].includes(c);
  const field = (key, title, opts, custom = true) => (
    <Choices
      title={title}
      value={x[key]}
      on={(v) => update({ [key]: v })}
      values={unique([
        ...opts,
        ...history
          .filter((i) => i.category === c)
          .map((i) => i[key])
          .slice(0, 24),
        x[key],
      ])}
      custom={custom}
      swatch={key === "colour"}
    />
  );
  const prices = {
    Necklace: ["89", "95", "105", "129", "159", "179", "239"],
    Bracelet: ["95", "105", "115", "149", "169"],
    Ring: ["89"],
    Earring: ["89", "95"],
    Bangle: ["115"],
    Charm: ["45", "55"],
    Pendant: ["75"],
    Chain: [],
  };
  const valid = /^\d{1,6}(\.\d{1,2})?$/.test(x.price) && Number(x.price) > 0;
  const addExtra = (v) => {
    if (v) update({ extras: [...extras, v] });
    change("");
  };
  return (
    <>
      <div className="row">
        <button onClick={back}>
          <ChevronLeft />
          Back
        </button>
        <h2>{c}</h2>
      </div>
      {chain &&
        field("chain", "Chain type", [
          ...C.CHAIN_TYPES,
          ...(c === "Bracelet"
            ? ["Skinny Snake", "Thick", "Box", "Twist"]
            : []),
        ])}
      {style &&
        field(
          "style",
          "Style",
          c === "Earring"
            ? ["Hoop", "Hook", "Stud", "Dangle"]
            : c === "Ring"
              ? ["Signet", "Adjustable"]
              : ["Curb", "Open Link"],
        )}
      {field("metal", "Material", C.METAL_OPTIONS)}
      {c !== "Chain" && (
        <>
          {field(
            "shape",
            c === "Necklace" ? "Pendant shape" : "Shape",
            C.SHAPE_OPTIONS,
          )}
          {field("colour", "Flower colour", C.COLOUR_OPTIONS)}
          <details
            open={
              c === "Charm" ||
              !!initial.series ||
              !!initial.base ||
              !!initial.letter
            }
          >
            <summary>Series, base & initial</summary>
            {field("series", "Series", C.SERIES_OPTIONS)}
            {field("base", "Base", C.BASE_OPTIONS)}
            {field("letter", "Initial", letters, false)}
          </details>
        </>
      )}
      <section>
        <h3>Add-ons included in price</h3>
        <div className="chips">
          {extras.map((v, i) => (
            <button
              key={i}
              aria-pressed="true"
              onClick={() =>
                update({ extras: extras.filter((_, j) => j !== i) })
              }
            >
              {v} ×
            </button>
          ))}
          {["Letter charm", "Floral charm", "STG PDP charm", "Other"].map(
            (v) => (
              <button
                key={v}
                onClick={() =>
                  v === "Letter charm"
                    ? change(mode ? "" : v)
                    : addExtra(
                        v === "Other" ? prompt("Add-on name")?.trim() : v,
                      )
                }
              >
                + {v}
              </button>
            ),
          )}
        </div>
        {mode && (
          <Choices
            title="Charm initial"
            values={letters}
            on={(v) => addExtra("Letter " + v)}
          />
        )}
      </section>
      <section>
        <label>
          Final item price (RM)
          <input
            inputMode="decimal"
            placeholder="0.00"
            value={x.price}
            onChange={(e) =>
              update({ price: e.target.value.replace(",", ".") })
            }
          />
        </label>
        <div className="chips">
          {unique([
            ...history
              .filter((i) => i.category === c)
              .slice(0, 3)
              .map((i) => String(i.cents / 100)),
            ...prices[c],
          ]).map((p) => (
            <button
              key={p}
              aria-pressed={x.price === p}
              onClick={() => update({ price: p })}
            >
              {p}
            </button>
          ))}
        </div>
      </section>
      <footer>
        <button
          className="primary"
          disabled={!valid || !!mode}
          onClick={() =>
            onAdd({ ...x, cents: Math.round(Number(x.price) * 100) })
          }
        >
          {initial.cents ? "Update item" : "Add to sale"}{" "}
          {valid && rm(Math.round(Number(x.price) * 100))} <Check />
        </button>
      </footer>
    </>
  );
}
function Session({ session, save, back }) {
  const [s, set] = useState({
    ...session,
    date: session.manualDay === today() ? session.date : today(),
  });
  return (
    <>
      <button onClick={back}>
        <ChevronLeft />
        Back
      </button>
      <h1>Sale details</h1>
      <Choices
        title="Location"
        value={s.location}
        on={(location) => set({ ...s, location })}
        values={unique([...C.LOCATION_OPTIONS, s.location])}
        custom
      />
      {["eventName", "organiser", "date"].map((k, i) => (
        <label key={k}>
          {["Event", "Organiser", "Sale date"][i]}
          <input
            type={i === 2 ? "date" : "text"}
            value={s[k] || ""}
            onChange={(e) => set({ ...s, [k]: e.target.value })}
          />
        </label>
      ))}
      <button className="primary" disabled={!s.date} onClick={() => save(s)}>
        Save details <Check />
      </button>
    </>
  );
}
const nav = [
  ["Sale", ShoppingBag],
  ["Sales", Clock3],
  ["Insights", BarChart3],
  ["Prices", BookOpen],
];
export default function Counter() {
  const [draft, set] = useState(() => read("tpa-draft", blank()));
  const [session, S] = useState(() => {
    const old = read("petal_archive_v18", {});
    return read("tpa-session", {
      ...old,
      location: old.location === "Others" ? old.otherLocation : old.location,
    });
  });
  const [page, P] = useState("Sale"),
    [editor, E] = useState(null),
    [rows, R] = useState([]),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [error, fail] = useState("");
  const lock = useRef(false);
  const reload = () =>
    ledger()
      .then((a) => {
        R(a.sort((a, b) => b.time.localeCompare(a.time)));
        set((d) => {
          if (!a.some((r) => r.id === d.id)) return d;
          const fresh = blank();
          write("tpa-draft", fresh);
          return fresh;
        });
      })
      .catch(() => fail("Storage unavailable. Check browser permissions."));
  useEffect(() => {
    reload();
    window.addEventListener("focus", reload);
    return () => window.removeEventListener("focus", reload);
  }, []);
  function go(p) {
    P(p);
    M("");
    window.scrollTo(0, 0);
  }
  function write(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      fail("Draft storage full. Export your sales before continuing.");
    }
  }
  function patch(part) {
    const d = { ...draft, ...part };
    write("tpa-draft", d);
    set(d);
    M("");
  }
  const { items } = draft,
    total = sum(items);
  const history = rows
    .filter((r) => !r.voided)
    .slice(0, 80)
    .flatMap((r) => r.items);
  const recent = history
    .filter(
      (x, i) =>
        history.findIndex(
          (y) =>
            x.category === y.category &&
            describe(y) === describe(x) &&
            x.cents === y.cents,
        ) === i,
    )
    .slice(0, 6);
  const edit = (item, index = -1) => {
    E({ item, index });
    go("Edit");
  };
  const date = session.manualDay === today() ? session.date : today();
  async function finish() {
    if (lock.current || !items.length || !draft.payment) return;
    lock.current = true;
    B(true);
    try {
      const sale = {
        ...session,
        ...draft,
        date,
        time: new Date().toISOString(),
      };
      await ledger(sale);
      R((a) => [sale, ...a]);
      const next = blank();
      set(next);
      write("tpa-draft", next);
      go("Sale");
      M("Saved on this phone · " + rm(total));
      navigator.storage?.persist?.().catch(() => {});
    } catch {
      fail("Could not confirm save. Check Sales before retrying.");
    } finally {
      lock.current = false;
      B(false);
    }
  }
  const back = () => go("Sale");
  const profile = (key, title, values) => (
    <Choices
      title={title}
      values={values}
      value={draft[key]}
      on={(v) => patch({ [key]: v })}
    />
  );
  return (
    <>
      <header>
        <div>
          <img src="/petal192.png" alt="" />
          <strong>The Petal Archive</strong>
          <small>
            <Smartphone size={14} />
            This device
          </small>
        </div>
      </header>
      <main key={page}>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {page === "Session" && (
          <Session
            session={session}
            back={back}
            save={(s) => {
              const v = { ...s, manualDay: today() };
              write("tpa-session", v);
              S(v);
              back();
            }}
          />
        )}
        {page === "Sale" && (
          <>
            <div className="row">
              <h1>New sale</h1>
              <button className="session" onClick={() => go("Session")}>
                <MapPin size={16} />
                {session.location || "Set location"}
                <ChevronRight size={15} />
              </button>
            </div>
            <small>
              {date}{" "}
              {[session.eventName, session.organiser]
                .filter(Boolean)
                .join(" · ")}
            </small>
            {items.length > 0 && (
              <section>
                <h3>Basket · {items.length}</h3>
                {items.map((x, i) => (
                  <article key={i}>
                    <div className="row">
                      <b>{x.category}</b>
                      <b>{rm(x.cents)}</b>
                    </div>
                    <p>{describe(x)}</p>
                    <div className="chips">
                      <button onClick={() => edit(x, i)}>
                        <Pencil />
                        Edit
                      </button>
                      <button onClick={() => patch({ items: [...items, x] })}>
                        <Copy />
                        Copy
                      </button>
                      <button
                        aria-label="Remove item"
                        onClick={() =>
                          patch({ items: items.filter((_, j) => j !== i) })
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </article>
                ))}
              </section>
            )}
            <h3>{items.length ? "Add another item" : "Choose an item"}</h3>
            <div className="grid">
              {C.MAIN_ITEMS.map((c, i) => (
                <button
                  key={c}
                  onClick={() => edit({ category: c, extras: [], price: "" })}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.45"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  >
                    <path d={paths[i]} />
                  </svg>
                  {c}
                </button>
              ))}
            </div>
            {recent.length > 0 && (
              <>
                <h3>Repeat a recent item</h3>
                {recent.map((x, i) => (
                  <button
                    className="repeat"
                    key={i}
                    onClick={() => patch({ items: [...items, x] })}
                  >
                    <span>
                      {x.category}
                      <small>{describe(x)}</small>
                    </span>
                    {rm(x.cents)}
                    <Plus />
                  </button>
                ))}
              </>
            )}
            {!items.length && (
              <p className="hint">
                Each customer gets one sale. Add as many pieces as they buy,
                then record payment once.
              </p>
            )}
            {items.length > 0 && (
              <footer>
                <button className="primary" onClick={() => go("Pay")}>
                  Checkout · {items.length}{" "}
                  {items.length === 1 ? "item" : "items"}{" "}
                  <span>{rm(total)} →</span>
                </button>
              </footer>
            )}
          </>
        )}
        {page === "Edit" && (
          <Editor
            initial={editor.item}
            history={history}
            back={back}
            onAdd={(x) => {
              const a = items.slice();
              a[editor.index < 0 ? a.length : editor.index] = x;
              patch({ items: a });
              back();
            }}
          />
        )}
        {page === "Pay" && (
          <>
            <button disabled={busy} onClick={back}>
              <ChevronLeft />
              Basket
            </button>
            <h1>{rm(total)}</h1>
            <p>
              {items.map((x) => x.category).join(" · ")} ·{" "}
              {session.location || "No location"} · {date}
            </p>
            {profile("payment", "Payment", ["Grab / QR", "Card", "Cash"])}
            <h2>
              Customer <small>Optional</small>
            </h2>
            {profile("gender", "Gender", ["F", "M"])}
            {profile("race", "Ethnicity", [
              "Chinese",
              "Malay",
              "Indian",
              "Other",
            ])}
            {profile("age", "Age group", [
              "10s",
              "20s",
              "30s",
              "40s",
              "50s",
              "60+",
            ])}
            <footer>
              <button
                disabled={!draft.payment || busy}
                className="primary"
                onClick={finish}
              >
                {busy ? "Saving…" : "Save sale · " + rm(total)}
                <Check />
              </button>
            </footer>
          </>
        )}
        {page === "Prices" && (
          <>
            <h1>Price guide</h1>
            <p>
              Reference prices in RM. Enter the final amount including add-ons
              for each piece.
            </p>
            {C.PRICE_DIRECTORY.map((g) => (
              <article key={g.c}>
                <h2>{g.c}</h2>
                {g.i.map((x) => (
                  <p className="row" key={x.n}>
                    {x.n}
                    <b>{x.p}</b>
                  </p>
                ))}
              </article>
            ))}
          </>
        )}
        {["Sales", "Insights"].includes(page) && (
          <Reports {...{ rows, page, session, date, reload }} />
        )}
      </main>
      {nav.some(([p]) => p === page) && (
        <nav>
          {nav.map(([p, Icon]) => (
            <button key={p} aria-pressed={p === page} onClick={() => go(p)}>
              <Icon size={20} />
              {p}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
