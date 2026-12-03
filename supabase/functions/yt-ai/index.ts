// Supabase Edge Function "yt-ai" — YouTube Studio for JIT ESPORTS.
// Watches a YouTube video (public link) or an uploaded video with Google Gemini and
// suggests titles, description, tags, chapters and thumbnail ideas.
//
// Secrets (Edge Functions → Secrets):
//   GEMINI_API_KEY   from https://aistudio.google.com/apikey  (free)
//   GEMINI_MODEL     optional, e.g. gemini-3.6-flash  (if not set, the function tries a few free models)
//   YT_API_KEY       optional: YouTube Data API key → "Find top thumbnails" for your topic
//   (full posters are made FREE with Cloudflare's Phoenix model when CF_ACCOUNT_ID + CF_API_TOKEN are set)
//   GEMINI_IMAGE_KEY optional: a SEPARATE Gemini key from a project with billing ON, only for posters
//                    (so your free key for analysis stays free).
//   GEMINI_IMAGE_MODEL optional: full AI posters with Gemini image ("Nano Banana"). Needs billing ON for the Gemini key
//                    (about ₹1.5 per poster). Without billing the app makes its own 3D poster instead.
//   CF_ACCOUNT_ID, CF_API_TOKEN   optional: Cloudflare Workers AI (free 10,000 neurons/day) → AI thumbnail pictures
//                    with your own photo. Without them a free public image service is used (no photo).
// SUPABASE_URL and SUPABASE_ANON_KEY are given to every Edge Function automatically.
// Keep "Verify JWT" ON: only logged-in app users can call this.

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;

const env = (k: string) => (Deno.env.get(k) || "").trim();
const GEM = "https://generativelanguage.googleapis.com";
// Google wants every piece (except the last) to be a multiple of its "chunk granularity" (usually 8 MB)
const CHUNK = 8 * 1024 * 1024, MAX_PIECE = 32 * 1024 * 1024; // the app grows pieces 8 → 16 → 32 MB when the network allows
const GB = 1024 * 1024 * 1024, FREE_MAX = 2 * GB, MAX_FILE = 20 * GB; // Gemini Files API: 2 GB on a free key, 20 GB on a paid key
export function pieceSize(gran: number): number {
  const g = gran > 0 && gran <= MAX_PIECE ? gran : 256 * 1024;
  return Math.max(1, Math.floor(CHUNK / g)) * g;
}

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-up-url, x-up-off, x-up-final, x-up-seq, x-up-size, x-up-mime",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const fail = (msg: string, status = 400) => json({ error: msg }, status);

function models(): string[] {
  const m = env("GEMINI_MODEL");
  const list = ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-2.5-flash"];
  return m ? [m, ...list.filter((x) => x !== m)] : list;
}

// ---------- Supabase calls with the user's own login ----------
async function sbRpc(auth: string, fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const txt = await r.text();
  let j: any = null;
  try { j = txt ? JSON.parse(txt) : null; } catch { j = txt; }
  if (!r.ok) throw new Error((j && (j.message || j.error)) || "database error " + r.status);
  return j;
}


// ---------- no money anywhere (the app is free) ----------
export const MONEY = /(₹|\$\s?\d|\brs\.?\s?\d|\binr\b|rupee|rupay|\bcash\b|real money|\bmoney\b|paisa|paise|withdraw|wallet|my balance|balance\s*[:₹\d]|refer\s*(&|and)?\s*earn|\bearn(ing|ings)?\s+(money|cash|₹|rs|\d|daily|real|paisa|online)|kamao|kamai|\bpaytm\b|\bupi\b|\bbet(ting)?\b|\bgambl|prize ?pool|\bwin(ning)?\s+(rs|₹|\d+\s?(k|rs|rupees?))|\d+\s?(rs|rupees?)\b|per kill \d)/i;
export function noMoney(x: string) { return !MONEY.test(String(x || "")); }

// ---------- helpers ----------
export function ytId(u: string): string {
  const s = String(u || "").trim();
  const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}
const LANGS: Record<string, string> = {
  hinglish: "Hinglish (Hindi written in English letters, mixed with English words, like Indian gaming YouTubers write)",
  hindi: "Hindi in Devanagari script (keep game words like Booyah, rank, clutch in English)",
  bengali: "Bengali in Bangla script (keep game words in English)",
  english: "simple Indian English",
};

export function buildPrompt(o: { lang: string; channel: string; title: string; game: string; note: string; short: boolean; ytTitle?: boolean; app?: string; yt?: string; market?: { suggest: string[]; top: string[]; tags: string[] }; chan?: Chan | null }) {
  const ch = o.chan;
  const mk = o.market || { suggest: [], top: [], tags: [] };
  const lang = LANGS[o.lang] || LANGS.hinglish;
  return `You are a top YouTube growth expert for Indian gaming channels (mainly Free Fire, BGMI and mobile games).
Watch the WHOLE video from start to end before writing. First write "facts": what you really saw or heard, each with its mm:ss time. Every title, description line, tag and thumbnail text must come ONLY from these facts. Look at: the game and mode (BR / CS / Lone Wolf / Clash Squad / ranked / custom), map, guns and characters used, kill count / results shown on screen, any text on screen, what the creator says (voice), the best moments and the mood.
ACCURACY FIRST: write only what you can actually see or hear. If something is not clear (like the exact kill count or rank), do not guess a number - describe it without the number. Wrong facts make viewers leave and hurt the video.
THE VIDEO ITSELF IS THE ONLY SOURCE OF TRUTH. In "video_length" write the exact length of the video you watched (m:ss). Everything below (titles, game, channel data, links) is only a hint and may be about something else. If a hint does not match what you see and hear, ignore that hint.
If you cannot open or watch the video, do not invent anything: return only {"error":"cannot_watch"}.
${o.title ? (o.ytTitle ? `This video's title on YouTube (written by its uploader, maybe another creator): "${o.title}".` : `The creator's working title: "${o.title}".`) : ""}
${o.game ? `Game hint from the app user (may be wrong, trust the video): ${o.game}.` : ""}
${o.note ? `Creator's note: ${o.note}` : ""}
${o.short ? "This is a YouTube Short (vertical, under 3 minutes)." : ""}
App user's channel name: ${o.channel || "the channel"} (only for the links/sign-off; the video may be from another creator).

${mk.suggest.length ? `REAL YouTube search suggestions people type right now (India): ${mk.suggest.slice(0, 40).join(" | ")}` : ""}
${mk.top.length ? `Titles of the most viewed recent similar videos (for style only, never copy): ${mk.top.slice(0, 10).join(" | ")}` : ""}
${mk.tags.length ? `Tags used by those top videos: ${mk.tags.slice(0, 40).join(", ")}` : ""}
${ch ? chanText(ch) : ""}

Write everything for the viewer in ${lang}.
YouTube algorithm rules (follow all):
- The algorithm ranks on click-through rate + watch time + search match. So the title and the first 2 description lines must contain the exact phrase people search (main keyword) AND match what the video really shows, so viewers stay.
- Pick the main keyword from the REAL search suggestions above when one fits this video; put it near the start of every title.
- Title formula: keyword + specific result/moment + curiosity (e.g. a question, a challenge, a surprising result). Under 60 characters is best (max 70). Sentence case, at most 1-2 CAPS words, at most 1 emoji.
- Titles must be truthful (no fake "hack", "free diamonds", "100 kills" unless it really happens) - misleading titles are punished by YouTube.
- Order titles from best to worst; titles[0] is the one most likely to get views.
- "main_keyword" is the ONE search phrase (2-5 words) this video should rank for: prefer an exact phrase from the REAL search suggestions that truly matches the video.
- Numbers (kills, rank, level, damage, time) may be used in a title ONLY if the same number is in "facts". If you are not sure, leave the number out.
- Tags that already worked for the top videos above are good ONLY if they match this video.${ch ? `
- The APP USER'S CHANNEL DATA above is about their own other videos, NOT this video. Use it only for title style and search words, and only when it is the same game and the same kind of content as this video. Never take a topic, game, event or app from it.` : ""}
Rules:
- NO MONEY: the app is 100% free with no real money. Never show or write money, cash, coins, currency symbols (₹ $), prize amounts, wallets, balances, withdraw, earn, betting or payment apps. Do not promise earnings anywhere (titles, description, tags, thumbnail ideas).
- Be honest: only say what really happens in the video. No fake claims, no clickbait lies, no other creators' names unless they really appear.
- Titles: 5 options, each under 70 characters, curiosity + main keyword at the start, at most 1 emoji, no ALL CAPS sentences.
- Description: first 2 lines (shown in search) are a hook with the main keyword and 1-2 related search phrases written naturally (no keyword stuffing); then a short summary; then chapters (only if the video is longer than 2 minutes, first chapter at 00:00); then a call to like, subscribe and join the channel's free tournaments${o.app ? ` with this exact link on its own line: ${o.app}` : ""}${o.yt ? ` and the channel link: ${o.yt}` : ""}; then 3 to 5 hashtags on the last line. Never invent any other link.
- Tags: 20 to 30 search phrases people really type, ordered most important first: the main keyword first, then the exact phrases from the REAL search suggestions that fit this video, then long-tail phrases (game + mode + map/gun/character), then a few broad ones; English + Hinglish; total under 450 characters; no hashtags, no "#", no channel names of others, nothing unrelated to the video.
- Thumbnail ideas: 3 different ideas. "text" is 2 to 4 BIG words (max 22 characters). "frame" is the mm:ss time of the most exciting frame to use as background.
- best_moments: up to 5 moments with mm:ss and why they are good (for Shorts clips).
- scores are 1 to 10. tips are short, practical things to do better next time.
Return only JSON with this shape:
{"video_length":"m:ss","facts":[{"t":"00:00","what":""}],"main_keyword":"","summary":"","game":"","video_type":"","titles":[""],"description":"","tags":[""],"hashtags":[""],"chapters":[{"t":"00:00","label":""}],"thumbnail":[{"text":"","sub":"","frame":"00:00","emotion":"","colors":""}],"best_moments":[{"t":"00:00","why":""}],"scores":{"hook":0,"seo":0,"thumbnail_potential":0},"tips":[""]}`;
}

// a number in a title must really be in what the AI saw (no made-up "25 kills")
export function numbersTrue(t: string, proof: string): boolean {
  if (!proof.trim()) return true;
  const nums = String(t).match(/\d+/g) || [];
  return nums.every((n) => n.length === 4 || new RegExp("(^|\\D)" + n + "(\\D|$)").test(proof));
}
// keep only true titles; if none is left, keep them without the unproven numbers
export function pickTitles(ts: string[], proof: string): string[] {
  const ok = ts.filter((t) => numbersTrue(t, proof));
  if (ok.length) return ok.slice(0, 6);
  return ts.map((t) => t.replace(/\b\d+\b(?=\s*(kills?|vs|rank|level|damage|headshots?)\b)\s*/gi, "").replace(/\s{2,}/g, " ").trim()).filter((t) => t && numbersTrue(t, proof)).slice(0, 6);
}
// ---------- the channel's own YouTube Analytics (sent by the app, never saved) ----------
export type ChanVid = { title: string; tags: string[]; views: number; perDay: number; avp: number };
export type Chan = { search: { q: string; views: number }[]; best: ChanVid[]; weak: ChanVid[] };
export function cleanChan(c: any): Chan | null {
  if (!c || typeof c !== "object") return null;
  const n = (x: any) => Math.max(0, Math.min(1e10, Math.round(+x || 0)));
  const str = (x: any, m: number) => String(x ?? "").replace(/[<>`]/g, "").replace(/\s+/g, " ").trim().slice(0, m);
  const vid = (v: any): ChanVid | null => {
    const title = str(v?.title, 100);
    if (!title || !noMoney(title)) return null;
    const tags = (Array.isArray(v?.tags) ? v.tags : []).map((t: any) => str(t, 60).toLowerCase()).filter((t: string) => t && noMoney(t)).slice(0, 15);
    return { title, tags, views: n(v?.views), perDay: n(v?.perDay), avp: Math.max(0, Math.min(100, Math.round(+v?.avp || 0))) };
  };
  const search = (Array.isArray(c.search) ? c.search : []).map((x: any) => ({ q: str(x?.q, 80).toLowerCase(), views: n(x?.views) })).filter((x: any) => x.q && noMoney(x.q)).slice(0, 25);
  const best = (Array.isArray(c.best) ? c.best : []).map(vid).filter(Boolean).slice(0, 6) as ChanVid[];
  const weak = (Array.isArray(c.weak) ? c.weak : []).map(vid).filter(Boolean).slice(0, 4) as ChanVid[];
  if (!search.length && !best.length) return null;
  return { search, best, weak };
}
export function chanText(c: Chan): string {
  // (described to the AI as the app user's OTHER videos, only for style)
  const v = (x: ChanVid) => `"${x.title}" (${x.views} views, ${x.perDay}/day, ${x.avp}% watched${x.tags.length ? `, tags: ${x.tags.slice(0, 8).join(", ")}` : ""})`;
  return `APP USER'S CHANNEL DATA (their OTHER videos, from YouTube Analytics, last 90 days; style hints only, not about this video):
${c.search.length ? `- Search terms that brought viewers to this channel: ${c.search.map((x) => `${x.q} (${x.views})`).join(" | ")}` : ""}
${c.best.length ? `- Best videos (learn from these): ${c.best.map(v).join(" ; ")}` : ""}
${c.weak.length ? `- Weak videos (do not repeat their patterns): ${c.weak.map(v).join(" ; ")}` : ""}`;
}
export function clean(r: any) {
  const arr = (x: any) => (Array.isArray(x) ? x : []);
  const s = (x: any, n: number) => String(x ?? "").slice(0, n);
  const tags: string[] = [];
  let total = 0;
  for (const t of arr(r.tags)) {
    const v = s(t, 100).replace(/[#<>]/g, "").trim();
    if (!v || !noMoney(v) || tags.some((x) => x.toLowerCase() === v.toLowerCase())) continue;
    if (total + v.length + 1 > 480) break;
    tags.push(v); total += v.length + 1;
  }
  const facts = arr(r.facts).map((f: any) => ({ t: s(f?.t, 8), what: s(f?.what, 200) })).filter((f: any) => f.what).slice(0, 30);
  const proof = (facts.map((f: any) => f.what).join(" ") + " " + s(r.summary, 1200)).toLowerCase();
  return {
    facts, main_keyword: s(r.main_keyword, 80).replace(/[#<>]/g, "").trim(),
    video_length: s(r.video_length, 12),
    summary: s(r.summary, 1200), game: s(r.game, 60), video_type: s(r.video_type, 60),
    titles: pickTitles(arr(r.titles).map((t: any) => s(t, 100)).filter((t: string) => t && noMoney(t)), proof),
    description: s(r.description, 4800).split("\n").filter(noMoney).join("\n"),
    tags,
    hashtags: arr(r.hashtags).map((t: any) => "#" + s(t, 40).replace(/^#+/, "").replace(/\s+/g, "")).filter((t: string) => t.length > 1).slice(0, 6),
    chapters: arr(r.chapters).map((c: any) => ({ t: s(c?.t, 8), label: s(c?.label, 80) })).filter((c: any) => c.t && c.label).slice(0, 20),
    thumbnail: arr(r.thumbnail).map((c: any) => ({ text: s(c?.text, 30), sub: s(c?.sub, 40), frame: s(c?.frame, 8), emotion: s(c?.emotion, 40), colors: s(c?.colors, 40) })).filter((c: any) => c.text && noMoney(c.text + " " + c.sub) && numbersTrue(c.text + " " + c.sub, proof)).slice(0, 4),
    best_moments: arr(r.best_moments).map((c: any) => ({ t: s(c?.t, 8), why: s(c?.why, 160) })).slice(0, 6),
    scores: { hook: +r?.scores?.hook || 0, seo: +r?.scores?.seo || 0, thumbnail_potential: +r?.scores?.thumbnail_potential || 0 },
    tips: arr(r.tips).map((t: any) => s(t, 200)).filter(Boolean).slice(0, 6),
    fixes: arr(r.fixes).map((t: any) => s(t, 160)).filter((t: string) => t && noMoney(t)).slice(0, 8),
  };
}

function parseJson(txt: string) {
  const t = String(txt || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try { return JSON.parse(t); } catch { /* fall through */ }
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
  throw new Error("AI answer was not readable, try again");
}

// fast thinking: enough to watch carefully, not so much that it is slow
export function thinkCfg(model: string): Record<string, unknown> | null {
  if (/gemini-3/.test(model)) return { thinkingLevel: "low" };
  if (/2\.5-flash/.test(model)) return { thinkingBudget: 1024 };
  return null;
}
export function genCfg(model: string, short: boolean, think: boolean) {
  const g: Record<string, unknown> = { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 8192,
    // Shorts: sharper frames so on-screen text / kill counts are read correctly; long videos: low so it stays fast
    mediaResolution: short ? "MEDIA_RESOLUTION_MEDIUM" : "MEDIA_RESOLUTION_LOW" };
  const tc = think ? thinkCfg(model) : null;
  if (tc) g.thinkingConfig = tc;
  return g;
}

// long videos: look at fewer pictures per second (the sound is still heard in full) so the AI answers in time
export function withFps(part: Record<string, unknown>, sec: number, frames: number): Record<string, unknown> {
  if (!part.fileData || !(sec > frames)) return part;
  const fps = Math.max(0.05, Math.min(1, Math.round((frames / sec) * 1000) / 1000));
  return { ...part, videoMetadata: { ...((part.videoMetadata as Record<string, unknown>) || {}), fps } };
}
function noFps(part: Record<string, unknown>): Record<string, unknown> {
  const vm = { ...((part.videoMetadata as Record<string, unknown>) || {}) };
  delete vm.fps;
  const p = { ...part };
  if (Object.keys(vm).length) p.videoMetadata = vm; else delete p.videoMetadata;
  return p;
}
async function gemini(part: Record<string, unknown>, prompt: string, short = false, signal?: AbortSignal, truth?: Truth, parse?: (txt: string) => any) {
  const key = env("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY secret is not set");
  let last = "", busy = false, retries = 0;
  for (const model of models()) {
    let think = true, tries = 0, r: Response, j: any;
    for (;;) {
      const body = { contents: [{ role: "user", parts: [part, { text: prompt }] }], generationConfig: genCfg(model, short, think) };
      r = await fetch(`${GEM}/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
      });
      j = await r.json().catch(() => ({}));
      // an older model may not know the thinking setting: ask again without it
      if (!r.ok && think && r.status === 400 && /think/i.test(String(j.error?.message || ""))) { think = false; continue; }
      // a model that does not take a lower picture rate: ask again with the normal rate
      if (!r.ok && r.status === 400 && (part.videoMetadata as any)?.fps && /fps|video_?metadata|frame/i.test(String(j.error?.message || ""))) { part = noFps(part); continue; }
      // Google busy for a moment ("high demand", 503): wait a little and ask the same model once more
      if (!r.ok && isBusy(r.status, String(j.error?.message || "")) && ++tries <= BUSY_RETRIES) { retries++; await sleepFor(BUSY_WAIT_MS * tries, signal); continue; }
      break;
    }
    if (r.ok) {
      const txt = (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
      if (part.fileData && !sawMedia(j.usageMetadata)) { last = NOT_WATCHED; continue; }   // answered from text only → do not trust it
      if (/"error"\s*:\s*"cannot_watch"/.test(txt)) { last = NOT_WATCHED; continue; }
      if (!txt) { last = j.promptFeedback?.blockReason ? "Video was blocked by AI safety (" + j.promptFeedback.blockReason + ")" : "AI gave an empty answer"; continue; }
      const data: any = parse ? parse(txt) : clean(parseJson(txt));
      if (data == null) { last = "AI gave an unusable answer"; continue; }
      if (truth && !parse && !matchesVideo(data, truth)) { last = NOT_WATCHED; continue; }   // answer is about another video → try the next model
      return { model, data, retries };
    }
    const msg = String(j.error?.message || r.status);
    last = msg;
    // try the next model when this one is missing, out of free quota, or still busy
    if (isBusy(r.status, msg)) { busy = true; continue; }
    if (r.status === 404 || r.status === 429 || /not found|not supported|quota|exhausted/i.test(msg)) continue;
    break;
  }
  if (last === NOT_WATCHED) throw new Error(NOT_WATCHED);
  if (/private|unlisted|not.*public|permission/i.test(last)) throw new Error("Video must be PUBLIC on YouTube. For unlisted/private videos use Upload instead.");
  if (/quota|exhausted|429/i.test(last)) throw new Error(busy ? "Google AI is very busy right now. Please try again in a few minutes." : "Free AI limit reached for today. Try again tomorrow.");
  if (busy || isBusy(0, last)) throw new Error("Google AI is very busy right now. Please try again in a few minutes (this did not use your daily limit).");
  throw new Error(last.slice(0, 250) || "AI error");
}
export const BUSY_RETRIES = 2, BUSY_WAIT_MS = 4000;
// ---------- is the answer really about THIS video? ----------
export type Truth = { sec: number; game: string };
export function toSec(t: unknown): number {
  if (typeof t === "number") return isFinite(t) && t > 0 ? t : 0;
  const x = String(t ?? "").trim().replace(/s$/i, "");
  if (/^\d+(\.\d+)?$/.test(x)) return +x;                       // plain seconds: "130" / "130.5"
  const m = x.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,]\d+)?$/);   // "2:10", "02:10.5", "1:02:03"
  if (!m) return 0;
  return (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]);
}
export function isoSec(d: string): number {
  const m = String(d || "").match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  return m ? (+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0)) : 0;
}
export function matchesVideo(d: any, tr: Truth): boolean {
  if (tr.sec > 0) {
    const said = toSec(d.video_length);
    if (said > 0 && Math.abs(said - tr.sec) > Math.max(10, tr.sec * 0.2)) return false;   // AI "watched" a video of another length
    const times = [...(d.facts || []), ...(d.chapters || []), ...(d.best_moments || [])].map((x: any) => toSec(x?.t)).filter((x: number) => x > 0);
    if (times.length && Math.max(...times) > tr.sec + 10) return false;                    // moments after the video ends
  }
  if (tr.game) {
    const g = gameIn([d.game, d.summary, ...(d.facts || []).map((f: any) => f.what)].join(" "));
    if (g && g !== tr.game && !(g === "PUBG Mobile" && tr.game === "BGMI") && !(g === "BGMI" && tr.game === "PUBG Mobile")) return false;
  }
  return true;
}
// real length/title/tags of a public YouTube video (needs YT_API_KEY; without it only the oEmbed title is used)
async function ytInfo(id: string): Promise<{ sec: number; title: string; tags: string[] } | null> {
  const key = env("YT_API_KEY");
  if (!key) return null;
  try {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails&id=${id}&key=${key}`, { signal: AbortSignal.timeout(4000) });
    const v = ((await r.json()).items || [])[0];
    if (!v) return null;
    return { sec: isoSec(v.contentDetails?.duration), title: String(v.snippet?.title || ""), tags: (v.snippet?.tags || []).map((t: any) => String(t)) };
  } catch { return null; }
}
export const TOO_LONG = "Google AI was too slow this time (it is often busy). Please try again in a few minutes, or choose ⚡ Fast. (This did not use your daily limit.)";
export const NOT_WATCHED = "The AI could not open this video, so nothing was made up. Try again in a minute, or use Upload video. (This did not use your daily limit.)";
// Gemini lists what it received: a real watch has VIDEO (or AUDIO) tokens, not only TEXT
export function sawMedia(u: any): boolean {
  const d = u?.promptTokensDetails;
  if (!Array.isArray(d) || !d.length) return true;   // not reported: cannot tell, do not block
  return d.some((x: any) => /VIDEO|AUDIO|IMAGE/i.test(String(x?.modality || "")) && (+x?.tokenCount || 0) > 0);
}
const GAMES: [RegExp, string][] = [[/\bbgmi\b|battlegrounds mobile/i, "BGMI"], [/\bpubg\b/i, "PUBG Mobile"], [/free ?fire|\bff\b/i, "Free Fire"], [/\bcod\b|call of duty/i, "Call of Duty Mobile"], [/valorant/i, "Valorant"], [/minecraft/i, "Minecraft"], [/\bgta\b/i, "GTA"]];
export function gameIn(t: string): string { for (const [re, g] of GAMES) if (re.test(t || "")) return g; return ""; }
export function isBusy(status: number, msg: string): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504 || /high demand|overloaded|unavailable|try again later|temporarily/i.test(msg);
}
function sleepFor(ms: number, signal?: AbortSignal) {
  return new Promise<void>((ok, no) => {
    const t = setTimeout(ok, ms);
    signal?.addEventListener("abort", () => { clearTimeout(t); no(new Error("aborted")); }, { once: true });
  });
}

// ---------- upload helpers ----------
async function upQuery(url: string) {
  const r = await fetch(url, { method: "POST", headers: { "X-Goog-Upload-Command": "query", "Content-Length": "0" } });
  const h = r.headers.get("x-goog-upload-size-received");
  const status = r.headers.get("x-goog-upload-status") || "";
  // a finished upload answers with the file itself (needed when the phone sent the last piece straight to Google)
  let file: any = null;
  if (status === "final") { const j: any = await r.json().catch(() => null); if (j?.file?.name) file = { name: j.file.name, uri: j.file.uri, mime: j.file.mimeType, state: j.file.state }; }
  else await r.body?.cancel().catch(() => {});
  // -1 = Google did not say how much it has (then the app sends one piece at a time)
  return { status, received: h != null && h !== "" && !isNaN(Number(h)) ? Number(h) : -1, file };
}
export const TURN_WAIT_MS = 40000;
// wait until Google has every byte before this piece ("go"), or already has this piece ("done")
export async function waitTurn(url: string, off: number, len: number, maxMs = TURN_WAIT_MS): Promise<string> {
  const end = Date.now() + maxMs;
  let pause = 150;
  while (Date.now() < end) {
    const q = await upQuery(url).catch(() => null);
    if (q) {
      if (q.received < 0) return "noquery";
      if (q.received === off) return "go";
      if (q.received >= off + len) return "done";
      if (q.received > off) return "out of order";
      if (q.status === "final" || q.status === "cancelled") return "upload closed";
    }
    await new Promise((r) => setTimeout(r, pause));
    pause = Math.min(600, pause + 75);
  }
  return "the piece before it did not arrive";
}

// ---------- 2nd pass: the AI watches again and checks its own answer ----------
export function verifyPrompt(first: any, lang: string): string {
  const d = { video_length: first.video_length, facts: first.facts, main_keyword: first.main_keyword, summary: first.summary, game: first.game, video_type: first.video_type, titles: first.titles, description: first.description, tags: first.tags, hashtags: first.hashtags, chapters: first.chapters, thumbnail: first.thumbnail, best_moments: first.best_moments, scores: first.scores, tips: first.tips };
  return `You are a strict fact checker for YouTube video metadata. Watch the WHOLE video again from start to end.
Below is a draft written for this video. Check EVERY claim against what is really seen or heard: game, mode, map, guns, characters, kill counts, ranks, results, on-screen text, chapter times and moment times.
- Fix or remove anything that is wrong or not clearly visible/audible. Never add a number you cannot clearly see.
- Keep everything that is correct, and keep the same language (${LANGS[lang] || LANGS.hinglish}) and the same style, links and hashtags.
- Keep the YouTube SEO strength: the main keyword stays at the start of the titles and first in the tags, titles stay under 70 characters, no money, cash, coins or currency anywhere.
- In "fixes" list each change you made in a few words (empty list if all was correct).
Return only JSON with exactly the same shape as the draft plus "fixes":[""].
DRAFT:
${JSON.stringify(d)}`;
}
export function mergeChecked(first: any, chk: any) {
  const out = { ...first };
  for (const k of ["facts", "summary", "game", "video_type", "description", "hashtags", "chapters", "best_moments", "tips"]) {
    const v = chk[k];
    if (Array.isArray(v) ? v.length : v) out[k] = v;
  }
  if (chk.titles?.length) out.titles = chk.titles;
  if (chk.tags?.length >= 5) out.tags = chk.tags;
  if (chk.thumbnail?.length) out.thumbnail = chk.thumbnail;
  if (chk.main_keyword) out.main_keyword = chk.main_keyword;
  const proof = ((out.facts || []).map((f: any) => f.what).join(" ") + " " + (out.summary || "")).toLowerCase();
  const tt = pickTitles(out.titles || [], proof);
  out.titles = tt.length ? tt : first.titles;
  out.thumbnail = (out.thumbnail || []).filter((c: any) => numbersTrue(c.text + " " + (c.sub || ""), proof));
  out.fixes = chk.fixes || [];
  out.checked = true;
  return out;
}

// ---------- REELS: best 30/45/60 s moments of a video (long videos in parts, all parts at the same time) ----------
export const PART_SEC = 900, MAX_PARTS = 8, PART_FRAMES = 450, PARTS_PER_RUN = 2;
export type Sub = { t: number; text: string };
export type Box = { x: number; y: number; w: number; h: number };
export type Clip = { s: number; e: number; hook: string; title: string; caption: string; why: string; score: number; subs: Sub[]; focus: { t: number; x: number }[]; cam: Box | null; cta: string; peaks: number[]; skip: { s: number; e: number }[] };
export function splitParts(total: number): { off: number; len: number }[] {
  if (!(total > 0)) return [{ off: 0, len: 0 }];
  const n = Math.min(MAX_PARTS, Math.max(1, Math.ceil(total / PART_SEC)));
  const len = Math.ceil(total / n);
  return Array.from({ length: n }, (_, i) => ({ off: i * len, len: Math.min(len, total - i * len) }));
}
export function clipsPrompt(o: { len: number; count: number; lang: string; part: number; parts: number; off: number; plen: number; title: string; game: string; subLang?: string }): string {
  const mm = (x: number) => Math.floor(x / 60) + ":" + String(Math.floor(x % 60)).padStart(2, "0");
  return `You are an expert short-form video editor for YouTube Shorts and Instagram Reels.
${o.parts > 1 ? `This is PART ${o.part} of ${o.parts} of a longer video (it covers ${mm(o.off)}–${mm(o.off + o.plen)} of the full video). Write every time counted from 0:00 = the start of THIS PART.` : "Watch the whole video."}
${o.title ? `Video title (hint only): "${o.title}".` : ""}${o.game ? ` Game (hint only): ${o.game}.` : ""}
THE VIDEO IS THE ONLY SOURCE OF TRUTH. If you cannot watch it, return only {"error":"cannot_watch"}.
Find the ${o.count} best moments for a ${o.len}-second vertical reel:
- each clip lasts ${Math.max(10, o.len - 5)} to ${o.len} seconds, starts right before the action (strong hook in the first 2 seconds) and ends on the payoff (kill, clutch, win, funny line, big reaction)
- clips must not overlap; ALWAYS return at least 1 clip (the best part you can find, even if the video is calm)
- "hook": 2-6 punchy words for the top of the reel; "title": a short reel title; "caption": a reel caption with 3-5 hashtags; "why": one line
- hook, title and caption in ${LANGS[o.lang] || LANGS.hinglish}
- "subs": ${o.subLang && LANGS[o.subLang] ? `the words spoken inside the clip TRANSLATED into ${LANGS[o.subLang]} (keep the meaning and the timing)` : "the exact words spoken inside the clip, in the language spoken"}, short punchy lines of max 5 words, each with its start time (empty list if nobody speaks)
- "focus": where the main action or the speaking face is, as a horizontal position from 0 (left edge) to 1 (right edge), every 2-3 seconds of the clip, so a vertical crop can follow it
- "facecam": if a streamer's webcam / face camera box is shown on top of the gameplay, its box as fractions of the frame {"x":left,"y":top,"w":width,"h":height}; null if there is none
- "cta": a short call to action for the end of the reel (max 5 words, e.g. "Follow for more clutches")
- "peaks": the exact times of the 1-3 biggest moments inside the clip (kill, headshot, knock, win, big reaction) for a zoom + slow motion
- "dead": boring stretches inside the clip (at least 1.5 s, nothing happens and nobody speaks, e.g. running, looting, waiting) that can be cut out; empty list if none
- NO money, cash, prize, coins, diamonds or currency anywhere
Return only JSON: {"clips":[{"start":"m:ss","end":"m:ss","hook":"","title":"","caption":"","why":"","score":0,"cta":"","facecam":null,"focus":[{"t":"m:ss","x":0.5}],"peaks":["m:ss"],"dead":[{"start":"m:ss","end":"m:ss"}],"subs":[{"t":"m:ss","text":""}]}]}`;
}
// AI times → seconds in the full video (accepts times counted from the part start, or from the video start)
// the list of clips, whatever the AI called it (or a plain list)
export function clipList(j: any): any[] | null {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return null;
  for (const k of ["clips", "reels", "moments", "highlights", "shorts", "results", "items"]) if (Array.isArray(j[k])) return j[k];
  for (const v of Object.values(j)) if (Array.isArray(v) && v.length && typeof v[0] === "object") return v as any[];
  return null;
}
function pick(o: any, keys: string[]): unknown { for (const k of keys) if (o?.[k] != null && o[k] !== "") return o[k]; return undefined; }
export function absTime(t: unknown, off: number, plen: number): number {
  const x = toSec(t);
  if (!off) return x;
  if (x > plen + 5 && x >= off - 2 && x <= off + plen + 5) return x;   // already counted from the video start
  return x + off;
}
// peak moments inside the clip (not in the first second), at most 3, at least 2 s apart
export function cleanPeaks(list: unknown, s0: number, e0: number, off: number, plen: number): number[] {
  const out: number[] = [];
  for (const v of (Array.isArray(list) ? list : []).map((x: any) => absTime(x && typeof x === "object" ? pick(x, ["t", "time", "at"]) : x, off, plen)).sort((a, b) => a - b)) {
    if (!(v >= s0 + 1 && v <= e0 - 0.5)) continue;
    if (out.length && v - out[out.length - 1] < 2) continue;
    out.push(+v.toFixed(2)); if (out.length >= 3) break;
  }
  return out;
}
// boring stretches to cut: inside the clip, never the hook (first 2 s) nor a peak, 1.5-8 s each, at most 40 % of the clip
export function cleanSkip(list: unknown, s0: number, e0: number, peaks: number[], off: number, plen: number): { s: number; e: number }[] {
  const out: { s: number; e: number }[] = []; let cut = 0;
  const rows = (Array.isArray(list) ? list : []).map((d: any) => ({ s: absTime(pick(d, ["start", "s", "from"]), off, plen), e: absTime(pick(d, ["end", "e", "to"]), off, plen) }))
    .filter((d) => d.e > d.s).sort((a, b) => a.s - b.s);
  for (let { s, e } of rows) {
    s = Math.max(s, s0 + 2); e = Math.min(e, e0 - 1);
    if (peaks.some((p) => p >= s - 0.6 && p <= e + 0.6)) continue;
    if (e - s < 1.5 || e - s > 8) continue;
    if (out.length && s < out[out.length - 1].e + 0.5) continue;
    if (cut + (e - s) > (e0 - s0) * 0.4) break;
    out.push({ s: +s.toFixed(2), e: +e.toFixed(2) }); cut += e - s;
  }
  return out;
}
// a webcam box must be a real part of the frame (not the whole frame, not a dot)
export function camBox(b: any): Box | null {
  if (!b || typeof b !== "object") return null;
  let x = +b.x, y = +b.y, w = +(b.w ?? b.width), h = +(b.h ?? b.height);
  if (![x, y, w, h].every((n) => isFinite(n))) return null;
  if ([x, y, w, h].some((n) => n > 1.5)) return null;              // pixels instead of fractions: cannot trust it
  x = Math.max(0, Math.min(1, x)); y = Math.max(0, Math.min(1, y)); w = Math.min(w, 1 - x); h = Math.min(h, 1 - y);
  if (w < 0.08 || h < 0.08 || w * h > 0.5) return null;
  return { x: +x.toFixed(4), y: +y.toFixed(4), w: +w.toFixed(4), h: +h.toFixed(4) };
}
export function parseClips(txt: string, off: number, plen: number, len: number, total: number): Clip[] | null {
  let j: any;
  try { j = parseJson(txt); } catch { return null; }
  if (!j || /cannot_watch/.test(String(j?.error || ""))) return null;
  const arr = clipList(j);
  if (!arr) return null;
  const str = (x: any, m: number) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, m);
  const out: Clip[] = [];
  for (const c of arr) {
    let s0 = absTime(pick(c, ["start", "start_time", "startTime", "from", "begin", "start_sec", "t"]), off, plen),
      e0 = absTime(pick(c, ["end", "end_time", "endTime", "to", "finish", "end_sec"]), off, plen);
    if (!(e0 > s0) || e0 - s0 < len * 0.6 || e0 - s0 > len * 1.25) e0 = s0 + len;   // keep the asked length
    if (total > 0) { if (s0 >= total) continue; if (e0 > total) { e0 = total; s0 = Math.max(0, e0 - len); } }
    if (plen > 0 && (s0 < off - 5 || s0 > off + plen + 5)) continue;                // not inside this part
    const keep = (x: string) => (noMoney(x) ? x : "");
    const subs = (Array.isArray(c?.subs) ? c.subs : Array.isArray(c?.subtitles) ? c.subtitles : []).map((u: any) => ({ t: absTime(pick(u, ["t", "time", "start"]), off, plen), text: str(u?.text ?? u?.line, 80) }))
      .filter((u: Sub) => u.text && noMoney(u.text) && u.t >= s0 - 1 && u.t <= e0).slice(0, 60);
    const focus = (Array.isArray(c?.focus) ? c.focus : []).map((f: any) => ({ t: absTime(pick(f, ["t", "time"]), off, plen), x: +f?.x }))
      .filter((f: { t: number; x: number }) => isFinite(f.x) && f.x >= 0 && f.x <= 1 && f.t >= s0 - 2 && f.t <= e0 + 2).sort((a: any, b: any) => a.t - b.t).slice(0, 60);
    const peaks = cleanPeaks(c?.peaks ?? c?.peak ?? c?.highlights, s0, e0, off, plen);
    const skip = cleanSkip(c?.dead ?? c?.skip ?? c?.boring, s0, e0, peaks, off, plen);
    out.push({ s: Math.max(0, s0), e: e0, peaks, skip, hook: keep(str(c?.hook, 40)), title: keep(str(c?.title, 90)), caption: keep(str(c?.caption, 300)), why: str(c?.why, 160), score: Math.max(0, Math.min(100, Math.round(+c?.score || 0))), subs,
      focus, cam: camBox(c?.facecam ?? c?.face_cam ?? c?.webcam), cta: keep(str(c?.cta, 40)) });
  }
  return out;
}
// best first, no two clips sharing more than a third of their time
export function pickClips(all: Clip[], count: number): Clip[] {
  const res: Clip[] = [];
  for (const c of [...all].sort((a, b) => b.score - a.score)) {
    if (res.some((r) => Math.min(r.e, c.e) - Math.max(r.s, c.s) > Math.min(r.e - r.s, c.e - c.s) / 3)) continue;
    res.push(c);
    if (res.length >= count) break;
  }
  return res.sort((a, b) => a.s - b.s);
}
type ClipOpts = { len: number; count: number; lang: string; total: number; title: string; game: string; subLang?: string };
type ClipState = { job: string; i: number; base: Record<string, unknown>; o: ClipOpts; fileName: string; acc: Clip[]; okN: number; err: string; ts: number };
// the hand-over to the next run is signed with a server-only secret, so nobody can start free AI runs with a made-up message
async function chainSig(txt: string): Promise<string> {
  const secret = (env("SUPABASE_SERVICE_ROLE_KEY") || env("GEMINI_API_KEY")) + "|clips-chain";
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sg = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(txt)));
  return Array.from(sg, (x) => x.toString(16).padStart(2, "0")).join("");
}
export async function signState(st: ClipState): Promise<{ s: string; sig: string }> { const s = JSON.stringify(st); return { s, sig: await chainSig(s) }; }
export async function readState(b: any): Promise<ClipState | null> {
  if (!b || typeof b.s !== "string" || typeof b.sig !== "string" || b.s.length > 400000) return null;
  const want = await chainSig(b.s);
  if (want.length !== b.sig.length) return null;
  let diff = 0; for (let k = 0; k < want.length; k++) diff |= want.charCodeAt(k) ^ b.sig.charCodeAt(k);
  if (diff) return null;
  const st = JSON.parse(b.s) as ClipState;
  return Date.now() - st.ts < 20 * 60000 ? st : null;   // a hand-over is only good for a few minutes
}
// one server run: watch up to PARTS_PER_RUN parts, then hand the rest to a fresh run (each run gets its own ~2 minutes)
async function runClips(auth: string, st: ClipState) {
  const t0 = Date.now();
  let handed = false;
  try {
    const parts = splitParts(st.o.total), now = parts.slice(st.i, st.i + PARTS_PER_RUN);
    const per = Math.min(5, Math.max(2, Math.ceil((st.o.count * 2) / parts.length)));   // ask each part for a few, keep the best overall
    const deadline = AbortSignal.timeout(JOB_LIMIT_MS);
    const got = await Promise.allSettled(now.map((p, k) => {
      const i = st.i + k;
      let part = p.len > 0 && parts.length > 1 ? { ...st.base, videoMetadata: { startOffset: p.off + "s", endOffset: (p.off + p.len) + "s" } } : st.base;
      part = withFps(part, p.len || st.o.total, PART_FRAMES);
      return gemini(part, clipsPrompt({ ...st.o, count: per, part: i + 1, parts: parts.length, off: parts.length > 1 ? p.off : 0, plen: p.len }), st.o.len <= 60 && st.o.total > 0 && st.o.total <= 180, deadline, undefined,
        (txt) => parseClips(txt, parts.length > 1 ? p.off : 0, parts.length > 1 ? p.len : 0, st.o.len, st.o.total));
    }));
    for (const g of got) {
      if (g.status === "fulfilled") { st.acc.push(...(g.value.data as Clip[])); st.okN++; }
      else if (!st.err) st.err = String((g as PromiseRejectedResult).reason?.message || "");
    }
    // keep the hand-over small: only the best few so far
    st.acc = pickClips(st.acc, Math.max(st.o.count * 3, 8));
    if (st.i + PARTS_PER_RUN < parts.length) {
      const next = await signState({ ...st, i: st.i + PARTS_PER_RUN, ts: Date.now() });
      const r = await fetch(`${env("SUPABASE_URL")}/functions/v1/yt-ai?a=clipsNext`, {
        method: "POST", headers: { Authorization: auth, apikey: env("SUPABASE_ANON_KEY"), "Content-Type": "application/json" }, body: JSON.stringify(next),
      });
      if (!r.ok) throw new Error("Could not continue with the next part of the video (" + r.status + ")");
      handed = true;
      return;
    }
    if (!st.okN) throw new Error(/abort|time/i.test(st.err) ? TOO_LONG : st.err || "AI error");
    const clips = pickClips(st.acc, st.o.count);
    if (!clips.length) throw new Error("The AI did not find a good moment for a reel in this video.");
    await sbRpc(auth, "yt_finish", { p_id: st.job, p_ok: true, p_result: { clips, parts: parts.length, partsOk: st.okN, timing: { ai: Math.round((Date.now() - t0) / 1000) } }, p_error: "", p_title: "" });
  } catch (e) {
    await sbRpc(auth, "yt_finish", { p_id: st.job, p_ok: false, p_result: null, p_error: String((e as Error)?.message || e).slice(0, 300), p_title: "" }).catch(() => {});
  } finally {
    if (!handed && st.fileName) await deleteFile(st.fileName).catch(() => {});
  }
}

async function oembed(url: string) {
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url));
    if (!r.ok) return null;
    const j: any = await r.json();
    return { title: String(j.title || ""), author: String(j.author_name || "") };
  } catch { return null; }
}

async function toDataUrl(u: string) {
  const r = await fetch(u);
  if (!r.ok) return "";
  const b = new Uint8Array(await r.arrayBuffer());
  if (b.length < 2000) return ""; // YouTube gives a tiny grey image when a size does not exist
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return "data:" + (r.headers.get("content-type") || "image/jpeg") + ";base64," + btoa(s);
}

async function deleteFile(name: string) {
  if (!/^files\/[A-Za-z0-9_-]+$/.test(name)) return;
  await fetch(`${GEM}/v1beta/${name}`, { method: "DELETE", headers: { "x-goog-api-key": env("GEMINI_API_KEY") } }).catch(() => {});
}


// ---------- AI thumbnails ----------
const LOOKS: Record<string, string> = {
  auto: "pick what suits this video best",
  vibrant: "very vibrant, colourful, bright sunny high-saturation colours",
  cool: "dark cinematic blue-teal night look with strong rim light",
  neon: "neon purple-pink-cyan cyberpunk glow",
  fire: "fiery orange-red explosions, embers and sparks",
  anime: "anime / game key-art illustration style",
};

async function b64Url(u: string) {
  const r = await fetch(u);
  if (!r.ok) return null;
  const b = new Uint8Array(await r.arrayBuffer());
  if (b.length < 2000) return null;
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return { mime: r.headers.get("content-type") || "image/jpeg", data: btoa(s) };
}

export function designPrompt(o: { summary: string; titles: string[]; game: string; type: string; look: string; text: string; face: boolean; nref: number }) {
  return `You design YouTube thumbnails for an Indian mobile-gaming creator (Free Fire etc.).
${o.nref ? `The first ${o.nref} images are TOP-PERFORMING thumbnails of similar videos. Study ONLY their style: composition, where the person stands, how big the title is, colours, lighting, background type, text effects.` : ""}
Video: ${o.summary || "a gaming video"}
Game: ${o.game || "Free Fire"}. Type: ${o.type || "gameplay"}.
Possible titles: ${o.titles.slice(0, 3).join(" | ")}
${o.text ? `The creator wants this thumbnail text: "${o.text}".` : ""}
Look: ${LOOKS[o.look] || LOOKS.auto}.
${o.face ? "The creator's own photo will be placed in the scene, so plan where the person stands and their expression." : "There is no creator photo: use a game-style character or the main action as the hero."}
NO MONEY: the app is 100% free with no real money. Never show or write money, cash, coins, currency symbols (₹ $), prize amounts, wallets, balances, withdraw, earn, betting or payment apps.
Rules: make an ORIGINAL design. Never copy another creator's face, name, logo, channel name or text. No official game logos.
The picture must leave a clean empty area for a big title (the title is added later, so the image itself must contain NO text, letters, numbers or logos).
Return only JSON:
{"style_notes":"what the reference thumbnails have in common (1-2 lines)","headline":"2-4 BIG words, max 20 characters, no emoji","sub":"optional 1-3 small words or empty","text_side":"left|right|top|bottom","person_side":"left|right|center","palette":["#hex","#hex","#hex"],"text_style":"3d|neon|fire|ice|clean","scene":"a detailed English prompt (60-110 words) for an image model: the scene, hero, lighting, colours, camera; mention the empty area for the title; 16:9 YouTube thumbnail, ultra sharp, high contrast, no text"}`;
}

export function cleanDesign(r: any) {
  const s = (x: any, n: number) => String(x ?? "").slice(0, n);
  const pick = (x: any, ok: string[], d: string) => (ok.includes(String(x)) ? String(x) : d);
  const hex = (x: any) => (/^#[0-9a-fA-F]{6}$/.test(String(x)) ? String(x) : "");
  return {
    style_notes: s(r.style_notes, 300),
    headline: noMoney(r.headline) ? s(r.headline, 24).replace(/[\u{1F300}-\u{1FAFF}]/gu, "").trim() : "",
    sub: noMoney(r.sub) ? s(r.sub, 30) : "",
    text_side: pick(r.text_side, ["left", "right", "top", "bottom"], "left"),
    person_side: pick(r.person_side, ["left", "right", "center"], "right"),
    palette: (Array.isArray(r.palette) ? r.palette : []).map(hex).filter(Boolean).slice(0, 3),
    text_style: pick(r.text_style, ["3d", "neon", "fire", "ice", "clean"], "3d"),
    scene: s(r.scene, 1200).replace(/\b(money|cash|coins?|rupees?|wallet|currency|banknotes?)\b/gi, ""),
  };
}

async function geminiImages(parts: Record<string, unknown>[], prompt: string) {
  const key = env("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY secret is not set");
  let last = "";
  for (const model of models()) {
    const r = await fetch(`${GEM}/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [...parts, { text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.9, maxOutputTokens: 2048 } }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (r.ok) {
      const txt = (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
      if (txt) return cleanDesign(parseJson(txt));
      last = "AI gave an empty answer"; continue;
    }
    last = String(j.error?.message || r.status);
    if (r.status === 404 || r.status === 429 || /not found|not supported|quota|exhausted/i.test(last)) continue;
    break;
  }
  throw new Error(/quota|exhausted|429/i.test(last) ? "Free AI limit reached for today. Try again tomorrow." : last.slice(0, 250));
}

function b64ToBytes(b: string) {
  const bin = atob(b);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function genPrompt(d: { scene: string; text_side: string; person_side: string; palette: string[] }, face: boolean) {
  const side = d.text_side === "top" ? "the top third" : d.text_side === "bottom" ? "the bottom third" : `the ${d.text_side} 40% of the picture`;
  return `${d.scene}
${face ? `The person in image 0 is the hero: keep their face, hair and skin exactly like image 0, natural and sharp, expressive, placed on the ${d.person_side} side, upper body, looking at the viewer.` : ""}
Composition: leave ${side} calm and uncluttered (soft background only) for a big title that will be added later.
${d.palette.length ? `Main colours: ${d.palette.join(", ")}.` : ""}
Style: professional YouTube gaming thumbnail, 16:9, vibrant, high contrast, crisp details, dramatic lighting, depth.
Absolutely no text, no letters, no numbers, no logos, no watermarks, no UI. No money, no cash, no coins, no currency symbols, no wallets.`;
}

async function cfImage(prompt: string, face: string | null, seed: number, w = 1280, h = 720) {
  const acc = env("CF_ACCOUNT_ID"), tok = env("CF_API_TOKEN");
  if (!acc || !tok) return null;
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("width", String(w));
  form.append("height", String(h));
  form.append("seed", String(seed));
  if (face) form.append("input_image_0", new Blob([b64ToBytes(face)], { type: "image/jpeg" }), "face.jpg");
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/@cf/black-forest-labs/flux-2-klein-4b`, {
    method: "POST", headers: { Authorization: "Bearer " + tok }, body: form,
  });
  const j: any = await r.json().catch(() => ({}));
  const img = j?.result?.image;
  if (!r.ok || !img) {
    const m = String(j?.errors?.[0]?.message || r.status);
    if (/neuron|quota|limit|429/i.test(m) || r.status === 429) throw new Error("Free picture limit of today is used. Try again tomorrow.");
    throw new Error("Picture AI error: " + m.slice(0, 160));
  }
  return "data:image/jpeg;base64," + img;
}

async function freeImage(prompt: string, seed: number, w = 1280, h = 720) {
  const u = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt.slice(0, 900)) + `?width=${w}&height=${h}&nologo=true&model=flux&seed=${seed}`;
  const x = await b64Url(u);
  if (!x) throw new Error("The free picture service is busy. Wait 15 seconds and try again.");
  return `data:${x.mime};base64,${x.data}`;
}


// ---------- AI poster backgrounds (promo posts) ----------
const BG_SCENES = [
  "a tropical battle-royale island at golden sunset, parachutes dropping from a cargo plane, palm trees, ruined military base",
  "a misty pine forest valley with an old castle-like fort, dramatic blue hour sky, parachutes floating, cinematic god rays",
  "a neon futuristic arena at night, purple and cyan lights, holographic panels, smoke and sparks, crowd silhouettes",
  "a desert canyon battleground with burning supply crates, orange sky, dust storm, helicopters in the distance",
  "a snowy mountain military outpost at night, icy blue light, aurora in the sky, searchlights",
  "a rainy cyberpunk city rooftop, red and blue neon signs, puddle reflections, lightning in the sky",
  "a lush jungle temple ruins battlefield, green and gold light, waterfall, birds, epic clouds",
  "an abandoned airfield with a cargo plane and military trucks, stormy orange sunset, smoke trails",
  "a coastal city skyline at dusk with fireworks and a giant trophy glowing in the clouds",
  "an esports stage with a huge glowing trophy, golden confetti, laser beams, dark crowd",
];
const BG_KIND: Record<string, string> = {
  results: "celebration mood, golden confetti, a glowing trophy", season: "legendary hall of fame mood, golden trophy, spotlights",
  weekly: "victory mood, podium lights", founder: "royal golden mood, crown-like glow", tourney: "epic championship mood",
  lfg: "squad-up mood, team gear on the ground", recruit: "squad-up mood, four silhouettes walking together", match: "intense battle mood",
};
export function bgPrompt(kind: string, seed: number) {
  const scene = BG_SCENES[Math.abs(seed) % BG_SCENES.length];
  return `Background art for a mobile battle-royale tournament poster (portrait 4:5): ${scene}. ${BG_KIND[kind] || BG_KIND.match}.
Vibrant, high contrast, cinematic lighting, sharp details, depth, a little darker in the middle so big white and yellow text can sit on top.
No money, cash, coins or currency symbols. No people's faces in close-up, no characters from any real game, absolutely no text, no letters, no numbers, no logos, no watermark, no UI.`;
}


// ---------- full AI posters (Gemini image, like hand-made tournament posters) ----------
function imageModels(): string[] {
  const m = env("GEMINI_IMAGE_MODEL");
  const list = ["gemini-nano-banana-2.1", "gemini-3.1-flash-image", "gemini-3.1-flash-lite-image", "gemini-2.5-flash-image"];
  return m ? [m, ...list.filter((x) => x !== m)] : list;
}
const clip = (x: any, n: number) => String(x ?? "").replace(/["\n\r]/g, " ").trim().slice(0, n);
export function posterPrompt(t: any, fmt: string, hasLogo: boolean, hasRef: boolean, seed: number) {
  const scene = BG_SCENES[Math.abs(seed) % BG_SCENES.length];
  const rows = (Array.isArray(t.rows) ? t.rows : []).slice(0, 3).map((r: any) => `"${clip(r, 40)}"`).join(", ");
  const ratio = fmt === "story" ? "9:16 vertical story" : fmt === "square" ? "1:1 square" : "4:5 portrait";
  return `Design a professional esports tournament promo poster for Instagram (${ratio}), in the style of top Indian mobile-gaming tournament posters.
${hasRef ? "Image 1 is a STYLE reference: copy its overall look (3D glossy text, yellow brush-stroke banners, gold badge, red button, script lines, layout energy) but NOT its words, logos or exact layout." : ""}
${hasLogo ? `The ${hasRef ? "last" : "first"} image is the organiser's round logo: place it small in the top-left corner exactly as it is.` : ""}
Background: ${scene}, cinematic, vibrant, high contrast, slightly darker behind the text.
Write EXACTLY these words, spelled exactly, nothing else (no other words, no fake logos, no game logos):
- Top-left next to the logo, bold white italic with a yellow underline: "${clip(t.brand, 28)}"
- Top-right, elegant white script font with a small gold crown: "${clip(t.script, 28)}"
- Huge headline on a torn yellow brush-stroke banner, line 1 in heavy black 3D letters: "${clip(t.head1, 16)}", line 2 in heavy red italic 3D letters with white outline: "${clip(t.head2, 20)}"
- Under the banner in white script: "${clip(t.sub, 30)}"
- A shiny 3D gold shield badge with crown and laurel wings, text on it: "${clip(t.badge, 18)}"
- Next to the badge, bold white 3D text: "${clip(t.title, 40)}"${rows ? ` and smaller lines: ${rows}` : ""}
- A big glossy red rounded button with bold white 3D text: "${clip(t.cta, 18)}" with a white curved arrow pointing to it and speed lines
- Bottom, white script with yellow swoosh: "${clip(t.end, 36)}"
- Very bottom, small clean pill: "${clip(t.link, 40)}"
NO MONEY: the app is 100% free with no real money. Never show or write money, cash, coins, currency symbols (₹ $), prize amounts, wallets, balances, withdraw, earn, betting or payment apps.
All text must be sharp, perfectly readable, glossy 3D with depth, bevel and shadow. Balanced layout, nothing cut off at the edges, keep 6% safe margin.`;
}
async function geminiPoster(prompt: string, imgs: { mime: string; data: string }[], fmt: string) {
  const key = env("GEMINI_IMAGE_KEY") || env("GEMINI_API_KEY");
  if (!key) throw new Error("GEMINI_API_KEY secret is not set");
  const ar = fmt === "story" ? "9:16" : fmt === "square" ? "1:1" : "4:5";
  let last = "", billing = false;
  for (const model of imageModels()) {
    const r = await fetch(`${GEM}/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [...imgs.map((x) => ({ inlineData: { mimeType: x.mime, data: x.data } })), { text: prompt }] }],
        generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ar } },
      }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (r.ok) {
      const part = (j.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
      if (part) return { image: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`, model };
      last = "AI did not return a picture"; continue;
    }
    last = String(j.error?.message || r.status);
    if (/limit: 0|free_tier|billing|FAILED_PRECONDITION/i.test(last) || r.status === 403) billing = true;
    if (r.status === 404 || r.status === 429 || r.status === 403 || /not found|not supported|quota|exhausted|billing/i.test(last)) continue;
    break;
  }
  throw new Error(billing ? "no_billing" : last.slice(0, 200));
}


// free full poster: Leonardo Phoenix on Cloudflare (good at writing words). Logo + link are added by the app.
export function phoenixPrompt(t: any, seed: number) {
  const scene = BG_SCENES[Math.abs(seed) % BG_SCENES.length];
  return `Professional esports tournament promo poster, vertical, ultra detailed, vibrant, high contrast. Background: ${scene}.
At the top right, elegant white script text "${clip(t.script, 24)}" with a small gold crown.
In the upper middle, a torn yellow paint brush-stroke banner with huge glossy 3D text: "${clip(t.head1, 14)}" in heavy black letters and below it "${clip(t.head2, 18)}" in heavy red italic letters with a thick white outline and deep 3D extrusion.
Below the banner, white script text "${clip(t.sub, 26)}".
In the middle left, a shiny 3D gold shield badge with a crown and laurel wings, with the words "${clip(t.badge, 16)}" engraved.
In the middle right, bold white 3D text "${clip(t.title, 28)}".
Near the bottom, a big glossy red rounded button with bold white 3D text "${clip(t.cta, 16)}", a white curved arrow pointing at it.
Keep the top-left corner and the bottom 8% plain and dark (no text there). No money, cash, coins, currency symbols or prize amounts anywhere. All words spelled exactly, sharp and readable, glossy 3D letters with bevel and shadow, no other text, no logos.`;
}
async function cfPoster(prompt: string, seed: number, fmt: string) {
  const acc = env("CF_ACCOUNT_ID"), tok = env("CF_API_TOKEN");
  if (!acc || !tok) return null;
  const [w, h] = fmt === "story" ? [768, 1360] : fmt === "square" ? [1024, 1024] : [896, 1120];
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/ai/run/@cf/leonardo/phoenix-1.0`, {
    method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ prompt, width: w, height: h, seed, num_steps: 28, guidance: 3.5,
      negative_prompt: "money, cash, banknotes, coins, rupee symbol, dollar sign, currency, prize amount, wallet, misspelled words, extra text, gibberish letters, watermark, logo, blurry, low quality, cropped text, deformed" }),
  });
  const ct = r.headers.get("content-type") || "";
  if (r.ok && ct.startsWith("image/")) {
    const b = new Uint8Array(await r.arrayBuffer());
    let s = "";
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return `data:${ct.split(";")[0]};base64,${btoa(s)}`;
  }
  const j: any = await r.json().catch(() => ({}));
  if (r.ok && j?.result?.image) return "data:image/jpeg;base64," + j.result.image;
  const m = String(j?.errors?.[0]?.message || r.status);
  if (/neuron|quota|limit|429|capacity/i.test(m) || r.status === 429) throw new Error("no_free");
  throw new Error("Picture AI error: " + m.slice(0, 160));
}


// look at a finished picture with the free Gemini model: does it show anything about money?
async function moneyInImage(dataUrl: string) {
  const key = env("GEMINI_API_KEY");
  const m = String(dataUrl).match(/^data:([^;]+);base64,(.+)$/);
  if (!key || !m) return false;
  for (const model of models()) {
    const r = await fetch(`${GEM}/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: m[1], data: m[2] } }, { text: 'Read all text in this picture. Does it show or mention money in any way: currency symbols (₹, $, Rs), cash, coins, banknotes, prize amounts, wallet, balance, withdraw, earn, betting or a payment app? Answer only JSON {"money":true|false,"text":"what you read"}' }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0, maxOutputTokens: 300 } }),
    });
    const j: any = await r.json().catch(() => ({}));
    if (r.ok) { try { const o = parseJson((j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("")); return o.money === true || !noMoney(String(o.text || "")); } catch { return false; } }
    if (r.status === 404 || r.status === 429) continue;
    return false;
  }
  return false;
}

// ---------- the analysis job (runs in the background) ----------
// ---------- real search data ----------
export function parseSuggest(j: any): string[] {
  const a = Array.isArray(j) && Array.isArray(j[1]) ? j[1] : [];
  return a.map((x: any) => String(Array.isArray(x) ? x[0] : x).trim()).filter((x: string) => x && x.length < 80 && noMoney(x));
}
async function suggest(q: string): Promise<string[]> {
  if (!q) return [];
  try {
    const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=en&gl=IN&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(3000) });
    return parseSuggest(JSON.parse(await r.text()));
  } catch { return []; }
}
export function seeds(game: string, title: string): string[] {
  const g = String(game || "").toLowerCase().trim();
  const words = String(title || "").toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(the|and|for|with|this|that|you|video|new|my)$/.test(w));
  const out = new Set<string>();
  if (g) { out.add(g); ["kaise", "tips", "gameplay", "new"].forEach((x) => out.add(g + " " + x)); }
  if (words.length) out.add(words.slice(0, 3).join(" "));
  if (g && words.length) out.add(g + " " + words.find((w) => !g.includes(w)) );
  return [...out].filter((x) => x && !/undefined/.test(x)).slice(0, 6);
}
async function ytTop(q: string, key: string, order: string) {
  const out: { title: string; tags: string[] }[] = [];
  try {
    const after = new Date(Date.now() - 1000 * 60 * 60 * 24 * 45).toISOString();
    const sr = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&order=${order}&regionCode=IN&publishedAfter=${encodeURIComponent(after)}&q=${encodeURIComponent(q)}&key=${key}`, { signal: AbortSignal.timeout(3500) });
    const ids = ((await sr.json()).items || []).map((i: any) => i.id?.videoId).filter(Boolean);
    if (!ids.length) return out;
    const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${ids.join(",")}&key=${key}`, { signal: AbortSignal.timeout(3500) });
    for (const v of (await vr.json()).items || []) {
      const ti = String(v.snippet?.title || "");
      if (!ti || !noMoney(ti)) continue;
      out.push({ title: ti.slice(0, 100), tags: (v.snippet?.tags || []).map((t: any) => String(t).toLowerCase().trim()).filter((t: string) => t && t.length < 60 && noMoney(t)) });
    }
  } catch { /* fine without it */ }
  return out;
}
// tags used by MANY top videos (or typed by many people) come first
export function scoreTags(vids: { tags: string[] }[], sug: string[]): string[] {
  const c = new Map<string, number>();
  for (const v of vids) for (const t of new Set(v.tags)) c.set(t, (c.get(t) || 0) + 2);
  for (const t of sug) c.set(t, (c.get(t) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]);
}
export async function market(game: string, title: string) {
  const qs = seeds(game, title);
  if (!qs.length) return { suggest: [], top: [], tags: [] };
  const key = env("YT_API_KEY");
  // all at the same time: search suggestions + most viewed + most relevant recent videos
  const [sug, a, b] = await Promise.all([
    Promise.all(qs.map(suggest)).then((x) => x.flat()),
    key ? ytTop(qs[0], key, "viewCount") : Promise.resolve([]),
    key && qs[1] ? ytTop(qs[1], key, "relevance") : Promise.resolve([]),
  ]);
  const uniq = [...new Set(sug.map((x) => x.toLowerCase()))];
  const vids = [...a, ...b];
  const top = [...new Set(vids.map((v) => v.title))];
  return { suggest: uniq.slice(0, 40), top: top.slice(0, 12), tags: scoreTags(vids, []).slice(0, 40) };
}
// after the AI: real searched phrases that fit the video go first in the tags
export function rankTags(tags: string[], real: string[], game: string, main = ""): string[] {
  if (main && noMoney(main)) tags = [main, ...tags.filter((t) => t.toLowerCase() !== main.toLowerCase())];
  const g = String(game || "").toLowerCase();
  const gw = g.split(/\s+/).filter((w) => w.length > 2);
  const fits = (x: string) => !gw.length || gw.some((w) => x.includes(w));
  const realSet = new Set(real.map((x) => x.toLowerCase()));
  const inReal = tags.filter((t) => realSet.has(t.toLowerCase()));
  const rest = tags.filter((t) => !realSet.has(t.toLowerCase()));
  const extra = real.filter((x) => fits(x) && !tags.some((t) => t.toLowerCase() === x)).slice(0, 6);
  const all = [...(tags[0] ? [tags[0]] : []), ...inReal, ...extra, ...rest];
  const out: string[] = []; let total = 0;
  for (const t of all) {
    if (out.some((x) => x.toLowerCase() === t.toLowerCase())) continue;
    if (total + t.length + 1 > 480) break;
    out.push(t); total += t.length + 1;
  }
  return out;
}

// the background job must end before the server stops it (about 150 s), so the check only runs when there is time
const JOB_LIMIT_MS = 135000, CHECK_MIN_MS = 25000;
// analysis looks at most ~900 pictures (a 1 h video: one every 4 s); over 25 min the double-check is skipped to stay in time
export const ANALYZE_FRAMES = 900, LONG_CHECK_SEC = 1500;
async function runJob(auth: string, id: string, part: Record<string, unknown>, mkt: Promise<{ suggest: string[]; top: string[]; tags: string[] }>, mkPrompt: (m: any) => string, title: string, fileName: string, short: boolean, lang = "hinglish", chan: Chan | null = null, fast = false, truth?: Truth) {
  const t0 = Date.now();
  const sec = (a: number, b: number) => Math.max(0, Math.round((b - a) / 1000));
  try {
    const m = await mkt;
    const t1 = Date.now();
    // the whole job must end before Supabase stops the function (~150 s), so the first watch has a deadline too
    let out: Awaited<ReturnType<typeof gemini>>;
    try { out = await gemini(part, mkPrompt(m), short, AbortSignal.timeout(Math.max(20000, JOB_LIMIT_MS - (Date.now() - t0))), truth); }
    catch (e) { if (/abort|timed? ?out/i.test(String((e as Error)?.message || e)) || (e as Error)?.name === "TimeoutError") throw new Error(TOO_LONG); throw e; }
    const t2 = Date.now();
    let t3 = t2, retries = out.retries || 0;
    const left = JOB_LIMIT_MS - (Date.now() - t0);
    if (!fast && left > CHECK_MIN_MS) {
      try {
        const chk = await gemini(part, verifyPrompt(out.data, lang), short, AbortSignal.timeout(left - 8000), truth);
        out.data = mergeChecked(out.data, chk.data);
        retries += chk.retries || 0;
      } catch { /* no time or no quota: keep the first answer */ }
      t3 = Date.now();
    }
    (out.data as any).timing = { data: sec(t0, t1), ai: sec(t1, t2), check: sec(t2, t3), retries };
    let real = m.suggest;
    if (chan) real = [...new Set([...chan.search.map((x) => x.q), ...real])];
    const mk = out.data.main_keyword;
    if (mk || (out.data.game && !m.suggest.length)) {
      const more = (await Promise.all([...(mk ? [mk] : []), ...seeds(out.data.game, out.data.titles[0] || "").slice(0, 2)].map(suggest))).flat();
      real = [...new Set([...more.map((x) => x.toLowerCase()), ...real])];
    }
    out.data.tags = rankTags(out.data.tags, real, out.data.game || "", mk);
    await sbRpc(auth, "yt_finish", { p_id: id, p_ok: true, p_result: { ...out.data, model: out.model, used_chan: !!chan }, p_error: "", p_title: title || out.data.titles[0] || "" });
  } catch (e) {
    await sbRpc(auth, "yt_finish", { p_id: id, p_ok: false, p_result: null, p_error: String((e as Error).message || e), p_title: title }).catch(() => {});
  } finally {
    if (fileName) await deleteFile(fileName);
  }
}


// ---------- title + description in more languages (YouTube "localizations") ----------
export const LOC_LANGS: Record<string, string> = { hi: "Hindi", bn: "Bengali", en: "English", ta: "Tamil", te: "Telugu", mr: "Marathi", pt: "Portuguese (Brazil)", id: "Indonesian", es: "Spanish" };
export function locPrompt(langs: string[]): string {
  return `Translate this YouTube video's TITLE and DESCRIPTION for gamers into: ${langs.map((l) => `${LOC_LANGS[l]} (${l})`).join(", ")}.
Rules:
- First detect the language the text is written in and give its code as "source" (one of: ${Object.keys(LOC_LANGS).join(", ")}, or "other").
- Natural and catchy, like a gaming creator writes it in that language; not word-by-word.
- Keep unchanged: #hashtags, @names, links/URLs, emojis, numbers, and game words (Free Fire, Booyah, headshot, clutch, squad, rank, BR, CS).
- Title at most 100 characters. Keep the description's line breaks.
- Skip the language that is the same as the source.
Answer ONLY JSON: {"source":"xx","items":{"<code>":{"title":"","description":""}}}`;
}
export function cleanLoc(d: any, langs: string[]): { source: string; items: Record<string, { title: string; description: string }> } {
  const src = String(d?.source || "").toLowerCase().slice(0, 5);
  const items: Record<string, { title: string; description: string }> = {};
  const raw = d?.items && typeof d.items === "object" ? d.items : {};
  for (const l of langs) {
    if (l === src) continue;
    const it = raw[l];
    const title = String(it?.title || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 100);
    if (!title) continue;
    items[l] = { title, description: String(it?.description || "").replace(/[<>]/g, "").slice(0, 5000) };
  }
  return { source: LOC_LANGS[src] ? src : "", items };
}

// ---------- Instagram / Facebook (Meta) posting ----------
// Instagram and Facebook fetch the reel from a public link, so the reel sits for a short time in the
// "reels-tmp" bucket (only this function can write there) and is deleted after posting (and swept after 2 h).
export const META_V = "v26.0";
const TMP = "reels-tmp", TMP_MAX = 300 * 1024 * 1024;
async function whoAmI(auth: string): Promise<string> {
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: auth } });
  const j: any = await r.json().catch(() => ({}));
  return r.ok && j && typeof j.id === "string" ? j.id : "";
}
// new-style secret keys (sb_secret_...) go only in "apikey"; old JWT keys also as Bearer
export function svc(extra: Record<string, string> = {}): Record<string, string> {
  const k = env("SUPABASE_SERVICE_ROLE_KEY");
  return /^sb_/.test(k) ? { apikey: k, ...extra } : { apikey: k, Authorization: "Bearer " + k, ...extra };
}
let tmpReady = false;
// no own size limit: the project's limit applies (free plan: 50 MB per file)
async function tmpBucket(): Promise<string> {
  if (tmpReady) return "";
  const conf = { public: true, file_size_limit: null, allowed_mime_types: null };
  const base = `${env("SUPABASE_URL")}/storage/v1/bucket`;
  const r = await fetch(base, { method: "POST", headers: svc({ "Content-Type": "application/json" }), body: JSON.stringify({ id: TMP, name: TMP, ...conf }) }).catch(() => null);
  if (r && r.ok) { tmpReady = true; return ""; }
  const why = r ? await r.text().catch(() => "") : "network";
  const exists = !!r && (r.status === 409 || /already exists|duplicate/i.test(why));
  // already there (an older version made it with limits): bring its settings up to date
  const u = await fetch(`${base}/${TMP}`, { method: "PUT", headers: svc({ "Content-Type": "application/json" }), body: JSON.stringify({ id: TMP, ...conf }) }).catch(() => null);
  if (u && u.ok) { tmpReady = true; return ""; }
  const g = await fetch(`${base}/${TMP}`, { headers: svc() }).catch(() => null);
  if ((g && g.ok) || exists) { tmpReady = true; return ""; }
  return why.slice(0, 160) || "bucket";
}
function storageWhy(t: string): string {
  try { const j = JSON.parse(t); return String(j.message || j.error || t); } catch { return t; }
}
async function tmpSweep(uid: string) {
  const r = await fetch(`${env("SUPABASE_URL")}/storage/v1/object/list/${TMP}`, {
    method: "POST", headers: svc({ "Content-Type": "application/json" }), body: JSON.stringify({ prefix: uid + "/", limit: 100 }),
  }).catch(() => null);
  const list: any[] = r && r.ok ? await r.json().catch(() => []) : [];
  const old = list.filter((x) => x && x.name && Date.parse(x.created_at || "") < Date.now() - 2 * 3600e3).map((x) => uid + "/" + x.name);
  if (old.length) await tmpDel(old);
}
async function tmpDel(paths: string[]) {
  await fetch(`${env("SUPABASE_URL")}/storage/v1/object/${TMP}`, {
    method: "DELETE", headers: svc({ "Content-Type": "application/json" }), body: JSON.stringify({ prefixes: paths }),
  }).catch(() => null);
}
export function tmpUrlOk(u: string): boolean {
  const base = `${env("SUPABASE_URL")}/storage/v1/object/public/${TMP}/`;
  return u.startsWith(base) && /^[0-9a-f-]{36}\/[\w.-]+$/.test(u.slice(base.length));
}
async function graphPost(path: string, params: Record<string, string>, headers: Record<string, string> = {}, host = "https://graph.facebook.com") {
  const r = await fetch(`${host}/${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers }, body: new URLSearchParams(params).toString() });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("Facebook: " + String(j.error?.error_user_msg || j.error?.message || r.status).slice(0, 220));
  return j;
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return fail("POST only", 405);
  const auth = req.headers.get("Authorization") || "";
  if (!/^Bearer .+/.test(auth)) return fail("Login first", 401);
  const a = new URL(req.url).searchParams.get("a") || "";

  try {
    // 1) start an upload to Gemini (video file from the phone)
    if (a === "start") {
      const b = await req.json();
      const size = Number(b.size) || 0, mime = String(b.mime || "");
      if (!/^video\//.test(mime)) return fail("Choose a video file");
      if (size <= 0 || size > MAX_FILE) return fail("Video must be smaller than 20 GB");
      const left = await sbRpc(auth, "yt_left", {});
      if (left === 0) return fail("yt_limit", 429);
      const r = await fetch(`${GEM}/upload/v1beta/files`, {
        method: "POST",
        headers: {
          "x-goog-api-key": env("GEMINI_API_KEY"), "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start",
          // the app's own address: Google then lets the phone send the pieces straight to it (full speed, no relay)
          ...(/^https?:\/\/[\w.-]+(:\d+)?$/.test(req.headers.get("origin") || "") ? { Origin: req.headers.get("origin") as string } : {}),
          "X-Goog-Upload-Header-Content-Length": String(size), "X-Goog-Upload-Header-Content-Type": mime, "Content-Type": "application/json",
        },
        body: JSON.stringify({ file: { display_name: "jit-" + Date.now() } }),
      });
      const url = r.headers.get("x-goog-upload-url");
      if (!r.ok || !url) {
        const why = String(((await r.json().catch(() => ({}))) as any).error?.message || "").slice(0, 200);
        if (size > FREE_MAX) return fail("Video is bigger than 2 GB. A free Gemini key allows up to 2 GB (a paid key up to 20 GB)." + (why ? " Google: " + why : ""), 400);
        return fail("Could not start upload (" + r.status + (why ? ": " + why : "") + "). Is GEMINI_API_KEY set?", 502);
      }
      return json({ url, chunk: pieceSize(Number(r.headers.get("x-goog-upload-chunk-granularity")) || 0) });
    }

    // 2) pass one piece of the video to Gemini
    if (a === "chunk") {
      const url = req.headers.get("x-up-url") || "", off = Number(req.headers.get("x-up-off") || "0");
      const final = req.headers.get("x-up-final") === "1";
      if (!url.startsWith(GEM + "/upload/")) return fail("Bad upload link");
      const buf = new Uint8Array(await req.arrayBuffer());
      if (!buf.length || buf.length > MAX_PIECE) return fail("Bad piece size");
      // the app sends a few pieces at the same time; Google needs them in order, so each piece waits for its turn
      // "?seq=1" (or header x-up-seq: 1) = the app sends one piece at a time, so no waiting is needed
      if (off > 0 && req.headers.get("x-up-seq") !== "1" && new URL(req.url).searchParams.get("seq") !== "1") {
        const turn = await waitTurn(url, off, buf.length);
        if (turn === "done") return json({ ok: true, again: true });
        if (turn !== "go") return fail("piece_wait:" + turn, 409);
      }
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Length": String(buf.length), "X-Goog-Upload-Offset": String(off), "X-Goog-Upload-Command": final ? "upload, finalize" : "upload" },
        body: buf,
      });
      if (!r.ok) {
        const q = await upQuery(url).catch(() => null);
        if (q && !final && q.received >= 0 && q.received >= off + buf.length) return json({ ok: true, again: true });
        const why = String(await r.text().catch(() => "")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
        return fail("Upload piece failed (" + r.status + ")" + (why ? ": " + why : ""), 502);
      }
      if (!final) return json({ ok: true });
      const j: any = await r.json();
      return json({ ok: true, file: { name: j.file?.name, uri: j.file?.uri, mime: j.file?.mimeType, state: j.file?.state } });
    }

    // 2b) after a network problem: how much did Google already get? (the app continues from there)
    if (a === "query") {
      const url = req.headers.get("x-up-url") || "";
      if (!url.startsWith(GEM + "/upload/")) return fail("Bad upload link");
      return json(await upQuery(url));
    }

    // 3) is Google done processing the uploaded video?
    if (a === "state") {
      const b = await req.json();
      const name = String(b.name || "");
      if (!/^files\/[A-Za-z0-9_-]+$/.test(name)) return fail("Bad file");
      const r = await fetch(`${GEM}/v1beta/${name}`, { headers: { "x-goog-api-key": env("GEMINI_API_KEY") } });
      const j: any = await r.json().catch(() => ({}));
      return json({ state: j.state || "UNKNOWN", error: j.error?.message || "" });
    }

    // 4) analyse (YouTube link or uploaded file). Returns the job id at once; the app checks yt_jobs for the result.
    if (a === "clips") {
      const b = await req.json();
      const lang = LANGS[b.lang] ? b.lang : "hinglish";
      const subLang = LANGS[b.subLang] ? String(b.subLang) : "";
      const len = [30, 45, 60].includes(+b.len) ? +b.len : 45, count = Math.max(1, Math.min(5, Math.round(+b.count || 3)));
      let part: Record<string, unknown>, source = "", total = 0, title = "", gameText = "", fileName = "";
      if (b.src === "url") {
        const id = ytId(b.url);
        if (!id) return fail("Paste a full YouTube video link");
        const meta = await oembed("https://www.youtube.com/watch?v=" + id);
        if (!meta) return fail("Video not found. It must be PUBLIC on YouTube (for unlisted/private use Upload).");
        const info = await ytInfo(id);
        total = info?.sec || Math.max(0, Math.round(+b.dur || 0));
        title = meta.title; gameText = meta.title + " " + (info ? info.title + " " + info.tags.join(" ") : "");
        part = { fileData: { fileUri: "https://www.youtube.com/watch?v=" + id } };
        source = "https://www.youtube.com/watch?v=" + id;
      } else if (b.src === "file") {
        const uri = String(b.uri || ""), name = String(b.name || "");
        if (!uri.startsWith(GEM + "/v1beta/files/") || !/^files\/[A-Za-z0-9_-]+$/.test(name)) return fail("Upload the video again");
        part = { fileData: { fileUri: uri, mimeType: String(b.mime || "video/mp4") } };
        total = Math.max(0, Math.min(86400, Math.round(+b.dur || 0)));
        source = String(b.fname || "video").slice(0, 120); title = source; gameText = source; fileName = name;
      } else return fail("Unknown source");
      if (total > PART_SEC * MAX_PARTS) return fail("For reels the video can be up to 2 hours long.");
      const jobId = await sbRpc(auth, "yt_take_quota", { p_kind: b.src, p_source: source, p_lang: lang });
      const job = runClips(auth, { job: jobId, i: 0, base: part, o: { len, count, lang, total, title, game: gameIn(gameText), subLang }, fileName, acc: [], okN: 0, err: "", ts: Date.now() });
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(job); else await job;
      const n = splitParts(total).length;
      return json({ job: jobId, parts: n, runs: Math.ceil(n / PARTS_PER_RUN) });
    }
    // the next parts of a long video (only the server itself can start this: the message is signed)
    if (a === "clipsNext") {
      const st = await readState(await req.json().catch(() => null));
      if (!st) return fail("Not allowed", 403);
      const job = runClips(auth, st);
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(job); else await job;
      return json({ ok: true });
    }

    if (a === "analyze") {
      const b = await req.json();
      const lang = LANGS[b.lang] ? b.lang : "hinglish";
      let part: Record<string, unknown>, source = "", title = String(b.title || "").slice(0, 150), fileName = "";
      let short = !!b.short, ytTitle = false, realSec = 0, realGameText = "";
      if (b.src === "url") {
        const id = ytId(b.url);
        if (!id) return fail("Paste a full YouTube video link");
        source = "https://www.youtube.com/watch?v=" + id;
        if (/shorts\//.test(String(b.url))) { short = true; source = "https://www.youtube.com/shorts/" + id; }
        const meta = await oembed(source);
        if (!meta) return fail("Video not found. It must be PUBLIC on YouTube (for unlisted/private use Upload).");
        if (!title) { title = meta.title; ytTitle = true; }
        part = { fileData: { fileUri: "https://www.youtube.com/watch?v=" + id } };
        const info = await ytInfo(id);
        if (info) { realSec = info.sec; realGameText = info.title + " " + info.tags.join(" "); }
        realGameText = meta.title + " " + realGameText;
      } else if (b.src === "file") {
        const uri = String(b.uri || ""), name = String(b.name || "");
        if (!uri.startsWith(GEM + "/v1beta/files/") || !/^files\/[A-Za-z0-9_-]+$/.test(name)) return fail("Upload the video again");
        part = { fileData: { fileUri: uri, mimeType: String(b.mime || "video/mp4") } };
        source = String(b.fname || "video").slice(0, 120);
        fileName = name;
        realSec = Math.max(0, Math.min(86400, Math.round(+b.dur || 0)));   // length the phone read from the file
      } else return fail("Unknown source");

      const jobId = await sbRpc(auth, "yt_take_quota", { p_kind: b.src, p_source: source, p_lang: lang });
      let game = String(b.game || "").slice(0, 40);
      const tg = gameIn(title);
      if (tg && gameIn(game) !== tg) game = tg;   // the video's own title says another game: trust the title
      const po = { ytTitle, lang, channel: String(b.channel || "").slice(0, 60), title, game, note: String(b.note || "").slice(0, 300), short, app: /^https:\/\/[\w.-]+(\/[\w\/.-]*)?$/.test(String(b.app || "")) ? String(b.app) : "", yt: /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\/[\w@\/.?=-]*$/.test(String(b.yt || "")) ? String(b.yt) : "" };
      const mkt = market(game, title).catch(() => ({ suggest: [], top: [], tags: [] }));
      const chan = cleanChan(b.chan);
      const truth: Truth = { sec: realSec, game: gameIn(realGameText) };
      part = withFps(part, realSec, ANALYZE_FRAMES);
      const job = runJob(auth, jobId, part, mkt, (m) => buildPrompt({ ...po, market: m, chan }), title, fileName, short, lang, chan, b.mode === "fast" || realSec > LONG_CHECK_SEC, truth);
      if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(job); else await job;
      return json({ job: jobId, title, source });
    }

    // 6b) title + description in more languages (text only: does not use the daily video limit)
    if (a === "loc") {
      if (!(await whoAmI(auth))) return fail("Login first", 401);
      const b = await req.json();
      const title = String(b.title || "").slice(0, 100).trim(), desc = String(b.desc || "").slice(0, 5000);
      const langs = (Array.isArray(b.langs) ? b.langs : []).map((x: unknown) => String(x)).filter((l: string) => LOC_LANGS[l]).slice(0, 8);
      if (!title || !langs.length) return fail("Nothing to translate");
      const out = await gemini({ text: "TITLE:\n" + title + "\n\nDESCRIPTION:\n" + desc }, locPrompt(langs), false, undefined, undefined, (txt) => parseJson(txt));
      const r = cleanLoc(out.data, langs);
      if (!Object.keys(r.items).length) return fail("AI could not translate this. Try again.", 502);
      return json(r);
    }

    // 7) Instagram / Facebook: keep the reel at a short-lived public link
    if (a === "metaPut") {
      const uid = await whoAmI(auth);
      if (!uid) return fail("Login first", 401);
      if (!env("SUPABASE_SERVICE_ROLE_KEY")) return fail("Server is missing SUPABASE_SERVICE_ROLE_KEY", 500);
      const mime = String(req.headers.get("x-up-mime") || "video/mp4").split(";")[0];
      if (!/^(video\/(mp4|webm|quicktime)|image\/jpeg)$/.test(mime)) return fail("Only mp4 / webm / mov reels");
      const body = new Uint8Array(await req.arrayBuffer());
      if (!body.length || body.length > TMP_MAX) return fail("Reel must be smaller than 300 MB");
      const bErr = await tmpBucket();
      if (bErr) return fail("Storage bucket could not be made: " + storageWhy(bErr), 502);
      await tmpSweep(uid);
      const path = `${uid}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${mime === "video/webm" ? "webm" : mime === "video/quicktime" ? "mov" : mime === "image/jpeg" ? "jpg" : "mp4"}`;
      const r = await fetch(`${env("SUPABASE_URL")}/storage/v1/object/${TMP}/${path}`, { method: "POST", headers: svc({ "Content-Type": mime, "x-upsert": "true" }), body });
      if (!r.ok) {
        const why = storageWhy(await r.text().catch(() => ""));
        const big = r.status === 413 || /size|large|exceed/i.test(why);
        return fail(big ? `Reel is ${(body.length / 1048576).toFixed(0)} MB: bigger than your Supabase file limit (free plan 50 MB). Turn off HD 1080p or make a shorter reel.` : "Could not keep the reel (" + r.status + "): " + why.slice(0, 160), big ? 413 : 502);
      }
      return json({ url: `${env("SUPABASE_URL")}/storage/v1/object/public/${TMP}/${path}`, path });
    }
    // 8) Facebook Page reel (Meta's upload host takes the public link)
    if (a === "metaFb") {
      const b = await req.json();
      const page = String(b.page || ""), tok = String(b.token || ""), url = String(b.url || "");
      if (!/^\d{5,25}$/.test(page) || tok.length < 20) return fail("Connect Facebook again");
      if (!tmpUrlOk(url)) return fail("Bad reel link");
      const st = await graphPost(`${META_V}/${page}/video_reels`, { upload_phase: "start", access_token: tok });
      if (!st.video_id) throw new Error("Facebook did not start the upload");
      const up = await fetch(`https://rupload.facebook.com/video-upload/${META_V}/${st.video_id}`, { method: "POST", headers: { Authorization: "OAuth " + tok, file_url: url } });
      const uj: any = await up.json().catch(() => ({}));
      if (!up.ok || uj.success === false || uj.error) throw new Error("Facebook upload: " + String(uj.error?.message || uj.debug_info?.message || up.status).slice(0, 200));
      const at = Math.round(+b.at || 0), now = Date.now() / 1000;
      const when: Record<string, string> = at > now + 600 && at < now + 29 * 86400 ? { video_state: "SCHEDULED", scheduled_publish_time: String(at) } : { video_state: "PUBLISHED" };
      await graphPost(`${META_V}/${page}/video_reels`, { upload_phase: "finish", video_id: String(st.video_id), ...when, description: String(b.desc || "").slice(0, 5000), access_token: tok });
      return json({ id: String(st.video_id) });
    }
    if (a === "metaDel") {
      const uid = await whoAmI(auth);
      const b = await req.json();
      const path = String(b.path || "");
      if (uid && path.startsWith(uid + "/") && /^[\w-]+\/[\w.-]+$/.test(path)) await tmpDel([path]);
      return json({ ok: true });
    }

    // 5) YouTube's own frames of a public video, for the thumbnail maker
    if (a === "frames") {
      const b = await req.json();
      const id = ytId(String(b.url || ""));
      if (!id) return fail("Bad link");
      const names = ["hq1", "hq2", "hq3"]; // YouTube's own frames from the video (not the uploaded thumbnail, which already has text)
      const imgs = await Promise.all(names.map((n) => toDataUrl(`https://i.ytimg.com/vi/${id}/${n}.jpg`).catch(() => "")));
      return json({ frames: imgs.filter(Boolean) });
    }


    // 6) top thumbnails of similar videos (style references)
    if (a === "refs") {
      const b = await req.json();
      const one = ytId(String(b.url || ""));
      if (one) return json({ refs: [{ id: one, title: "", channel: "", views: 0, thumb: `https://i.ytimg.com/vi/${one}/hqdefault.jpg` }] });
      const key = env("YT_API_KEY");
      if (!key) return fail("no_yt_key", 400);
      const q = String(b.q || "").slice(0, 120) || "free fire";
      const after = new Date(Date.now() - 1000 * 60 * 60 * 24 * 180).toISOString();
      const sr = await fetch(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&order=viewCount&regionCode=IN&safeSearch=moderate&publishedAfter=${encodeURIComponent(after)}&q=${encodeURIComponent(q)}&key=${key}`);
      const sj: any = await sr.json().catch(() => ({}));
      if (!sr.ok) return fail("YouTube search error: " + String(sj.error?.message || sr.status).slice(0, 160), 502);
      const ids = (sj.items || []).map((i: any) => i.id?.videoId).filter(Boolean);
      const views: Record<string, number> = {};
      if (ids.length) {
        const vr = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.join(",")}&key=${key}`);
        const vj: any = await vr.json().catch(() => ({}));
        for (const v of vj.items || []) views[v.id] = Number(v.statistics?.viewCount || 0);
      }
      const refs = (sj.items || []).filter((i: any) => i.id?.videoId).map((i: any) => ({
        id: i.id.videoId, title: String(i.snippet?.title || "").slice(0, 120), channel: String(i.snippet?.channelTitle || "").slice(0, 60),
        views: views[i.id.videoId] || 0, thumb: `https://i.ytimg.com/vi/${i.id.videoId}/hqdefault.jpg`,
      })).sort((x: any, y: any) => y.views - x.views).slice(0, 8);
      return json({ refs });
    }

    // 7) AI designs an original thumbnail from the references + the video
    if (a === "design") {
      const b = await req.json();
      const job = await sbRpc(auth, "yt_take_thumb", { p_source: String(b.text || b.game || "thumbnail").slice(0, 100) });
      const ids = (Array.isArray(b.refs) ? b.refs : []).map((x: any) => ytId("https://youtu.be/" + String(x))).filter(Boolean).slice(0, 4);
      const imgs = (await Promise.all(ids.map((id: string) => b64Url(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`).catch(() => null)))).filter(Boolean) as { mime: string; data: string }[];
      const parts = imgs.map((x) => ({ inlineData: { mimeType: x.mime, data: x.data } }));
      const d = await geminiImages(parts, designPrompt({
        summary: String(b.summary || "").slice(0, 800), titles: (Array.isArray(b.titles) ? b.titles : []).map((t: any) => String(t).slice(0, 100)),
        game: String(b.game || "").slice(0, 40), type: String(b.type || "").slice(0, 40), look: String(b.look || "auto"),
        text: String(b.text || "").slice(0, 30), face: !!b.face, nref: parts.length,
      }));
      return json({ job, design: d, engine: env("CF_ACCOUNT_ID") && env("CF_API_TOKEN") ? "cloudflare" : "free" });
    }

    // 8) draw one picture for the design (call 2-4 times for variants)
    if (a === "gen") {
      const b = await req.json();
      await sbRpc(auth, "yt_thumb_gen", { p_id: String(b.job || "") });
      const d = cleanDesign(b.design || {});
      if (!d.scene) return fail("Make the design first");
      let face: string | null = typeof b.face === "string" && /^[A-Za-z0-9+/=]+$/.test(b.face) ? b.face : null;
      if (face && face.length > 400000) face = null;
      const seed = Math.floor(Number(b.seed) || Math.random() * 1e9) % 2147483647;
      const prompt = genPrompt(d, !!face);
      let image: string | null = null, engine = "cloudflare";
      for (let k = 0; k < 2; k++) {
        const sd = (seed + k * 7919) % 2147483647;
        image = await cfImage(prompt, face, sd); engine = "cloudflare";
        if (!image) { image = await freeImage(genPrompt(d, false), sd); engine = "free"; }
        if (!(await moneyInImage(image))) break;
        if (k === 1) return fail("money_text", 422);
      }
      return json({ image, engine, withFace: engine === "cloudflare" && !!face });
    }


    // 9) a new AI background for a promo poster (admins only; players re-use saved ones)
    if (a === "bg") {
      const b = await req.json();
      await sbRpc(auth, "yt_take_promo", {});
      const seed = Math.floor(Number(b.seed) || Math.random() * 1e9) % 2147483647;
      const prompt = bgPrompt(String(b.kind || "match"), seed);
      let image = await cfImage(prompt, null, seed, 896, 1120);
      let engine = "cloudflare";
      if (!image) { image = await freeImage(prompt, seed, 896, 1120); engine = "free"; }
      if (await moneyInImage(image)) return fail("money_text", 422);
      return json({ image, engine });
    }


    // 10) a complete AI poster (Gemini image) with the exact words of the post (admins only)
    if (a === "poster") {
      const b = await req.json();
      await sbRpc(auth, "yt_take_promo", {});
      const fmt = ["post", "square", "story"].includes(String(b.fmt)) ? String(b.fmt) : "post";
      const imgs: { mime: string; data: string }[] = [];
      const ref = String(b.ref || "");
      if (/^https:\/\/[\w.-]+\.supabase\.co\/storage\/v1\/object\/public\/banners\//.test(ref)) { const x = await b64Url(ref).catch(() => null); if (x) imgs.push(x); }
      const logo = typeof b.logo === "string" && /^[A-Za-z0-9+/=]+$/.test(b.logo) && b.logo.length < 300000 ? b.logo : "";
      if (logo) imgs.push({ mime: "image/png", data: logo });
      const seed = Math.floor(Number(b.seed) || Math.random() * 1e9) % 2147483647;
      // 1) Gemini only when you added a paid key for pictures (GEMINI_IMAGE_KEY)
      const words = b.text || {};
      for (const k of Object.keys(words)) if (typeof words[k] === "string" && !noMoney(words[k])) words[k] = "";
      if (Array.isArray(words.rows)) words.rows = words.rows.filter((r: any) => noMoney(String(r)));
      if (env("GEMINI_IMAGE_KEY")) {
        try { const out = await geminiPoster(posterPrompt(words, fmt, !!logo, imgs.length > (logo ? 1 : 0), seed), imgs, fmt); if (!(await moneyInImage(out.image))) return json({ ...out, engine: "gemini", overlay: false }); }
        catch (_e) { /* fall through to the free one */ }
      }
      // 2) free: Leonardo Phoenix on Cloudflare (about 4 posters a day on the free plan)
      const img = await cfPoster(phoenixPrompt(words, seed), seed, fmt);
      if (!img) return fail("no_free", 400);
      if (await moneyInImage(img)) return fail("money_text", 422);
      return json({ image: img, engine: "phoenix", overlay: true });
    }

    return fail("Unknown action");
  } catch (e) {
    const m = String((e as Error).message || e);
    if (/yt_limit/.test(m)) return fail("yt_limit", 429);
    if (/yt_busy/.test(m)) return fail("yt_busy", 429);
    return fail(m.slice(0, 300), 500);
  }
}

if (typeof Deno !== "undefined" && (Deno as any).serve) Deno.serve(handle);
