// Supabase Edge Function "social" — auto-posts tournament banners to your own channels.
// Triggered by a Database Webhook on: social_queue (INSERT).
// It reads the row again from the database (so only rows an admin created can be posted),
// then posts the banner + caption to every platform that has its secrets set.
//
// Secrets (Edge Functions → Secrets). Set only the ones you use:
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID      e.g. @jitesports  (bot must be admin of the channel)
//   DISCORD_WEBHOOK_URL                        Server settings → Integrations → Webhooks → Copy URL
//   FB_PAGE_ID, FB_PAGE_TOKEN                  Facebook Page id + Page access token
//   IG_USER_ID                                 Instagram professional account id (uses FB_PAGE_TOKEN)
//   GRAPH_VERSION                              optional, default v25.0
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const env = (k: string) => (Deno.env.get(k) || "").trim();
const GV = env("GRAPH_VERSION") || "v25.0";
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

type Row = { id: string; kind: string; image_url: string; caption: string; short: string; link: string };

async function readJson(r: Response) {
  const txt = await r.text();
  try { return JSON.parse(txt); } catch { return { raw: txt.slice(0, 300) }; }
}

async function telegram(row: Row) {
  const token = env("TELEGRAM_BOT_TOKEN"), chat = env("TELEGRAM_CHAT_ID");
  if (!token || !chat) return null;
  const body: Record<string, unknown> = { chat_id: chat, photo: row.image_url, caption: cut(row.short || row.caption, 1024) };
  if (row.link) body.reply_markup = { inline_keyboard: [[{ text: "✅ Register free", url: row.link }]] };
  const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await readJson(r);
  if (!j.ok) throw new Error(j.description || "telegram error " + r.status);
  return { id: j.result?.message_id };
}

async function discord(row: Row) {
  const url = env("DISCORD_WEBHOOK_URL");
  if (!url) return null;
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "wait=true", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: cut(row.short || row.caption, 1900),
      embeds: [{ image: { url: row.image_url }, ...(row.link ? { url: row.link, title: "Register free" } : {}) }],
      allowed_mentions: { parse: [] },
    }),
  });
  if (!r.ok) throw new Error("discord " + r.status + " " + JSON.stringify(await readJson(r)).slice(0, 200));
  const j = await readJson(r);
  return { id: j.id };
}

async function graph(path: string, params: Record<string, string>) {
  const r = await fetch(`https://graph.facebook.com/${GV}/${path}`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  const j = await readJson(r);
  if (j.error) throw new Error(j.error.message || "graph error");
  return j;
}

async function facebook(row: Row) {
  const page = env("FB_PAGE_ID"), token = env("FB_PAGE_TOKEN");
  if (!page || !token) return null;
  const msg = (row.short || row.caption).includes(row.link) || !row.link ? (row.short || row.caption) : (row.short || row.caption) + "\n" + row.link;
  const j = await graph(`${page}/photos`, { url: row.image_url, message: cut(msg, 5000), published: "true", access_token: token });
  return { id: j.post_id || j.id };
}

async function instagram(row: Row) {
  const ig = env("IG_USER_ID"), token = env("FB_PAGE_TOKEN");
  if (!ig || !token) return null;
  const c = await graph(`${ig}/media`, { image_url: row.image_url, caption: cut(row.caption || row.short, 2200), access_token: token });
  // wait until Instagram has fetched the image
  for (let i = 0; i < 6; i++) {
    const s = await fetch(`https://graph.facebook.com/${GV}/${c.id}?fields=status_code&access_token=${encodeURIComponent(token)}`).then(readJson);
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("instagram could not read the image");
    await new Promise((res) => setTimeout(res, 1500));
  }
  const p = await graph(`${ig}/media_publish`, { creation_id: c.id, access_token: token });
  return { id: p.id };
}

const PLATFORMS: Record<string, (r: Row) => Promise<unknown>> = { telegram, discord, facebook, instagram };

Deno.serve(async (req) => {
  try {
    const p = await req.json().catch(() => ({}));
    const id = p?.record?.id || p?.id;
    if (!id) return new Response("skip");
    // claim the row once (protects against duplicate webhook calls and forged payloads)
    const { data: row } = await sb.from("social_queue").update({ status: "sending" })
      .eq("id", id).eq("status", "queued").select().maybeSingle();
    if (!row) return new Response("already handled");

    const result: Record<string, unknown> = {};
    let ok = 0, bad = 0;
    // all platforms at the same time, so the whole post finishes fast
    await Promise.all(Object.entries(PLATFORMS).map(async ([name, fn]) => {
      try {
        const r = await fn(row as Row);
        if (r === null) return; // not configured
        result[name] = { ok: true, ...(r as object) };
        ok++;
      } catch (e) {
        result[name] = { ok: false, error: cut(String((e as Error)?.message || e), 300) };
        bad++;
      }
    }));
    if (!ok && !bad) result.note = "No platform is set up yet. Add secrets in Edge Functions → Secrets.";
    const status = ok && !bad ? "done" : ok ? "partial" : "failed";
    await sb.from("social_queue").update({ status, result }).eq("id", id);
    return new Response(JSON.stringify({ status, result }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response("error: " + String(e), { status: 500 });
  }
});
