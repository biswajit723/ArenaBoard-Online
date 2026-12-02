// Supabase Edge Function "notify" — sends phone notifications (Web Push) to players.
// Triggered by Database Webhooks on: matches (insert, update), match_rooms (insert, update), announcements (insert), yt_weekly (insert).
// Secrets needed (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:you@gmail.com)
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com",
  Deno.env.get("VAPID_PUBLIC_KEY"),
  Deno.env.get("VAPID_PRIVATE_KEY"),
);

const when = (iso) => new Date(iso).toLocaleString("en-IN", {
  timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
});
const modeName = (m) => (m === "solo" ? "Solo" : m === "duo" ? "Duo" : "Squad");

async function settings() {
  const { data } = await sb.from("app_settings").select("reveal_min, config").eq("id", 1).single();
  return data || { reveal_min: 10, config: {} };
}

async function playersInMatch(matchId) {
  const { data: entries } = await sb.from("match_entries").select("player_id, team_id").eq("match_id", matchId);
  const ids = new Set();
  const teams = [];
  for (const e of entries || []) {
    if (e.player_id) ids.add(e.player_id);
    if (e.team_id) teams.push(e.team_id);
  }
  if (teams.length) {
    const { data: members } = await sb.from("profiles").select("id").in("team_id", teams);
    for (const m of members || []) ids.add(m.id);
  }
  return [...ids];
}

async function buildMessage(p) {
  const type = p.type, table = p.table, r = p.record || {}, o = p.old_record || null;
  const st = await settings();
  const brand = (st.config && st.config.name) || "JIT ESPORTS";
  if (table === "matches" && type === "INSERT" && !r.tournament_id && !r.challenge) {
    return { all: true, title: "🔥 New match: " + r.title, body: modeName(r.mode) + " · " + r.map + " · " + when(r.start_at) + " — join free!", url: "./#matches" };
  }
  if (table === "matches" && type === "UPDATE" && o && o.status !== "completed" && r.status === "completed") {
    return { match: r.id, title: "🏆 Results are out: " + r.title, body: "See your points and vote for the MVP.", url: "./#matches" };
  }
  if (table === "match_rooms" && r.room_id && (type === "INSERT" || (o && o.room_id !== r.room_id))) {
    const { data: m } = await sb.from("matches").select("title, start_at, status").eq("id", r.match_id).single();
    if (!m || m.status !== "scheduled") return null;
    const opens = new Date(new Date(m.start_at).getTime() - (st.reveal_min || 10) * 60000).toISOString();
    return { match: r.match_id, title: "🔑 Room ready: " + m.title, body: "Room ID shows in the app from " + when(opens) + ". Be ready!", url: "./#home" };
  }
  // every Monday (pg_cron adds a yt_weekly row): people who used YouTube Studio in the last 30 days + admins
  if (table === "yt_weekly" && type === "INSERT") {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data: used } = await sb.from("yt_uses").select("user_id").gte("used_at", since).limit(5000);
    const { data: admins } = await sb.from("profiles").select("id").eq("role", "admin");
    const users = [...new Set([...(used || []).map((x) => x.user_id), ...(admins || []).map((x) => x.id)])];
    if (!users.length) return null;
    return { users, title: "📊 Your weekly YouTube report", body: "See how your videos and reels did this week, and what to post next.", url: "./#yt_rep" };
  }
  if (table === "announcements" && type === "INSERT") {
    return { all: true, title: "📣 " + brand, body: String(r.text || "").slice(0, 180), url: "./#home" };
  }
  return null;
}

Deno.serve(async (req) => {
  try {
    const msg = await buildMessage(await req.json());
    if (!msg) return new Response("skip");
    let q = sb.from("push_subs").select("endpoint, p256dh, auth, player_id").limit(5000);
    if (msg.users) q = q.in("player_id", msg.users);
    if (msg.match) {
      const ids = await playersInMatch(msg.match);
      if (!ids.length) return new Response("nobody");
      q = q.in("player_id", ids);
    }
    const { data: subs } = await q;
    const payload = JSON.stringify({ title: msg.title, body: msg.body, url: msg.url });
    let sent = 0, gone = 0;
    await Promise.allSettled((subs || []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
        sent++;
      } catch (e) {
        if (e && (e.statusCode === 404 || e.statusCode === 410)) {
          gone++;
          await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
        }
      }
    }));
    return new Response(JSON.stringify({ sent, gone }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response("error: " + String(e), { status: 500 });
  }
});
