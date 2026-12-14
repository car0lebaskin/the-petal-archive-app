// Illustrative data only. Never written to IndexedDB or included in exports.
const necklace = {
  category: "Necklace",
  chain: "Snake",
  shape: "Round",
  series: "Plain",
  metal: "STG",
  colour: "Blue",
  extras: ["Letter A"],
  extraPrices: ["30"],
  cents: 8900,
};
const bracelet = {
  category: "Bracelet",
  chain: "Toggle",
  shape: "Round",
  series: "Alphabet",
  metal: "STU",
  letter: "H",
  extras: [],
  cents: 11500,
};
const pendant = {
  category: "Pendant",
  style: "Add-on",
  shape: "Round",
  series: "Alphabet",
  metal: "STU",
  letter: "N",
  extras: [],
  cents: 7500,
};
const ring = {
  category: "Ring",
  style: "Adjustable",
  shape: "Oval",
  series: "CZ",
  metal: "STG",
  colour: "Red",
  extras: [],
  cents: 8900,
};
export const sample = [
  [11, "Card", [bracelet, pendant]],
  [12, "Grab / QR", [necklace]],
  [13, "Cash", [ring]],
  [14, "Card", [necklace, ring]],
  [14, "Grab / QR", [bracelet, pendant]],
  [14, "Grab / QR", [necklace]],
  [15, "Card", [bracelet]],
  [16, "Cash", [ring]],
  [17, "Grab / QR", [necklace]],
].map(([h, payment, items], i) => ({
  time: "2025-11-08T" + h + ":00:00+08:00",
  payment,
  items,
  age: ["20s", "30s", "30s", "40s"][i % 4],
  gender: i % 4 ? "F" : "M",
  race: ["Chinese", "Malay", "Indian"][i % 3],
}));
