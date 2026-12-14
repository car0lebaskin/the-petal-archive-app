import React from "react";
import { Check, Plus } from "lucide-react";
import { amounts, split, isExtra, toCents } from "./pieces";
import { rm } from "./ledger";
export default function Extras({ x, update }) {
  const prices = amounts(x),
    base = split(x)[0];
  const change = (idx, v) =>
    update({ extraPrices: prices.map((prev, j) => (j === idx ? v : prev)) });
  return (
    <>
      <button
        className="extraFlag"
        aria-pressed={isExtra(x)}
        onClick={() => update({ addOn: !isExtra(x) })}
      >
        {isExtra(x) ? <Check /> : <Plus />}
        {isExtra(x)
          ? x.category + " is an add-on"
          : "Mark " + x.category.toLowerCase() + " as add-on"}
      </button>
      {x.extras.length > 0 && (
        <div className="charges">
          <h3>Add-ons · {x.extras.length}</h3>
          <small>
            Enter each add-on’s share of the final price above. The total stays
            the same.
          </small>
          {x.extras.map((name, j) => {
            const price = prices[j],
              preset = name.startsWith("Letter ")
                ? "30"
                : name === "Floral charm" || name === "STG PDP charm"
                  ? "40"
                  : null;
            return (
              <div key={j} className="charge">
                <b>{name}</b>
                <div>
                  <button
                    aria-pressed={toCents(price) === 0}
                    onClick={() => change(j, "0")}
                  >
                    Free
                  </button>
                  {preset && (
                    <button
                      aria-pressed={price === preset}
                      onClick={() => change(j, preset)}
                    >
                      RM {preset}
                    </button>
                  )}
                  <input
                    aria-label={name + " amount " + (j + 1)}
                    inputMode="decimal"
                    placeholder={price === null ? "Unknown" : "RM price"}
                    value={price ?? ""}
                    onChange={(e) => {
                      const v = e.target.value.replace(",", ".");
                      if (/^\d{0,6}(\.\d{0,2})?$/.test(v)) change(j, v);
                    }}
                  />
                </div>
              </div>
            );
          })}
          {base.cents < 0 ? (
            <p role="alert">Add-ons exceed the final price.</p>
          ) : (
            <div className="row">
              <small>
                {base.unallocated
                  ? "Unallocated balance"
                  : x.category + " alone"}
              </small>
              <b>{rm(base.cents)}</b>
            </div>
          )}
        </div>
      )}
    </>
  );
}
