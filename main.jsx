import React from "react";
import { createRoot } from "react-dom/client";
import Counter from "./Counter";
import "./counter.css";
createRoot(document.getElementById("root")).render(<Counter />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js").catch(console.warn);
