import React, { useRef } from "react";
import { Plus, X, CornerDownRight } from "lucide-react";
import { MAIN_ITEMS } from "./catalogue";
import { Jewel } from "./Motifs";
import { describe } from "./ledger";
import { isExtra } from "./pieces";

export function ItemTypes({ choose }) {
  return (
    <div className="grid">
      {MAIN_ITEMS.map((c, i) => (
        <button key={c} onClick={() => choose(c)}>
          <Jewel i={i} />
          {c}
        </button>
      ))}
    </div>
  );
}
export function Parent({ x, items }) {
  const i = items.findIndex((a) => a.lineId === x.parentId);
  return i < 0 ? null : (
    <div className="parentLabel">
      <CornerDownRight />
      Add-on for {i + 1}. {items[i].category} · {describe(items[i])}
    </div>
  );
}
export default function Extras({ x, items, attach, link }) {
  const dialog = useRef();
  if (isExtra(x)) {
    const mains = items.filter((y) => !isExtra(y));
    if (!mains.length || (mains.length === 1 && x.parentId)) return null;
    return (
      <details className="relink">
        <summary>Change linked item</summary>
        <label>
          Attached to
          <select
            value={x.parentId || ""}
            onChange={(e) => {
              e.currentTarget.closest("details").open = false;
              link(e.target.value);
            }}
          >
            {!x.parentId && (
              <option value="" disabled>
                Choose original item
              </option>
            )}
            {mains.map((m) => (
              <option key={m.lineId} value={m.lineId}>
                {items.indexOf(m) + 1}. {m.category} · {describe(m)}
              </option>
            ))}
          </select>
        </label>
      </details>
    );
  }
  return (
    <>
      <button
        className="extraFlag"
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        <Plus />
        Add-on
      </button>
      <dialog
        className="pair addonPicker"
        ref={dialog}
        aria-label="Choose add-on type"
      >
        <div className="row">
          <h2>Choose add-on type</h2>
          <button
            className="quiet close"
            aria-label="Close picker"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <small>
          For {items.indexOf(x) + 1}. {x.category} · {describe(x)}
        </small>
        <ItemTypes
          choose={(c) => {
            dialog.current.close();
            attach(c);
          }}
        />
      </dialog>
    </>
  );
}
