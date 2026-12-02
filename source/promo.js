/* ============ PROMO STUDIO: auto posts for Instagram / YouTube / WhatsApp (English) ============ */
var LOGO_IMG=null;(function(){try{var im=new Image();im.onload=function(){LOGO_IMG=im};im.src='icons/icon-512.png'}catch(e){}})();
function siteLink(){return location.origin+location.pathname}
function enTime(ts){return new Date(ts).toLocaleString('en-IN',{weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}
function enDate(ts){return new Date(ts).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
function modeName(m){return m==='solo'?'Solo':m==='duo'?'Duo':'Squad'}
function tags(){return cfg('hashtags','#FreeFire #FreeFireIndia #FFTournament #CustomRoom #Esports #FreeTournament')}
function foundersLeft(){var lim=+cfg('founderLimit',50)||50,n=S.players.filter(function(x){return x.role!=='admin'}).length;return {left:Math.max(0,lim-n),limit:lim}}
function weeklyData(){derive();var ws=weekStart(),we=ws+7*864e5,pts={},kills={};
  S.matches.forEach(function(m){if(m.status!=='completed'||m.start<ws||m.start>=we)return;m.results.forEach(function(r){var e=byId(m.entries,r.eid);if(!e)return;entryPlayers(e).forEach(function(pid){pts[pid]=(pts[pid]||0)+r.pts;kills[pid]=(kills[pid]||0)+(e.k==='p'?r.kills:((r.mk&&r.mk[pid])||0))})})});
  function top(o,n){return Object.keys(o).map(function(k){return [k,o[k]]}).sort(function(a,b){return b[1]-a[1]}).slice(0,n).map(function(x){var p=P(x[0]);return {ign:p?p.ign:'?',v:x[1]}})}
  var played=S.matches.filter(function(m){return m.status==='completed'&&m.start>=ws&&m.start<we}).length;
  return {from:ws,to:we-1,top:top(pts,3),frag:top(kills,1)[0]||null,matches:played}}

/* ---- post content ---- */
function promoContent(type,d){var b=brandName(),L=siteLink(),rv=S.settings.reveal,h=tags(),c={};
  if(type==='match'){var m=d,spon=m.sponsor?'⭐ Sponsored by '+m.sponsor:'';
    c.badge='NEW MATCH';c.title=m.title;c.rows=[['🎮','Mode',modeName(m.mode)],['🗺','Map',m.map],['🗓','Time',enTime(m.start)],['👥','Slots',m.slots+' (first come, first served)'],['🎁','Prize',m.prize||'Points + glory']];c.box='FREE ENTRY';c.cta='Register free 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🔥 NEW MATCH ALERT 🔥\n'+m.title+'\n\n🎮 Mode: '+modeName(m.mode)+'  |  🗺 Map: '+m.map+'\n🗓 '+enTime(m.start)+'\n👥 Only '+m.slots+' slots — first come, first served\n🎁 Prize: '+(m.prize||'Points + glory')+(spon?'\n'+spon:'')+'\n\n✅ 100% FREE entry — no fees, ever\n🔑 Room ID unlocks in the app '+rv+' min before start\n👉 Register now — link in bio\n\n'+h;
    c.yt='🔥 New '+modeName(m.mode)+' match on '+b+'!\n'+m.title+' — '+enTime(m.start)+' on '+m.map+'.\n'+m.slots+' slots, free entry'+(m.prize?', prize: '+m.prize:'')+'.\nRegister here 👉 '+L;
    c.wa='*🔥 NEW MATCH: '+m.title+'*\n🎮 '+modeName(m.mode)+' · 🗺 '+m.map+'\n🗓 '+enTime(m.start)+'\n👥 '+m.slots+' slots · ✅ FREE entry'+(m.prize?'\n🎁 '+m.prize:'')+'\n\n👉 Join here: '+L;}
  else if(type==='tourney'){var tr=d,st=tr.stages[0]||{count:0,qualify:0,start:now()};
    c.badge='TOURNAMENT';c.title=tr.name;c.rows=[['🎮','Mode',modeName(tr.mode)],['🗓','Starts',enTime(st.start)],['🏁','Format',st.count+' qualifier'+(st.count>1?'s':'')+' → top '+st.qualify+' → '+tr.finalsCount+' final'+(tr.finalsCount>1?'s':'')],['👥','Slots',tr.slots+' '+(tr.mode==='solo'?'players':'teams')],['🎁','Prize',tr.prize||'Trophy + glory']];c.box='FREE ENTRY';c.cta='Register free 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🏆 TOURNAMENT ANNOUNCEMENT 🏆\n'+tr.name+'\n\n🎮 '+modeName(tr.mode)+'  |  👥 '+tr.slots+' '+(tr.mode==='solo'?'players':'teams')+'\n🗓 Starts '+enTime(st.start)+'\n🏁 '+st.count+' qualifier match'+(st.count>1?'es':'')+' → top '+st.qualify+' go to the finals\n🎁 Prize: '+(tr.prize||'Trophy + glory')+(tr.sponsor?'\n⭐ Sponsored by '+tr.sponsor:'')+'\n\n✅ FREE to enter — captains register the team in the app\n👉 Link in bio\n\n'+h;
    c.yt='🏆 '+tr.name+' is open for registration!\n'+modeName(tr.mode)+' · starts '+enTime(st.start)+' · '+tr.slots+' slots · free entry.\nTop '+st.qualify+' from the qualifiers reach the finals.\nRegister 👉 '+L;
    c.wa='*🏆 '+tr.name+'*\n🎮 '+modeName(tr.mode)+' · 👥 '+tr.slots+' slots\n🗓 Starts '+enTime(st.start)+'\n🏁 Qualifiers → top '+st.qualify+' → Finals'+(tr.prize?'\n🎁 '+tr.prize:'')+'\n✅ FREE entry\n\n👉 Register: '+L;}
  else if(type==='founder'){var f=foundersLeft();
    c.badge='FOUNDER OFFER';c.title='Only '+f.left+' Founder spots left!';c.rows=[['🌟','Reward','Lifetime Founder badge'],['🎮','Play','Free custom-room matches'],['🏆','Climb','Leaderboards & MVP'],['💸','Cost','Zero. Always free.']];c.box=f.left+' / '+f.limit+' LEFT';c.cta='Claim yours 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🌟 BE A FOUNDER 🌟\nThe first '+f.limit+' players on '+b+' get a LIFETIME Founder badge — only '+f.left+' spots left!\n\n🎮 Free custom-room matches every week\n🏆 Leaderboards, MVP votes, missions & XP\n🔗 Invite your squad and earn Recruiter badges\n✅ No entry fee. Ever.\n\n👉 Register now — link in bio\n\n'+h;
    c.yt='🌟 Founder badge alert! The first '+f.limit+' players on '+b+' get a lifetime Founder badge — '+f.left+' spots left.\nFree matches, leaderboards, no entry fee.\nRegister 👉 '+L;
    c.wa='*🌟 Only '+f.left+' Founder spots left!*\nFirst '+f.limit+' players on '+b+' get a lifetime Founder badge.\n🎮 Free matches · 🏆 Leaderboards · ✅ No fees\n\n👉 Register: '+L;}
  else if(type==='results'){var m2=d,res=m2.results.slice().sort(function(a,b){return a.pos-b.pos}).slice(0,3),mv=mvpOf(m2),medal=['🥇','🥈','🥉'];
    var lines=res.map(function(r,i){var e=byId(m2.entries,r.eid);return medal[i]+' '+(e?entryName(e):'?')+' — '+r.pts+' pts ('+r.kills+' kills)'});var mvn=mv&&P(mv.pid)?P(mv.pid).ign:'';
    c.badge='RESULTS';c.title=m2.title;c.rows=res.map(function(r,i){var e=byId(m2.entries,r.eid);return [medal[i],(e?entryName(e):'?').slice(0,18),r.pts+' pts · '+r.kills+' kills']}).concat(mvn?[['⭐','MVP',mvn]]:[]);c.box='GG!';c.cta='Next match 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='🏆 RESULTS — '+m2.title+'\n\n'+lines.join('\n')+(mvn?'\n⭐ MVP: '+mvn:'')+'\n\nGG to everyone who played! 🔥\nWant to be on this list? Next match is free — link in bio\n\n'+h;
    c.yt='🏆 Results — '+m2.title+'\n'+lines.join('\n')+(mvn?'\n⭐ MVP: '+mvn:'')+'\nNext match 👉 '+L;
    c.wa='*🏆 RESULTS — '+m2.title+'*\n'+lines.join('\n')+(mvn?'\n⭐ MVP: '+mvn:'')+'\n\nNext match 👉 '+L;}
  else if(type==='weekly'){var w=weeklyData(),medal2=['🥇','🥈','🥉'],tl=w.top.map(function(x,i){return medal2[i]+' '+x.ign+' — '+x.v+' pts'});
    c.badge='WEEKLY RECAP';c.title='Week of '+enDate(w.from);c.rows=w.top.map(function(x,i){return [medal2[i],x.ign.slice(0,18),x.v+' pts']}).concat(w.frag?[['🎯','Top fragger',w.frag.ign+' · '+w.frag.v+' kills']]:[]).concat([['🎮','Matches played',String(w.matches)]]);c.box='TOP OF THE WEEK';c.cta='Join next week 👉 '+L.replace(/^https?:\/\//,'');
    c.ig='📊 WEEKLY RECAP ('+enDate(w.from)+' – '+enDate(w.to)+')\n\n'+(tl.length?tl.join('\n'):'No matches this week')+(w.frag?'\n🎯 Top fragger: '+w.frag.ign+' ('+w.frag.v+' kills)':'')+'\n🎮 '+w.matches+' matches played\n\nCan you top the board next week? Free entry — link in bio\n\n'+h;
    c.yt='📊 Weekly recap on '+b+'\n'+tl.join('\n')+(w.frag?'\n🎯 Top fragger: '+w.frag.ign:'')+'\nPlay next week 👉 '+L;
    c.wa='*📊 Weekly recap ('+enDate(w.from)+' – '+enDate(w.to)+')*\n'+(tl.join('\n')||'No matches this week')+(w.frag?'\n🎯 Top fragger: '+w.frag.ign:'')+'\n\n👉 Play next week: '+L;}
  return c}

/* ---- poster drawing (brand: black + red, with logo) ---- */
function promoCanvas(c,fmt){var W=1080,H=fmt==='square'?1080:fmt==='story'?1920:1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d');
  var g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#14060a');g.addColorStop(.55,'#3a0710');g.addColorStop(1,'#0b0b0f');x.fillStyle=g;x.fillRect(0,0,W,H);
  var rg=x.createRadialGradient(W*.85,H*.12,10,W*.85,H*.12,W*.7);rg.addColorStop(0,'rgba(255,40,40,.45)');rg.addColorStop(1,'rgba(255,40,40,0)');x.fillStyle=rg;x.fillRect(0,0,W,H);
  x.strokeStyle='rgba(255,60,60,.25)';x.lineWidth=3;for(var i=0;i<6;i++){x.beginPath();x.moveTo(W*(.55+i*.08),0);x.lineTo(W*(.15+i*.08),H);x.stroke()}
  var top=fmt==='story'?150:70,sc=fmt==='square'?.86:1;
  if(LOGO_IMG){try{x.save();x.beginPath();x.arc(70+80,top+80,80,0,7);x.clip();x.drawImage(LOGO_IMG,70,top,160,160);x.restore()}catch(e){}}
  x.fillStyle='#fff';x.font='bold 46px Rajdhani, Inter, sans-serif';x.fillText(brandName().toUpperCase(),260,top+70);
  x.fillStyle='#ff4d4d';x.font='bold 30px Inter, sans-serif';x.fillText('FREE TOURNAMENTS · NO ENTRY FEE',260,top+118);
  var y=top+230;x.fillStyle='#ff2d2d';roundRect(x,70,y,x.measureText(c.badge).width+80,64,32);x.font='bold 34px Inter, sans-serif';var bw=x.measureText(c.badge).width;roundRect(x,70,y,bw+64,64,32);x.fill();x.fillStyle='#fff';x.fillText(c.badge,102,y+45);
  y+=120;x.fillStyle='#fff';x.font='bold '+Math.round(96*sc)+'px Rajdhani, Inter, sans-serif';y=wrapLines(x,c.title,70,y+40,W-140,Math.round(100*sc),3);
  y+=30;(c.rows||[]).slice(0,6).forEach(function(r){x.fillStyle='rgba(0,0,0,.4)';roundRect(x,70,y,W-140,Math.round(104*sc),24);x.fill();
    x.font=Math.round(46*sc)+'px sans-serif';x.fillStyle='#fff';x.fillText(r[0],100,y+Math.round(68*sc));
    x.fillStyle='rgba(255,255,255,.65)';x.font='600 '+Math.round(32*sc)+'px Inter, sans-serif';x.fillText(r[1],180,y+Math.round(64*sc));
    x.fillStyle='#fff';x.font='bold '+Math.round(36*sc)+'px Inter, sans-serif';var tx=String(r[2]);while(x.measureText(tx).width>W-560&&tx.length>4)tx=tx.slice(0,-2);if(tx!==String(r[2]))tx+='…';x.textAlign='right';x.fillText(tx,W-100,y+Math.round(66*sc));x.textAlign='left';
    y+=Math.round(122*sc)});
  var by=fmt==='story'?H-420:H-240;x.fillStyle='#ffb020';x.font='bold 40px Inter, sans-serif';var boxw=x.measureText(c.box).width+70;roundRect(x,70,by,boxw,76,20);x.fill();x.fillStyle='#1a0a00';x.fillText(c.box,105,by+52);
  x.fillStyle='#fff';x.font='bold 40px Inter, sans-serif';x.fillText(c.cta,70,by+150);
  return cv}
function wrapLines(x,t,X,Y,maxW,lh,maxL){var w=String(t).split(' '),line='',y=Y,n=0;for(var i=0;i<w.length;i++){var test=line+w[i]+' ';if(x.measureText(test).width>maxW&&line){x.fillText(line,X,y);n++;line=w[i]+' ';y+=lh;if(n>=maxL-1){line=w.slice(i).join(' ');while(x.measureText(line+'…').width>maxW&&line.length>3)line=line.slice(0,-1);if(i<w.length-1||line!==w[i])line+=(line===w.slice(i).join(' ')?'':'…');break}}else line=test}x.fillText(line,X,y);return y+lh*.4}

/* ---- the promo modal ---- */
var PROMO={type:null,data:null,fmt:'post',tab:'ig',url:''};
function openPromo(type,data){PROMO.type=type;PROMO.data=data;PROMO.fmt='post';PROMO.tab='ig';paintPromo()}
function paintPromo(){var c=promoContent(PROMO.type,PROMO.data),cv=promoCanvas(c,PROMO.fmt);PROMO.url=cv.toDataURL('image/png');PROMO.c=c;
  var cap=PROMO.tab==='ig'?c.ig:PROMO.tab==='yt'?c.yt:c.wa;
  modal('<div class="row between"><h2>📣 '+t('promoPost')+'</h2><button class="btn sm sec" data-a="mclose">✕</button></div>'+
   '<div class="seg">'+[['post','4:5 Post'],['square','1:1 Square'],['story','9:16 Story']].map(function(f){return '<button class="'+(PROMO.fmt===f[0]?'on':'')+'" data-a="promoFmt" data-v="'+f[0]+'">'+f[1]+'</button>'}).join('')+'</div>'+
   '<img id="promoImg" src="'+PROMO.url+'" alt="" style="width:100%;border-radius:12px;max-height:52vh;object-fit:contain;background:#000">'+
   '<button class="btn" data-a="promoShareImg">📤 '+t('shareImage')+'</button>'+
   '<div class="seg">'+[['ig','📸 Instagram'],['yt','▶ YouTube'],['wa','💬 WhatsApp']].map(function(f){return '<button class="'+(PROMO.tab===f[0]?'on':'')+'" data-a="promoTab" data-v="'+f[0]+'">'+f[1]+'</button>'}).join('')+'</div>'+
   '<textarea id="promoCap" rows="9">'+esc(cap)+'</textarea>'+
   '<div class="grid2"><button class="btn sec" data-copy-ta="promoCap">📋 '+t('copyCaption')+'</button>'+
   (PROMO.tab==='wa'?'<a class="btn" style="text-decoration:none;background:#25D366;color:#062" href="https://wa.me/?text='+encodeURIComponent(cap)+'" target="_blank" rel="noopener">💬 WhatsApp</a>':'<button class="btn sec" data-a="promoShareAll">📤 '+t('shareBoth')+'</button>')+'</div>'+
   '<p class="tiny muted">'+t(PROMO.tab==='ig'?'tipIg':PROMO.tab==='yt'?'tipYt':'tipWa')+'</p>')}
function promoFile(){var bin=atob(PROMO.url.split(',')[1]),arr=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);var name=(PROMO.type||'post')+'-'+PROMO.fmt+'.png';var blob=new Blob([arr],{type:'image/png'});var f=null;try{f=new File([blob],name,{type:'image/png'})}catch(e){}return {blob:blob,file:f,name:name}}
function promoShare(withText){var p=promoFile(),cap=$('promoCap')?$('promoCap').value:'';
  if(p.file&&navigator.canShare&&navigator.canShare({files:[p.file]})){var o={files:[p.file]};if(withText)o.text=cap;navigator.share(o).catch(function(){});if(withText)copyText(cap);return}
  try{var a=document.createElement('a');a.href=URL.createObjectURL(p.blob);a.download=p.name;document.body.appendChild(a);a.click();setTimeout(function(){a.remove()},500)}catch(e){}
  if(withText)copyText(cap);toast(t('imgSaved'))}
function promoStudioCard(){var f=foundersLeft(),up=S.matches.filter(function(m){return matchStatus(m)==='upcoming'}).sort(function(a,b){return a.start-b.start})[0],last=S.matches.filter(function(m){return m.status==='completed'&&m.results.length}).sort(function(a,b){return b.start-a.start})[0],tr=S.tourneys.slice(-1)[0];
  return '<h2>📣 '+t('promoStudio')+'</h2><div class="card st"><p class="small muted">'+t('promoNote')+'</p><div class="grid2">'+
   (f.left>0?'<button class="btn sec sm" data-a="promo" data-k="founder">🌟 Founder ('+f.left+' left)</button>':'')+
   '<button class="btn sec sm" data-a="promo" data-k="weekly">📊 '+t('weeklyRecap')+'</button>'+
   (up?'<button class="btn sec sm" data-a="promo" data-k="match" data-id="'+up.id+'">🔥 '+t('nextMatchPost')+'</button>':'')+
   (last?'<button class="btn sec sm" data-a="promo" data-k="results" data-id="'+last.id+'">🏆 '+t('lastResults')+'</button>':'')+
   (tr?'<button class="btn sec sm" data-a="promo" data-k="tourney" data-id="'+tr.id+'">🏆 '+esc(tr.name.slice(0,16))+'</button>':'')+'</div></div>'}
