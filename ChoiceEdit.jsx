import React, { useEffect, useState, useRef } from "react";
import { X, Minus, RotateCcw, Trash2 } from "lucide-react";
import { changeChoice, choiceView, normalize, paired, watchChoices } from "./choiceSync";

const matches = (a, b) => !!a && !!b && normalize(a) === normalize(b);
const contains = (list, v) => list.some((name) => matches(name, v));

// One gesture listener per editor, including the 26-letter grid.
function useHold(step, editing, edit) {
  const hold = useRef(null);
  const suppress = useRef(false);
  function stop() {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  }
  useEffect(() => {
    window.addEventListener("blur", stop);
    window.addEventListener("scroll", stop, true);
    return () => {
      stop();
      window.removeEventListener("blur", stop);
      window.removeEventListener("scroll", stop, true);
    };
  }, [step]);
  function start(e) {
    stop();
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    const timer = setTimeout(() => {
      suppress.current = true;
      edit(!editing);
      hold.current = null;
    }, 520);
    hold.current = { timer, x: e.clientX, y: e.clientY };
  }
  function move(e) {
    const p = hold.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) {
      suppress.current = true;
      stop();
    }
  }
  return {
    events: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      onContextMenu: (e) => e.preventDefault(),
    },
    ignoreClick(e) {
      if (!suppress.current || !e.detail) return false;
      suppress.current = false;
      return true;
    },
  };
}
// Shared visibility only affects the picker. Preserve details already selected.
export function useChoiceEdit(category, step, clearValue) {
  const [{ fields: prefs, pending }, setPrefs] = useState(choiceView);
  useEffect(() => watchChoices(() => setPrefs(choiceView())), []);
  const [editing, edit] = useState(false);
  const hold = useHold(step, editing, edit);
  const [target, ask] = useState(null);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  useEffect(() => {
    edit(false);
    ask(null);
    setError("");
  }, [step]);
  useEffect(() => {
    if (target) dialog.current.showModal();
    else dialog.current.close();
  }, [target]);
  useEffect(() => {
    if (!editing) return;
    const escape = (e) => {
      if (e.key === "Escape" && !dialog.current.open) edit(false);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [editing]);
  function update(field, name, hide) {
    const key = field === "style" ? field + "-" + category : field;
    try {
      changeChoice(key, name, hide);
    } catch {
      setError(
        "Could not save the choices on this phone. Check available storage.",
      );
      return false;
    }
    setError("");
    return true;
  }
  function field(key) {
    const { removed = [], restored = [] } =
      prefs[key === "style" ? key + "-" + category : key] || {};
    return {
      editing,
      hold,
      removed,
      options(values, selected) {
        const choices = values.filter(
          (v) => !contains(removed, v) || v === selected,
        );
        return [...choices, ...restored.filter((v) => !contains(choices, v))];
      },
      restore: (v) => update(key, v, false),
      use(v) {
        if (!contains(removed, v)) return true;
        if (paired() && !confirm("Restore “" + v + "” on all connected phones?")) return false;
        return update(key, v, false);
      },
      request: (name, title, selected) => ask({ name, title, key, selected }),
    };
  }
  function confirm() {
    if (!target || !update(target.key, target.name, true)) return;
    if (target.selected) clearValue(target.key);
    ask(null);
  }
  const prompt = (
    <>
      {editing && paired() && (
        <small role="status" className="choiceSync">
          {pending
            ? "Saved on this phone · Waiting to sync choices"
            : "Removing or restoring a choice updates all connected phones."}
        </small>
      )}
      {error && !target && <p role="alert">{error}</p>}
      <dialog
        className="pair deleteChoice"
        ref={dialog}
        aria-label="Delete choice"
        onCancel={() => ask(null)}
      >
        {target && (
          <>
            <div className="row">
              <h2>Delete “{target.name}”?</h2>
              <button
                className="quiet close"
                aria-label="Close confirmation"
                onClick={() => ask(null)}
              >
                <X />
              </button>
            </div>
            <p>
              This removes it from {target.title} on {paired() ? "all connected phones" : "this phone"}.
              {target.selected
                ? " It also clears the selection on this item."
                : ""}{" "}
              Saved sales stay unchanged.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className="choiceActions">
              <button onClick={() => ask(null)}>Cancel</button>
              <button className="confirmChoice" onClick={confirm}>
                <Trash2 />
                Yes, delete
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
  return { editing, edit, field, prompt };
}

export function ChoiceButton({
  manager,
  name,
  title,
  selected,
  pick,
  children,
}) {
  const editing = manager?.editing;
  return (
    <button
      className={manager ? "choiceTile" : undefined}
      aria-pressed={editing ? undefined : selected}
      aria-label={editing ? "Delete " + name : undefined}
      {...manager?.hold.events}
      onClick={(e) => {
        if (manager?.hold.ignoreClick(e)) return;
        if (editing) manager.request(name, title, selected);
        else pick();
      }}
    >
      {editing && (
        <span aria-hidden="true" className="choiceMinus">
          <Minus />
        </span>
      )}
      {children}
    </button>
  );
}

export function RestoreChoices({ manager, title }) {
  if (!manager?.editing || !manager.removed.length) return null;
  return (
    <div className="restoreChoices">
      <small>Restore · {title}</small>
      <div>
        {manager.removed.map((v) => (
          <button
            key={v}
            aria-label={"Restore " + v}
            onClick={() => manager.restore(v)}
          >
            <RotateCcw />
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
