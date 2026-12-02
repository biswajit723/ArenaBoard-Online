/* ============ HOST PROGRAM · TEAM FINDER · NO-SHOWS · HUNT JIT · DISTRICTS · CALENDAR · GROWTH ============ */
var WB_DISTRICTS=['Alipurduar','Bankura','Birbhum','Cooch Behar','Dakshin Dinajpur','Darjeeling','Hooghly','Howrah','Jalpaiguri','Jhargram','Kalimpong','Kolkata','Malda','Murshidabad','Nadia','North 24 Parganas','Paschim Bardhaman','Paschim Medinipur','Purba Bardhaman','Purba Medinipur','Purulia','South 24 Parganas','Uttar Dinajpur'];
function isHostP(){var p=me();return !!(p&&p.isHost&&!p.banned)}
function hostOf(m){return !!(m&&m.hostId&&m.hostId===S.me.pid&&isHostP())}
function canManage(m){return isAdmin()||hostOf(m)}
function bountyCount(pid){return (S.bounty||[]).filter(function(b){return b.player_id===pid}).length}
function myBlock(){var p=me();return p&&p.blockedUntil&&p.blockedUntil>now()?p.blockedUntil:0}
function hostName(m){var h=m&&m.hostId?P(m.hostId):null;return h?h.ign:''}
function matchBadges(m){var h=hostName(m),out='';
  if(m.bounty)out+='<div class="card st" style="border-color:#ff4d4d;background:rgba(255,77,77,.08)"><b>🎯 '+t('huntTitle')+'</b><div class="small muted">'+t('huntNote')+'</div></div>';
  if(h)out+='<div class="small"><span class="tag t-acc">🎤 '+t('hostedBy')+' '+esc(h)+'</span></div>';
  return out}

/* ---- calendar ---- */
function gcalUrl(m){function f(x){return new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
  var det=t('calDet')+' '+(socialLink()||location.origin);
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(brandName()+' · '+m.title)+'&dates='+f(m.start)+'/'+f(m.start+30*6e4)+'&details='+encodeURIComponent(det)+'&location='+encodeURIComponent('Free Fire custom room')}
function calUpcoming(){return S.matches.filter(function(m){return matchStatus(m)==='upcoming'&&m.start-now()<14*864e5}).sort(function(a,b){return a.start-b.start})}
function openCalendar(){var list=calUpcoming(),days={},order=[];
  list.forEach(function(m){var k=new Date(m.start).toLocaleDateString(S.settings.lang==='en'?'en-IN':'bn-IN',{weekday:'long',day:'numeric',month:'short'});if(!days[k]){days[k]=[];order.push(k)}days[k].push(m)});
  var p=me();
  modal('<div class="row between"><h2>📅 '+t('calendar')+'</h2><button class="btn sm sec" data-a="mclose">✕</button></div><div class="small muted">'+t('calNote')+'</div>'+
   (list.length?'<button class="btn sec block" data-a="icsAll">⬇ '+t('icsAll')+'</button>'+order.map(function(k){return '<h3>'+esc(k)+'</h3>'+days[k].map(function(m){var j=p&&inMatch(m,p.id);
     return '<div class="card st"><div class="row between"><div><b class="small">'+esc(m.title)+'</b><div class="tiny muted">'+new Date(m.start).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})+' · '+t(m.mode)+' · '+esc(m.map)+' · '+m.entries.length+'/'+m.slots+(m.bounty?' · 🎯':'')+'</div></div>'+(j?'<span class="tag t-g">✓</span>':'')+'</div>'+
       '<div class="grid2"><a class="btn sec sm" target="_blank" rel="noopener" href="'+esc(gcalUrl(m))+'">📅 '+t('addGcal')+'</a><button class="btn sm" data-om="'+m.id+'">'+t('open')+'</button></div></div>'}).join('')}).join(''):'<div class="card empty">—</div>'))}
function downloadIcs(){var list=calUpcoming();function f(x){return new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
  var lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//JIT ESPORTS//Matches//EN','CALSCALE:GREGORIAN'];
  list.forEach(function(m){lines.push('BEGIN:VEVENT','UID:'+m.id+'@jitesports','DTSTAMP:'+f(now()),'DTSTART:'+f(m.start),'DTEND:'+f(m.start+30*6e4),
    'SUMMARY:'+(brandName()+' · '+m.title).replace(/[,;]/g,' '),'DESCRIPTION:'+(t('calDet')+' '+(socialLink()||location.origin)).replace(/[,;]/g,' '),
    'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY','DESCRIPTION:Match soon','END:VALARM','END:VEVENT')});
  lines.push('END:VCALENDAR');
  var b=new Blob([lines.join('\r\n')],{type:'text/calendar'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='jit-esports-matches.ics';document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},500)}

/* ---- location (city + district) & role ---- */
var WB_CITIES=['Kolkata','Howrah','Bidhannagar (Salt Lake)','Dum Dum','Barasat','Barrackpore','Habra','Bongaon','Basirhat','Kalyani','Krishnanagar','Ranaghat','Shantipur','Nabadwip','Serampore','Chinsurah','Chandannagar','Arambagh','Uluberia','Baruipur','Sonarpur','Diamond Harbour','Durgapur','Asansol','Bardhaman','Katwa','Kalna','Kharagpur','Medinipur','Haldia','Tamluk','Contai','Digha','Jhargram','Bankura','Bishnupur','Purulia','Suri','Bolpur','Rampurhat','Baharampur','Jangipur','Malda','Raiganj','Balurghat','Siliguri','Jalpaiguri','Cooch Behar','Alipurduar','Darjeeling','Kalimpong'];
var ROLES=['rusher','sniper','support','igl','any'],LOC_MODE='district';
function roleTag(pid){var q=P(pid);return q&&q.playRole?' <span class="tag t-acc">'+t('role_'+q.playRole)+'</span>':''}
function stCode(st){return ST_CODE[st]||''}
function stateOf(q){if(!q)return '';if(q.state)return q.state;if(!q.district)return '';if(WB_DISTRICTS.indexOf(q.district)>=0)return 'West Bengal';for(var i=0;i<INDIA.length;i++)if(INDIA[i][1].indexOf(q.district)>=0)return INDIA[i][0];return ''}
function distsOf(st){for(var i=0;i<INDIA.length;i++)if(INDIA[i][0]===st)return INDIA[i][1];return []}
function locText(q){var st=stateOf(q),c=stCode(st);return [q.city,q.district].filter(Boolean).join(', ')+(q.district&&c?' ('+c+')':(!q.district&&st?st:''))}
var LOCD=null;
function locDraft(p){if(!LOCD||LOCD.pid!==p.id)LOCD={pid:p.id,st:stateOf(p),d:p.district||'',c:p.city||''};return LOCD}
function citySug(st,d){var base=(INDIA_CITIES[st+'|'+d]||[]).slice(),seen={};base.forEach(function(x){seen[x.toLowerCase()]=1});
  S.players.forEach(function(q){if(q.city&&q.district===d&&stateOf(q)===st&&!seen[q.city.toLowerCase()]){seen[q.city.toLowerCase()]=1;base.push(q.city)}});return base}
function locSummary(L){return L.st?('📍 '+[L.c,L.d,L.st].filter(Boolean).join(', ')):'<span class="muted">'+t('locNone')+'</span>'}
function locationCard(p){var L=locDraft(p),ds=distsOf(L.st);
  return '<div class="card st"><b class="small">📍 '+t('location')+'</b><div class="tiny muted">'+t('districtNote')+'</div>'+
   '<div class="locq"><input id="loc_q" autocomplete="off" placeholder="🔍 '+esc(t('locSearch'))+'"><div id="loc_res" class="locres"></div></div>'+
   '<div class="tiny muted b" style="text-align:center">— '+t('locOr')+' —</div>'+
   '<label class="f"><span><span class="stepn">1</span> '+t('stateL')+'</span><select id="pf_state"><option value="">— '+t('choose')+' —</option>'+INDIA.map(function(x){return '<option'+(L.st===x[0]?' selected':'')+'>'+esc(x[0])+'</option>'}).join('')+'</select></label>'+
   '<label class="f"><span><span class="stepn">2</span> '+t('districtL')+' <span class="tiny muted" id="loc_dn">'+(ds.length?'('+ds.length+')':'')+'</span></span><select id="pf_dist"'+(L.st?'':' disabled')+'>'+distOpts(L)+'</select></label>'+
   '<label class="f"><span><span class="stepn">3</span> '+t('cityL')+'</span><input id="pf_city" list="cityList" maxlength="50" autocomplete="off" placeholder="'+esc(t('cityPh2'))+'" value="'+esc(L.c)+'"'+(L.d?'':' disabled')+'><datalist id="cityList">'+cityOpts(L)+'</datalist></label>'+
   '<div class="small b" id="loc_sum">'+locSummary(L)+'</div>'+
   '<b class="small">🎯 '+t('myRole')+'</b><div class="row wrap" style="gap:6px">'+ROLES.map(function(r){return '<button class="chip'+(p.playRole===r?' on':'')+'" data-a="myRole" data-v="'+r+'">'+t('role_'+r)+'</button>'}).join('')+'</div>'+
   '<button class="btn sec sm" data-a="saveDistrict">💾 '+t('saveLoc')+'</button></div>'}
function distOpts(L){var ds=distsOf(L.st);return '<option value="">— '+t(L.st?'choose':'pickStateFirst')+' —</option>'+ds.map(function(x){return '<option'+(L.d===x?' selected':'')+'>'+esc(x)+'</option>'}).join('')}
function cityOpts(L){return L.d?citySug(L.st,L.d).map(function(x){return '<option value="'+esc(x)+'">'}).join(''):''}
function locFill(){var L=LOCD;if(!L||!$('pf_state'))return;$('pf_state').value=L.st;var pd=$('pf_dist');pd.innerHTML=distOpts(L);pd.disabled=!L.st;pd.value=L.d;
  var n=distsOf(L.st).length;$('loc_dn').textContent=n?'('+n+')':'';var pc=$('pf_city');pc.disabled=!L.d;pc.value=L.c;$('cityList').innerHTML=cityOpts(L);$('loc_sum').innerHTML=locSummary(L)}
function locNorm(s){return String(s||'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()}
function locSearch(q){q=locNorm(q);if(q.length<2)return [];var out=[],seen={};
  function add(r,score){var k=r.st+'|'+(r.d||'')+'|'+(r.c||'');if(seen[k])return;seen[k]=1;r.s=score;out.push(r)}
  function sc(name){var n=locNorm(name);if(n===q)return 0;if(n.indexOf(q)===0)return 1;if(n.indexOf(' '+q)>=0)return 2;if(n.indexOf(q)>=0)return 3;return -1}
  Object.keys(INDIA_ALIAS).forEach(function(k){var v=sc(k);if(v>=0&&v<2)add({st:INDIA_ALIAS[k][0],d:INDIA_ALIAS[k][1],why:k},v)});
  Object.keys(INDIA_CITIES).forEach(function(k){var p=k.split('|');INDIA_CITIES[k].forEach(function(c){var v=sc(c);if(v>=0)add({st:p[0],d:p[1],c:c},v)})});
  S.players.forEach(function(x){if(x.city&&x.district){var st=stateOf(x),v=sc(x.city);if(st&&v>=0)add({st:st,d:x.district,c:x.city},v+0.5)}});
  INDIA.forEach(function(x){x[1].forEach(function(d){var v=sc(d);if(v>=0)add({st:x[0],d:d},v+0.2)});var v2=sc(x[0]);if(v2>=0)add({st:x[0]},v2+0.4)});
  var cityN={};out.forEach(function(r){if(r.c)cityN[locNorm(r.c).replace(/ \(.*$/,'')]=1});out=out.filter(function(r){return !(r.why&&cityN[locNorm(r.why)])});
  return out.sort(function(a,b){return a.s-b.s}).slice(0,8)}
function locResHtml(q){var r=locSearch(q);if(!q||locNorm(q).length<2)return '';if(!r.length)return '<div class="tiny muted" style="padding:8px">'+t('locNoHit')+'</div>';
  return r.map(function(x){return '<button class="locit" data-a="locPick" data-st="'+esc(x.st)+'" data-d="'+esc(x.d||'')+'" data-c="'+esc(x.c||'')+'"><b>'+esc(x.c||(x.why?x.why.replace(/\b\w/g,function(c){return c.toUpperCase()})+' → '+x.d:'')||x.d||x.st)+'</b><span>'+esc([x.c?x.d:'',x.d||x.c?x.st:t('stateL')].filter(Boolean).join(' · '))+'</span></button>'}).join('')}
function normDist(s){s=String(s||'').trim().replace(/\s+/g,' ');var hit=WB_DISTRICTS.filter(function(x){return x.toLowerCase()===s.toLowerCase()})[0];return hit||s.slice(0,50)}
function normCity(s,st,d){s=String(s||'').trim().replace(/\s+/g,' ');var list=(st&&d?citySug(st,d):[]).concat(WB_CITIES),hit=list.filter(function(x){return x.toLowerCase()===s.toLowerCase()})[0];return (hit||s.replace(/\b\w/g,function(c){return c.toUpperCase()})).slice(0,50)}
function districtRows(){var g={},mode=LOC_MODE,mine=me();
  function keyOf(p){var st=stateOf(p);if(mode==='state')return st?[st,st]:null;if(mode==='city')return p.city?[p.city+'|'+p.district+'|'+st,p.city+(p.district?', '+p.district:'')]:null;return p.district?[p.district+'|'+st,p.district+(stCode(st)?' ('+stCode(st)+')':'')]:null}
  var myK=mine?keyOf(mine):null;
  S.players.filter(function(p){return !p.banned&&p.role!=='admin'}).forEach(function(p){var k=keyOf(p);if(!k)return;var s=pst(p.id);var x=g[k[0]]=g[k[0]]||{n:k[1],v:0,c:0,top:null,topv:-1};x.v+=s.pts;x.c++;if(s.pts>x.topv){x.topv=s.pts;x.top=p.ign}});
  var ic=mode==='city'?'🏙 ':mode==='state'?'🗺 ':'📍 ';
  return Object.keys(g).map(function(k){var x=g[k];return {n:ic+x.n,me:!!(myK&&myK[0]===k),v:x.v,sub:x.c+' '+t('playersN')+(x.top?' · ⭐ '+esc(x.top):'')}}).sort(function(a,b){return b.v-a.v})}
function locSeg(){return '<div class="seg">'+[['state','🗺 '+t('stateL')],['district','📍 '+t('districtL')],['city','🏙 '+t('cityL')]].map(function(x){return '<button class="'+(LOC_MODE===x[0]?'on':'')+'" data-a="locMode" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'}
/* typing / choosing in the location card (updates the card without a full repaint) */
document.addEventListener('input',function(ev){var el=ev.target;if(!LOCD)return;
  if(el.id==='loc_q'){$('loc_res').innerHTML=locResHtml(el.value)}
  if(el.id==='pf_city'){LOCD.c=el.value;$('loc_sum').innerHTML=locSummary(LOCD)}});
document.addEventListener('change',function(ev){var el=ev.target;if(!LOCD)return;
  if(el.id==='pf_state'){LOCD.st=el.value;LOCD.d='';LOCD.c='';locFill()}
  if(el.id==='pf_dist'){LOCD.d=el.value;LOCD.c='';locFill()}});
function hunterRows(){return S.players.filter(function(p){return bountyCount(p.id)>0}).map(function(p){var c=bountyCount(p.id);return {n:'🎯 '+p.ign,me:p.id===S.me.pid,v:c,sub:t('hunterSub',{n:c*100})}}).sort(function(a,b){return b.v-a.v})}

/* ---- team finder: players looking + teams recruiting ---- */
var LFG_ROLES=['any','rusher','sniper','support','igl'],FINDER_TAB='players',LFG_FOCUS=null;
try{var _lq=new URLSearchParams(location.search).get('lfg');if(_lq&&/^[0-9a-f-]{36}$/i.test(_lq)){localStorage.setItem('ab.lfgFocus',_lq);history.replaceState(null,'',location.pathname+location.hash)}}catch(e){}
function lfgFocusCheck(){try{var f=localStorage.getItem('ab.lfgFocus');if(f&&me()&&SESSION){localStorage.removeItem('ab.lfgFocus');LFG_FOCUS=f;FINDER_TAB='players';view='hub';setTimeout(function(){var el=document.querySelector('[data-lfg="'+f+'"]');if(el)el.scrollIntoView({block:'center'})},400)}}catch(e){}}
function lfgFresh(x){return now()-new Date(x.updated_at).getTime()<3*864e5}
function recFresh(x){return now()-new Date(x.updated_at).getTime()<7*864e5}
function memberLine(tm,pid){var q=P(pid);if(!q)return '';return '<div class="lr" style="padding:5px 0">'+avHtml(q,26)+'<div class="grow small"><b>'+esc(q.ign)+'</b>'+vMark(q)+(tm.captain===pid?' <span class="tag">👑 '+t('captain')+'</span>':'')+roleTag(pid)+'</div><span class="tiny muted">⭐ '+pst(pid).rating+'</span></div>'}
function lfgBlock(){var p=me();if(!p)return '';var myT=p.teamId?TM(p.teamId):null,isCap=myT&&myT.captain===p.id,full=myT&&myT.members.length>=4;
  var mine=(S.lfg||[]).filter(function(x){return x.player_id===p.id})[0];
  var posts=(S.lfg||[]).filter(function(x){var q=P(x.player_id);return q&&!q.banned&&x.player_id!==p.id&&lfgFresh(x)}).sort(function(a,b){return (b.player_id===LFG_FOCUS)-(a.player_id===LFG_FOCUS)||new Date(b.updated_at)-new Date(a.updated_at)});
  var recs=(S.recruit||[]).filter(function(r){var tm=TM(r.team_id);return tm&&recFresh(r)&&tm.members.length<4}).sort(function(a,b){return new Date(b.updated_at)-new Date(a.updated_at)});
  var myRec=myT?(S.recruit||[]).filter(function(r){return r.team_id===myT.id})[0]:null;
  var invMe=(S.invites||[]).filter(function(i){return i.player_id===p.id&&TM(i.team_id)});
  var sent=isCap?(S.invites||[]).filter(function(i){return i.team_id===myT.id}).map(function(i){return i.player_id}):[];
  var h='<h2>🔎 '+t('lfgTitle')+'</h2>';
  h+=invMe.map(function(i){var tm=TM(i.team_id);return '<div class="card st" style="border-color:var(--acc)"><b>📩 '+esc(tm.name)+' ['+esc(tm.tag)+'] '+t('invitedYou')+'</b>'+tm.members.map(function(id){return memberLine(tm,id)}).join('')+'<div class="grid2"><button class="btn no sm" data-a="invNo" data-id="'+i.team_id+'">'+t('invNo')+'</button><button class="btn sm" data-a="invYes" data-id="'+i.team_id+'">✓ '+t('invJoin')+'</button></div></div>'}).join('');
  h+='<div class="seg"><button class="'+(FINDER_TAB==='players'?'on':'')+'" data-a="finderTab" data-v="players">👤 '+t('fPlayers')+' ('+posts.length+')</button><button class="'+(FINDER_TAB==='teams'?'on':'')+'" data-a="finderTab" data-v="teams">🛡 '+t('fTeams')+' ('+recs.length+')</button></div>';
  if(FINDER_TAB==='players'){
    if(!myT||!full){var role0=mine?mine.role:(p.playRole||'any');h+='<div class="card st"><b class="small">'+(mine?'✅ '+t('lfgLive'):t('lfgAsk'))+'</b>'+
      '<div class="grid2"><label class="f">'+t('mode')+'<select id="lfg_mode"><option value="squad"'+(mine&&mine.mode==='squad'?' selected':'')+'>'+t('squad')+'</option><option value="duo"'+(mine&&mine.mode==='duo'?' selected':'')+'>'+t('duo')+'</option></select></label>'+
      '<label class="f">'+t('lfgRole')+'<select id="lfg_role">'+LFG_ROLES.map(function(r){return '<option value="'+r+'"'+(role0===r?' selected':'')+'>'+t('role_'+r)+'</option>'}).join('')+'</select></label></div>'+
      '<input id="lfg_note" maxlength="120" placeholder="'+t('lfgPh')+'" value="'+esc(mine?mine.note:'')+'">'+(cfg('socialFinder',true)!==false?'<label class="row small b"><input type="checkbox" id="lfg_ap" style="width:auto" checked> 📣 '+t('alsoPost',{b:brandName()})+'</label>':'')+
      '<div class="grid2"><button class="btn sm" data-a="lfgSave">📢 '+(mine?t('update'):t('lfgPost'))+'</button>'+(mine?'<button class="btn no sm" data-a="lfgDel">'+t('remove')+'</button>':'')+'</div>'+
      (mine?'<button class="btn block" style="background:linear-gradient(90deg,#e1306c,#1877f2)" data-a="lfgShare">📤 '+t('shareLfg')+'</button>':'')+'</div>'}
    h+=posts.length?posts.slice(0,40).map(function(x){var q=P(x.player_id),s=pst(q.id),qt=q.teamId?TM(q.teamId):null,foc=x.player_id===LFG_FOCUS;
      var btn=isCap&&!full&&!(qt&&qt.id===myT.id)?(sent.indexOf(q.id)>=0?'<span class="tag t-g">'+t('invSent')+'</span>':'<button class="btn sm" data-a="tInvite" data-id="'+q.id+'">＋ '+t('invite')+'</button>'):'';
      return '<div class="card st" data-lfg="'+q.id+'"'+(foc?' style="border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)"':'')+'><div class="row between"><div class="row">'+avHtml(q)+'<div><b class="small">'+esc(q.ign)+'</b>'+vMark(q)+'<div class="row wrap" style="gap:4px"><span class="tag t-acc">🎯 '+t('role_'+x.role)+'</span><span class="tag">'+t(x.mode)+'</span></div></div></div>'+btn+'</div>'+
        '<div class="tiny muted">⭐ '+s.rating+' · '+s.m+' '+t('matchesN')+' · '+(s.m?(s.kills/s.m).toFixed(1):'0')+' '+t('kd')+(locText(q)?' · 📍 '+esc(locText(q)):'')+(qt?' · 🛡 '+esc(qt.tag):'')+'</div>'+(x.note?'<div class="small">“'+esc(x.note)+'”</div>':'')+'</div>'}).join(''):'<div class="card small muted">'+t('lfgNone')+'</div>';
    if(isCap&&!full)h+='<div class="tiny muted">'+t('lfgCapTip')+'</div>';
  }else{
    if(myT&&!full){var rr=myRec?myRec.roles||[]:[];h+='<div class="card st"><b class="small">'+(myRec?'✅ '+t('recLive'):'📣 '+t('recAsk'))+'</b>'+
      '<label class="f">'+t('mode')+'<select id="rec_mode"><option value="squad"'+(myRec&&myRec.mode==='squad'?' selected':'')+'>'+t('squad')+'</option><option value="duo"'+(myRec&&myRec.mode==='duo'?' selected':'')+'>'+t('duo')+'</option></select></label>'+
      '<div class="tiny muted">'+t('recNeed')+'</div><div class="row wrap" style="gap:6px">'+LFG_ROLES.map(function(r){return '<label class="chip'+(rr.indexOf(r)>=0?' on':'')+'" style="cursor:pointer"><input type="checkbox" class="rcChk" value="'+r+'" style="width:auto;margin-right:4px"'+(rr.indexOf(r)>=0?' checked':'')+'>'+t('role_'+r)+'</label>'}).join('')+'</div>'+
      '<input id="rec_note" maxlength="120" placeholder="'+t('recPh')+'" value="'+esc(myRec?myRec.note:'')+'">'+(cfg('socialFinder',true)!==false?'<label class="row small b"><input type="checkbox" id="rec_ap" style="width:auto" checked> 📣 '+t('alsoPost',{b:brandName()})+'</label>':'')+
      '<div class="grid2"><button class="btn sm" data-a="recSave">📢 '+(myRec?t('update'):t('lfgPost'))+'</button>'+(myRec?'<button class="btn no sm" data-a="recDel">'+t('remove')+'</button>':'')+'</div>'+
      (myRec?'<button class="btn block" style="background:linear-gradient(90deg,#e1306c,#1877f2)" data-a="recShare">📤 '+t('shareRec')+'</button>':'')+'</div>'}
    h+=recs.length?recs.map(function(r){var tm=TM(r.team_id),cap=P(tm.captain),mineT=myT&&myT.id===tm.id;
      return '<div class="card st"><div class="row between"><div><b>🛡 '+esc(tm.name)+'</b> <span class="tag t-acc">'+esc(tm.tag)+'</span> <span class="tag">'+t(r.mode)+'</span></div><span class="tiny muted">'+tm.members.length+'/4</span></div>'+
        '<div class="row wrap" style="gap:4px"><span class="tiny b">'+t('recNeedShort')+'</span>'+(r.roles&&r.roles.length?r.roles.map(function(x){return '<span class="tag t-r">'+t('role_'+x)+'</span>'}).join(''):'<span class="tag">'+t('role_any')+'</span>')+'</div>'+
        tm.members.map(function(id){return memberLine(tm,id)}).join('')+(cap&&locText(cap)?'<div class="tiny muted">📍 '+esc(locText(cap))+'</div>':'')+(r.note?'<div class="small">“'+esc(r.note)+'”</div>':'')+
        (mineT?'':'<button class="btn sm block" data-a="joinRecruit" data-id="'+tm.id+'">⚔ '+t('joinThis')+'</button>')+'</div>'}).join(''):'<div class="card small muted">'+t('recNone')+'</div>';
  }
  return h}

/* ---- share posters for team finder ---- */
function lfgPromo(type,d){var L=siteLink(),h=tags()+' #LookingForTeam #FFSquad',c={};
  if(type==='lfg'){var q=P(d)||me(),x=(S.lfg||[]).filter(function(y){return y.player_id===q.id})[0]||{mode:'squad',role:q.playRole||'any',note:''},s=pst(q.id),kd=s.m?(s.kills/s.m).toFixed(1):'0',role=t('role_'+x.role),lnk=L+'?lfg='+q.id,loc=locText(q);
    c.badge='LOOKING FOR TEAM';c.title=q.ign;c.rows=[['🎯','Role',role],['🎮','Mode',modeName(x.mode)],['⭐','Rating',s.rating+' · '+s.m+' matches'],['🔫','K/D',kd+' · '+s.booyah+' Booyah']].concat(loc?[['📍','From',loc]]:[]).concat(x.note?[['💬','Note',x.note]]:[]);
    c.box='CAPTAINS, INVITE ME';c.cta='Invite 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🎯 LOOKING FOR A TEAM\n\n👤 '+q.ign+'\n🎯 Role: '+role+'\n🎮 Mode: '+modeName(x.mode)+'\n⭐ Rating '+s.rating+' · '+s.m+' matches · '+kd+' K/D'+(loc?'\n📍 '+loc:'')+(x.note?'\n💬 '+x.note:'')+'\n\nCaptains — invite me on '+brandName()+' (Hub → Team finder) 👉 link in bio\n\n'+h;
    c.yt='🎯 Looking for a Free Fire '+modeName(x.mode).toLowerCase()+' team!\nI play '+role+' · Rating '+s.rating+' · '+kd+' K/D'+(loc?' · '+loc:'')+'.'+(x.note?'\n'+x.note:'')+'\nCaptains, invite me here 👉 '+lnk;
    c.wa='*🎯 Looking for a team*\n👤 '+q.ign+' — '+role+'\n🎮 '+modeName(x.mode)+' · ⭐ '+s.rating+' · '+kd+' K/D'+(loc?'\n📍 '+loc:'')+(x.note?'\n💬 '+x.note:'')+'\n\nCaptains, invite me 👉 '+lnk;}
  else{var tm=TM(d),r=(S.recruit||[]).filter(function(y){return y.team_id===d})[0]||{mode:'squad',roles:[],note:''},cap=P(tm.captain),need=(r.roles&&r.roles.length?r.roles:['any']).map(function(x){return t('role_'+x)}),lnk=L+'?team='+tm.code,loc=cap?locText(cap):'';
    var mem=tm.members.map(function(id){var q=P(id);return q?q.ign+' — '+(q.playRole?t('role_'+q.playRole):'Player')+(tm.captain===id?' (Captain)':''):''}).filter(Boolean);
    c.badge='TEAM RECRUITING';c.title=tm.name+' ['+tm.tag+']';c.rows=[['🔎','Need',need.join(', ')],['🎮','Mode',modeName(r.mode)+' · '+tm.members.length+'/4']].concat(tm.members.slice(0,3).map(function(id,i){var q=P(id);return ['👤',i===0&&tm.captain===id?'Captain':'Member',q?q.ign+(q.playRole?' · '+t('role_'+q.playRole):''):'?']})).concat(loc?[['📍','From',loc]]:[]);
    c.box='NEED: '+need.join(' · ').toUpperCase().slice(0,34);c.cta='Join 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🛡 '+tm.name+' ['+tm.tag+'] IS RECRUITING!\n\n🔎 Need: '+need.join(', ')+'\n🎮 '+modeName(r.mode)+' · '+tm.members.length+'/4 members\n\n👥 Current squad:\n'+mem.map(function(x){return '• '+x}).join('\n')+(loc?'\n📍 '+loc:'')+(r.note?'\n💬 '+r.note:'')+'\n\n✅ Join us on '+brandName()+' — team code: '+tm.code+'\n(App → Profile → Join team) 👉 link in bio\n\n'+tags()+' #TeamRecruitment #FFSquad';
    c.yt='🛡 '+tm.name+' ['+tm.tag+'] is recruiting!\nNeed: '+need.join(', ')+' · '+modeName(r.mode)+' · '+tm.members.length+'/4\nSquad: '+mem.join(', ')+(r.note?'\n'+r.note:'')+'\nJoin our team here 👉 '+lnk;
    c.wa='*🛡 '+tm.name+' ['+tm.tag+'] is recruiting!*\n🔎 Need: '+need.join(', ')+'\n🎮 '+modeName(r.mode)+' · '+tm.members.length+'/4\n'+mem.map(function(x){return '• '+x}).join('\n')+(r.note?'\n💬 '+r.note:'')+'\n\n👉 Join the team: '+lnk;}
  return c}

/* ---- host program ---- */
var HOSTSTEP=null;
function hostApp(){var p=me();return p?(S.hostApps||[]).filter(function(a){return a.player_id===p.id})[0]:null}
function hostCard(){var p=me();if(!p)return '';
  if(isHostP()){var open=S.matches.filter(function(m){return m.hostId===p.id&&m.status==='scheduled'}).length;
    return '<div class="card st" style="border-color:var(--acc)"><b>🎤 '+t('youHost')+'</b><div class="tiny muted">'+t('hostLimit',{n:open})+'</div><button class="btn sm" data-a="hostNew">＋ '+t('hostMatch')+'</button><div class="tiny muted" style="white-space:pre-line">'+t('hostRules')+'</div></div>'}
  var ap=hostApp();
  if(ap&&ap.status==='pending')return '<div class="card st"><b class="small">🎤 '+t('hostPending')+'</b><div class="tiny muted">Instagram: @'+esc(ap.ig)+'</div></div>';
  return '<div class="card st"><b class="small">🎤 '+t('hostTitle')+'</b><div class="tiny muted">'+t('hostPitch')+'</div>'+(ap&&ap.status==='rejected'?'<div class="tiny" style="color:#ff8a8a">'+t('hostRejected')+'</div>':'')+'<button class="btn sm" data-a="hostApply">🎤 '+t('hostApplyBtn')+'</button></div>'}
function hostApplyForm(){HOSTSTEP=HOSTSTEP||{ig:false,wa:false,yt:false};
  var yt=safeUrl(cfg('yt','')),ig=safeUrl(cfg('ig','')),wa=safeUrl(cfg('wa',''));
  function step(k,icon,label,url,req){return '<div class="lr"><span id="hs_'+k+'" style="font-size:18px">'+(HOSTSTEP[k]?'✅':'⬜')+'</span><div class="grow"><b class="small">'+icon+' '+label+'</b>'+(req?'':' <span class="tag">'+t('optional')+'</span>')+'</div>'+(url?'<a class="btn sm sec" target="_blank" rel="noopener" href="'+esc(url)+'" data-a="hostStep" data-k="'+k+'">'+t('open')+'</a>':'<span class="tiny muted">—</span>')+'</div>'}
  modal('<div class="row between"><h2>🎤 '+t('hostTitle')+'</h2><button class="btn sm sec" data-a="mclose">✕</button></div><div class="small muted">'+t('hostHow')+'</div>'+
   '<div class="card" style="padding:4px 12px">'+step('ig','📸',t('stepIg'),ig,true)+step('wa','💬',t('stepWa'),wa,true)+step('yt','▶',t('stepYt'),yt,false)+'</div>'+
   '<label class="f">'+t('igUser')+'<input id="ha_ig" maxlength="31" placeholder="@yourname"></label>'+
   '<label class="f">'+t('hostWhy')+'<input id="ha_note" maxlength="200" placeholder="'+t('hostWhyPh')+'"></label>'+
   '<div class="card small muted" style="white-space:pre-line">'+t('hostRules')+'</div>'+
   '<label class="row small b"><input type="checkbox" id="ha_rules" style="width:auto"> '+t('hostAgree')+'</label>'+
   '<button class="btn block" data-a="hostSubmit">📨 '+t('hostSend')+'</button><div class="tiny muted">'+t('hostVerify')+'</div>')}

/* ---- no-shows & bounty (match tools) ---- */
function manageExtras(m){if(!canManage(m))return '';var st=matchStatus(m),out='';
  if((st==='live'||st==='completed')&&m.entries.length){var n=(S.noshows||[]).filter(function(x){return x.match_id===m.id}).length;out+='<button class="btn sec block" data-a="noShow" data-id="'+m.id+'">🚫 '+t('markNoShow')+(n?' ('+n+')':'')+'</button>'}
  if(isAdmin()&&m.bounty&&(st==='live'||st==='completed')){var b=(S.bounty||[]).filter(function(x){return x.match_id===m.id}).length;out+='<button class="btn block" style="background:#c62828" data-a="bountyOpen" data-id="'+m.id+'">🎯 '+t('bountyPick')+(b?' ('+b+')':'')+'</button>'}
  return out}
function noShowForm(m){var done=(S.noshows||[]).filter(function(x){return x.match_id===m.id}).map(function(x){return x.player_id});
  modal('<h2>🚫 '+t('markNoShow')+'</h2><div class="small muted">'+esc(m.title)+'</div><div class="small muted">'+t('noShowHow',{n:cfg('noShowLimit',3),d:cfg('noShowDays',3)})+'</div><div class="card" style="padding:4px 12px">'+
   m.entries.map(function(e){var who=e.k==='p'?e.ref:(TM(e.ref)||{}).captain,already=done.indexOf(who)>=0;
     return '<label class="lr" style="cursor:pointer"><input type="checkbox" class="nsChk" value="'+e.id+'" style="width:auto"'+(already?' checked disabled':'')+'><div class="grow small"><b>'+esc(entryName(e))+'</b>'+(e.k==='t'?' <span class="tiny muted">('+t('captain')+')</span>':'')+(already?' <span class="tag t-r">'+t('marked')+'</span>':'')+'</div></label>'}).join('')+
   '</div><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn no" data-a="noShowSave" data-id="'+m.id+'">'+t('save')+'</button></div>')}
function bountyForm(m){var done=(S.bounty||[]).filter(function(x){return x.match_id===m.id}).map(function(x){return x.player_id}),ids=[];
  m.entries.forEach(function(e){entryPlayers(e).forEach(function(pid){if(pid!==S.me.pid&&ids.indexOf(pid)<0)ids.push(pid)})});
  modal('<h2>🎯 '+t('bountyPick')+'</h2><div class="small muted">'+t('bountyHow')+'</div><div class="card" style="padding:4px 12px">'+
   ids.map(function(pid){var q=P(pid);return q?'<label class="lr" style="cursor:pointer"><input type="checkbox" class="bkChk" value="'+pid+'" style="width:auto"'+(done.indexOf(pid)>=0?' checked':'')+'><div class="grow small"><b>'+esc(q.ign)+'</b></div></label>':''}).join('')+
   '</div><div class="grid2"><button class="btn sec" data-a="mclose">'+t('cancel')+'</button><button class="btn" data-a="bountySave" data-id="'+m.id+'">'+t('save')+'</button></div>')}

/* ---- profile extras ---- */
function growthProfileCards(p){var bl=myBlock(),out='';
  if(bl)out+='<div class="card st" style="border-color:#ff4d4d;background:rgba(255,77,77,.08)"><b>🚫 '+t('blockedTitle')+'</b><div class="small">'+t('blockedUntil',{d:fmtTime(bl)})+'</div></div>';
  else if(p.noshows)out+='<div class="tiny muted">🚫 '+t('noShowsN',{n:p.noshows})+'</div>';
  return out+verifyCard(p)+locationCard(p)+hostCard()+myPrizesCard()}

/* ---- admin: host apps, blocks ---- */
function hostAppsCard(){var pend=(S.hostApps||[]).filter(function(a){return a.status==='pending'&&P(a.player_id)});
  var hosts=S.players.filter(function(p){return p.isHost}),blocked=S.players.filter(function(p){return p.blockedUntil&&p.blockedUntil>now()});
  return '<h2>🎤 '+t('hostsTitle')+(pend.length?' <span class="tag t-r">'+pend.length+'</span>':'')+'</h2><div class="card st">'+
   (pend.length?pend.map(function(a){var q=P(a.player_id),s=a.steps||{};return '<div class="card st" style="padding:10px"><div class="row between"><b class="small">'+esc(q.ign)+'</b><span class="tiny muted">UID '+esc(q.uid)+'</span></div>'+
     '<div class="tiny">📸 <a target="_blank" rel="noopener" href="https://instagram.com/'+encodeURIComponent(a.ig)+'">@'+esc(a.ig)+'</a> · '+(s.ig?'✅':'⬜')+' Insta · '+(s.wa?'✅':'⬜')+' WhatsApp · '+(s.yt?'✅':'⬜')+' YouTube</div>'+(a.note?'<div class="tiny muted">“'+esc(a.note)+'”</div>':'')+
     '<div class="tiny muted">'+t('hostCheck')+'</div><div class="grid2"><button class="btn no sm" data-a="hostAct" data-k="reject" data-id="'+q.id+'">'+t('reject')+'</button><button class="btn sm" data-a="hostAct" data-k="approve" data-id="'+q.id+'">✓ '+t('approve')+'</button></div></div>'}).join(''):'<div class="tiny muted">'+t('hostNoApps')+'</div>')+
   (hosts.length?'<b class="small">'+t('hostsNow')+'</b>'+hosts.map(function(q){var c=S.matches.filter(function(m){return m.hostId===q.id}).length;return '<div class="lr"><div class="grow small"><b>🎤 '+esc(q.ign)+'</b> <span class="tiny muted">'+c+' '+t('matchesN')+'</span></div><button class="btn no sm" data-a="hostAct" data-k="revoke" data-id="'+q.id+'">'+t('revoke')+'</button></div>'}).join(''):'')+
   (blocked.length?'<b class="small">🚫 '+t('blockedList')+'</b>'+blocked.map(function(q){return '<div class="lr"><div class="grow small"><b>'+esc(q.ign)+'</b> <span class="tiny muted">'+fmtTime(q.blockedUntil)+'</span></div><button class="btn sec sm" data-a="unblock" data-id="'+q.id+'">'+t('unblock')+'</button></div>'}).join(''):'')+'</div>'}

/* ---- admin: growth stats ---- */
function growthCard(){var N=now(),W=7*864e5,pl=S.players.filter(function(p){return p.role!=='admin'});
  var new7=pl.filter(function(p){return N-p.created<W}).length,new30=pl.filter(function(p){return N-p.created<30*864e5}).length;
  var active={};S.matches.forEach(function(m){if(N-m.start<W&&m.start<=N)m.entries.forEach(function(e){entryPlayers(e).forEach(function(id){active[id]=1})})});
  var wk=new Date(N-W).toISOString().slice(0,10);(S.checkins||[]).forEach(function(c){if(c.day>=wk)active[c.pid]=1});
  var played7=S.matches.filter(function(m){return m.status==='completed'&&N-m.start<W});
  var fill=played7.length?Math.round(played7.reduce(function(a,m){return a+Math.min(1,m.entries.length/m.slots)},0)/played7.length*100):0;
  var invited=pl.filter(function(p){return p.invitedBy}),invPlayed=invited.filter(function(p){return pst(p.id).m>0}).length;
  var ret=pl.filter(function(p){return pst(p.id).m>=2}).length;
  var weeks=[];for(var i=7;i>=0;i--){var a=N-(i+1)*W,b=N-i*W;weeks.push(pl.filter(function(p){return p.created>=a&&p.created<b}).length)}
  var dow=[0,0,0,0,0,0,0];S.matches.forEach(function(m){if(N-m.start<60*864e5)dow[new Date(m.start).getDay()]+=m.entries.length});
  var dn=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  function bars(arr,labels,color){var mx=Math.max.apply(null,arr.concat([1]));return '<div class="row" style="align-items:flex-end;gap:6px;height:90px">'+arr.map(function(v,i){return '<div style="flex:1;text-align:center"><div class="tiny b">'+v+'</div><div style="height:'+Math.max(3,v/mx*60)+'px;background:'+color+';border-radius:4px 4px 0 0"></div><div class="tiny muted">'+labels[i]+'</div></div>'}).join('')+'</div>'}
  var dist={};pl.forEach(function(p){if(p.district)dist[p.district]=(dist[p.district]||0)+1});var dk=Object.keys(dist).sort(function(a,b){return dist[b]-dist[a]}).slice(0,5);
  var ns30=(S.noshows||[]).filter(function(x){return N-new Date(x.created_at).getTime()<30*864e5}).length;
  function st(l,v){return '<div class="stat"><span class="tiny muted">'+l+'</span><b>'+v+'</b></div>'}
  return '<h2>📈 '+t('growth')+'</h2><div class="card st"><div class="grid3">'+st(t('gNew7'),'+'+new7)+st(t('gNew30'),'+'+new30)+st(t('gActive'),Object.keys(active).length)+
   st(t('gFill'),fill+'%')+st(t('gInv'),invPlayed+'/'+invited.length)+st(t('gRet'),ret)+'</div>'+
   '<b class="small">'+t('gWeeks')+'</b>'+bars(weeks,['-7','-6','-5','-4','-3','-2','-1',t('gNow')],'var(--acc)')+
   '<b class="small">'+t('gDays')+'</b>'+bars(dow,dn,'#2a7fff')+
   (dk.length?'<b class="small">📍 '+t('gDist')+'</b><div class="row wrap">'+dk.map(function(k){return '<span class="tag">'+esc(k)+' · '+dist[k]+'</span>'}).join('')+'</div>':'')+
   '<div class="tiny muted">🚫 '+t('gNoShow',{n:ns30})+'</div></div>'}
