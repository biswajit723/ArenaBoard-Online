/* ============ UID VERIFICATION · SEASON HALL OF FAME · SPONSORS ============ */
function vMark(p){return p&&p.verified?' <span class="vmark" title="Verified UID">✔</span>':''}

/* ---- UID verification (player) ---- */
function myUidCheck(){var p=me();return p?(S.uidChecks||[]).filter(function(c){return c.player_id===p.id})[0]:null}
function verifyCard(p){
  if(p.verified)return '<div class="card st" style="border-color:#22c55e"><b class="small">✅ '+t('vfDone')+'</b><div class="tiny muted">'+t('vfDoneNote')+'</div></div>';
  var c=myUidCheck();
  if(c&&c.status==='pending')return '<div class="card st"><b class="small">⏳ '+t('vfWait')+'</b><div class="tiny muted">UID '+esc(p.uid)+'</div></div>';
  return '<div class="card st"><b class="small">🪪 '+t('vfTitle')+'</b>'+(c&&c.status==='rejected'?'<div class="tiny" style="color:#ff8a8a">✕ '+t('vfRejected')+(c.note?': '+esc(c.note):'')+'</div>':'')+
   '<div class="tiny muted" style="white-space:pre-line">'+t('vfHow',{u:esc(p.uid)})+'</div>'+
   '<input type="file" id="vf_file" accept="image/*" style="padding:8px">'+
   '<button class="btn sm" data-a="vfSend">📤 '+t('vfSend')+'</button></div>'}
function shrinkImage(file,max){return new Promise(function(res,rej){var img=new Image(),u=URL.createObjectURL(file);
  img.onload=function(){var k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error('image'))},'image/jpeg',0.85)};
  img.onerror=function(){rej(new Error(t('vfBadImg')))};img.src=u})}
async function vfSend(){var f=$('vf_file')&&$('vf_file').files[0];if(!f){toast('⚠ '+t('vfPick'));return}
  if(!/^image\//.test(f.type)){toast('⚠ '+t('vfBadImg'));return}
  return run(async function(){var blob=await shrinkImage(f,1280),path=S.me.pid+'/'+Date.now()+'.jpg';
    var up=await sb.storage.from('proofs').upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;
    await rpc('request_uid_check',{p_path:path})},'✓ '+t('vfSent'))}

/* ---- UID verification (admin) ---- */
var PROOF_URL={};
function loadProofs(){document.querySelectorAll('img[data-proof]').forEach(function(im){var p=im.getAttribute('data-proof');
  if(PROOF_URL[p]){im.src=PROOF_URL[p];return}
  sb.storage.from('proofs').createSignedUrl(p,3600).then(function(r){if(r&&r.data&&r.data.signedUrl){PROOF_URL[p]=r.data.signedUrl;im.src=r.data.signedUrl}})})}
function uidChecksCard(){var pend=(S.uidChecks||[]).filter(function(c){return c.status==='pending'&&P(c.player_id)});setTimeout(loadProofs,0);
  var nv=S.players.filter(function(p){return p.verified}).length;
  return '<h2>🪪 '+t('vfAdmin')+(pend.length?' <span class="tag t-r">'+pend.length+'</span>':'')+'</h2><div class="card st"><div class="tiny muted">'+t('vfAdminNote',{n:nv})+'</div>'+
   (pend.length?pend.map(function(c){var q=P(c.player_id);return '<div class="card st" style="padding:10px"><div class="row between"><b>'+esc(q.ign)+'</b><span class="tag t-acc mono" style="font-size:15px">UID '+esc(q.uid)+'</span></div>'+
     '<img data-proof="'+esc(c.image_path)+'" alt="screenshot" style="width:100%;max-height:420px;object-fit:contain;background:#000;border-radius:10px;min-height:120px">'+
     '<div class="tiny muted">'+t('vfCheck')+'</div><select id="vfr_'+q.id+'"><option value="">'+t('vfReason')+'</option><option>'+t('vfR1')+'</option><option>'+t('vfR2')+'</option><option>'+t('vfR3')+'</option></select>'+
     '<div class="grid2"><button class="btn no sm" data-a="vfReview" data-k="0" data-id="'+q.id+'">✕ '+t('reject')+'</button><button class="btn sm" data-a="vfReview" data-k="1" data-id="'+q.id+'">✔ '+t('vfApprove')+'</button></div></div>'}).join(''):'<div class="tiny muted">'+t('vfNone')+'</div>')+'</div>'}

/* ---- Season Hall of Fame ---- */
function seasonStats(season){var ps={},tsx={},mv={},nm=0,who={};
  S.matches.forEach(function(m){if(m.status!=='completed'||!m.results.length||(m.season||1)!==season)return;nm++;
    m.results.forEach(function(r){var e=byId(m.entries,r.eid);if(!e)return;entryPlayers(e).forEach(function(id){var s=ps[id]=ps[id]||{pts:0,kills:0,booyah:0,m:0};s.m++;s.pts+=r.pts;s.kills+=e.k==='p'?r.kills:((r.mk&&r.mk[id])||0);if(r.pos===1)s.booyah++;who[id]=1});
      if(e.k==='t'){var q=tsx[e.ref]=tsx[e.ref]||{pts:0,booyah:0};q.pts+=r.pts;if(r.pos===1)q.booyah++}});
    var x=mvpOf(m);if(x)mv[x.pid]=(mv[x.pid]||0)+1});
  function best(o,f,tie){return Object.keys(o).filter(function(id){var p=P(id);return p&&p.role!=='admin'&&!p.banned}).sort(function(a,b){return (f(o[b])-f(o[a]))||((tie?tie(o[b])-tie(o[a]):0))})}
  var top=best(ps,function(s){return s.pts},function(s){return s.booyah*1000+s.kills}).slice(0,3).map(function(id){return {ign:P(id).ign,pts:ps[id].pts,booyah:ps[id].booyah,kills:ps[id].kills}});
  var fr=best(ps,function(s){return s.kills})[0],mvp=Object.keys(mv).filter(function(id){return P(id)}).sort(function(a,b){return mv[b]-mv[a]})[0];
  var tm=Object.keys(tsx).filter(function(id){return TM(id)}).sort(function(a,b){return (tsx[b].pts-tsx[a].pts)||(tsx[b].booyah-tsx[a].booyah)})[0];
  return {season:season,top:top,fragger:fr&&ps[fr].kills?{ign:P(fr).ign,kills:ps[fr].kills}:null,mvp:mvp?{ign:P(mvp).ign,n:mv[mvp]}:null,
    team:tm?{name:TM(tm).name+' ['+TM(tm).tag+']',pts:tsx[tm].pts}:null,players:Object.keys(who).length,matches:nm}}
function hofHtml(){var list=(S.archive||[]).slice().reverse(),cur=seasonStats(S.settings.season),medal=['🥇','🥈','🥉'];
  var live='<div class="card st" style="border-color:var(--acc)"><b>⏳ '+t('season')+' '+S.settings.season+' — '+t('hofLive')+'</b>'+
    (cur.top.length?cur.top.map(function(x,i){return '<div class="lr" style="padding:6px 0"><span style="font-size:20px">'+medal[i]+'</span><div class="grow small"><b>'+esc(x.ign)+'</b></div><b>'+x.pts+' pts</b></div>'}).join(''):'<div class="tiny muted">'+t('bEmpty')+'</div>')+'<div class="tiny muted">'+t('hofHow')+'</div></div>';
  return live+(list.length?list.map(function(a){var h=a.hof;
    if(!h)return '<div class="card st"><b>🏛 '+t('season')+' '+a.season+'</b><div class="small">🥇 '+esc((a.top||[]).join(', '))+'</div></div>';
    return '<div class="card st hof"><div class="row between"><b style="font-size:17px">🏛 '+t('season')+' '+h.season+'</b><span class="tiny muted">'+(a.ts?esc(fmtTime(a.ts)):'')+'</span></div>'+
      (h.top||[]).map(function(x,i){return '<div class="lr" style="padding:7px 0"><span style="font-size:24px">'+medal[i]+'</span><div class="grow"><b>'+esc(x.ign)+'</b><div class="tiny muted">'+x.booyah+' 🏆 · '+x.kills+' 🎯</div></div><b class="disp" style="font-size:20px">'+x.pts+'</b></div>'}).join('')+
      '<div class="grid3">'+(h.fragger?'<div class="stat"><span class="tiny muted">🎯 '+t('fraggers')+'</span><b class="small">'+esc(h.fragger.ign)+'</b><span class="tiny">'+h.fragger.kills+' kills</span></div>':'')+
      (h.mvp?'<div class="stat"><span class="tiny muted">⭐ MVP</span><b class="small">'+esc(h.mvp.ign)+'</b><span class="tiny">×'+h.mvp.n+'</span></div>':'')+
      (h.team?'<div class="stat"><span class="tiny muted">🛡 '+t('teams')+'</span><b class="small">'+esc(h.team.name)+'</b><span class="tiny">'+h.team.pts+' pts</span></div>':'')+'</div>'+
      '<div class="tiny muted">'+h.players+' '+t('playersN')+' · '+h.matches+' '+t('matchesN')+'</div></div>'}).join(''):'<div class="card empty">'+t('hofNone')+'</div>')}
function seasonPromo(h){var L=siteLink(),medal=['🥇','🥈','🥉'],c={};
  c.badge='HALL OF FAME';c.title='Season '+h.season+' Champions';
  c.rows=(h.top||[]).map(function(x,i){return [medal[i],['#1','#2','#3'][i]+' · '+x.pts+' pts · '+x.booyah+' Booyah',x.ign.slice(0,18)]}).concat(h.fragger?[['🎯','Top fragger · '+h.fragger.kills+' kills',h.fragger.ign]]:[]).concat(h.mvp?[['⭐','Most MVPs · ×'+h.mvp.n,h.mvp.ign]]:[]).concat(h.team?[['🛡','Best team',h.team.name]]:[]);
  c.box='SEASON '+(h.season+1)+' STARTS NOW';c.cta='Play free 👉 '+L.replace(/^https?:\/\//,'');
  var lines=(h.top||[]).map(function(x,i){return medal[i]+' '+x.ign+' — '+x.pts+' pts'});
  c.ig='🏛 SEASON '+h.season+' HALL OF FAME 🏛\n\n'+lines.join('\n')+(h.fragger?'\n🎯 Top fragger: '+h.fragger.ign+' ('+h.fragger.kills+' kills)':'')+(h.mvp?'\n⭐ Most MVPs: '+h.mvp.ign:'')+(h.team?'\n🛡 Best team: '+h.team.name:'')+
    '\n\n'+h.players+' players · '+h.matches+' matches. GG to everyone! 🔥\nSeason '+(h.season+1)+' starts now — free entry, link in bio\n\n'+tags();
  c.yt='🏛 Season '+h.season+' Hall of Fame on '+brandName()+'\n'+lines.join('\n')+(h.fragger?'\n🎯 Top fragger: '+h.fragger.ign:'')+'\nSeason '+(h.season+1)+' starts now 👉 '+L;
  c.wa='*🏛 Season '+h.season+' Hall of Fame*\n'+lines.join('\n')+(h.fragger?'\n🎯 '+h.fragger.ign+' — '+h.fragger.kills+' kills':'')+(h.mvp?'\n⭐ MVP: '+h.mvp.ign:'')+'\n\n🔥 Season '+(h.season+1)+' starts now: '+L;
  return c}

/* ---- Sponsors & prizes ---- */
var PRIZE_F='pending';
function sponsorStats(sp){var nm=String(sp.name).trim().toLowerCase(),ms=S.matches.filter(function(m){return String(m.sponsor||'').trim().toLowerCase()===nm}),who={};
  ms.forEach(function(m){m.entries.forEach(function(e){entryPlayers(e).forEach(function(id){who[id]=1})})});
  var pz=(S.prizes||[]).filter(function(x){return x.sponsor_id===sp.id});
  return {matches:ms.length,reach:Object.keys(who).length,given:pz.filter(function(x){return x.status==='given'}).length,pending:pz.filter(function(x){return x.status!=='given'}).length,prizes:pz}}
function prizeFor(x){var m=x.match_id?M(x.match_id):null,tr=x.tournament_id?TR(x.tournament_id):null;return m?m.title:tr?'🏆 '+tr.name:''}
function prizeWinner(x){var p=x.winner_id?P(x.winner_id):null;return p?p.ign:(x.winner_text||'—')}
function vSponsorsAdmin(){var sps=(S.sponsors||[]).slice().sort(function(a,b){return String(a.name).localeCompare(b.name)}),pz=(S.prizes||[]).slice().sort(function(a,b){return new Date(b.created_at)-new Date(a.created_at)});
  var given=pz.filter(function(x){return x.status==='given'}).length;
  var events=S.matches.slice().sort(function(a,b){return b.start-a.start}).slice(0,40).map(function(m){return '<option value="m:'+m.id+'">'+esc(m.title)+' · '+esc(fmtTime(m.start))+'</option>'}).join('')+S.tourneys.slice().reverse().map(function(tr){return '<option value="t:'+tr.id+'">🏆 '+esc(tr.name)+'</option>'}).join('');
  var list=pz.filter(function(x){return PRIZE_F==='all'||(PRIZE_F==='given'?x.status==='given':x.status!=='given')});
  return '<div class="stack">'+hdr('🤝 '+t('sponsorsT'))+
   '<div class="grid4"><div class="stat"><span class="tiny muted">'+t('spCount')+'</span><b>'+sps.length+'</b></div><div class="stat"><span class="tiny muted">'+t('pzAll')+'</span><b>'+pz.length+'</b></div><div class="stat"><span class="tiny muted">'+t('pzGiven')+'</span><b style="color:#22c55e">'+given+'</b></div><div class="stat"><span class="tiny muted">'+t('pzPending')+'</span><b style="color:#ffb020">'+(pz.length-given)+'</b></div></div>'+
   '<h2>🎁 '+t('pzTitle')+'</h2><div class="seg">'+[['pending',t('pzPending')],['given',t('pzGiven')],['all',t('all')]].map(function(x){return '<button class="'+(PRIZE_F===x[0]?'on':'')+'" data-a="pzF" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'+
   (list.length?list.map(function(x){var sp=byId(S.sponsors||[],x.sponsor_id);return '<div class="card st" style="padding:10px"><div class="row between"><b>'+esc(x.title)+(x.value?' <span class="tag">'+esc(x.value)+'</span>':'')+'</b>'+(x.status==='given'?'<span class="tag t-g">✓ '+t('pzGivenOne')+'</span>':'<span class="tag" style="background:#ffb02022;color:#ffb020">⏳ '+t('pzPendingOne')+'</span>')+'</div>'+
     '<div class="tiny muted">🏅 '+esc(prizeWinner(x))+(prizeFor(x)?' · 🎮 '+esc(prizeFor(x)):'')+(sp?' · 🤝 '+esc(sp.name):'')+(x.given_at?' · '+esc(fmtTime(new Date(x.given_at).getTime())):'')+'</div>'+(x.note?'<div class="tiny">“'+esc(x.note)+'”</div>':'')+
     '<div class="grid2">'+(x.status==='given'?'<button class="btn sec sm" data-a="pzUndo" data-id="'+x.id+'">↩ '+t('pzUndo')+'</button>':'<button class="btn sm" data-a="pzGive" data-id="'+x.id+'">✓ '+t('pzMark')+'</button>')+'<button class="btn no sm" data-a="pzDel" data-id="'+x.id+'">🗑</button></div></div>'}).join(''):'<div class="card empty">—</div>')+
   '<div class="card st"><b class="small">➕ '+t('pzAdd')+'</b><div class="grid2"><label class="f">'+t('pzName')+'<input id="pz_t" maxlength="80" placeholder="'+t('pzNamePh')+'"></label><label class="f">'+t('pzValue')+'<input id="pz_v" maxlength="40" placeholder="₹500 / T-shirt"></label></div>'+
   '<label class="f">'+t('spOne')+'<select id="pz_s"><option value="">—</option>'+sps.map(function(s){return '<option value="'+s.id+'">'+esc(s.name)+'</option>'}).join('')+'</select></label>'+
   '<label class="f">'+t('pzEvent')+'<select id="pz_e"><option value="">—</option>'+events+'</select></label>'+
   '<label class="f">'+t('pzWinner')+'<input id="pz_w" list="pzPl" maxlength="60" placeholder="'+t('pzWinnerPh')+'"><datalist id="pzPl">'+S.players.filter(function(p){return p.role!=='admin'}).map(function(p){return '<option value="'+esc(p.ign)+'">UID '+esc(p.uid)+'</option>'}).join('')+'</datalist></label>'+
   '<input id="pz_n" maxlength="200" placeholder="'+t('pzNote')+'"><button class="btn" data-a="pzSave">💾 '+t('save')+'</button></div>'+
   '<h2>🤝 '+t('spList')+'</h2>'+(sps.length?sps.map(function(s){var st=sponsorStats(s);return '<div class="card st"><div class="row between"><b>'+esc(s.name)+'</b>'+(s.public?'<span class="tag t-g">👁 '+t('spPublic')+'</span>':'<span class="tag">🔒 '+t('spHidden')+'</span>')+'</div>'+
     (s.link?'<a class="tiny" href="'+esc(s.link)+'" target="_blank" rel="noopener">'+esc(s.link)+'</a>':'')+(s.contact?'<div class="tiny">📞 '+esc(s.contact)+'</div>':'')+(s.note?'<div class="tiny muted">'+esc(s.note)+'</div>':'')+
     '<div class="tiny">🎮 '+st.matches+' '+t('matchesN')+' · 👥 '+st.reach+' '+t('playersN')+' · 🎁 '+st.given+' '+t('pzGivenOne')+' / '+st.pending+' '+t('pzPendingOne')+'</div>'+
     '<div class="grid2"><button class="btn sec sm" data-a="spReport" data-id="'+s.id+'">📤 '+t('spReport')+'</button><button class="btn no sm" data-a="spDel" data-id="'+s.id+'">🗑</button></div></div>'}).join(''):'<div class="card empty">'+t('spNone')+'</div>')+
   '<div class="card st"><b class="small">➕ '+t('spAdd')+'</b><label class="f">'+t('spName')+'<input id="sp_n" maxlength="60"></label><label class="f">'+t('spLink')+'<input id="sp_l" maxlength="200" placeholder="https://instagram.com/…"></label>'+
   '<label class="f">'+t('spContact')+'<input id="sp_c" maxlength="80" placeholder="'+t('spContactPh')+'"></label><input id="sp_x" maxlength="300" placeholder="'+t('spNote')+'">'+
   '<label class="row small b"><input type="checkbox" id="sp_p" style="width:auto" checked> '+t('spShow')+'</label><button class="btn" data-a="spSave">💾 '+t('save')+'</button><div class="tiny muted">'+t('spTip')+'</div></div></div>'}
function sponsorReport(sp){var st=sponsorStats(sp),d=new Date().toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
  return '🤝 '+sp.name+' × '+brandName()+' — Sponsor report\n📅 '+d+'\n\n🎮 Matches sponsored: '+st.matches+'\n👥 Players reached: '+st.reach+'\n🎁 Prizes: '+st.given+' given, '+st.pending+' pending\n'+
    st.prizes.map(function(x){return '• '+x.title+(x.value?' ('+x.value+')':'')+' → '+prizeWinner(x)+(x.status==='given'?' ✅':' ⏳')}).join('\n')+'\n\nThank you for supporting free esports! 🔥\n'+siteLink()}
function sponsorRow(){var l=(S.sponsorList||[]);if(!l.length)return '';
  return '<div class="card st" style="padding:10px"><div class="tiny muted b">⭐ '+t('spThanks')+'</div><div class="row wrap" style="gap:6px">'+l.map(function(s){var u=safeUrl(s.link);return u?'<a class="chip" href="'+esc(u)+'" target="_blank" rel="noopener" style="text-decoration:none">'+esc(s.name)+'</a>':'<span class="chip">'+esc(s.name)+'</span>'}).join('')+'</div></div>'}
function myPrizesCard(){var p=me();if(!p)return '';var l=(S.prizes||[]).filter(function(x){return x.winner_id===p.id});if(!l.length)return '';
  return '<h3>🎁 '+t('pzMine')+'</h3><div class="card" style="padding:4px 12px">'+l.map(function(x){var sp=byId(S.sponsors||[],x.sponsor_id);return '<div class="lr"><div class="grow small"><b>'+esc(x.title)+'</b>'+(x.value?' · '+esc(x.value):'')+'<div class="tiny muted">'+esc(prizeFor(x))+(sp?' · 🤝 '+esc(sp.name):'')+'</div></div>'+(x.status==='given'?'<span class="tag t-g">✓ '+t('pzGivenOne')+'</span>':'<span class="tag">⏳ '+t('pzPendingOne')+'</span>')+'</div>'}).join('')+'</div>'}
