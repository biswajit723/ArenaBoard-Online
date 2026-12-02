/* ============ LEADERBOARD (clean, no overflow, fair ties) ============ */
var BOARD_TABS=[['season','🏆','seasonPts','pts'],['hof','🏛','hallOfFame',''],['fraggers','🎯','fraggers','kills'],['ratings','⭐','ratings','SR'],['teams','🛡','teams','pts'],['districts','📍','districts','pts'],['hunters','🔥','hunters','kills'],['recruiters','🤝','recruiters','👥']];
function plural(n,one,many){return n+' '+(n===1?one:many)}
function boardRows(k){var meId=S.me.pid,ps=S.players.filter(function(p){return !p.banned&&p.role!=='admin'}),rows;
  if(k==='districts')return districtRows().map(function(r){r.sub=r.sub.replace(/^1 players/,'1 player');return r});
  if(k==='hunters')return hunterRows();
  if(k==='recruiters')return ps.map(function(p){var iv=invitesOf(p),tr=recTier(iv.played);return {n:p.ign,me:p.id===meId,v:iv.played,tie:[iv.joined],sub:iv.joined+' '+t('invJoined')+(tr?' · '+tr[1]+' '+tr[2]:'')}}).filter(function(r){return r.v>0||r.me});
  if(k==='teams'){var my=me()&&me().teamId;return S.teams.map(function(x){var s=D.ts[x.id]||{pts:0,kills:0,booyah:0,m:0};return {n:x.name+' ['+x.tag+']',me:x.id===my,v:s.pts,tie:[s.booyah,s.kills],sub:plural(s.m,t('matchN1'),t('matchesN'))+' · '+s.booyah+' 🏆 · '+s.kills+' 🎯 · '+x.members.length+'/4'}}).filter(function(r){return r.v>0||r.me||r.sub.indexOf('0 ')!==0})}
  return ps.map(function(p){var s=pst(p.id),kd=s.m?s.kills/s.m:0;
    var v=k==='season'?s.pts:k==='fraggers'?s.kills:s.rating;
    var tie=k==='season'?[s.booyah,s.kills]:k==='fraggers'?[Math.round(kd*100),s.m]:[s.m];
    var sub=k==='fraggers'?kd.toFixed(1)+' '+t('kd')+' · '+plural(s.m,t('matchN1'),t('matchesN')):k==='ratings'?plural(s.m,t('matchN1'),t('matchesN'))+' · '+tierOf(s.pts).name:tierOf(s.pts).name+' · '+s.booyah+' 🏆 · '+s.kills+' 🎯';
    return {n:(founderNo(p)?'🌟 ':'')+p.ign,vm:!!p.verified,me:p.id===meId,v:v,tie:tie,sub:sub,show:k==='ratings'?s.m>0:v>0}}).filter(function(r){return r.show||r.me})}
function rankRows(rows){rows.sort(function(a,b){if(b.v!==a.v)return b.v-a.v;var x=a.tie||[],y=b.tie||[];for(var i=0;i<Math.max(x.length,y.length);i++){if((y[i]||0)!==(x[i]||0))return (y[i]||0)-(x[i]||0)}return a.n.localeCompare(b.n)});
  var prev=null;rows.forEach(function(r,i){var same=prev&&prev.v===r.v&&JSON.stringify(prev.tie||[])===JSON.stringify(r.tie||[]);r.rank=same?prev.rank:i+1;prev=r});return rows}
function boardRow(r,unit){return '<div class="lr brow'+(r.me?' bme':'')+'"><span class="rank '+(r.rank<=3?'r'+r.rank:'')+'">'+r.rank+'</span><div class="grow" style="min-width:0"><b class="small ell">'+esc(r.n)+(r.vm?vMark({verified:1}):'')+(r.me?' <span class="tag t-acc">'+t('you')+'</span>':'')+'</b><div class="tiny muted ell">'+r.sub+'</div></div><div style="text-align:right"><b class="disp" style="font-size:20px">'+r.v+'</b><div class="tiny muted">'+unit+'</div></div></div>'}
function vBoard(){derive();var tab=BOARD_TABS.filter(function(x){return x[0]===boardTab})[0]||BOARD_TABS[0];boardTab=tab[0];
  var rows=boardTab==='hof'?[]:rankRows(boardRows(boardTab)),top=rows.slice(0,50),mine=rows.filter(function(r){return r.me})[0];
  setTimeout(function(){var c=$('bchips'),o=c&&c.querySelector('.on');if(c&&o){var want=o.offsetLeft-(c.clientWidth-o.clientWidth)/2;if(Math.abs(c.scrollLeft-want)>4)c.scrollLeft=want}},0);
  return '<div class="stack">'+hdr(t('board'))+
   '<div class="bchips" id="bchips">'+BOARD_TABS.map(function(x){return '<button class="chip'+(boardTab===x[0]?' on':'')+'" data-bt="'+x[0]+'">'+x[1]+' '+t(x[2])+'</button>'}).join('')+'</div>'+
   (boardTab==='districts'?locSeg():'')+'<div class="tiny muted">'+t('bh_'+boardTab)+'</div>'+
   (boardTab==='hof'?hofHtml():top.length?'<div class="card" style="padding:4px 12px">'+top.map(function(r){return boardRow(r,tab[3])}).join('')+'</div>':'<div class="card empty">'+t('bEmpty')+'</div>')+
   (mine&&mine.rank>50?'<div class="tiny muted" style="text-align:center">• • •</div><div class="card" style="padding:4px 12px">'+boardRow(mine,tab[3])+'</div>':'')+'</div>'}

/* ============ ONE ADMIN TAB (all admin work in one place) ============ */
function canAdminP(){return !!(MYPROFILE&&MYPROFILE.role==='admin'&&!MYPROFILE.banned)}
function adminCounts(){var c={rep:S.reports.filter(function(r){return r.status==='open'}).length,
  live:S.matches.filter(function(m){return matchStatus(m)==='live'}).length,
  host:(S.hostApps||[]).filter(function(a){return a.status==='pending'}).length,
  social:(SOCIAL_LOG||[]).filter(function(r){return r.status==='pending'}).length,
  clips:(S.clips||[]).filter(function(x){return x.status==='pending'}).length,uid:(S.uidChecks||[]).filter(function(x){return x.status==='pending'}).length,prize:(S.prizes||[]).filter(function(x){return x.status!=='given'}).length};return c}
function adminBadge(){var c=adminCounts();return c.rep+c.live+c.host+c.social+c.clips+c.uid}
var ADMIN_NAV=[['dash','📊','overview'],['amatches','⚔','matches'],['atourneys','🏆','tourneys'],['players','👥','players'],['social','📣','socialAdm'],['sponsors','🤝','sponsorsT'],['growth','📈','growth'],['settings','⚙','settings']];
function adminNav(){var c=adminCounts(),bd={dash:c.live+c.clips,players:c.rep+c.host+c.uid,social:c.social,sponsors:c.prize};
  setTimeout(function(){var n=$('anav'),o=n&&n.querySelector('.on');if(n&&o){var want=o.offsetLeft-(n.clientWidth-o.clientWidth)/2;if(Math.abs(n.scrollLeft-want)>4)n.scrollLeft=want}},0);
  if(SOCIAL_LOG===null&&!adminNav._l){adminNav._l=1;setTimeout(function(){loadSocialLog().then(function(){adminNav._l=0;var n=(SOCIAL_LOG||[]).filter(function(r){return r.status==='pending'}).length;if(n&&!isTyping())render()})},50)}
  return '<div class="anav-wrap"><div class="tiny muted b" style="letter-spacing:1.2px">🛠 '+t('adminTab').toUpperCase()+'</div><div class="bchips" id="anav">'+ADMIN_NAV.map(function(x){var b=bd[x[0]]||0;return '<button class="chip'+(view===x[0]?' on':'')+'" data-go="'+x[0]+'">'+x[1]+' '+t(x[2])+(b?' <span class="cbadge">'+b+'</span>':'')+'</button>'}).join('')+'</div></div>'}
function annBlock(){return '<h2>📢 '+t('announcements')+'</h2><div class="card st">'+annSugHtml()+'<textarea id="annTxt" rows="3" placeholder="'+t('annPh')+'"></textarea><button class="btn" data-a="postAnn">'+t('post')+'</button>'+
   S.ann.slice().reverse().map(function(a){return '<div class="lr"><div class="grow small">'+esc(a.text)+'<div class="tiny muted">'+fmtTime(a.ts)+'</div></div><button class="btn sm no" data-delann="'+a.id+'">✕</button></div>'}).join('')+'</div>'}
function vSocialAdmin(){return '<div class="stack">'+hdr('📣 '+t('socialAdm'))+promoStudioCard()+socialCard()+annBlock()+'</div>'}
function vGrowthAdmin(){return '<div class="stack">'+hdr('📈 '+t('growth'))+growthCard().replace('<h2>📈 '+t('growth')+'</h2>','')+'</div>'}
function vPlayersAdmin(){return '<div class="stack">'+vPlayers()+uidChecksCard()+hostAppsCard()+'</div>'}
