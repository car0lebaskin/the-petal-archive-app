import { amounts, complete, upsell } from "./pieces";
import Extras from "./Extras";
import React, { useEffect, useState, useRef } from "react";
import {
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ShoppingBag,
  BarChart3,
  BookOpen,
  MapPin,
  Check,
  Copy,
  Trash2,
  Plus,
  Pencil,
  X,
  ArrowUpRight,
  QrCode,
  CreditCard,
  Banknote,
  RotateCcw,
} from "lucide-react";
import Day, { label } from "./Day";
import { stamp, revise } from "./ledger";
import Family, { changeDay } from "./Family";
import { useGestures } from "./gestures";
import * as C from "./catalogue";
import { read, ledger, today, rm, sum, describe } from "./ledger";
import Reports, { inSession, Summary } from "./Reports";
import { Jewel } from "./Motifs";
const blank = () => ({ items: [], id: crypto.randomUUID() });
const unique = (a) => [...new Set(a.filter((x) => x && x !== "Others"))];
const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const opt = (k, t, v) => [k, t, v];
const colors = {
  Red: "#b45243",
  Yellow: "#edc958",
  Blue: "#628eb9",
  Purple: "#9e85bb",
  Pink: "#e49aa5",
  White: "#fff",
  Clover: "#6e9576",
  Multi: "linear-gradient(125deg,#ee9282,#ffc763,#69b8c1)",
};
function Choices({ title, value, values, on, custom = false, letter = false }) {
  const [other, O] = useState(false);
  return (
    <section className="group">
      <h3>{title}</h3>
      <div className={"options " + (letter ? "letters" : "")}>
        {values.map((v) => (
          <button
            key={v}
            aria-pressed={value === v}
            onClick={() => on(value === v ? "" : v)}
          >
            {colors[v] && <i style={{ background: colors[v] }} />}
            {v}
          </button>
        ))}
        {custom && (
          <button onClick={() => O(!other)}>
            <Plus />
            Other
          </button>
        )}
      </div>
      {other && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = e.currentTarget.other.value.trim();
            if (v) {
              O(false);
              on(v);
            }
          }}
        >
          <input
            autoFocus
            name="other"
            aria-label={"Enter " + title.toLowerCase()}
            enterKeyHint="done"
            maxLength="60"
            placeholder={"Enter " + title.toLowerCase()}
          />
          <button className="dark">Use</button>
        </form>
      )}
    </section>
  );
}
function Design({ initial, history, save, cancel, swipe }) {
  const [x, S] = useState(initial),
    [step, T] = useState(0),
    [add, A] = useState(false),
    rail = useRef();
  const c = x.category;
  const fields = [
    ...(["Necklace", "Bracelet", "Chain"].includes(c)
      ? [
          opt("chain", "Chain", [
            ...C.CHAIN_TYPES,
            "Toggle",
            "CZ slider",
            "Twisted",
            "Thick slider",
            "Box",
            "Skinny snake",
            "Baby",
          ]),
        ]
      : []),
    ...(["Earring", "Ring", "Bangle", "Charm", "Pendant", "Bracelet"].includes(
      c,
    )
      ? [
          opt(
            "style",
            "Style",
            {
              Ring: ["Adjustable", "Signet", "CZ"],
              Earring: ["Stud", "Hoop", "Hook", "Dangle"],
              Bangle: ["Curb", "Open link"],
              Bracelet: ["Slider", "Toggle", "Plain"],
              Charm: ["Add-on", "Standalone"],
              Pendant: ["Add-on", "Standalone"],
            }[c],
          ),
        ]
      : []),
    ...(c === "Chain"
      ? []
      : [
          opt("shape", "Shape", [
            ...C.SHAPE_OPTIONS,
            "Small octagon",
            "Square",
            "Teardrop",
            "Vine heart",
          ]),
          opt("series", "Design", [
            ...C.SERIES_OPTIONS,
            "Insect",
            "Tree",
            "Floral",
          ]),
        ]),
    ...(c === "Coaster" ? [] : [opt("metal", "Metal", C.METAL_OPTIONS)]),
    ...(c === "Chain"
      ? []
      : [
          opt("base", "Base", [...C.BASE_OPTIONS, "P", "C"]),
          opt("finish", "Flower / letter", []),
        ]),
    opt("extras", "Add-ons", []),
  ];
  const [k, title, values] = fields[step],
    last = step === fields.length - 1;
  useEffect(() => {
    if (scrollY > 35) window.scrollTo(0, 0);
    rail.current.children[step].scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [step]);
  useEffect(() => {
    swipe.current = (direction) => {
      if (add || document.querySelector(".editor form")) return;
      const i = step + direction;
      if (i >= 0 && i < fields.length) T(i);
    };
    return () => {
      swipe.current = null;
    };
  }, [step, add, fields.length, swipe]);
  const next = () => (last ? save(x) : T(step + 1));
  function choose(v) {
    S({
      ...x,
      [k]: v,
      ...(k === "style" && ["Charm", "Pendant"].includes(c)
        ? { addOn: v === "Add-on" }
        : {}),
    });
    if (v) T(step + 1);
  }
  const finish = x.series === "Alphabet";
  const color = (
    <Choices
      title="Flower colour"
      values={unique([...C.COLOUR_OPTIONS, x.colour])}
      value={x.colour}
      on={(v) => S({ ...x, colour: v })}
      custom
    />
  );
  const letter = (
    <Choices
      title="Letter"
      letter
      values={letters}
      value={x.letter}
      on={(v) => S({ ...x, letter: v })}
    />
  );
  const extra = (v) => {
    if (v)
      S({ ...x, extras: [...x.extras, v], extraPrices: [...amounts(x), ""] });
    A(false);
  };
  return (
    <div className="panel editor">
      <div className="row">
        <button
          className="quiet"
          onClick={() => (step ? T(step - 1) : cancel())}
        >
          <ChevronLeft />
          Back
        </button>
        <h2>{c}</h2>
        <button
          aria-label="Cancel item"
          className="quiet close"
          onClick={cancel}
        >
          <X />
        </button>
      </div>
      <div className="sequence">
        <span>
          {step + 1} of {fields.length}
        </span>
        <small>Swipe to change field</small>
      </div>
      <div ref={rail} className="rail">
        {fields.map(([key, t], i) => (
          <button
            key={key}
            aria-current={step === i ? "step" : undefined}
            onClick={() => {
              A(false);
              T(i);
            }}
          >
            <small>{t}</small>
            <strong>
              {key === "finish"
                ? [x.colour, x.letter].filter(Boolean).join(" + ") || "—"
                : key === "extras"
                  ? x.extras.length || "—"
                  : x[key] || "—"}
            </strong>
          </button>
        ))}
      </div>
      <div key={k} className="enter">
        {k === "finish" ? (
          <>
            {finish ? letter : color}
            {finish ? color : letter}
          </>
        ) : last ? (
          <>
            <h2>Add-ons</h2>
            <p>Tap once per extra piece. Set its price at checkout.</p>
            <div className="options">
              {x.extras.map((v, i) => (
                <button
                  key={i}
                  aria-pressed="true"
                  onClick={() =>
                    S({
                      ...x,
                      extras: x.extras.filter((_, j) => i !== j),
                      extraPrices: amounts(x).filter((_, j) => i !== j),
                    })
                  }
                >
                  {v}
                  <X />
                </button>
              ))}
            </div>
            <Choices
              title="Add a piece"
              values={["Letter charm", "Floral charm", "STG PDP charm"]}
              on={(v) => (v === "Letter charm" ? A(!add) : extra(v))}
              custom
            />
            {add && (
              <Choices
                title="Charm initial"
                values={letters}
                on={(v) => extra("Letter " + v)}
                letter
              />
            )}
          </>
        ) : (
          <Choices
            title={title}
            values={unique([
              ...values,
              x[k],
              ...history
                .filter((a) => a.category === c)
                .map((a) => a[k])
                .slice(0, 20),
            ])}
            value={x[k]}
            on={choose}
            custom
          />
        )}
      </div>
      <div className="actions">
        <button className="dark" disabled={add && last} onClick={next}>
          {last
            ? "Continue"
            : k === "finish"
              ? "Next"
              : x[k]
                ? "Next"
                : "Skip " + title.toLowerCase()}{" "}
          <ArrowRight />
        </button>
      </div>
    </div>
  );
}
function Session({ session, save, back, places, fixed }) {
  const [custom, show] = useState(false);
  const [place, type] = useState("");
  const chosen = custom ? place.trim() : session.location;
  const [s, set] = useState({
    ...session,
    date: session.date || today(),
  });
  return (
    <>
      <div className="row">
        <h1>Bazaar details</h1>
        <button className="quiet close" aria-label="Close" onClick={back}>
          <X />
        </button>
      </div>
      <h3>Place</h3>
      <div className="venueGrid">
        {unique([s.location, ...places, ...C.LOCATION_OPTIONS]).map((v) => (
          <button
            className={v.length > 13 ? "long" : ""}
            key={v}
            aria-pressed={!custom && s.location === v}
            onClick={() => {
              show(false);
              set({ ...s, location: v });
            }}
          >
            {v}
          </button>
        ))}
        <button aria-expanded={custom} onClick={() => show(!custom)}>
          <Plus />
          New place
        </button>
      </div>
      {custom && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen) {
              set({ ...s, location: chosen });
              show(false);
              type("");
            }
          }}
        >
          <input
            aria-label="New place"
            placeholder="Place name"
            autoFocus
            enterKeyHint="done"
            maxLength="60"
            value={place}
            onChange={(e) => type(e.target.value)}
          />
          <button type="submit" className="dark" disabled={!chosen}>
            Use
          </button>
        </form>
      )}
      {["eventName", "organiser", "date"].map((k, i) => (
        <label key={k}>
          {["Bazaar", "Organiser", "Sale date"][i]}
          <input
            type={i === 2 ? "date" : "text"}
            disabled={i === 2 && fixed}
            value={s[k] || ""}
            onChange={(e) => set({ ...s, [k]: e.target.value })}
          />
        </label>
      ))}
      {fixed && (
        <small>Close the current day to change the trading date.</small>
      )}
      <div className="actions">
        <button
          className="dark wide"
          disabled={!s.date || (custom && !chosen)}
          onClick={() => save({ ...s, location: custom ? chosen : s.location })}
        >
          Save details <Check />
        </button>
      </div>
    </>
  );
}
const nav = [
  ["Sale", ShoppingBag],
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
    [allRows, R] = useState([]),
    [ready, Ready] = useState(false),
    [selectedDay, selectDay] = useState(""),
    [wakeId, wakeSync] = useState(0),
    [dayState, setDays] = useState(() =>
      read("tpa-days", { days: {}, dayRev: -1 }),
    ),
    [trading, Trade] = useState(() => read("tpa-trading", null)),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [error, fail] = useState("");
  const rows = allRows.filter((r) => !r.deleted);
  const days = dayState.days;
  const lock = useRef(false);
  function acceptDays({ days, dayRev }) {
    setDays((prev) => {
      if (dayRev >= 0 && dayRev < prev.dayRev) return prev;
      const state = { days, dayRev };
      if (JSON.stringify(prev) === JSON.stringify(state)) return prev;
      write("tpa-days", state);
      return state;
    });
  }
  function pin(d) {
    write("tpa-trading", d);
    Trade(d);
  }
  function day(d) {
    selectDay(d);
    go("Day");
  }
  async function change(d, records, closedAt) {
    try {
      const result = await changeDay(d, records, closedAt);
      if (result) acceptDays(result);
      else {
        const next = { ...days };
        if (closedAt) delete next[d];
        else next[d] = new Date().toISOString();
        acceptDays({ days: next, dayRev: -1 });
      }
      if (!trading) pin(date);
    } finally {
      wakeSync((x) => x + 1);
    }
  }
  function start(d) {
    pin(d);
    const v = { ...session, date: d, manualDay: today() };
    write("tpa-session", v);
    S(v);
    go("Sale");
  }
  function resetDraft() {
    const fresh = blank();
    set(fresh);
    write("tpa-draft", fresh);
    fail("");
  }
  function correct(r) {
    if (
      draft.items.length &&
      !confirm("Discard the unfinished basket and edit this sale?")
    )
      return;
    const correction = { ...r, editing: stamp(r) };
    write("tpa-draft", correction);
    set(correction);
    go("Total");
  }
  const reload = () =>
    ledger()
      .then((a) => {
        Ready(true);
        R(a.sort((a, b) => b.time.localeCompare(a.time)));
        set((d) => {
          if (d.editing || !a.some((r) => r.id === d.id)) return d;
          const fresh = blank();
          write("tpa-draft", fresh);
          return fresh;
        });
      })
      .catch(() => {
        Ready(true);
        fail("Storage unavailable. Check browser permissions.");
      });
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
            x.cents === y.cents &&
            JSON.stringify(amounts(x)) === JSON.stringify(amounts(y)) &&
            x.addOn === y.addOn,
        ) === i,
    )
    .slice(0, 6);
  const edit = (item, index = -1) => {
    E({ item, index });
    go("Edit");
  };
  const date =
    trading || (session.manualDay === today() ? session.date : today());
  const closed = !!days[date],
    editing = !!draft.editing;
  const fixed =
    closed || allRows.some((r) => r.date === date) || !!items.length;
  useEffect(() => {
    if (ready && !trading && fixed) pin(date);
  }, [date, ready, fixed, trading]);
  const lockedDate = editing ? draft.date : date;
  async function finish() {
    if (lock.current || !items.length || !draft.payment) return;
    lock.current = true;
    B(true);
    try {
      if (days[lockedDate]) {
        fail("Day closed. Reopen it before saving.");
        return;
      }
      if (editing) {
        const original = rows.find((r) => r.id === draft.id);
        if (!original || stamp(original) !== draft.editing)
          throw new Error("changed");
        const { editing: marker, ...fields } = draft;
        await ledger(revise(original, fields), original);
        await reload();
      } else {
        const sale = {
          ...session,
          ...draft,
          date,
          time: new Date().toISOString(),
        };
        await ledger(sale);
        if (!trading) pin(date);
        R((a) => [sale, ...a.filter((r) => r.id !== sale.id)]);
      }
      fail("");
      const next = blank();
      set(next);
      write("tpa-draft", next);
      go(editing ? "Insights" : "Sale");
      M((editing ? "Sale updated · " : "Saved on this phone · ") + rm(total));
      navigator.storage?.persist?.().catch(() => {});
    } catch (e) {
      fail(
        e.message === "changed"
          ? "This sale changed. Cancel the edit and open the latest sale."
          : "Could not confirm save. Check Sales before retrying.",
      );
    } finally {
      lock.current = false;
      B(false);
    }
  }
  const back = () => go("Sale");
  const sessionRows = rows.filter(
    (r) => !r.voided && inSession(r, session, date),
  );
  const update = (i, p) =>
    patch({ items: items.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const profile = (k, title, values) => (
    <Choices
      {...{ title, values }}
      value={draft[k]}
      on={(v) => patch({ [k]: v })}
    />
  );
  const openItem = (i) => {
    const a = items.slice();
    a[editor.index < 0 ? a.length : editor.index] = i;
    patch({ items: a });
    go(draft.payment ? "Total" : "Customer");
  };
  const saleStats = upsell(items);
  const valid = items.length && items.every(complete);
  const stage = ["Sale", "Edit", "Customer", "Total"].indexOf(page);
  const next = () => go("Total");
  const add = (x) => {
    patch({ items: [...items, x] });
    go(draft.payment ? "Total" : "Customer");
  };
  const showHome = page === "Sale";
  const focused = stage > 0 || page === "Session" || page === "Day";
  const swipe = useRef(null);
  useGestures((direction) => {
    if (
      document.querySelector("dialog[open]") ||
      busy ||
      document.activeElement?.matches("input,textarea,select")
    )
      return;
    if (page === "Edit") return swipe.current?.(direction);
    if (page === "Customer" && direction > 0) return next();
    if (page === "Total" && direction < 0) return go("Customer");
    const tab = nav.findIndex(
      ([name]) => name === (page === "InsightsSession" ? "Insights" : page),
    );
    if (tab >= 0 && nav[tab + direction]) go(nav[tab + direction][0]);
  });
  const places = unique([
    ...read("tpa-places", []),
    ...rows.map((r) => r.location),
  ]).slice(0, 8);

  return (
    <>
      <header className={focused ? "focused" : ""}>
        <div className="shell row">
          <button className="brand quiet" onClick={back}>
            <img src="/petal192.png" alt="" />
            The Petal Archive
          </button>
          <button
            className="place"
            disabled={focused}
            onClick={() => go("Session")}
          >
            <MapPin />
            <span>{session.location || "Set place"}</span>
            {!focused && <ChevronRight />}
          </button>
        </div>
      </header>
      <nav aria-label="Sections">
        {nav.map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={
              name === page ||
              (name === "Insights" &&
                (page === "InsightsSession" || page === "Ledger")) ||
              (stage > 0 && name === "Sale")
            }
            onClick={() => go(name)}
          >
            <Icon />
            {name}
            {name === "Sale" && items.length > 0 && <em>{items.length}</em>}
          </button>
        ))}
      </nav>
      <main className={focused ? "shell focused" : "shell"}>
        {error && <p role="alert">{error}</p>}
        {message && (
          <p role="status">
            <Check />
            {message}
          </p>
        )}
        {page === "Day" && (
          <Day
            date={selectedDay}
            active={date}
            days={days}
            rows={rows}
            close={back}
            change={change}
            start={start}
            select={selectDay}
            drafting={items.length > 0}
          />
        )}
        {editing && stage >= 0 && (
          <div className="row correction">
            <b>Editing · {label(draft.date)}</b>
            <button
              onClick={() => {
                resetDraft();
                go("Insights");
              }}
            >
              Cancel edit
            </button>
          </div>
        )}
        {!editing && showHome && closed && (
          <div className="narrow">
            <Day
              key={date}
              date={date}
              active={date}
              days={days}
              rows={rows}
              close={() => go("Insights")}
              change={change}
              start={start}
              select={day}
              drafting={items.length > 0}
            />
            {items.length > 0 && (
              <button
                onClick={() => {
                  if (confirm("Discard this unfinished basket?")) resetDraft();
                }}
              >
                Discard basket
              </button>
            )}
          </div>
        )}
        {ready && stage >= 0 && !(closed && showHome && !editing) && (
          <div className={"workspace " + (showHome ? "" : "working")}>
            <aside>
              <Summary
                rows={sessionRows}
                title={session.eventName || "Session sales"}
                subtitle={new Date(date + "T12:00:00").toLocaleDateString(
                  "en-GB",
                  {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  },
                )}
                open={() => go("InsightsSession")}
              />
              {showHome && !editing && (
                <>
                  <div className="daily">
                    <button onClick={() => go("Ledger")}>Manage sales</button>
                    <button onClick={() => day(date)}>Close day</button>
                  </div>
                  {date !== today() && (
                    <p role="status">
                      Trading date · {label(date)}. Close it before starting
                      another day.
                    </p>
                  )}
                </>
              )}
              {showHome && items.length > 0 && (
                <button
                  className="dark wide draft"
                  onClick={() => go(draft.payment ? "Total" : "Customer")}
                >
                  Resume sale · {items.length}{" "}
                  {items.length === 1 ? "item" : "items"} <ArrowRight />
                </button>
              )}
              <div className="desktopOnly">
                <h3>Current sale</h3>
                {items.length ? (
                  items.map((x, i) => (
                    <div key={i} className="line">
                      <b>{x.category}</b>
                      <p>{describe(x)}</p>
                    </div>
                  ))
                ) : (
                  <p>Choose a piece to start a sale.</p>
                )}
              </div>
            </aside>
            <div className="entry">
              <div className="steps">
                {["Item", "Details", "Customer", "Total"].map((v, i) => (
                  <React.Fragment key={v}>
                    {i > 0 && <ChevronRight />}
                    <span
                      className={
                        stage === i ? "current" : stage > i ? "done" : ""
                      }
                    >
                      {v}
                    </span>
                  </React.Fragment>
                ))}
              </div>
              <div key={page} className="enter">
                {showHome && (
                  <>
                    <div className="row">
                      <h1>{items.length ? "Add item" : "New sale"}</h1>
                      <button
                        className="quiet sub"
                        onClick={() => go("Session")}
                      >
                        <Pencil />
                        Bazaar
                      </button>
                    </div>
                    <div className="grid">
                      {C.MAIN_ITEMS.map((c, i) => (
                        <button
                          key={c}
                          onClick={() =>
                            edit({
                              category: c,
                              extras: [],
                              price: "",
                              cents: 0,
                            })
                          }
                        >
                          <Jewel i={i} />
                          {c}
                        </button>
                      ))}
                    </div>
                    {recent.length > 0 && (
                      <>
                        <h3 className="recent">
                          <RotateCcw />
                          Repeat a recent piece
                        </h3>
                        {recent.map((x, i) => (
                          <button
                            className="repeat"
                            key={i}
                            onClick={() => add(x)}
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
                  </>
                )}
                {page === "Edit" && (
                  <Design
                    swipe={swipe}
                    initial={editor.item}
                    history={history}
                    cancel={() => (editor.index < 0 ? back() : next())}
                    save={openItem}
                  />
                )}
                {page === "Customer" && (
                  <div className="panel profile">
                    <div className="row">
                      <h1>Customer</h1>
                      <button className="quiet" onClick={back}>
                        <Plus />
                        Add item
                      </button>
                    </div>
                    <small>One profile per sale · Optional</small>
                    {profile("gender", "Gender", ["F", "M"])}
                    {profile("race", "Ethnicity", [
                      "Chinese",
                      "Malay",
                      "Indian",
                      "Other",
                    ])}
                    {profile("age", "Age", [
                      "10s",
                      "20s",
                      "30s",
                      "40s",
                      "50s",
                      "60+",
                    ])}
                    <div className="actions">
                      <button
                        onClick={() => edit(items.at(-1), items.length - 1)}
                      >
                        <ChevronLeft />
                        Details
                      </button>
                      <button className="dark" onClick={next}>
                        Payment <ArrowRight />
                      </button>
                    </div>
                  </div>
                )}
                {page === "Total" && (
                  <div className="panel">
                    <div className="row">
                      <h1>{editing ? "Edit sale" : "Checkout"}</h1>
                      <button className="quiet" onClick={() => go("Customer")}>
                        <Pencil />
                        Customer
                      </button>
                    </div>
                    <small>
                      {[draft.gender, draft.race, draft.age]
                        .filter(Boolean)
                        .join(" / ") || "Profile skipped"}
                    </small>
                    {editing && (
                      <details className="editPlace">
                        <summary>
                          Sale details · {draft.location || "Set place"}
                        </summary>
                        {["location", "eventName", "organiser"].map(
                          (key, i) => (
                            <label key={key}>
                              {["Place", "Bazaar", "Organiser"][i]}
                              <input
                                maxLength="60"
                                value={draft[key] || ""}
                                onChange={(e) =>
                                  patch({ [key]: e.target.value })
                                }
                              />
                            </label>
                          ),
                        )}
                      </details>
                    )}
                    <div
                      className="payment"
                      role="group"
                      aria-label="Payment method"
                    >
                      {[
                        ["Grab / QR", QrCode],
                        ["Card", CreditCard],
                        ["Cash", Banknote],
                      ].map(([method, Icon]) => (
                        <button
                          key={method}
                          aria-pressed={draft.payment === method}
                          onClick={() => patch({ payment: method })}
                        >
                          <Icon />
                          {method}
                        </button>
                      ))}
                    </div>
                    {items.map((x, i) => (
                      <div className="line piece" key={i}>
                        <div className="row">
                          <b>
                            {i + 1}. {x.category}
                          </b>
                          <div className="tools">
                            <button
                              aria-label="Edit"
                              onClick={() => edit(x, i)}
                            >
                              <Pencil />
                            </button>
                            <button
                              aria-label="Copy"
                              onClick={() => {
                                patch({ items: [...items, x] });
                                requestAnimationFrame(() =>
                                  document
                                    .querySelectorAll(".piece")
                                    [items.length]?.scrollIntoView({
                                      block: "center",
                                    }),
                                );
                              }}
                            >
                              <Copy />
                            </button>
                            <button
                              aria-label="Remove"
                              disabled={editing && items.length === 1}
                              onClick={() => {
                                if (items.length === 1) {
                                  const fresh = blank();
                                  set(fresh);
                                  write("tpa-draft", fresh);
                                  back();
                                } else
                                  patch({
                                    items: items.filter((_, j) => i !== j),
                                  });
                              }}
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                        <small>{describe(x)}</small>
                        {x.extras.length > 0 && (
                          <h3>Final price including add-ons</h3>
                        )}
                        <label className="money">
                          RM
                          <input
                            aria-label={"Price " + (i + 1)}
                            inputMode="decimal"
                            placeholder="Final price"
                            value={x.price}
                            onChange={(e) => {
                              let price = e.target.value.replace(",", ".");
                              if (/^\d{0,6}(\.\d{0,2})?$/.test(price))
                                update(i, {
                                  price,
                                  cents:
                                    Math.round(Number(price || 0) * 100) || 0,
                                });
                            }}
                          />
                        </label>
                        <div className="options quick scrollRow">
                          {unique([
                            ...history
                              .filter((y) => y.category === x.category)
                              .map((y) => String(y.cents / 100))
                              .slice(0, 2),
                            ...({
                              Pendant: ["75"],
                              Charm: ["30", "40", "45", "55"],
                              Bracelet: ["95", "105", "115", "149", "169"],
                              Necklace: ["89", "95", "105", "129", "159"],
                              Ring: ["89"],
                              Bangle: ["115"],
                              Earring: ["89", "95"],
                            }[x.category] || []),
                          ]).map((n) => (
                            <button
                              key={n}
                              aria-pressed={x.price === n}
                              onClick={() =>
                                update(i, {
                                  price: n,
                                  cents: Math.round(Number(n) * 100),
                                })
                              }
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                        <Extras x={x} update={(p) => update(i, p)} />
                      </div>
                    ))}
                    {saleStats.count > 0 && (
                      <p className="saleNote">
                        {saleStats.units}{" "}
                        {saleStats.units === 1 ? "piece" : "pieces"} ·{" "}
                        {saleStats.count} add-on
                        {saleStats.count === 1 ? "" : "s"} ·{" "}
                        {saleStats.unpriced
                          ? "Check pricing"
                          : rm(saleStats.revenue) + " upsell"}
                      </p>
                    )}
                    <button className="wide" onClick={back}>
                      <Plus />
                      Add item
                    </button>
                    <div className="actions">
                      <button
                        className="dark"
                        disabled={
                          !draft.payment || !valid || busy || !!days[lockedDate]
                        }
                        onClick={finish}
                      >
                        {busy
                          ? "Saving…"
                          : (editing ? "Save changes · " : "Save sale · ") +
                            rm(total)}
                        <Check />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {page === "Session" && (
          <div className="narrow panel bazaar">
            <Session
              places={places}
              session={{ ...session, date }}
              fixed={fixed || !!trading}
              back={back}
              save={(s) => {
                if (s.date !== date && days[s.date]) {
                  alert("Reopen that day first.");
                  return;
                }
                if (fixed || trading) pin(s.date);
                const v = { ...s, manualDay: today() };
                write("tpa-session", v);
                write(
                  "tpa-places",
                  unique([v.location, ...places]).slice(0, 8),
                );
                S(v);
                back();
              }}
            />
          </div>
        )}
        {page === "Prices" && (
          <div className="narrow enter">
            <h1>Price guide</h1>
            <p>
              Reference prices in RM. Enter the final amount charged for each
              piece.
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
          </div>
        )}
        {(page.startsWith("Insights") || page === "Ledger") && (
          <Reports
            key={page}
            initialScope={page === "InsightsSession" ? "Session" : "All sales"}
            manage={page === "Ledger"}
            {...{ rows, session, date, reload, days, day, correct }}
          />
        )}
        <div
          className={
            "foot" + (page.startsWith("Insights") ? " onInsights" : "")
          }
        >
          <Family
            rows={allRows}
            reload={reload}
            acceptDays={acceptDays}
            wakeId={wakeId}
          />
        </div>
      </main>
    </>
  );
}
