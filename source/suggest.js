/* ============ SMART SUGGESTIONS: announcement texts, match & tournament names ============ */
var SUG_SEED={nm:0,ann:0,nt:0};
function pick(arr,seed,n){var out=[],L=arr.length;if(!L)return out;for(var i=0;i<L&&out.length<n;i++){var v=arr[(i+seed*n)%L];if(out.indexOf(v)<0)out.push(v)}return out}
function dayPart(ts){var h=new Date(ts).getHours();return h<5?'Midnight':h<12?'Morning':h<17?'Afternoon':h<20?'Evening':'Night'}
function weekday(ts){return new Date(ts).toLocaleDateString('en-IN',{weekday:'long'})}
function shortBrand(){var b=brandName();return b.length>14?b.split(' ')[0]:b}
function nameSugs(mode,ts,map){mode=mode||'squad';ts=ts||now();map=map||'Bermuda';
  var M=modeName(mode),dp=dayPart(ts),wd=weekday(ts),br=shortBrand(),n=S.matches.filter(function(m){return m.mode===mode}).length+1;
  var words=['Clash','Showdown','Rush','Royale','Knockout','Battle','Brawl','Frenzy','Warzone','Takedown'];
  var pats=[function(w){return dp+' '+M+' '+w+' #'+n},function(w){return wd+' '+M+' '+w},function(w){return map+' '+M+' '+w},function(w){return br+' '+M+' '+w+' #'+n}];
  var list=[];for(var pass=0;pass<4;pass++){words.forEach(function(w,i){list.push(pats[(i+pass)%4](w))})}
  list=list.concat([wd+' '+dp+' Fight Night',M+' Kill Race — '+map,br+' Daily '+M,'Rank Push '+M+' Lobby','Last Squad Standing'.replace('Squad',M),M+' Practice Scrim']);
  return list}
function tourneySugs(mode){var br=shortBrand(),M=modeName(mode||'squad'),s=S.settings.season||1,mon=new Date().toLocaleDateString('en-IN',{month:'long'});
  return [br+' '+M+' Cup S'+s,br+' Championship S'+s,mon+' '+M+' Masters','Bengal '+M+' League',br+' Weekend Warriors','Road to Champion — '+M,br+' Founders Cup','Kolkata '+M+' Clash']}
function annSugs(){var out=[],up=S.matches.filter(function(m){return matchStatus(m)==='upcoming'}).sort(function(a,b){return a.start-b.start}),rv=S.settings.reveal;
  if(up[0]){var m=up[0],left=Math.max(0,m.slots-m.entries.length);
    out.push('🔥 '+m.title+' starts '+enTime(m.start)+' — only '+left+' slot'+(left===1?'':'s')+' left! Join now in Matches.');
    out.push('🔑 Room ID for '+m.title+' unlocks '+rv+' min before start. Be online and ready!');
    out.push('⏰ Reminder: '+m.title+' ('+modeName(m.mode)+', '+m.map+') — '+enTime(m.start)+'. Don\'t be late, late players are not re-added.')}
  if(up[1])out.push('📅 Next up: '+up.slice(0,3).map(function(m){return m.title+' ('+enTime(m.start)+')'}).join(' · '));
  var last=S.matches.filter(function(m){return m.status==='completed'&&m.results.length}).sort(function(a,b){return b.start-a.start})[0];
  if(last){var w=last.results.slice().sort(function(a,b){return a.pos-b.pos})[0],we=w&&byId(last.entries,w.eid),mv=mvpOf(last),mp=mv&&P(mv.pid);
    out.push('🏆 Congrats '+(we?entryName(we):'the winners')+' for winning '+last.title+'!'+(mp?' ⭐ MVP: '+mp.ign+'.':'')+' GG everyone!');
    out.push('⭐ MVP voting is open for '+last.title+' — players from that match, vote now!')}
  var tr=S.tourneys.filter(function(x){return x.stages.length===1&&x.stages[0].start>now()}).slice(-1)[0];
  if(tr)out.push('🏆 '+tr.name+' registration is open ('+tr.stages[0].entrants.length+'/'+tr.slots+') — captains, register your team now!');
  var f=foundersLeft();if(f.left>0)out.push('🌟 Only '+f.left+' Founder spots left! Invite friends with your link in Profile and grab the badge.');
  out.push('🎯 Weekly missions reset on Monday — check in every day for +10 XP and keep your 🔥 streak!');
  out.push('🎬 Post your best clip in the Hub — the most-liked clip gets featured this week!');
  out.push('🔗 Bring your squad! 3 friends who play a match = 🎖 Recruiter badge.');
  out.push('⚠ Fair play: no hacks, no teaming, no emulators. Report cheaters with a video link — we check every report.');
  if(safeUrl(cfg('wa','')))out.push('💬 Join our WhatsApp group for room updates and match news (link on the Home screen).');
  return out}
function sugChips(list,field,which,n){var seed=SUG_SEED[which]||0,sel=pick(list,seed,n);
  return '<div class="st" style="gap:6px"><div class="row between"><span class="tiny muted b">✨ '+t('suggestions')+'</span><button class="btn sm sec" style="min-height:26px;padding:0 8px" data-a="sugMore" data-w="'+which+'">🔀 '+t('more')+'</button></div>'+
   '<div class="row wrap" style="gap:6px">'+sel.map(function(s){return '<button class="chip" style="white-space:normal;text-align:left;font-weight:600" data-a="sug" data-f="'+field+'" data-t="'+esc(s)+'">'+esc(s)+'</button>'}).join('')+'</div></div>'}
function annSugHtml(){return '<div id="annSug">'+sugChips(annSugs(),'annTxt','ann',3)+'</div>'}
function refreshNameSug(){var box=$('nmSug');if(!box)return;var st=new Date(($('nm_start')||{}).value||'').getTime()||now();box.innerHTML=sugChips(nameSugs(($('nm_mode')||{}).value,st,($('nm_map')||{}).value),'nm_t','nm',4)}
function refreshTourneySug(){var box=$('ntSug');if(!box)return;box.innerHTML=sugChips(tourneySugs(($('nt_mode')||{}).value),'nt_name','nt',4)}
