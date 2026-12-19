import React, { useEffect, useState, useRef } from "react";
import { X, Minus, RotateCcw, Trash2 } from "lucide-react";
import { changeChoice, choiceView, normalize, paired, watchChoices } from "./choiceSync";

const matches = (a, b) => !!a && !!b && normalize(a) === normalize(b);
const contains = (list, v) => list.some((name) => matches(name, v));

// Keep ordinary taps and scrolling native until editing starts. A drag only
// commits on release over a sibling in the same detail group.
function useHold(step, editing, edit) {
  const hold = useRef(null);
  const suppress = useRef(false);
  function stop() {
    const p = hold.current;
    if (!p) return;
    clearTimeout(p.timer);
    cancelAnimationFrame(p.frame);
    p.button.classList.remove("movingChoice");
    p.button.style.removeProperty("translate");
    p.over?.classList.remove("dropChoice");
    hold.current = null;
  }
  useEffect(() => {
    function scroll() { if (!hold.current?.ready) stop(); }
    function touch(e) {
      if (e.touches.length !== 1) return stop();
      if (hold.current?.ready && e.cancelable) e.preventDefault();
    }
    window.addEventListener("blur", stop);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("touchmove", touch, {passive:false});
    return () => {
      stop();
      window.removeEventListener("blur", stop);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("touchmove", touch);
    };
  }, [step]);
  function start(e) {
    stop();
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    const button = e.currentTarget;
    button.setPointerCapture(e.pointerId);
    const p = hold.current = {button, id:e.pointerId, x:e.clientX, y:e.clientY, ready:editing};
    if (!editing) p.timer = setTimeout(() => {
      suppress.current = true;
      p.ready = true;
      edit(true);
    }, 520);
  }
  function paint(p) {
    const dy = window.scrollY - p.scroll;
    p.button.style.translate = (p.left - p.x) + "px " + (p.top - p.y + dy) + "px";
    const hit = p.boxes.find(({box}) =>
      p.left >= box.left - 4 && p.left <= box.right + 4 &&
      p.top + dy >= box.top - 5 && p.top + dy <= box.bottom + 5);
    p.over?.classList.remove("dropChoice");
    p.over = hit?.button !== p.button ? hit?.button : null;
    p.over?.classList.add("dropChoice");
    const speed = p.top < 55 ? -7 : p.top > innerHeight - 96 ? 7 : 0;
    if (speed) p.frame = requestAnimationFrame(() => {
      const before = window.scrollY;
      window.scrollBy(0,speed);
      if (before !== window.scrollY) paint(p);
    });
  }
  function move(e) {
    const p = hold.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.drag) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 9) return;
      suppress.current = true;
      if (!p.ready) return stop();
      p.drag = true;
      p.scroll = window.scrollY;
      p.boxes = [...p.button.parentElement.querySelectorAll(".choiceTile")].map(
        button => ({button, box:button.getBoundingClientRect()}));
      p.button.classList.add("movingChoice");
    }
    p.left = e.clientX;
    p.top = e.clientY;
    cancelAnimationFrame(p.frame);
    paint(p);
  }
  return {
    events: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
      onContextMenu: e => e.preventDefault(),
    },
    end(e, moveChoice) {
      const p = hold.current;
      if (p?.id !== e.pointerId) return;
      const target = p.over?.dataset.choice;
      stop();
      if (target) moveChoice(target);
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
  const [notice, announce] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => announce(null), 2200);
    return () => clearTimeout(timer);
  }, [notice]);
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
  function update(field, name, hide, order) {
    const key = field === "style" ? field + "-" + category : field;
    try {
      changeChoice(key, name, hide, order);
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
    const code = key === "style" ? key + "-" + category : key;
    const { removed = [], restored = [], order = [] } = prefs[code] || {};
    return {
      editing,
      hold,
      removed,
      matches,
      options(values, selected) {
        const seen = new Set();
        const visible = [...values, ...restored].filter(v => {
          const id = normalize(v);
          if (seen.has(id) || (contains(removed, v) && !matches(v, selected))) return false;
          seen.add(id);
          return true;
        });
        if (!order.length) return visible;
        const rank = new Map(order.map((v,i) => [v,i]));
        return visible.sort((a,b) =>
          (rank.get(a) ?? order.length) - (rank.get(b) ?? order.length));
      },
      move(list, name, target) {
        const from = list.indexOf(name), to = list.indexOf(target);
        if (from < 0 || to < 0 || from === to) return;
        const moved = [...list];
        moved.splice(from,1);
        moved.splice(to,0,name);
        // Preserve the slots of hidden options so restore puts them back.
        let i = 0;
        const next = order.map(v => list.includes(v) ? moved[i++] : v);
        update(key, "order", false, [...new Set([...next, ...moved.slice(i)])]);
      },
      restore: (v) => update(key, v, false),
      use(input, values) {
        const hidden = removed.find(v => matches(v, input));
        const known = [...values, ...restored].find(v => matches(v, input));
        const name = known || hidden || input;
        if (hidden && paired() &&
            !window.confirm("Restore “" + name + "” on all connected phones?")) return null;
        // Explicit new choices use the same shared list as restored choices.
        if ((hidden || !known) && !update(key, name, false)) return null;
        setError("");
        announce({ text: name + (hidden ? " restored" : known ? " selected" : " added") });
        return name;
      },
      request: (name, title, selected) => ask({ name, title, key, selected }),
    };
  }
  function confirmDelete() {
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
            : "Order, deletions and restores sync across all connected phones."}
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
              <button className="confirmChoice" onClick={confirmDelete}>
                <Trash2 />
                Yes, delete
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
  return { editing, edit, field, prompt, notice: notice?.text };
}

export function ChoiceButton({
  manager,
  list,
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
      data-choice={manager ? name : undefined}
      {...manager?.hold.events}
      onPointerUp={manager ? e => manager.hold.end(e, target => manager.move(list,name,target)) : undefined}
      onKeyDown={editing ? e => {
        const direction = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1}[e.key];
        if (!direction) return;
        e.preventDefault();
        manager.move(list, name, list[list.indexOf(name) + direction]);
      } : undefined}
      aria-description={editing ? "Drag or use arrow keys to move. Tap to delete." : undefined}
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
