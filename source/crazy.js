/* ============ CRAZY: hype, XP & missions, live center, community ============ */
var AVATARS=['🐯','🦁','🐺','🦅','🐉','💀','👑','🔥','⚡','🎯','🥷','🤖','👻','🦂','🐍','🦈','🐼','😈'];
var FRAMES=[[1,'',''],[5,'#CD7F32','Bronze'],[10,'#C0C0C0','Silver'],[15,'#FFD700','Gold'],[20,'#7DF9FF','Diamond'],[30,'#FF4500','Inferno']];
function istDay(ts){return new Date((ts||now())+5.5*36e5).toISOString().slice(0,10)}
function weekStart(){var d=new Date(now()+5.5*36e5);var wd=(d.getUTCDay()+6)%7;d.setUTCHours(0,0,0,0);return d.getTime()-wd*864e5-5.5*36e5}
function myCheckins(pid){return (S.checkins||[]).filter(function(c){return c.pid===pid})}
function streakOf(pid){var days={};myCheckins(pid).forEach(function(c){days[c.day]=1});var n=0,t=now();if(!days[istDay(t)])t-=864e5;while(days[istDay(t)]){n++;t-=864e5}return n}
function mvpOf(m){var c={};(S.votes||[]).forEach(function(v){if(v.matchId===m.id)c[v.target]=(c[v.target]||0)+1});var best=null,bn=0;Object.keys(c).forEach(function(k){if(c[k]>bn){bn=c[k];best=k}});return best?{pid:best,votes:bn}:null}
function mvpCount(pid){var n=0;S.matches.forEach(function(m){if(m.status==='completed'){var x=mvpOf(m);if(x&&x.pid===pid)n++}});return n}
function weekProgress(pid,from,to){var s=pst(pid),r={m:0,k:0,top3:0,ci:0};
  s.hist.forEach(function(h){var m=M(h.m);if(!m||m.start<from||m.start>=to)return;r.m++;r.k+=h.k;if(h.pos<=3)r.top3++});
  myCheckins(pid).forEach(function(c){var t=Date.parse(c.day+'T00:00:00+05:30');if(t>=from&&t<to)r.ci++});return r}
function missionsFor(pid){var ws=weekStart(),p=weekProgress(pid,ws,ws+7*864e5);
  return [{k:'m_play',cur:p.m,goal:3,xp:50},{k:'m_kills',cur:p.k,goal:10,xp:50},{k:'m_top3',cur:p.top3,goal:1,xp:50},{k:'m_check',cur:p.ci,goal:5,xp:50}]}
function pastMissionXP(pid){var first=Infinity;pst(pid).hist.forEach(function(h){var m=M(h.m);if(m)first=Math.min(first,m.start)});myCheckins(pid).forEach(function(c){first=Math.min(first,Date.parse(c.day+'T00:00:00+05:30'))});
  if(first===Infinity)return 0;var xp=0,ws=weekStart();for(var w=ws;w+7*864e5>first;w-=7*864e5){var p=weekProgress(pid,w,w+7*864e5);xp+=(p.m>=3?50:0)+(p.k>=10?50:0)+(p.top3>=1?50:0)+(p.ci>=5?50:0)}return xp}
function xpOf(pid){var s=pst(pid);return s.m*20+s.kills*5+s.booyah*50+s.top3*15+myCheckins(pid).length*10+mvpCount(pid)*40+pastMissionXP(pid)}
function levelOf(xp){var lv=Math.floor(Math.sqrt(xp/40))+1,cur=Math.pow(lv-1,2)*40,nx=Math.pow(lv,2)*40;return {lv:lv,prog:(xp-cur)/(nx-cur),next:nx-xp}}
function frameOf(lv){var f=FRAMES[0];FRAMES.forEach(function(x){if(lv>=x[0])f=x});return f}
function avHtml(p,size){if(!p)return '<div class="av">?</div>';var lv=levelOf(xpOf(p.id)).lv,f=frameOf(lv),sz=size||36;
  return '<div class="av" style="width:'+sz+'px;height:'+sz+'px;font-size:'+Math.round(sz*.5)+'px;'+(f[1]?'box-shadow:0 0 0 2px '+f[1]+',0 0 12px '+f[1]+'66;':'')+'">'+esc(p.avatar||p.ign.charAt(0).toUpperCase())+'</div>'}

/* ---- confetti + sound ---- */
function confetti(n){try{var c=document.createElement('canvas');c.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90';document.body.appendChild(c);
  var w=c.width=innerWidth,h=c.height=innerHeight,x=c.getContext('2d'),cols=['#FF7A1A','#FFB020','#2BD67B','#5AA9FF','#B57CFF','#FF5A5F','#fff'],P=[];
  for(var i=0;i<(n||160);i++)P.push({x:w/2+(Math.random()-.5)*w*.3,y:h*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*14-4,r:4+Math.random()*5,c:cols[i%cols.length],a:Math.random()*6,s:(Math.random()-.5)*.3});
  var t0=performance.now();(function f(t){x.clearRect(0,0,w,h);P.forEach(function(p){p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.vx*=.99;p.a+=p.s;x.save();x.translate(p.x,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r/2,-p.r/2,p.r,p.r*.6);x.restore()});
    if(t-t0<2800)requestAnimationFrame(f);else c.remove()})(t0)}catch(e){}}
function fanfare(){try{var A=window.AudioContext||window.webkitAudioContext;if(!A)return;var a=new A(),t=a.currentTime;[523,659,784,1047,784,1047].forEach(function(f,i){var o=a.createOscillator(),g=a.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.0001,t+i*.12);g.gain.exponentialRampToValueAtTime(.12,t+i*.12+.02);g.gain.exponentialRampToValueAtTime(.0001,t+i*.12+.22);o.connect(g);g.connect(a.destination);o.start(t+i*.12);o.stop(t+i*.12+.25)})}catch(e){}}
function celebrateCheck(){var p=me();if(!p||isAdmin())return;PREF.celebrated=PREF.celebrated||{};
  S.matches.forEach(function(m){if(m.status!=='completed'||PREF.celebrated[m.id])return;var e=inMatch(m,p.id);if(!e)return;var r=m.results.filter(function(x){return x.eid===e.id})[0];
    PREF.celebrated[m.id]=1;savePref();if(r&&r.pos===1&&now()-m.start<3*864e5){setTimeout(function(){confetti(220);fanfare();toast('🏆 BOOYAH! '+m.title)},300)}})}

/* ---- share images ---- */
function cardCanvas(title,sub,stats,foot){var c=document.createElement('canvas');c.width=1080;c.height=1350;var x=c.getContext('2d');
  var g=x.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#2A1208');g.addColorStop(.45,'#B33A0B');g.addColorStop(1,'#0E1117');x.fillStyle=g;x.fillRect(0,0,1080,1350);
  x.fillStyle='rgba(255,255,255,.06)';for(var i=0;i<14;i++){x.beginPath();x.arc(Math.random()*1080,Math.random()*1350,40+Math.random()*160,0,7);x.fill()}
  x.fillStyle='#FFB020';x.font='bold 44px Rajdhani, Inter, sans-serif';x.fillText(brandName().toUpperCase(),80,120);
  x.fillStyle='#fff';x.font='bold 112px Rajdhani, Inter, sans-serif';wrapText(x,title,80,300,920,116);
  x.fillStyle='rgba(255,255,255,.85)';x.font='600 46px Inter, sans-serif';x.fillText(sub,80,520);
  stats.forEach(function(s,i){var col=i%2,row=Math.floor(i/2),bx=80+col*470,by=600+row*200;x.fillStyle='rgba(0,0,0,.35)';roundRect(x,bx,by,440,170,28);x.fill();
    x.fillStyle='rgba(255,255,255,.7)';x.font='600 34px Inter, sans-serif';x.fillText(s[0],bx+32,by+58);x.fillStyle='#fff';x.font='bold 76px Rajdhani, Inter, sans-serif';x.fillText(String(s[1]),bx+32,by+140)});
  x.fillStyle='rgba(255,255,255,.8)';x.font='600 36px Inter, sans-serif';x.fillText(foot||'',80,1270);return c}
function wrapText(x,t,X,Y,maxW,lh){var w=String(t).split(' '),line='',y=Y;for(var i=0;i<w.length;i++){var test=line+w[i]+' ';if(x.measureText(test).width>maxW&&line){x.fillText(line,X,y);line=w[i]+' ';y+=lh}else line=test}x.fillText(line,X,y)}
function roundRect(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function shareCanvas(c,name){var url=c.toDataURL('image/png'),bin=atob(url.split(',')[1]),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
  var blob=new Blob([arr],{type:'image/png'}),file;try{file=new File([blob],name,{type:'image/png'})}catch(e){}
  if(file&&navigator.canShare&&navigator.canShare({files:[file]})){navigator.share({files:[file],title:brandName()}).catch(function(){});return}
  try{var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},500)}catch(e){}
  modal('<h2>📸 '+esc(name)+'</h2><img src="'+url+'" style="width:100%;border-radius:14px" alt=""><p class="small muted">'+t('longPress')+'</p><button class="btn sec" data-a="mclose">'+t('close')+'</button>')}
function sharePlayerCard(){var p=me();if(!p)return;derive();var s=pst(p.id),lv=levelOf(xpOf(p.id));
  shareCanvas(cardCanvas(p.ign,tierOf(s.pts).name+' · Lv '+lv.lv+(frameOf(lv.lv)[2]?' · '+frameOf(lv.lv)[2]+' frame':''),[['Rating',s.rating],['Season pts',s.pts],['Kills',s.kills],['Booyah',s.booyah],['Matches',s.m],['MVP',mvpCount(p.id)]],'UID '+p.uid),'player-'+p.ign.replace(/\W+/g,'')+'.png')}
function shareMatchPoster(m){var top=m.results.slice().sort(function(a,b){return a.pos-b.pos}).slice(0,3);var mv=mvpOf(m);
  var stats=top.map(function(r){var e=byId(m.entries,r.eid);return ['#'+r.pos+' · '+r.kills+' kills',(e?entryName(e):'?').slice(0,14)]});if(mv){var mp=P(mv.pid);stats.push(['MVP',mp?mp.ign.slice(0,14):'?'])}
  shareCanvas(cardCanvas('🏆 '+(top[0]?entryName(byId(m.entries,top[0].eid)||{k:'p',ref:''}):''),m.title,stats,fmtTime(m.start)),'result-'+m.id.slice(0,6)+'.png')}

/* ---- home widgets ---- */
function xpWidgets(p){var xp=xpOf(p.id),lv=levelOf(xp),f=frameOf(lv.lv),done=myCheckins(p.id).some(function(c){return c.day===istDay()}),st=streakOf(p.id);
  var ms=missionsFor(p.id);
  return '<div class="grid2"><div class="card st"><div class="row between"><b class="small">⭐ '+t('level')+' '+lv.lv+'</b><span class="tiny muted">'+xp+' XP</span></div><div class="bar"><i style="width:'+Math.round(lv.prog*100)+'%"></i></div><div class="tiny muted">'+lv.next+' XP '+t('toNext')+(f[2]?' · '+f[2]+' frame':'')+'</div></div>'+
   '<div class="card st"><div class="row between"><b class="small">🔥 '+st+' '+t('dayStreak')+'</b></div><button class="btn sm'+(done?' sec':'')+'" data-a="checkin" '+(done?'disabled':'')+'>'+(done?'✓ '+t('checkedIn'):t('checkIn')+' +10 XP')+'</button></div></div>'+
   '<div class="card st"><div class="row between"><b class="small">🎯 '+t('missions')+'</b><span class="tiny muted">'+t('resetsMon')+'</span></div>'+ms.map(function(x){var ok=x.cur>=x.goal;return '<div><div class="row between small"><span>'+(ok?'✅ ':'')+t(x.k,{n:x.goal})+'</span><span class="tiny muted">'+Math.min(x.cur,x.goal)+'/'+x.goal+' · +'+x.xp+' XP</span></div><div class="bar"><i style="width:'+Math.min(100,Math.round(x.cur/x.goal*100))+'%'+(ok?';background:var(--green)':'')+'"></i></div></div>'}).join('')+'</div>';
}

/* ---- match modal extras ---- */
function liveTable(m){if(m.status==='completed'||!m.live||!m.live.length)return '';
  return '<div class="card st" style="border-color:var(--red)"><div class="row between"><b class="small"><span class="live" style="color:var(--red)">●</span> '+t('liveStandings')+'</b><span class="tiny muted">'+t('provisional')+'</span></div><table class="rt"><tr><th>#</th><th></th><th>'+t('kills')+'</th><th>'+t('pts')+'</th></tr>'+
   m.live.slice().sort(function(a,b){return a.pos-b.pos}).map(function(r){var e=byId(m.entries,r.eid);return '<tr><td>'+r.pos+'</td><td>'+esc(e?entryName(e):'?')+'</td><td>'+r.kills+'</td><td><b>'+r.pts+'</b></td></tr>'}).join('')+'</table></div>'}
function mvpBlock(m){if(m.status!=='completed')return '';var mv=mvpOf(m),p=me(),html='';
  if(mv){var mp=P(mv.pid);html+='<div class="card row" style="background:var(--purpleBg)">'+avHtml(mp,40)+'<div class="grow"><div class="tiny muted b">⭐ MVP</div><b>'+esc(mp?mp.ign:'?')+'</b><div class="tiny muted">'+mv.votes+' '+t('votes')+'</div></div></div>'}
  if(p&&inMatch(m,p.id)&&!(S.votes||[]).some(function(v){return v.matchId===m.id&&v.voter===p.id})){var opts=[];m.entries.forEach(function(e){entryPlayers(e).forEach(function(pid){if(pid!==p.id){var x=P(pid);if(x)opts.push('<option value="'+pid+'">'+esc(x.ign)+'</option>')}})});
    if(opts.length)html+='<div class="row"><select id="mvp_t" class="grow">'+opts.join('')+'</select><button class="btn sm" data-a="voteMvp" data-id="'+m.id+'">⭐ '+t('voteMvp')+'</button></div>'}
  return html}
function captainInMatch(m){var p=me();return p&&m.entries.some(function(e){return e.k==='t'&&TM(e.ref)&&TM(e.ref).captain===p.id})}
function chatBlock(m){var p=me();if(!(isAdmin()||(p&&inMatch(m,p.id))))return '';
  return '<h3>💬 '+t('lobbyChat')+'</h3><div class="card" style="padding:8px 12px;max-height:240px;overflow:auto" id="chatBox"><div class="tiny muted">…</div></div>'+
   '<div class="row"><input id="chatIn" maxlength="300" placeholder="'+t('saySomething')+'" class="grow"><button class="btn sm" data-a="chatSend" data-id="'+m.id+'">➤</button></div>'}
var chatCache={};
async function loadChat(mid){if(!sb)return;try{var r=await sb.from('chat').select('*').eq('match_id',mid).range(0,199);if(r.error)throw r.error;chatCache[mid]=(r.data||[]).sort(function(a,b){return ts(a.created_at)-ts(b.created_at)});paintChat(mid)}catch(e){var b=$('chatBox');if(b)b.innerHTML='<div class="tiny muted">'+esc(t('needUpdate'))+'</div>'}}
function paintChat(mid){var b=$('chatBox');if(!b||openMatchId!==mid)return;var msgs=chatCache[mid]||[];
  b.innerHTML=msgs.length?msgs.slice(-80).map(function(c){var p=P(c.player_id),mine=c.player_id===S.me.pid;return '<div class="lr" style="padding:6px 0;align-items:flex-start">'+avHtml(p,26)+'<div class="grow"><span class="tiny b" style="color:'+(p&&p.role==='admin'?'var(--acc)':'var(--muted)')+'">'+esc(p?p.ign:'?')+(p&&p.role==='admin'?' 🛠':'')+'</span> <span class="tiny muted">'+new Date(ts(c.created_at)).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})+'</span><div class="small" style="word-break:break-word">'+esc(c.text)+'</div></div>'+((isAdmin()||mine)?'<button class="btn sm sec" style="min-height:24px;padding:0 6px" data-a="chatDel" data-id="'+c.id+'" data-m="'+mid+'">✕</button>':'')+'</div>'}).join(''):'<div class="tiny muted">'+t('noChat')+'</div>';
  b.scrollTop=b.scrollHeight}

/* ---- bracket ---- */
function bracketHtml(tr){if(!tr.stages.length)return '';var champ=tourneyChampion(tr);
  return '<div style="overflow-x:auto"><div class="row" style="align-items:stretch;gap:10px;min-width:max-content">'+tr.stages.map(function(st,si){var rows=tourneyStandings(tr,si),last=si===tr.stages.length-1;
    return (si?'<div style="display:flex;align-items:center;color:var(--acc);font-size:22px">➜</div>':'')+'<div class="card st" style="min-width:170px;padding:10px"><b class="small">'+esc(st.name)+'</b>'+rows.map(function(r,i){var q=!last?i<st.qualify:(champ&&i===0);
      return '<div class="small" style="padding:4px 8px;border-radius:8px;'+(q?'background:var(--greenBg);color:var(--green);font-weight:800':'color:var(--muted)')+'">'+(last&&champ&&i===0?'👑 ':'')+esc(refName(r.ref))+' <span class="tiny">'+r.pts+'</span></div>'}).join('')+'</div>'}).join('')+
   (champ?'<div style="display:flex;align-items:center;color:var(--acc);font-size:22px">➜</div><div class="card" style="display:flex;flex-direction:column;justify-content:center;align-items:center;min-width:120px;background:var(--accBg)"><div style="font-size:34px">🏆</div><b class="small">'+esc(champ)+'</b></div>':'')+'</div></div>'}

/* ---- HUB tab: challenges + clips ---- */
function ytThumb(u){var id=ytId(u);return id?'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg':''}
function vHub(){var p=me(),myTeam=p&&p.teamId?TM(p.teamId):null,isCap=myTeam&&myTeam.captain===p.id;
  var ch=(S.challenges||[]).slice().sort(function(a,b){return b.ts-a.ts});
  var incoming=myTeam?ch.filter(function(c){return c.to===myTeam.id&&c.status==='pending'}):[],outgoing=myTeam?ch.filter(function(c){return c.from===myTeam.id&&c.status==='pending'}):[];
  var recent=ch.filter(function(c){return c.status==='accepted'}).slice(0,6);
  function tn(id){var x=TM(id);return x?x.name+' ['+x.tag+']':'?'}
  var likes=S.likes||{},clips=(S.clips||[]).filter(function(c){return c.status==='approved'}).sort(function(a,b){return (likes[b.id]||[]).length-(likes[a.id]||[]).length||b.ts-a.ts});
  var mine=p?(S.clips||[]).filter(function(c){return c.pid===p.id&&c.status!=='approved'}):[];
  return '<div class="stack">'+hdr('⚡ '+t('hub'))+
   '<h2>⚔ '+t('challenges')+'</h2>'+
   (isCap?'<button class="btn" data-a="newChallenge">⚔ '+t('challengeTeam')+'</button>':'<div class="card small muted">'+(myTeam?t('capOnly'):t('needTeam'))+'</div>')+
   incoming.map(function(c){return '<div class="card st" style="border-color:var(--acc)"><b>🔔 '+esc(tn(c.from))+' '+t('challengedYou')+'</b><div class="small muted">'+t(c.mode)+' · '+fmtTime(c.start)+(c.msg?' · “'+esc(c.msg)+'”':'')+'</div>'+(isCap?'<div class="grid2"><button class="btn no sm" data-a="chResp" data-id="'+c.id+'" data-ok="0">'+t('decline')+'</button><button class="btn ok sm" data-a="chResp" data-id="'+c.id+'" data-ok="1">'+t('accept')+'</button></div>':'')+'</div>'}).join('')+
   outgoing.map(function(c){return '<div class="card row between"><div><b class="small">➜ '+esc(tn(c.to))+'</b><div class="tiny muted">'+t(c.mode)+' · '+fmtTime(c.start)+' · '+t('waiting')+'</div></div>'+(isCap?'<button class="btn sm sec" data-a="chCancel" data-id="'+c.id+'">'+t('cancel')+'</button>':'')+'</div>'}).join('')+
   (recent.length?'<div class="card" style="padding:4px 12px">'+recent.map(function(c){return '<div class="lr click" '+(c.matchId?'data-om="'+c.matchId+'"':'')+' style="cursor:pointer"><span>⚔</span><div class="grow"><b class="small">'+esc(tn(c.from))+' vs '+esc(tn(c.to))+'</b><div class="tiny muted">'+t(c.mode)+' · '+fmtTime(c.start)+'</div></div><span class="tag t-acc">'+t('accepted')+'</span></div>'}).join('')+'</div>':'')+
   '<h2>🎬 '+t('clipsWall')+'</h2>'+
   (p?'<div class="card st"><input id="clip_url" placeholder="https://youtu.be/…"><input id="clip_title" maxlength="80" placeholder="'+t('clipTitle')+'"><button class="btn sm" data-a="postClip">⬆ '+t('submitClip')+'</button><div class="tiny muted">'+t('clipNote')+'</div></div>':'')+
   mine.map(function(c){return '<div class="card row between small"><span>'+esc(c.title||c.url)+'</span><span class="tag '+(c.status==='pending'?'t-acc':'t-r')+'">'+t(c.status==='pending'?'pendingReview':'rejected')+'</span></div>'}).join('')+
   (clips.length?'<div class="grid2">'+clips.map(function(c){var pl=P(c.pid),lk=likes[c.id]||[],iLike=p&&lk.indexOf(p.id)>=0;
     return '<div class="card" style="padding:0;overflow:hidden"><a href="'+esc(c.url)+'" target="_blank" rel="noopener" style="display:block;position:relative">'+(ytThumb(c.url)?'<img src="'+ytThumb(c.url)+'" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block" loading="lazy">':'')+'<span style="position:absolute;inset:auto auto 8px 8px;background:#f00;color:#fff;border-radius:6px;padding:1px 8px;font-size:12px">▶</span></a>'+
      '<div style="padding:8px 10px" class="st"><b class="small">'+esc(c.title||'Clip')+'</b><div class="row between"><span class="tiny muted">'+esc(pl?pl.ign:'?')+'</span><button class="btn sm '+(iLike?'':'sec')+'" style="min-height:28px" data-a="likeClip" data-id="'+c.id+'">'+(iLike?'❤':'🤍')+' '+lk.length+'</button></div></div></div>'}).join('')+'</div>':'<div class="card empty">'+t('noClips')+'</div>')+
   '</div>'}
function adminClipsBlock(){var pend=(S.clips||[]).filter(function(c){return c.status==='pending'});if(!pend.length)return '';
  return '<h2>🎬 '+t('clipsReview')+' ('+pend.length+')</h2>'+pend.map(function(c){var pl=P(c.pid);return '<div class="card st"><div class="row between"><b class="small">'+esc(c.title||'Clip')+'</b><span class="tiny muted">'+esc(pl?pl.ign:'?')+'</span></div><a class="small" href="'+esc(c.url)+'" target="_blank" rel="noopener">'+esc(c.url)+'</a><div class="grid2"><button class="btn no sm" data-a="clipSet" data-id="'+c.id+'" data-s="rejected">'+t('reject')+'</button><button class="btn ok sm" data-a="clipSet" data-id="'+c.id+'" data-s="approved">'+t('approve')+'</button></div></div>'}).join('')}
function challengeForm(){var p=me(),mt=TM(p.teamId),d=new Date(now()+864e5);d.setMinutes(0,0,0);
  var others=S.teams.filter(function(x){return x.id!==mt.id});
  modal('<h2>⚔ '+t('challengeTeam')+'</h2><label class="f">'+t('opponent')+'<select id="ch_to">'+others.map(function(x){return '<option value="'+x.id+'">'+esc(x.name)+' ['+esc(x.tag)+']</option>'}).join('')+'</select></label>'+
   '<div class="grid2"><label class="f">'+t('mode')+'<select id="ch_mode"><option value="squad">'+t('squad')+'</option><option value="duo">'+t('duo')+'</option></select></label><label class="f">'+t('start')+'<input type="datetime-local" id="ch_start" value="'+dtLocal(d.getTime())+'"></label></div>'+
   '<label class="f">'+t('trashTalk')+'<input id="ch_msg" maxlength="140" placeholder="Ready to lose? 😈"></label><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="sendChallenge">'+t('send')+'</button></div>')}
