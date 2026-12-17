import React from "react";
import { ArrowUpRight } from "lucide-react";
import { Bloom } from "./Motifs";
import { pieces } from "./pieces";
import { rm, sum } from "./ledger";
export default function Summary({ rows, title, subtitle, open }) {
  const { total, units } = React.useMemo(() => {
    const items = rows.flatMap((x) => x.items);
    return { total: sum(items), units: pieces(items).length };
  }, [rows]);
  return (
    <div className="hero">
      <Bloom />
      <div className="over">
        <div className="row">
          <div>
            <small>{subtitle}</small>
            <strong>{title}</strong>
          </div>
          {open && (
            <button aria-label="Open insights" onClick={open}>
              <ArrowUpRight />
            </button>
          )}
        </div>
        <div className="amount">
          <span>RM</span>
          {rm(total).slice(3)}
        </div>
        <div className="stats">
          {[
            ["Sales", rows.length],
            ["Pieces", units],
            ["Avg. sale", rm(Math.round(total / (rows.length || 1)))],
          ].map(([label, n]) => (
            <div key={label}>
              <small>{label}</small>
              <b>{n}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
