#!/usr/bin/env node
/* JIT Reel Studio for PC: long video -> AI finds the best moments -> real 1080p reels made with ffmpeg.
   Needs only Node.js 18+ and ffmpeg (no npm install). Same AI and same account as the JIT ESPORTS app.
   Nothing is kept on the server: the video goes to Google for the AI and is deleted there after. */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SB_URL = 'https://ttzcdffcujamvaaizmmk.supabase.co';
const SB_KEY = 'sb_publishable_SXIF2On5o8BTFyyb8Sh3pw_zO8sSqLF'; // public key (same as in the app)
const PDOM = '@players.arenaboard.app';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOME = path.join(os.homedir(), '.jit-reel-studio');
const SESSION = path.join(HOME, 'session.json');
const SETTINGS = path.join(HERE, 'settings.json');
const VIDEO_EXT = /\.(mp4|mov|mkv|webm|m4v|avi)$/i;
const BASE = process.env.JIT_SB_URL || SB_URL; // tests point this at a local mock
const FF = process.env.FFMPEG || 'ffmpeg', FP = process.env.FFPROBE || 'ffprobe';

const DEF = {
  len: 45, count: 3, lang: 'hinglish', subLang: '',
  style: 'smart', captions: 'word', hook: true, cta: true, ctaText: '',
  zoom: true, cut: true, sfx: true, enhance: true,
  logo: '', logoPos: 'tr', color: '#FFD400',
  size: 1080, fps: 30, quality: 'high',
  outFolder: '', watchFolder: '', font: 'Nirmala UI'
};

/* ---------- small helpers ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mb = (n) => (n >= 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : (n / 1048576).toFixed(1) + ' MB');
const say = (...a) => console.log(...a);
function bar(p, label) {
  const w = 28, f = Math.round(Math.max(0, Math.min(1, p)) * w);
  process.stdout.write('\r  [' + '█'.repeat(f) + '·'.repeat(w - f) + '] ' + Math.round(p * 100) + '% ' + (label || '') + '      ');
}
function loadSettings() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch { }
  return Object.assign({}, DEF, s);
}
function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((r) => rl.question(q, (a) => { rl.close(); r(String(a || '').trim()); }));
}
const cleanPath = (p) => String(p || '').trim().replace(/^["'&\s]+|["'\s]+$/g, '');
function haveTool(bin) { try { return spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0; } catch { return false; } }

/* ---------- login (same account as the app: Free Fire UID + PIN, or email + password) ---------- */
async function authPost(grant, body) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=${grant}`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(j.error_description || j.msg || j.message || ('login failed ' + r.status));
  const s = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
  await fsp.mkdir(HOME, { recursive: true });
  await fsp.writeFile(SESSION, JSON.stringify(s), { mode: 0o600 });
  return s;
}
async function login() {
  say('\n🔐 Login with your JIT ESPORTS account (same as the app).');
  const id = await ask('   Free Fire UID (or email): ');
  if (/@/.test(id)) {
    const pw = await ask('   Password: ');
    await authPost('password', { email: id, password: pw });
  } else {
    if (!/^\d{8,12}$/.test(id)) throw new Error('UID must be 8-12 digits');
    const pin = await ask('   PIN: ');
    if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN must be 4-6 digits');
    await authPost('password', { email: 'p' + id + PDOM, password: 'AB!' + pin + '#' + id });
  }
  say('   ✅ Logged in. (The login stays on this PC only: ' + SESSION + ')');
}
async function token() {
  let s = null;
  try { s = JSON.parse(await fsp.readFile(SESSION, 'utf8')); } catch { }
  if (!s) { await login(); s = JSON.parse(await fsp.readFile(SESSION, 'utf8')); }
  if (Date.now() > s.expires_at - 60000) {
    try { s = await authPost('refresh_token', { refresh_token: s.refresh_token }); }
    catch { say('   Login expired.'); await login(); s = JSON.parse(await fsp.readFile(SESSION, 'utf8')); }
  }
  return s.access_token;
}

/* ---------- the app's server (same "yt-ai" function the app uses) ---------- */
async function fn(a, body, headers = {}) {
  const tok = await token();
  const raw = body instanceof Buffer;
  for (let tr = 0; ; tr++) {
    try {
      const r = await fetch(`${BASE}/functions/v1/yt-ai?a=${a}`, {
        method: 'POST',
        headers: { apikey: SB_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': raw ? 'application/octet-stream' : 'application/json', ...headers },
        body: raw ? body : JSON.stringify(body || {})
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        const m = j.error || ('server ' + r.status);
        throw Object.assign(new Error(m === 'yt_limit' ? 'Daily AI limit reached (admins have no limit).' : m === 'yt_busy' ? 'You already have an AI job running. Wait a minute.' : m), { http: r.status });
      }
      return j;
    } catch (e) {
      if (e.http || tr >= 2) throw e;
      await sleep(1500 * (tr + 1)); // network blip: try again
    }
  }
}
async function rest(pathq, opt = {}) {
  const tok = await token();
  const r = await fetch(`${BASE}/rest/v1/${pathq}`, { method: opt.method || 'GET', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw new Error((j && (j.message || j.error)) || ('server ' + r.status));
  return j;
}

/* ---------- upload: straight from the PC to Google in big pieces (full speed), resumes after a network break ---------- */
async function upload(file) {
  const st0 = await fsp.stat(file), size = st0.size;
  const mime = /\.webm$/i.test(file) ? 'video/webm' : /\.mov$/i.test(file) ? 'video/quicktime' : /\.mkv$/i.test(file) ? 'video/x-matroska' : 'video/mp4';
  const st = await fn('start', { size, mime, name: path.basename(file) });
  const pb = st.chunk || 8388608, piece = Math.max(pb, Math.floor(67108864 / pb) * pb);
  const fh = await fsp.open(file, 'r');
  const t0 = Date.now();
  let off = 0, errs = 0, info = null;
  say(`\n⬆ Uploading ${path.basename(file)} (${mb(size)}) straight to Google…`);
  try {
    while (off < size) {
      const end = Math.min(size, off + piece), fin = end >= size;
      const buf = Buffer.alloc(end - off);
      await fh.read(buf, 0, buf.length, off);
      try {
        const r = await fetch(st.url, { method: 'POST', headers: { 'X-Goog-Upload-Offset': String(off), 'X-Goog-Upload-Command': fin ? 'upload, finalize' : 'upload' }, body: buf });
        if (!r.ok) throw new Error('Google ' + r.status);
        off = end;
        const sec = Math.max(0.5, (Date.now() - t0) / 1000);
        bar(off / size, `${mb(off)} / ${mb(size)} · ${mb(off / sec)}/s`);
        if (fin) { const j = await r.json().catch(() => ({})); const f = j.file || {}; info = { name: f.name, uri: f.uri, mime: f.mimeType || mime, state: f.state }; }
      } catch (e) {
        if (++errs > 6) throw new Error('Upload keeps failing: ' + e.message);
        await sleep(2000 * errs);
        const q = await fn('query', {}, { 'x-up-url': st.url }).catch(() => null);
        if (q && q.status === 'final' && q.file && q.file.name) { info = q.file; off = size; break; }
        if (q && q.received >= 0 && q.received <= size) off = q.received; // continue where Google is
      }
    }
  } finally { await fh.close(); }
  process.stdout.write('\n');
  if (!info || !info.name) {
    const q = await fn('query', {}, { 'x-up-url': st.url }).catch(() => null);
    if (q && q.file && q.file.name) info = q.file; else throw new Error('Upload did not finish');
  }
  let waited = 0;
  while (info.state !== 'ACTIVE') {
    process.stdout.write(`\r  Google is preparing the video… ${waited}s   `);
    await sleep(4000); waited += 4;
    const s = await fn('state', { name: info.name });
    info.state = s.state;
    if (s.state === 'FAILED') throw new Error('Google could not read this video');
    if (waited > 900) throw new Error('Google took too long to prepare the video');
  }
  process.stdout.write('\n');
  return info;
}

/* ---------- AI: find the reel moments (same as the app's Reels tab) ---------- */
async function findClips(src, S, durSec) {
  const base = { len: S.len, count: S.count, lang: S.lang, dur: durSec || 0, subLang: S.subLang || '' };
  let job;
  if (src.url) job = await fn('clips', { src: 'url', url: src.url, ...base });
  else job = await fn('clips', { src: 'file', uri: src.info.uri, name: src.info.name, mime: src.info.mime, fname: src.fname, ...base });
  const t0 = Date.now(), lim = 240000 + Math.max(0, (job.runs || 1) - 1) * 150000;   // long videos: several server runs
  let row = null;
  while (Date.now() - t0 < lim) {
    process.stdout.write(`\r🤖 AI is watching and picking the best moments… ${Math.round((Date.now() - t0) / 1000)}s   `);
    await sleep(3500);
    const q = await rest(`yt_jobs?select=id,status,error&id=eq.${encodeURIComponent(job.job)}`);
    row = (q || [])[0];
    if (row && row.status !== 'working') break;
  }
  process.stdout.write('\n');
  if (!row || row.status === 'working') { await rest('rpc/yt_drop', { method: 'POST', body: { p_id: job.job } }).catch(() => { }); throw new Error('AI took too long. Try again.'); }
  if (row.status === 'error') { await rest('rpc/yt_drop', { method: 'POST', body: { p_id: job.job } }).catch(() => { }); throw new Error(row.error || 'AI error'); }
  const data = await rest('rpc/yt_pop', { method: 'POST', body: { p_id: job.job } });
  return ((data && data.clips) || []).filter((c) => c && c.e > c.s);
}

/* ---------- video info ---------- */
function probe(file) {
  const r = spawnSync(FP, ['-v', 'error', '-show_entries', 'stream=index,codec_type,width,height,r_frame_rate:stream_tags=rotate:stream_side_data=rotation:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('Cannot read this video file (ffprobe): ' + (r.stderr || '').slice(0, 200));
  const j = JSON.parse(r.stdout || '{}');
  const v = (j.streams || []).find((s) => s.codec_type === 'video');
  if (!v) throw new Error('No video track in this file');
  let w = +v.width, h = +v.height;
  const rot = Math.abs(+((v.tags || {}).rotate || ((v.side_data_list || []).find((d) => d.rotation != null) || {}).rotation || 0)) % 180;
  if (rot === 90) [w, h] = [h, w]; // phone videos: ffmpeg turns them upright
  return { w, h, dur: +((j.format || {}).duration || 0), audio: (j.streams || []).some((s) => s.codec_type === 'audio') };
}

/* ---------- the reel's timeline: boring parts cut out, big moments in slow motion ---------- */
export function plan(clip, S) {
  const s = clip.s, e = clip.e;
  let keep = [[s, e]];
  if (S.cut) for (const k of (clip.skip || [])) {
    if (!(k.e > k.s)) continue;
    keep = keep.flatMap(([a, b]) => (k.e <= a || k.s >= b) ? [[a, b]] : [[a, k.s], [k.e, b]].filter(([x, y]) => y - x > 0.05));
  }
  const slows = S.zoom ? (clip.peaks || []).filter((p) => p > s && p < e).map((p) => [Math.max(s, p - 0.5), Math.min(e, p + 0.8)]) : [];
  const pieces = [];
  for (const [a, b] of keep) {
    const cuts = new Set([a, b]);
    for (const [x, y] of slows) { if (x > a && x < b) cuts.add(x); if (y > a && y < b) cuts.add(y); }
    const pts = [...cuts].sort((m, n) => m - n);
    for (let i = 0; i < pts.length - 1; i++) {
      const pa = pts[i], pb = pts[i + 1];
      if (pb - pa < 0.04) continue;
      const mid = (pa + pb) / 2;
      pieces.push({ a: +pa.toFixed(3), b: +pb.toFixed(3), slow: slows.some(([x, y]) => mid >= x && mid <= y) });
    }
  }
  let o = 0;
  for (const p of pieces) { p.o = o; o += (p.b - p.a) * (p.slow ? 2 : 1); }
  const total = o;
  // source time -> reel time (a time inside a cut part lands where the cut is)
  const out = (t) => {
    for (const p of pieces) { if (t < p.a) return p.o; if (t <= p.b) return p.o + (t - p.a) * (p.slow ? 2 : 1); }
    return total;
  };
  return { pieces, total, out };
}

/* ---------- captions, hook and CTA as an .ass subtitle file (burned in by ffmpeg) ---------- */
const noEmoji = (s) => String(s || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{E0020}-\u{E007F}]/gu, '').replace(/\s+/g, ' ').trim();
const assEsc = (s) => noEmoji(s).replace(/[{}\\]/g, '');
const assCol = (hex) => { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '') || [0, 'FF', 'D4', '00']; return `&H00${m[3]}${m[2]}${m[1]}&`.toUpperCase(); };
const assT = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
function wrapWords(words, max) {
  const lines = []; let cur = [];
  for (const w of words) { if (cur.length && (cur.join(' ') + ' ' + w).length > max) { lines.push(cur); cur = []; } cur.push(w); }
  if (cur.length) lines.push(cur);
  return lines;
}
export function makeAss(clip, S, P, W, H) {
  const col = assCol(S.color), red = assCol('#FF3355'), font = S.font || 'Nirmala UI';
  const fsHook = Math.round(W * 0.08), fsSub = Math.round(W * 0.068), fsCta = Math.round(W * 0.05);
  let a = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\n`;
  a += 'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n';
  a += `Style: Hook,${font},${fsHook},${col},&H00FFFFFF&,&H00000000&,&H96000000&,-1,0,0,0,100,100,0,0,1,${Math.round(fsHook * 0.09)},3,8,${Math.round(W * 0.06)},${Math.round(W * 0.06)},${Math.round(H * 0.075)},1\n`;
  a += `Style: Sub,${font},${fsSub},&H00FFFFFF&,&H00FFFFFF&,&H00000000&,&H96000000&,-1,0,0,0,100,100,0,0,1,${Math.round(fsSub * 0.09)},3,2,${Math.round(W * 0.07)},${Math.round(W * 0.07)},${Math.round(H * 0.23)},1\n`;
  a += `Style: Cta,${font},${fsCta},&H00FFFFFF&,&H00FFFFFF&,${red},${red},-1,0,0,0,100,100,0,0,3,${Math.round(fsCta * 0.35)},0,2,40,40,${Math.round(H * 0.1)},1\n\n`;
  a += '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
  const T = P.total, ev = [];
  if (S.hook && clip.hook) {
    const lines = wrapWords(assEsc(clip.hook).toUpperCase().split(' ').filter(Boolean), 16).map((l) => l.join(' ')).join('\\N');
    if (lines) ev.push(`Dialogue: 2,${assT(0)},${assT(T)},Hook,,0,0,0,,{\\fscx60\\fscy60\\t(0,350,\\fscx100\\fscy100)}${lines}`);
  }
  const ctaText = assEsc(S.ctaText || clip.cta || '');
  const ctaAt = S.cta && ctaText ? Math.max(0, T - 2.8) : T;
  const subs = (clip.subs || []).filter((x) => x && x.text && x.t >= clip.s - 0.5 && x.t < clip.e).sort((x, y) => x.t - y.t);
  subs.forEach((sb, i) => {
    const st = P.out(Math.max(clip.s, sb.t));
    let en = i + 1 < subs.length ? P.out(subs[i + 1].t) : T;
    en = Math.min(en, st + 4.5, ctaAt);
    if (en - st < 0.15) return;
    const words = assEsc(sb.text).toUpperCase().split(' ').filter(Boolean);
    if (!words.length) return;
    if (S.captions === 'classic') { ev.push(`Dialogue: 1,${assT(st)},${assT(en)},Sub,,0,0,0,,${wrapWords(words, 22).map((l) => l.join(' ')).join('\\N')}`); return; }
    // one event per spoken word: the word being said is highlighted (time shared by word length)
    const wt = words.map((w) => w.length + 2), sum = wt.reduce((x, y) => x + y, 0);
    let t = st;
    const lines = wrapWords(words, 22);
    words.forEach((w, k) => {
      const d = (en - st) * wt[k] / sum;
      let n = 0;
      const txt = lines.map((ln) => ln.map((x) => {
        const on = n++ === k;
        if (!on) return x;
        return S.captions === 'box' ? `{\\3c${red}\\bord${Math.round(fsSub * 0.22)}}${x}{\\r}` : `{\\c${col}\\fscx114\\fscy114}${x}{\\r}`;
      }).join(' ')).join('\\N');
      ev.push(`Dialogue: 1,${assT(t)},${assT(t + d)},Sub,,0,0,0,,${txt}`);
      t += d;
    });
  });
  if (S.cta && ctaText && T > 3) ev.push(`Dialogue: 3,${assT(ctaAt)},${assT(T)},Cta,,0,0,0,,{\\fad(250,0)\\move(${W / 2},${H * 0.95},${W / 2},${H * 0.9},0,300)}  ${ctaText.toUpperCase()}  `);
  return a + ev.join('\n') + '\n';
}

/* ---------- picture layout for one piece of the video (same looks as the app) ---------- */
function focusExpr(clip, a, cw, W0) {
  // where the action is (0..1 across the frame), as a time formula for ffmpeg's crop
  const pts = (clip.focus || []).filter((f) => f && isFinite(f.t) && isFinite(f.x)).map((f) => ({ t: f.t - a, x: Math.max(0, Math.min(1, f.x)) })).sort((m, n) => m.t - n.t);
  const px = (x) => Math.max(0, Math.min(W0 - cw, x * W0 - cw / 2)).toFixed(1);
  if (!pts.length) return px(0.5);
  if (pts.length === 1) return px(pts[0].x);
  let e = px(pts[pts.length - 1].x);
  for (let i = pts.length - 2; i >= 0; i--) {
    const p = pts[i], q = pts[i + 1], dt = Math.max(0.01, q.t - p.t);
    const lin = `(${px(p.x)}+(${px(q.x)}-${px(p.x)})*(t-${p.t.toFixed(2)})/${dt.toFixed(2)})`;
    e = `if(lt(t\\,${q.t.toFixed(2)})\\,${i === 0 ? `if(lt(t\\,${p.t.toFixed(2)})\\,${px(p.x)}\\,${lin})` : lin}\\,${e})`;
  }
  return e;
}
export function pieceFilter(i, p, clip, S, V, W, H) {
  const ev = (n) => Math.round(n / 2) * 2;
  const enh = S.enhance ? ',eq=contrast=1.08:saturation=1.22:brightness=0.02' : '';
  const z = p.slow ? `,crop=iw/1.18:ih/1.18,scale=${W}:${H}` : '';
  const tail = `${z},setsar=1,fps=${S.fps},format=yuv420p${p.slow ? ',setpts=2*PTS' : ''}[v${i}]`;
  const cam = S.style === 'game' && clip.cam && clip.cam.w > 0 && clip.cam.h > 0 ? clip.cam : null;
  if (cam) {
    const top = ev(H * 0.36), hb = H - top;
    const cx = Math.round(cam.x * V.w), cy = Math.round(cam.y * V.h), cww = Math.max(16, ev(cam.w * V.w)), chh = Math.max(16, ev(cam.h * V.h));
    const gw = Math.min(V.w, ev(V.h * W / hb));
    return `[${i}:v]split[c${i}][g${i}];[c${i}]crop=${cww}:${chh}:${cx}:${cy},scale=${W}:${top}:force_original_aspect_ratio=increase,crop=${W}:${top}[t${i}];` +
      `[g${i}]crop=${gw}:${V.h}:'${focusExpr(clip, p.a, gw, V.w)}':0,scale=${W}:${hb}:force_original_aspect_ratio=increase,crop=${W}:${hb}[b${i}];` +
      `[t${i}][b${i}]vstack,drawbox=x=0:y=${top - 3}:w=${W}:h=6:color=0xFF3355:t=fill${enh}${tail}`;
  }
  if (S.style === 'blur') {
    return `[${i}:v]split[k${i}][f${i}];[k${i}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2,eq=brightness=-0.08[bg${i}];` +
      `[f${i}]scale=${W}:-2[fg${i}];[bg${i}][fg${i}]overlay=(W-w)/2:(H-h)/2${enh}${tail}`;
  }
  // smart = follows the action, crop = center
  const cw = Math.min(V.w, ev(V.h * 9 / 16));
  const x = S.style === 'crop' ? String(Math.max(0, (V.w - cw) / 2)) : focusExpr(clip, p.a, cw, V.w);
  return `[${i}:v]crop=${cw}:${V.h}:'${x}':0,scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}${enh}${tail}`;
}

/* ---------- sound effects made here (no music, no copyright problem) ---------- */
function makeSfx(dir) {
  const w = path.join(dir, 'whoosh.wav'), h = path.join(dir, 'hit.wav');
  spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='(random(0)*2-1)*0.5*sin(PI*t/0.55)':s=48000:d=0.55", '-af', 'bandpass=f=1400:width_type=o:w=2,volume=2.2', '-ac', '2', w]);
  spawnSync(FF, ['-v', 'error', '-y', '-f', 'lavfi', '-i', "aevalsrc='0.9*sin(2*PI*(42+118*exp(-t*9))*t)*exp(-t*8)+0.25*(random(0)*2-1)*exp(-t*70)':s=48000:d=0.4", '-ac', '2', h]);
  return { w, h };
}

/* ---------- run ffmpeg with a progress bar ---------- */
function runFF(args, cwd, total, label) {
  return new Promise((res, rej) => {
    const p = spawn(FF, ['-hide_banner', '-y', ...args], { cwd });
    let err = '';
    p.stderr.on('data', (d) => {
      const s = d.toString(); err = (err + s).slice(-4000);
      const m = /time=(\d+):(\d+):([\d.]+)/.exec(s);
      if (m && total > 0) bar(Math.min(1, (+m[1] * 3600 + +m[2] * 60 + +m[3]) / total), label);
    });
    p.on('error', (e) => rej(new Error('ffmpeg not found. Install it: winget install Gyan.FFmpeg  (' + e.message + ')')));
    p.on('close', (c) => { if (c === 0) { if (total > 0) bar(1, label); process.stdout.write('\n'); res(); } else rej(new Error('ffmpeg failed:\n' + err.split('\n').slice(-8).join('\n'))); });
  });
}

/* ---------- make one reel ---------- */
export async function render(file, V, clip, S, outPath) {
  const W = S.size >= 1080 ? 1080 : 720, H = W === 1080 ? 1920 : 1280;
  const P = plan(clip, S);
  if (!P.pieces.length) throw new Error('nothing left after cutting');
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), 'jitreel-'));
  try {
    await fsp.writeFile(path.join(tmp, 'subs.ass'), makeAss(clip, S, P, W, H), 'utf8');
    const args = [];
    P.pieces.forEach((p) => args.push('-ss', p.a.toFixed(3), '-t', (p.b - p.a).toFixed(3), '-i', file));
    const n = P.pieces.length;
    let fc = P.pieces.map((p, i) => pieceFilter(i, p, clip, S, V, W, H)).join(';') + ';';
    P.pieces.forEach((p, i) => {
      const d = (p.b - p.a).toFixed(3);
      fc += V.audio ? `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${d},apad=whole_dur=${d}${p.slow ? ',atempo=0.5' : ''}[a${i}];`
        : `anullsrc=r=48000:cl=stereo,atrim=0:${(+d * (p.slow ? 2 : 1)).toFixed(3)}[a${i}];`;
    });
    fc += P.pieces.map((p, i) => `[v${i}][a${i}]`).join('') + `concat=n=${n}:v=1:a=1[cv][ca];[cv]subtitles=subs.ass[sv]`;
    let vOut = '[sv]', idx = n;
    if (S.logo && fs.existsSync(S.logo)) {
      args.push('-i', path.resolve(S.logo));
      const lw = Math.round(W * 0.14), m = Math.round(W * 0.035), pos = S.logoPos || 'tr';
      const x = pos[1] === 'l' ? m : `W-w-${m}`, y = pos[0] === 't' ? m : `H-h-${m + Math.round(H * 0.03)}`;
      fc += `;[${idx}:v]scale=${lw}:-1,format=rgba,colorchannelmixer=aa=0.92[lg];${vOut}[lg]overlay=${x}:${y}[lv]`;
      vOut = '[lv]'; idx++;
    }
    let aOut = '[ca]';
    if (S.sfx) {
      const fx = makeSfx(tmp), events = [];
      if (S.hook && clip.hook) events.push(['w', 0, 1]);
      for (const pk of P.pieces.filter((p) => p.slow)) {
        const peak = (clip.peaks || []).find((x) => x >= pk.a && x <= pk.b);
        if (peak != null) events.push(['h', P.out(peak), 1]);
      }
      if (S.cut) for (let i = 1; i < P.pieces.length; i++) if (P.pieces[i].a - P.pieces[i - 1].b > 0.3) events.push(['w', P.pieces[i].o, 0.45]);
      if (events.length) {
        args.push('-i', fx.w, '-i', fx.h);
        const wI = idx, hI = idx + 1; idx += 2;
        const wn = events.filter((e) => e[0] === 'w').length, hn = events.length - wn;
        if (wn) fc += `;[${wI}:a]asplit=${wn}${events.filter((e) => e[0] === 'w').map((_, k) => `[w${k}]`).join('')}`;
        if (hn) fc += `;[${hI}:a]asplit=${hn}${events.filter((e) => e[0] === 'h').map((_, k) => `[h${k}]`).join('')}`;
        let wk = 0, hk = 0;
        const labs = events.map((e, k) => {
          const src = e[0] === 'w' ? `[w${wk++}]` : `[h${hk++}]`, ms = Math.round(e[1] * 1000);
          fc += `;${src}adelay=${ms}|${ms},volume=${e[2]}[e${k}]`;
          return `[e${k}]`;
        });
        fc += `;[ca]${labs.join('')}amix=inputs=${labs.length + 1}:normalize=0:duration=first[ma]`;
        aOut = '[ma]';
      }
    }
    const hq = S.quality !== 'fast';
    args.push('-filter_complex', fc, '-map', vOut, '-map', aOut,
      '-c:v', 'libx264', '-preset', hq ? 'medium' : 'veryfast', '-crf', hq ? '18' : '21', '-pix_fmt', 'yuv420p', '-r', String(S.fps),
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', P.total.toFixed(3), outPath);
    await runFF(args, tmp, P.total, path.basename(outPath));
    // cover: the big moment (or 1.5 s in), already with the hook text on it
    const at = (clip.peaks || []).length ? P.out(clip.peaks[0]) : Math.min(1.5, P.total / 2);
    spawnSync(FF, ['-v', 'error', '-y', '-ss', at.toFixed(2), '-i', outPath, '-frames:v', '1', '-q:v', '3', outPath.replace(/\.mp4$/i, '-cover.jpg')]);
    return P;
  } finally { await fsp.rm(tmp, { recursive: true, force: true }).catch(() => { }); }
}

/* ---------- one video, start to end ---------- */
const slug = (s) => noEmoji(s).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'reel';
export async function processVideo(file, S, opts = {}) {
  file = path.resolve(file);
  if (!fs.existsSync(file)) throw new Error('File not found: ' + file);
  const V = probe(file);
  say(`\n🎬 ${path.basename(file)} · ${V.w}×${V.h} · ${Math.round(V.dur / 60)} min`);
  const clips = opts.clips || await findClips(opts.url ? { url: opts.url } : { info: await upload(file), fname: path.basename(file) }, S, V.dur);
  if (!clips.length) throw new Error('AI did not find good moments in this video.');
  say(`✨ ${clips.length} reel moments found`);
  const outDir = opts.outDir || S.outFolder || path.join(path.dirname(file), 'JIT Reels');
  await fsp.mkdir(outDir, { recursive: true });
  const base = path.basename(file).replace(/\.[^.]+$/, '');
  const done = [];
  for (let k = 0; k < clips.length; k++) {
    const c = clips[k];
    if (c.e > V.dur + 0.5) { say(`  ⚠ moment ${k + 1} is after the end of this file, skipped`); continue; }
    const name = `${slug(base)}-reel-${k + 1}-${slug(c.hook || c.title)}.mp4`, out = path.join(outDir, name);
    say(`\n✂ Reel ${k + 1}/${clips.length}: ${noEmoji(c.hook || c.title || '')}  (${Math.round(c.e - c.s)}s${(c.peaks || []).length && S.zoom ? ' · zoom ' + c.peaks.length : ''}${(c.skip || []).length && S.cut ? ' · cut ' + Math.round(c.skip.reduce((a, x) => a + x.e - x.s, 0)) + 's' : ''})`);
    try {
      await render(file, V, c, S, out);
      const txt = [noEmoji(c.title || c.hook || ''), '', String(c.caption || '').trim(), '', 'Score: ' + (c.score || '-') + (c.why ? ' · ' + c.why : '')].join('\n');
      await fsp.writeFile(out.replace(/\.mp4$/i, '.txt'), txt, 'utf8');
      done.push(out);
    } catch (e) { say('  ⚠ ' + e.message); }
  }
  say(`\n✅ ${done.length} reels ready in: ${outDir}`);
  return { outDir, done };
}

/* ---------- watch a folder (e.g. Google Drive for desktop) for new videos ---------- */
async function watch(dir, S) {
  dir = path.resolve(dir);
  if (!fs.existsSync(dir)) throw new Error('Folder not found: ' + dir);
  const stateF = path.join(dir, '.jit-reels-done.json');
  let doneSet = {};
  try { doneSet = JSON.parse(fs.readFileSync(stateF, 'utf8')); } catch { }
  const seen = {};
  say(`\n👀 Watching ${dir}\n   New videos here become reels in "${path.join(dir, 'JIT Reels')}". Press Ctrl+C to stop.`);
  for (; ;) {
    let names = [];
    try { names = fs.readdirSync(dir).filter((n) => VIDEO_EXT.test(n)); } catch { }
    for (const n of names) {
      const f = path.join(dir, n);
      let st; try { st = fs.statSync(f); } catch { continue; }
      const key = n + '|' + st.size;
      if (doneSet[key]) continue;
      // still copying/syncing? wait until the size stays the same and it is a bit old
      if (seen[n] !== st.size || Date.now() - st.mtimeMs < 30000) { seen[n] = st.size; continue; }
      try { await processVideo(f, S, { outDir: path.join(dir, 'JIT Reels') }); doneSet[key] = Date.now(); }
      catch (e) { say('⚠ ' + n + ': ' + e.message); doneSet[key] = -Date.now(); }
      fs.writeFileSync(stateF, JSON.stringify(doneSet));
    }
    await sleep(20000);
  }
}

/* ---------- menu ---------- */
function openFolder(d) { try { spawn(process.platform === 'win32' ? 'explorer' : 'xdg-open', [d], { detached: true, stdio: 'ignore' }).unref(); } catch { } }
async function menu() {
  if (!haveTool(FF) || !haveTool(FP)) { say('⚠ ffmpeg is not installed. Open PowerShell and run:  winget install Gyan.FFmpeg   then open this again.'); await ask('Press Enter to close'); return; }
  for (; ;) {
    const S = loadSettings();
    say('\n========== JIT Reel Studio (PC) ==========');
    say(` Settings: ${S.len}s × ${S.count} reels · ${S.style} · captions ${S.captions} · ${S.size}p ${S.fps}fps · zoom ${S.zoom ? 'on' : 'off'} · cut ${S.cut ? 'on' : 'off'} · sound fx ${S.sfx ? 'on' : 'off'}`);
    say(' 1) Make reels from a video file');
    say(' 2) Video is already on YouTube (no upload: paste link + choose the same file)');
    say(' 3) Watch a folder (new videos become reels by themselves)');
    say(' 4) Change settings');
    say(' 5) Login / switch account');
    say(' 0) Exit');
    const c = await ask('Choose: ');
    try {
      if (c === '1') { const f = cleanPath(await ask('Drag the video file here and press Enter: ')); const r = await processVideo(f, S); openFolder(r.outDir); }
      else if (c === '2') { const u = await ask('YouTube link: '); if (!/youtu\.?be/.test(u)) throw new Error('Not a YouTube link'); const f = cleanPath(await ask('Drag the SAME video file here: ')); const r = await processVideo(f, S, { url: u }); openFolder(r.outDir); }
      else if (c === '3') { const d = cleanPath(await ask(`Folder to watch${S.watchFolder ? ' [' + S.watchFolder + ']' : ''}: `)) || S.watchFolder; await watch(d, S); }
      else if (c === '4') { if (!fs.existsSync(SETTINGS)) fs.writeFileSync(SETTINGS, JSON.stringify(DEF, null, 2)); spawn(process.platform === 'win32' ? 'notepad' : 'nano', [SETTINGS], { stdio: 'inherit' }); say('Save the file, then choose again.'); await ask('Press Enter when done'); }
      else if (c === '5') { await login(); }
      else if (c === '0' || c === '') return;
    } catch (e) { say('\n⚠ ' + e.message); }
  }
}

/* command line: node studio.mjs [video] | --watch <folder> | --url <link> <video> | --login */
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const a = process.argv.slice(2), S = loadSettings();
  (async () => {
    if (!a.length) return menu();
    if (a[0] === '--login') return login();
    if (a[0] === '--watch') return watch(a[1] || S.watchFolder, S);
    if (a[0] === '--url') return processVideo(a[2], S, { url: a[1] });
    if (a[0] === '--clips') return processVideo(a[2], S, { clips: JSON.parse(fs.readFileSync(a[1], 'utf8')), outDir: a[3] });
    return processVideo(a[0], S);
  })().catch((e) => { say('\n⚠ ' + e.message); process.exitCode = 1; });
}
