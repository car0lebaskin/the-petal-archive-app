// Illustrative data only. Never written to IndexedDB or included in exports.
const necklace = {
  category: "Necklace",
  chain: "Snake",
  shape: "Round",
  series: "Plain",
  metal: "STG",
  colour: "Blue",
  extras: [],
  lineId: "sample-necklace",
  cents: 8900,
};
const bracelet = {
  category: "Bracelet",
  lineId: "sample-bracelet",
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
  addOn: true,
  parentId: "sample-bracelet",
  lineId: "sample-pendant",
  shape: "Round",
  series: "Plain",
  metal: "STU",
  base: "MOP",
  colour: "Yellow",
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
  eventName: i < 5 ? "Petal Market" : "Sunday Social",
  location: i < 5 ? "The Campus" : "The Starling",
  date: i < 3 ? "2025-11-08" : i < 5 ? "2025-11-09" : "2025-11-16",
  time:
    (i < 3 ? "2025-11-08" : i < 5 ? "2025-11-09" : "2025-11-16") +
    "T" +
    h +
    ":00:00+08:00",
  payment,
  items,
  age: ["20s", "30s", "30s", "40s"][i % 4],
  gender: i % 4 ? "F" : "M",
  race: ["Chinese", "Malay", "Indian", "Japanese", "Korean", "White"][i % 6],
}));
