export const clean = (v) => (v || "").trim().replace(/\s+/g, " ");
export const normalized = (v) => clean(v).toLowerCase();
export const keyFor = (r) =>
  JSON.stringify([r.eventName, r.location, r.organiser].map(normalized));
