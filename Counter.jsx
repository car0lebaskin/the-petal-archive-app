import {
  editable,
  complete,
  upsell,
  isExtra,
  newLine,
  grouped,
  duplicate,
} from "./pieces";
import { ChoiceButton, RestoreChoices, useChoiceEdit } from "./ChoiceEdit";
import Extras, { ItemTypes, Parent } from "./Extras";
import PriceGuide, { usePriceGuide, suggestedPrices } from "./PriceGuide";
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
import { useMarkets, details, choices, MarketCards, MarketField } from "./Markets";
import Day, { label } from "./Day";
import { stamp, revise } from "./ledger";
import Family, { changeDay } from "./Family";
import { useGestures } from "./gestures";
import * as C from "./catalogue";
import { read, ledger, today, rm, sum, describe } from "./ledger";
import Reports, { Summary } from "./Reports";
const backgrounds = [
  "Chinese",
  "Malay",
  "Indian",
  "Japanese",
  "Korean",
  "White",
  "Other",
];
const clean = (v) => v.trim().replace(/\s+/g, " ");
function Background({ value, rows, on }) {
  const choices = new Map();
  for (const name of [
    ...backgrounds,
    value,
    ...rows.filter((r) => !r.voided).map((r) => r.race),
  ]) {
    if (!name) continue;
    const label = clean(name),
      key = label.toLowerCase();
    if (label && !choices.has(key)) choices.set(key, label);
  }
  const [more, expand] = useState(false);
  const selected = choices.get(clean(value || "").toLowerCase());
  const options = [...choices.values()];
  const visible = more
    ? options
    : [...new Set([...options.slice(0, 8), ...(selected ? [selected] : [])])];
  return (
    <>
      <Choices
        title="Background"
        values={visible}
        value={selected}
        background
        custom
        on={(v) => on(choices.get(clean(v).toLowerCase()) || clean(v))}
      />
      {options.length > visible.length || more ? (
        <button className="quiet" onClick={() => expand(!more)}>
          {more ? "Show fewer" : "All backgrounds"}
        </button>
      ) : null}
    </>
  );
}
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
function Choices({
  title,
  value,
  values,
  on,
  custom = false,
  letter = false,
  background = false,
  manager,
}) {
  const [other, O] = useState(false);
  const list = manager ? manager.options(values, value) : values;
  const editing = manager?.editing;
  return (
    <section className="group">
      <h3>{title}</h3>
      <div className={"options " + (letter ? "letters" : "")}>
        {list.map((v) => (
          <ChoiceButton
            key={v}
            name={v}
            title={title}
            selected={value === v}
            manager={manager}
            pick={() => on(value === v ? "" : v)}
          >
            {!background && colors[v] && (
              <i style={{ background: colors[v] }} />
            )}
            {v}
          </ChoiceButton>
        ))}
        {custom && !editing && (
          <button aria-expanded={other} onClick={() => O(!other)}>
            <Plus />
            {background ? "New" : "Other"}
          </button>
        )}
      </div>
      <RestoreChoices manager={manager} title={title} />
      {!editing && other && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const v = e.currentTarget.other.value.trim();
            if (v && (!manager || manager.use(v))) {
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
function Design({ initial, items, history, save, cancel, swipe, nested }) {
  const [x, S] = useState(initial),
    [step, T] = useState(0),
    rail = useRef();
  const c = x.category;
  const choices = useChoiceEdit(c, step, (key) =>
    S((prev) => ({ ...prev, [key]: "" })),
  );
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
    ...(["Earring", "Ring", "Bangle", "Charm", "Bracelet"].includes(c)
      ? [
          opt(
            "style",
            "Style",
            {
              Ring: ["Adjustable", "Signet", "CZ"],
              Earring: ["Stud", "Hoop", "Hook", "Dangle"],
              Bangle: ["Curb", "Open link"],
              Bracelet: ["Slider", "Toggle", "Plain"],
              Charm: ["Letter", "Floral", "STG PDP", "Plain"],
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
      if (choices.editing || document.querySelector(".editor form")) return;
      const i = step + direction;
      if (i >= 0 && i < fields.length) T(i);
    };
    return () => {
      swipe.current = null;
    };
  }, [step, fields.length, swipe, choices.editing]);
  const next = () => (last ? save(x) : T(step + 1));
  function choose(v) {
    const y = { ...x, [k]: v };
    if (last && v) {
      save(y);
      return;
    }
    S(y);
    if (v) T(step + 1);
  }
  const finish = x.series === "Alphabet";
  const color = (
    <Choices
      manager={choices.field("colour")}
      title="Flower colour"
      values={unique([
        ...C.COLOUR_OPTIONS,
        x.colour,
        ...history
          .filter((y) => y.category === c)
          .map((y) => y.colour)
          .filter(Boolean)
          .slice(0, 20),
      ])}
      value={x.colour}
      on={(v) => S({ ...x, colour: v })}
      custom
    />
  );
  const letter = (
    <Choices
      manager={choices.field("letter")}
      title="Letter"
      letter
      values={letters}
      value={x.letter}
      on={(v) => S({ ...x, letter: v })}
    />
  );
  return (
    <div
      className={"panel editor" + (choices.editing ? " editingChoices" : "")}
    >
      <div className="row">
        <button
          className="quiet"
          onClick={() =>
            choices.editing
              ? choices.edit(false)
              : step
                ? T(step - 1)
                : cancel()
          }
        >
          <ChevronLeft />
          Back
        </button>
        <h2>{c}</h2>
        {nested ? (
          <button aria-label="Cancel item" className="quiet" onClick={cancel}>
            Cancel
          </button>
        ) : (
          <span style={{ width: 54 }} aria-hidden="true" />
        )}
      </div>
      {x.parentId && <Parent x={x} items={items} />}
      <div className="sequence">
        <span>
          {step + 1} of {fields.length}
        </span>
        {choices.editing ? (
          <span className="choiceHint">Tap a choice to delete</span>
        ) : (
          <>
            <small>Swipe for fields</small>
            <button
              className="quiet editChoices"
              onClick={() => choices.edit(true)}
            >
              <Pencil /> Edit choices
            </button>
          </>
        )}
      </div>
      <div ref={rail} className="rail">
        {fields.map(([key, t], i) => (
          <button
            key={key}
            aria-current={step === i ? "step" : undefined}
            onClick={() => {
              T(i);
            }}
          >
            <small>{t}</small>
            <strong>
              {key === "finish"
                ? [x.colour, x.letter].filter(Boolean).join(" + ") || "—"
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
        ) : (
          <Choices
            manager={choices.field(k)}
            title={title}
            values={unique([
              ...values,
              x[k],
              ...history
                .filter(
                  (a) =>
                    a.category === c &&
                    !(
                      k === "style" &&
                      ["Standalone", "Add-on"].includes(a.style)
                    ),
                )
                .map((a) => a[k])
                .slice(0, 20),
            ])}
            value={x[k]}
            on={choose}
            custom
          />
        )}
      </div>
      {choices.prompt}
      <div className="actions">
        {choices.editing ? (
          <button className="dark" onClick={() => choices.edit(false)}>
            <Check />
            Done editing
          </button>
        ) : (
          <button className="dark" onClick={next}>
            {last ? "Done" : x[k] ? "Next" : "Skip " + title.toLowerCase()}{" "}
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}
function Session({ session, save, back, places, fixed, markets }) {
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
      <MarketCards list={markets.list} session={session}
        use={item => save({ ...session, ...item })} />
      {markets.unavailable && <button className="marketRetry" onClick={markets.refresh}>Showing saved details · Retry sync</button>}
      {markets.list.length > 0 && <small className="marketHint">Use a saved market to set all three details for this phone, or choose them below.</small>}
      <h3>Venue</h3>
      <div className="venueGrid">
        {choices([s.location, ...places, ...C.LOCATION_OPTIONS.filter(v => v !== "Others")]).map((v) => (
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
      {["eventName", "organiser"].map((k, i) => (
        <MarketField key={k} title={i === 0 ? "Bazaar" : "Organiser"}
          options={markets.list.map(item => item[k])}
          value={s[k]} change={value => set({ ...s, [k]: value })} />
      ))}
      <label>Sale date
        <input type="date" disabled={fixed} value={s.date || ""}
          onChange={e => set({ ...s, date: e.target.value })} />
      </label>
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
  const [draft, set] = useState(() => {
    const d = read("tpa-draft", blank());
    return { ...d, items: editable(d.items) };
  });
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
  const latestDay = useRef(dayState);
  const [notice, notifyDay] = useState("");
  function acceptDays({ days, dayRev, activeDay = null, dayEvents = [] }, own = false) {
    const prev = latestDay.current;
    if (dayRev >= 0 && dayRev < prev.dayRev) return;
    const state = { days, dayRev, activeDay };
    if (JSON.stringify(prev) === JSON.stringify(state)) return;
    latestDay.current = state;
    write("tpa-days", state);
    setDays(state);
    if (activeDay && activeDay !== prev.activeDay) {
      pin(activeDay);
      selectDay(d => !d || d === prev.activeDay ? activeDay : d);
      if (!own) P(p => p === "Day" ? "Sale" : p);
    }
    if (own) notifyDay("");
    else if (prev.dayRev >= 0 && dayRev > prev.dayRev) {
      const changes = dayEvents.filter(e => e.rev > prev.dayRev);
      const titles = { start: "New trading day", close: "Day closed", reopen: "Day reopened" };
      if (changes.length) notifyDay(changes.slice(-2).map(e => titles[e.action] + " · " + label(e.date)).join("\n"));
    }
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
      const result = await changeDay(d, records, closedAt, dayState.dayRev);
      if (result) acceptDays(result, true);
      else {
        const next = { ...days };
        if (closedAt) delete next[d];
        else next[d] = new Date().toISOString();
        acceptDays({ days: next, dayRev: -1 });
      }
      if (!trading && !result?.activeDay) pin(date);
    } finally {
      wakeSync((x) => x + 1);
    }
  }
  async function start(d) {
    try {
      const result = await changeDay(d, [], days[date], dayState.dayRev, date);
      if (result) {
        acceptDays(result, true);
        if (latestDay.current.activeDay !== d) throw new Error("changed");
      } else pin(d);
    } finally {
      wakeSync(x => x + 1);
    }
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
    const correction = { ...r, items: editable(r.items), editing: stamp(r) };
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
    if (!d.editing) d.basketDay = d.items.length ? d.basketDay || date : null;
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
    .filter((x) => !isExtra(x) && !x.extras.length)
    .filter(
      (x, i, list) =>
        list.findIndex(
          (y) =>
            x.category === y.category &&
            describe(y) === describe(x) &&
            x.cents === y.cents &&
            x.addOn === y.addOn,
        ) === i,
    )
    .slice(0, 6);
  const edit = (item, index = -1, returnTo = page) => {
    E({ item, index, returnTo });
    go("Edit");
  };
  const date =
    dayState.activeDay || trading || (session.manualDay === today() ? session.date : today());
  const closed = !!days[date],
    editing = !!draft.editing;
  const fixed =
    closed || allRows.some((r) => r.date === date) || !!items.length;
  useEffect(() => {
    if (ready && !trading && fixed) pin(date);
  }, [date, ready, fixed, trading]);
  const lockedDate = editing ? draft.date : date;
  async function finish() {
    if (lock.current || !valid || !draft.payment) return;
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
        const { basketDay, ...fields } = draft;
        if (basketDay && basketDay !== date &&
            !confirm("This basket began on " + label(basketDay) + ". Save it on " + label(date) + "?")) return;
        const sale = {
          ...session,
          ...fields,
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
  const dayRows = rows.filter((r) => !r.voided && r.date === date);
  const update = (i, p) =>
    patch({ items: items.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const profile = (k, title, values) => (
    <Choices
      {...{ title, values }}
      value={draft[k]}
      on={(v) => patch({ [k]: v })}
    />
  );
  function openItem(i) {
    const a = items.slice();
    a[editor.index < 0 ? a.length : editor.index] = i;
    patch({ items: grouped(a) });
    const dest =
      editor.returnTo === "Total" || draft.payment ? "Total" : "Customer";
    go(dest);
    if (dest === "Total" && i.parentId)
      requestAnimationFrame(() => {
        document
          .getElementById("piece-" + i.lineId)
          ?.scrollIntoView({ block: "center" });
      });
  }
  function removeLine(i) {
    const parent = items[i],
      children = items.filter((y) => y.parentId === parent.lineId);
    if (
      children.length &&
      !confirm(
        "Remove " +
          parent.category +
          " and its " +
          children.length +
          " linked add-on(s)?",
      )
    )
      return false;
    const left = items.filter(
      (y) => y !== parent && y.parentId !== parent.lineId,
    );
    if (!left.length && !editing) {
      resetDraft();
      back();
      return;
    }
    patch({ items: left });
    if (!left.length) back();
  }
  function reparent(x, id) {
    if (!isExtra(x) || !items.some((m) => m.lineId === id && !isExtra(m)))
      return;
    const changed = {
      ...x,
      parentId: id,
      addOn: true,
    };
    patch({ items: grouped(items.map((y) => (y === x ? changed : y))) });
    requestAnimationFrame(() =>
      document
        .getElementById("piece-" + x.lineId)
        ?.scrollIntoView({ block: "center" }),
    );
  }
  const saleStats = upsell(items);
  const valid = total > 0 && items.every(complete);
  const stage = ["Sale", "Edit", "Customer", "Total"].indexOf(page);
  const next = () => go("Total");
  const [repeatId, markRepeat] = useState(null);
  const repeated = items.findIndex((x) => x.lineId === repeatId);
  const undoRepeat =
    repeated < 0 ? null : (
      <div className="row undoRepeat">
        <span>
          {items[repeated].category} · {rm(items[repeated].cents)}
        </span>
        <button
          disabled={busy}
          onClick={() => {
            if (removeLine(repeated) === false) return;
            markRepeat(null);
            back();
          }}
        >
          <RotateCcw />
          Undo repeat
        </button>
      </div>
    );
  const add = (x) => {
    const lineId = crypto.randomUUID();
    markRepeat(lineId);
    patch({ items: [...items, { ...x, lineId }] });
    go(draft.payment ? "Total" : "Customer");
  };
  const guide = usePriceGuide(page);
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
    if (page === "Customer") return direction > 0 ? next() : back();
    if (page === "Total" && direction < 0) return go("Customer");
    const tab = nav.findIndex(
      ([name]) => name === (page === "InsightsSession" ? "Insights" : page),
    );
    if (tab >= 0 && nav[tab + direction]) go(nav[tab + direction][0]);
  });
  const markets = useMarkets(allRows, date, page === "Session", session, write);
  const places = choices([
    ...markets.list.map(m => m.location),
    ...read("tpa-places", []),
  ]);
  function saveMarket(s) {
    if (s.date !== date && days[s.date]) {
      alert("Reopen that day first.");
      return;
    }
    if (fixed || trading || dayState.activeDay) pin(s.date);
    const v = { ...s, ...details(s), manualDay: today() };
    write("tpa-session", v);
    write("tpa-places", choices([v.location, ...places]).slice(0, 8));
    markets.remember(v);
    markets.dismiss();
    S(v);
    back();
    M([v.eventName, v.location, v.organiser].filter(Boolean).join(" · "));
  }

  return (
    <>
      <header
        className={stage > 0 ? "focused saleHeader" : focused ? "focused" : ""}
      >
        <div className="shell row">
          <button className="brand quiet" onClick={back}>
            <img src="/petal192.png" alt="" />
            The Petal Archive
          </button>
          {stage > 0 ? (
            <button className="exitSale" disabled={busy} onClick={back}>
              <X />
              Exit
            </button>
          ) : (
            <button
              className="place"
              disabled={focused}
              onClick={() => go("Session")}
            >
              <MapPin />
              <span>{session.location || "Set place"}</span>
              {!focused && <ChevronRight />}
            </button>
          )}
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
        {(showHome || page === "Insights") && markets.invite && !editing && (
          <MarketCards invite list={markets.list} session={session}
            use={item => saveMarket({ ...session, ...item, date })}
            more={() => go("Session")} />
        )}
        {markets.pending && markets.unavailable && <button className="marketRetry" onClick={markets.refresh}>
          Market saved on this phone · Retry sharing
        </button>}
        {notice && (
          <div role="status" className="dayNotice">
            <span>{notice}</span>
            <button className="quiet close" aria-label="Dismiss day update" onClick={() => notifyDay("")}><X /></button>
          </div>
        )}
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
                rows={dayRows}
                title="Day sales · All places"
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
                      {items.length > 0 && !editing && (
                        <button
                          className="quiet sub"
                          onClick={() => {
                            if (confirm("Discard this unfinished basket?"))
                              resetDraft();
                          }}
                        >
                          Discard basket
                        </button>
                      )}
                    </div>
                    <ItemTypes choose={(c) => edit(newLine(c))} />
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
                    key={editor.item.lineId}
                    items={items}
                    swipe={swipe}
                    initial={editor.item}
                    nested={editor.returnTo !== "Sale"}
                    history={history}
                    cancel={() => go(editor.returnTo)}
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
                    {undoRepeat}
                    <small>One profile per sale · Optional</small>
                    {profile("gender", "Gender", ["F", "M"])}
                    <Background
                      value={draft.race}
                      rows={rows}
                      on={(race) => patch({ race })}
                    />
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
                    {undoRepeat}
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
                      <div
                        className={"line piece" + (isExtra(x) ? " linked" : "")}
                        key={x.lineId}
                        id={"piece-" + x.lineId}
                      >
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
                            {!isExtra(x) && (
                              <button
                                title="Copy main item only"
                                aria-label="Copy"
                                onClick={() => {
                                  patch({ items: duplicate(items, x) });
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
                            )}
                            <button
                              aria-label="Remove"
                              onClick={() => removeLine(i)}
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                        <small>{describe(x)}</small>
                        {x.parentId && <Parent x={x} items={items} />}
                        {x.unknown && (
                          <small>
                            Historical price unknown. Setting an amount adds it
                            to the total. Adjust the main price if needed.
                          </small>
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
                                  unknown: false,
                                  cents:
                                    Math.round(Number(price || 0) * 100) || 0,
                                });
                            }}
                          />
                        </label>
                        <div className="options quick scrollRow">
                          {unique([
                            ...(x.parentId ? ["0"] : []),
                            ...suggestedPrices(guide.entries, x, history),
                          ]).map((n) => (
                            <button
                              key={n}
                              aria-pressed={x.price === n}
                              onClick={() =>
                                update(i, {
                                  price: n,
                                  unknown: false,
                                  cents: Math.round(Number(n) * 100),
                                })
                              }
                            >
                              {n === "0" ? "Free" : n}
                            </button>
                          ))}
                        </div>
                        <Extras
                          x={x}
                          items={items}
                          attach={(c) =>
                            edit(newLine(c, x.lineId), -1, "Total")
                          }
                          link={(id) => reparent(x, id)}
                        />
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
                      Add separate item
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
              key={date}
              places={places}
              session={{ ...session, date }}
              fixed={fixed || !!trading || !!dayState.activeDay}
              markets={markets}
              back={back}
              save={saveMarket}
            />
          </div>
        )}
        {page === "Prices" && <PriceGuide {...guide} />}
        {(page.startsWith("Insights") || page === "Ledger") && (
          <Reports
            key={page}
            initialScope={page === "InsightsSession" ? "Day" : "All sales"}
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
            onJoin={markets.onJoin}
          />
        </div>
      </main>
    </>
  );
}
