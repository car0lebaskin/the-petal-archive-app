const endpoint =
  "https://tzowjqeknolubxizmzbn.supabase.co/rest/v1/rpc/petal_sync";
const apikey = "sb_publishable_ja4AeQX-R-rIcC70S1ZpSw_me9Ufz2o";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const probe = req.method === "GET";
  if (
    !probe &&
    (req.method !== "POST" ||
      !req.headers["content-type"]?.startsWith("application/json"))
  )
    return res.status(405).end();
  const claiming = !probe && req.body?.setup_code !== undefined;
  const prices = !probe && req.body?.price_changes !== undefined;
  const body = probe
    ? { access_code: "unpaired", since_rev: 0, changes: [] }
    : req.body;
  try {
    const response = await fetch(
      claiming
        ? endpoint.replace("petal_sync", "petal_claim")
        : prices
          ? endpoint.replace("petal_sync", "petal_prices")
          : endpoint,
      {
        method: "POST",
        headers: { apikey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(11000),
      },
    );
    const data = await response.json();
    if (probe) {
      const ready = response.status === 403 && data.code === "PT403";
      return res.status(ready ? 200 : 503).json({ ready });
    }
    if (!response.ok)
      return res
        .status(data.code === "PT403" ? 403 : data.code === "PT409" ? 409 : 502)
        .json({ error: "Request failed" });
    return res.status(200).json(data);
  } catch {
    return res.status(503).json({ error: "Unavailable" });
  }
}
