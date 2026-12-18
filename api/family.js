const endpoint =
  "https://tzowjqeknolubxizmzbn.supabase.co/rest/v1/rpc/petal_sync";
const apikey = "sb_publishable_ja4AeQX-R-rIcC70S1ZpSw_me9Ufz2o";

async function alerts(mode, body, details, timeout = 9000) {
  const url = endpoint.replace("/rest/v1/rpc/petal_sync", "/functions/v1/day-alerts");
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      access_code: body.access_code,
      mode,
      device_id: body.device_id || "",
      details,
    }),
    signal: AbortSignal.timeout(timeout),
  });
}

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
  const pull = probe ? req.query?.health === "choices" : req.body?.choice_changes !== undefined;
  const markets = probe ? req.query?.health === "markets" : req.body?.market_changes !== undefined;
  const prices = !probe && req.body?.price_changes !== undefined;
  const body = probe
    ? pull
      ? { access_code: "unpaired", since_rev: 0, choice_rev: 0, choice_changes: [] }
      : markets
        ? { access_code: "unpaired", market_changes: [] }
        : { access_code: "unpaired", since_rev: 0, changes: [] }
    : req.body;
  try {
    if (probe && req.query?.health === "alerts") {
      const url = endpoint.replace("/rest/v1/rpc/petal_sync", "/functions/v1/day-alerts");
      const check = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const ready = check.ok && (await check.json()).ready === true;
      return res.status(ready ? 200 : 503).json({ ready });
    }
    if (body?.alerts) {
      if (!["key","subscribe","unsubscribe"].includes(body.alerts)) return res.status(400).end();
      const answer = await alerts(body.alerts, body, body.details);
      return res.status(answer.status).json(await answer.json());
    }
    const { device_id, ...rpc } = body;
    if (pull) {
      if (rpc.changes !== undefined && (!Array.isArray(rpc.changes) || rpc.changes.length))
        return res.status(400).json({error:"Separate choice and receipt writes"});
      delete rpc.changes;
    }
    const response = await fetch(
      pull ? endpoint.replace("petal_sync", "petal_pull") : claiming
        ? endpoint.replace("petal_sync", "petal_claim")
        : markets
          ? endpoint.replace("petal_sync", "petal_markets")
          : prices
            ? endpoint.replace("petal_sync", "petal_prices")
            : endpoint,
      {
        method: "POST",
        headers: { apikey, "Content-Type": "application/json" },
        body: JSON.stringify(rpc),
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
    if (body.changes?.[0]?.dayAction && Number.isInteger(data.dayRev)) {
      // Delivery is best effort. A committed day must never look like a failed close.
      try {
        const sent = await alerts("send", body, { rev: data.dayRev }, 2600);
        if (!sent.ok) console.warn("Day alerts unavailable", sent.status);
      } catch { console.warn("Day alerts timed out"); }
    }
    return res.status(200).json(data);
  } catch {
    return res.status(503).json({ error: "Unavailable" });
  }
}
