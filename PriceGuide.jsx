import React, { useState, useEffect, useRef } from "react";
import { Pencil, Plus, X, Search, Check } from "lucide-react";
import { MAIN_ITEMS } from "./catalogue";
import { rm } from "./ledger";
const clean = (s) => s.trim().replace(/\s+/g, " ");
function sectionType(entries, id) {
  const types = new Set(
    entries.filter((e) => e.section === id).map((e) => e.category),
  );
  return types.size === 1 ? [...types][0] : "";
}
function Editor({ initial, sections, entries, save, close }) {
  const dialog = useRef(null);
  const [draft, set] = useState(initial);
  const [amount, price] = useState(
    initial.cents ? String(initial.cents / 100) : "",
  );
  const [error, fail] = useState("");
  const section = draft.kind === "section";
  const title = (draft.id ? "Edit " : "Add ") + (section ? "section" : "price");
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const change = (key) => (e) => set({ ...draft, [key]: e.target.value });
  function submit(e) {
    e.preventDefault();
    const name = clean(draft.name);
    if (!name) return fail("Enter a name.");
    if (
      entries.some(
        (row) =>
          row.id !== draft.id &&
          row.kind === draft.kind &&
          row.section === draft.section &&
          row.category === draft.category &&
          row.usage === draft.usage &&
          clean(row.name).toLowerCase() === name.toLowerCase(),
      )
    )
      return fail(
        "This name already exists. Edit that entry or choose another name.",
      );
    const cents = Math.round(Number(amount.replace(",", ".")) * 100);
    if (!section && (!/^\d{1,6}([.,]\d{1,2})?$/.test(amount) || cents <= 0))
      return fail("Enter a positive RM amount with up to two decimal places.");
    try {
      save({
        ...draft,
        id: draft.id || crypto.randomUUID(),
        name,
        ...(section ? {} : { cents }),
      });
      close();
    } catch (err) {
      fail(err.message);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="pair guideForm"
      aria-label={title}
      onCancel={close}
    >
      <div className="row">
        <h2>{title}</h2>
        <button className="quiet close" aria-label="Cancel" onClick={close}>
          <X />
        </button>
      </div>
      <form onSubmit={submit}>
        <label>
          {section ? "Section name" : "Item name"}
          <input
            maxLength={120}
            value={draft.name}
            onChange={change("name")}
            placeholder={section ? "e.g. Gift sets" : "e.g. Pearl drop"}
          />
        </label>
        {!section && (
          <>
            <label>
              Price (RM)
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => price(e.target.value)}
              />
            </label>
            <label>
              Section
              <select
                value={draft.section}
                onChange={(e) => {
                  const section = e.target.value;
                  set({
                    ...draft,
                    section,
                    category: draft.id
                      ? draft.category
                      : sectionType(entries, section),
                  });
                }}
              >
                {sections.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Product type
              <select value={draft.category} onChange={change("category")}>
                <option value="">Guide only</option>
                {MAIN_ITEMS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            {draft.category && (
              <label>
                Suggest at checkout
                <select value={draft.usage} onChange={change("usage")}>
                  <option value="both">Main items and add-ons</option>
                  <option value="main">Main items only</option>
                  <option value="addon">Add-ons only</option>
                </select>
              </label>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="dark wide">
          <Check />
          {section ? "Save section" : "Save price"}
        </button>
      </form>
    </dialog>
  );
}

export default function PriceGuide({ entries, save, status }) {
  const [query, search] = useState("");
  const [editor, edit] = useState(null);
  const sections = entries.filter((e) => e.kind === "section");
  const matches = clean(query).toLowerCase();
  const visible = sections
    .map((s) => ({
      ...s,
      prices: entries.filter(
        (e) =>
          e.kind === "price" &&
          e.section === s.id &&
          [s.name, e.name, e.category, rm(e.cents)]
            .join(" ")
            .toLowerCase()
            .includes(matches),
      ),
    }))
    .filter(
      (s) =>
        !matches || s.prices.length || s.name.toLowerCase().includes(matches),
    );
  function add(section) {
    edit({
      name: "",
      kind: "price",
      section,
      category: sectionType(entries, section),
      usage: "both",
    });
  }
  return (
    <div className="narrow enter guide">
      <div className="row">
        <h1>Price guide</h1>
        <button className="dark" onClick={() => add(sections[0].id)}>
          <Plus />
          Add price
        </button>
      </div>
      <small>{status || "Reference prices in RM"}</small>
      <div className="search">
        <Search />
        <input
          type="search"
          placeholder="Search prices"
          aria-label="Search prices"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="row guideTools">
        <small>Tap a price to edit</small>
        <button
          className="quiet"
          onClick={() => edit({ kind: "section", name: "" })}
        >
          <Plus />
          Add section
        </button>
      </div>
      {!visible.length && <p>No matching prices.</p>}
      {visible.map((group) => (
        <article key={group.id} id={"guide-" + group.id}>
          <div className="row">
            <h2>{group.name}</h2>
            <button
              className="quiet close"
              aria-label={"Edit section " + group.name}
              onClick={() =>
                edit({
                  kind: "section",
                  id: group.id,
                  name: group.name,
                  version: group.version,
                })
              }
            >
              <Pencil />
            </button>
          </div>
          {group.prices.map((row) => (
            <button
              key={row.id}
              id={"guide-" + row.id}
              className="guideRow"
              onClick={() => edit(row)}
            >
              <span>{row.name}</span>
              <b>{rm(row.cents)}</b>
            </button>
          ))}
          <button
            className="quiet guideAdd"
            aria-label={"Add price to " + group.name}
            onClick={() => add(group.id)}
          >
            <Plus />
            Add price
          </button>
        </article>
      ))}
      {editor && (
        <Editor
          entries={entries}
          initial={editor}
          sections={sections}
          save={(entry) => {
            save(entry);
            search("");
            requestAnimationFrame(() =>
              document
                .getElementById("guide-" + entry.id)
                ?.scrollIntoView({
                  block: "center",
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                }),
            );
          }}
          close={() => edit(null)}
        />
      )}
    </div>
  );
}
