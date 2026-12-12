#!/usr/bin/env python3
"""Builds arenaboard-online.html from the offline arenaboard.html by swapping the data layer."""
import re, sys
SRC = '/home/claude/arena/arenaboard.html'
OUT = '/home/claude/online/arenaboard-online.html'
SB_URL = 'https://ttzcdffcujamvaaizmmk.supabase.co'
SB_KEY = 'sb_publishable_SXIF2On5o8BTFyyb8Sh3pw_zO8sSqLF'
s = open(SRC, encoding='utf-8').read()

def cut(a, b, new):
    """replace text from marker a (inclusive) up to marker b (exclusive)"""
    global s
    i = s.index(a); j = s.index(b, i)
    s = s[:i] + new + s[j:]

def rep(old, new, count=1):
    global s
    if old not in s:
        sys.exit('NOT FOUND: ' + old[:80])
    s = s.replace(old, new, count)

# ---------- extra strings ----------
rep("edit:['Edit','এডিট'],", """edit:['Edit','এডিট'],
signIn:['Sign in','সাইন ইন'],signUp:['Create account','অ্যাকাউন্ট খুলুন'],email:['Email','ইমেইল'],password:['Password (min 6)','পাসওয়ার্ড (অন্তত ৬)'],
logout:['Log out','লগ আউট'],checkEmail:['Account created! Check your email to confirm, then sign in.','অ্যাকাউন্ট হয়েছে! ইমেইল কনফার্ম করে সাইন ইন করুন।'],
connecting:['Connecting…','কানেক্ট হচ্ছে…'],offline:['Cannot reach the server. Check your internet and try again.','সার্ভারে পৌঁছানো যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।'],retry:['Retry','আবার চেষ্টা'],
syncNow:['Sync now','এখন সিঙ্ক'],account:['Account','অ্যাকাউন্ট'],haveAcc:['Already have an account?','অ্যাকাউন্ট আছে?'],noAcc:['New here?','নতুন?'],
roomSoon:['Room ID appears here {n} min before start.','শুরুর {n} মিনিট আগে রুম আইডি এখানে আসবে।'],
adminHow:['To become admin, run the one-line SQL from the setup guide in Supabase.','অ্যাডমিন হতে সেটআপ গাইডের এক লাইনের SQL Supabase-এ চালান।'],
working:['Working…','হচ্ছে…'],onlineNote:['Online: everyone sees the same matches in real time.','অনলাইন: সবাই একই ম্যাচ রিয়েলটাইমে দেখে।'],""")

# ---------- storage → online layer ----------
cut("/* ============ storage ============ */", "/* ============ helpers ============ */", r"""/* ============ online storage (Supabase) ============ */
var SB_URL='__SB_URL__',SB_KEY='__SB_KEY__';
var PREF_KEY='arenaboard.prefs';
var PREF=(function(){try{return JSON.parse(localStorage.getItem(PREF_KEY)||'{}')}catch(e){return {}}})();
PREF.lang=PREF.lang||'en';PREF.theme=PREF.theme||'dark';PREF.notified=PREF.notified||{};
function savePref(){try{localStorage.setItem(PREF_KEY,JSON.stringify(PREF))}catch(e){}}
function now(){return Date.now()}
function uid(p){return (p||'x')+now().toString(36)+Math.random().toString(36).slice(2,6)}
function newId(){try{if(crypto.randomUUID)return crypto.randomUUID()}catch(e){}var b=new Uint8Array(16);crypto.getRandomValues(b);b[6]=b[6]&15|64;b[8]=b[8]&63|128;var h=[].map.call(b,function(x){return (x+256).toString(16).slice(1)}).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
function save(){savePref()}
function fresh(){return {v:1,settings:{lang:PREF.lang,theme:PREF.theme,reveal:10,season:1},me:{pid:null,role:'player',notified:PREF.notified,notif:false},players:[],teams:[],matches:[],tourneys:[],templates:[],reports:[],ann:[],archive:[]}}
var S=fresh();
var sb=null,SESSION=null,MYPROFILE=null,NET='connecting',busy=false;
function loadScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function libLoad(){if(window.supabase&&window.supabase.createClient)return Promise.resolve();
  return loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js').catch(function(){return loadScript('https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.min.js')})}
async function fetchAll(table){var out=[],from=0,step=1000;for(;;){var r=await sb.from(table).select('*').range(from,from+step-1);if(r.error)throw r.error;out=out.concat(r.data||[]);if(!r.data||r.data.length<step)break;from+=step}return out}
function ts(x){return x?Date.parse(x):0}
async function pull(){
  if(!sb||!SESSION)return;
  var names=['app_settings','profiles','teams','team_codes','matches','match_entries','results','match_rooms','tournaments','templates','reports','announcements'];
  var r=await Promise.all(names.map(fetchAll));
  var st=r[0][0]||{},pr=r[1],tm=r[2],tc=r[3],ma=r[4],en=r[5],rs=r[6],rm=r[7],tr=r[8],tp=r[9],rp=r[10],an=r[11];
  S.settings.reveal=st.reveal_min||10;S.settings.season=st.season||1;S.archive=st.archive||[];
  S.players=pr.map(function(p){return {id:p.id,ign:p.ign,uid:p.game_uid,role:p.role,banned:p.banned,trust:p.trust,warns:p.warns,teamId:p.team_id,created:ts(p.created_at)}});
  var codes={};tc.forEach(function(c){codes[c.team_id]=c.code});
  S.teams=tm.map(function(t){return {id:t.id,name:t.name,tag:t.tag,captain:t.captain,code:codes[t.id]||'',created:ts(t.created_at),
    members:S.players.filter(function(p){return p.teamId===t.id}).sort(function(a,b){return a.created-b.created}).map(function(p){return p.id})}});
  var ents={},ress={},rooms={};
  en.forEach(function(e){(ents[e.match_id]=ents[e.match_id]||[]).push({id:e.id,k:e.kind,ref:e.kind==='p'?e.player_id:e.team_id,ts:ts(e.created_at)})});
  rs.forEach(function(x){(ress[x.match_id]=ress[x.match_id]||[]).push({eid:x.entry_id,pos:x.pos,kills:x.kills,mk:x.member_kills||{},pts:x.pts})});
  rm.forEach(function(x){rooms[x.match_id]={id:x.room_id,pass:x.room_pass}});
  S.matches=ma.map(function(m){return {id:m.id,title:m.title,mode:m.mode,map:m.map,start:ts(m.start_at),slots:m.slots,prize:m.prize,sponsor:m.sponsor,killPts:m.kill_pts,pp:m.place_pts||[],minR:m.min_rating,maxR:m.max_rating,
    room:rooms[m.id]||{id:'',pass:''},yt:m.yt,tid:m.tournament_id,stage:m.stage,status:m.status,entries:(ents[m.id]||[]).sort(function(a,b){return a.ts-b.ts}),results:ress[m.id]||[],flags:m.flags||[],season:m.season,tpl:m.tpl_key}});
  S.tourneys=tr.map(function(t){return {id:t.id,name:t.name,mode:t.mode,slots:t.slots,prize:t.prize,sponsor:t.sponsor,gap:t.gap,finalsCount:t.finals_count,maps:t.maps,stages:t.stages||[],created:ts(t.created_at)}}).sort(function(a,b){return a.created-b.created});
  S.templates=tp.map(function(t){return {id:t.id,title:t.title,mode:t.mode,map:t.map,time:t.time,days:t.days,prize:t.prize,sponsor:t.sponsor}});
  S.reports=rp.map(function(x){return {id:x.id,matchId:x.match_id,reporter:x.reporter,target:x.target,reason:x.reason,evidence:x.evidence,note:x.note,status:x.status,ts:ts(x.created_at)}});
  S.ann=an.map(function(a){return {id:a.id,text:a.text,ts:ts(a.created_at)}}).sort(function(a,b){return a.ts-b.ts});
  MYPROFILE=byId(S.players,SESSION.user.id);
  S.me.pid=MYPROFILE?MYPROFILE.id:null;
  S.me.role=(MYPROFILE&&MYPROFILE.role==='admin'&&PREF.adminView)?'admin':'player';
  NET='ok';
}
var pullTimer=null;
function schedulePull(){clearTimeout(pullTimer);pullTimer=setTimeout(function(){pull().then(rerender).catch(function(){})},400)}
function rerender(){var openM=openMatchId,openT=openTourneyId,hasModal=!!$('layer').innerHTML,typing=document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if(hasModal&&typing)return; render(); if(hasModal&&openM&&!$('layer').querySelector('.rpos'))openMatch(openM); else if(hasModal&&openT)openTourney(openT)}
async function run(fn,okMsg){
  if(busy){toast(t('working'));return false}busy=true;window.__busy=1;document.body.style.cursor='progress';
  try{var r=await fn();if(r&&r.error)throw r.error;await pull();closeModal();render();if(okMsg)toast(okMsg);return true}
  catch(e){toast('⚠ '+niceErr(e));return false}
  finally{busy=false;window.__busy=0;document.body.style.cursor=''}
}
function niceErr(e){var m=(e&&(e.message||e.error_description))||String(e);
  if(/profiles_game_uid_key/.test(m))return t('uidTaken');
  if(/Failed to fetch|NetworkError|Load failed/i.test(m))return t('offline');
  if(/Invalid login credentials/i.test(m))return S.settings.lang==='en'?'Wrong email or password.':'ইমেইল বা পাসওয়ার্ড ভুল।';
  if(/Email not confirmed/i.test(m))return S.settings.lang==='en'?'Confirm your email first (check inbox).':'আগে ইমেইল কনফার্ম করুন।';
  return m}
async function rpc(name,args){var r=await sb.rpc(name,args);if(r.error)throw r.error;return r.data}
async function q(p){var r=await p;if(r.error)throw r.error;return r.data}
""")

# me / isAdmin unchanged semantics; offline helpers fine.

# ---------- seed demo removed ----------
cut("/* ============ seed demo ============ */", "/* entries use", "")

# ---------- templates ----------
cut("/* ============ templates → matches ============ */", "/* ============ join / leave ============ */", r"""/* ============ templates → matches (admin, server-side upsert) ============ */
async function runTemplates(){
  if(!isAdmin()||!S.templates.length)return 0;
  var rows=[];
  S.templates.forEach(function(tp){
    for(var d=0;d<3;d++){
      var day=new Date();day.setDate(day.getDate()+d);var hm=(tp.time||'21:00').split(':');day.setHours(+hm[0],+hm[1]||0,0,0);
      if(day.getTime()<now()||tp.days.indexOf(day.getDay())<0)continue;
      var key=tp.id+'@'+day.getFullYear()+'-'+(day.getMonth()+1)+'-'+day.getDate();
      if(S.matches.some(function(m){return m.tpl===key}))continue;
      rows.push({title:tp.title,mode:tp.mode,map:tp.map||'Bermuda',start_at:day.toISOString(),slots:defSlots(tp.mode),prize:tp.prize||'',sponsor:tp.sponsor||'',season:S.settings.season,tpl_key:key});
    }
  });
  if(!rows.length)return 0;
  await q(sb.from('matches').upsert(rows,{onConflict:'tpl_key',ignoreDuplicates:true}));
  return rows.length;
}
""")

# ---------- join / leave ----------
rep("function joinMatch(m){var err=canJoin(m);if(err){toast(err);return}var ref=myEntryRef(m.mode);m.entries.push({id:uid('e'),k:ref.k,ref:ref.id,ts:now()});save();askNotif();toast(t('joinedOk'))}",
    "function joinMatch(m){var err=canJoin(m);if(err){toast(err);return}askNotif();return run(function(){return rpc('join_match',{p_match:m.id})},t('joinedOk')).then(function(ok){if(ok)openMatch(m.id)})}")
rep("function leaveMatch(m){var p=me();var e=p&&inMatch(m,p.id);if(!e)return;if(e.k==='t'&&TM(e.ref).captain!==p.id){toast(t('needCaptain'));return}m.entries=m.entries.filter(function(x){return x!==e});save();toast(t('leftOk'))}",
    "function leaveMatch(m){return run(function(){return rpc('leave_match',{p_match:m.id})},t('leftOk')).then(function(ok){if(ok)openMatch(m.id)})}")

# ---------- tournaments ----------
cut("function makeStageMatches(tr,si){", "/* ============ results: scoring", r"""function stageMatchRows(tr,st,si){
  var rows=[];st.matchIds=[];
  for(var i=0;i<st.count;i++){var id=newId();st.matchIds.push(id);
    rows.push({id:id,title:tr.name+' · '+st.name+' '+(i+1),mode:tr.mode,map:tr.maps[i%tr.maps.length],start_at:new Date(st.start+i*tr.gap*6e4).toISOString(),slots:Math.max(1,Math.min(200,si===0?tr.slots:st.entrants.length)),prize:tr.prize,sponsor:tr.sponsor,tournament_id:tr.id,stage:si,season:S.settings.season})}
  return rows;
}
function tourneyRegister(tr){
  var p=me();if(!p){toast(t('needProfile'));return}if(p.banned){toast(t('banned'));return}
  askNotif();return run(function(){return rpc('register_tournament',{p_tid:tr.id})},t('joinedOk')).then(function(ok){if(ok)openTourney(tr.id)});
}
function advanceTourney(tr){
  var si=tr.stages.length-1,st=tr.stages[si];
  if(st.matchIds.some(function(id){var m=M(id);return m&&m.status!=='completed'&&m.status!=='cancelled'})){toast(t('stageDone'));return}
  var top=tourneyStandings(tr,si).slice(0,st.qualify).map(function(r){return r.ref});
  var fin={name:'Finals',count:tr.finalsCount,qualify:1,entrants:top,matchIds:[],start:Math.max(now()+30*6e4,st.start+st.count*tr.gap*6e4+60*6e4)};
  var rows=stageMatchRows(tr,fin,tr.stages.length);
  var ents=[];fin.matchIds.forEach(function(mid){top.forEach(function(r){ents.push({match_id:mid,kind:r.k,player_id:r.k==='p'?r.id:null,team_id:r.k==='t'?r.id:null})})});
  var stages=tr.stages.concat([fin]);
  return run(async function(){await q(sb.from('matches').insert(rows));if(ents.length)await q(sb.from('match_entries').insert(ents));await q(sb.from('tournaments').update({stages:stages}).eq('id',tr.id))}).then(function(ok){if(ok)openTourney(tr.id)});
}

""")

# ---------- publish results ----------
cut("function publishResults(m,rows){", "function lev(a,b){", r"""function publishResults(m,rows){
  var seen={};for(var i=0;i<rows.length;i++){if(seen[rows[i].pos]){toast(t('posDup'));return Promise.resolve(false)}seen[rows[i].pos]=1}
  derive();
  var flags=[];
  rows.forEach(function(r){
    r.pts=(m.pp[r.pos-1]||0)+r.kills*m.killPts;
    var e=byId(m.entries,r.eid);
    entryPlayers(e).forEach(function(pid){
      var p=P(pid);if(!p)return;var s=pst(pid);var k=e.k==='p'?r.kills:((r.mk&&r.mk[pid])||0);
      var avg=s.m>=3?s.kills/s.m:2;
      if(k>=8&&k>Math.max(10,avg*3))flags.push({pid:pid,code:'f_kills',v:k});
      if(p.banned)flags.push({pid:pid,code:'f_banned'});
      if(S.reports.some(function(x){return x.target===pid&&x.status==='open'}))flags.push({pid:pid,code:'f_reports'});
    });
  });
  var payload=rows.map(function(r){return {entry_id:r.eid,pos:r.pos,kills:r.kills,member_kills:r.mk||{},pts:r.pts}});
  return run(function(){return rpc('publish_results',{p_match:m.id,p_rows:payload,p_flags:flags})},t('published'));
}
""")

# ---------- reminders: fetch rooms when the reveal window opens ----------
rep("function tick(){", "var lastRoomPull=0;\nfunction tick(){")
rep("  var p=me();if(!p)return;\n  S.matches.forEach(function(m){\n    if(matchStatus(m)!=='upcoming'||!inMatch(m,p.id)||!m.room.id||S.me.notified[m.id])return;",
    "  var p=me();if(!p)return;\n  if(now()-lastRoomPull>20000&&S.matches.some(function(m){return matchStatus(m)==='upcoming'&&inMatch(m,p.id)&&!m.room.id&&now()>=m.start-S.settings.reveal*6e4})){lastRoomPull=now();schedulePull()}\n  S.matches.forEach(function(m){\n    if(matchStatus(m)!=='upcoming'||!inMatch(m,p.id)||!m.room.id||S.me.notified[m.id])return;")

# ---------- render tweaks ----------
rep("function render(){\n  document.documentElement.setAttribute('data-theme',S.settings.theme);",
    "function render(){\n  S.settings.lang=PREF.lang;S.settings.theme=PREF.theme;\n  document.documentElement.setAttribute('data-theme',S.settings.theme);\n  if(NET!=='ok'||!SESSION){$('tabs').innerHTML='';$('app').innerHTML=vGate();return}")
# room box: server hides room until reveal
cut("function roomBox(m){", "function vMatches(){", r"""function roomBox(m){
  var p=me(),joined=p&&inMatch(m,p.id);
  if(!isAdmin()&&!joined)return '';
  var st=matchStatus(m);if(st==='completed'||st==='cancelled')return '';
  var revealAt=m.start-S.settings.reveal*6e4;
  if(!isAdmin()&&now()<revealAt)return '<div class="room small">🔒 '+t('roomSoon',{n:S.settings.reveal})+' <span class="cd" data-cd="'+revealAt+'"></span></div>';
  if(!m.room.id)return '<div class="room small">🔒 '+t('roomNotSet')+'</div>';
  return '<div class="room st"><div class="row between"><div><div class="tiny muted b">'+t('roomId')+'</div><code>'+esc(m.room.id)+'</code></div><button class="btn sm sec" data-copy="'+esc(m.room.id)+'">'+t('copy')+'</button></div>'+
   '<div class="row between"><div><div class="tiny muted b">'+t('pass')+'</div><code>'+esc(m.room.pass||'—')+'</code></div><button class="btn sm sec" data-copy="'+esc(m.room.pass||'')+'">'+t('copy')+'</button></div></div>';
}
function vGate(){
  if(NET==='connecting')return '<div class="stack" style="padding-top:30vh;text-align:center"><div class="av" style="margin:0 auto;width:60px;height:60px;font-size:28px;border-radius:18px">⚔</div><p class="muted">'+t('connecting')+'</p></div>';
  if(NET==='error')return '<div class="stack" style="padding-top:22vh;text-align:center"><div class="av" style="margin:0 auto;width:60px;height:60px;font-size:28px;border-radius:18px">⚔</div><p class="muted">'+t('offline')+'</p><button class="btn" data-a="retry">'+t('retry')+'</button></div>';
  var up=authMode==='up';
  return '<div class="stack" style="padding-top:6vh"><div class="av" style="width:60px;height:60px;font-size:28px;border-radius:18px">⚔</div><h1>'+t('welcome')+'</h1><p class="muted">'+t('welcomeSub')+'</p><div class="seg">'+langSeg()+'</div>'+
   '<div class="card st"><h3>'+(up?t('signUp'):t('signIn'))+'</h3><label class="f">'+t('email')+'<input type="email" id="au_email" autocomplete="email"></label><label class="f">'+t('password')+'<input type="password" id="au_pass" autocomplete="'+(up?'new-password':'current-password')+'"></label>'+
   '<button class="btn" data-a="'+(up?'signUp':'signIn')+'">'+(up?t('signUp'):t('signIn'))+'</button>'+
   '<button class="btn sec sm" data-a="authToggle">'+(up?t('haveAcc')+' '+t('signIn'):t('noAcc')+' '+t('signUp'))+'</button></div>'+
   '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';
}
var authMode='in';
""")
rep("'<div class=\"seg\">'+langSeg()+'</div>'+profileForm()+'<div class=\"card small muted\">ℹ '+t('localNote')+'</div></div>';",
    "'<div class=\"seg\">'+langSeg()+'</div>'+profileForm()+'<button class=\"btn sec sm\" data-a=\"logout\">'+t('logout')+'</button></div>';")
# settings block (player + admin)
cut("function settingsCommon(){", "/* ---- admin views ---- */", r"""function settingsCommon(){
  var canAdmin=MYPROFILE&&MYPROFILE.role==='admin';
  return '<h3>'+t('settings')+'</h3><div class="card st"><div class="seg">'+langSeg()+'</div>'+
   (canAdmin?'<div class="seg"><button class="'+(!isAdmin()?'on':'')+'" data-role="player">🎮 '+t('playerMode')+'</button><button class="'+(isAdmin()?'on':'')+'" data-role="admin">🛠 '+t('adminMode')+'</button></div>':'')+
   '<label class="row small b"><input type="checkbox" style="width:auto" data-a="theme" '+(S.settings.theme==='light'?'checked':'')+'> ☀ '+t('theme')+'</label>'+
   '<div class="row wrap"><button class="btn sec sm" data-a="notif">🔔 '+t('notif')+'</button><button class="btn sec sm" data-a="sync">↻ '+t('syncNow')+'</button></div></div>'+
   '<div class="card st"><b class="small">👤 '+t('account')+'</b><div class="small muted">'+esc(SESSION&&SESSION.user.email)+(canAdmin?' · <span class="tag t-acc">ADMIN</span>':'')+'</div>'+(canAdmin?'':'<div class="tiny muted">'+t('adminHow')+'</div>')+'<button class="btn no sm" data-a="logout">'+t('logout')+'</button></div>'+
   '<div class="card st"><b class="small">📲 '+t('install')+'</b><p class="small muted">'+t('installNote')+'</p><p class="tiny muted">'+t('onlineNote')+'</p></div>';
}
""")
rep("hdr(t('players'),'<button class=\"btn sm\" data-a=\"addPlayer\">＋ '+t('addPlayer')+'</button>')", "hdr(t('players'))")
cut("function vSettings(){", "/* ============ modals ============ */", r"""function vSettings(){
  return '<div class="stack">'+hdr(t('settings'))+
   '<div class="card st"><label class="f">'+t('revealMins')+'<input type="number" id="st_rev" min="1" max="180" value="'+S.settings.reveal+'"></label><button class="btn" data-a="saveSettings">'+t('save')+'</button></div>'+
   '<div class="card st"><b>'+t('season')+' '+S.settings.season+'</b><button class="btn sec" data-a="newSeason">'+t('newSeason')+'</button>'+(S.archive.length?S.archive.map(function(a){return '<div class="small muted">'+t('season')+' '+a.season+': 🥇 '+esc((a.top||[]).join(', '))+'</div>'}).join(''):'')+'</div>'+
   '<div class="card st"><b>💾 '+t('backup')+'</b><div class="row wrap"><button class="btn sm sec" data-a="export">'+t('exportB')+'</button></div></div>'+
   settingsCommon()+'</div>';
}
""")

# ---------- events: rewrite ----------
cut("/* ============ events ============ */", "/* openMatch tracks id", r"""/* ============ events ============ */
function val(id){var e=$(id);return e?e.value.trim():''}
document.addEventListener('click',function(ev){
  var el=ev.target.closest('[data-go],[data-om],[data-ot],[data-mf],[data-mo],[data-bt],[data-amt],[data-lang],[data-role],[data-a],[data-copy],[data-copy-ta],[data-ban],[data-rep],[data-delann],[data-deltpl],[data-day],[data-bg]');
  if(!el)return;var d=el.dataset;
  if(d.bg){if(ev.target===el)closeModal();return}
  if(d.go){closeModal();view=d.go;render();if(isAdmin())runTemplates().then(function(n){if(n)schedulePull()}).catch(function(){});return}
  if(d.om){openMatch(d.om);return}
  if(d.ot){openTourney(d.ot);return}
  if(d.mf){mFilter=d.mf;render();return}
  if(d.mo){modeFilter=d.mo;render();return}
  if(d.bt){boardTab=d.bt;render();return}
  if(d.amt){adminMTab=d.amt;render();return}
  if(d.lang){var keep={};['pf_ign','pf_uid','au_email','au_pass'].forEach(function(k){var e=$(k);if(e)keep[k]=e.value});PREF.lang=d.lang;savePref();render();for(var k in keep)if($(k))$(k).value=keep[k];return}
  if(d.copy!=null){copyText(d.copy);return}
  if(d.copyTa){var ta=$(d.copyTa);ta.select();copyText(ta.value);return}
  if(d.day!=null){el.classList.toggle('on');return}
  if(d.delann){run(function(){return sb.from('announcements').delete().eq('id',d.delann)});return}
  if(d.deltpl){run(function(){return sb.from('templates').delete().eq('id',d.deltpl)});return}
  if(d.ban){var bp=P(d.ban);run(function(){return rpc('admin_set_ban',{p_player:bp.id,p_banned:!bp.banned})},'✓');return}
  if(d.rep){run(function(){return rpc('admin_report',{p_report:d.id,p_action:d.rep})},'✓');return}
  if(d.role){PREF.adminView=d.role==='admin';savePref();S.me.role=(MYPROFILE&&MYPROFILE.role==='admin'&&PREF.adminView)?'admin':'player';view=isAdmin()?'dash':'home';render();if(isAdmin())runTemplates().then(function(n){if(n)schedulePull()}).catch(function(e){toast('⚠ '+niceErr(e))});return}
  var a=d.a,id=d.id,m=id?M(id):null;
  switch(a){
  case 'mclose':closeModal();return;
  case 'retry':boot();return;
  case 'authToggle':authMode=authMode==='up'?'in':'up';render();return;
  case 'signIn':case 'signUp':{var em=val('au_email'),pw=$('au_pass').value;if(!/^\S+@\S+\.\S+$/.test(em)||pw.length<6){toast('⚠ '+t('email')+' / '+t('password'));return}
    busy=true;var pr=a==='signIn'?sb.auth.signInWithPassword({email:em,password:pw}):sb.auth.signUp({email:em,password:pw});
    pr.then(function(r){busy=false;if(r.error){toast('⚠ '+niceErr(r.error));return}if(a==='signUp'&&!r.data.session){authMode='in';render();toast(t('checkEmail'))}}).catch(function(e){busy=false;toast('⚠ '+niceErr(e))});return}
  case 'logout':sb.auth.signOut().then(function(){authMode='in';SESSION=null;MYPROFILE=null;S=fresh();view='home';render()});return;
  case 'sync':run(function(){return null},'✓');return;
  case 'theme':PREF.theme=PREF.theme==='light'?'dark':'light';savePref();render();return;
  case 'notif':askNotif();try{if(window.Notification&&Notification.permission==='granted')toast('🔔 ✓')}catch(e){}return;
  case 'saveProfile':{var ign=val('pf_ign'),u=val('pf_uid');
    if(ign.length<2){toast(t('ignBad'));return}if(!/^\d{8,12}$/.test(u)){toast(t('uidBad'));return}
    if(S.players.some(function(p){return p.uid===u&&p.id!==SESSION.user.id})){toast(t('uidTaken'));return}
    run(function(){return MYPROFILE?sb.from('profiles').update({ign:ign,game_uid:u}).eq('id',MYPROFILE.id):sb.from('profiles').insert({id:SESSION.user.id,ign:ign,game_uid:u})},'✓');return}
  case 'join':joinMatch(m);return;
  case 'leave':leaveMatch(m);return;
  case 'report':reportForm(m);return;
  case 'sendReport':{var tgt=$('rp_t').value;if(!tgt)return;run(function(){return sb.from('reports').insert({match_id:m.id,reporter:SESSION.user.id,target:tgt,reason:$('rp_r').value,evidence:val('rp_e'),note:val('rp_n')})},t('reported'));return}
  case 'shareM':shareModal(shareText(m));return;
  case 'shareT':shareModal(shareTourney(TR(id)));return;
  case 'treg':tourneyRegister(TR(id));return;
  case 'advance':advanceTourney(TR(id));return;
  case 'createTeam':modal('<h2>'+t('createTeam')+'</h2><label class="f">'+t('teamName')+'<input id="tm_n" maxlength="24"></label><label class="f">'+t('teamTag')+'<input id="tm_t" maxlength="4" style="text-transform:uppercase"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doCreateTeam">'+t('create')+'</button></div>');return;
  case 'doCreateTeam':{var n=val('tm_n'),tg2=val('tm_t').toUpperCase();if(n.length<2||!/^[A-Z0-9]{2,4}$/.test(tg2)){toast('⚠ '+t('teamTag'));return}run(function(){return rpc('create_team',{p_name:n,p_tag:tg2})},'✓');return}
  case 'joinTeam':modal('<h2>'+t('joinTeam')+'</h2><input id="tm_code" maxlength="6" style="text-transform:uppercase;font-size:20px;letter-spacing:3px"><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doJoinTeam">'+t('join')+'</button></div>');return;
  case 'doJoinTeam':{var code=val('tm_code').toUpperCase();if(code.length!==6){toast(t('codeBad'));return}run(function(){return rpc('join_team',{p_code:code})},'✓');return}
  case 'leaveTeam':confirmBox(t('leaveTeam')+'?',function(){run(function(){return rpc('leave_team')})});return;
  /* admin */
  case 'newMatch':matchForm();return;
  case 'createMatch':{var title=val('nm_t')||'Custom Room',mode=$('nm_mode').value,st=new Date($('nm_start').value).getTime();if(!st||isNaN(st)){toast('⚠ '+t('start'));return}
    var pp=$('nm_pp').value.split(',').map(function(x){return Math.max(0,parseInt(x,10)||0)});
    var row={title:title,mode:mode,map:$('nm_map').value,start_at:new Date(st).toISOString(),slots:Math.min(200,Math.max(2,+$('nm_slots').value||defSlots(mode))),prize:val('nm_prize'),sponsor:val('nm_sp'),kill_pts:Math.min(20,Math.max(0,+$('nm_kp').value||0)),place_pts:pp.length?pp:DEF_PP.slice(),min_rating:+$('nm_min').value||null,max_rating:+$('nm_max').value||null,yt:val('nm_yt'),season:S.settings.season};
    mFilter='upcoming';run(function(){return sb.from('matches').insert(row)},'✓');return}
  case 'room':roomForm(m);return;
  case 'saveRoom':{var rid=val('rm_id'),rpw=val('rm_pass'),yt=val('rm_yt');delete PREF.notified[m.id];savePref();
    run(async function(){await q(sb.from('match_rooms').upsert({match_id:m.id,room_id:rid,room_pass:rpw}));await q(sb.from('matches').update({yt:yt}).eq('id',m.id))},'✓');return}
  case 'results':run(function(){return null}).then(function(){var mm=M(id);if(mm)resultsForm(mm)});return;
  case 'parseText':{applyParsed(m,parseResultText(m,$('ocrText').value));return}
  case 'publish':{var rows=collectResults(m);if(!rows.length){toast('⚠ '+t('entries')+': 0');return}
    var have=rows.length;sb.from('match_entries').select('*').eq('match_id',m.id).range(0,999).then(function(r){
      if(!r.error&&r.data&&r.data.length!==have){toast('⚠ '+t('entries')+' '+have+' → '+r.data.length+' — '+t('edit'));pull().then(function(){resultsForm(M(m.id))});return}
      publishResults(m,rows).then(function(ok){if(ok)openMatch(m.id)})});return}
  case 'cancelM':confirmBox(t('cancelMatch')+'?',function(){run(function(){return sb.from('matches').update({status:'cancelled'}).eq('id',m.id)})});return;
  case 'newT':tourneyForm();return;
  case 'createT':{var nm=val('nt_name')||'Tournament',mo=$('nt_mode').value,s0=new Date($('nt_start').value).getTime();if(!s0||isNaN(s0)){toast('⚠ '+t('start'));return}
    var trn={id:newId(),name:nm.slice(0,60),mode:mo,slots:Math.min(200,Math.max(2,+$('nt_slots').value||12)),prize:val('nt_prize'),sponsor:val('nt_sp'),gap:Math.max(10,+$('nt_gap').value||30),finalsCount:Math.min(20,Math.max(1,+$('nt_f').value||2)),maps:['Bermuda','Purgatory','Kalahari','Alpine','NeXTerra']};
    var st0={name:'Qualifiers',count:Math.min(10,Math.max(1,+$('nt_q').value||3)),qualify:Math.max(1,+$('nt_qn').value||6),entrants:[],matchIds:[],start:s0};
    var mrows=stageMatchRows(trn,st0,0);
    run(async function(){await q(sb.from('tournaments').insert({id:trn.id,name:trn.name,mode:trn.mode,slots:trn.slots,prize:trn.prize,sponsor:trn.sponsor,gap:trn.gap,finals_count:trn.finalsCount,maps:trn.maps,stages:[st0]}));await q(sb.from('matches').insert(mrows))},'✓').then(function(ok){if(ok)openTourney(trn.id)});return}
  case 'newTpl':tplForm();return;
  case 'createTpl':{var days=[];document.querySelectorAll('[data-day].on').forEach(function(b){days.push(+b.dataset.day)});
    var tpr={title:val('tp_t')||'Daily match',mode:$('tp_mode').value,time:$('tp_time').value||'21:00',map:val('tp_map')||'Bermuda',days:days,prize:val('tp_prize'),sponsor:''};
    run(async function(){await q(sb.from('templates').insert(tpr));await pull();var n=await runTemplates();toast(t('generated',{n:n}))});return}
  case 'postAnn':{var tx=val('annTxt');if(!tx)return;run(function(){return sb.from('announcements').insert({text:tx.slice(0,500)})},'✓');return}
  case 'saveSettings':{var rv=+$('st_rev').value;if(!(rv>=1&&rv<=180)){toast('⚠ '+t('revealMins'));return}run(function(){return sb.from('app_settings').update({reveal_min:rv}).eq('id',1)},'✓');return}
  case 'newSeason':confirmBox(t('seasonQ'),function(){derive();var top=S.players.map(function(p){return [p.ign,pst(p.id).pts]}).sort(function(a,b){return b[1]-a[1]}).slice(0,3).map(function(x){return x[0]+' ('+x[1]+')'});
    var arch=(S.archive||[]).concat([{season:S.settings.season,top:top,ts:now()}]);run(function(){return sb.from('app_settings').update({season:S.settings.season+1,archive:arch}).eq('id',1)},'✓')});return;
  case 'export':{var json=JSON.stringify(S);modal('<h2>'+t('exportB')+'</h2><textarea id="exTa" rows="7" class="mono" readonly>'+esc(json)+'</textarea><div class="grid2"><button class="btn sec" data-a="mclose">'+t('close')+'</button><button class="btn" data-copy-ta="exTa">'+t('copy')+'</button></div>');return}
  }
});
document.addEventListener('change',function(ev){
  var el=ev.target;
  if(el.id==='ocrFile'&&el.files[0]&&openMatchId){
    var m=M(openMatchId),st=$('ocrStatus');st.textContent=t('ocrLoading');
    loadTess().then(function(){return Tesseract.recognize(el.files[0],'eng')}).then(function(r){var txt=r.data.text||'';$('ocrText').value=txt;applyParsed(m,parseResultText(m,txt));st.textContent='✓'}).catch(function(){st.textContent=t('ocrFail')});
  }
});
window.addEventListener('hashchange',function(){var h=location.hash.slice(1);var tabs=isAdmin()?ADMIN_TABS:PLAYER_TABS;if(tabs.indexOf(h)>=0&&h!==view){view=h;render()}});
document.addEventListener('visibilitychange',function(){if(!document.hidden)schedulePull()});

""")

# ---------- boot ----------
cut("var h0=location.hash.slice(1);", "})();\n</script>", r"""var h0=location.hash.slice(1);if(PLAYER_TABS.concat(ADMIN_TABS).indexOf(h0)>=0)view=h0;
var channel=null;
async function boot(){
  NET='connecting';render();
  try{
    await libLoad();
    if(!sb)sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
    var r=await sb.auth.getSession();if(r.error)throw r.error;
    SESSION=r.data.session;
    if(SESSION)await pull();
    NET='ok';render();
    if(!boot.wired){boot.wired=1;
      sb.auth.onAuthStateChange(function(evt,sess){var was=SESSION&&SESSION.user.id;SESSION=sess;if(sess&&sess.user.id!==was){pull().then(function(){render();subscribe()}).catch(function(){NET='error';render()})}else if(!sess){render()}});
      setInterval(function(){if(SESSION&&!document.hidden)schedulePull()},60000);
    }
    if(SESSION)subscribe();
    if(isAdmin())runTemplates().then(function(n){if(n)schedulePull()}).catch(function(){});
  }catch(e){console.error(e);NET='error';render()}
}
function subscribe(){
  if(channel||!sb)return;
  try{channel=sb.channel('arena-all').on('postgres_changes',{event:'*',schema:'public'},function(){schedulePull()}).subscribe()}catch(e){}
}
boot();
setInterval(tick,1000);
""")


# ---------- player login: UID + PIN ----------
rep("working:['Working…','হচ্ছে…'],", """working:['Working…','হচ্ছে…'],
playerLogin:['Player login','প্লেয়ার লগইন'],newPlayer:['New player? Register','নতুন প্লেয়ার? রেজিস্টার'],register2:['Register','রেজিস্টার'],login:['Log in','লগইন'],
pinLbl:['PIN (4–6 digits)','পিন (৪–৬ সংখ্যা)'],pinRep:['Repeat PIN','আবার পিন দিন'],pinMismatch:['PINs do not match.','দুটো পিন মেলেনি।'],pinFmt:['PIN must be 4–6 digits.','পিন ৪–৬ সংখ্যার হতে হবে।'],
wrongPin:['Wrong UID or PIN.','UID বা পিন ভুল।'],uidRegistered:['This UID is already registered — log in with your PIN.','এই UID আগেই রেজিস্টার্ড — পিন দিয়ে লগইন করুন।'],
confirmOff:['Admin: turn OFF "Confirm email" in Supabase → Authentication, then try again.','অ্যাডমিন: Supabase → Authentication-এ "Confirm email" বন্ধ করুন, তারপর আবার চেষ্টা করুন।'],
adminLogin:['Admin login (email)','অ্যাডমিন লগইন (ইমেইল)'],backPlayer:['← Player login','← প্লেয়ার লগইন'],
pinWhy:['Your UID is public, so a secret PIN keeps others out of your account. Forgot it? Ask an admin to reset.','আপনার UID সবাই দেখতে পায়, তাই গোপন পিন লাগে। ভুলে গেলে অ্যাডমিনকে রিসেট করতে বলুন।'],
changePin:['Change PIN','পিন বদলান'],newPinL:['New PIN (4–6 digits)','নতুন পিন (৪–৬ সংখ্যা)'],pinChanged:['PIN changed.','পিন বদলানো হয়েছে।'],
resetPin:['Reset PIN','পিন রিসেট'],resetFor:['Set a new PIN for {n}','{n}-এর নতুন পিন দিন'],tooMany:['Too many attempts — wait a few minutes.','অনেকবার চেষ্টা — কয়েক মিনিট অপেক্ষা করুন।'],""")

rep("var authMode='in';", r"""var authMode='pin';
var PDOM='@players.arenaboard.app';
function pEmail(u){return 'p'+u+PDOM}
function pPass(u,pin){return 'AB!'+pin+'#'+u}
function isPinAcct(){return !!(SESSION&&SESSION.user&&SESSION.user.email&&SESSION.user.email.slice(-PDOM.length)===PDOM)}
function pinUid(){return isPinAcct()?SESSION.user.email.slice(1,-PDOM.length):''}""")

# login screen: player (UID+PIN) by default, email only for admins
rep("""  var up=authMode==='up';
  return '<div class="stack" style="padding-top:6vh">""", """  if(authMode==='pin'||authMode==='pinNew'){var nw=authMode==='pinNew';
    return '<div class="stack" style="padding-top:5vh"><div class="av" style="width:60px;height:60px;font-size:28px;border-radius:18px">⚔</div><h1>'+t('welcome')+'</h1><p class="muted">'+t('welcomeSub')+'</p><div class="seg">'+langSeg()+'</div>'+
     '<div class="card st"><h3>🎮 '+(nw?t('register2'):t('playerLogin'))+'</h3>'+
     (nw?'<label class="f">'+t('ign')+'<input id="lg_ign" maxlength="24" autocomplete="nickname"></label>':'')+
     '<label class="f">'+t('uid')+'<input id="lg_uid" inputmode="numeric" maxlength="12" autocomplete="username"></label>'+
     '<label class="f">'+t('pinLbl')+'<input id="lg_pin" type="password" inputmode="numeric" maxlength="6" autocomplete="'+(nw?'new-password':'current-password')+'"></label>'+
     (nw?'<label class="f">'+t('pinRep')+'<input id="lg_pin2" type="password" inputmode="numeric" maxlength="6"></label>':'')+
     '<button class="btn" data-a="'+(nw?'pinRegister':'pinLogin')+'">'+(nw?t('register2'):t('login'))+'</button>'+
     '<button class="btn sec sm" data-a="authMode" data-m="'+(nw?'pin':'pinNew')+'">'+(nw?t('haveAcc')+' '+t('login'):t('newPlayer'))+'</button>'+
     '<p class="tiny muted">🔒 '+t('pinWhy')+'</p></div>'+
     '<button class="btn sec sm" data-a="authMode" data-m="in" style="align-self:center">🛠 '+t('adminLogin')+'</button>'+
     '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';
  }
  var up=authMode==='up';
  return '<div class="stack" style="padding-top:6vh">""")
rep("""   '<button class="btn sec sm" data-a="authToggle">'+(up?t('haveAcc')+' '+t('signIn'):t('noAcc')+' '+t('signUp'))+'</button></div>'+""",
    """   '<button class="btn sec sm" data-a="authToggle">'+(up?t('haveAcc')+' '+t('signIn'):t('noAcc')+' '+t('signUp'))+'</button></div>'+
   '<button class="btn sec sm" data-a="authMode" data-m="pin" style="align-self:center">'+t('backPlayer')+'</button>'+""")

# profile form: UID fixed for PIN accounts
rep("""function profileForm(p){p=p||{};return '<div class="card st"><label class="f">'+t('ign')+'<input id="pf_ign" maxlength="24" value="'+esc(p.ign||'')+'"></label><label class="f">'+t('uid')+'<input id="pf_uid" inputmode="numeric" maxlength="12" value="'+esc(p.uid||'')+'"></label>""",
    """function profileForm(p){p=p||{};var lock=isPinAcct();return '<div class="card st"><label class="f">'+t('ign')+'<input id="pf_ign" maxlength="24" value="'+esc(p.ign||'')+'"></label><label class="f">'+t('uid')+'<input id="pf_uid" inputmode="numeric" maxlength="12" value="'+esc(p.uid||pinUid())+'"'+(lock?' readonly style="opacity:.6"':'')+'></label>""")

# account card: change PIN for player accounts
rep("""'<button class="btn no sm" data-a="logout">'+t('logout')+'</button></div>'+
   '<div class="card st"><b class="small">📲 '+t('install')""", """(isPinAcct()?'<button class="btn sec sm" data-a="changePin">🔑 '+t('changePin')+'</button>':'')+'<button class="btn no sm" data-a="logout">'+t('logout')+'</button></div>'+
   '<div class="card st"><b class="small">📲 '+t('install')""")
rep("""'<div class="card st"><b class="small">👤 '+t('account')+'</b><div class="small muted">'+esc(SESSION&&SESSION.user.email)""",
    """'<div class="card st"><b class="small">👤 '+t('account')+'</b><div class="small muted">'+esc(isPinAcct()?'UID '+pinUid():(SESSION&&SESSION.user.email))""")

# admin players list: reset PIN button
rep("""<button class="btn sm '+(p.banned?'sec':'no')+'" data-ban="'+p.id+'">'+(p.banned?t('unban'):t('ban'))+'</button></div>'""",
    """<button class="btn sm sec" data-a="resetPin" data-id="'+p.id+'">🔑</button><button class="btn sm '+(p.banned?'sec':'no')+'" data-ban="'+p.id+'">'+(p.banned?t('unban'):t('ban'))+'</button></div>'""")

# actions
rep("  case 'authToggle':authMode=authMode==='up'?'in':'up';render();return;", r"""  case 'authToggle':authMode=authMode==='up'?'in':'up';render();return;
  case 'authMode':authMode=d.m;render();return;
  case 'pinLogin':case 'pinRegister':{
    var lu=val('lg_uid'),lp=$('lg_pin').value.trim(),reg=a==='pinRegister',li=reg?val('lg_ign'):'';
    if(!/^\d{8,12}$/.test(lu)){toast(t('uidBad'));return}
    if(!/^\d{4,6}$/.test(lp)){toast(t('pinFmt'));return}
    if(reg){if(li.length<2){toast(t('ignBad'));return}if($('lg_pin2').value.trim()!==lp){toast(t('pinMismatch'));return}}
    if(busy)return;busy=true;window.__busy=1;
    var done=function(){busy=false;window.__busy=0};
    if(!reg){sb.auth.signInWithPassword({email:pEmail(lu),password:pPass(lu,lp)}).then(function(r){done();if(r.error)toast('⚠ '+(/Invalid login/i.test(r.error.message)?t('wrongPin'):niceErr(r.error)))}).catch(function(e){done();toast('⚠ '+niceErr(e))});return}
    pendingProfile={ign:li,uid:lu};
    sb.auth.signUp({email:pEmail(lu),password:pPass(lu,lp)}).then(async function(r){
      if(r.error){done();pendingProfile=null;toast('⚠ '+(/already registered|already exists/i.test(r.error.message)?t('uidRegistered'):niceErr(r.error)));return}
      if(!r.data.session){done();pendingProfile=null;toast(t('confirmOff'));return}
      SESSION=r.data.session;await createPendingProfile();done();
    }).catch(function(e){done();pendingProfile=null;toast('⚠ '+niceErr(e))});return}
  case 'changePin':modal('<h2>🔑 '+t('changePin')+'</h2><label class="f">'+t('newPinL')+'<input id="cp1" type="password" inputmode="numeric" maxlength="6"></label><label class="f">'+t('pinRep')+'<input id="cp2" type="password" inputmode="numeric" maxlength="6"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doChangePin">'+t('save')+'</button></div>');return;
  case 'doChangePin':{var n1=$('cp1').value.trim();if(!/^\d{4,6}$/.test(n1)){toast(t('pinFmt'));return}if($('cp2').value.trim()!==n1){toast(t('pinMismatch'));return}
    run(function(){return sb.auth.updateUser({password:pPass(pinUid(),n1)})},t('pinChanged'));return}
  case 'resetPin':{var rp=P(id);modal('<h2>🔑 '+t('resetPin')+'</h2><p class="small muted">'+esc(t('resetFor',{n:rp?rp.ign:''}))+'</p><input id="rpn" inputmode="numeric" maxlength="6" placeholder="1234"><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doResetPin" data-id="'+id+'">'+t('save')+'</button></div>');return}
  case 'doResetPin':{var np=$('rpn').value.trim();if(!/^\d{4,6}$/.test(np)){toast(t('pinFmt'));return}run(function(){return rpc('admin_reset_pin',{p_player:id,p_pin:np})},t('pinChanged'));return}""")

# create profile right after PIN registration (also if auth listener fires first)
rep("var pullTimer=null;", r"""var pendingProfile=null;
async function createPendingProfile(){
  if(!pendingProfile||!SESSION)return;var pp=pendingProfile;pendingProfile=null;
  try{if(!byId(S.players,SESSION.user.id)){var r=await sb.from('profiles').insert({id:SESSION.user.id,ign:pp.ign,game_uid:pp.uid});if(r.error)throw r.error}
    await pull();render();toast('✓')}catch(e){toast('⚠ '+niceErr(e))}
}
var pullTimer=null;""")

rep("  if(/Too many|rate limit/i.test(m))return t('tooMany');", "") if "Too many|rate limit" in s else None
rep("  if(/Email not confirmed/i.test(m))", "  if(/rate limit|too many/i.test(m))return t('tooMany');\n  if(/Email not confirmed/i.test(m))")
rep("case 'logout':sb.auth.signOut().then(function(){authMode='in';", "case 'logout':sb.auth.signOut().then(function(){authMode='pin';")


# ---------- admin settings panel, branding, defaults, exports ----------
rep("playerLogin:['Player login','প্লেয়ার লগইন'],", """playerLogin:['Player login','প্লেয়ার লগইন'],
community:['Community','কমিউনিটি'],commName:['Community / app name','কমিউনিটি / অ্যাপের নাম'],rulesL:['Rules shown to players','প্লেয়ারদের নিয়ম'],
waL:['WhatsApp group link','WhatsApp গ্রুপ লিংক'],ytL:['YouTube channel link','YouTube চ্যানেল লিংক'],igL:['Instagram link','Instagram লিংক'],contactL:['Contact (phone / email)','যোগাযোগ (ফোন / ইমেইল)'],
matchDefaults:['Match defaults','ম্যাচের ডিফল্ট'],defMap:['Default map','ডিফল্ট ম্যাপ'],defPrize:['Default prize','ডিফল্ট পুরস্কার'],slotsSolo:['Solo slots','সোলো স্লট'],slotsDuo:['Duo slots','ডুয়ো স্লট'],slotsSquad:['Squad slots','স্কোয়াড স্লট'],
safety:['Registration & safety','রেজিস্ট্রেশন ও নিরাপত্তা'],regOpenL:['Allow new player registrations','নতুন প্লেয়ার রেজিস্ট্রেশন চালু'],killFlagL:['Flag kills above (per match)','এর বেশি কিল হলে সন্দেহ (প্রতি ম্যাচ)'],
admins:['Admins','অ্যাডমিন'],makeAdmin:['Make admin','অ্যাডমিন বানান'],removeAdmin:['Remove','সরান'],pickPlayer:['Choose a player…','প্লেয়ার বাছুন…'],adminQ:['Give {n} full admin access?','{n}-কে পুরো অ্যাডমিন ক্ষমতা দেবেন?'],
overview:['Overview','সারসংক্ষেপ'],bannedN:['Banned','ব্যান'],
exportTitle:['Export data','ডেটা ডাউনলোড'],exportNote:['CSV files open in Excel or Google Sheets. The full backup is a JSON copy of everything.','CSV ফাইল Excel বা Google Sheets-এ খোলে। ফুল ব্যাকআপ হলো সব ডেটার JSON কপি।'],
csvPlayers:['Players (CSV)','প্লেয়ার (CSV)'],csvBoard:['Leaderboard (CSV)','লিডারবোর্ড (CSV)'],csvResults:['Match results (CSV)','ম্যাচ রেজাল্ট (CSV)'],jsonAll:['Full backup (JSON)','ফুল ব্যাকআপ (JSON)'],
downloaded:['Downloaded {f}. If nothing downloaded, copy the text below.','{f} ডাউনলোড হয়েছে। না হলে নিচের লেখা কপি করুন।'],
cleanup:['Cleanup','পরিষ্কার'],delCancelled:['Delete cancelled matches ({n})','বাতিল ম্যাচ মুছুন ({n})'],delQ:['Delete {n} cancelled matches permanently?','{n}টি বাতিল ম্যাচ স্থায়ীভাবে মুছবেন?'],
saveAll:['Save settings','সেটিংস সেভ'],mySettings:['My preferences','আমার পছন্দ'],regClosedMsg:['New registrations are closed right now. Contact the admin.','এখন নতুন রেজিস্ট্রেশন বন্ধ। অ্যাডমিনের সাথে যোগাযোগ করুন।'],
joinGroup:['Join WhatsApp group','WhatsApp গ্রুপে যোগ দিন'],""")

# config in state + brand cache
rep("S.settings.reveal=st.reveal_min||10;", "S.config=st.config||{};PREF.brand=S.config.name||'';savePref();document.title=brandName();S.settings.reveal=st.reveal_min||10;")
rep("function defSlots(mode){return mode==='solo'?48:mode==='duo'?24:12}", r"""function cfg(k,d){var c=S.config||{};return (c[k]==null||c[k]==='')?d:c[k]}
function brandName(){return cfg('name','')||PREF.brand||'ArenaBoard'}
function cfgPP(){var a=cfg('defPP',null);return Array.isArray(a)&&a.length?a.slice():DEF_PP.slice()}
function defSlots(mode){return Math.max(2,Math.min(200,+cfg(mode==='solo'?'slotsSolo':mode==='duo'?'slotsDuo':'slotsSquad',0)||(mode==='solo'?48:mode==='duo'?24:12)))}""")
rep("ARENABOARD'+(isAdmin()?' · ADMIN':'')", "'+esc(brandName().toUpperCase())+(isAdmin()?' · ADMIN':'')")
s_count=s.count("<h1>'+t('welcome')+'</h1>")
s=s.replace("<h1>'+t('welcome')+'</h1>","<h1>'+esc(S.settings.lang==='en'?'Welcome to '+brandName():brandName()+'-এ স্বাগতম')+'</h1>")
rep("'<div class=\"card small muted\">📜 '+t('rulesText')+'</div>');", "'<div class=\"card small muted\" style=\"white-space:pre-line\">📜 '+esc(cfg('rules',t('rulesText')))+'</div>');")
rep("if(k>=8&&k>Math.max(10,avg*3))", "var kf=+cfg('killFlag',10)||10;if(k>=Math.min(8,kf)&&k>Math.max(kf,avg*3))")
rep("start_at:day.toISOString(),slots:defSlots(tp.mode),", "start_at:day.toISOString(),slots:defSlots(tp.mode),kill_pts:+cfg('defKill',1),place_pts:cfgPP(),")
rep("tournament_id:tr.id,stage:si,season:S.settings.season})}", "tournament_id:tr.id,stage:si,season:S.settings.season,kill_pts:+cfg('defKill',1),place_pts:cfgPP()})}")
rep("  if(/rate limit|too many/i.test(m))return t('tooMany');", "  if(/rate limit|too many/i.test(m))return t('tooMany');\n  if(/row-level security policy for table \\\"?profiles/i.test(m))return t('regClosedMsg');")

# player-facing community card on Home
rep("""   '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';
}
function roomBox(m){""", """   communityCard()+
   '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';
}
function safeUrl(u){u=String(u||'').trim();return /^https?:\\/\\//i.test(u)?u:''}
function communityCard(){
  var wa=safeUrl(cfg('wa','')),yt=safeUrl(cfg('yt','')),ig=safeUrl(cfg('ig','')),ct=cfg('contact',''),ru=cfg('rules','');
  if(!wa&&!yt&&!ig&&!ct&&!ru)return '';
  return '<h2>🏠 '+t('community')+'</h2><div class="card st">'+
   (wa?'<a class="btn" style="background:#25D366;color:#062;text-decoration:none" href="'+esc(wa)+'" target="_blank" rel="noopener">💬 '+t('joinGroup')+'</a>':'')+
   ((yt||ig)?'<div class="grid2">'+(yt?'<a class="btn sec" style="text-decoration:none" href="'+esc(yt)+'" target="_blank" rel="noopener">▶ YouTube</a>':'')+(ig?'<a class="btn sec" style="text-decoration:none" href="'+esc(ig)+'" target="_blank" rel="noopener">📸 Instagram</a>':'')+'</div>':'')+
   (ct?'<div class="small">📞 '+esc(ct)+'</div>':'')+
   (ru?'<details><summary class="small b" style="cursor:pointer">📜 '+t('rules')+'</summary><div class="small muted" style="white-space:pre-line;margin-top:6px">'+esc(ru)+'</div></details>':'')+'</div>';
}
function roomBox(m){""")

# match form defaults
rep("function matchForm(){", r"""var _matchFormDefaults=function(){try{$('nm_kp').value=cfg('defKill',1);$('nm_pp').value=cfgPP().join(',');$('nm_prize').value=cfg('defPrize','');var mp=cfg('defMap','');if(mp)$('nm_map').value=mp;$('nm_slots').placeholder=defSlots($('nm_mode').value)}catch(e){}};
function matchForm(){setTimeout(_matchFormDefaults,0);""")
rep("""'<label class="f">'+t('prize')+'<input id="tp_prize" value="Points"></label>""", """'<label class="f">'+t('prize')+'<input id="tp_prize" value="'+esc(cfg('defPrize','Points'))+'"></label>""")

# new admin settings page
cut("function vSettings(){", "/* ============ modals ============ */", r"""function vSettings(){
  derive();
  var c=S.config||{},maps=['Bermuda','Purgatory','Kalahari','Alpine','NeXTerra','Solara'];
  var admins=S.players.filter(function(p){return p.role==='admin'}),others=S.players.filter(function(p){return p.role!=='admin'&&!p.banned});
  var up=S.matches.filter(function(m){return matchStatus(m)==='upcoming'}).length,done=S.matches.filter(function(m){return m.status==='completed'}).length,canc=S.matches.filter(function(m){return m.status==='cancelled'}).length;
  function inp(id,lbl,val,extra){return '<label class="f">'+lbl+'<input id="'+id+'" value="'+esc(val==null?'':val)+'" '+(extra||'')+'></label>'}
  return '<div class="stack">'+hdr(t('settings'))+
   '<h2>📊 '+t('overview')+'</h2><div class="grid4">'+
     [[t('players'),S.players.length],[t('teams'),S.teams.length],[t('upcoming'),up],[t('completed'),done],[t('tourneys'),S.tourneys.length],[t('bannedN'),S.players.filter(function(p){return p.banned}).length],[t('openReports'),S.reports.filter(function(r){return r.status==='open'}).length],[t('season'),S.settings.season]]
     .map(function(x){return '<div class="stat"><span class="tiny muted">'+x[0]+'</span><b>'+x[1]+'</b></div>'}).join('')+'</div>'+
   '<h2>🏠 '+t('community')+'</h2><div class="card st">'+inp('cf_name',t('commName'),c.name||'','maxlength="40" placeholder="ArenaBoard"')+
     '<label class="f">'+t('rulesL')+'<textarea id="cf_rules" rows="4" maxlength="1500" placeholder="'+esc(t('rulesText'))+'">'+esc(c.rules||'')+'</textarea></label>'+
     inp('cf_wa',t('waL'),c.wa||'','placeholder="https://chat.whatsapp.com/..."')+'<div class="grid2">'+inp('cf_yt',t('ytL'),c.yt||'','placeholder="https://youtube.com/@..."')+inp('cf_ig',t('igL'),c.ig||'','placeholder="https://instagram.com/..."')+'</div>'+
     inp('cf_contact',t('contactL'),c.contact||'','maxlength="80"')+'</div>'+
   '<h2>🎮 '+t('matchDefaults')+'</h2><div class="card st"><div class="grid2">'+inp('cf_kill',t('killPts'),cfg('defKill',1),'type="number" min="0" max="20"')+
     '<label class="f">'+t('defMap')+'<select id="cf_map">'+maps.map(function(m){return '<option'+(cfg('defMap','Bermuda')===m?' selected':'')+'>'+m+'</option>'}).join('')+'</select></label></div>'+
     inp('cf_pp',t('placePts'),cfgPP().join(','))+'<div class="grid3">'+inp('cf_ss',t('slotsSolo'),defSlots('solo'),'type="number" min="2" max="200"')+inp('cf_sd',t('slotsDuo'),defSlots('duo'),'type="number" min="2" max="200"')+inp('cf_sq',t('slotsSquad'),defSlots('squad'),'type="number" min="2" max="200"')+'</div>'+
     inp('cf_prize',t('defPrize'),c.defPrize||'','maxlength="80" placeholder="Points"')+'</div>'+
   '<h2>🛡 '+t('safety')+'</h2><div class="card st"><label class="row small b"><input type="checkbox" id="cf_reg" style="width:auto" '+(c.regOpen===false?'':'checked')+'> '+t('regOpenL')+'</label>'+
     '<div class="grid2">'+inp('st_rev',t('revealMins'),S.settings.reveal,'type="number" min="1" max="180"')+inp('cf_kf',t('killFlagL'),cfg('killFlag',10),'type="number" min="3" max="60"')+'</div></div>'+
   '<button class="btn block" data-a="saveSettings">💾 '+t('saveAll')+'</button>'+
   '<h2>🛠 '+t('admins')+' ('+admins.length+')</h2><div class="card st">'+admins.map(function(p){return '<div class="lr"><div class="av">'+esc(p.ign.charAt(0))+'</div><div class="grow"><b class="small">'+esc(p.ign)+'</b><div class="tiny muted">UID '+esc(p.uid)+'</div></div>'+(p.id===S.me.pid?'<span class="tag t-acc">'+t('you')+'</span>':'<button class="btn sm no" data-a="setRole" data-id="'+p.id+'" data-r="player">'+t('removeAdmin')+'</button>')+'</div>'}).join('')+
     '<div class="row"><select id="ad_pick" class="grow"><option value="">'+t('pickPlayer')+'</option>'+others.map(function(p){return '<option value="'+p.id+'">'+esc(p.ign)+' · '+esc(p.uid)+'</option>'}).join('')+'</select><button class="btn sm" data-a="makeAdmin">'+t('makeAdmin')+'</button></div></div>'+
   '<h2>🏁 '+t('season')+' '+S.settings.season+'</h2><div class="card st"><button class="btn sec" data-a="newSeason">'+t('newSeason')+'</button>'+(S.archive.length?S.archive.map(function(a){return '<div class="small muted">'+t('season')+' '+a.season+': 🥇 '+esc((a.top||[]).join(', '))+'</div>'}).join(''):'')+'</div>'+
   '<h2>💾 '+t('exportTitle')+'</h2><div class="card st"><p class="small muted">'+t('exportNote')+'</p><div class="grid2"><button class="btn sec sm" data-a="exp" data-k="players">👥 '+t('csvPlayers')+'</button><button class="btn sec sm" data-a="exp" data-k="board">🏆 '+t('csvBoard')+'</button><button class="btn sec sm" data-a="exp" data-k="results">📝 '+t('csvResults')+'</button><button class="btn sec sm" data-a="exp" data-k="json">🗄 '+t('jsonAll')+'</button></div></div>'+
   '<h2>🧹 '+t('cleanup')+'</h2><div class="card st"><button class="btn no sm" data-a="delCancelled" '+(canc?'':'disabled')+'>'+t('delCancelled',{n:canc})+'</button></div>'+
   settingsCommon()+'</div>';
}
function csvCell(v){v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function toCSV(rows){return '﻿'+rows.map(function(r){return r.map(csvCell).join(',')}).join('\n')}
function exportData(k){
  derive();var name,body,day=new Date().toISOString().slice(0,10);
  if(k==='players'){name='players-'+day+'.csv';body=toCSV([['IGN','UID','Team','Role','Banned','Trust','Warnings','Rating','Matches','Kills','Booyah','Season points']].concat(S.players.map(function(p){var s=pst(p.id),tm=p.teamId?TM(p.teamId):null;return [p.ign,p.uid,tm?tm.name:'',p.role,p.banned?'yes':'no',p.trust,p.warns,s.rating,s.m,s.kills,s.booyah,s.pts]})))}
  else if(k==='board'){name='leaderboard-season'+S.settings.season+'-'+day+'.csv';var rows=S.players.map(function(p){var s=pst(p.id);return [p.ign,p.uid,s.pts,tierOf(s.pts).name,s.rating,s.m,s.kills,s.m?(s.kills/s.m).toFixed(2):'0',s.booyah,s.top3]}).sort(function(a,b){return b[2]-a[2]});
    body=toCSV([['Rank','IGN','UID','Season points','Tier','Rating','Matches','Kills','Kills/match','Booyah','Top 3']].concat(rows.map(function(r,i){return [i+1].concat(r)})))}
  else if(k==='results'){name='results-'+day+'.csv';var out=[['Date','Match','Mode','Map','Position','Team/Player','Kills','Points']];
    S.matches.filter(function(m){return m.status==='completed'}).sort(function(a,b){return a.start-b.start}).forEach(function(m){m.results.slice().sort(function(a,b){return a.pos-b.pos}).forEach(function(r){var e=byId(m.entries,r.eid);out.push([new Date(m.start).toISOString().slice(0,16).replace('T',' '),m.title,m.mode,m.map,r.pos,e?entryName(e):'?',r.kills,r.pts])})});body=toCSV(out)}
  else {name='arenaboard-backup-'+day+'.json';body=JSON.stringify({exported:new Date().toISOString(),config:S.config,settings:{reveal:S.settings.reveal,season:S.settings.season},players:S.players,teams:S.teams.map(function(x){return {id:x.id,name:x.name,tag:x.tag,captain:x.captain,members:x.members}}),matches:S.matches,tournaments:S.tourneys,templates:S.templates,reports:S.reports,announcements:S.ann,archive:S.archive},null,1)}
  try{var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:k==='json'?'application/json':'text/csv;charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},500)}catch(e){}
  modal('<h2>💾 '+esc(name)+'</h2><p class="small muted">'+esc(t('downloaded',{f:name}))+'</p><textarea id="exTa" rows="7" class="mono" readonly>'+esc(body.replace(/^﻿/,''))+'</textarea><div class="grid2"><button class="btn sec" data-a="mclose">'+t('close')+'</button><button class="btn" data-copy-ta="exTa">'+t('copy')+'</button></div>');
}
""")

# handlers
rep("  case 'saveSettings':{var rv=+$('st_rev').value;if(!(rv>=1&&rv<=180)){toast('⚠ '+t('revealMins'));return}run(function(){return sb.from('app_settings').update({reveal_min:rv}).eq('id',1)},'✓');return}",
r"""  case 'saveSettings':{var rv=+$('st_rev').value;if(!(rv>=1&&rv<=180)){toast('⚠ '+t('revealMins'));return}
    var urls=['cf_wa','cf_yt','cf_ig'];for(var ui=0;ui<urls.length;ui++){var uv=val(urls[ui]);if(uv&&!/^https?:\/\//i.test(uv)){toast('⚠ https://…');return}}
    var ppv=val('cf_pp').split(',').map(function(x){return Math.max(0,parseInt(x,10)||0)}).filter(function(x,i,a){return a.length});
    var cfgNew=Object.assign({},S.config||{},{name:val('cf_name').slice(0,40),rules:$('cf_rules').value.trim().slice(0,1500),wa:val('cf_wa'),yt:val('cf_yt'),ig:val('cf_ig'),contact:val('cf_contact').slice(0,80),
      defKill:Math.min(20,Math.max(0,+$('cf_kill').value||0)),defMap:$('cf_map').value,defPP:ppv.length?ppv.slice(0,30):DEF_PP.slice(),defPrize:val('cf_prize').slice(0,80),
      slotsSolo:Math.min(200,Math.max(2,+$('cf_ss').value||48)),slotsDuo:Math.min(200,Math.max(2,+$('cf_sd').value||24)),slotsSquad:Math.min(200,Math.max(2,+$('cf_sq').value||12)),
      regOpen:$('cf_reg').checked,killFlag:Math.min(60,Math.max(3,+$('cf_kf').value||10))});
    run(function(){return sb.from('app_settings').update({reveal_min:rv,config:cfgNew}).eq('id',1)},'✓');return}
  case 'makeAdmin':{var pid=$('ad_pick').value;if(!pid){toast(t('pickPlayer'));return}var pa=P(pid);confirmBox(t('adminQ',{n:pa?pa.ign:''}),function(){run(function(){return rpc('admin_set_role',{p_player:pid,p_role:'admin'})},'✓')});return}
  case 'setRole':{var pr2=P(id);confirmBox(t('removeAdmin')+': '+(pr2?pr2.ign:'')+'?',function(){run(function(){return rpc('admin_set_role',{p_player:id,p_role:d.r})},'✓')});return}
  case 'exp':exportData(d.k);return;
  case 'delCancelled':{var cids=S.matches.filter(function(x){return x.status==='cancelled'}).map(function(x){return x.id});if(!cids.length)return;
    confirmBox(t('delQ',{n:cids.length}),function(){run(async function(){for(var ci=0;ci<cids.length;ci++){await q(sb.from('matches').delete().eq('id',cids[ci]))}},'✓')});return}""")


# ---------- social: featured video, social row ----------
rep("joinGroup:['Join WhatsApp group','WhatsApp গ্রুপে যোগ দিন'],", """joinGroup:['Join WhatsApp group','WhatsApp গ্রুপে যোগ দিন'],
featVidL:['Featured YouTube video (plays on players\\' Home)','ফিচার্ড YouTube ভিডিও (প্লেয়ারদের হোমে চলবে)'],featured:['Featured video','ফিচার্ড ভিডিও'],follow:['Follow us','আমাদের ফলো করুন'],watchCh:['Watch on YouTube','YouTube-এ দেখুন'],badVid:['That is not a YouTube video link.','এটা YouTube ভিডিও লিংক নয়।'],""")
rep("function communityCard(){", r"""function ytId(u){u=String(u||'');var m=u.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/live\/|\/embed\/)([A-Za-z0-9_-]{11})/);return m?m[1]:''}
function socialRow(){var yt=safeUrl(cfg('yt','')),ig=safeUrl(cfg('ig',''));if(!yt&&!ig)return '';
  return '<div class="row wrap" style="gap:6px"><span class="tiny muted b">'+t('follow')+'</span>'+(yt?'<a class="chip" style="text-decoration:none;background:#FF0000;border-color:#FF0000;color:#fff" href="'+esc(yt)+'" target="_blank" rel="noopener">▶ YouTube</a>':'')+(ig?'<a class="chip" style="text-decoration:none;background:linear-gradient(45deg,#F58529,#DD2A7B,#8134AF);border-color:transparent;color:#fff" href="'+esc(ig)+'" target="_blank" rel="noopener">📸 Instagram</a>':'')+'</div>'}
function featuredVideo(){var id=ytId(cfg('featVid',''));if(!id)return '';
  return '<h2>🎬 '+t('featured')+'</h2><div class="card" style="padding:0;overflow:hidden"><div style="position:relative;padding-top:56.25%"><iframe src="https://www.youtube-nocookie.com/embed/'+id+'" title="YouTube video" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div></div>'}
function communityCard(){""")
# Home: social row under header, featured video after stats
rep("""(p.banned?'<div class="card t-r b">⛔ '+t('banned')+'</div>':'')+""", """socialRow()+(p.banned?'<div class="card t-r b">⛔ '+t('banned')+'</div>':'')+""")
rep("""   '<h2>'+t('nextMatch')+'</h2>'+(next?""", """   featuredVideo()+'<h2>'+t('nextMatch')+'</h2>'+(next?""")
# Profile: social row after badges
rep("""   '<h3>'+t('myTeam')+'</h3>'+teamHtml+""", """   (socialRow()?'<div class="card">'+socialRow()+'</div>':'')+'<h3>'+t('myTeam')+'</h3>'+teamHtml+""")
# Match modal: watch link falls back to channel
rep("""   (m.yt?'<a class="small" href="'+esc(m.yt)+'" target="_blank" rel="noopener">▶ YouTube live</a>':'')+""",
    """   (m.yt?'<a class="small" href="'+esc(m.yt)+'" target="_blank" rel="noopener">▶ YouTube live</a>':(safeUrl(cfg('yt',''))?'<a class="small" href="'+esc(safeUrl(cfg('yt','')))+'" target="_blank" rel="noopener">▶ '+t('watchCh')+'</a>':''))+""")
# Settings field
rep("""inp('cf_contact',t('contactL'),c.contact||'','maxlength="80"')+'</div>'+""", """inp('cf_contact',t('contactL'),c.contact||'','maxlength="80"')+inp('cf_vid',t('featVidL'),c.featVid||'','placeholder="https://youtu.be/..."')+'</div>'+""")
rep("""    var ppv=val('cf_pp')""", """    var fv=val('cf_vid');if(fv&&!ytId(fv)){toast('⚠ '+t('badVid'));return}
    var ppv=val('cf_pp')""")
rep("""contact:val('cf_contact').slice(0,80),""", """contact:val('cf_contact').slice(0,80),featVid:fv,""")


# ---------- clearer message when a PIN account's UID is already used by another (e.g. admin email) account ----------
rep("featVidL:[", """uidTakenPin:['This UID is already used by another account (often the admin\\'s email account). Log out and use that account — or the admin can change the UID on that account first.','এই UID অন্য একটা অ্যাকাউন্টে আছে (সাধারণত অ্যাডমিনের ইমেইল অ্যাকাউন্ট)। লগ আউট করে সেই অ্যাকাউন্টে ঢুকুন — অথবা অ্যাডমিন আগে সেই অ্যাকাউন্টের UID বদলান।'],
featVidL:[""")
rep("  if(/profiles_game_uid_key/.test(m))return t('uidTaken');", "  if(/profiles_game_uid_key/.test(m))return isPinAcct()?t('uidTakenPin'):t('uidTaken');")
rep("if(S.players.some(function(p){return p.uid===u&&p.id!==SESSION.user.id})){toast(t('uidTaken'));return}", "if(S.players.some(function(p){return p.uid===u&&p.id!==SESSION.user.id})){toast(isPinAcct()?t('uidTakenPin'):t('uidTaken'));return}")


# ---------- admin UID may be shared ----------
rep("uidTakenPin:['This UID is already used by another account (often the admin\\'s email account). Log out and use that account — or the admin can change the UID on that account first.','এই UID অন্য একটা অ্যাকাউন্টে আছে (সাধারণত অ্যাডমিনের ইমেইল অ্যাকাউন্ট)। লগ আউট করে সেই অ্যাকাউন্টে ঢুকুন — অথবা অ্যাডমিন আগে সেই অ্যাকাউন্টের UID বদলান।'],",
    "uidTakenPin:['This UID already belongs to another player. If it is yours, ask the admin to check the Players list.','এই UID অন্য একজন প্লেয়ারের। এটা আপনার হলে অ্যাডমিনকে Players লিস্ট দেখতে বলুন।'],")
rep("  if(/profiles_game_uid_key/.test(m))return isPinAcct()?t('uidTakenPin'):t('uidTaken');", "  if(/profiles_game_uid_key|profiles_player_uid_uniq/.test(m))return isPinAcct()?t('uidTakenPin'):t('uidTaken');")
rep("if(S.players.some(function(p){return p.uid===u&&p.id!==SESSION.user.id})){toast(isPinAcct()?t('uidTakenPin'):t('uidTaken'));return}",
    "if(!(MYPROFILE&&MYPROFILE.role==='admin')&&S.players.some(function(p){return p.uid===u&&p.id!==SESSION.user.id&&p.role!=='admin'})){toast(isPinAcct()?t('uidTakenPin'):t('uidTaken'));return}")
rep("var uidCount={};S.players.forEach(function(p){uidCount[p.uid]=(uidCount[p.uid]||0)+1});", "var uidCount={};S.players.forEach(function(p){if(p.role!=='admin')uidCount[p.uid]=(uidCount[p.uid]||0)+1});")


# ---------- CRAZY update wiring ----------
rep("featVidL:[", """hub:['Hub','হাব'],level:['Level','লেভেল'],toNext:['to next level','পরের লেভেলে'],dayStreak:['day streak','দিন টানা'],checkIn:['Check in','চেক-ইন'],checkedIn:['Checked in today','আজ চেক-ইন হয়েছে'],
missions:['Weekly missions','সাপ্তাহিক মিশন'],resetsMon:['resets Monday','সোমবার রিসেট'],m_play:['Play {n} matches','{n}টা ম্যাচ খেলুন'],m_kills:['Get {n} kills','{n}টা কিল করুন'],m_top3:['Finish top 3','টপ ৩-এ শেষ করুন'],m_check:['Check in {n} days','{n} দিন চেক-ইন'],
liveStandings:['LIVE standings','লাইভ পয়েন্ট'],provisional:['provisional','অস্থায়ী'],votes:['votes','ভোট'],voteMvp:['Vote MVP','MVP ভোট'],voted:['Vote saved! ⭐','ভোট হয়েছে! ⭐'],
lobbyChat:['Lobby chat','লবি চ্যাট'],saySomething:['Say something…','কিছু লিখুন…'],noChat:['No messages yet — say hi! 👋','এখনও কোনো মেসেজ নেই — হাই বলুন! 👋'],needUpdate:['Ask the admin to run the latest SQL update.','অ্যাডমিনকে নতুন SQL আপডেট চালাতে বলুন।'],
longPress:['Long-press the image to save or share it.','ছবিটা চেপে ধরে সেভ বা শেয়ার করুন।'],avatar:['Avatar','অবতার'],shareCard:['Share my player card','আমার প্লেয়ার কার্ড শেয়ার'],sharePoster:['Share result poster','রেজাল্ট পোস্টার শেয়ার'],
challenges:['Team challenges','টিম চ্যালেঞ্জ'],challengeTeam:['Challenge a team','টিমকে চ্যালেঞ্জ'],capOnly:['Only your team captain can send challenges.','শুধু টিম ক্যাপ্টেন চ্যালেঞ্জ পাঠাতে পারে।'],challengedYou:['challenged you!','আপনাদের চ্যালেঞ্জ করেছে!'],
decline:['Decline','না'],accept:['Accept','রাজি'],waiting:['waiting for reply','উত্তরের অপেক্ষায়'],accepted:['Accepted','গৃহীত'],opponent:['Opponent','প্রতিপক্ষ'],trashTalk:['Message (trash talk 😈)','মেসেজ (একটু খোঁচা 😈)'],send:['Send','পাঠান'],
clipsWall:['Clips wall','ক্লিপ ওয়াল'],clipTitle:['Clip title (e.g. 1v4 clutch)','ক্লিপের নাম (যেমন 1v4 clutch)'],submitClip:['Submit clip','ক্লিপ জমা দিন'],clipNote:['YouTube links only. It shows here after admin approves.','শুধু YouTube লিংক। অ্যাডমিন অনুমোদন দিলে এখানে দেখাবে।'],
pendingReview:['Waiting for approval','অনুমোদনের অপেক্ষায়'],rejected:['Rejected','বাতিল'],noClips:['No clips yet — post your best play!','এখনও ক্লিপ নেই — সেরা খেলাটা দিন!'],clipsReview:['Clips to review','অনুমোদনের ক্লিপ'],
saveLive:['Save as LIVE (players see it now)','LIVE হিসেবে সেভ (প্লেয়াররা এখনই দেখবে)'],liveSaved:['Live standings updated 📡','লাইভ পয়েন্ট আপডেট হয়েছে 📡'],
checkinOk:['Checked in! 🔥 {n}-day streak','চেক-ইন হয়েছে! 🔥 {n} দিন টানা'],clipSent:['Clip sent for approval 🎬','ক্লিপ অনুমোদনের জন্য গেছে 🎬'],challengeSent:['Challenge sent! ⚔','চ্যালেঞ্জ পাঠানো হয়েছে! ⚔'],
featVidL:[""")

# data
rep("role:p.role,banned:p.banned,", "role:p.role,avatar:p.avatar||'',banned:p.banned,")
rep("flags:m.flags||[],season:m.season,tpl:m.tpl_key}", "flags:m.flags||[],season:m.season,tpl:m.tpl_key,live:m.live||null,challenge:!!m.challenge}")
rep("  MYPROFILE=byId(S.players,SESSION.user.id);", r"""  var ex=await Promise.all(['checkins','mvp_votes','clips','clip_likes','challenges'].map(function(tb){return fetchAll(tb).catch(function(){return []})}));
  S.checkins=ex[0].map(function(c){return {pid:c.player_id,day:String(c.day).slice(0,10)}});
  S.votes=ex[1].map(function(v){return {matchId:v.match_id,voter:v.voter,target:v.target}});
  S.clips=ex[2].map(function(c){return {id:c.id,pid:c.player_id,url:c.url,title:c.title,status:c.status,ts:ts(c.created_at)}});
  S.likes={};ex[3].forEach(function(l){(S.likes[l.clip_id]=S.likes[l.clip_id]||[]).push(l.player_id)});
  S.challenges=ex[4].map(function(c){return {id:c.id,from:c.from_team,to:c.to_team,mode:c.mode,start:ts(c.start_at),msg:c.message,status:c.status,matchId:c.match_id,ts:ts(c.created_at)}});
  MYPROFILE=byId(S.players,SESSION.user.id);""")

# crazy.js functions
CRAZY=open('/home/claude/online/crazy.js',encoding='utf-8').read()
rep("/* ============ events ============ */", CRAZY+"\n/* ============ events ============ */")

# tabs
rep("var PLAYER_TABS=['home','matches','tourneys','board','profile']", "var PLAYER_TABS=['home','matches','tourneys','hub','board','profile']")
rep("var IC={home:", "var IC={hub:'<path d=\"M13 2L4 14h7l-1 8 9-12h-7z\"/>',home:")
rep("profile:vProfile,dash:vDash", "profile:vProfile,hub:vHub,dash:vDash")
rep("  $('app').innerHTML=fn();", "  $('app').innerHTML=fn();\n  celebrateCheck();")

# home
rep("hdr('🔥 '+esc(p.ign),'<div class=\"av\" data-go=\"profile\">'+esc(p.ign.charAt(0).toUpperCase())+'</div>')", "hdr('🔥 '+esc(p.ign),'<div data-go=\"profile\" style=\"cursor:pointer\">'+avHtml(p,44)+'</div>')")
rep("   featuredVideo()+'<h2>'+t('nextMatch')", "   xpWidgets(p)+featuredVideo()+'<h2>'+t('nextMatch')")

# profile
rep("'<div class=\"card row\"><div class=\"av\" style=\"width:54px;height:54px;font-size:24px\">'+esc(p.ign.charAt(0))+'</div>", "'<div class=\"card row\">'+avHtml(p,54)+'")
rep("'<h3>'+t('badges')+'</h3><div class=\"row wrap\">'", """   '<div class="card st"><b class="small">🎭 '+t('avatar')+'</b><div class="row wrap" style="gap:6px">'+AVATARS.map(function(a){return '<button class="chip'+(p.avatar===a?' on':'')+'" data-a="setAvatar" data-v="'+a+'" style="font-size:18px;padding:4px 9px">'+a+'</button>'}).join('')+'</div><button class="btn sec sm" data-a="shareCard">📸 '+t('shareCard')+'</button></div>'+
'<h3>'+t('badges')+'</h3><div class="row wrap">'""")
rep("""tm.members.map(function(id){var x=P(id);return x?'<div class="lr"><div class="av">'+esc(x.ign.charAt(0))+'</div>""", """tm.members.map(function(id){var x=P(id);return x?'<div class="lr">'+avHtml(x)+'""")

# match modal extras
rep("    return '<div class=\"lr\"><div class=\"av\">'+esc(entryName(e).charAt(0))+'</div>", "    return '<div class=\"lr\">'+(e.k==='p'?avHtml(P(e.ref)):'<div class=\"av\">'+esc(entryName(e).charAt(0))+'</div>')+'")
rep("   roomBox(m)+actions+res+", """   liveTable(m)+(m.challenge&&captainInMatch(m)&&matchStatus(m)==='upcoming'&&!isAdmin()?'<button class="btn block" data-a="capRoom" data-id="'+m.id+'">🔑 '+t('setRoom')+'</button>':'')+
   roomBox(m)+actions+res+mvpBlock(m)+(m.status==='completed'&&m.results.length?'<button class="btn sec block" data-a="poster" data-id="'+m.id+'">📸 '+t('sharePoster')+'</button>':'')+chatBlock(m)+""")
rep("'<div class=\"card small muted\" style=\"white-space:pre-line\">📜 '+esc(cfg('rules',t('rulesText')))+'</div>');", "'<div class=\"card small muted\" style=\"white-space:pre-line\">📜 '+esc(cfg('rules',t('rulesText')))+'</div>');\n  if($('chatBox'))loadChat(m.id);")
# results form live button
rep("""'<button class="btn ok block" data-a="publish" data-id="'+m.id+'">✅ '+t('publish')+'</button>'""", """'<button class="btn sec block" data-a="saveLive" data-id="'+m.id+'">📡 '+t('saveLive')+'</button><button class="btn ok block" data-a="publish" data-id="'+m.id+'">✅ '+t('publish')+'</button>'""")
# bracket
rep("  tr.stages.forEach(function(st,si){\n    var rows=tourneyStandings(tr,si);", "  html+=bracketHtml(tr);\n  tr.stages.forEach(function(st,si){\n    var rows=tourneyStandings(tr,si);")
# admin dashboard: clips review
rep("'<h2>📣 '+t('announcements')+'</h2><div class=\"card st\"><textarea id=\"annTxt\"", "adminClipsBlock()+'<h2>📣 '+t('announcements')+'</h2><div class=\"card st\"><textarea id=\"annTxt\"")
# realtime: chat events refresh only the open chat
rep("on('postgres_changes',{event:'*',schema:'public'},function(){schedulePull()})", "on('postgres_changes',{event:'*',schema:'public'},function(pl){if(pl&&pl.table==='chat'){var cm=(pl.new&&pl.new.match_id)||(pl.old&&pl.old.match_id);if(openMatchId&&(!cm||cm===openMatchId))loadChat(openMatchId);return}schedulePull()})")

# handlers
rep("  case 'exp':exportData(d.k);return;", r"""  case 'exp':exportData(d.k);return;
  case 'checkin':run(async function(){var n=await rpc('daily_checkin');setTimeout(function(){confetti(90);toast(t('checkinOk',{n:n}))},50)});return;
  case 'setAvatar':run(function(){return sb.from('profiles').update({avatar:d.v}).eq('id',S.me.pid)});return;
  case 'shareCard':sharePlayerCard();return;
  case 'poster':shareMatchPoster(m);return;
  case 'voteMvp':{var tg3=$('mvp_t').value;run(function(){return sb.from('mvp_votes').insert({match_id:m.id,voter:S.me.pid,target:tg3})},t('voted')).then(function(ok){if(ok)openMatch(m.id)});return}
  case 'chatSend':{var tx2=val('chatIn');if(!tx2)return;$('chatIn').value='';sb.from('chat').insert({match_id:id,player_id:S.me.pid,text:tx2.slice(0,300)}).then(function(r){if(r.error){toast('⚠ '+niceErr(r.error));$('chatIn').value=tx2}loadChat(id)});return}
  case 'chatDel':{var cmid=d.m;sb.from('chat').delete().eq('id',id).then(function(){loadChat(cmid)});return}
  case 'capRoom':modal('<h2>🔑 '+t('setRoom')+'</h2><label class="f">'+t('roomId')+'<input id="cr_id" inputmode="numeric"></label><label class="f">'+t('pass')+'<input id="cr_pw"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doCapRoom" data-id="'+id+'">'+t('save')+'</button></div>');return;
  case 'doCapRoom':{var cr=val('cr_id'),cp=val('cr_pw');run(function(){return rpc('set_challenge_room',{p_match:id,p_room:cr,p_pass:cp})},'✓').then(function(ok){if(ok)openMatch(id)});return}
  case 'saveLive':{var lrows=collectResults(m).map(function(r){return {eid:r.eid,pos:r.pos,kills:r.kills,pts:(m.pp[r.pos-1]||0)+r.kills*m.killPts}});
    run(function(){return sb.from('matches').update({live:lrows}).eq('id',m.id)},t('liveSaved')).then(function(ok){if(ok)openMatch(m.id)});return}
  case 'newChallenge':challengeForm();return;
  case 'sendChallenge':{var cst=new Date($('ch_start').value).getTime();if(!cst){toast('⚠ '+t('start'));return}var cto=$('ch_to').value,cmo=$('ch_mode').value,cmsg=val('ch_msg');
    run(function(){return rpc('create_challenge',{p_to:cto,p_mode:cmo,p_start:new Date(cst).toISOString(),p_msg:cmsg})},t('challengeSent'));return}
  case 'chResp':{var okc=d.ok==='1';run(function(){return rpc('respond_challenge',{p_id:id,p_accept:okc})},okc?'⚔ ✓':'✓').then(function(ok){if(ok&&okc){confetti(80)}});return}
  case 'chCancel':run(function(){return rpc('cancel_challenge',{p_id:id})},'✓');return;
  case 'postClip':{var cu=val('clip_url'),ct=val('clip_title');if(!ytId(cu)||!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(cu)){toast('⚠ '+t('badVid'));return}
    run(function(){return sb.from('clips').insert({player_id:S.me.pid,url:cu,title:ct.slice(0,80)})},t('clipSent'));return}
  case 'likeClip':{var lk=(S.likes||{})[id]||[];run(function(){return lk.indexOf(S.me.pid)>=0?sb.from('clip_likes').delete().eq('clip_id',id).eq('player_id',S.me.pid):sb.from('clip_likes').insert({clip_id:id,player_id:S.me.pid})});return}
  case 'clipSet':run(function(){return sb.from('clips').update({status:d.s}).eq('id',id)},'✓');return;""")


# ---------- PWA: installable app ----------
rep('<meta name="apple-mobile-web-app-title" content="ArenaBoard">', '<meta name="apple-mobile-web-app-title" content="ArenaBoard">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" type="image/png" href="icons/icon-192.png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">')
rep("featVidL:[", """installApp:['Install app','অ্যাপ ইনস্টল'],installedOk:['App installed ✓ — open it from your app drawer.','অ্যাপ ইনস্টল হয়েছে ✓ — অ্যাপ লিস্ট থেকে খুলুন।'],runningAsApp:['Running as an installed app ✓','ইনস্টল করা অ্যাপ হিসেবে চলছে ✓'],
installAndroid:['Android (Chrome): tap ⋮ menu → "Install app".','Android (Chrome): ⋮ মেনু → "Install app"।'],installIos:['iPhone (Safari): tap Share → "Add to Home Screen".','iPhone (Safari): Share → "Add to Home Screen"।'],
installBanner:['Install the app for a faster, full-screen experience','দ্রুত, ফুল-স্ক্রিন অভিজ্ঞতার জন্য অ্যাপ ইনস্টল করুন'],
featVidL:[""")
rep("var channel=null;", r"""var channel=null;
var deferredInstall=null;
function isStandalone(){try{return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true}catch(e){return false}}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredInstall=e;var typing=document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);if(!typing&&!$('layer').innerHTML)render()});
window.addEventListener('appinstalled',function(){deferredInstall=null;toast(t('installedOk'));render()});
(function(){try{var h=location.hostname;if('serviceWorker' in navigator&&(location.protocol==='https:'||h==='localhost'||h==='127.0.0.1'))window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})})}catch(e){}})();
function installCard(){
  if(isStandalone())return '<div class="card small"><b>📲 '+t('runningAsApp')+'</b></div>';
  return '<div class="card st"><b class="small">📲 '+t('install')+'</b>'+(deferredInstall?'<button class="btn" data-a="installApp">📲 '+t('installApp')+'</button>':'')+
   '<p class="small muted">'+t('installAndroid')+'<br>'+t('installIos')+'</p><p class="tiny muted">'+t('onlineNote')+'</p></div>';
}""")
rep("""   '<div class="card st"><b class="small">📲 '+t('install')+'</b><p class="small muted">'+t('installNote')+'</p><p class="tiny muted">'+t('onlineNote')+'</p></div>';""", """   installCard();""")
# login screen + home: install button when the browser offers it
rep("""     '<button class="btn sec sm" data-a="authMode" data-m="in" style="align-self:center">🛠 '+t('adminLogin')+'</button>'+""", """     (deferredInstall&&!isStandalone()?'<button class="btn sec" data-a="installApp">📲 '+t('installApp')+'</button>':'')+
     '<button class="btn sec sm" data-a="authMode" data-m="in" style="align-self:center">🛠 '+t('adminLogin')+'</button>'+""")
rep("""socialRow()+(p.banned?""", """(deferredInstall&&!isStandalone()?'<div class="card row between" style="border-color:var(--acc)"><span class="small b">📲 '+t('installBanner')+'</span><button class="btn sm" data-a="installApp">'+t('installApp')+'</button></div>':'')+socialRow()+(p.banned?""")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'installApp':if(!deferredInstall){toast(t('installAndroid'));return}deferredInstall.prompt();deferredInstall.userChoice.then(function(){deferredInstall=null;render()}).catch(function(){});return;""")


# ---------- brand logo instead of the ⚔ box ----------
import re as _re
_n0=s.count('border-radius:18px">⚔</div>')
s=_re.sub(r'<div class="av" style="(margin:0 auto;)?width:60px;height:60px;font-size:28px;border-radius:18px">⚔</div>',
          lambda m: '<img src="icons/icon-192.png" alt="" style="'+(m.group(1) or '')+'width:84px;height:84px;border-radius:50%;display:block;box-shadow:0 0 24px rgba(255,40,40,.35)">', s)
print('logo spots replaced:', _n0)


# ---------- clearer boot errors ----------
rep("var channel=null;", "var channel=null;var BOOT_ERR='';")
rep("    await libLoad();\n", "    BOOT_ERR='';try{await libLoad()}catch(e){throw new Error('LIB: could not load the Supabase library from cdn.jsdelivr.net / unpkg.com (blocked network, ad-blocker or strict tracking protection?)')}\n")
rep("    var r=await sb.auth.getSession();if(r.error)throw r.error;", "    var r=await sb.auth.getSession();if(r.error)throw new Error('AUTH: '+(r.error.message||r.error));")
rep("    if(SESSION)await pull();\n    NET='ok';render();", "    if(SESSION){try{await pull()}catch(e){throw new Error('DATA: '+((e&&(e.message||e.code))||e)+(e&&e.hint?' ('+e.hint+')':''))}}\n    NET='ok';try{render()}catch(e){throw new Error('APP: '+(e&&e.message)+' @ '+String(e&&e.stack||'').split('\\n')[1])}")
rep("  }catch(e){console.error(e);NET='error';render()}", "  }catch(e){console.error(e);BOOT_ERR=String((e&&e.message)||e).slice(0,400);NET='error';render()}")
rep("""<p class="muted">'+t('offline')+'</p><button class="btn" data-a="retry">'+t('retry')+'</button></div>';""",
    """<p class="muted">'+t('offline')+'</p><button class="btn" data-a="retry">'+t('retry')+'</button>'+
   (BOOT_ERR?'<div class="card st" style="text-align:left"><b class="small">🔧 Details</b><div class="mono" id="bootErr" style="white-space:pre-wrap;word-break:break-word">'+esc(BOOT_ERR)+'</div><div class="grid2"><button class="btn sec sm" data-copy="'+esc(BOOT_ERR)+'">'+t('copy')+'</button><button class="btn sec sm" data-a="resetLocal">↺ Reset login</button></div></div>':'')+'</div>';""")
rep("  case 'retry':boot();return;", "  case 'retry':boot();return;\n  case 'resetLocal':try{Object.keys(localStorage).forEach(function(k){if(/^sb-|supabase/i.test(k))localStorage.removeItem(k)})}catch(e){}location.reload();return;")


# ---------- invites + founder ----------
rep("featVidL:[", """inviteTitle:['Invite friends','বন্ধুদের আনুন'],inviteNote:['Share your link. When a friend registers and plays 1 match, it counts for your badges.','লিংক শেয়ার করুন। বন্ধু রেজিস্টার করে ১টা ম্যাচ খেললে আপনার ব্যাজে গোনা হবে।'],
invJoined:['joined','জয়েন করেছে'],invPlayed:['played','খেলেছে'],invitedBy:['Invited by UID {u} 🎁','UID {u} আপনাকে ইনভাইট করেছে 🎁'],shareInvite:['Share invite','ইনভাইট শেয়ার'],
inviteMsg:['Join my free Free Fire tournaments on {b}! No entry fee, real matches, leaderboards 🔥 Register here: {l}','{b}-এ আমার ফ্রি Free Fire টুর্নামেন্টে যোগ দাও! কোনো এন্ট্রি ফি নেই 🔥 এখানে রেজিস্টার করো: {l}'],
founderL:['Founder badge for the first N players','প্রথম কতজন Founder ব্যাজ পাবে'],recruiters:['Recruiters','রিক্রুটার'],nextRec:['{n} more to {b}','{b} পেতে আর {n} জন'],founderOf:['Founder #{n}','ফাউন্ডার #{n}'],
featVidL:[""")
# capture ?ref= from the link, keep until registration
rep("var PREF_KEY='arenaboard.prefs';", r"""var PREF_KEY='arenaboard.prefs';
try{var _qs=new URLSearchParams(location.search),_rf=_qs.get('ref');if(_rf&&/^\d{8,12}$/.test(_rf)){var _pp=JSON.parse(localStorage.getItem('arenaboard.prefs')||'{}');_pp.ref=_rf;localStorage.setItem('arenaboard.prefs',JSON.stringify(_pp))}if(_rf)history.replaceState(null,'',location.pathname+location.hash)}catch(e){}""")
rep("role:p.role,avatar:p.avatar||'',", "role:p.role,avatar:p.avatar||'',invitedBy:p.invited_by||null,")
# resolve inviter at profile creation
rep("async function createPendingProfile(){", r"""async function inviterId(myUid){var r=PREF.ref;if(!r||r===myUid)return null;try{var q2=await sb.from('profiles').select('*').eq('game_uid',r).range(0,5);var rows=(q2.data||[]).filter(function(x){return x.id!==(SESSION&&SESSION.user.id)});var pl=rows.filter(function(x){return x.role==='player'})[0]||rows[0];return pl?pl.id:null}catch(e){return null}}
async function createPendingProfile(){""")
rep("if(!byId(S.players,SESSION.user.id)){var r=await sb.from('profiles').insert({id:SESSION.user.id,ign:pp.ign,game_uid:pp.uid});", "if(!byId(S.players,SESSION.user.id)){var inv=await inviterId(pp.uid);var row0={id:SESSION.user.id,ign:pp.ign,game_uid:pp.uid};if(inv)row0.invited_by=inv;var r=await sb.from('profiles').insert(row0);if(!r.error&&inv){delete PREF.ref;savePref()}")
rep("run(function(){return MYPROFILE?sb.from('profiles').update({ign:ign,game_uid:u}).eq('id',MYPROFILE.id):sb.from('profiles').insert({id:SESSION.user.id,ign:ign,game_uid:u})},'✓');return}",
    "run(async function(){if(MYPROFILE)return sb.from('profiles').update({ign:ign,game_uid:u}).eq('id',MYPROFILE.id);var inv=await inviterId(u);var row1={id:SESSION.user.id,ign:ign,game_uid:u};if(inv)row1.invited_by=inv;var rr=await sb.from('profiles').insert(row1);if(!rr.error&&inv){delete PREF.ref;savePref()}return rr},'✓');return}")
# helpers
rep("function avHtml(p,size){", r"""function founderNo(p){if(!p||p.role==='admin')return 0;var lim=+cfg('founderLimit',50)||50;var list=S.players.filter(function(x){return x.role!=='admin'}).sort(function(a,b){return a.created-b.created});var i=list.indexOf(p);return i>=0&&i<lim?i+1:0}
var REC_TIERS=[[3,'🎖','Recruiter'],[10,'🎖🎖','Squad Builder'],[25,'🏅','Legend Recruiter']];
function invitesOf(p){var all=S.players.filter(function(x){return x.invitedBy===p.id});return {joined:all.length,played:all.filter(function(x){return pst(x.id).m>0}).length}}
function recTier(n){var t0=null;REC_TIERS.forEach(function(x){if(n>=x[0])t0=x});return t0}
function inviteLink(p){return location.origin+location.pathname+'?ref='+encodeURIComponent(p.uid)}
function inviteCard(p){var iv=invitesOf(p),tr=recTier(iv.played),nx=null;REC_TIERS.forEach(function(x){if(!nx&&iv.played<x[0])nx=x});var link=inviteLink(p),msg=t('inviteMsg',{b:brandName(),l:link});
  return '<div class="card st" style="border-color:var(--acc)"><div class="row between"><b class="small">🔗 '+t('inviteTitle')+'</b>'+(tr?'<span class="tag t-acc">'+tr[1]+' '+tr[2]+'</span>':'')+'</div>'+
   '<div class="mono" style="word-break:break-all;background:var(--card2);padding:8px;border-radius:8px">'+esc(link)+'</div>'+
   '<div class="grid2"><button class="btn sec sm" data-copy="'+esc(link)+'">'+t('copy')+'</button><a class="btn sm" style="text-decoration:none;background:#25D366;color:#062" href="https://wa.me/?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">💬 '+t('shareInvite')+'</a></div>'+
   '<div class="row between small"><span>👥 '+iv.joined+' '+t('invJoined')+' · 🎮 '+iv.played+' '+t('invPlayed')+'</span>'+(nx?'<span class="tiny muted">'+t('nextRec',{n:nx[0]-iv.played,b:nx[2]})+'</span>':'')+'</div>'+
   (nx?'<div class="bar"><i style="width:'+Math.round(iv.played/nx[0]*100)+'%"></i></div>':'')+'<p class="tiny muted">'+t('inviteNote')+'</p></div>'}
function avHtml(p,size){""")
rep("  if(s.m>=10&&(p.trust==null||p.trust>=100))b.push(['✅','Clean Record']);return b}", "  if(s.m>=10&&(p.trust==null||p.trust>=100))b.push(['✅','Clean Record']);\n  try{var fn=founderNo(p);if(fn)b.unshift(['🌟','Founder #'+fn]);var rt=recTier(invitesOf(p).played);if(rt)b.push([rt[1],rt[2]]);if(mvpCount(p.id))b.push(['⭐','MVP ×'+mvpCount(p.id)])}catch(e){}\n  return b}")
# profile: invite card under the stats; home: small invite nudge
rep("   (socialRow()?'<div class=\"card\">'+socialRow()+'</div>':'')+'<h3>'+t('myTeam')+'</h3>'+teamHtml+", "   inviteCard(p)+(socialRow()?'<div class=\"card\">'+socialRow()+'</div>':'')+'<h3>'+t('myTeam')+'</h3>'+teamHtml+")
rep("   xpWidgets(p)+featuredVideo()+'<h2>'+t('nextMatch')", "   xpWidgets(p)+(founderNo(p)?'<div class=\"card row\" style=\"background:linear-gradient(90deg,#3a2a05,#1D2430)\"><span style=\"font-size:26px\">🌟</span><div class=\"grow\"><b>'+t('founderOf',{n:founderNo(p)})+'</b><div class=\"tiny muted\">'+esc(brandName())+'</div></div></div>':'')+featuredVideo()+'<h2>'+t('nextMatch')")
# register screen: show who invited
rep("""     (nw?'<label class="f">'+t('ign')+'<input id="lg_ign" maxlength="24" autocomplete="nickname"></label>':'')+""", """     (PREF.ref?'<div class="tag t-g" style="align-self:flex-start">'+esc(t('invitedBy',{u:PREF.ref}))+'</div>':'')+
     (nw?'<label class="f">'+t('ign')+'<input id="lg_ign" maxlength="24" autocomplete="nickname"></label>':'')+""")
# open register tab directly when arriving through an invite
rep("var authMode='pin';", "var authMode=(function(){try{return JSON.parse(localStorage.getItem('arenaboard.prefs')||'{}').ref?'pinNew':'pin'}catch(e){return 'pin'}})();")
# leaderboard: recruiters tab + founder star
rep("  var tabs=['season','fraggers','ratings','teams'];", "  var tabs=['season','fraggers','ratings','teams','recruiters'];")
rep("  if(boardTab==='teams'){rows=", "  if(boardTab==='recruiters'){rows=S.players.filter(function(p){return !p.banned&&p.role!=='admin'}).map(function(p){var iv=invitesOf(p),tr=recTier(iv.played);return {n:p.ign,me:p.id===S.me.pid,v:iv.played,sub:iv.joined+' '+t('invJoined')+(tr?' · '+tr[1]+' '+tr[2]:'')}}).filter(function(r){return r.v>0||r.me}).sort(function(a,b){return b.v-a.v})}\n  else if(boardTab==='teams'){rows=")
rep("t(k==='season'?'seasonPts':k)", "t(k==='season'?'seasonPts':k)")
rep("var v=boardTab==='season'?s.pts:boardTab==='fraggers'?s.kills:s.rating;return {n:p.ign,", "var v=boardTab==='season'?s.pts:boardTab==='fraggers'?s.kills:s.rating;return {n:(founderNo(p)?'🌟 ':'')+p.ign,")
# admin players list: founder + inviter info
rep("'<div class=\"tiny muted\">UID '+esc(p.uid)+(tm?' · '+esc(tm.tag):'')+' · R '+s.rating", "'<div class=\"tiny muted\">'+(founderNo(p)?'🌟#'+founderNo(p)+' · ':'')+'UID '+esc(p.uid)+(p.invitedBy&&P(p.invitedBy)?' · ← '+esc(P(p.invitedBy).ign):'')+(tm?' · '+esc(tm.tag):'')+' · R '+s.rating")
# admin settings: founder limit
rep("inp('cf_kf',t('killFlagL'),cfg('killFlag',10),'type=\"number\" min=\"3\" max=\"60\"')+'</div></div>'+", "inp('cf_kf',t('killFlagL'),cfg('killFlag',10),'type=\"number\" min=\"3\" max=\"60\"')+'</div>'+inp('cf_fl',t('founderL'),cfg('founderLimit',50),'type=\"number\" min=\"0\" max=\"1000\"')+'</div>'+")
rep("regOpen:$('cf_reg').checked,", "regOpen:$('cf_reg').checked,founderLimit:Math.min(1000,Math.max(0,+$('cf_fl').value||0)),")


# ---------- PROMO STUDIO ----------
rep("featVidL:[", """promoPost:['Promo post','প্রোমো পোস্ট'],shareImage:['Share / save image','ছবি শেয়ার / সেভ'],copyCaption:['Copy caption','ক্যাপশন কপি'],shareBoth:['Share image + caption','ছবি + ক্যাপশন শেয়ার'],
tipIg:['Instagram: share or save the image, post it, then paste the caption (tap Copy caption first).','Instagram: ছবি শেয়ার/সেভ করে পোস্ট করুন, তারপর ক্যাপশন পেস্ট করুন।'],
tipYt:['YouTube app → Create (+) → Post → add the image and paste the caption.','YouTube অ্যাপ → Create (+) → Post → ছবি দিন, ক্যাপশন পেস্ট করুন।'],
tipWa:['Send the message with the WhatsApp button, or share the image to your group / status.','WhatsApp বাটনে মেসেজ পাঠান, বা ছবি গ্রুপ/স্ট্যাটাসে শেয়ার করুন।'],
imgSaved:['Image saved ✓ (caption copied)','ছবি সেভ হয়েছে ✓ (ক্যাপশন কপি হয়েছে)'],promoStudio:['Promo studio','প্রোমো স্টুডিও'],promoNote:['Ready-made posts with your logo for Instagram, YouTube and WhatsApp. Edit the caption if you like.','আপনার লোগোসহ Instagram, YouTube, WhatsApp-এর রেডি পোস্ট। চাইলে ক্যাপশন বদলান।'],
weeklyRecap:['Weekly recap','সাপ্তাহিক রিক্যাপ'],nextMatchPost:['Next match','পরের ম্যাচ'],lastResults:['Last results','শেষ রেজাল্ট'],hashtagsL:['Hashtags for posts','পোস্টের হ্যাশট্যাগ'],
featVidL:[""")
PROMO=open('/home/claude/online/promo.js',encoding='utf-8').read()
rep("/* ============ events ============ */", PROMO+"\n/* ============ events ============ */")
rep("adminClipsBlock()+'<h2>📣 '+t('announcements')+'</h2>", "adminClipsBlock()+promoStudioCard()+'<h2>📣 '+t('announcements')+'</h2>")
# auto-open post after creating a match / tournament
rep("    mFilter='upcoming';run(function(){return sb.from('matches').insert(row)},'✓');return}",
    "    mFilter='upcoming';run(function(){return sb.from('matches').insert(row)},'✓').then(function(ok){if(!ok)return;var nm=S.matches.filter(function(x){return x.title===row.title&&Math.abs(x.start-st)<2000}).slice(-1)[0];if(nm)openPromo('match',nm)});return}")
rep("run(async function(){await q(sb.from('tournaments').insert({id:trn.id,", "run(async function(){await q(sb.from('tournaments').insert({id:trn.id,")
rep("await q(sb.from('matches').insert(mrows))},'✓').then(function(ok){if(ok)openTourney(trn.id)});return}", "await q(sb.from('matches').insert(mrows))},'✓').then(function(ok){if(ok&&TR(trn.id))openPromo('tourney',TR(trn.id))});return}")
# buttons in match + tournament modals (admin)
rep("""      '<button class="btn sec" data-a="shareM" data-id="'+m.id+'">📤 '+t('share')+'</button></div>';""", """      '<button class="btn sec" data-a="shareM" data-id="'+m.id+'">📤 '+t('share')+'</button>'+(st!=='cancelled'?'<button class="btn" style="grid-column:1/-1" data-a="promo" data-k="'+(st==='completed'?'results':'match')+'" data-id="'+m.id+'">📣 '+t('promoPost')+'</button>':'')+'</div>';""")
rep("  html+='<button class=\"btn sec block\" data-a=\"shareT\"", "  if(isAdmin())html+='<button class=\"btn block\" data-a=\"promo\" data-k=\"tourney\" data-id=\"'+tr.id+'\">📣 '+t('promoPost')+'</button>';\n  html+='<button class=\"btn sec block\" data-a=\"shareT\"")
# hashtags setting
rep("inp('cf_contact',t('contactL'),c.contact||'','maxlength=\"80\"')+", "inp('cf_contact',t('contactL'),c.contact||'','maxlength=\"80\"')+inp('cf_tags',t('hashtagsL'),cfg('hashtags','#FreeFire #FreeFireIndia #FFTournament #CustomRoom #Esports #FreeTournament'),'maxlength=\"300\"')+")
rep("contact:val('cf_contact').slice(0,80),", "contact:val('cf_contact').slice(0,80),hashtags:val('cf_tags').slice(0,300),")
# handlers
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'promo':{var pd=d.k==='match'||d.k==='results'?M(id):d.k==='tourney'?TR(id):null;if((d.k==='match'||d.k==='results'||d.k==='tourney')&&!pd)return;openPromo(d.k,pd);return}
  case 'promoFmt':PROMO.fmt=d.v;if(PROMO.hype&&PROMO.full&&Object.keys(PROMO.full).length&&!PROMO.full[d.v]&&geminiOn()&&!PROMO.bgBusy){promoFullFmt(d.v);return}paintPromo();return;
  case 'promoTab':PROMO.tab=d.v;paintPromo();return;
  case 'promoShareImg':promoShare(false);return;
  case 'promoShareAll':promoShare(true);return;""")


# ---------- SMART SUGGESTIONS ----------
rep("featVidL:[", """suggestions:['Suggestions','সাজেশন'],more:['More','আরো'],
featVidL:[""")
SUG=open('/home/claude/online/suggest.js',encoding='utf-8').read()
rep("/* ============ events ============ */", SUG+"\n/* ============ events ============ */")
rep('<textarea id="annTxt" rows="2"', "'+annSugHtml()+'<textarea id=\"annTxt\" rows=\"3\"")
rep("""<input id="nm_t" maxlength="60" placeholder="Night Squad Clash"></label>'""", """<input id="nm_t" maxlength="60" placeholder="Night Squad Clash"></label><div id="nmSug"></div>'""")
rep("var _matchFormDefaults=function(){try{", "var _matchFormDefaults=function(){try{setTimeout(refreshNameSug,0);")
rep("""<input id="nt_name" maxlength="50" placeholder="Bengal Cup Season 1"></label>'""", """<input id="nt_name" maxlength="50" placeholder="Bengal Cup Season 1"></label><div id="ntSug"></div>'""")
rep("function tourneyForm(){", "function tourneyForm(){setTimeout(refreshTourneySug,0);")
rep("document.addEventListener('change',function(ev){\n  var el=ev.target;\n  if(el.id==='ocrFile'", "document.addEventListener('change',function(ev){\n  var el=ev.target;\n  if(el.id==='nm_mode'||el.id==='nm_start'||el.id==='nm_map')refreshNameSug();\n  if(el.id==='nt_mode')refreshTourneySug();\n  if(el.id==='ocrFile'")
rep("var title=val('nm_t')||'Custom Room',", "var title=val('nm_t')||nameSugs($('nm_mode').value,new Date($('nm_start').value).getTime()||now(),$('nm_map').value)[0],")
rep("var nm=val('nt_name')||'Tournament',", "var nm=val('nt_name')||tourneySugs($('nt_mode').value)[0],")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'sug':{var tf=$(d.f);if(tf){tf.value=d.t;tf.focus();try{tf.setSelectionRange(tf.value.length,tf.value.length)}catch(e){}}return}
  case 'sugMore':SUG_SEED[d.w]=(SUG_SEED[d.w]||0)+1;if(d.w==='ann'&&$('annSug'))$('annSug').innerHTML=sugChips(annSugs(),'annTxt','ann',3);else if(d.w==='nm')refreshNameSug();else refreshTourneySug();return;""")


# ---------- link preview (Open Graph) + default brand ----------
rep("<title>ArenaBoard — Tournaments</title>", """<title>JIT ESPORTS — Free Tournaments</title>
<meta name="description" content="Free custom-room tournaments — no entry fee. Join matches, climb leaderboards, win MVP.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="JIT ESPORTS">
<meta property="og:title" content="JIT ESPORTS — Free Tournaments">
<meta property="og:description" content="Free custom-room matches every week. No entry fee. Leaderboards, MVP, missions. Register in 1 minute!">
<meta property="og:image" content="icons/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">""")
rep('<meta name="apple-mobile-web-app-title" content="ArenaBoard">', '<meta name="apple-mobile-web-app-title" content="JIT ESPORTS">')
rep("function brandName(){return cfg('name','')||PREF.brand||'ArenaBoard'}", "function brandName(){return cfg('name','')||PREF.brand||'JIT ESPORTS'}")

# ---------- check-in + waitlist ----------
rep("featVidL:[", """ciOpens:['✅ Check-in opens at {t}. Check in before {r} — if people are waiting, no-shows lose their slot.','✅ চেক-ইন খুলবে {t}-এ। {r}-এর আগে চেক-ইন করুন — কেউ অপেক্ষায় থাকলে না-আসাদের স্লট চলে যাবে।'],
ciNow:['✅ I\\'m ready — Check in','✅ আমি রেডি — চেক-ইন'],ciCloses:['closes in','বন্ধ হবে'],ciDone:['✅ Checked in — you\\'re ready!','✅ চেক-ইন হয়েছে — আপনি রেডি!'],ciClosed:['⛔ Check-in closed — your slot may go to the waitlist.','⛔ চেক-ইন বন্ধ — স্লট ওয়েটলিস্টে যেতে পারে।'],
ciOk:['Checked in! See you in the room 🎮','চেক-ইন হয়েছে! রুমে দেখা হবে 🎮'],wlJoin:['⏳ Join waitlist','⏳ ওয়েটলিস্টে নাম দিন'],wlWaiting:['waiting','অপেক্ষায়'],wlPos:['⏳ You are #{n} on the waitlist','⏳ ওয়েটলিস্টে আপনি #{n}'],wlLeave:['Leave waitlist','ওয়েটলিস্ট ছাড়ুন'],
wlNote:['If someone leaves or misses check-in, the next person on the waitlist gets the slot automatically.','কেউ ছেড়ে দিলে বা চেক-ইন না করলে ওয়েটলিস্টের পরের জন নিজে থেকেই স্লট পাবে।'],wlOk:['You are #{n} on the waitlist ⏳','ওয়েটলিস্টে আপনি #{n} ⏳'],
ciSettings:['Match check-in (fills no-show slots from the waitlist)','ম্যাচ চেক-ইন (না-আসা স্লট ওয়েটলিস্ট থেকে ভরবে)'],ciOpenL:['Check-in opens (min before start)','চেক-ইন খোলে (শুরুর কত মিনিট আগে)'],ciRelL:['Check-in deadline (min before start)','চেক-ইন শেষ (শুরুর কত মিনিট আগে)'],
pushBanner:['🔔 Turn on notifications — Room ID & new match alerts, even when the app is closed','🔔 নোটিফিকেশন চালু করুন — অ্যাপ বন্ধ থাকলেও রুম আইডি ও নতুন ম্যাচের খবর'],turnOn:['Turn on','চালু করুন'],
pushOnOk:['Notifications on 🔔','নোটিফিকেশন চালু 🔔'],pushDenied:['Notifications are blocked — allow them in your browser/app settings.','নোটিফিকেশন ব্লক করা — ব্রাউজার/অ্যাপ সেটিংসে অনুমতি দিন।'],pushNo:['This browser cannot get notifications. On iPhone, install the app first (Share → Add to Home Screen).','এই ব্রাউজারে নোটিফিকেশন হয় না। iPhone-এ আগে অ্যাপ ইনস্টল করুন।'],pushIsOn:['Notifications on','নোটিফিকেশন চালু'],
featVidL:[""")
rep("role:p.role,avatar:p.avatar||'',", "role:p.role,avatar:p.avatar||'',")
rep("(ents[e.match_id]=ents[e.match_id]||[]).push({id:e.id,k:e.kind,ref:e.kind==='p'?e.player_id:e.team_id,ts:ts(e.created_at)})", "(ents[e.match_id]=ents[e.match_id]||[]).push({id:e.id,k:e.kind,ref:e.kind==='p'?e.player_id:e.team_id,ts:ts(e.created_at),checked:!!e.checked_in})")
rep("tpl:m.tpl_key,live:m.live||null,challenge:!!m.challenge}", "tpl:m.tpl_key,live:m.live||null,challenge:!!m.challenge,released:!!m.released}")
rep("var ex=await Promise.all(['checkins','mvp_votes','clips','clip_likes','challenges']", "var ex=await Promise.all(['checkins','mvp_votes','clips','clip_likes','challenges','waitlist']")
rep("  S.challenges=ex[4].map(", "  S.waitlist=(ex[5]||[]).map(function(w){return {id:w.id,matchId:w.match_id,k:w.kind,ref:w.kind==='p'?w.player_id:w.team_id,ts:ts(w.created_at)}}).sort(function(a,b){return a.ts-b.ts});\n  S.challenges=ex[4].map(")
rep("function roomBox(m){", r"""function ciCfg(){return {on:cfg('checkinOn',true)!==false,open:+cfg('checkinOpen',15)||15,rel:+cfg('checkinRelease',5)||5}}
function hasCheckin(m){return ciCfg().on&&!m.tid&&!m.challenge}
function checkinBox(m){var p=me();if(!p||isAdmin()||!hasCheckin(m)||matchStatus(m)!=='upcoming')return '';var e=inMatch(m,p.id);if(!e)return '';var c=ciCfg(),openAt=m.start-c.open*6e4,relAt=m.start-c.rel*6e4;
  if(e.checked)return '<div class="card small b" style="border-color:var(--green);color:var(--green)">'+t('ciDone')+'</div>';
  if(m.released||now()>=relAt)return '<div class="card small" style="border-color:var(--red);color:var(--red)">'+t('ciClosed')+'</div>';
  if(now()<openAt)return '<div class="card small muted">'+t('ciOpens',{t:enTime(openAt).split(', ').pop(),r:enTime(relAt).split(', ').pop()})+' <span class="cd" data-cd="'+openAt+'"></span></div>';
  return '<button class="btn ok block" data-a="mcheckin" data-id="'+m.id+'">'+t('ciNow')+'</button><div class="tiny muted" style="text-align:center">'+t('ciCloses')+' <span class="cd" data-cd="'+relAt+'"></span></div>'}
function myWait(m){var p=me();if(!p)return 0;var list=(S.waitlist||[]).filter(function(w){return w.matchId===m.id});for(var i=0;i<list.length;i++){var w=list[i];if((w.k==='p'&&w.ref===p.id)||(w.k==='t'&&w.ref===p.teamId))return i+1}return 0}
function waitCount(m){return (S.waitlist||[]).filter(function(w){return w.matchId===m.id}).length}
var releaseTried={};
function roomBox(m){return checkinBox(m)+roomBox0(m)}
function roomBox0(m){""")
# waitlist actions in match modal (player)
rep("    if(m.tid&&st==='upcoming')actions='<div class=\"small muted\">🏆 '+t('viaTourney')+'</div>';", """    if(st==='upcoming'&&!joined&&hasCheckin(m)&&m.entries.length>=m.slots&&me()){var wp=myWait(m);actions=wp?'<div class="card st"><b class="small">'+t('wlPos',{n:wp})+'</b><button class="btn sec sm" data-a="wlLeave" data-id="'+m.id+'">'+t('wlLeave')+'</button><div class="tiny muted">'+t('wlNote')+'</div></div>':'<button class="btn block" style="background:var(--purple)" data-a="wlJoin" data-id="'+m.id+'">'+t('wlJoin')+' ('+waitCount(m)+' '+t('wlWaiting')+')</button><div class="tiny muted" style="text-align:center">'+t('wlNote')+'</div>'}
    if(m.tid&&st==='upcoming')actions='<div class="small muted">🏆 '+t('viaTourney')+'</div>';""")
rep("'<div class=\"grow\"><b class=\"small\">'+esc(entryName(e))+'</b>'+(flagged?", "'<div class=\"grow\"><b class=\"small\">'+esc(entryName(e))+'</b>'+(e.checked&&hasCheckin(m)&&matchStatus(m)==='upcoming'?' <span class=\"tag t-g\">✅</span>':'')+(flagged?")
rep("'<div class=\"row between tiny muted\"><span>'+t('slots')+' '+m.entries.length+'/'+m.slots+'</span>'", "'<div class=\"row between tiny muted\"><span>'+t('slots')+' '+m.entries.length+'/'+m.slots+(waitCount(m)?' · ⏳ '+waitCount(m):'')+'</span>'")
# auto-release no-shows (server only allows it after the deadline, once)
rep("  if(now()-lastRoomPull>20000&&", "  if(sb&&SESSION&&ciCfg().on)S.matches.forEach(function(m){if(m.released||releaseTried[m.id]||m.status!=='scheduled'||!hasCheckin(m))return;var rt=m.start-ciCfg().rel*6e4;if(now()>=rt&&now()<m.start+36e5){releaseTried[m.id]=1;sb.rpc('release_noshows',{p_match:m.id}).then(function(r){if(!r.error)schedulePull()})}});\n  if(now()-lastRoomPull>20000&&")
# settings
rep("inp('cf_fl',t('founderL'),cfg('founderLimit',50),'type=\"number\" min=\"0\" max=\"1000\"')+'</div>'+", "inp('cf_fl',t('founderL'),cfg('founderLimit',50),'type=\"number\" min=\"0\" max=\"1000\"')+'<label class=\"row small b\"><input type=\"checkbox\" id=\"cf_ci\" style=\"width:auto\" '+(ciCfg().on?'checked':'')+'> '+t('ciSettings')+'</label><div class=\"grid2\">'+inp('cf_cio',t('ciOpenL'),ciCfg().open,'type=\"number\" min=\"2\" max=\"120\"')+inp('cf_cir',t('ciRelL'),ciCfg().rel,'type=\"number\" min=\"1\" max=\"60\"')+'</div></div>'+")
rep("regOpen:$('cf_reg').checked,", "regOpen:$('cf_reg').checked,checkinOn:$('cf_ci').checked,checkinOpen:Math.min(120,Math.max(2,+$('cf_cio').value||15)),checkinRelease:Math.min(60,Math.max(1,+$('cf_cir').value||5)),")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'mcheckin':run(function(){return rpc('checkin_match',{p_match:id})},t('ciOk')).then(function(ok){if(ok&&openMatchId===id)openMatch(id)});return;
  case 'wlJoin':run(async function(){var n=await rpc('join_waitlist',{p_match:id});setTimeout(function(){toast(t('wlOk',{n:n}))},50)}).then(function(ok){if(ok)openMatch(id)});return;
  case 'wlLeave':run(function(){return rpc('leave_waitlist',{p_match:id})},'✓').then(function(ok){if(ok)openMatch(id)});return;""")

# ---------- push notifications ----------
rep("var deferredInstall=null;", r"""var deferredInstall=null;
var VAPID_PUBLIC='__VAPID__';
function pushOk(){return 'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function pushGranted(){try{return Notification.permission==='granted'}catch(e){return false}}
function b64u(s){var p='='.repeat((4-s.length%4)%4),b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
async function enablePush(){if(!pushOk()){toast(t('pushNo'));return}
  var perm=await Notification.requestPermission();if(perm!=='granted'){toast(t('pushDenied'));return}
  var reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(VAPID_PUBLIC)});
  var j=sub.toJSON();await rpc('save_push_sub',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth});PREF.pushOn=1;savePref();toast(t('pushOnOk'));render()}
async function pushUnsub(){try{var reg=await navigator.serviceWorker.getRegistration();var s2=reg&&await reg.pushManager.getSubscription();if(s2&&sb)await sb.rpc('remove_push_sub',{p_endpoint:s2.endpoint})}catch(e){}}
function pushBanner(){if(!me()||!pushOk()||pushGranted()&&PREF.pushOn||PREF.pushDismiss)return '';
  return '<div class="card row between" style="border-color:var(--blue)"><span class="small b">'+t('pushBanner')+'</span><div class="row"><button class="btn sm" data-a="pushOn">'+t('turnOn')+'</button><button class="btn sm sec" data-a="pushDismiss">✕</button></div></div>'}""".replace('__VAPID__','BPMx63PABTNBGkXXOn6rYBHUI-qppgfXrU2XCPEyGuCRkbBpP4Nody61YpbKZ610la99z9eww1o_TsBeQgkV2qM'))
rep("""socialRow()+(p.banned?""", """pushBanner()+socialRow()+(p.banned?""")
rep("""<button class="btn sec sm" data-a="notif">🔔 '+t('notif')+'</button>""", """<button class="btn sec sm" data-a="pushOn">🔔 '+(pushGranted()&&PREF.pushOn?'✓ '+t('pushIsOn'):t('notif'))+'</button>""")
rep("case 'logout':sb.auth.signOut().then(", "case 'logout':pushUnsub().then(function(){return sb.auth.signOut()}).then(")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'pushOn':enablePush().catch(function(e){toast('⚠ '+niceErr(e))});return;
  case 'pushDismiss':PREF.pushDismiss=1;savePref();render();return;""")


# ---------- home: check-in alerts for every match whose window is open ----------
rep("var releaseTried={};", r"""var releaseTried={};
function checkinAlerts(p){if(!p)return '';var c=ciCfg();if(!c.on)return '';
  return S.matches.filter(function(m){if(matchStatus(m)!=='upcoming'||!hasCheckin(m)||m.released)return false;var e=inMatch(m,p.id);return e&&!e.checked&&now()>=m.start-c.open*6e4&&now()<m.start-c.rel*6e4}).map(function(m){
    return '<div class="card st" style="border-color:var(--green)"><b class="small">✅ '+esc(m.title)+' — '+enTime(m.start).split(', ').pop()+'</b><button class="btn ok" data-a="mcheckin" data-id="'+m.id+'">'+t('ciNow')+'</button><div class="tiny muted">'+t('ciCloses')+' <span class="cd" data-cd="'+(m.start-c.rel*6e4)+'"></span></div></div>'}).join('')}""")
rep("pushBanner()+socialRow()+(p.banned?", "checkinAlerts(p)+pushBanner()+socialRow()+(p.banned?")


# ---------- team switch + team invite link ----------
rep("featVidL:[", """switchTeam:['Join another team (code)','অন্য টিমে জয়েন (কোড)'],switchWarn:['You will leave "{t}" and join the new team. If you are alone in "{t}", it will be deleted; if you are captain, another member becomes captain.','আপনি "{t}" ছেড়ে নতুন টিমে যাবেন। "{t}"-এ একা থাকলে টিমটা মুছে যাবে; ক্যাপ্টেন হলে অন্য সদস্য ক্যাপ্টেন হবে।'],
teamLink:['Team invite link','টিম ইনভাইট লিংক'],teamInviteMsg:['Join my squad "{n}" on {b}! Tap to join: {l}','{b}-এ আমার স্কোয়াড "{n}"-এ যোগ দাও! জয়েন করতে ট্যাপ করো: {l}'],
teamJoinQ:['Join the team with code {c}?','কোড {c}-এর টিমে জয়েন করবেন?'],notNow:['Not now','এখন না'],teamJoined:['You joined the team! 🎮','আপনি টিমে জয়েন করেছেন! 🎮'],
featVidL:[""")
# capture ?team=CODE from an invite link
rep("try{var _qs=new URLSearchParams(location.search),_rf=_qs.get('ref');", "try{var _qs=new URLSearchParams(location.search),_rf=_qs.get('ref'),_tm=_qs.get('team');if(_tm&&/^[A-Za-z0-9]{6}$/.test(_tm)){var _p2=JSON.parse(localStorage.getItem('arenaboard.prefs')||'{}');_p2.teamJoin=_tm.toUpperCase();localStorage.setItem('arenaboard.prefs',JSON.stringify(_p2));history.replaceState(null,'',location.pathname+location.hash)}")
# join modal: allowed even when already in a team, with a clear warning
rep("""  case 'joinTeam':modal('<h2>'+t('joinTeam')+'</h2><input id="tm_code" maxlength="6" style="text-transform:uppercase;font-size:20px;letter-spacing:3px">""",
    """  case 'joinTeam':{var cur=me()&&me().teamId?TM(me().teamId):null;modal('<h2>'+t('joinTeam')+'</h2>'+(cur?'<div class="card small" style="border-color:var(--acc2)">⚠ '+esc(t('switchWarn',{t:cur.name}))+'</div>':'')+'<input id="tm_code" maxlength="6" value="'+esc(d.v||'')+'" style="text-transform:uppercase;font-size:20px;letter-spacing:3px">""")
rep("""<button class="btn" data-a="doJoinTeam">'+t('join')+'</button></div>');return;""", """<button class="btn" data-a="doJoinTeam">'+t('join')+'</button></div>');return}""")
rep("run(function(){return rpc('join_team',{p_code:code})},'✓');return}", "delete PREF.teamJoin;savePref();run(function(){return rpc('join_team',{p_code:code})},t('teamJoined'));return}")
# team card: invite link + switch button
rep("""'<button class="btn sm no" data-a="leaveTeam">'+t('leaveTeam')+'</button></div>':""", """teamInviteBlock(tm)+'<div class="grid2"><button class="btn sm sec" data-a="joinTeam">🔁 '+t('switchTeam')+'</button><button class="btn sm no" data-a="leaveTeam">'+t('leaveTeam')+'</button></div></div>':""")
rep("function inviteLink(p){", r"""function teamInviteBlock(tm){if(!tm.code)return '';var l=location.origin+location.pathname+'?team='+tm.code,msg=t('teamInviteMsg',{n:tm.name,b:brandName(),l:l});
  return '<div class="st" style="gap:6px"><b class="tiny muted">🔗 '+t('teamLink')+'</b><div class="mono" style="word-break:break-all;background:var(--card2);padding:8px;border-radius:8px">'+esc(l)+'</div><div class="grid2"><button class="btn sm sec" data-copy="'+esc(l)+'">'+t('copy')+'</button><a class="btn sm" style="text-decoration:none;background:#25D366;color:#062" href="https://wa.me/?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">💬 WhatsApp</a></div></div>'}
var teamPromptShown=false;
function teamJoinPrompt(){if(teamPromptShown||!PREF.teamJoin||!me()||$('layer').innerHTML)return;teamPromptShown=true;var cur=me().teamId?TM(me().teamId):null;
  modal('<h2>🎮 '+esc(t('teamJoinQ',{c:PREF.teamJoin}))+'</h2>'+(cur?'<div class="card small" style="border-color:var(--acc2)">⚠ '+esc(t('switchWarn',{t:cur.name}))+'</div>':'')+'<input id="tm_code" type="hidden" value="'+esc(PREF.teamJoin)+'"><div class="grid2"><button class="btn sec" data-a="teamNotNow">'+t('notNow')+'</button><button class="btn" data-a="doJoinTeam">'+t('join')+'</button></div>')}
function inviteLink(p){""")
rep("  $('app').innerHTML=fn();\n  celebrateCheck();", "  $('app').innerHTML=fn();\n  celebrateCheck();\n  setTimeout(teamJoinPrompt,300);")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'teamNotNow':delete PREF.teamJoin;savePref();closeModal();return;""")


# ---------- AUTO SOCIAL POSTING ----------
rep("featVidL:[", """socialTitle:['Auto social posts','অটো সোশ্যাল পোস্ট'],socialNote:['New matches, tournaments and results are posted with a banner to your Telegram, Discord, Facebook Page and Instagram automatically (set up once in Supabase). WhatsApp and YouTube stay one-tap share.','নতুন ম্যাচ, টুর্নামেন্ট আর রেজাল্ট ব্যানারসহ অটো পোস্ট হবে।'],
socialAutoL:['Auto-post new matches, tournaments and results','নতুন ম্যাচ/টুর্নামেন্ট/রেজাল্ট অটো পোস্ট'],socialRemindL:['Post a "last call" reminder 1 hour before each match','ম্যাচের ১ ঘণ্টা আগে রিমাইন্ডার'],
socialRefresh:['Refresh','রিফ্রেশ'],socialQueued:['📣 Banner sent for auto-posting','📣 ব্যানার অটো পোস্টে পাঠানো হয়েছে'],socialFail:['Auto-post failed','অটো পোস্ট হয়নি'],
socialNone:['No auto posts yet.','এখনো কোনো অটো পোস্ট নেই।'],socialSending:['posting…','পোস্ট হচ্ছে…'],socialAgain:['Post again','আবার পোস্ট'],autoPostNow:['Auto-post to my channels','আমার চ্যানেলে অটো পোস্ট'],
featVidL:[""")
SOC=open('/home/claude/online/social.js',encoding='utf-8').read()
rep("/* ============ events ============ */", SOC+"\n/* ============ events ============ */")
rep("adminClipsBlock()+promoStudioCard()+", "adminClipsBlock()+promoStudioCard()+socialCard()+")
rep("if(nm)openPromo('match',nm)});return}", "if(nm){openPromo('match',nm);autoSocial('match',nm)}});return}")
rep("if(ok&&TR(trn.id))openPromo('tourney',TR(trn.id))});return}", "if(ok&&TR(trn.id)){openPromo('tourney',TR(trn.id));autoSocial('tourney',TR(trn.id))}});return}")
rep("return run(function(){return rpc('publish_results',{p_match:m.id,p_rows:payload,p_flags:flags})},t('published'));", "return run(function(){return rpc('publish_results',{p_match:m.id,p_rows:payload,p_flags:flags})},t('published')).then(function(ok){if(ok&&M(m.id)&&M(m.id).results.length)autoSocial('results',M(m.id));return ok});")
rep("""   '<p class="tiny muted">'+t(PROMO.tab==='ig'?'tipIg':PROMO.tab==='yt'?'tipYt':'tipWa')+'</p>')}""", """   (isAdmin()?'<button class="btn block" data-a="promoAuto" style="background:#2a7fff">🤖 '+t('autoPostNow')+'</button>':'')+
   '<p class="tiny muted">'+t(PROMO.tab==='ig'?'tipIg':PROMO.tab==='yt'?'tipYt':'tipWa')+'</p>')}""")
rep("  case 'exp':exportData(d.k);return;", """  case 'exp':exportData(d.k);return;
  case 'promoAuto':autoSocial(PROMO.type,PROMO.data,{manual:true,tab:PROMO.tab==='wa'?'yt':PROMO.tab,text:$('promoCap')?$('promoCap').value:''});return;
  case 'socSave':socialSave();return;
  case 'socLoad':SOCIAL_LOG=null;loadSocialLog();return;
  case 'socRepost':socialRepost(id);return;""")


# ---------- HOST PROGRAM / TEAM FINDER / NO-SHOWS / HUNT JIT / DISTRICTS / CALENDAR / GROWTH ----------
rep("featVidL:[", """hostMatch:['Host a match','ম্যাচ হোস্ট করুন'],hostedBy:['Hosted by','হোস্ট:'],huntTitle:['HUNT JIT — bounty match','হান্ট জিৎ — বাউন্টি ম্যাচ'],huntNote:['The admin plays in this match. Kill him to win the 🎯 Jit Hunter badge and +100 XP.','অ্যাডমিন এই ম্যাচে খেলবে। তাকে কিল করলে 🎯 Jit Hunter ব্যাজ আর +100 XP।'],
calendar:['Match calendar','ম্যাচ ক্যালেন্ডার'],calNote:['All matches in the next 14 days. Add them to your phone calendar so you never miss one.','আগামী ১৪ দিনের সব ম্যাচ।'],calDet:['Free Fire custom room match. Free entry. Open the app:','ফ্রি ফায়ার কাস্টম রুম ম্যাচ। অ্যাপ:'],icsAll:['Add all to calendar (.ics)','সব ক্যালেন্ডারে যোগ করুন'],addGcal:['Google Calendar','গুগল ক্যালেন্ডার'],open:['Open','খুলুন'],
district:['Your district','আপনার জেলা'],districtNote:['Shows on the District leaderboard. Your points help your district win.','জেলা লিডারবোর্ডে দেখাবে।'],districtPh:['e.g. Kolkata','যেমন Kolkata'],districts:['Districts','জেলা'],hunters:['Jit Hunters','জিৎ হান্টার'],playersN:['players','প্লেয়ার'],hunterSub:['+{n} bounty XP','+{n} বাউন্টি XP'],
lfgTitle:['Team finder','টিম খুঁজুন'],lfgAsk:['Looking for a team? Post here and captains can invite you.','টিম খুঁজছেন? পোস্ট করুন।'],lfgLive:['Your post is live (3 days)','আপনার পোস্ট চালু (৩ দিন)'],lfgRole:['Your role','আপনার রোল'],lfgPh:['e.g. Active 8–11 PM, good with SMG','যেমন রাত ৮–১১ অ্যাক্টিভ'],lfgPost:['Post','পোস্ট'],update:['Update','আপডেট'],remove:['Remove','সরান'],
lfgNone:['No one is looking for a team right now.','এখন কেউ টিম খুঁজছে না।'],lfgCapTip:['Captains: tap Invite. The player gets an invite in their Hub.','ক্যাপ্টেন: Invite চাপুন।'],invite:['Invite','ইনভাইট'],invSent:['Invited','ইনভাইট পাঠানো'],invitedYou:['invited you to join','আপনাকে ইনভাইট করেছে'],invJoin:['Join','জয়েন'],invNo:['No thanks','না'],
role_any:['Any role','যেকোনো'],role_rusher:['Rusher','রাশার'],role_sniper:['Sniper','স্নাইপার'],role_support:['Support','সাপোর্ট'],role_igl:['IGL / leader','IGL / লিডার'],
hostTitle:['Become a host','হোস্ট হন'],hostPitch:['Run your own custom matches for the community. Your name shows on every match you host.','নিজের কাস্টম ম্যাচ চালান।'],hostApplyBtn:['Apply to host','হোস্টের জন্য আবেদন'],hostPending:['Host application sent. The admin will check and approve soon.','আবেদন পাঠানো হয়েছে।'],hostRejected:['Your last application was not approved. You can apply again.','আগের আবেদন অনুমোদিত হয়নি।'],
hostHow:['Finish these steps, then send your application. The admin checks and approves it.','এই ধাপগুলো শেষ করে আবেদন পাঠান।'],stepIg:['Follow us on Instagram','ইনস্টাগ্রামে ফলো করুন'],stepWa:['Join our WhatsApp group','হোয়াটসঅ্যাপ গ্রুপে জয়েন করুন'],stepYt:['Visit our YouTube channel','ইউটিউব চ্যানেল দেখুন'],optional:['optional','ঐচ্ছিক'],
igUser:['Your Instagram username','আপনার ইনস্টাগ্রাম ইউজারনেম'],hostWhy:['Why do you want to host? (short)','কেন হোস্ট করতে চান?'],hostWhyPh:['e.g. I run a squad of 20 players in Howrah','যেমন হাওড়ায় ২০ জনের গ্রুপ আছে'],hostAgree:['I agree to the host rules','আমি হোস্ট নিয়ম মানব'],hostSend:['Send application','আবেদন পাঠান'],hostSent:['✓ Application sent','✓ আবেদন পাঠানো হয়েছে'],
hostVerify:['The admin checks your Instagram follow and WhatsApp join by hand before approving.','অ্যাডমিন হাতে চেক করে অনুমোদন দেবে।'],
hostRules:['Host rules:\\n• Free entry only. No entry fees, no money or diamond prizes.\\n• Share the Room ID on time (set it before the match).\\n• Publish honest results within 1 hour.\\n• Max 5 upcoming hosted matches at a time.\\n• Breaking rules = host access removed.','হোস্ট নিয়ম: ফ্রি এন্ট্রি, টাকা/ডায়মন্ড প্রাইজ নয়, সময়ে রুম আইডি, সৎ রেজাল্ট।'],
youHost:['You are a host','আপনি হোস্ট'],hostLimit:['{n}/5 upcoming hosted matches','{n}/5 আসন্ন হোস্ট ম্যাচ'],hostFormNote:['You are hosting this match. You set the room, enter results and mark no-shows.','আপনি এই ম্যাচ হোস্ট করছেন।'],
hostsTitle:['Hosts','হোস্ট'],hostNoApps:['No new host applications.','নতুন আবেদন নেই।'],hostCheck:['Check their Instagram follows you and they are in the WhatsApp group.','ইনস্টা ফলো আর হোয়াটসঅ্যাপ চেক করুন।'],approve:['Approve','অনুমোদন'],reject:['Reject','বাতিল'],revoke:['Remove host','হোস্ট সরান'],hostsNow:['Current hosts','বর্তমান হোস্ট'],
blockedList:['Blocked for no-shows','না আসার জন্য ব্লক'],unblock:['Unblock','আনব্লক'],markNoShow:['Mark no-shows','না-আসা মার্ক করুন'],marked:['marked','মার্ক করা'],
noShowHow:['Tick players who joined but did not come. Each no-show: −10 trust. {n} no-shows in 30 days = blocked from joining for {d} days. For teams, the captain gets it.','যারা জয়েন করে আসেনি তাদের টিক দিন।'],
bountyPick:['Pick Jit Hunters','জিৎ হান্টার বাছুন'],bountyHow:['Tick everyone who killed you in this match. Each gets the 🎯 Jit Hunter badge and +100 XP.','যারা আপনাকে কিল করেছে তাদের টিক দিন।'],bountyL:['Hunt Jit bounty match (I play in it)','হান্ট জিৎ বাউন্টি ম্যাচ'],
blockedTitle:['Joining blocked','জয়েন ব্লক'],blockedUntil:['You missed too many matches. You can join again after {d}.','অনেক ম্যাচে আসেননি। {d} এর পর আবার জয়েন করতে পারবেন।'],noShowsN:['{n} no-show(s) so far','{n} বার আসেননি'],
growth:['Growth','গ্রোথ'],gNew7:['New (7 days)','নতুন (৭ দিন)'],gNew30:['New (30 days)','নতুন (৩০ দিন)'],gActive:['Active (7 days)','অ্যাক্টিভ (৭ দিন)'],gFill:['Slots filled','স্লট ভরা'],gInv:['Invited → played','ইনভাইট → খেলেছে'],gRet:['Played 2+ matches','২+ ম্যাচ খেলেছে'],
gWeeks:['New players per week','সপ্তাহে নতুন প্লেয়ার'],gNow:['now','এখন'],gDays:['Busiest days (players joined, 60 days)','ব্যস্ত দিন'],gDist:['Top districts','শীর্ষ জেলা'],gNoShow:['{n} no-shows in the last 30 days','গত ৩০ দিনে {n} না-আসা'],
featVidL:[""")
G=open('/home/claude/online/growth.js',encoding='utf-8').read()
rep("/* ============ events ============ */", G+"\n/* ============ events ============ */")
# data
rep("teamId:p.team_id,created:ts(p.created_at)}", "teamId:p.team_id,created:ts(p.created_at),district:p.district||'',isHost:!!p.is_host,noshows:p.noshows||0,blockedUntil:p.blocked_until?ts(p.blocked_until):0}")
rep("released:!!m.released}", "released:!!m.released,hostId:m.host_id||null,bounty:!!m.bounty}")
rep("  MYPROFILE=byId(S.players,SESSION.user.id);", "  var gx=await Promise.all(['host_apps','noshows','lfg','team_invites','bounty_kills'].map(function(tb){return fetchAll(tb).catch(function(){return []})}));\n  S.hostApps=gx[0];S.noshows=gx[1];S.lfg=gx[2];S.invites=gx[3];S.bounty=gx[4];\n  MYPROFILE=byId(S.players,SESSION.user.id);")
# match views
rep("""hdr(t('matches'),isAdmin()?'<button class="btn sm" data-a="newMatch">＋ '+t('newMatch')+'</button>':'')""", """hdr(t('matches'),'<div class="row"><button class="btn sm sec" data-a="calendar" title="Calendar">📅</button>'+(isAdmin()?'<button class="btn sm" data-a="newMatch">＋ '+t('newMatch')+'</button>':isHostP()?'<button class="btn sm" data-a="newMatch">🎤 '+t('hostMatch')+'</button>':'')+'</div>')""")
rep("""(joined?'<span class="tag t-g">✓ '+t('joined')+'</span>':'')""", """(joined?'<span class="tag t-g">✓ '+t('joined')+'</span>':'')+(m.bounty?'<span class="tag t-r">🎯 HUNT</span>':'')+(m.hostId?'<span class="tag">🎤 '+esc(hostName(m))+'</span>':'')""")
rep("""'<h2>'+esc(m.title)+'</h2><div class="small muted">🗓 '""", """'<h2>'+esc(m.title)+'</h2>'+matchBadges(m)+'<div class="small muted">🗓 '""")
rep("roomBox(m)+actions+res+", "roomBox(m)+actions+manageExtras(m)+res+")
rep("""  if(isAdmin()){
    actions='<div class="grid2">'""", """  if(isAdmin()||hostOf(m)){
    actions='<div class="grid2">'""")
rep("if(!isAdmin()&&!joined)return '';", "if(!isAdmin()&&!hostOf(m)&&!joined)return '';")
rep("if(!isAdmin()&&now()<revealAt)", "if(!isAdmin()&&!hostOf(m)&&now()<revealAt)")
rep("""'<div class="small muted">🛡 '+t('noFee')+'</div><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="createMatch">'""", """(isAdmin()?'<label class="row small b"><input type="checkbox" id="nm_bounty" style="width:auto"> 🎯 '+t('bountyL')+'</label>':'<div class="tiny muted">🎤 '+t('hostFormNote')+'</div>')+'<div class="small muted">🛡 '+t('noFee')+'</div><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="createMatch">'""")
rep("mFilter='upcoming';run(function(){return sb.from('matches').insert(row)}", "if(!isAdmin())row.host_id=S.me.pid;else if($('nm_bounty')&&$('nm_bounty').checked)row.bounty=true;mFilter='upcoming';run(function(){return sb.from('matches').insert(row)}")
# profile, hub, board, badges, xp, dash
rep("inviteCard(p)+(socialRow()?", "growthProfileCards(p)+inviteCard(p)+(socialRow()?")
rep("hdr('⚡ '+t('hub'))+", "hdr('⚡ '+t('hub'))+lfgBlock()+")
rep("var tabs=['season','fraggers','ratings','teams','recruiters'];", "var tabs=['season','fraggers','ratings','teams','districts','hunters','recruiters'];")
rep("if(boardTab==='recruiters'){", "if(boardTab==='districts'){rows=districtRows()}else if(boardTab==='hunters'){rows=hunterRows()}else if(boardTab==='recruiters'){")
rep("if(s.kills>0)b.push(['🩸','First Blood']);", "var bk=bountyCount(p.id);if(bk)b.push(['🎯','Jit Hunter'+(bk>1?' ×'+bk:'')]);if(p.isHost)b.push(['🎤','Host']);if(s.kills>0)b.push(['🩸','First Blood']);")
rep("+pastMissionXP(pid)}", "+pastMissionXP(pid)+bountyCount(pid)*100}")
rep("adminClipsBlock()+promoStudioCard()+socialCard()+", "adminClipsBlock()+hostAppsCard()+growthCard()+promoStudioCard()+socialCard()+")
# events
rep("  case 'socRepost':socialRepost(id);return;", """  case 'socRepost':socialRepost(id);return;
  case 'calendar':openCalendar();return;
  case 'icsAll':downloadIcs();return;
  case 'saveDistrict':run(function(){return sb.from('profiles').update({district:normDist($('pf_dist').value),city:normCity(val('pf_city'))}).eq('id',S.me.pid)},'✓');return;
  case 'lfgSave':{var lr=$('lfg_role').value,lap=$('lfg_ap')&&$('lfg_ap').checked;run(async function(){await q(sb.from('lfg').upsert({player_id:S.me.pid,mode:$('lfg_mode').value,role:lr,note:val('lfg_note').slice(0,120),updated_at:new Date().toISOString()},{onConflict:'player_id'}));if(lr!=='any')await q(sb.from('profiles').update({play_role:lr}).eq('id',S.me.pid))},'✓').then(function(ok){if(ok){openPromo('lfg',S.me.pid);if(lap)finderAutoPost('lfg',S.me.pid)}});return}
  case 'lfgDel':run(function(){return sb.from('lfg').delete().eq('player_id',S.me.pid)},'✓');return;
  case 'tInvite':{var mt=me()&&me().teamId;if(!mt)return;run(function(){return sb.from('team_invites').insert({team_id:mt,player_id:id})},'📩 '+t('invSent'));return}
  case 'invYes':run(function(){return rpc('accept_team_invite',{p_team:id})},'✓');return;
  case 'invNo':run(function(){return sb.from('team_invites').delete().eq('team_id',id).eq('player_id',S.me.pid)});return;
  case 'hostApply':HOSTSTEP=null;hostApplyForm();['ig','wa','yt'].forEach(function(k){if(!safeUrl(cfg(k,''))){HOSTSTEP[k]=k!=='yt';var x=$('hs_'+k);if(x)x.textContent=HOSTSTEP[k]?'✅':'⬜'}});return;
  case 'hostStep':HOSTSTEP=HOSTSTEP||{};HOSTSTEP[d.k]=true;if($('hs_'+d.k))$('hs_'+d.k).textContent='✅';return;
  case 'hostSubmit':{if(!$('ha_rules').checked){toast('⚠ '+t('hostAgree'));return}if(!HOSTSTEP||!HOSTSTEP.ig||!HOSTSTEP.wa){toast('⚠ '+t('hostHow'));return}
    var hs={ig:!!HOSTSTEP.ig,wa:!!HOSTSTEP.wa,yt:!!HOSTSTEP.yt,rules:true};run(function(){return rpc('apply_host',{p_ig:val('ha_ig'),p_note:val('ha_note'),p_steps:hs})},t('hostSent'));return}
  case 'hostNew':view='matches';render();matchForm();return;
  case 'hostAct':run(function(){return rpc('admin_host',{p_player:id,p_action:d.k})},'✓');return;
  case 'unblock':run(function(){return rpc('admin_clear_block',{p_player:id})},'✓');return;
  case 'noShow':noShowForm(m);return;
  case 'noShowSave':{var ns=[].slice.call(document.querySelectorAll('.nsChk')).filter(function(x){return x.checked&&!x.disabled}).map(function(x){return x.value});if(!ns.length){closeModal();return}
    run(function(){return rpc('mark_noshows',{p_match:m.id,p_entries:ns})},'✓').then(function(ok){if(ok)openMatch(m.id)});return}
  case 'bountyOpen':bountyForm(m);return;
  case 'bountySave':{var bk=[].slice.call(document.querySelectorAll('.bkChk')).filter(function(x){return x.checked}).map(function(x){return x.value});
    run(function(){return rpc('admin_bounty',{p_match:m.id,p_players:bk})},'🎯 ✓').then(function(ok){if(ok)openMatch(m.id)});return}""")


# ---------- CITY + DISTRICT, PLAYER ROLES, TEAM RECRUITING, SHARE POSTS, SMOOTH MOBILE ----------
rep("featVidL:[", """location:['Location & role','লোকেশন ও রোল'],cityL:['City / town','শহর'],districtL:['District','জেলা'],cityPh:['e.g. Barasat','যেমন বারাসাত'],choose:['choose','বাছুন'],otherDist:['Other (outside WB)','অন্য (পশ্চিমবঙ্গের বাইরে)'],myRole:['Your role in a team','টিমে আপনার রোল'],saveLoc:['Save location','লোকেশন সেভ'],
fPlayers:['Players looking','প্লেয়ার খুঁজছে'],fTeams:['Teams recruiting','টিম লোক নিচ্ছে'],shareLfg:['Share my post (Insta, FB, WhatsApp…)','আমার পোস্ট শেয়ার'],shareRec:['Share recruiting post (Insta, FB, WhatsApp…)','রিক্রুট পোস্ট শেয়ার'],
recAsk:['Need players? Post what your team needs','লোক লাগবে? পোস্ট করুন'],recLive:['Your recruiting post is live (7 days)','আপনার রিক্রুট পোস্ট চালু (৭ দিন)'],recNeed:['Roles you need:','যে রোল লাগবে:'],recNeedShort:['Need:','লাগবে:'],recPh:['e.g. Scrims every night 9 PM, Bengali/Hindi','যেমন রোজ রাত ৯টায় স্ক্রিম'],
recCapOnly:['Only your team captain can post a recruiting ad.','শুধু ক্যাপ্টেন রিক্রুট পোস্ট দিতে পারে।'],recNone:['No team is recruiting right now.','এখন কোনো টিম লোক নিচ্ছে না।'],joinThis:['Join this team','এই টিমে জয়েন'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/smooth.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("district:p.district||'',", "district:p.district||'',city:p.city||'',playRole:p.play_role||'',")
rep("['host_apps','noshows','lfg','team_invites','bounty_kills']", "['host_apps','noshows','lfg','team_invites','bounty_kills','team_recruit']")
rep("S.bounty=gx[4];", "S.bounty=gx[4];S.recruit=gx[5];")
rep("  return c}\n\n/* ---- poster drawing", "  else if(type==='lfg'||type==='recruit'){c=lfgPromo(type,d)}\n  return c}\n\n/* ---- poster drawing")
rep("[['ig','📸 Instagram'],['yt','▶ YouTube'],['wa','💬 WhatsApp']]", "[['ig','📸 Instagram'],['yt',(PROMO.type==='lfg'||PROMO.type==='recruit')?'📘 Facebook':'▶ YouTube'],['wa','💬 WhatsApp']]")
rep("  html+=(rows.length?", "  if(boardTab==='districts')html+=locSeg();\n  html+=(rows.length?")
rep("""<b class="small">'+esc(x.ign)+'</b>'+(tm.captain===id?' <span class="tag t-acc">'+t('captain')+'</span>':'')""", """<b class="small">'+esc(x.ign)+'</b>'+(tm.captain===id?' <span class="tag t-acc">'+t('captain')+'</span>':'')+roleTag(id)""")
# smooth rendering
rep("  derive();\n  var tabs=isAdmin()?ADMIN_TABS:PLAYER_TABS;if(tabs.indexOf(view)<0)view=tabs[0];", "  derive();lfgFocusCheck();\n  var tabs=isAdmin()?ADMIN_TABS:PLAYER_TABS;if(tabs.indexOf(view)<0)view=tabs[0];")
rep("  $('app').innerHTML=fn();", "  paintApp(fn());")
rep("  if(hasModal&&typing)return; render(); if(hasModal&&openM&&!$('layer').querySelector('.rpos'))openMatch(openM); else if(hasModal&&openT)openTourney(openT)}", "  smoothRerender(openM,openT,hasModal)}")
rep("""function modal(h){$('layer').innerHTML='<div class="modal-bg" data-bg="1"><div class="modal stack">'+h+'</div></div>';tick()}""", """function modal(h){if(h===MODAL_HTML&&$('layer').querySelector('.modal'))return;var fresh=!$('layer').innerHTML;MODAL_HTML=h;$('layer').innerHTML='<div class="modal-bg'+(fresh?' ab-in':'')+'" data-bg="1"><div class="modal stack">'+h+'</div></div>';tick()}""")
rep("</style>", """html{-webkit-text-size-adjust:100%}*{-webkit-tap-highlight-color:transparent}
button,a,label,select,.click,.chip,.tab,[data-a],[data-om],[data-ot],[data-go]{touch-action:manipulation}
input,select,textarea{font-size:16px}
.modal{max-height:90vh;max-height:90dvh;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
.modal-bg{overscroll-behavior:contain}
.modal-bg.ab-in{animation:abFade .15s ease-out}.modal-bg.ab-in .modal{animation:abUp .2s ease-out}
@keyframes abFade{from{opacity:0}to{opacity:1}}@keyframes abUp{from{transform:translateY(28px);opacity:.5}to{transform:none;opacity:1}}
body.ab-lock{overflow:hidden}
.btn,.chip,.card.click{transition:transform .08s ease}.btn:active,.chip:active,.card.click:active{transform:scale(.97)}
.chip input[type=checkbox]{accent-color:var(--acc)}
img{max-width:100%}
@media (prefers-reduced-motion:reduce){.modal-bg.ab-in,.modal-bg.ab-in .modal{animation:none}.btn,.chip,.card.click{transition:none}}
</style>""")
# posters: rows never run into the bottom box
rep("y+=30;(c.rows||[]).slice(0,6).forEach(function(r){", "y+=30;var _rows=(c.rows||[]).slice(0,6),_by=(fmt==='story'?H-420:H-240)-24;if(_rows.length&&y+_rows.length*122*sc>_by)sc=Math.max(.6,(_by-y)/(_rows.length*122));_rows.forEach(function(r){")
# events
rep("  case 'socRepost':socialRepost(id);return;", """  case 'socRepost':socialRepost(id);return;
  case 'finderTab':FINDER_TAB=d.v;render();return;
  case 'locMode':LOC_MODE=d.v;render();return;
  case 'myRole':run(function(){return sb.from('profiles').update({play_role:d.v}).eq('id',S.me.pid)},'🎯 '+t('role_'+d.v));return;
  case 'lfgShare':openPromo('lfg',S.me.pid);return;
  case 'recShare':{var rt=me()&&me().teamId;if(rt)openPromo('recruit',rt);return}
  case 'recSave':{var rt2=me()&&me().teamId,rap=$('rec_ap')&&$('rec_ap').checked;if(!rt2)return;var rr=[].slice.call(document.querySelectorAll('.rcChk')).filter(function(x){return x.checked}).map(function(x){return x.value});
    run(function(){return sb.from('team_recruit').upsert({team_id:rt2,mode:$('rec_mode').value,roles:rr,note:val('rec_note').slice(0,120),updated_at:new Date().toISOString()},{onConflict:'team_id'})},'✓').then(function(ok){if(ok){openPromo('recruit',rt2);if(rap)finderAutoPost('recruit',rt2)}});return}
  case 'recDel':{var rt3=me()&&me().teamId;run(function(){return sb.from('team_recruit').delete().eq('team_id',rt3)},'✓');return}
  case 'joinRecruit':{var jt=TM(id),cur=me()&&me().teamId?TM(me().teamId):null;var go=function(){run(function(){return rpc('join_recruit',{p_team:id})},t('teamJoined'))};
    if(cur)confirmBox(t('switchWarn',{t:cur.name}),go);else go();return}""")

# ---------- PRO POSTER THEMES + FINDER AUTO-POST ----------
rep("featVidL:[", """newStyle:['New style','নতুন স্টাইল'],socialWait:['Waiting for you','আপনার অনুমোদনের অপেক্ষায়'],socialApprove:['Approve & post','অনুমোদন ও পোস্ট'],
socialFinderL:['Team finder posts (players & teams) can go to my channels','টিম ফাইন্ডার পোস্ট আমার চ্যানেলে যেতে পারে'],socialFautoL:['…without my approval (not recommended)','…আমার অনুমোদন ছাড়া (সুপারিশ করা হয় না)'],
alsoPost:['Also post it on {b} channels','{b} চ্যানেলেও পোস্ট করুন'],finderSent:['📣 Sent to the admin — it will be posted after approval','📣 অ্যাডমিনের কাছে পাঠানো হয়েছে'],finderPosted:['📣 Posted on our channels!','📣 চ্যানেলে পোস্ট হয়েছে!'],
finderLimit:['You can send 2 posts to our channels every 12 hours.','১২ ঘণ্টায় ২টি পোস্ট পাঠানো যায়।'],
featVidL:[""")
rep("function promoCanvas(c,fmt){", "function promoCanvasClassic(c,fmt){")
rep("/* ============ events ============ */", open('/home/claude/online/poster.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("function openPromo(type,data){PROMO.type=type;PROMO.data=data;", "function openPromo(type,data){PROMO.type=type;PROMO.data=data;PROMO.theme=nextTheme();")
rep("cv=promoCanvas(c,PROMO.fmt);", "cv=promoCanvas(c,PROMO.fmt,PROMO.theme);")
rep("""   '<img id="promoImg" """, """   '<div class="row between"><span class="tiny muted">🎨 '+esc(THEMES[PROMO.theme%THEMES.length].name)+'</span><button class="btn sec sm" data-a="promoStyle">🎨 '+t('newStyle')+'</button></div>'+
   '<img id="promoImg" """)
rep("  case 'socRepost':socialRepost(id);return;", """  case 'socRepost':socialRepost(id);return;
  case 'promoStyle':PROMO.theme=nextTheme();paintPromo();return;
  case 'socReview':{var okk=d.k==='1';(async function(){try{await rpc('review_social',{p_id:id,p_ok:okk});toast(okk?'✓ '+t('socialQueued'):'✓');SOCIAL_LOG=null;loadSocialLog()}catch(e){toast('⚠ '+niceErr(e))}})();return}""")

# ---------- LEADERBOARD FIX + ONE ADMIN TAB ----------
rep("featVidL:[", """matchN1:['match','ম্যাচ'],bEmpty:['Nobody here yet — play a match to get on the board!','এখনো কেউ নেই — ম্যাচ খেলে বোর্ডে উঠুন!'],
bh_season:['Points from every match this season. Ties: more Booyahs, then more kills.','এই সিজনের মোট পয়েন্ট।'],bh_fraggers:['Total kills this season. Ties: better K/D.','এই সিজনের মোট কিল।'],
bh_ratings:['Skill rating (starts at 1000). Beat stronger players to climb faster.','স্কিল রেটিং (১০০০ থেকে শুরু)।'],bh_teams:['Team points from squad and duo matches.','টিমের মোট পয়েন্ট।'],
bh_districts:['Points of all players from each district or city added together.','জেলা/শহরের সব প্লেয়ারের পয়েন্ট যোগ করে।'],bh_hunters:['Players who killed the admin in Hunt Jit matches.','হান্ট জিৎ ম্যাচে অ্যাডমিনকে কিল করেছে।'],
bh_recruiters:['Friends you invited who played at least 1 match.','আপনার ইনভাইটে আসা বন্ধু যারা ১টা ম্যাচ খেলেছে।'],
adminTab:['Admin','অ্যাডমিন'],socialAdm:['Promo & posts','প্রোমো ও পোস্ট'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/adminboard.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
cut("function vBoard(){", "function langSeg(){", "")
cut("adminClipsBlock()+hostAppsCard()+growthCard()", "'<h2>⚡ '+t('upcoming')+'</h2>'", "adminClipsBlock()+")
rep("ADMIN_TABS=['dash','matches','tourneys','players','settings'];", "ADMIN_TABS=['dash','amatches','atourneys','players','social','growth','settings'];")
rep("  var tabs=isAdmin()?ADMIN_TABS:PLAYER_TABS;if(tabs.indexOf(view)<0)view=tabs[0];", "  var canA=canAdminP(),tabs=PLAYER_TABS.concat(canA?['dash']:[]);if(tabs.indexOf(view)<0&&!(canA&&ADMIN_TABS.indexOf(view)>=0))view='home';S.me.role=(canA&&ADMIN_TABS.indexOf(view)>=0)?'admin':'player';")
rep("""var bd=(k==='players'&&openR)?openR:(k==='matches'&&isAdmin()&&pend)?pend:0;return '<button class="tab'+(view===k?' on':'')+'" data-go="'+k+'">'+svg(k)+t(k)+""", """var bd=k==='dash'?adminBadge():0;return '<button class="tab'+((view===k||(k==='dash'&&isAdmin()))?' on':'')+'" data-go="'+k+'">'+svg(k)+t(k==='dash'?'adminTab':k)+""")
rep("var fn={home:vHome,matches:vMatches,tourneys:vTourneys,board:vBoard,profile:vProfile,hub:vHub,dash:vDash,players:vPlayers,settings:vSettings}[view];", "var fn={home:vHome,matches:vMatches,tourneys:vTourneys,board:vBoard,profile:vProfile,hub:vHub,dash:vDash,players:vPlayersAdmin,settings:vSettings,amatches:vMatches,atourneys:vTourneys,social:vSocialAdmin,growth:vGrowthAdmin}[view];")
rep("  paintApp(fn());", "  paintApp((isAdmin()?adminNav():'')+fn());")
rep("var h=location.hash.slice(1);var tabs=isAdmin()?ADMIN_TABS:PLAYER_TABS;", "var h=location.hash.slice(1);var tabs=PLAYER_TABS.concat(canAdminP()?ADMIN_TABS:[]);")
rep("</style>", """.bchips{display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding:2px 2px 6px;scroll-behavior:smooth}.bchips::-webkit-scrollbar{display:none}
.bchips .chip{flex:0 0 auto}.chip.on{background:var(--acc);border-color:var(--acc);color:#fff}
.ell{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brow{gap:10px}.bme{background:var(--accBg);margin:0 -12px;padding:9px 12px}
.cbadge{display:inline-block;min-width:18px;padding:0 5px;border-radius:9px;background:#ff3b3b;color:#fff;font-size:11px;line-height:18px;text-align:center;margin-left:2px}
.anav-wrap{position:sticky;top:0;z-index:6;background:var(--bg);padding:6px 0 2px;margin-bottom:4px}
html,body{overflow-x:hidden;max-width:100%}
.tab{min-width:0}.tab>*{flex-shrink:0}
@media (max-width:380px){.tab{font-size:9.5px;letter-spacing:-.2px}}
</style>""")

# ---------- realtime updates never replace a sub-form (results, no-shows, room…) with the match window ----------
rep("  modal(html);\n}", "  modal(html);MODAL_SRC='t';\n}")
rep("  if($('chatBox'))loadChat(m.id);", "  MODAL_SRC='m';if($('chatBox'))loadChat(m.id);")
rep("function modal(h){if(h===MODAL_HTML&&$('layer').querySelector('.modal'))return;", "function modal(h){if(h===MODAL_HTML&&$('layer').querySelector('.modal'))return;MODAL_SRC='';")
rep("function closeModal(){$('layer').innerHTML='';", "function closeModal(){MODAL_SRC='';$('layer').innerHTML='';")
rep("  if(hasModal&&openM&&!$('layer').querySelector('.rpos'))openMatch(openM);else if(hasModal&&openT)openTourney(openT);", "  if(hasModal&&openM&&MODAL_SRC==='m')openMatch(openM);else if(hasModal&&openT&&MODAL_SRC==='t')openTourney(openT);")
rep("var LAST_HTML='',LAST_VIEW='',MODAL_HTML='',PENDING_RR=false;", "var LAST_HTML='',LAST_VIEW='',MODAL_HTML='',MODAL_SRC='',PENDING_RR=false;")

# ---------- don't move buttons while the player is tapping ----------
rep("function smoothRerender(openM,openT,hasModal){\n  if(isTyping()){PENDING_RR=true;return}", "var LAST_TOUCH=0,RR_TIMER=null;document.addEventListener('pointerdown',function(){LAST_TOUCH=Date.now()},true);\nfunction smoothRerender(openM,openT,hasModal){\n  if(isTyping()){PENDING_RR=true;return}\n  var since=Date.now()-LAST_TOUCH;if(since<1200){clearTimeout(RR_TIMER);RR_TIMER=setTimeout(rerender,1250-since);return}")

# ---------- an action finishing late never closes a window the player opened afterwards ----------
rep("try{var r=await fn();if(r&&r.error)throw r.error;await pull();closeModal();render();", "var mseq=$('layer').innerHTML?MODAL_SEQ:-1;try{var r=await fn();if(r&&r.error)throw r.error;await pull();if(mseq===MODAL_SEQ)closeModal();render();")
rep("var fresh=!$('layer').innerHTML;MODAL_HTML=h;", "var fresh=!$('layer').innerHTML;if(fresh)MODAL_SEQ++;MODAL_HTML=h;")
rep("var LAST_HTML='',LAST_VIEW='',MODAL_HTML='',MODAL_SRC='',PENDING_RR=false;", "var LAST_HTML='',LAST_VIEW='',MODAL_HTML='',MODAL_SRC='',MODAL_SEQ=0,PENDING_RR=false;")


# ---------- UID VERIFICATION · SEASON HALL OF FAME · SPONSORS ----------
rep("featVidL:[", """hallOfFame:['Hall of Fame','হল অফ ফেম'],bh_hof:['Every season\\'s champions stay here forever.','প্রতি সিজনের চ্যাম্পিয়নরা এখানে চিরকাল থাকবে।'],hofLive:['top 3 right now','এখন টপ ৩'],hofHow:['When the admin ends the season, the top 3, top fragger, MVP and best team enter the Hall of Fame.','সিজন শেষ হলে টপ ৩, টপ ফ্র্যাগার, MVP আর সেরা টিম হল অফ ফেমে উঠবে।'],hofNone:['No finished season yet.','এখনো কোনো সিজন শেষ হয়নি।'],
vfTitle:['Verify your UID — get the ✔ badge','UID ভেরিফাই করুন — ✔ ব্যাজ পান'],vfHow:['1. Open Free Fire → tap your profile.\\n2. Take a screenshot where your name and UID {u} are clearly visible.\\n3. Upload it here. The admin checks it and gives you the ✔ Verified badge.','১. ফ্রি ফায়ারে প্রোফাইল খুলুন।\\n২. নাম আর UID {u} দেখা যায় এমন স্ক্রিনশট নিন।\\n৩. এখানে আপলোড করুন।'],
vfSend:['Upload & send','আপলোড করে পাঠান'],vfSent:['Sent — the admin will check it soon','পাঠানো হয়েছে'],vfWait:['UID check sent — waiting for the admin','UID চেক পাঠানো হয়েছে — অ্যাডমিনের অপেক্ষা'],vfDone:['UID verified','UID ভেরিফায়েড'],vfDoneNote:['Your name shows a ✔ everywhere. Changing your UID removes it.','সব জায়গায় নামের পাশে ✔ দেখাবে।'],
vfRejected:['Not approved','অনুমোদন হয়নি'],vfPick:['Choose your screenshot first','আগে স্ক্রিনশট বাছুন'],vfBadImg:['That is not a picture','এটা ছবি নয়'],vfAdmin:['UID checks','UID চেক'],vfAdminNote:['Compare the name and UID in the screenshot with the UID shown here. {n} players verified so far.','স্ক্রিনশটের নাম ও UID মিলিয়ে দেখুন।'],
vfCheck:['Name and UID in the picture must match.','ছবির নাম ও UID মিলতে হবে।'],vfReason:['Reason (if rejecting)','বাতিলের কারণ'],vfR1:['UID not visible','UID দেখা যাচ্ছে না'],vfR2:['UID does not match','UID মিলছে না'],vfR3:['Not a Free Fire profile','ফ্রি ফায়ার প্রোফাইল নয়'],vfApprove:['Verify','ভেরিফাই'],vfNone:['No UID checks waiting.','কোনো UID চেক বাকি নেই।'],
sponsorsT:['Sponsors','স্পনসর'],spCount:['Sponsors','স্পনসর'],pzAll:['Prizes','প্রাইজ'],pzGiven:['Given','দেওয়া হয়েছে'],pzPending:['Pending','বাকি'],pzGivenOne:['given','দেওয়া'],pzPendingOne:['pending','বাকি'],pzTitle:['Prizes','প্রাইজ'],
pzMark:['Mark given','দেওয়া হয়েছে'],pzUndo:['Not given yet','এখনো দেওয়া হয়নি'],pzAdd:['Add a prize','প্রাইজ যোগ করুন'],pzName:['Prize','প্রাইজ'],pzNamePh:['e.g. Booyah prize, MVP T-shirt','যেমন বুইয়া প্রাইজ'],pzValue:['Value','মূল্য'],
pzEvent:['For match / tournament','কোন ম্যাচ/টুর্নামেন্ট'],pzWinner:['Winner','বিজয়ী'],pzWinnerPh:['Player name (or team)','প্লেয়ারের নাম (বা টিম)'],pzNote:['Note (how it was given, proof…)','নোট'],pzMine:['My prizes','আমার প্রাইজ'],
spOne:['Sponsor','স্পনসর'],spList:['Sponsors','স্পনসর'],spPublic:['shown in app','অ্যাপে দেখায়'],spHidden:['hidden','লুকানো'],spReport:['Sponsor report','স্পনসর রিপোর্ট'],spNone:['No sponsors yet.','এখনো স্পনসর নেই।'],
spAdd:['Add a sponsor','স্পনসর যোগ করুন'],spName:['Sponsor name','স্পনসরের নাম'],spLink:['Their link (Instagram / shop / YouTube)','লিংক'],spContact:['Contact (only you see this)','যোগাযোগ (শুধু আপনি দেখবেন)'],spContactPh:['Phone / WhatsApp / Insta','ফোন / হোয়াটসঅ্যাপ'],
spNote:['Notes (deal, dates…) — only you see this','নোট — শুধু আপনি দেখবেন'],spShow:['Show their name on the Home screen','হোম স্ক্রিনে নাম দেখান'],spTip:['Tip: write the same sponsor name in a match\\'s "Sponsor" field — the report then counts those matches and players.','টিপ: ম্যাচের Sponsor ঘরে একই নাম লিখুন।'],
spThanks:['Our sponsors','আমাদের স্পনসর'],delete:['Delete','মুছুন'],spNameNeed:['Enter the sponsor name','স্পনসরের নাম দিন'],pzNeed:['Enter the prize','প্রাইজ লিখুন'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/vsh.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("isHost:!!p.is_host,", "isHost:!!p.is_host,verified:!!p.verified,")
rep("'team_recruit']", "'team_recruit','uid_checks','sponsor_list','sponsors','prizes']")
rep("S.recruit=gx[5];", "S.recruit=gx[5];S.uidChecks=gx[6];S.sponsorList=gx[7];S.sponsors=gx[8];S.prizes=gx[9];")
rep("""'<div class="card row">'+avHtml(p,54)+'<div class="grow"><h2>'+esc(p.ign)+'</h2>""", """'<div class="card row">'+avHtml(p,54)+'<div class="grow"><h2>'+esc(p.ign)+vMark(p)+'</h2>""")
rep("""<b class="small">'+esc(entryName(e))+'</b>'""", """<b class="small">'+esc(entryName(e))+'</b>'+(e.k==='p'?vMark(P(e.ref)):'')""", 2)
rep("checkinAlerts(p)+pushBanner()+socialRow()+", "checkinAlerts(p)+pushBanner()+socialRow()+sponsorRow()+")
rep("  else if(type==='lfg'||type==='recruit'){c=lfgPromo(type,d)}", "  else if(type==='lfg'||type==='recruit'){c=lfgPromo(type,d)}\n  else if(type==='season'){c=seasonPromo(d)}")
rep("if(s.kills>0)b.push(['🩸','First Blood']);", "if(p.verified)b.push(['✔','Verified']);if(s.kills>0)b.push(['🩸','First Blood']);")
rep("ADMIN_TABS=['dash','amatches','atourneys','players','social','growth','settings'];", "ADMIN_TABS=['dash','amatches','atourneys','players','social','sponsors','growth','settings'];")
rep("social:vSocialAdmin,growth:vGrowthAdmin}[view];", "social:vSocialAdmin,growth:vGrowthAdmin,sponsors:vSponsorsAdmin}[view];")
cut("  case 'newSeason':", "  case 'export':", """  case 'newSeason':confirmBox(t('seasonQ'),function(){derive();var h=seasonStats(S.settings.season),top=h.top.map(function(x){return x.ign+' ('+x.pts+')'});
    var arch=(S.archive||[]).concat([{season:S.settings.season,top:top,ts:now(),hof:h}]);
    run(function(){return sb.from('app_settings').update({season:S.settings.season+1,archive:arch}).eq('id',1)},'✓').then(function(ok){if(ok&&h.top.length){openPromo('season',h);autoSocial('season',h)}})});return;
""")
rep("</style>", ".vmark{display:inline-block;margin-left:4px;width:16px;height:16px;line-height:16px;border-radius:50%;background:#1d9bf0;color:#fff;font-size:10px;text-align:center;vertical-align:middle;font-weight:900}\n.hof{border-color:#d4a73c;background:linear-gradient(160deg,rgba(212,167,60,.12),transparent 60%)}\n</style>")
rep("  case 'socRepost':socialRepost(id);return;", """  case 'socRepost':socialRepost(id);return;
  case 'vfSend':vfSend();return;
  case 'vfReview':{var why=$('vfr_'+id)?$('vfr_'+id).value:'';if(d.k!=='1'&&!why){toast('⚠ '+t('vfReason'));return}var vc=(S.uidChecks||[]).filter(function(x){return x.player_id===id})[0];run(function(){return rpc('review_uid',{p_player:id,p_ok:d.k==='1',p_note:d.k==='1'?'':why})},'✓').then(function(ok){if(ok&&vc&&vc.image_path){try{sb.storage.from('proofs').remove([vc.image_path]).catch(function(){})}catch(e){}}});return}
  case 'pzF':PRIZE_F=d.v;render();return;
  case 'pzSave':{var pt=val('pz_t');if(!pt){toast('⚠ '+t('pzNeed'));return}var wn=val('pz_w'),wp=S.players.filter(function(x){return x.role!=='admin'&&x.ign.toLowerCase()===wn.toLowerCase()})[0],ev=$('pz_e').value;
    var row={title:pt.slice(0,80),value:val('pz_v').slice(0,40),note:val('pz_n').slice(0,200),sponsor_id:$('pz_s').value||null,winner_id:wp?wp.id:null,winner_text:wp?'':wn.slice(0,60)};
    if(ev.indexOf('m:')===0)row.match_id=ev.slice(2);if(ev.indexOf('t:')===0)row.tournament_id=ev.slice(2);
    run(function(){return sb.from('prizes').insert(row)},'🎁 ✓');return}
  case 'pzGive':run(function(){return sb.from('prizes').update({status:'given',given_at:new Date().toISOString()}).eq('id',id)},'✓');return;
  case 'pzUndo':run(function(){return sb.from('prizes').update({status:'pending',given_at:null}).eq('id',id)},'✓');return;
  case 'pzDel':confirmBox(t('delete')+'?',function(){run(function(){return sb.from('prizes').delete().eq('id',id)},'✓')});return;
  case 'spSave':{var sn=val('sp_n');if(!sn){toast('⚠ '+t('spNameNeed'));return}var sl=safeUrl(val('sp_l'));
    run(function(){return sb.from('sponsors').insert({name:sn.slice(0,60),link:/^https:\\/\\//.test(sl)?sl.slice(0,200):'',contact:val('sp_c').slice(0,80),note:val('sp_x').slice(0,300),public:$('sp_p').checked})},'🤝 ✓');return}
  case 'spDel':confirmBox(t('delete')+'?',function(){run(function(){return sb.from('sponsors').delete().eq('id',id)},'✓')});return;
  case 'spReport':{var spx=byId(S.sponsors||[],id);if(!spx)return;var rep_=sponsorReport(spx);
    modal('<div class="row between"><h2>📤 '+t('spReport')+'</h2><button class="btn sm sec" data-a="mclose">✕</button></div><textarea id="spRep" rows="12">'+esc(rep_)+'</textarea><div class="grid2"><button class="btn sec" data-copy-ta="spRep">📋 '+t('copy')+'</button><a class="btn" style="text-decoration:none;background:#25D366;color:#062" href="https://wa.me/?text='+encodeURIComponent(rep_)+'" target="_blank" rel="noopener">💬 WhatsApp</a></div>');return}""")

# ---------- ☰ MENU + YOUTUBE STUDIO ----------
rep("featVidL:[", """menuT:['Tournaments','টুর্নামেন্ট'],menuTs:['Matches, teams, leaderboard','ম্যাচ, টিম, লিডারবোর্ড'],menuYs:['AI title, tags, thumbnail, upload','AI টাইটেল, ট্যাগ, থাম্বনেইল, আপলোড'],menuCh:['Our YouTube channel','আমাদের YouTube চ্যানেল'],menuFoot:['Free · Fair · Fun','ফ্রি · ফেয়ার · ফান'],
yt_an:['Analyse','অ্যানালাইজ'],yt_rep:['Report','রিপোর্ট'],yt_reel:['Reels','রিলস'],ytRlToYt:['Upload to YouTube','YouTube-এ আপলোড'],ytTitleL2:['Title','টাইটেল'],ytDrvSend:['Send to Drive','Drive-এ পাঠান'],ytDrvSaved:['In Drive','Drive-এ আছে'],ytDrvUp:['Sending to Google Drive','Google Drive-এ পাঠানো হচ্ছে'],ytDrvDone:['Saved in Drive › JIT Reels','Drive › JIT Reels-এ সেভ হয়েছে'],ytDrvNext:['Open Colab and press Run all: it enhances the reel and keeps only the enhanced one (Drive › JIT Reels › Enhanced).','Colab খুলে Run all দিন: রিল এনহ্যান্স হয়ে শুধু এনহ্যান্স করা রিল থাকবে (Drive › JIT Reels › Enhanced)।'],ytOpenColab:['Open Colab','Colab খুলুন'],ytDrvTapAgain:['Tap Send to Drive again.','আবার Send to Drive চাপুন।'],ytColabL:['Colab notebook link (Reels enhancer)','Colab নোটবুক লিংক'],ytDrvScope:['Allow Google Drive once (only the files this app makes).','একবার Google Drive অনুমতি দিন (শুধু এই অ্যাপের ফাইল)।'],ytDrvApi:['Admin: enable "Google Drive API" in Google Cloud (same project).','অ্যাডমিন: Google Cloud-এ Google Drive API Enable করুন।'],ytRlEnh:['Auto enhance','অটো এনহ্যান্স'],ytMetaAppL:['Meta App ID (Instagram + Facebook posting)','Meta App ID (Instagram + Facebook পোস্ট)'],ytMetaDev:['Works at once for you (app admin/tester). Other players can use it only after Meta App Review.','আপনার (অ্যাপ অ্যাডমিন/টেস্টার) জন্য সঙ্গে সঙ্গে চলবে। অন্য প্লেয়ারদের জন্য Meta App Review লাগবে।'],ytMetaCfgL:['Meta Login Configuration ID (Facebook Login for Business apps)','Meta Login Configuration ID (Facebook Login for Business অ্যাপ)'],ytMetaConnect:['Connect Facebook + Instagram','Facebook + Instagram কানেক্ট করুন'],ytMetaAuthFail:['Facebook login failed or was cancelled.','Facebook লগইন হয়নি বা বাতিল হয়েছে।'],ytMetaScope:['Allow all asked permissions (Pages + Instagram) and try again.','চাওয়া সব পারমিশন (Pages + Instagram) দিন, আবার চেষ্টা করুন।'],ytMetaNoPage:['No Facebook Page found. Make a Page and link your Instagram (Professional account) to it.','কোনো Facebook Page পাওয়া যায়নি। একটি Page বানিয়ে Instagram (Professional account) লিঙ্ক করুন।'],ytMetaNoIg:['This Page has no Instagram Professional account linked.','এই Page-এ কোনো Instagram Professional account লিঙ্ক নেই।'],ytMetaIgMp4:['Instagram needs MP4 but this phone made WebM. Use Post with app for Instagram.','Instagram-এ MP4 লাগে, এই ফোন WebM বানিয়েছে। Instagram-এর জন্য Post with app ব্যবহার করুন।'],ytMetaKeep:['Getting reel ready for Instagram/Facebook…','Instagram/Facebook-এর জন্য রিল তৈরি হচ্ছে…'],ytMetaWait:['Instagram is processing','Instagram প্রসেস করছে'],ytMetaSlow:['Instagram is taking too long. Check your Instagram in a few minutes.','Instagram অনেক সময় নিচ্ছে। কয়েক মিনিট পরে Instagram দেখুন।'],ytMetaNow:['Instagram has no scheduling: it posts now.','Instagram-এ শিডিউল হয় না: এখনই পোস্ট হবে।'],ytRlOpenIg:['Open on Instagram','Instagram-এ দেখুন'],ytRlOpenFb:['Open on Facebook','Facebook-এ দেখুন'],ytRlTo:['Post to','কোথায় পোস্ট'],ytRlCoverMk:['Making cover…','কভার তৈরি হচ্ছে…'],ytLogoBad:['Choose an image (PNG/JPG).','একটি ছবি (PNG/JPG) বেছে নিন।'],ytLogoOk:['Logo saved on this phone','লোগো এই ফোনে সেভ হয়েছে'],ytBrand:['Brand kit (logo, colour, CTA)','ব্র্যান্ড কিট (লোগো, রং, CTA)'],ytLogoAdd:['Add logo','লোগো যোগ করুন'],ytLogoChange:['Change logo','লোগো বদলান'],ytBrandCol:['Highlight colour','হাইলাইট রং'],ytBrandCta:['Your CTA (empty = AI writes it)','আপনার CTA (খালি = AI লিখবে)'],ytBrandCtaPh:['Follow JIT IS LIVE for more','আরও দেখতে JIT IS LIVE ফলো করুন'],ytRlSubsEdit:['Caption lines','ক্যাপশন লাইন'],ytRlSubsEditH:['One line per caption. Times stay the same. Changes are used when you tap Make reel.','প্রতি লাইনে একটি ক্যাপশন। সময় একই থাকবে। Make reel চাপলে বদল কাজে লাগবে।'],ytRlEditB:['Edit','এডিট'],yd_Sun:['Sunday','রবিবার'],yd_Mon:['Monday','সোমবার'],yd_Tue:['Tuesday','মঙ্গলবার'],yd_Wed:['Wednesday','বুধবার'],yd_Thu:['Thursday','বৃহস্পতিবার'],yd_Fri:['Friday','শুক্রবার'],yd_Sat:['Saturday','শনিবার'],ytBestT:['Best time to post','পোস্টের সেরা সময়'],ytBestDef:['19:00 (good default for Indian gaming)','১৯:০০ (ভারতীয় গেমিং-এর জন্য ভালো সময়)'],ytBestFrom:['from your channel','আপনার চ্যানেল থেকে'],ytBestFind:['Find from my channel','আমার চ্যানেল থেকে বের করুন'],ytBestLoad:['Reading your channel…','চ্যানেল দেখা হচ্ছে…'],ytBatchB:['Make all + Post all','সব বানাও + সব পোস্ট'],ytBatchDaily:['One a day','দিনে একটা'],ytBatchNow:['All now','এখনই সব'],ytBatchTime:['Time','সময়'],ytBatchStart:['Start day (optional)','শুরুর দিন (ঐচ্ছিক)'],ytBatchIgNow:['Instagram cannot schedule: pick All now to post there too.','Instagram শিডিউল করতে পারে না: সেখানে পোস্টের জন্য এখনই সব বেছে নিন।'],ytBatchGo:['Make + post {n} reels','{n}টি রিল বানাও + পোস্ট'],ytBatchH:['Keep the app open until it finishes. Best reel goes first.','শেষ না হওয়া পর্যন্ত অ্যাপ খোলা রাখুন। সেরা রিল আগে যাবে।'],ytBatchPick:['Choose at least one place to post.','অন্তত একটি জায়গা বেছে নিন।'],ytBatchStep:['Reel {k} of {n}','রিল {k}/{n}'],ytBatchDone:['{n} reels posted','{n}টি রিল পোস্ট হয়েছে'],ytRlCover:['Cover','কভার'],ytRlCoverH:['Used as YouTube thumbnail and Instagram cover.','YouTube থাম্বনেইল ও Instagram কভার হিসেবে যাবে।'],ytRlCoverUp:['Setting thumbnail…','থাম্বনেইল সেট হচ্ছে…'],ytRlThumbNo:['YouTube did not take the cover (Shorts often use a frame; custom thumbnails need a verified channel).','YouTube কভার নেয়নি (Shorts সাধারণত ফ্রেম ব্যবহার করে; কাস্টম থাম্বনেইলে ভেরিফায়েড চ্যানেল লাগে)।'],ytRlPeaks:['big moments','বড় মুহূর্ত'],ytRlFx:['Effects','ইফেক্ট'],ytRlZoom:['Zoom + slow-mo','জুম + স্লো-মো'],ytRlCut:['Cut boring parts','বোরিং অংশ কাটো'],ytRlSfx:['Sound effects','সাউন্ড ইফেক্ট'],ytRlLogo:['Logo','লোগো'],ytAnReel:['Reels from this video','এই ভিডিও থেকে রিল'],ytAnReelH:['AI finds the best 30/45/60 s moments of this same video.','AI এই ভিডিওর সেরা ৩০/৪৫/৬০ সেকেন্ড খুঁজে দেবে।'],ytAnReelB:['Make reels from this video','এই ভিডিও থেকে রিল বানাও'],ytMetaRepT:['Instagram + Facebook reels','Instagram + Facebook রিল'],ytMetaRepH:['Your latest reels with views, reach, likes and comments (read live, nothing saved).','আপনার সাম্প্রতিক রিল: ভিউ, রিচ, লাইক, কমেন্ট (সরাসরি দেখা, কিছু সেভ হয় না)।'],ytMetaRepNone:['No reels yet','এখনও কোনো রিল নেই'],ytMetaBest:['Best so far','এখন পর্যন্ত সেরা'],ytRlAlso:['Also post to','এখানেও পোস্ট করুন'],ytLocT:['Title + description in more languages','আরও ভাষায় টাইটেল + বিবরণ'],ytLocH:['YouTube shows each viewer the title in their own language: more people in more states click. Hashtags and links stay the same.','YouTube প্রত্যেক দর্শককে তার ভাষায় টাইটেল দেখায়: আরও রাজ্যের আরও মানুষ ক্লিক করে। হ্যাশট্যাগ আর লিংক একই থাকে।'],ytLocWork:['Translating title + description…','টাইটেল + বিবরণ অনুবাদ হচ্ছে…'],ytLocFail:['Translation skipped, uploading in one language','অনুবাদ হয়নি, এক ভাষায় আপলোড হচ্ছে'],ylc_hi:['Hindi','হিন্দি'],ylc_bn:['Bangla','বাংলা'],ylc_en:['English','ইংরেজি'],ylc_ta:['Tamil','তামিল'],ylc_te:['Telugu','তেলুগু'],ylc_mr:['Marathi','মারাঠি'],ylc_pt:['Portuguese (Brazil)','পর্তুগিজ (ব্রাজিল)'],ylc_id:['Indonesian','ইন্দোনেশিয়ান'],ylc_es:['Spanish','স্প্যানিশ'],wkT:['This week','এই সপ্তাহ'],accT:['Get access to connect YouTube','YouTube কানেক্টের অনুমতি নিন'],accH:['Our Google app is still being verified, so the owner must allow your Gmail first. Send the Gmail you use for YouTube; you will see here when it is done (usually within a day).','আমাদের Google অ্যাপ এখনও যাচাই হচ্ছে, তাই আগে মালিককে আপনার Gmail অনুমতি দিতে হবে। যে Gmail দিয়ে YouTube চালান সেটা পাঠান; হয়ে গেলে এখানে দেখাবে (সাধারণত এক দিনের মধ্যে)।'],accAsk:['Ask for access','অনুমতি চাই'],accBad:['Write a valid Gmail address','সঠিক Gmail লিখুন'],accSent:['Request sent','অনুরোধ পাঠানো হয়েছে'],accWait:['Waiting for the owner to allow your Gmail','মালিক আপনার Gmail অনুমতি দেওয়ার অপেক্ষা'],accWaitH:['You can still use Analyse and Reels now.','এখনও Analyse আর Reels ব্যবহার করতে পারবেন।'],accAdded:['Access given: you can connect YouTube now','অনুমতি দেওয়া হয়েছে: এখন YouTube কানেক্ট করুন'],accAddedH:['On the Google screen tap Advanced, then Go to the app.','Google স্ক্রিনে Advanced, তারপর Go to app চাপুন।'],accChange:['Change Gmail','Gmail বদলান'],ytOpenL:['Google verification done: anyone can connect YouTube (hides access requests)','Google যাচাই হয়ে গেছে: যে কেউ YouTube কানেক্ট করতে পারবে (অনুরোধ লুকানো)'],accAdmT:['YouTube access requests','YouTube অনুমতির অনুরোধ'],accAdmH:['{p} waiting · {a} added (Google allows 100 test users)','{p} অপেক্ষায় · {a} যোগ হয়েছে (Google ১০০ টেস্ট ইউজার দেয়)'],accCopy:['Copy all','সব কপি'],accCopied:['Copied: paste in Google Cloud → Audience → Test users → Add users','কপি হয়েছে: Google Cloud → Audience → Test users → Add users-এ পেস্ট করুন'],accMark:['Mark as added','যোগ হয়েছে চিহ্ন দিন'],accMarked:['{n} marked as added','{n}টি যোগ হয়েছে'],accNone:['No new requests','নতুন অনুরোধ নেই'],creatorT:['YouTube creator? (no Free Fire needed)','YouTube ক্রিয়েটর? (Free Fire লাগবে না)'],creatorH:['Log in with Google or email to use YouTube Studio: analyse, reels, posting and reports. Free Fire UID is only needed for tournaments.','Google বা ইমেইল দিয়ে লগইন করে YouTube Studio ব্যবহার করুন: অ্যানালাইস, রিল, পোস্ট, রিপোর্ট। Free Fire UID শুধু টুর্নামেন্টের জন্য লাগে।'],googleBtn:['Continue with Google','Google দিয়ে চালিয়ে যান'],emailLoginB:['Email login / sign up','ইমেইল লগইন / সাইন আপ'],or:['or','অথবা'],forgotPw:['Forgot password?','পাসওয়ার্ড ভুলে গেছেন?'],resetSent:['Check your email for the reset link (open it in this same browser).','রিসেট লিংকের জন্য ইমেইল দেখুন (এই একই ব্রাউজারে খুলুন)।'],newPassT:['Set a new password','নতুন পাসওয়ার্ড দিন'],newPassOk:['Password changed','পাসওয়ার্ড বদলানো হয়েছে'],emailNoSend:['The app could not send the email. The admin must set up email sending (SMTP) in Supabase.','অ্যাপ ইমেইল পাঠাতে পারেনি। অ্যাডমিনকে Supabase-এ ইমেইল (SMTP) সেট করতে হবে।'],uidOptional:['Only want YouTube Studio? Leave the Free Fire UID empty. You can add it later to play tournaments.','শুধু YouTube Studio চান? Free Fire UID খালি রাখুন। টুর্নামেন্ট খেলতে পরে যোগ করতে পারবেন।'],uidOptPh:['optional','ঐচ্ছিক'],needUid:['Add your Free Fire UID in Profile to play tournaments and join teams.','টুর্নামেন্ট খেলতে ও টিমে যোগ দিতে প্রোফাইলে Free Fire UID দিন।'],ytLongWait:['long video: up to {m} min','লম্বা ভিডিও: {m} মিনিট পর্যন্ত'],crT:['Creators like you','আপনার মতো ক্রিয়েটর'],crAdmin:['Only you','শুধু আপনি'],crH:['Small Free Fire channels in Hindi / Bangla that are still posting. Public YouTube data only, nothing saved.','হিন্দি / বাংলায় ছোট Free Fire চ্যানেল যারা এখনও পোস্ট করছে। শুধু YouTube-এর পাবলিক ডেটা, কিছু সেভ হয় না।'],crGirl:['Girl gamers','গার্ল গেমার'],crGirlH:['Shows channels that call themselves girl/female gamer in their own name, description or keywords. The app does not guess anyone’s gender.','যে চ্যানেল নিজের নাম, বিবরণ বা কীওয়ার্ডে নিজেকে গার্ল/ফিমেল গেমার বলে, শুধু সেগুলো। অ্যাপ কারো লিঙ্গ অনুমান করে না।'],crGirlTag:['girl gamer','গার্ল গেমার'],crFind:['Find creators','ক্রিয়েটর খুঁজুন'],crAgain:['Search again','আবার খুঁজুন'],crLoad:['Searching YouTube…','YouTube-এ খোঁজা হচ্ছে…'],crCount:['{n} channels, most like you first','{n}টি চ্যানেল, আপনার মতো আগে'],crLast:['last video','শেষ ভিডিও'],crNone:['No channels found with these filters.','এই ফিল্টারে কোনো চ্যানেল নেই।'],crNote:['Tip: tap 📋 to copy a friendly collab / tournament invite, then send it from their channel’s About links (Instagram/Discord).','টিপ: 📋 চাপলে কোলাব / টুর্নামেন্ট আমন্ত্রণ কপি হবে, তারপর তাদের চ্যানেলের About লিংক (Instagram/Discord) থেকে পাঠান।'],crCopy:['Copy invite','আমন্ত্রণ কপি'],crCopied:['Invite copied','আমন্ত্রণ কপি হয়েছে'],crQuota:['YouTube search limit for today is used up. Try again tomorrow (results are kept for 6 hours).','আজকের YouTube সার্চ লিমিট শেষ। কাল আবার চেষ্টা করুন।'],crMsg:['Hi {name}! I am {me}, a Free Fire creator too. I run free custom-room tournaments on JIT ESPORTS (no entry fee). Would you like to play one or do a collab stream? 🙌','হাই {name}! আমি {me}, আমিও Free Fire ক্রিয়েটর। JIT ESPORTS-এ ফ্রি কাস্টম রুম টুর্নামেন্ট চালাই (কোনো এন্ট্রি ফি নেই)। একটা খেলবেন বা কোলাব স্ট্রিম করবেন? 🙌'],wkH:['vs the week before. YouTube needs ~2 days for the newest numbers.','আগের সপ্তাহের তুলনায়। নতুন সংখ্যা আসতে YouTube-এর ~২ দিন লাগে।'],wkViews:['Views','ভিউ'],wkHours:['Watch hours','দেখার ঘণ্টা'],wkSubs:['Subscribers','সাবস্ক্রাইবার'],wkPosted:['Videos posted','ভিডিও পোস্ট'],wkNew:['new','নতুন'],wkTop:['Top video','সেরা ভিডিও'],wkIg:['Best Instagram reel','সেরা Instagram রিল'],wkTipNone:['No video this week. Turn one stream into a week of reels: Reels → Make all + Post all → One a day.','এই সপ্তাহে কোনো ভিডিও নেই। একটা স্ট্রিম থেকে পুরো সপ্তাহের রিল: Reels → Make all + Post all → দিনে একটা।'],wkTipMore:['Only {n} upload(s) this week. Channels grow faster with 4-7 shorts a week.','এই সপ্তাহে মাত্র {n}টি আপলোড। সপ্তাহে ৪-৭টি শর্টসে চ্যানেল দ্রুত বাড়ে।'],wkTipDown:['Views went down: post at your best time and make the first 2 seconds stronger.','ভিউ কমেছে: সেরা সময়ে পোস্ট করুন, প্রথম ২ সেকেন্ড আরও জোরালো করুন।'],wkTipDay:['Your best day is {d}.','আপনার সেরা দিন {d}।'],wkTipUp:['Views went up! Make more like your top video:','ভিউ বেড়েছে! সেরা ভিডিওর মতো আরও বানান:'],wkTipSubs:['{n} new subscribers: thank them in your next video or stream.','{n} নতুন সাবস্ক্রাইবার: পরের ভিডিও বা স্ট্রিমে ধন্যবাদ দিন।'],wkTipOk:['Steady week. Keep posting at your best time.','স্থির সপ্তাহ। সেরা সময়ে পোস্ট চালিয়ে যান।'],wkGoReel:['Make reels for next week','পরের সপ্তাহের রিল বানান'],ytRlPostSel:['Post','পোস্ট'],ytRlLayout:['Layout','লেআউট'],ytRlSmart:['Smart crop','স্মার্ট ক্রপ'],ytRlGame:['Game (facecam on top)','গেম (ফেসক্যাম উপরে)'],ytRlCapStyle:['Captions','ক্যাপশন'],ytRlCapWord:['Word pop','ওয়ার্ড পপ'],ytRlCapBox:['Highlight box','হাইলাইট বক্স'],ytRlCapClassic:['Classic','ক্লাসিক'],ytRlSubOrig:['Spoken language','বলা ভাষা'],ytRlCta:['Call to action','কল টু অ্যাকশন'],ytRlWhen:['Schedule (optional)','শিডিউল (ঐচ্ছিক)'],ytRlWhenH:['Uploads as Private now; YouTube makes it Public at this time.','এখন Private আপলোড হবে; এই সময়ে YouTube Public করবে।'],ytRlWhenPast:['Choose a time at least 5 minutes from now.','অন্তত ৫ মিনিট পরের সময় দিন।'],ytRlSlowOff:['{x} turned off: this phone is too slow for it (keeps the reel smooth)','{x} বন্ধ: এই ফোনে ধীর (রিল মসৃণ রাখতে)'],ytRlHd:['HD 1080p','HD 1080p'],ytRlUpGo:['Upload now','এখন আপলোড'],ytRlUpDone:['Uploaded to your channel','আপনার চ্যানেলে আপলোড হয়েছে'],ytRlOpenShort:['Open Short','শর্ট খুলুন'],ytRlAudWarn:['Your Google project has not passed the YouTube API audit, so YouTube keeps videos uploaded from here Private (locked). To post it Public now, use "Post with YouTube app".','আপনার Google প্রজেক্টের YouTube API অডিট হয়নি, তাই এখান থেকে আপলোড করা ভিডিও Private (লক) থাকবে। এখনই Public করতে "YouTube অ্যাপে পোস্ট" ব্যবহার করুন।'],ytRlPostApp:['Post with YouTube app','YouTube অ্যাপে পোস্ট'],ytRlPostAppH:['Copies the title, description and hashtags, then opens Share: choose YouTube and paste.','টাইটেল, বিবরণ, হ্যাশট্যাগ কপি হয়, তারপর Share খোলে: YouTube বেছে পেস্ট করুন।'],ytRlCopied:['Title, description and hashtags copied','টাইটেল, বিবরণ, হ্যাশট্যাগ কপি হয়েছে'],ytFilesBtn:['Files (faster)','ফাইলস (দ্রুত)'],ytGalleryBtn:['Gallery','গ্যালারি'],ytFilesH:['Big video? Use Files: it opens the video already on your phone directly (Camera / DCIM / Screen recordings), without Google Photos "Preparing media". A video that is only in Google Photos cloud must be downloaded to the phone first.','বড় ভিডিও? Files দিন: ফোনে থাকা ভিডিও সরাসরি খোলে, Google Photos-এর "Preparing" ছাড়া। শুধু ক্লাউডে থাকা ভিডিও আগে ফোনে ডাউনলোড করতে হবে।'],ytRlIntro:['Turn one long video into viral reels','একটা লম্বা ভিডিও থেকে ভাইরাল রিল'],ytRlTabLink:['Clip from link','লিংক থেকে ক্লিপ'],ytRlDrop:['Drop a YouTube link','YouTube লিংক দিন'],ytRl1Click:['✂ Get clips in 1 click','✂ এক ক্লিকে ক্লিপ'],ytRlPick:['Choose video file','ভিডিও ফাইল বাছুন'],ytPickTip:['Tip: choose “Files” / “My Files” (not Photos) so the video opens at once, without “Preparing…”. A video that is only in Google Photos cloud must download first.','টিপ: “Files / My Files” থেকে বাছুন (Photos নয়), তাহলে “Preparing…” ছাড়াই সঙ্গে সঙ্গে খুলবে। শুধু Google Photos ক্লাউডে থাকা ভিডিও আগে ডাউনলোড হয়।'],ytRlHookS:['Hook','হুক'],ytRlSubsS:['Captions','ক্যাপশন'],ytAllow2:['Allow','অনুমতি'],ytRlStudio:['Get the file from YouTube Studio','YouTube Studio থেকে ফাইল নিন'],ytRlStudioH:['Your own video: open it in YouTube Studio on a computer, ⋮ → Download, then choose that file here.','নিজের ভিডিও: কম্পিউটারে YouTube Studio-তে খুলে ⋮ → Download, তারপর এখানে ফাইল বাছুন।'],ytCapOk:['Exact captions from your YouTube video','আপনার YouTube ভিডিওর সঠিক ক্যাপশন'],ytCapScope:['Allow YouTube captions once for exact subtitles.','সঠিক সাবটাইটেলের জন্য একবার YouTube ক্যাপশন অনুমতি দিন।'],ytCapNotOwn:['Not your video: AI subtitles are used.','আপনার ভিডিও নয়: AI সাবটাইটেল ব্যবহার হবে।'],ytCapNone:['This video has no captions on YouTube: AI subtitles are used.','এই ভিডিওতে YouTube ক্যাপশন নেই: AI সাবটাইটেল।'],ytCapConnect:['Connect YouTube (Publish tab) to use exact captions of your own videos.','নিজের ভিডিওর সঠিক ক্যাপশনের জন্য YouTube কানেক্ট করুন।'],ytRlIntro2:['The reel is made on your phone. Nothing is saved on the server.','রিল আপনার ফোনেই তৈরি হয়। সার্ভারে কিছু সেভ হয় না।'],ytRlLinkNote:['Fastest: if the video is already on YouTube, paste its link. The AI watches it there, so nothing is uploaded, even for a 1-hour video. Then choose the same video file below to cut the reels.','সবচেয়ে দ্রুত: ভিডিও YouTube-এ থাকলে লিংক দিন। কিছু আপলোড হয় না, ১ ঘণ্টার ভিডিওতেও। তারপর কাটার জন্য নিচে একই ভিডিও ফাইল বাছুন।'],ytRlFileNote:['The video is uploaded once for the AI (up to 2 GB with a free key). For long videos that are already on YouTube, use the link: no upload.','AI-এর জন্য ভিডিও একবার আপলোড হয় (ফ্রি key-তে ২ GB)। লম্বা ভিডিও YouTube-এ থাকলে লিংক দিন: আপলোড লাগে না।'],ytRlFileL2:['Same video file on your phone (only to cut, not uploaded)','ফোনে একই ভিডিও ফাইল (শুধু কাটার জন্য, আপলোড হয় না)'],ytRlLen:['Reel length','রিলের দৈর্ঘ্য'],ytRlCount:['How many reels','কটা রিল'],ytRlStyle:['Look','ধরন'],ytRlBlur:['Full frame + blur','পুরো ফ্রেম + ব্লার'],ytRlCrop:['Crop to fill','কেটে ভরাট'],ytRlHook:['Hook text on top','উপরে হুক লেখা'],ytRlSubs:['Subtitles','সাবটাইটেল'],ytRlGo:['Find reel moments','রিলের মুহূর্ত খুঁজুন'],ytRlFound:['Best moments','সেরা মুহূর্ত'],ytRlNeedFile:['Choose the same video file from your phone to cut these reels (it is not uploaded).','রিল কাটতে ফোন থেকে একই ভিডিও ফাইল বাছুন (আপলোড হয় না)।'],ytRlWatch:['Watch on YouTube','YouTube-এ দেখুন'],ytRlMake:['Make reel','রিল বানান'],ytRlRemake:['Make again','আবার বানান'],ytRlSave:['Download','ডাউনলোড'],ytRlShare:['Share','শেয়ার'],ytRlWebm:['This phone saves reels as WebM. YouTube Shorts accepts it; for Instagram, open it once in your gallery or CapCut and save as MP4.','এই ফোন WebM-এ সেভ করে। YouTube Shorts নেয়; Instagram-এর জন্য CapCut-এ খুলে MP4 করে নিন।'],ytRlDone:['Found {n} reel moments','{n}টি রিলের মুহূর্ত পাওয়া গেছে'],ytRlCutting:['Making reel (keep the app open)','রিল তৈরি হচ্ছে (অ্যাপ খোলা রাখুন)'],ytRlMade:['Reel ready','রিল তৈরি'],ytRlNoRec:['This browser cannot record video. Please update Chrome.','এই ব্রাউজার ভিডিও রেকর্ড করতে পারে না। Chrome আপডেট করুন।'],ytRlBadFile:['This video file cannot be opened on this phone.','এই ফোনে ভিডিও ফাইলটি খোলা যাচ্ছে না।'],ytRlOutside:['This moment is after the end of the chosen file. Choose the same video as the link.','এই মুহূর্ত ফাইলের শেষের পরে। লিংকের একই ভিডিও বাছুন।'],ytRlNoShare:['Sharing files is not supported here: use Download.','এখানে শেয়ার হয় না: ডাউনলোড করুন।'],ytAcc:['Most accurate','সবচেয়ে নির্ভুল'],ytFast:['Fast','দ্রুত'],ytAccH:['AI watches the video twice and fixes its own mistakes (about 2× time).','AI দুবার দেখে নিজের ভুল ঠিক করে (প্রায় দ্বিগুণ সময়)।'],ytFastH:['AI watches once: about half the time, no double-check.','AI একবার দেখে: প্রায় অর্ধেক সময়, ডাবল-চেক নেই।'],ytTData:['data','ডেটা'],ytTCheck:['check','চেক'],ytTBusy:['Google busy, retried','Google ব্যস্ত, আবার চেষ্টা'],ytNetErr:['Network problem while sending, retrying','পাঠাতে নেটওয়ার্ক সমস্যা, আবার চেষ্টা হচ্ছে'],ytAnaOff:['Channel stats are not working yet','চ্যানেল স্ট্যাটস এখনো চালু হয়নি'],ytAnaApi:['Admin: in Google Cloud open APIs & Services → Library → "YouTube Analytics API" → Enable (same project as the OAuth Client ID). Then tap Retry.','অ্যাডমিন: Google Cloud-এ YouTube Analytics API Enable করুন, তারপর Retry।'],ytAnaOther:['Check that this Google account owns the channel, then tap Retry.','এই Google অ্যাকাউন্টের চ্যানেল কিনা দেখে Retry দিন।'],ytRetry:['Retry','আবার চেষ্টা'],ytTickBox:['Google did not give the permission. On the Google screen, tick the box "View YouTube Analytics reports" and press Continue.','Google অনুমতি দেয়নি। Google স্ক্রিনে "View YouTube Analytics reports" বক্সে টিক দিয়ে Continue চাপুন।'],ytS_chan:['Reading your channel stats…','চ্যানেলের ডেটা পড়ছে…'],ytChecked:['AI double-checked','AI দুবার চেক করেছে'],ytUsedChan:['Your channel data used','আপনার চ্যানেলের ডেটা ব্যবহার হয়েছে'],ytFixes:['Fixed after re-watch','আবার দেখে ঠিক করা'],ytFacts:['What the AI saw in the video','AI ভিডিওতে যা দেখেছে'],ytChanOff:['Connect YouTube so the AI also learns from your own channel stats.','YouTube কানেক্ট করলে AI আপনার চ্যানেলের ডেটা থেকেও শিখবে।'],ytChanOn:['Your channel stats will be used (read only, nothing saved).','আপনার চ্যানেলের ডেটা ব্যবহার হবে (শুধু পড়া, কিছু সেভ হয় না)।'],ytNeedScope:['Allow channel stats once for better results.','ভালো রেজাল্টের জন্য একবার চ্যানেল স্ট্যাটস অনুমতি দিন।'],ytNeedScopeH:['To show the report, allow "View YouTube Analytics" once in Google. Read only: the app cannot change anything with it and nothing is saved.','রিপোর্ট দেখাতে Google-এ একবার "YouTube Analytics দেখা" অনুমতি দিন। শুধু পড়া, কিছু সেভ হয় না।'],ytAllow:['Allow channel stats','চ্যানেল স্ট্যাটস অনুমতি'],ytRepT:['How your videos did','আপনার ভিডিও কেমন চলেছে'],ytRepH:['From your YouTube Analytics. Shown only here, nothing is saved. New videos need about 2 days of data.','আপনার YouTube Analytics থেকে। শুধু এখানে দেখায়, কিছু সেভ হয় না। নতুন ভিডিওর ডেটা আসতে ~২ দিন লাগে।'],ytRepLoad:['Loading your channel stats…','চ্যানেলের ডেটা লোড হচ্ছে…'],ytRepSearch:['Searches that bring viewers','যে সার্চে দর্শক আসে'],ytRepSearchH:['Last 90 days. Use these words in your next titles and tags.','গত ৯০ দিন। পরের টাইটেল আর ট্যাগে এগুলো ব্যবহার করুন।'],ytRepNone:['No data yet.','এখনও ডেটা নেই।'],ytRepVids:['Latest videos','সাম্প্রতিক ভিডিও'],ytRepVidsH:['Tap a video to see where its views came from','ভিডিওতে ট্যাপ করে দেখুন ভিউ কোথা থেকে এসেছে'],ytRepMid:['Your normal','আপনার সাধারণ'],ytDayS:['day','দিন'],ytWatched:['watched','দেখা'],ytWait2:['Wait 2 days','২ দিন অপেক্ষা'],ytGood:['Doing great','দারুণ চলছে'],ytLow:['Below normal','স্বাভাবিকের কম'],ytOk:['Normal','স্বাভাবিক'],ytRepFrom:['Views came from','ভিউ এসেছে'],ytRepTerms:['Searched words','সার্চের শব্দ'],ytTipWait:['Too new: check again after 2 days.','খুব নতুন: ২ দিন পর আবার দেখুন।'],ytTipHook:['Viewers leave early: make the first 10 seconds stronger and match the title to the video.','দর্শক তাড়াতাড়ি চলে যাচ্ছে: প্রথম ১০ সেকেন্ড আরও জোরালো করুন।'],ytTipSearch:['Few views from search: put the main search phrase at the start of the title and first in the tags.','সার্চ থেকে কম ভিউ: মূল সার্চ শব্দ টাইটেলের শুরুতে দিন।'],ytTipGood:['This one works: make more videos like it, with similar title words.','এটা ভালো চলছে: এরকম আরও ভিডিও বানান।'],ytTipOk:['Normal result: try a stronger curiosity title and a brighter thumbnail next time.','স্বাভাবিক: পরের বার আরও কৌতূহলী টাইটেল দিন।'],yt_th:['Thumbnail','থাম্বনেইল'],yt_pub:['Publish','পাবলিশ'],yt_hist:['History','হিস্ট্রি'],
ytLocked:['YouTube Studio is locked','YouTube Studio বন্ধ'],ytLockedV:['Only players with a ✔ verified UID can use it. Verify your UID in Profile.','শুধু ✔ ভেরিফায়েড প্লেয়াররা ব্যবহার করতে পারবে। প্রোফাইলে UID ভেরিফাই করুন।'],ytLockedA:['The admin has not opened it for players yet.','অ্যাডমিন এখনো প্লেয়ারদের জন্য খোলেনি।'],
ytLeft:['left today','আজ বাকি'],ytLeftT:['Free AI analyses you can still do today','আজ আর কতবার ফ্রি AI অ্যানালাইসিস করা যাবে'],
ytIntro:['AI watches your whole video and writes the title, description, tags and thumbnail ideas.','AI পুরো ভিডিও দেখে টাইটেল, ডেসক্রিপশন, ট্যাগ আর থাম্বনেইল আইডিয়া লিখে দেবে।'],ytIntro2:['Nothing is saved: the answer is shown once and deleted. Copy what you need or put it on YouTube from Publish.','কিছুই সেভ হয় না: উত্তর একবার দেখায়, তারপর মুছে যায়।'],
ytLinkT:['YouTube link','YouTube লিংক'],ytFileT:['Upload video','ভিডিও আপলোড'],ytUrlL:['Paste your video link','ভিডিওর লিংক পেস্ট করুন'],ytUrlNote:['The video must be Public. For unlisted / private videos use "Upload video".','ভিডিও Public হতে হবে। Unlisted / private হলে "ভিডিও আপলোড" ব্যবহার করুন।'],
ytFileL:['Choose the video from your phone','ফোন থেকে ভিডিও বাছুন'],ytFileNote:['Up to 2 GB with a free Gemini key (20 GB with a paid key). Use Wi-Fi for big videos. If the network breaks, the upload continues from where it stopped. The copy sent for AI is deleted after the analysis.','ফ্রি Gemini key-তে ২ GB পর্যন্ত (পেইড key-তে ২০ GB)। বড় ভিডিওর জন্য Wi-Fi ব্যবহার করুন। নেট কেটে গেলে যেখানে থেমেছিল সেখান থেকে চলবে।'],ytFilePick:['Choose the video again (the app forgets it when closed).','ভিডিওটা আবার বাছুন (অ্যাপ বন্ধ হলে ভুলে যায়)।'],
ytOpts:['Options','অপশন'],ytLang:['Language for title & description','টাইটেল ও ডেসক্রিপশনের ভাষা'],yl_hinglish:['Hinglish (Hindi in English letters)','Hinglish'],yl_hindi:['Hindi (हिन्दी)','হিন্দি'],yl_bengali:['Bangla (বাংলা)','বাংলা'],yl_english:['English','ইংরেজি'],
ytGame:['Game','গেম'],ytWTitle:['Your working title','আপনার টাইটেল'],ytOptional:['optional','ঐচ্ছিক'],ytNote:['Anything AI should know?','AI-কে কিছু বলার আছে?'],ytNotePh:['e.g. my first 1v4, Shorts version, collab with…','যেমন প্রথম 1v4, Shorts…'],
ytGo:['Analyse video','ভিডিও অ্যানালাইজ করুন'],ytGoFile:['Upload & analyse','আপলোড করে অ্যানালাইজ'],ytKeepOpen:['Keep the app open until it finishes.','শেষ না হওয়া পর্যন্ত অ্যাপ খোলা রাখুন।'],
ytS_send:['Sending to AI…','AI-কে পাঠানো হচ্ছে…'],ytS_up:['Uploading','আপলোড হচ্ছে'],ytS_proc:['Google is preparing the video…','Google ভিডিও তৈরি করছে…'],ytS_ai:['AI is watching your video…','AI ভিডিও দেখছে…'],
ytDone:['Done! Check your title, tags and description.','হয়ে গেছে! টাইটেল, ট্যাগ, ডেসক্রিপশন দেখুন।'],ytLimit:['Today\\'s free AI limit is used. Try again tomorrow.','আজকের ফ্রি লিমিট শেষ। কাল আবার চেষ্টা করুন।'],ytBusy:['Your last video is still being analysed. Wait a minute.','আগের ভিডিও এখনো চলছে। এক মিনিট অপেক্ষা করুন।'],
ytNoFn:['YouTube Studio is not set up yet (admin: deploy the yt-ai function).','YouTube Studio এখনো সেট-আপ হয়নি।'],ytBadUrl:['Paste a full YouTube video link','পুরো YouTube ভিডিও লিংক দিন'],ytPickFile:['Choose a video file','ভিডিও ফাইল বাছুন'],ytTooBig:['Video must be smaller than 20 GB','ভিডিও ২০ GB-এর কম হতে হবে'],
ytUpFail:['Upload failed, try again','আপলোড হয়নি, আবার চেষ্টা করুন'],ytTimeout:['It is taking too long. Please try again in a few minutes.','অনেক সময় লাগছে। কয়েক মিনিট পরে আবার চেষ্টা করুন।'],
ytResult:['AI suggestions','AI সাজেশন'],ytCopyAll:['Copy all','সব কপি'],ytHook:['Hook','হুক'],ytThumbS:['Thumbnail','থাম্বনেইল'],ytTitles:['Titles','টাইটেল'],ytTitlesH:['Tap one to use it. You can edit it below.','একটা বেছে নিন, নিচে বদলাতে পারবেন।'],ytFinalT:['Final title','ফাইনাল টাইটেল'],
ytDesc:['Description','ডেসক্রিপশন'],ytTags:['Tags','ট্যাগ'],ytTagsH:['comma separated, YouTube allows 500','কমা দিয়ে আলাদা, সর্বোচ্চ ৫০০'],ytThIdeas:['Thumbnail ideas','থাম্বনেইল আইডিয়া'],ytMake:['Make','বানান'],ytMoments:['Best moments (for Shorts)','সেরা মুহূর্ত (Shorts-এর জন্য)'],ytTips:['Do better next time','পরের বার আরো ভালো'],
ytMakeThumb:['Make thumbnail','থাম্বনেইল বানান'],ytPublish:['Publish to YouTube','YouTube-এ দিন'],
ytAdmin:['YouTube Studio settings (admin)','YouTube Studio সেটিংস (অ্যাডমিন)'],ytWho:['Who can use it','কে ব্যবহার করতে পারবে'],ytWho_all:['All players','সব প্লেয়ার'],ytWho_verified:['Only ✔ verified players','শুধু ✔ ভেরিফায়েড'],ytWho_admin:['Only admins','শুধু অ্যাডমিন'],
ytDaily:['AI analyses per player per day (admins: no limit)','প্রতি প্লেয়ার দিনে কতবার'],ytAudited:['My Google project passed the YouTube API audit (allow direct upload)','আমার Google প্রজেক্ট YouTube অডিট পাস করেছে'],
ytAdminNote:['The free Gemini key is shared by everyone, so keep the daily limit small. Client ID is safe to put here (it is public).','ফ্রি Gemini কী সবাই মিলে ব্যবহার করে, তাই লিমিট কম রাখুন। Client ID এখানে রাখা নিরাপদ।'],
ytThT:['Thumbnail maker','থাম্বনেইল মেকার'],ytThH:['1280×720 · pick a picture, write 2-4 big words, choose a style.','১২৮০×৭২০ · ছবি বাছুন, ২-৪টা বড় শব্দ লিখুন, স্টাইল বাছুন।'],ytThDl:['Download','ডাউনলোড'],ytThRnd:['New style','নতুন স্টাইল'],ytJoinFree:['Join our FREE Free Fire tournaments','আমাদের ফ্রি টুর্নামেন্টে যোগ দিন'],ytSubLine:['Subscribe','সাবস্ক্রাইব'],ytThumbDaily:['AI thumbnail rounds per player per day (2 pictures each)','প্রতি প্লেয়ার দিনে কতবার AI থাম্বনেইল'],thAiT:['AI thumbnail like top creators','টপ ক্রিয়েটরদের মতো AI থাম্বনেইল'],thAiH:['AI looks at the best thumbnails of similar videos, then paints a NEW picture for your video (you in it, if you add a photo). The title is added on the empty side — never over faces or old text.','AI একই ধরনের ভিডিওর সেরা থাম্বনেইল দেখে আপনার ভিডিওর জন্য নতুন ছবি আঁকে। লেখা ফাঁকা দিকে বসে।'],
thFaceT:['Your photo (optional)','আপনার ছবি (ঐচ্ছিক)'],thFaceAdd:['Add my photo','আমার ছবি দিন'],thFaceOk:['AI will put you in the picture. Kept only on this phone.','AI আপনাকে ছবিতে বসাবে। শুধু এই ফোনে থাকে।'],
thRefT:['Style references','স্টাইল রেফারেন্স'],thRefH:['Top videos on your topic. Tap to choose up to 4. AI copies the style only — never faces, names or text.','আপনার টপিকের টপ ভিডিও। ৪টা পর্যন্ত বাছুন। AI শুধু স্টাইল নেয়।'],thRefFind:['Find top thumbnails','টপ থাম্বনেইল খুঁজুন'],thRefPaste:['or paste a YouTube link you like','বা পছন্দের YouTube লিংক দিন'],
thNoRefs:['No results. Paste a YouTube link you like.','কিছু পাওয়া যায়নি। পছন্দের লিংক দিন।'],thNoKey:['Search is not set up (admin: add YT_API_KEY). Paste a YouTube link you like instead.','সার্চ সেট-আপ হয়নি। পছন্দের লিংক দিন।'],thMax4:['Up to 4 references','৪টা পর্যন্ত'],
thLookT:['Look','লুক'],thL_auto:['🤖 Auto','🤖 অটো'],thL_vibrant:['🌈 Vibrant','🌈 রঙিন'],thL_cool:['🌙 Dark & cool','🌙 ডার্ক'],thL_neon:['💜 Neon','💜 নিয়ন'],thL_fire:['🔥 Fire','🔥 আগুন'],thL_anime:['🎨 Anime','🎨 অ্যানিমে'],
thAiGo:['Make AI thumbnails','AI থাম্বনেইল বানান'],thS_refs:['Finding top thumbnails…','টপ থাম্বনেইল খোঁজা হচ্ছে…'],thS_design:['AI is studying the references…','AI রেফারেন্স দেখছে…'],thS_draw:['Painting picture','ছবি আঁকা হচ্ছে'],
thDone:['New pictures are ready — tap one, then adjust the text','নতুন ছবি তৈরি — একটা বাছুন, তারপর লেখা ঠিক করুন'],thNotes:['What top thumbnails do','টপ থাম্বনেইল যা করে'],thNoFaceEngine:['Your photo needs the Cloudflare setup — made a picture without you this time.','আপনার ছবির জন্য Cloudflare সেট-আপ লাগবে।'],
thNoPic2:['Make AI thumbnails above, get video frames, or add your own picture.','উপরে AI থাম্বনেইল বানান, ভিডিও থেকে ছবি নিন বা নিজের ছবি দিন।'],thSide:['Title position','লেখার জায়গা'],thS_auto:['Auto (empty side)','অটো (ফাঁকা দিক)'],thS_left:['Left','বাঁ'],thS_right:['Right','ডান'],thS_top:['Top','উপরে'],thS_bottom:['Bottom','নিচে'],
thT_3d:['3D','3D'],thT_neon:['Neon','নিয়ন'],thT_fire:['Fire','আগুন'],thT_ice:['Ice','বরফ'],thT_clean:['Clean','সাদা'],thT_box:['Red box','লাল বক্স'],
ytThPic:['Picture','ছবি'],ytThFrames:['Get video frames','ভিডিও থেকে ছবি'],ytThOwn:['My photo','আমার ছবি'],ytThNoPic:['Tap "Get video frames" or add your own photo.','"ভিডিও থেকে ছবি" চাপুন বা নিজের ছবি দিন।'],ytThNoFile:['Choose the video again in Analyse to get frames, or add your own photo.','ছবি পেতে অ্যানালাইজে ভিডিওটা আবার বাছুন, বা নিজের ছবি দিন।'],
ytThGrab:['Taking pictures from your video…','ভিডিও থেকে ছবি নেওয়া হচ্ছে…'],ytThNoFr:['Could not get pictures. Add your own photo.','ছবি পাওয়া যায়নি। নিজের ছবি দিন।'],ytThText:['Text','লেখা'],ytThMain:['Big text (2-4 words)','বড় লেখা (২-৪ শব্দ)'],ytThSub:['Small text','ছোট লেখা'],ytThStyle:['Style','স্টাইল'],ytThColor:['Colour','রং'],
ytPubNeed:['Analyse a video first. Then you can put the title, description and tags on YouTube from here.','আগে একটা ভিডিও অ্যানালাইজ করুন।'],ytEdit:['Edit text','লেখা বদলান'],
ytConnect:['Connect YouTube','YouTube কানেক্ট'],ytConnectH:['Sign in with the Google account of your channel. The app only gets a 1-hour key and never sees your password.','চ্যানেলের Google অ্যাকাউন্টে সাইন ইন করুন। অ্যাপ শুধু ১ ঘণ্টার চাবি পায়, পাসওয়ার্ড দেখে না।'],ytConnectB:['Sign in with Google','Google দিয়ে সাইন ইন'],
ytNoCid:['The admin has not finished the YouTube setup yet. You can still copy the text and download the thumbnail.','অ্যাডমিন এখনো YouTube সেট-আপ শেষ করেননি। লেখা কপি আর থাম্বনেইল ডাউনলোড করতে পারবেন।'],ytNoCidA:['Add your Google OAuth Client ID in Analyse → YouTube Studio settings (see SETUP guide).','অ্যানালাইজ → সেটিংসে Google Client ID দিন।'],
ytConnected:['Connected','কানেক্টেড'],ytRemembered:['Your YouTube account is remembered on this phone. Google asks for a quick tap every hour — no password.','আপনার YouTube অ্যাকাউন্ট এই ফোনে মনে রাখা আছে। প্রতি ঘণ্টায় শুধু একটা ট্যাপ, পাসওয়ার্ড লাগবে না।'],ytContinue:['Continue with this account','এই অ্যাকাউন্টে চালিয়ে যান'],ytDisc:['Sign out','সাইন আউট'],ytModeU:['Update my video','আমার ভিডিও আপডেট'],ytModeN:['Upload new video','নতুন ভিডিও আপলোড'],
ytPickV:['Choose the video','ভিডিও বাছুন'],ytPickH:['Upload the video in the YouTube app first (private or unlisted is fine), then choose it here.','আগে YouTube অ্যাপে ভিডিও আপলোড করুন (private/unlisted চলবে), তারপর এখানে বাছুন।'],ytNoVids:['No videos on this channel yet.','এই চ্যানেলে এখনো ভিডিও নেই।'],
ytPriv:['Who can watch','কে দেখতে পারবে'],yp_keep:['Keep as it is','যেমন আছে'],yp_public:['Public','Public'],yp_unlisted:['Unlisted','Unlisted'],yp_private:['Private','Private'],ytSetThumb:['Also set the thumbnail','থাম্বনেইলও দিন'],ytApply:['Put title, description, tags & thumbnail','টাইটেল, ডেসক্রিপশন, ট্যাগ ও থাম্বনেইল দিন'],
ytAudT:['Direct upload is off','সরাসরি আপলোড বন্ধ'],ytAudH:['YouTube locks videos uploaded by apps that have not passed Google\\'s audit as PRIVATE forever (no appeal). Until your project passes the audit, upload in the YouTube app and use "Update my video" — that works fully.','Google অডিট পাস না করা অ্যাপ দিয়ে আপলোড করলে YouTube ভিডিও চিরকাল PRIVATE করে দেয়। তাই আপাতত YouTube অ্যাপে আপলোড করে "আমার ভিডিও আপডেট" ব্যবহার করুন।'],
ytNeedFile:['Choose the video in Analyse → Upload video first.','আগে অ্যানালাইজে ভিডিও বাছুন।'],ytNotify:['Tell my subscribers','সাবস্ক্রাইবারদের জানান'],ytUploadB:['Upload to YouTube','YouTube-এ আপলোড'],
ytS_meta:['Updating the video…','ভিডিও আপডেট হচ্ছে…'],ytS_thumb:['Setting the thumbnail…','থাম্বনেইল দেওয়া হচ্ছে…'],ytS_yt:['Uploading to YouTube','YouTube-এ আপলোড হচ্ছে'],ytApplied:['Video updated on YouTube','YouTube-এ ভিডিও আপডেট হয়েছে'],ytUploaded:['Uploaded to YouTube','YouTube-এ আপলোড হয়েছে'],
ytLive:['Done on YouTube','YouTube-এ হয়ে গেছে'],ytWatch:['Watch','দেখুন'],ytAuthFail:['Google sign-in did not finish','Google সাইন-ইন হয়নি'],ytAuthAgain:['Sign in with Google again','আবার Google দিয়ে সাইন ইন করুন'],
ytThumbVerify:['Custom thumbnails need a verified channel: open youtube.com/verify once.','কাস্টম থাম্বনেইলের জন্য youtube.com/verify-এ একবার ফোন ভেরিফাই করুন।'],ytNoChannel:['This Google account has no YouTube channel.','এই Google অ্যাকাউন্টে YouTube চ্যানেল নেই।'],ytNotYours:['This video is not on the signed-in channel.','এই ভিডিও সাইন-ইন করা চ্যানেলের নয়।'],
ytNoTitle:['Write a title first','আগে টাইটেল লিখুন'],ytNet:['Network problem, try again','নেটওয়ার্ক সমস্যা'],ytNoThumbPic:['No thumbnail picture yet — skipped the thumbnail.','থাম্বনেইলের ছবি নেই — থাম্বনেইল বাদ দেওয়া হলো।'],
ytHistH:['Your last 30 analyses. Open one to use it again.','আপনার শেষ ৩০টা অ্যানালাইসিস।'],ytHistNone:['Nothing yet.','এখনো কিছু নেই।'],ytOpen:['Open','খুলুন'],yj_done:['done','হয়েছে'],yj_error:['failed','হয়নি'],yj_working:['working','চলছে'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/ytstudio.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("""function hdr(title,right){return '<div class="row between"><div><div class="tiny muted b" style="letter-spacing:1.2px">'+esc(brandName().toUpperCase())+(isAdmin()?' · ADMIN':'')+'</div><h1>'+title+'</h1></div>'+(right||'')+'</div>'}""",
    """function hdr(title,right){return '<div class="row between"><div class="row" style="gap:10px;min-width:0">'+menuBtn()+'<div style="min-width:0"><div class="tiny muted b" style="letter-spacing:1.2px">'+esc(brandName().toUpperCase())+(isAdmin()?' · ADMIN':'')+'</div><h1>'+title+'</h1></div></div>'+(right||'')+'</div>'}""")
rep("  derive();lfgFocusCheck();\n", "  derive();lfgFocusCheck();\n  if(isYt()&&!me())view='home';\n  if(isYt()){ytRender();try{if(location.hash.slice(1)!==view)history.replaceState(null,'','#'+view)}catch(e){}return}\n")
rep("var tabs=PLAYER_TABS.concat(canAdminP()?ADMIN_TABS:[]);if(tabs.indexOf(h)>=0&&h!==view){view=h;render()}", "var tabs=PLAYER_TABS.concat(YT_TABS,canAdminP()?ADMIN_TABS:[]);if(tabs.indexOf(h)>=0&&h!==view){view=h;render()}")
rep("if(PLAYER_TABS.concat(ADMIN_TABS).indexOf(h0)>=0)view=h0;", "if(PLAYER_TABS.concat(ADMIN_TABS,YT_TABS).indexOf(h0)>=0)view=h0;")
rep("  case 'socRepost':socialRepost(id);return;", """  case 'socRepost':socialRepost(id);return;
  case 'menu':openMenu();return;
  case 'menuX':closeMenu();return;
  case 'menuGo':closeMenu();closeModal();view=d.v==='y'?(YT_TABS.indexOf(YT.lastView)>=0?YT.lastView:'yt_an'):'home';render();return;
  case 'ytSrc':YT.src=d.v;ytSave();render();return;
  case 'ytGo':ytGo();return;
  case 'ytTi':if(YT.res){YT.ti=+d.k;YT.tf=(YT.res.titles||[])[YT.ti]||'';ytSave();render()}return;
  case 'ytRlSet':if(d.k==='len'||d.k==='count')YT.rlp[d.k]=+d.v;else if(d.k==='src'||d.k==='style'||(d.k==='cap'&&['word','box','classic'].indexOf(d.v)>=0)||(d.k==='bpos'&&/^[tb][lr]$/.test(d.v))||(d.k==='bcol'&&/^#[0-9A-Fa-f]{6}$/.test(d.v)))YT.rlp[d.k]=d.v;ytSave();render();return;
  case 'ytBatchOpen':var bo=ytBatchInit();bo.open=bo.open?0:1;render();return;
  case 'ytBatchSet':var bs=ytBatchInit();if(d.k==='mode'){bs.mode=d.v==='now'?'now':'daily'}else if(['yt','ig','fb'].indexOf(d.k)>=0){bs[d.k]=ytBv(bs,d.k)?0:1;if(d.k!=='yt'&&bs[d.k])ytMetaLoad().catch(function(){})}render();return;
  case 'ytBatchGo':ytBatchGo();return;
  case 'ytLocLang':ytLocLang(d.v);return;
  case 'ytAccAsk':ytAccAsk();return;
  case 'ytAccEdit':if(YT.acc)YT.acc.edit=1;render();return;
  case 'ytAccCopy':if(canAdminP())ytAccCopy();return;
  case 'ytAccMark':if(canAdminP())ytAccMark();return;
  case 'ytCrSet':var cp=ytCrPrefs();if(d.k==='lang'&&['both','hi','bn'].indexOf(d.v)>=0)cp.lang=d.v;else if(d.k==='girl')cp.girl=d.v==='1';else if(d.k==='max')cp.max=+d.v||100000;if(d.k!=='max')cp.list=null;render();return;
  case 'ytCrGo':if(canAdminP())ytCrGo();return;
  case 'ytCrCopy':if(canAdminP())ytCrCopy(d.v);return;
  case 'ytBest':ytBestGo();return;
  case 'ytRlEdit':var re=YT.rl;re.edit=re.edit||{};re.edit[+d.i]=re.edit[+d.i]?0:1;render();return;
  case 'ytRlTrim':ytRlTrim(+d.i,d.k==='e'?'e':'s',+d.v>0?1:-1);return;
  case 'ytLogoDel':ytLogoDel();return;
  case 'ytAnToReel':ytAnToReel();return;
  case 'ytMetaRep':if(!ytMetaOk()){ytMetaSignIn(function(){YT.mrep=null;render()});return}YT.mrep=null;render();return;
  case 'ytRlGo':ytRlGo();return;
  case 'ytRlDrive':ytRlDriveAt(+d.i);return;
  case 'ytRlUpOpen':var ru=YT.rl.clips&&YT.rl.clips[+d.i];if(ru){var uo=ytRlUpInit(+d.i,ru);uo.open=uo.open?0:1;if(uo.open&&ytMetaOn())ytMetaLoad().catch(function(){});render()}return;
  case 'ytRlUpPriv':if(YT.rl.up&&YT.rl.up[+d.i]){YT.rl.up[+d.i].priv=d.v;render()}return;
  case 'ytRlUpGo':ytRlUpGo(+d.i);return;
  case 'ytRlPostApp':ytRlPostApp(+d.i);return;
  case 'ytRlUpTo':var ut=YT.rl.up&&YT.rl.up[+d.i];if(ut&&['yt','ig','fb'].indexOf(d.v)>=0){ut[d.v]=ut[d.v]?0:1;if(d.v!=='yt'&&ut[d.v]&&ytMetaOn())ytMetaLoad().catch(function(){});render()}return;
  case 'ytMetaConnect':ytMetaSignIn(function(){render()});return;
  case 'ytMetaPage':if(YT.meta){YT.meta.page=d.v;try{localStorage.setItem('jit_meta_page',d.v)}catch(e){}render()}return;
  case 'ytRlCapAllow':ytConnect(function(){ytRlCaptions(YT.rl).then(render)},true);return;
  case 'ytRlMake':ytRlMakeAt(+d.i);return;
  case 'ytRlShare':ytRlShareAt(+d.i);return;
  case 'ytRlCopy':var rc=YT.rl.clips&&YT.rl.clips[+d.i];if(rc)copyText((rc.title?rc.title+'\\n\\n':'')+(rc.caption||''));return;
  case 'ytCopyAll':copyText(YT.tf+'\\n\\n'+YT.desc+'\\n\\nTags: '+ytTags().join(', '));return;
  case 'ytAdminSave':{var yc=Object.assign({},S.config||{});yc.ytWho=ytAdm('who','all');yc.ytDaily=Math.max(0,Math.min(50,parseInt(ytAdm('n',3),10)||0));yc.ytThumbDaily=Math.max(0,Math.min(50,parseInt(ytAdm('tn',3),10)||0));yc.ytClientId=String(ytAdm('cid','')).trim().slice(0,200);yc.ytAudited=ytAdm('aud',false)===true;yc.ytOpen=ytAdm('open',false)===true;var mi=String(ytAdm('mid','')||'').trim();yc.metaAppId=/^\d{5,25}$/.test(mi)?mi:'';var mf=String(ytAdm('mcf','')||'').trim();yc.metaConfigId=/^\d{5,25}$/.test(mf)?mf:'';var cu=String(ytAdm('colab','')||'').trim();yc.ytColabUrl=/^https:\/\/colab\.research\.google\.com\//.test(cu)?cu.slice(0,400):'';
    run(function(){return sb.from('app_settings').update({config:yc}).eq('id',1)},'✓').then(function(){YT.adm={};YT.left=null;render()});return}
  case 'ytConnect':ytConnect();return;
  case 'ytMode2':YT.mode=d.v==='fast'?'fast':'accurate';ytSave();render();return;
  case 'ytScope':ytConnect(function(){YT.cd=null;render()},true);return;
  case 'ytRepRe':YT.cd=null;YT.cdErr='';YT.rv={};YT.anaErr='';render();return;
  case 'ytRepV':ytRepOpen(id);return;
  case 'ytDisc':ytForget();return;
  case 'ytMode':YT.pub.mode=d.v;ytSave();render();return;
  case 'ytPick':YT.pub.vid=id;ytSave();render();return;
  case 'ytApply':ytApply();return;
  case 'ytUpload':ytUpload();return;
""")
rep("</style>", """.menuBtn{flex:0 0 auto;width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:var(--card);display:flex;flex-direction:column;justify-content:center;align-items:center;gap:4px;cursor:pointer;padding:0}
.menuBtn span{display:block;width:18px;height:2.5px;border-radius:2px;background:var(--ink)}
#drawer .dr-bg{position:fixed;inset:0;background:rgba(0,0,0,.55);opacity:0;transition:opacity .2s;z-index:60}
#drawer .dr{position:fixed;top:0;left:0;bottom:0;width:min(300px,84vw);background:var(--card);border-right:1px solid var(--line);z-index:61;transform:translateX(-102%);transition:transform .22s ease;padding:18px 14px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px}
#drawer.open .dr-bg{opacity:1}#drawer.open .dr{transform:none}
.dr-it{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:1px solid var(--line);background:var(--card2);border-radius:14px;padding:12px;cursor:pointer}
.dr-it.on{border-color:var(--acc);background:var(--accBg)}.dr-it small{display:block;color:var(--muted);font-size:11.5px;font-weight:600}
.dr-ic{width:38px;height:38px;border-radius:11px;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-size:18px;flex:0 0 auto}
.dr-link{display:block;padding:10px 4px;color:var(--ink);text-decoration:none;font-weight:700;font-size:13px}
.ytv h1{font-size:23px;line-height:1.15}
/* ===== Reels (✂) — clean dark card, smooth motion ===== */
.rlx{display:flex;flex-direction:column;gap:14px}
.rlx-hero{position:relative;overflow:hidden;border-radius:22px;padding:22px 18px;background:linear-gradient(135deg,#1b1030,#0f1a2e 55%,#2a0d14);border:1px solid rgba(255,255,255,.08)}
.rlx-hero h2{margin:0 0 6px;font-size:21px;line-height:1.2;color:#fff;position:relative}.rlx-hero p{margin:0;color:rgba(255,255,255,.72);font-size:13px;position:relative}
.rlx-glow{position:absolute;inset:-40%;background:conic-gradient(from 0deg,transparent,rgba(255,51,85,.35),transparent 35%,rgba(124,92,255,.35),transparent 70%);animation:rlxSpin 9s linear infinite;filter:blur(30px)}
.rlx-box{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:14px;display:flex;flex-direction:column;gap:12px;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.rlx-seg{position:relative;display:grid;grid-template-columns:1fr 1fr;background:var(--card2);border-radius:14px;padding:4px}
.rlx-seg i{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:11px;background:var(--card);box-shadow:0 2px 10px rgba(0,0,0,.25);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.rlx-seg[data-s=file] i{transform:translateX(100%)}
.rlx-seg button{position:relative;z-index:1;border:0;background:none;color:var(--muted);font-weight:800;font-size:13.5px;padding:10px 6px;cursor:pointer;transition:color .25s}.rlx-seg button.on{color:var(--ink)}
.rlx-field{display:flex;align-items:center;gap:8px;background:var(--card2);border:1.5px solid var(--line);border-radius:16px;padding:6px 6px 6px 12px;transition:border-color .25s,box-shadow .25s}
.rlx-field:focus-within{border-color:#FF3355;box-shadow:0 0 0 4px rgba(255,51,85,.15)}
.rlx-field input{flex:1;min-width:0;border:0!important;background:none!important;box-shadow:none!important;padding:8px 2px!important;font-size:15px}
.rlx-go{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:12px;padding:11px 14px;font-weight:900;font-size:14px;cursor:pointer;color:#111;background:#fff;white-space:nowrap;transition:transform .15s,box-shadow .25s,opacity .2s;box-shadow:0 4px 18px rgba(255,255,255,.12);text-decoration:none}
.rlx-go:hover{transform:translateY(-1px);box-shadow:0 8px 26px rgba(255,255,255,.2)}.rlx-go:active{transform:scale(.96)}.rlx-go[disabled]{opacity:.5;cursor:default;transform:none}
.rlx-go.wide{width:100%;padding:14px}.rlx-go.sm{padding:8px 12px;font-size:13px;border-radius:10px}.rlx-go.sec{background:var(--card2);color:var(--ink);box-shadow:none;border:1px solid var(--line)}
.rlx-go.pulse{animation:rlxPulse 2.2s ease-in-out infinite}
.rlx-note{font-size:12px;color:var(--muted);line-height:1.45}
.rlx-drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:22px 12px;border:2px dashed var(--line);border-radius:16px;cursor:pointer;text-align:center;transition:border-color .25s,background .25s,transform .15s}
.rlx-drop:hover{border-color:#FF3355;background:rgba(255,51,85,.05)}.rlx-drop:active{transform:scale(.99)}.rlx-drop.has{border-style:solid;border-color:#2BD47D}.rlx-drop small{color:var(--muted);font-size:12px}
.rlx-chips{display:flex;flex-wrap:wrap;gap:7px;align-items:center}.rlx-sep{width:1px;height:20px;background:var(--line);margin:0 2px}
.rlx-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:7px 12px;font-size:12.5px;font-weight:700;cursor:pointer;transition:background .2s,border-color .2s,transform .15s,color .2s}
.rlx-chip:hover{border-color:var(--muted);transform:translateY(-1px)}.rlx-chip:active{transform:scale(.95)}
.rlx-chip.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}.rlx-chip.sel{appearance:none;-webkit-appearance:none;padding-right:12px;width:auto}
.rlx-busy{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:10px;animation:rlxUp .35s ease both}
.rlx-stage{display:flex;align-items:center;gap:10px;font-size:13.5px}.rlx-dot{width:10px;height:10px;border-radius:50%;background:#FF3355;box-shadow:0 0 0 0 rgba(255,51,85,.6);animation:rlxPing 1.4s infinite}
.rlx-bar{height:8px;border-radius:99px;background:var(--card2);overflow:hidden}.rlx-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#FF3355,#7C5CFF,#FF3355);background-size:200% 100%;animation:rlxFlow 1.6s linear infinite;transition:width .5s ease}
.rlx-skel{display:grid;gap:10px}.rlx-skel div{height:74px;border-radius:14px;background:linear-gradient(90deg,var(--card2) 25%,rgba(255,255,255,.07) 50%,var(--card2) 75%);background-size:300% 100%;animation:rlxShine 1.3s ease-in-out infinite}
.rlx-skel div:nth-child(2){animation-delay:.15s}.rlx-skel div:nth-child(3){animation-delay:.3s}
.rlx-res{display:flex;flex-direction:column;gap:10px}.rlx-head h3{margin:0;display:flex;align-items:center;gap:8px}.rlx-head h3 span{font-size:12px;background:#FF3355;color:#fff;border-radius:99px;padding:2px 9px}
.rlx-cap{margin-top:6px;font-size:12px;color:var(--muted)}.rlx-cap.ok{color:#2BD47D}
.rlx-need{border:1px dashed var(--line);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px}.rlx-need small{color:var(--muted);font-size:11.5px}
.rlx-grid{display:grid;gap:12px}@media(min-width:720px){.rlx-grid{grid-template-columns:1fr 1fr}}
.rlx-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px;display:flex;flex-direction:column;gap:8px;transition:transform .2s,box-shadow .25s,border-color .25s}
.rlx-card:hover{transform:translateY(-2px);box-shadow:0 12px 34px rgba(0,0,0,.3);border-color:rgba(255,51,85,.45)}
.rlx-up{animation:rlxUp .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
.rlx-ct{display:flex;gap:12px;align-items:center}.rlx-ct b{display:block;font-size:15px}.rlx-ct small{color:var(--muted);font-size:12px}
.rlx-score{--p:0;flex:0 0 46px;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#FF3355 calc(var(--p)*1%),var(--card2) 0)}
.rlx-score b{width:36px;height:36px;border-radius:50%;background:var(--card);display:grid;place-items:center;font-size:13px}
.rlx-title{font-weight:700;font-size:13.5px}.rlx-capt{font-size:12px;color:var(--muted);display:flex;gap:6px;align-items:flex-start;justify-content:space-between}
.rlx-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.rlx-mini{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--line);background:var(--card2);color:var(--ink);border-radius:10px;padding:7px 10px;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none;transition:transform .15s,background .2s}.rlx-mini:active{transform:scale(.95)}
.rlx-made{display:flex;flex-direction:column;gap:8px}.rlx-made video{width:100%;max-height:62vh;border-radius:14px;background:#000}
.rlx-pop{animation:rlxPop .45s cubic-bezier(.2,1.4,.4,1) both}
.rlx-in .rlx-hero,.rlx-in .rlx-box{animation:rlxUp .55s cubic-bezier(.2,.8,.2,1) both}.rlx-in .rlx-box{animation-delay:.08s}
@keyframes rlxUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes rlxPop{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
@keyframes rlxSpin{to{transform:rotate(360deg)}}@keyframes rlxFlow{to{background-position:-200% 0}}@keyframes rlxShine{0%{background-position:100% 0}100%{background-position:-100% 0}}
@keyframes rlxPing{0%{box-shadow:0 0 0 0 rgba(255,51,85,.6)}80%,100%{box-shadow:0 0 0 12px rgba(255,51,85,0)}}
@keyframes rlxPulse{0%,100%{box-shadow:0 4px 18px rgba(255,255,255,.12)}50%{box-shadow:0 0 0 6px rgba(255,51,85,.18),0 6px 24px rgba(255,51,85,.25)}}
[data-theme=light] .rlx-go{background:#111;color:#fff}
.rlx-go.yt{background:#FF0033;color:#fff;box-shadow:0 4px 18px rgba(255,0,51,.3)}
.rlx-brand{border:1px dashed var(--line);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}.rlx-brand summary{font-weight:800;font-size:13px;cursor:pointer}
.rlx-logo{width:40px;height:40px;object-fit:contain;border-radius:8px;background:#0003}.rlx-sw{width:30px;height:30px;border-radius:50%;border:2px solid var(--line);cursor:pointer;transition:transform .15s}.rlx-sw.on{border-color:var(--ink);transform:scale(1.15)}
.rlx-edit{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--card2)}.rlx-trim{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12.5px;font-weight:700}
.rlx-cover{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:8px}.rlx-cover img{width:54px;height:96px;object-fit:cover;border-radius:8px}.rlx-cover>div{display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.rlx-allbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}.rlx-batch{display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--card2);margin-bottom:10px}
.rlx-best{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}.rlx-tagf{font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;background:#7a2cff22;color:var(--ink)}.rlx-mini.on{background:var(--ink);color:var(--bg)}
.rlx-ic{width:48px;height:48px;display:grid;place-items:center;font-size:22px;border-radius:10px;background:var(--card2)}
.rlx-loc{display:flex;flex-direction:column;gap:6px;border:1px dashed var(--line);border-radius:12px;padding:8px 10px}.rlx-loc>label.row{display:flex;justify-content:flex-start;align-items:center;gap:10px;text-align:left}.rlx-loc>label.row input{flex:0 0 auto;width:20px;height:20px;margin:0}
.rlx-week .wk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:6px 0}@media(max-width:520px){.rlx-week .wk-grid{grid-template-columns:repeat(2,1fr)}}
.wk-tile{border:1px solid var(--line);border-radius:12px;padding:8px;display:flex;flex-direction:column;gap:2px}.wk-tile b{font-size:18px}.wk-up{color:#22c55e;font-size:12px;font-weight:800}.wk-dn{color:#ef4444;font-size:12px;font-weight:800}
.wk-tips{display:flex;flex-direction:column;gap:4px;margin:6px 0;padding:8px;border-radius:10px;background:var(--card2)}
.cr-row{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--line)}.cr-row img{width:40px;height:40px;border-radius:50%;object-fit:cover}.cr-row a{color:var(--ink);text-decoration:none}
.yt-accadm{display:flex;flex-direction:column;gap:6px;border:1px dashed var(--line);border-radius:12px;padding:10px}.yt-accadm textarea{font-size:12px}.yt-acc .btn.sm{align-self:flex-start}
.rlx-lbl{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:2px 0 -4px}
.rlx-mini.ok{border-color:#2BD47D;color:#2BD47D}
.rlx-up-box{display:flex;flex-direction:column;gap:10px;border:1px solid var(--line);border-radius:14px;padding:12px;background:var(--card2)}
.rlx-up-box textarea{width:100%;resize:vertical}.rlx-warn{font-size:12px;line-height:1.45;color:#FFB020;background:rgba(255,176,32,.08);border:1px solid rgba(255,176,32,.3);border-radius:10px;padding:8px 10px}
@media (prefers-reduced-motion:reduce){.rlx *,.rlx{animation:none!important;transition:none!important}}
.ytlogo{display:inline-flex;align-items:center;justify-content:center;width:30px;height:22px;border-radius:7px;background:#FF0033;color:#fff;font-size:12px;vertical-align:middle;margin-right:4px}
.tabs .in.yt .tab.on{color:#FF3355}
.yt-hero{background:linear-gradient(135deg,rgba(255,0,51,.16),transparent 70%);border-color:rgba(255,0,51,.35)}
.ytbusy{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:12px;background:var(--card2)}
.bar{height:8px;border-radius:8px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#FF0033,var(--acc2));transition:width .4s}
.ytopt summary{cursor:pointer;padding:4px 0}
.yt-ti{display:flex;align-items:center;gap:8px;padding:9px 10px;border:1px solid var(--line);border-radius:11px;cursor:pointer;font-size:13.5px}
.yt-ti.on{border-color:#FF3355;background:rgba(255,0,51,.08);font-weight:700}
.yt-tags{display:flex;flex-wrap:wrap;gap:5px}
.yt-idea{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}.yt-idea:last-child{border-bottom:0}
.yt-cv{width:100%;height:auto;aspect-ratio:16/9;border-radius:12px;background:#000;display:block}.yt-cv.sm{width:150px;flex:0 0 150px;border-radius:8px}
.yt-prev{display:flex;gap:10px;align-items:flex-start}
.yt-frames{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px}
.yt-frames img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:8px;border:2px solid transparent;cursor:pointer}.yt-frames img.on{border-color:#FF3355}
.yt-col{width:34px;height:34px;border-radius:50%;border:3px solid var(--line);cursor:pointer;padding:0}.yt-col.on{border-color:var(--ink);transform:scale(1.1)}
.yt-vid{display:flex;gap:10px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:11px;cursor:pointer}.yt-vid.on{border-color:#FF3355;background:rgba(255,0,51,.08)}
.yt-vid img{width:96px;aspect-ratio:16/9;object-fit:cover;border-radius:7px;flex:0 0 96px}
.yt-warn{border-color:var(--acc2)}.yt-ok{border-color:var(--green)}
</style>""")

# ---------- ALL-INDIA STATE → DISTRICT → CITY ----------
rep("featVidL:[", """stateL:['State','রাজ্য'],locSearch:['Search city or district (e.g. Barasat)','শহর বা জেলার নাম লিখুন (যেমন বারাসাত)'],locOr:['or choose step by step','অথবা ধাপে ধাপে বাছুন'],cityPh2:['Type or pick your city / town','শহর লিখুন বা বাছুন'],
pickStateFirst:['choose the state first','আগে রাজ্য বাছুন'],locNone:['Not set yet','এখনো দেওয়া হয়নি'],locNoHit:['Not found — choose it step by step below.','পাওয়া যায়নি — নিচে ধাপে ধাপে বাছুন।'],pickDist:['Choose your district','জেলা বাছুন'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/india-data.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("district:p.district||'',city:p.city||'',", "district:p.district||'',state:p.state||'',city:p.city||'',")
rep("""  case 'saveDistrict':run(function(){return sb.from('profiles').update({district:normDist($('pf_dist').value),city:normCity(val('pf_city'))}).eq('id',S.me.pid)},'✓');return;""",
"""  case 'saveDistrict':{var LL=LOCD||{};if(LL.st&&!LL.d){toast('⚠ '+t('pickDist'));return}
    run(function(){return sb.from('profiles').update({state:LL.st||'',district:LL.d||'',city:LL.d?normCity(LL.c,LL.st,LL.d):''}).eq('id',S.me.pid)},'✓').then(function(ok){if(ok){LOCD=null;render()}});return}
  case 'locPick':if(LOCD){LOCD.st=d.st;LOCD.d=d.d||'';LOCD.c=d.c||'';locFill();$('loc_q').value='';$('loc_res').innerHTML='';setTimeout(function(){var f=!LOCD.d?$('pf_dist'):!LOCD.c?$('pf_city'):null;if(f)f.focus()},50)}return;""")
rep("</style>", """.locres{display:flex;flex-direction:column;gap:4px;margin-top:6px}
.locit{text-align:left;border:1px solid var(--line);background:var(--card2);border-radius:10px;padding:8px 10px;cursor:pointer;display:flex;flex-direction:column;gap:1px}
.locit span{font-size:11.5px;color:var(--muted)}.locit:active{border-color:var(--acc)}
.stepn{display:inline-flex;width:18px;height:18px;border-radius:50%;background:var(--acc);color:#fff;font-size:11px;align-items:center;justify-content:center;margin-right:4px;vertical-align:1px}
select:disabled,input:disabled{opacity:.5}
</style>""")
rep("bh_districts:['Points of all players from each district or city added together.'", "bh_districts:['Points of all players from each state, district or city added together.'")


# ---------- AI HYPE POSTERS (new look + new AI background every time) ----------
rep("featVidL:[", """posterAi:['🤖 AI poster','🤖 AI পোস্টার'],moneyBlocked:['No money words allowed — the app is 100% free (₹, cash, earn, withdraw… are removed).','টাকার কথা চলবে না — অ্যাপ ১০০% ফ্রি।'],posterFull:['AI is designing the full poster (3D words)… 10-30 s','AI পুরো পোস্টার বানাচ্ছে…'],posterFullNote:['Made fully by AI. Check the words once — tap New style if something is spelled wrong.','পুরোটা AI বানিয়েছে। লেখা একবার দেখে নিন।'],
posterNoBill:['Full AI poster not available — using our own 3D poster.','AI পোস্টার পাওয়া যায়নি — অ্যাপের 3D পোস্টার দেওয়া হলো।'],posterNoFree:['Today\u2019s free AI posters are used up (or Cloudflare is not set up) — using our own 3D poster.','আজকের ফ্রি AI পোস্টার শেষ — অ্যাপের 3D পোস্টার দেওয়া হলো।'],gemL:['Full AI posters with 3D words (free with Cloudflare, a few a day)','পুরো AI পোস্টার, 3D লেখা (Cloudflare দিয়ে ফ্রি)'],refAdd:['Add a style reference poster','স্টাইল রেফারেন্স পোস্টার দিন'],refChange:['Change style reference','রেফারেন্স বদলান'],posterClassic:['Classic','ক্লাসিক'],posterBgLoading:['AI is painting a new background…','AI নতুন ব্যাকগ্রাউন্ড আঁকছে…'],posterBgPool:['Background from your saved AI pictures','সেভ করা AI ছবি থেকে ব্যাকগ্রাউন্ড'],
hypeL:['AI posters for auto-posts (new look + new AI background each time)','অটো-পোস্টে AI পোস্টার (প্রতিবার নতুন)'],
featVidL:[""")
rep("/* ============ events ============ */", open('/home/claude/online/hype.js',encoding='utf-8').read()+"\n/* ============ events ============ */")
rep("  else if(type==='season'){c=seasonPromo(d)}\n  return c}", "  else if(type==='season'){c=seasonPromo(d)}\n  c.kind=type;return c}")
rep("function openPromo(type,data){PROMO.type=type;PROMO.data=data;PROMO.theme=nextTheme();PROMO.fmt='post';PROMO.tab='ig';paintPromo()}",
    """function openPromo(type,data){PROMO.type=type;PROMO.data=data;PROMO.theme=nextTheme();PROMO.fmt='post';PROMO.tab='ig';PROMO.hype=cfg('hypePosters',true)!==false;PROMO.v=hypeVariant();PROMO.bg=null;paintPromo();if(PROMO.hype)promoNewBg(isAdmin())}
function promoNewBg(fresh){var my=PROMO.v,fmt=PROMO.fmt;PROMO.full={};PROMO.bgBusy=fresh&&geminiOn()?'full':(fresh&&isAdmin()&&cfg('aiPosters',true)!==false?'ai':'pool');paintPromo();
  hypeFonts().then(async function(){if(fresh&&geminiOn()){var im=await aiFullPoster(promoContent(PROMO.type,PROMO.data),fmt,my);if(PROMO.v!==my)return;
      if(im){PROMO.full[fmt]=im;PROMO.bgBusy='';if($('promoImg'))paintPromo();return}PROMO.bgBusy=isAdmin()&&cfg('aiPosters',true)!==false?'ai':'pool';if($('promoImg'))paintPromo()}
    var b=await hypeBg(PROMO.type,fresh);if(PROMO.v!==my)return;PROMO.bg=b;PROMO.bgBusy='';if($('promoImg'))paintPromo()})}
function promoFullFmt(fmt){var my=PROMO.v;PROMO.bgBusy='full';paintPromo();aiFullPoster(promoContent(PROMO.type,PROMO.data),fmt,my).then(function(im){if(PROMO.v!==my)return;if(im)PROMO.full[fmt]=im;PROMO.bgBusy='';if($('promoImg'))paintPromo()})}""")
rep("function paintPromo(){var c=promoContent(PROMO.type,PROMO.data),cv=promoCanvas(c,PROMO.fmt,PROMO.theme);PROMO.url=cv.toDataURL('image/png');",
    "function paintPromo(){var c=promoContent(PROMO.type,PROMO.data),cv=PROMO.hype?(PROMO.full&&PROMO.full[PROMO.fmt]?fullCanvas(PROMO.full[PROMO.fmt],PROMO.fmt):hypeCanvas(c,PROMO.fmt,PROMO.v,PROMO.bg)):promoCanvas(c,PROMO.fmt,PROMO.theme);PROMO.url=PROMO.hype?cv.toDataURL('image/jpeg',0.92):cv.toDataURL('image/png');")
rep("""   '<div class="row between"><span class="tiny muted">🎨 '+esc(THEMES[PROMO.theme%THEMES.length].name)+'</span>""",
    """   '<div class="seg"><button class="'+(PROMO.hype?'on':'')+'" data-a="promoMode" data-v="ai">'+t('posterAi')+'</button><button class="'+(PROMO.hype?'':'on')+'" data-a="promoMode" data-v="classic">'+t('posterClassic')+'</button></div>'+
   (PROMO.bgBusy?'<div class="tiny muted b">⏳ '+t(PROMO.bgBusy==='full'?'posterFull':PROMO.bgBusy==='ai'?'posterBgLoading':'posterBgPool')+'</div>':'')+(PROMO.full&&PROMO.full[PROMO.fmt]?'<div class="tiny muted">✨ '+t('posterFullNote')+'</div>':'')+
   '<div class="row between"><span class="tiny muted">🎨 '+esc(PROMO.hype?hypeName(PROMO.v):THEMES[PROMO.theme%THEMES.length].name)+'</span>""")
rep("  case 'promoStyle':PROMO.theme=nextTheme();paintPromo();return;",
    "  case 'promoStyle':if(PROMO.hype){PROMO.v=hypeVariant();PROMO.bg=null;promoNewBg(true)}else{PROMO.theme=nextTheme();paintPromo()}return;\n  case 'refDel':{var rc=Object.assign({},S.config||{});rc.posterRef='';run(function(){return sb.from('app_settings').update({config:rc}).eq('id',1)},'✓');return}\n  case 'promoMode':PROMO.hype=d.v==='ai';if(PROMO.hype&&!PROMO.bg&&!PROMO.bgBusy)promoNewBg(isAdmin());else paintPromo();return;")

# ---------- misc ----------
s = s.replace('__SB_URL__', SB_URL).replace('__SB_KEY__', SB_KEY)
# expose small test hook
s = s.replace("window.__AB={back:", "window.__ABONLINE=1;window.__AB={back:")
# two globals were both called _rf (referral code + results form): give the second its own name
_o="var _rf=resultsForm;resultsForm=function(m){openMatchId=m.id;_rf(m)};"
assert s.count(_o)==1, 'rf line not found'
s=s.replace(_o,"var _rfOrig=resultsForm;resultsForm=function(m){openMatchId=m.id;_rfOrig(m)};")

# ======== email / Google login for creators (no Free Fire UID needed for YouTube Studio) ========
def rep_e(a,b,c=1):
    global s
    assert s.count(a)==c,('email-login patch',a[:90],s.count(a)); s=s.replace(a,b)
# PKCE: Google / password-reset links come back as ?code=... (works with the app's #hash pages)
rep_e("if(!sb)sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});",
"""if(!sb)sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}});
    await authReturn();authSettings();""")
rep_e("function niceErr(e){var m=(e&&(e.message||e.error_description))||String(e);",
"""/* which logins Supabase has turned on (public endpoint): Google button only shows when it works */
var AUTHSET=null;
function authSettings(){if(AUTHSET)return;fetch(SB_URL+'/auth/v1/settings',{headers:{apikey:SB_KEY}}).then(function(r){return r.ok?r.json():null}).then(function(j){if(j){AUTHSET={google:!!(j.external&&j.external.google),autoconfirm:!!j.mailer_autoconfirm};if(!SESSION)render()}}).catch(function(){})}
/* back from Google or from a password-reset email: finish the login */
async function authReturn(){try{var qs=new URLSearchParams(location.search),code=qs.get('code'),er=qs.get('error_description'),rs=qs.get('reset');
  if(!code&&!er)return;history.replaceState(null,'',location.pathname+location.hash);
  if(er){setTimeout(function(){toast('⚠ '+er)},600);return}
  var x=await sb.auth.exchangeCodeForSession(code);if(x.error){setTimeout(function(){toast('⚠ '+niceErr(x.error))},600);return}
  if(rs)setTimeout(newPassModal,700)}catch(e){}}
function newPassModal(){modal('<h2>🔑 '+t('newPassT')+'</h2><label class="f">'+t('password')+'<input id="np1" type="password" autocomplete="new-password"></label><label class="f">'+t('pinRep')+'<input id="np2" type="password" autocomplete="new-password"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="doNewPass">'+t('save')+'</button></div>')}
function oauthBtn(){return AUTHSET&&AUTHSET.google?'<button class="btn" data-a="googleLogin" style="background:#fff;color:#1f1f1f;border:1px solid #dadce0"><b style="color:#4285F4">G</b>&nbsp; '+t('googleBtn')+'</button>':''}
function niceErr(e){var m=(e&&(e.message||e.error_description))||String(e);
  if(/add_uid/.test(m))return t('needUid');
  if(/not authorized|Error sending (confirmation|recovery|magic)/i.test(m))return t('emailNoSend');""")
# player login screen: Google + email for creators
rep_e("""     '<button class="btn sec sm" data-a="authMode" data-m="in" style="align-self:center">🛠 '+t('adminLogin')+'</button>'+
     '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';""",
"""     '<div class="card st"><h3>🎬 '+t('creatorT')+'</h3><p class="tiny muted">'+t('creatorH')+'</p>'+oauthBtn()+
      '<button class="btn sec" data-a="authMode" data-m="in">📧 '+t('emailLoginB')+'</button></div>'+
     '<div class="card small muted">🛡 '+t('noFee')+'</div></div>';""")
# email screen: Google too + forgot password
rep_e("""   '<button class="btn" data-a="'+(up?'signUp':'signIn')+'">'+(up?t('signUp'):t('signIn'))+'</button>'+""",
"""   '<button class="btn" data-a="'+(up?'signUp':'signIn')+'">'+(up?t('signUp'):t('signIn'))+'</button>'+
   (up?'':'<button class="btn sec sm" data-a="forgotPass">'+t('forgotPw')+'</button>')+(oauthBtn()?'<div class="tiny muted" style="text-align:center">— '+t('or')+' —</div>'+oauthBtn():'')+
   '<p class="tiny muted">🎬 '+t('creatorH')+'</p>'+""")
rep_e("adminLogin:['Admin login (email)','অ্যাডমিন লগইন (ইমেইল)'],","adminLogin:['Email login','ইমেইল লগইন'],")
rep_e("'UID '+p.uid","(p.uid?'UID '+p.uid:'')")
rep_e("'<div class=\"card small muted\">🛡 '+t('noFee')+'</div></div>';","'<div class=\"card small muted\">🛡 '+t('noFee')+'</div><p class=\"tiny muted\" style=\"text-align:center\"><a href=\"about.html\">About</a> · <a href=\"privacy.html\">Privacy Policy</a> · <a href=\"terms.html\">Terms</a></p></div>';",3)
# actions
rep_e("  case 'signIn':case 'signUp':{","""  case 'googleLogin':sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}}).then(function(r){if(r&&r.error)toast('⚠ '+niceErr(r.error))}).catch(function(e){toast('⚠ '+niceErr(e))});return;
  case 'forgotPass':{var fe=val('au_email');if(!/^\\S+@\\S+\\.\\S+$/.test(fe)){toast('⚠ '+t('email'));return}
    sb.auth.resetPasswordForEmail(fe,{redirectTo:location.origin+location.pathname+'?reset=1'}).then(function(r){toast(r&&r.error?'⚠ '+niceErr(r.error):'📧 '+t('resetSent'))}).catch(function(e){toast('⚠ '+niceErr(e))});return}
  case 'doNewPass':{var p1=$('np1').value,p2=$('np2').value;if(p1.length<6){toast('⚠ '+t('password')+' ≥ 6');return}if(p1!==p2){toast('⚠ '+t('pinMismatch'));return}
    sb.auth.updateUser({password:p1}).then(function(r){if(r.error){toast('⚠ '+niceErr(r.error));return}closeModal();toast('✅ '+t('newPassOk'))});return}
  case 'signIn':case 'signUp':{""")
# profile: UID is optional for email/Google accounts (YouTube Studio only)
rep_e("""'<input id="pf_uid" inputmode="numeric" maxlength="12" value="'+esc(p.uid||pinUid())+'"'+(lock?' readonly style="opacity:.6"':'')+'></label>""",
"""'<input id="pf_uid" inputmode="numeric" maxlength="12" value="'+esc(p.uid||pinUid())+'"'+(lock?' readonly style="opacity:.6"':' placeholder="'+esc(t('uidOptPh'))+'"')+'></label>'+(lock?'':'<p class="tiny muted">🎬 '+t('uidOptional')+'</p>')+'""")
rep_e("""    if(ign.length<2){toast(t('ignBad'));return}if(!/^\\d{8,12}$/.test(u)){toast(t('uidBad'));return}
    if(!(MYPROFILE&&MYPROFILE.role==='admin')&&S.players.some(""","""    if(ign.length<2){toast(t('ignBad'));return}
    if(!u&&!isPinAcct()){var wasNew=!MYPROFILE;run(function(){return MYPROFILE?sb.from('profiles').update({ign:ign,game_uid:null}).eq('id',MYPROFILE.id):sb.from('profiles').insert({id:SESSION.user.id,ign:ign,game_uid:null})},'✓').then(function(ok){if(ok&&wasNew){view='yt_an';render()}});return}
    if(!/^\\d{8,12}$/.test(u)){toast(t('uidBad'));return}
    if(!(MYPROFILE&&MYPROFILE.role==='admin')&&S.players.some(""")
# tournament actions need the Free Fire UID
rep_e("function canJoin(m){\n  var p=me();if(!p)return t('needProfile');if(p.banned)return t('banned');","function canJoin(m){\n  var p=me();if(!p)return t('needProfile');if(p.banned)return t('banned');if(!p.uid)return t('needUid');")
rep_e("  var p=me();if(!p){toast(t('needProfile'));return}if(p.banned){toast(t('banned'));return}\n  askNotif();return run(function(){return rpc('register_tournament'",
      "  var p=me();if(!p){toast(t('needProfile'));return}if(p.banned){toast(t('banned'));return}if(!p.uid){toast(t('needUid'));return}\n  askNotif();return run(function(){return rpc('register_tournament'")
rep_e("  case 'createTeam':modal(","  case 'createTeam':if(me()&&!me().uid){toast(t('needUid'));return}modal(")
rep_e("  case 'joinTeam':{var cur=","  case 'joinTeam':{if(me()&&!me().uid){toast(t('needUid'));return}var cur=")
# a creator (no UID) opens straight on YouTube Studio
rep_e("sb.auth.onAuthStateChange(function(evt,sess){var was=SESSION&&SESSION.user.id;SESSION=sess;if(sess&&sess.user.id!==was){pull().then(function(){render();subscribe()})",
      "sb.auth.onAuthStateChange(function(evt,sess){var was=SESSION&&SESSION.user.id;SESSION=sess;if(sess&&sess.user.id!==was){pull().then(function(){var mm=me();if(mm&&!mm.uid&&view==='home')view='yt_an';render();subscribe()})")

# ===== Privacy (DPDP): age consent before using the app + delete my account =====
def rep_p(a,b,c=1):
    global s
    assert s.count(a)==c,('privacy patch',a[:90],s.count(a)); s=s.replace(a,b)
rep_p("MYPROFILE=null,NET='connecting'","MYPROFILE=null,CONSENT=undefined,NET='connecting'")
# load my own consent with every pull (a missing table / error never blocks the app)
rep_p("MYPROFILE=byId(S.players,SESSION.user.id);\n  S.me.pid","MYPROFILE=byId(S.players,SESSION.user.id);\n  await loadConsent();\n  S.me.pid")
rep_p("if(NET!=='ok'||!SESSION){$('tabs').innerHTML='';$('app').innerHTML=vGate();return}",
      "if(NET!=='ok'||!SESSION){$('tabs').innerHTML='';$('app').innerHTML=vGate();return}if(needConsent()){$('tabs').innerHTML='';$('app').innerHTML=vConsent();return}")
# a new PIN account waits for the consent before its profile is made
rep_p("async function createPendingProfile(){\n  if(!pendingProfile||!SESSION)return;",
      "async function createPendingProfile(){\n  if(!pendingProfile||!SESSION)return;if(CONSENT===undefined)await loadConsent();if(CONSENT===null){NET='ok';render();return}")
rep_p("case 'logout':pushUnsub().then(function(){return sb.auth.signOut()}).then(function(){authMode='pin';SESSION=null;MYPROFILE=null;",
      "case 'logout':pushUnsub().then(function(){return sb.auth.signOut()}).then(function(){authMode='pin';SESSION=null;MYPROFILE=null;CONSENT=undefined;")
rep_p("  case 'saveProfile':{","  case 'consentOk':saveConsent();return;\n  case 'delAcct':delAcctModal();return;\n  case 'delAcctGo':delAcctGo();return;\n  case 'saveProfile':{")
rep_p("'<h3>'+t('edit')+'</h3>'+profileForm(p)+\n   settingsCommon()+'</div>';","'<h3>'+t('edit')+'</h3>'+profileForm(p)+\n   settingsCommon()+delAcctCard()+'</div>';")
rep_p("  if(/add_uid/.test(m))return t('needUid');","""  if(/add_uid/.test(m))return t('needUid');
  if(/need_consent/.test(m))return t('csNeed');
  if(/del_banned/.test(m))return t('delBanned');
  if(/del_blocked/.test(m))return t('delBlocked');
  if(/del_last_admin/.test(m))return t('delLastAdmin');""")
rep_p("async function createPendingProfile(){",r"""async function loadConsent(){if(!sb||!SESSION)return;try{var cq=await sb.from('consents').select('*').eq('user_id',SESSION.user.id);CONSENT=cq.error?false:((cq.data||[])[0]||null)}catch(e){CONSENT=false}}
function needConsent(){return !!SESSION&&CONSENT===null}
function vConsent(){var ag=(CONSENT&&CONSENT.age)||'';return '<div class="gate"><div class="card st cs-card"><h2>🛡 '+t('csT')+'</h2><p class="small muted">'+t('csH')+'</p>'+
  '<label class="cs-opt"><input type="radio" name="cs_age" id="cs_adult" value="adult"'+(ag==='adult'?' checked':'')+'> <span><b>'+t('csAdult')+'</b></span></label>'+
  '<label class="cs-opt"><input type="radio" name="cs_age" id="cs_parent" value="parent"'+(ag==='parent'?' checked':'')+'> <span><b>'+t('csParent')+'</b><span class="tiny muted">'+t('csParentH')+'</span></span></label>'+
  '<label class="f">'+t('csPName')+'<input id="cs_pname" maxlength="60" autocomplete="off"></label>'+
  '<label class="cs-opt"><input type="checkbox" id="cs_read"> <span class="small">'+t('csRead').replace('{p}','<a href="privacy.html" target="_blank" rel="noopener">'+t('csPrivacy')+'</a>').replace('{t}','<a href="terms.html" target="_blank" rel="noopener">'+t('csTerms')+'</a>')+'</span></label>'+
  '<button class="btn" data-a="consentOk">✓ '+t('csGo')+'</button><button class="btn sec sm" data-a="logout">'+t('logout')+'</button></div></div>'}
async function saveConsent(){var a=document.querySelector('input[name=cs_age]:checked');if(!a){toast('⚠ '+t('csPick'));return}
  var pn=val('cs_pname');if(a.value==='parent'&&pn.length<2){toast('⚠ '+t('csPNameNeed'));return}
  if(!$('cs_read').checked){toast('⚠ '+t('csReadNeed'));return}
  var row={age:a.value,parent_name:a.value==='parent'?pn.slice(0,60):null,policy:'2026-12-12'};
  var r=CONSENT?await sb.from('consents').update(row).eq('user_id',SESSION.user.id):await sb.from('consents').insert(Object.assign({user_id:SESSION.user.id},row));
  if(r.error){toast('⚠ '+niceErr(r.error));return}
  CONSENT=Object.assign({user_id:SESSION.user.id},row);
  if(pendingProfile){await createPendingProfile();return}render()}
function delAcctCard(){return '<div class="card st del-acct"><b class="small">🗑 '+t('delT')+'</b><div class="tiny muted">'+t('delH')+'</div><button class="btn sm no" data-a="delAcct">'+t('delB')+'</button></div>'}
function delAcctModal(){modal('<h3>🗑 '+t('delT')+'</h3><p class="small">'+t('delWarn')+'</p><label class="f">'+t('delType')+'<input id="del_word" autocomplete="off" placeholder="DELETE"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn no" data-a="delAcctGo">'+t('delB')+'</button></div>')}
async function delAcctGo(){if(val('del_word').toUpperCase()!=='DELETE'){toast('⚠ '+t('delType'));return}
  var uid=SESSION.user.id,btn=document.querySelector('[data-a=delAcctGo]');if(btn)btn.disabled=true;
  try{var dirs=[['proofs',uid],['banners','finder/'+uid]];for(var i=0;i<dirs.length;i++){var l=await sb.storage.from(dirs[i][0]).list(dirs[i][1],{limit:100});var fs=(l&&l.data||[]).filter(function(f){return f&&f.name});if(fs.length)await sb.storage.from(dirs[i][0]).remove(fs.map(function(f){return dirs[i][1]+'/'+f.name}))}}catch(e){}
  try{await pushUnsub()}catch(e){}
  var r=await sb.rpc('delete_my_account');if(r.error){if(btn)btn.disabled=false;toast('⚠ '+niceErr(r.error));return}
  try{Object.keys(localStorage).filter(function(k){return /^jit_/.test(k)}).forEach(function(k){localStorage.removeItem(k)})}catch(e){}
  try{await sb.auth.signOut()}catch(e){}
  closeModal();authMode='pin';SESSION=null;MYPROFILE=null;CONSENT=undefined;S=fresh();view='home';render();toast('✓ '+t('delDone'))}
async function createPendingProfile(){""")
rep_p("wkT:['This week','এই সপ্তাহ'],","""wkT:['This week','এই সপ্তাহ'],csT:['Before you start','শুরু করার আগে'],csH:['Indian law asks us to check your age before we keep your data. Choose one (you can change it later in Profile).','ভারতের আইন অনুযায়ী আপনার ডেটা রাখার আগে বয়স জানা দরকার। একটি বেছে নিন।'],"""
 """csAdult:['I am 18 or older','আমার বয়স ১৮ বা তার বেশি'],csParent:['I am under 18 and my parent/guardian agrees','আমার বয়স ১৮-র কম, আমার বাবা-মা/অভিভাবক রাজি'],csParentH:['Show this screen to your parent/guardian: they agree that this app keeps your game name, UID and match results.',' এই স্ক্রিন বাবা-মা/অভিভাবককে দেখান: তাঁরা রাজি যে অ্যাপ আপনার গেম নাম, UID আর ম্যাচ রেজাল্ট রাখবে।'],"""
 """csPName:['Parent/guardian name (only if under 18)','বাবা-মা/অভিভাবকের নাম (১৮-র কম হলে)'],csRead:['I have read the {p} and {t}','আমি {p} আর {t} পড়েছি'],csPrivacy:['Privacy Policy','প্রাইভেসি পলিসি'],csTerms:['Terms','শর্তাবলি'],csGo:['Continue','চালিয়ে যান'],"""
 """csPick:['Choose your age group','বয়সের ঘর বেছে নিন'],csPNameNeed:['Write your parent/guardian’s name','বাবা-মা/অভিভাবকের নাম লিখুন'],csReadNeed:['Tick that you read the Privacy Policy','প্রাইভেসি পলিসি পড়েছেন টিক দিন'],csNeed:['Reload the app and accept the privacy step first.','অ্যাপ রিলোড করে আগে প্রাইভেসি ধাপ মেনে নিন।'],"""
 """delT:['Delete my account','আমার অ্যাকাউন্ট মুছুন'],delH:['Removes your login, profile, match history, team spot, chats and requests for ever.','আপনার লগইন, প্রোফাইল, ম্যাচ হিস্ট্রি, টিম, চ্যাট সব চিরতরে মুছে যাবে।'],delB:['Delete for ever','চিরতরে মুছুন'],"""
 """delWarn:['This cannot be undone. Your results disappear from leaderboards. YouTube/Instagram stay connected to Google/Meta: remove the app there too if you want.','এটা ফেরানো যাবে না। লিডারবোর্ড থেকে আপনার রেজাল্ট মুছে যাবে। Google/Meta-তে অ্যাপের অনুমতিও চাইলে সরিয়ে দিন।'],delType:['Type DELETE to confirm','নিশ্চিত করতে DELETE লিখুন'],delDone:['Your account was deleted','আপনার অ্যাকাউন্ট মুছে ফেলা হয়েছে'],"""
 """delBanned:['A banned account cannot be deleted here. Email the contact on the Privacy page.','ব্যান হওয়া অ্যাকাউন্ট এখান থেকে মোছা যায় না। প্রাইভেসি পেজের ইমেইলে লিখুন।'],delBlocked:['You can delete your account after your match block ends.','ম্যাচ ব্লক শেষ হলে অ্যাকাউন্ট মুছতে পারবেন।'],delLastAdmin:['You are the only admin: make someone else admin first.','আপনি একমাত্র অ্যাডমিন: আগে অন্য কাউকে অ্যাডমিন করুন।'],""")
rep_p(".yt-accadm{",".cs-card{max-width:520px;margin:0 auto}.cs-opt{display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid var(--line);border-radius:12px;cursor:pointer}.cs-opt input{width:auto;margin-top:4px}.cs-opt span{display:flex;flex-direction:column;gap:2px}.del-acct{border-color:#ff335544}\n.yt-accadm{")

# an older pull() that finishes late must not overwrite newer data (seen when the profile is saved right after the consent step)
_i=s.index("async function pull(){\n  if(!sb||!SESSION)return;");_j=s.index("MYPROFILE=byId(S.players",_i)
_body=s[_i:_j]
_body=_body.replace("async function pull(){\n  if(!sb||!SESSION)return;","async function pull(){\n  if(!sb||!SESSION)return;var seq=++PULLSEQ;",1)
_out='';_k=0
while True:
    _a=_body.find('await Promise.all(',_k)
    if _a<0: _out+=_body[_k:]; break
    _d=0;_e=_a+len('await Promise.all')
    while True:
        ch=_body[_e]
        if ch=='(': _d+=1
        elif ch==')':
            _d-=1
            if _d==0: break
        _e+=1
    assert _body[_e+1]==';'
    _out+=_body[_k:_e+2]+'if(seq!==PULLSEQ)return;'; _k=_e+2
assert _out.count('if(seq!==PULLSEQ)return;')==3
s=s[:_i]+_out+s[_j:]
rep_p("MYPROFILE=null,CONSENT=undefined,","MYPROFILE=null,CONSENT=undefined,PULLSEQ=0,")
rep_p("  await loadConsent();\n  S.me.pid","  await loadConsent();if(seq!==PULLSEQ)return;\n  S.me.pid")

open(OUT, 'w', encoding='utf-8').write(s)
print('written', OUT, len(s))
