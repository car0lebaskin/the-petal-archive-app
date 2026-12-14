import React from "react";
import { createRoot } from "react-dom/client";
import Counter from "./Counter";
import "./counter.css";
createRoot(document.getElementById("root")).render(<Counter />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js").catch(console.warn);
let y = 0;
function edgeOff() {
  document.body.classList.remove("edge");
}
window.addEventListener(
  "touchstart",
  (e) => {
    y = e.touches[0].clientY;
    edgeOff();
  },
  { passive: true },
);
window.addEventListener(
  "touchmove",
  (e) => {
    const bottom =
      window.scrollY + window.innerHeight >=
      document.documentElement.scrollHeight - 2;
    document.body.classList.toggle(
      "edge",
      bottom && e.touches[0].clientY < y - 10,
    );
  },
  { passive: true },
);
for (const name of ["touchend", "touchcancel", "blur"])
  window.addEventListener(name, edgeOff);
