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
import { usePriceGuide, suggestedPrices } from "./pricing";
import { registerId, matches, findPair, pairKey } from "./duplicates";
import React, { useEffect, useState, useRef, useMemo, lazy, Suspense } from "react";
import {
  ChevronRight,
  ChevronDown,
  Star,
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
import { stamp, revise, newer } from "./ledger";
import Family, { changeDay } from "./Family";
import { useGestures } from "./gestures";
import * as C from "./catalogue";
import { read, ledger, today, rm, sum, describe } from "./ledger";
import Summary from "./Summary";
const PriceGuide = lazy(() => import("./PriceGuide"));
const Reports = lazy(() => import("./Reports"));
const saleTime = r => new Date(r.time).toLocaleTimeString("en-GB", {
  timeZone: "Asia/Kuala_Lumpur", timeStyle: "medium",
});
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
  const choices = useMemo(() => {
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
  return choices;
  }, [rows, value]);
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
  const isSelected = v => manager ? manager.matches(value, v) : value === v;
  return (
    <section className="group">
      <h3>{title}</h3>
      <div className={"options " + (letter ? "letters" : "")}>
        {list.map((v) => (
          <ChoiceButton
            key={v}
            name={v}
            list={list}
            title={title}
            selected={isSelected(v)}
            manager={manager}
            pick={() => on(isSelected(v) ? "" : v)}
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
            const input = e.currentTarget.elements.namedItem("other");
            const v = clean(input.value);
            if (!v) {
              input.setCustomValidity("Enter a name first.");
              input.reportValidity();
              return;
            }
            const choice = manager ? manager.use(v, values) : v;
            if (!choice) return;
            O(false);
            on(choice);
          }}
        >
          <input
            autoFocus
            name="other"
            required
            onInput={e => e.currentTarget.setCustomValidity("")}
            aria-label={"Enter " + title.toLowerCase()}
            enterKeyHint="done"
            maxLength="60"
            placeholder={"Enter " + title.toLowerCase()}
          />
          <button className="dark" type="submit">Use</button>
        </form>
      )}
    </section>
  );
}
const customerFields = { gender: "gender", race: "background", age: "age group" };
function CheckoutCustomer({panel, draft, missing, children}) {
  const [loaded, setLoaded] = useState(missing.length > 0);
  return (
    <details ref={panel} className="profile checkoutCustomer" open={missing.length > 0}
      onToggle={e => { if (e.currentTarget.open) setLoaded(true); }}>
      <summary>
        Customer
        <small aria-live="polite">{missing.length
          ? "Required · " + (3 - missing.length) + " of 3"
          : [draft.gender, draft.race, draft.age].join(" / ")}</small>
        <ChevronDown />
      </summary>
      {loaded && children}
    </details>
  );
}

function PriceButtons({entries, item, history, choose}) {
  const { amounts, match } = suggestedPrices(entries, item, history);
  return (
    <div className="options quick scrollRow" key={match || "prices"}>
      {amounts.map(n => (
        <button key={n} aria-pressed={item.price === n}
          className={match === n ? "priceMatch" : undefined}
          aria-description={match === n ? "Suggested by price guide" : undefined}
          onClick={() => choose(n)}>
          {match === n && <Star aria-hidden="true" />}
          {n === "0" ? "Free" : n}
        </button>
      ))}
    </div>
  );
}

const itemStyles = {
  Ring: ["Adjustable", "Signet", "CZ"],
  Earring: ["Stud", "Hoop", "Hook", "Dangle"],
  Bangle: ["Curb", "Open link", "Twist"],
};

function Design({ initial, items, history, save, cancel, swipe, nested, canAdd }) {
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
    ...(itemStyles[c] ? [opt("style", c + " style", itemStyles[c])] : []),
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
    if (last && v && !canAdd) {
      save(y);
      return;
    }
    S(y);
    if (v && !last) T(step + 1);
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
          <span className="choiceHint">Drag to move · Tap to delete</span>
        ) : (
          <>
            <small className="choiceNotice" aria-live="polite">{choices.notice || "Swipe for fields"}</small>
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
        {last && canAdd && !choices.editing && (
          <button className="addAnother" onClick={() => save(x, true)}>
            <Plus /> Add another item
          </button>
        )}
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
  const rows = useMemo(() => allRows.filter((r) => !r.deleted), [allRows]);
  const [register] = useState(registerId);
  const [ignored, ignore] = useState(() => read("tpa-checked-pairs", []));
  const [lastSave, remember] = useState(null);
  const quickEdit = useRef(false);
  useEffect(() => {
    if (!lastSave) return;
    const timer = setTimeout(() => remember(null), 60000);
    return () => clearTimeout(timer);
  }, [lastSave]);
  const receive = (batch) => R(prev => {
    const byId = new Map(prev.map(r => [r.id, r]));
    for (const r of batch) if (newer(r, byId.get(r.id))) byId.set(r.id, r);
    return Array.from(byId.values()).sort((a,b) => b.time.localeCompare(a.time));
  });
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
  function correct(r, quick = false) {
    if (
      draft.items.length &&
      !confirm("Discard the unfinished basket and edit this sale?")
    )
      return;
    quickEdit.current = quick;
    const correction = { ...r, items: editable(r.items), editing: stamp(r) };
    write("tpa-draft", correction);
    set(correction);
    go("Total");
  }
  const reload = () =>
    ledger()
      .then((a) => {
        fail(e => e.startsWith("Close the other tracker") ? "" : e);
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
    const blocked = () => fail("Close the other tracker windows to finish updating this phone.");
    window.addEventListener("petal-upgrade-blocked", blocked);
    return () => window.removeEventListener("petal-upgrade-blocked", blocked);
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
  const history = useMemo(() => {
    const lines = [];
    let sales = 0;
    for (const row of rows) {
      if (row.voided) continue;
      lines.push(...row.items);
      if (++sales === 80) break;
    }
    return lines;
  }, [rows]);
  const recent = useMemo(() => {
    const unique = new Map();
    for (const item of history) {
      if (isExtra(item) || item.extras.length) continue;
      const key = JSON.stringify([item.category, describe(item), item.cents, item.addOn]);
      if (!unique.has(key)) unique.set(key, item);
      if (unique.size === 6) break;
    }
    return [...unique.values()];
  }, [history]);
  const edit = (item, index = -1, returnTo = page) => {
    E({ item, index, returnTo });
    go("Edit");
  };
  const date =
    dayState.activeDay || trading || (session.manualDay === today() ? session.date : today());
  const closed = !!days[date],
    editing = !!draft.editing;
  const dayRecords = useMemo(() => rows.filter(r => r.date === date), [rows, date]);
  const dayRows = useMemo(() => dayRecords.filter(r => !r.voided), [dayRecords]);
  const hasDay = useMemo(() => allRows.some(r => r.date === date), [allRows, date]);
  const fixed = closed || hasDay || !!items.length;
  const pair = useMemo(() => closed ? null : findPair(dayRows, register, ignored),
    [closed, dayRows, register, ignored]);
  const last = lastSave && !closed && !items.length && dayRows.find(r =>
    r.id === lastSave.id && stamp(r) === stamp(lastSave));
  async function voidReceipt(r, duplicate = false) {
    if (lock.current || latestDay.current.days[r.date] ||
        !confirm("Void the " + rm(sum(r.items)) + " sale at " + saleTime(r) + (r.register === register ? " on this phone" : " on the other phone") +
          (duplicate ? "? The other receipt will stay in the ledger." : "? This removes it from revenue and keeps a voided receipt."))) return;
    lock.current = true;
    try {
      const updated = revise(r, {voided:true});
      await ledger(updated, r);
      receive([updated]);
      if (r.id === lastSave?.id) remember(null);
      M("Sale voided · " + rm(sum(r.items)));
    } catch {
      await reload();
      fail("Could not void this sale. Review the latest sales first.");
    } finally { lock.current = false; }
  }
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
        const updated = revise(original, fields);
        await ledger(updated, original);
        receive([updated]);
        remember(quickEdit.current ? updated : null);
      } else {
        const { basketDay, ...fields } = draft;
        if (basketDay && basketDay !== date &&
            !confirm("This basket began on " + label(basketDay) + ". Save it on " + label(date) + "?")) return;
        const sale = {
          ...session,
          ...fields,
          date,
          time: new Date().toISOString(),
          register,
        };
        const other = matches(sale, dayRows);
        if (other.length) {
          if (!confirm("Possible duplicate · " + rm(total) + " · " + sale.payment +
              "\nAnother phone recorded the same items at " + saleTime(other[0]) +
              ".\n\nSave as a separate sale? Cancel to keep this basket for review.")) return;
          sale.separateSales = other.map(r => r.id);
        }
        await ledger(sale);
        remember(sale);
        if (!trading) pin(date);
        R((a) => [sale, ...a.filter((r) => r.id !== sale.id)]);
      }
      fail("");
      const next = blank();
      set(next);
      write("tpa-draft", next);
      go(editing && !quickEdit.current ? "Insights" : "Sale");
      quickEdit.current = false;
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

  const update = (i, p) =>
    patch({ items: items.map((x, j) => (i === j ? { ...x, ...p } : x)) });
  const profile = (k, title, values) => (
    <Choices
      {...{ title, values }}
      value={draft[k]}
      on={(v) => patch({ [k]: v })}
    />
  );
  function openItem(i, another = false) {
    const a = items.slice();
    a[editor.index < 0 ? a.length : editor.index] = i;
    patch({ items: grouped(a) });
    if (another) {
      go("Sale");
      requestAnimationFrame(() => document.querySelector(".entry .grid")?.scrollIntoView({block:"center"}));
      return;
    }
    go("Total");
    if (i.parentId)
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
  const missingCustomer = Object.keys(customerFields).filter(key =>
    typeof draft[key] !== "string" || !draft[key].trim());
  const priced = total > 0 && items.every(complete);
  const valid = priced && missingCustomer.length === 0;
  const stage = ["Sale", "Edit", "Total"].indexOf(page);
  const customer = useRef(null);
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
    go("Total");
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
    if (page === "Total" && customer.current) {
      customer.current.open = direction < 0;
      if (direction < 0) customer.current.scrollIntoView({block:"nearest"});
      return;
    }
    const tab = nav.findIndex(
      ([name]) => name === (page === "InsightsSession" ? "Insights" : page),
    );
    if (tab >= 0 && nav[tab + direction]) go(nav[tab + direction][0]);
  });
  const markets = useMarkets(allRows, date, page === "Session", session, write);
  const places = useMemo(() => choices([
    ...markets.list.map(m => m.location),
    ...read("tpa-places", []),
  ]), [markets.list, session]);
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
        {pair && (showHome || page === "Day" || page === "Ledger" || page === "Insights") && (
          <section className="duplicateWarning" role="alert" key={pairKey(...pair)}>
            <strong>Possible duplicate · {rm(sum(pair[0].items))} · {pair[0].payment}</strong>
            <p>Two phones recorded matching sales. Both are included in the total.</p>
            <details>
              <summary>Review both sales</summary>
              {pair.map(r => (
                <div className="receiptCheck" key={r.id}>
                  <b>{r.register === register ? "This phone" : "Other phone"} · {saleTime(r)}</b>
                  <small>{[r.eventName,r.location,r.organiser,r.gender,r.race,r.age].filter(Boolean).join(" · ")}</small>
                  {r.items.map((item,j) => <p key={j}>{isExtra(item) ? "+ " : ""}{item.category} · {describe(item)} · {rm(item.cents)}</p>)}
                </div>
              ))}
              <button className="wide" onClick={() => voidReceipt(pair[0], true)}>Void sale at {saleTime(pair[0])} · {pair[0].register === register ? "This phone" : "Other phone"}</button>
            </details>
            <button className="quiet" onClick={() => {
              const checked = [pairKey(...pair), ...ignored].slice(0, 100);
              write("tpa-checked-pairs", checked);
              ignore(checked);
            }}>Keep both sales</button>
          </section>
        )}
        {(message || (showHome && last)) && (
          <div role="status" className="savedReceipt">
            <Check />
            <span>{message || "Last sale · " + rm(sum(last.items))}</span>
            {showHome && last && (!message || message.startsWith("Saved on this phone") || message.startsWith("Sale updated")) && (
              <div className="lastActions">
                <button onClick={() => correct(last, true)}>Edit last sale</button>
                <button onClick={() => voidReceipt(last)}>Undo last sale</button>
              </div>
            )}
          </div>
        )}
        {page === "Day" && (
          <Day
            date={selectedDay}
            active={date}
            days={days}
            allRows={allRows}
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
                go(quickEdit.current ? "Sale" : "Insights");
                quickEdit.current = false;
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
              allRows={allRows}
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
                  onClick={() => go("Total")}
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
                {["Item", "Details", "Checkout"].map((v, i) => (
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
                    canAdd={editor.index < 0 && !isExtra(editor.item)}
                    save={openItem}
                  />
                )}
                {page === "Total" && (
                  <div className="panel checkout">
                    <div className="row">
                      <h1>{editing ? "Edit sale" : "Checkout"}</h1>
                      <button className="quiet" onClick={back}>
                        <Plus /> Add item
                      </button>
                    </div>
                    {undoRepeat}
                    <CheckoutCustomer panel={customer} draft={draft} missing={missingCustomer}>
                      {profile("gender", "Gender", ["F", "M"])}
                      <Background value={draft.race} rows={rows} on={race => patch({ race })} />
                      {profile("age", "Age", ["10s", "20s", "30s", "40s", "50s", "60+"])}
                    </CheckoutCustomer>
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
                        <PriceButtons entries={guide.entries} item={x} history={history}
                          choose={price => update(i, {
                            price, unknown: false, cents: Math.round(Number(price) * 100),
                          })} />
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
                    <div className="actions checkoutActions">
                      {priced && draft.payment && missingCustomer.length > 0 && (
                        <button className="quiet missingCustomer" onClick={() => {
                          customer.current.open = true;
                          const index = Object.keys(customerFields).indexOf(missingCustomer[0]);
                          const group = customer.current.querySelectorAll(".group")[index];
                          group?.scrollIntoView({block:"center"});
                          group?.querySelector("button")?.focus({preventScroll:true});
                        }}>
                          Choose {customerFields[missingCustomer[0]]} to save
                          <ChevronRight />
                        </button>
                      )}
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
        <Suspense fallback={<p>Loading…</p>}>
        {page === "Prices" && <PriceGuide {...guide} />}
        {(page.startsWith("Insights") || page === "Ledger") && (
          <Reports
            key={page}
            initialScope={page === "Insights" ? "All sales" : "Day"}
            manage={page === "Ledger"}
            {...{ rows, allRows, session, date, reload, days, day, correct, receive }}
          />
        )}
        </Suspense>
        <div
          className={
            "foot" + (page.startsWith("Insights") ? " onInsights" : "")
          }
        >
          <Family
            receive={receive}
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
