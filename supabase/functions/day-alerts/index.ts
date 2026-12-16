import webpush from "npm:web-push@3.6.7";
const senders = new Set(["fcm.googleapis.com","updates.push.services.mozilla.com","web.push.apple.com","push.apple.com","push.services.mozilla.com","push.messaging.mozilla.com","push.hicloud.com"]);
function allowed(sub) {
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      (senders.has(u.hostname) || u.hostname.endsWith(".notify.windows.com") || u.hostname.endsWith(".push.apple.com")) &&
      /^[a-zA-Z0-9_-]{87}=?$/.test(sub.keys.p256dh) && /^[a-zA-Z0-9_-]{22}={0,2}$/.test(sub.keys.auth);
  } catch { return false; }
}
const reply = (data,status=200) => Response.json(data,{status,headers:{"cache-control":"no-store"}});
function encrypt(sub,event,keys) {
  return webpush.generateRequestDetails(sub,JSON.stringify(event),{
    TTL:14400,urgency:"high",vapidDetails:{subject:"https://the-petal-archive-app.vercel.app",...keys}
  });
}
Deno.serve(async req => {
  try {
    // Verify encryption with ephemeral keys only. Never send or read family data.
    if (req.method === "GET") {
      const keys = webpush.generateVAPIDKeys();
      const subscriber = webpush.generateVAPIDKeys();
      const probe = encrypt({
        endpoint:"https://fcm.googleapis.com/fcm/send/test",
        keys:{p256dh:subscriber.publicKey,auth:subscriber.privateKey.slice(0,22)}
      },{action:"close",date:"2000-01-01",rev:0},keys);
      return reply({ready:!!probe.body?.length});
    }
    if (req.method !== "POST") return reply({},405);
    const {access_code,mode,device_id="",details={}} = await req.json();
    if (!/^[a-f0-9]{32}$/.test(access_code) || !["key","subscribe","unsubscribe","send"].includes(mode)) return reply({},400);
    if (mode === "subscribe" && !allowed(details)) return reply({},400);
    const token = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resp = await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/petal_alerts",{
      method:"POST",headers:{"apikey":token,"Authorization":"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify({access_code,mode,device_id,details,initial_keys:mode==="key"?webpush.generateVAPIDKeys():null})
    });
    if (!resp.ok) return reply({},resp.status===403?403:500);
    const data = await resp.json();
    if (mode==="key") return reply({key:data.key});
    if (mode==="send" && data.event) {
      const sending = Promise.allSettled(data.targets.filter(allowed).map(async sub => {
        const {headers,body} = encrypt(sub,data.event,data.keys);
        const delivery = await fetch(sub.endpoint,{method:"POST",headers,body,redirect:"error",signal:AbortSignal.timeout(7000)});
        if (!delivery.ok) console.warn("Day push status",delivery.status);
      })).then(results => {
        if (results.some(r => r.status==="rejected")) console.warn("Day push delivery failed");
      });
      EdgeRuntime.waitUntil(sending);
    }
    return reply({ok:true});
  } catch { return reply({},500); }
});
