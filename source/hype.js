/* no money anywhere: the app is 100% free (same rule as the yt-ai function) */
var MONEY_RE=/(₹|\$\s?\d|\brs\.?\s?\d|\binr\b|rupee|rupay|\bcash\b|real money|\bmoney\b|paisa|paise|withdraw|wallet|my balance|balance\s*[:₹\d]|refer\s*(&|and)?\s*earn|\bearn(ing|ings)?\s+(money|cash|₹|rs|\d|daily|real|paisa|online)|kamao|kamai|\bpaytm\b|\bupi\b|\bbet(ting)?\b|\bgambl|prize ?pool|\bwin(ning)?\s+(rs|₹|\d+\s?(k|rs|rupees?))|\d+\s?(rs|rupees?)\b|per kill \d)/i;
function noMoneyC(x){return !MONEY_RE.test(String(x||''))}
/* ============ HYPE posters: AI background + bold tournament-poster layout, different every time ============ */
var HYPE_PAL=[
  {n:'Gold rush',a:'#FFD21F',b:'#E8141B',c:'#FFFFFF',d:'#111111'},
  {n:'Neon night',a:'#22E7FF',b:'#FF2E88',c:'#FFFFFF',d:'#0A0A1A'},
  {n:'Lava',a:'#FF9A1F',b:'#D7140F',c:'#FFF4D6',d:'#1A0700'},
  {n:'Toxic',a:'#B8FF1F',b:'#111111',c:'#FFFFFF',d:'#0B1400'},
  {n:'Royal',a:'#FFC83D',b:'#6B2BFF',c:'#FFFFFF',d:'#120626'},
  {n:'Ice storm',a:'#E9FBFF',b:'#1E7BFF',c:'#FFFFFF',d:'#04163A'},
  {n:'Cherry',a:'#FFE14D',b:'#FF2D6F',c:'#FFFFFF',d:'#1A0010'},
  {n:'Jungle',a:'#FFE600',b:'#00A651',c:'#FFFFFF',d:'#00160A'}];
var HYPE_KIND={
  match:{script:['Custom Match','Room Match','Battle Time','Tonight\'s Match'],head:[['100%','FREE ENTRY'],['NEW','MATCH'],['ZERO','ENTRY FEE'],['CUSTOM','ROOM'],['BOOK','YOUR SLOT']],sub:['No Entry Fees','Only Skill Matters','Free · Fair · Fun','Limited Slots'],cta:['JOIN NOW!','REGISTER FREE','BOOK SLOT','PLAY NOW!'],end:['Be a Part of Our Tournament','See You in the Room','Squad Up & Drop In','Show Your Skills']},
  tourney:{script:['Tournament','Championship','Grand Battle','Cup'],head:[['100%','FREE ENTRY'],['BIG','TOURNAMENT'],['FREE','TOURNAMENT'],['ROAD TO','FINALS']],sub:['No Entry Fees','Qualify · Fight · Win','Only Skill Matters','Free · Fair · Fun'],cta:['JOIN NOW!','REGISTER FREE','ENTER NOW!'],end:['Be a Part of Our Tournament','Fight for the Crown','Your Squad. Your Glory.']},
  founder:{script:['Founder Offer','Early Access','Join the Club'],head:[['FOUNDER','BADGE'],['100%','FREE ENTRY'],['BE A','FOUNDER']],sub:['Lifetime Badge','No Entry Fees','Limited Spots'],cta:['JOIN NOW!','CLAIM IT!','REGISTER FREE'],end:['Be a Part of Our Tournament','Only the First Players','Free Forever']},
  results:{script:['Match Results','Winners','GG!'],head:[['MATCH','RESULTS'],['GG','WINNERS'],['TOP 3','PLAYERS']],sub:['Well Played','Congratulations','Next Match is Free'],cta:['PLAY NEXT!','JOIN NOW!','BEAT THEM!'],end:['Your Name Could Be Here','See You Next Match','Free · Fair · Fun']},
  weekly:{script:['Weekly Recap','This Week','Top Players'],head:[['WEEKLY','TOP 3'],['WEEK','CHAMPIONS'],['TOP','FRAGGERS']],sub:['Free · Fair · Fun','Can You Beat Them?','New Week, New Chance'],cta:['PLAY NOW!','JOIN NOW!'],end:['Climb the Leaderboard','Be a Part of Our Tournament']},
  lfg:{script:['Team Finder','Free Agent','Ready to Play'],head:[['LOOKING','FOR TEAM'],['PLAYER','AVAILABLE'],['READY','TO JOIN']],sub:['Captains, Invite Me','Let\'s Squad Up','Skill Ready'],cta:['INVITE ME!','SQUAD UP!'],end:['Find Me on the App','Let\'s Win Together']},
  recruit:{script:['Recruiting','Join Our Squad','Team Up'],head:[['SQUAD','RECRUITING'],['WE NEED','PLAYERS'],['JOIN','OUR TEAM']],sub:['Apply on the App','Skill Over Everything','Free to Join'],cta:['APPLY NOW!','JOIN US!'],end:['Let\'s Win Together','Your New Squad Awaits']},
  season:{script:['Hall of Fame','Season Champions','Legends'],head:[['SEASON','CHAMPIONS'],['HALL OF','FAME'],['THE','LEGENDS']],sub:['New Season Starts Now','Respect the Grind','GG to Everyone'],cta:['PLAY SEASON NOW!','JOIN NOW!'],end:['Your Name Could Be Here','Be a Part of Our Tournament']}};
function hypeKind(c){var b=String(c.badge||'').toUpperCase();return /RESULT/.test(b)?'results':/WEEK/.test(b)?'weekly':/FOUNDER/.test(b)?'founder':/TOURNA/.test(b)?'tourney':/LOOKING/.test(b)?'lfg':/RECRUIT|NEED/.test(b)?'recruit':/HALL|SEASON/.test(b)?'season':'match'}
function rnd(n){return Math.floor(Math.random()*n)}
/* pick a look that was not used in the last few posters */
function hypeVariant(){var h=[];try{h=JSON.parse(localStorage.getItem('ab.hypeHist')||'[]')}catch(e){}
  var v,key,tries=0;do{v={p:rnd(HYPE_PAL.length),h:rnd(5),s:rnd(4),c:rnd(4),e:rnd(4),sub:rnd(4),lay:rnd(3),seed:rnd(1e9),badge:rnd(3)};key=v.p+'-'+v.lay+'-'+v.h}while(h.indexOf(key)>=0&&++tries<30);
  h.unshift(key);try{localStorage.setItem('ab.hypeHist',JSON.stringify(h.slice(0,8)))}catch(e){}return v}
function hypeName(v){return HYPE_PAL[v.p%HYPE_PAL.length].n+' · '+['Classic','Split','Stack'][v.lay%3]}
var HYPE_FONTS=null;
function hypeFonts(){if(HYPE_FONTS)return HYPE_FONTS;
  try{var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Anton&family=Kaushan+Script&display=swap';document.head.appendChild(l)}catch(e){}
  HYPE_FONTS=new Promise(function(res){var done=false,fin=function(){if(!done){done=true;res()}};setTimeout(fin,3500);
    try{Promise.all([document.fonts.load('100px Anton'),document.fonts.load('60px "Kaushan Script"')]).then(fin,fin)}catch(e){fin()}});return HYPE_FONTS}
function seeded(s){return function(){s=(s*1664525+1013904223)%4294967296;return s/4294967296}}
function brush(x,X,Y,w,h,col,R){x.save();x.fillStyle=col;x.beginPath();var n=26;
  x.moveTo(X,Y+h*0.12);for(var i=0;i<=n;i++)x.lineTo(X+w*i/n,Y+(R()*h*0.14));
  for(var j=0;j<=6;j++)x.lineTo(X+w+(R()*24-6),Y+h*j/6);
  for(var k=n;k>=0;k--)x.lineTo(X+w*k/n,Y+h-(R()*h*0.14));
  for(var q=6;q>=0;q--)x.lineTo(X-(R()*24-6),Y+h*q/6);x.closePath();x.fill();
  x.globalAlpha=.18;x.fillStyle='#000';for(var s=0;s<7;s++){var yy=Y+h*(.15+R()*.7);x.fillRect(X+w*R()*.3,yy,w*(.2+R()*.5),2+R()*5)}x.restore()}
function crown(x,cx,cy,s,col){x.save();x.fillStyle=col;x.strokeStyle='rgba(0,0,0,.45)';x.lineWidth=s*.06;x.beginPath();x.moveTo(cx-s,cy+s*.5);x.lineTo(cx-s*1.05,cy-s*.35);x.lineTo(cx-s*.5,cy+s*.05);x.lineTo(cx,cy-s*.6);x.lineTo(cx+s*.5,cy+s*.05);x.lineTo(cx+s*1.05,cy-s*.35);x.lineTo(cx+s,cy+s*.5);x.closePath();x.fill();x.stroke();
  [[-1.05,-.35],[0,-.6],[1.05,-.35]].forEach(function(p){x.beginPath();x.arc(cx+p[0]*s,cy+p[1]*s,s*.14,0,7);x.fill()});x.restore()}
function shield(x,cx,cy,s,lines,pal,style){x.save();
  var gold=x.createLinearGradient(cx-s,cy-s,cx+s*0.6,cy+s);gold.addColorStop(0,'#FFF6C0');gold.addColorStop(.25,'#F2B629');gold.addColorStop(.5,'#FFE58A');gold.addColorStop(.72,'#C98A12');gold.addColorStop(1,'#7A4A00');
  // laurel wings
  x.fillStyle=gold;for(var side=-1;side<=1;side+=2)for(var i=0;i<6;i++){var a=(-0.2+i*0.32),rx=cx+side*(s*0.95+Math.cos(a)*s*0.05),ry=cy-s*0.55+i*s*0.3;x.save();x.translate(rx,ry);x.rotate(side*(0.9-i*0.18));x.beginPath();x.ellipse(0,0,s*0.28,s*0.1,0,0,7);var lf=x.createLinearGradient(0,-s*0.1,0,s*0.1);lf.addColorStop(0,'#FFE58A');lf.addColorStop(1,'#B07400');x.fillStyle=lf;x.fill();x.lineWidth=s*0.02;x.strokeStyle='#5A3600';x.stroke();x.restore()}
  // shield
  x.beginPath();if(style===1){x.arc(cx,cy,s*0.92,0,7)}else if(style===2){for(var k=0;k<6;k++){var ang=Math.PI/6+k*Math.PI/3;x.lineTo(cx+Math.cos(ang)*s*0.95,cy+Math.sin(ang)*s*0.95)}}
  else{x.moveTo(cx-s*0.85,cy-s*0.75);x.lineTo(cx+s*0.85,cy-s*0.75);x.lineTo(cx+s*0.8,cy+s*0.2);x.quadraticCurveTo(cx+s*0.6,cy+s*0.8,cx,cy+s*1.05);x.quadraticCurveTo(cx-s*0.6,cy+s*0.8,cx-s*0.8,cy+s*0.2)}
  x.closePath();x.fillStyle=gold;x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=30;x.fill();x.shadowBlur=0;x.lineWidth=s*0.05;x.strokeStyle='#5A3600';x.stroke();
  x.save();x.clip();var inn=x.createRadialGradient(cx,cy-s*0.2,s*0.1,cx,cy,s*0.75);inn.addColorStop(0,'#3b2400');inn.addColorStop(1,'#120a00');x.fillStyle=inn;x.beginPath();x.arc(cx,cy+s*0.02,s*0.68,0,7);x.fill();x.lineWidth=s*0.05;x.strokeStyle='#FFE58A';x.stroke();x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.ellipse(cx-s*0.25,cy-s*0.55,s*0.5,s*0.16,-0.4,0,7);x.fill();x.restore();
  crown(x,cx,cy-s*1.0,s*0.36,'#FFD84A');
  x.textAlign='center';x.fillStyle='#FFE27A';var fs=s*0.34;lines.forEach(function(l,i){x.font=Math.round(fs)+'px Anton, Impact, sans-serif';while(x.measureText(l).width>s*1.25&&fs>14){fs-=2;x.font=Math.round(fs)+'px Anton, Impact, sans-serif'}});
  lines.forEach(function(l,i){var y=cy-(lines.length-1)*fs*0.55+i*fs*1.1+fs*0.36;text3d(x,l,cx,y,{size:fs,base:'#F7C443',face:GOLD,side:'#4A2C00',stroke:'#1E1000',strokeW:fs*0.12,depth:fs*0.09})});
  x.fillStyle='#FFE27A';x.font=Math.round(s*0.22)+'px sans-serif';x.fillText('★',cx,cy+s*0.62);x.restore()}
/* 3D text: extruded side + metal gradient face + bevel highlight + outline */
function hx(h){h=String(h||'#ffffff');if(h[0]!=='#')return h;var n=parseInt(h.slice(1),16);return [n>>16,n>>8&255,n&255]}
function mix(h,f){var c=hx(h);if(!Array.isArray(c))return h;function m(v){return Math.max(0,Math.min(255,Math.round(f<0?v*(1+f):v+(255-v)*f)))}return 'rgb('+m(c[0])+','+m(c[1])+','+m(c[2])+')'}
function text3d(x,t,X,Y,o){var sz=o.size,top=Y-sz*0.88,d=Math.max(2,Math.round(o.depth==null?sz*0.07:o.depth)),side=o.side||mix(o.base,-0.6),ang=o.dx==null?0.45:o.dx;
  x.save();x.lineJoin='round';x.miterLimit=2;
  // soft drop shadow
  x.save();x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=sz*0.18;x.shadowOffsetY=sz*0.06;x.fillStyle='rgba(0,0,0,.6)';x.fillText(t,X+d*ang,Y+d);x.restore();
  // extruded side
  for(var i=d;i>0;i--){x.fillStyle=i===d?mix(side,-0.35):side;x.fillText(t,X+i*ang,Y+i);if(o.stroke){x.lineWidth=o.strokeW||sz*0.08;x.strokeStyle=o.stroke;x.strokeText(t,X+i*ang,Y+i)}}
  // outline
  if(o.stroke){x.lineWidth=o.strokeW||sz*0.08;x.strokeStyle=o.stroke;x.strokeText(t,X,Y)}
  // metal face
  var g=x.createLinearGradient(0,top,0,Y+sz*0.05),f=o.face||[mix(o.base,0.55),o.base,mix(o.base,-0.25)];g.addColorStop(0,f[0]);g.addColorStop(0.52,f[1]);g.addColorStop(0.53,mix(f[1],-0.08));g.addColorStop(1,f[2]);x.fillStyle=g;x.fillText(t,X,Y);
  // gloss on the top half
  x.save();x.beginPath();x.rect(-5000,top-sz,10000,sz*0.48+sz);x.clip();var gl=x.createLinearGradient(0,top,0,top+sz*0.48);gl.addColorStop(0,'rgba(255,255,255,'+(o.gloss==null?0.45:o.gloss)+')');gl.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gl;x.fillText(t,X,Y);x.restore();
  // bevel edge
  x.lineWidth=Math.max(1.5,sz*0.012);x.strokeStyle='rgba(255,255,255,'+(o.edge==null?0.55:o.edge)+')';x.strokeText(t,X,Y);
  x.restore()}
var GOLD=['#FFF7C8','#F7C443','#9A5D00'];
/* the words of one poster (same for the app's own drawing and the full AI poster) */
function hypeWords(c,v){var K=HYPE_KIND[c.kind||hypeKind(c)]||HYPE_KIND.match,HEAD=c.kind==='founder'&&c.title&&/Only (\d+)/.test(c.title)&&v.h%2?['ONLY '+RegExp.$1,'SPOTS LEFT']:K.head[v.h%K.head.length];
  return {brand:brandName().toUpperCase(),script:K.script[v.s%K.script.length],head1:HEAD[0],head2:HEAD[1],sub:K.sub[v.sub%K.sub.length],badge:String(c.badge||'').toUpperCase(),title:noMoneyC(c.title)?String(c.title||''):'',
    rows:(c.rows||[]).filter(function(r){return noMoneyC(r[1]+' '+r[2])}).slice(0,3).map(function(r){return (String(r[1]||'').length<10?r[1]+': ':'')+r[2]}),cta:K.cta[v.c%K.cta.length],end:K.end[v.e%K.end.length],link:String(siteLink()||'').replace(/^https?:\/\//,'').replace(/\/$/,'')}}
function fitF(x,t,max,w,fam){var s=max;x.font=s+'px '+fam;while(s>16&&x.measureText(t).width>w){s-=3;x.font=s+'px '+fam}return s}
function hypeCanvas(c,fmt,v,bg){var W=1080,H=fmt==='square'?1080:fmt==='story'?1920:1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d');
  var P=HYPE_PAL[v.p%HYPE_PAL.length],R=seeded(v.seed||7),WD=hypeWords(c,v),HEAD=[WD.head1,WD.head2],SCRIPT=WD.script,SUB=WD.sub,CTA=WD.cta,END=WD.end;
  var AF='Anton, Impact, "Arial Black", sans-serif',SF='"Kaushan Script", "Brush Script MT", cursive',IF='Inter, Arial, sans-serif';
  // background
  if(bg){var r=Math.max(W/bg.naturalWidth,H/bg.naturalHeight),dw=bg.naturalWidth*r,dh=bg.naturalHeight*r;try{x.filter='saturate(1.25) contrast(1.08)'}catch(e){}x.drawImage(bg,(W-dw)/2,(H-dh)/2,dw,dh);try{x.filter='none'}catch(e){}}
  else{var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0d1b3a');g.addColorStop(.6,'#3a1d4f');g.addColorStop(1,'#120d1f');x.fillStyle=g;x.fillRect(0,0,W,H);
    x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.moveTo(0,H*.72);for(var i=0;i<=12;i++)x.lineTo(W*i/12,H*(.62+R()*.1));x.lineTo(W,H);x.lineTo(0,H);x.fill()}
  var sh=x.createLinearGradient(0,0,0,H);sh.addColorStop(0,'rgba(0,0,0,.55)');sh.addColorStop(.35,'rgba(0,0,0,.15)');sh.addColorStop(.7,'rgba(0,0,0,.25)');sh.addColorStop(1,'rgba(0,0,0,.75)');x.fillStyle=sh;x.fillRect(0,0,W,H);
  // corner slashes
  x.fillStyle=P.a;x.beginPath();x.moveTo(0,0);x.lineTo(150,0);x.lineTo(0,90);x.fill();x.beginPath();x.moveTo(W,H);x.lineTo(W-170,H);x.lineTo(W,H-100);x.fill();
  var top=fmt==='story'?240:fmt==='square'?24:44,bot=fmt==='story'?250:fmt==='square'?20:40,k=(H-top-bot)/1230;var Y=function(y){return top+y*k};
  // header: logo + brand (left) · script word + crown (right)
  var lg=118*Math.min(1,k+.1);if(LOGO_IMG){try{x.save();x.beginPath();x.arc(60+lg/2,Y(10)+lg/2,lg/2,0,7);x.closePath();x.clip();x.drawImage(LOGO_IMG,60,Y(10),lg,lg);x.restore();x.strokeStyle=P.a;x.lineWidth=5;x.beginPath();x.arc(60+lg/2,Y(10)+lg/2,lg/2+3,0,7);x.stroke()}catch(e){}}
  x.textAlign='left';x.fillStyle='#fff';var bf=fitF(x,brandName().toUpperCase(),58,400,AF);x.save();x.translate(60+lg+22,Y(10)+lg*0.62);x.transform(1,0,-0.18,1,0,0);text3d(x,brandName().toUpperCase(),0,0,{size:bf,base:'#FFFFFF',face:['#FFFFFF','#F1F1F1','#BDBDBD'],side:'#222',stroke:'#000',strokeW:bf*0.12,depth:bf*0.09});x.restore();
  x.fillStyle=P.a;x.fillRect(60+lg+22,Y(10)+lg*0.62+12,Math.min(400,x.measureText(brandName().toUpperCase()).width),10);
  x.textAlign='right';var sf=fitF(x,SCRIPT,96*Math.min(1,k+.05),470,SF);x.save();x.translate(W-40,Y(100));x.rotate(-0.06);text3d(x,SCRIPT,0,0,{size:sf,base:'#FFFFFF',face:['#FFFFFF','#FFFFFF','#D9D9D9'],side:'#111',stroke:'#000',strokeW:sf*0.1,depth:sf*0.06,gloss:0.2});
  x.strokeStyle=P.a;x.lineWidth=7;x.beginPath();x.moveTo(-x.measureText(SCRIPT).width*0.9,18);x.quadraticCurveTo(-x.measureText(SCRIPT).width*0.4,36,0,10);x.stroke();x.restore();
  crown(x,W-40-Math.min(470,x.measureText(SCRIPT).width)*0.5,Y(100)-sf*0.95,26,P.a);
  // brush banner with the big headline
  var lay=v.lay%3,bx=lay===1?40:90,bw=lay===1?W-80:W-180,by=Y(150),bh=310*k;
  brush(x,bx,by,bw,bh,P.a,R);
  var l1=HEAD[0],l2=HEAD[1],f1=fitF(x,l1,Math.round(140*k),bw-140,AF);x.textAlign='center';x.save();x.translate(W/2,by+bh*0.44);x.rotate(-0.025);text3d(x,l1,0,0,{size:f1,base:'#2A2A2A',face:['#4A4A4A','#141414','#000000'],side:mix(P.a,-0.55),stroke:null,depth:f1*0.08,gloss:0.25,edge:0.25});x.restore();
  var f2=fitF(x,l2,Math.round(150*k),bw-70,AF);x.save();x.translate(W/2,by+bh*0.44+f2*0.98);x.rotate(-0.03);x.transform(1,0,-0.12,1,0,0);text3d(x,l2,0,0,{size:f2,base:P.b,side:mix(P.b,-0.65),stroke:'#FFFFFF',strokeW:f2*0.11,depth:f2*0.09});x.restore();
  // script sub line
  x.textAlign='center';var subF=fitF(x,SUB,Math.round(78*k),W-260,SF);x.save();x.translate(W/2,Y(528));x.rotate(-0.03);text3d(x,SUB,0,0,{size:subF,base:'#FFFFFF',face:['#FFFFFF','#FFFFFF','#DADADA'],side:'#111',stroke:'#000',strokeW:subF*0.12,depth:subF*0.07,gloss:0.15});x.restore();
  x.fillStyle=P.a;x.fillRect(W/2-240,Y(548),480,6);
  // middle: badge + info
  var badgeTxt=String(c.badge||'').toUpperCase().split(' '),bl=badgeTxt.length>2?[badgeTxt.slice(0,Math.ceil(badgeTxt.length/2)).join(' '),badgeTxt.slice(Math.ceil(badgeTxt.length/2)).join(' ')]:badgeTxt;
  var rows=(c.rows||[]).filter(function(r){return noMoneyC(r[1]+' '+r[2])}).slice(0,lay===2?1:3),title=noMoneyC(c.title)?String(c.title||''):'';
  function rowLine(r,X,yy,size,maxW,center){var lab=String(r[1]||'').toUpperCase()+'  ',val=String(r[2]||'');x.font='800 '+Math.round(size*0.62)+'px '+IF;var lw=x.measureText(lab).width;
    var vs=fitF(x,val,Math.round(size),maxW-lw,AF),vw=x.measureText(val).width,sx=center?X-(lw+vw)/2:X;x.textAlign='left';
    x.font='800 '+Math.round(size*0.62)+'px '+IF;x.fillStyle=P.a;x.fillText(lab,sx,yy);x.font=vs+'px '+AF;text3d(x,val,sx+lw,yy,{size:vs,base:'#FFFFFF',face:['#FFFFFF','#F4F4F4','#BFBFBF'],side:'#151515',stroke:'#000',strokeW:vs*0.14,depth:vs*0.07,gloss:0.2})}
  if(lay===2){var ms2=88*k;shield(x,W/2,Y(690),ms2,bl,P,v.badge%3);x.textAlign='center';var tf2=fitF(x,title,Math.round(80*k),W-160,AF);text3d(x,title,W/2,Y(850),{size:tf2,base:P.a,side:mix(P.a,-0.7),stroke:'#000',strokeW:tf2*0.1,depth:tf2*0.08});
    if(rows[0])rowLine(rows[0],W/2,Y(905),46*k,W-200,true)}
  else{var ms=118*k,cx0=lay===1?W-260:250,infoX=lay===1?60:470,infoW=lay===1?(W-260-118*k*1.6)-infoX:W-infoX-50;shield(x,cx0,Y(760),ms,bl,P,v.badge%3);
    x.fillStyle=P.a;x.fillRect(lay===1?cx0-ms*1.48:infoX-36,Y(620),6,Y(905)-Y(620));
    x.textAlign='left';var tf=fitF(x,title,Math.round(78*k),infoW,AF);text3d(x,title,infoX,Y(620)+tf*0.86,{size:tf,base:P.a,side:mix(P.a,-0.7),stroke:'#000',strokeW:tf*0.1,depth:tf*0.08});
    var ry=Y(620)+tf*0.86+14,rh=Math.min(78*k,(Y(905)-ry)/Math.max(1,rows.length));rows.forEach(function(r,i){rowLine(r,infoX,ry+rh*(i+1)-rh*0.2,rh*0.72,infoW,false)})}
  // CTA button + arrow + speed lines
  var cy=Y(935),ch=108*Math.min(1,k+.05),cf=fitF(x,CTA,Math.round(96*Math.min(1,k+.05)),560,AF),cw=Math.min(W-280,x.measureText(CTA).width+120),cx=W/2-cw/2+30;
  x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=24;var cg=x.createLinearGradient(0,cy,0,cy+ch);cg.addColorStop(0,'#FF5A5A');cg.addColorStop(.5,'#E3101A');cg.addColorStop(1,'#8E0008');x.fillStyle=cg;rr(x,cx,cy,cw,ch,28);x.fill();x.restore();x.save();rr(x,cx+8,cy+6,cw-16,ch*0.42,22);x.clip();var cgl=x.createLinearGradient(0,cy,0,cy+ch*0.45);cgl.addColorStop(0,'rgba(255,255,255,.45)');cgl.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=cgl;x.fillRect(cx,cy,cw,ch);x.restore();
  x.lineWidth=6;x.strokeStyle='#fff';rr(x,cx,cy,cw,ch,28);x.stroke();x.textAlign='center';x.fillStyle='#fff';x.save();x.translate(cx+cw/2,cy+ch*0.74);x.transform(1,0,-0.1,1,0,0);text3d(x,CTA,0,0,{size:cf,base:'#FFFFFF',face:['#FFFFFF','#FFFFFF','#FFD9D9'],side:'#5A0000',stroke:'#3A0000',strokeW:cf*0.1,depth:cf*0.08,gloss:0.3});x.restore();
  x.save();x.strokeStyle='#fff';x.lineWidth=16;x.lineCap='round';x.beginPath();x.moveTo(cx-150,cy-50);x.quadraticCurveTo(cx-150,cy+ch*0.55,cx-40,cy+ch*0.55);x.stroke();x.fillStyle='#fff';x.beginPath();x.moveTo(cx-14,cy+ch*0.55);x.lineTo(cx-62,cy+ch*0.55-32);x.lineTo(cx-62,cy+ch*0.55+32);x.closePath();x.fill();
  x.lineWidth=9;[[-30,0],[0,8],[30,16]].forEach(function(o){x.beginPath();x.moveTo(cx+cw+30,cy+ch/2+o[0]);x.lineTo(cx+cw+90,cy+ch/2+o[0]*1.6-10+o[1]);x.stroke()});x.restore();
  // ending script + app link
  x.textAlign='center';var endF=fitF(x,END,Math.round(70*k),W-160,SF);x.save();x.translate(W/2,Y(1118));x.rotate(-0.025);text3d(x,END,0,0,{size:endF,base:'#FFFFFF',face:['#FFFFFF','#FFFFFF','#DADADA'],side:'#111',stroke:'#000',strokeW:endF*0.12,depth:endF*0.07,gloss:0.15});x.restore();
  x.fillStyle=P.a;x.fillRect(W/2-220,Y(1134),440,6);
  var link=String(siteLink()||'').replace(/^https?:\/\//,'');if(link){x.font='800 '+Math.round(34*Math.min(1,k+.1))+'px '+IF;var lw2=x.measureText('🔗 '+link).width+50,lyy=Y(1160);x.fillStyle='rgba(0,0,0,.72)';rr(x,W/2-lw2/2,lyy,lw2,54,27);x.fill();x.fillStyle='#fff';x.fillText('🔗 '+link,W/2,lyy+38)}
  return cv}

/* ---------- AI backgrounds: admin makes a new one each time; everyone else re-uses the pool ---------- */
var HYPE_BG={};
function hypeImg(url){return new Promise(function(res){var im=new Image();im.crossOrigin='anonymous';var t0=setTimeout(function(){res(null)},12000);im.onload=function(){clearTimeout(t0);res(im)};im.onerror=function(){clearTimeout(t0);res(null)};im.src=url})}
function bgPool(){var p=cfg('bgPool',[]);return Array.isArray(p)?p.filter(function(u){return /^https:\/\//.test(u)}):[]}
async function hypeBg(kind,fresh){
  if(fresh&&isAdmin()&&cfg('aiPosters',true)!==false){
    try{var r=await sb.functions.invoke('yt-ai?a=bg',{body:{kind:kind,seed:rnd(1e9)}});
      if(!r.error&&r.data&&r.data.image){var im=await hypeImg(r.data.image);
        if(im){hypeSavePool(r.data.image);return im}}}catch(e){}}
  var pool=bgPool();if(!pool.length)return null;var last='';try{last=localStorage.getItem('ab.lastBg')||''}catch(e){}
  var pick=pool.filter(function(u){return u!==last});pick=pick.length?pick:pool;var u=pick[rnd(pick.length)];try{localStorage.setItem('ab.lastBg',u)}catch(e){}
  return await hypeImg(u)}
async function hypeSavePool(dataUrl){try{var bin=atob(dataUrl.split(',')[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
  var path='bg/'+Date.now()+'.jpg',up=await sb.storage.from('banners').upload(path,new Blob([a],{type:'image/jpeg'}),{contentType:'image/jpeg',upsert:false});if(up.error)return;
  var url=sb.storage.from('banners').getPublicUrl(path).data.publicUrl,pool=[url].concat(bgPool()).slice(0,24),cf=Object.assign({},S.config||{});cf.bgPool=pool;
  await sb.from('app_settings').update({config:cf}).eq('id',1);S.config=cf}catch(e){}}
/* one finished poster (canvas) for posting */
async function hypePoster(c,fmt,v,fresh){await hypeFonts();var bg=await hypeBg(c.kind,fresh);return hypeCanvas(c,fmt,v||hypeVariant(),bg)}

/* ---------- full AI poster (Gemini image) — admins, when billing is on ---------- */
var HYPE_NOBILL=false;
function geminiOn(){return isAdmin()&&cfg('geminiPosters',true)!==false&&!HYPE_NOBILL}
function logoB64(){try{if(!LOGO_IMG)return '';var c=document.createElement('canvas');c.width=c.height=256;c.getContext('2d').drawImage(LOGO_IMG,0,0,256,256);return c.toDataURL('image/png').split(',')[1]}catch(e){return ''}}
async function aiFullPoster(c,fmt,v){if(!geminiOn())return null;
  try{var r=await sb.functions.invoke('yt-ai?a=poster',{body:{fmt:fmt,text:hypeWords(c,v),logo:logoB64(),ref:cfg('posterRef',''),seed:rnd(1e9)}});
    if(r.error){var m='';try{m=(await r.error.context.json()).error}catch(e){}if(m==='no_billing'||m==='no_free'){HYPE_NOBILL=true;toast('ℹ '+t('posterNoFree'))}if(m==='money_text')toast('🚫 '+t('moneyBlocked'));return null}
    if(!r.data||!r.data.image)return null;var im=await hypeImg(r.data.image);if(im)im._overlay=!!r.data.overlay;return im}catch(e){return null}}
function fullCanvas(im,fmt){var W=1080,H=fmt==='square'?1080:fmt==='story'?1920:1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d'),r=Math.max(W/im.naturalWidth,H/im.naturalHeight),dw=im.naturalWidth*r,dh=im.naturalHeight*r;x.fillStyle='#000';x.fillRect(0,0,W,H);x.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh);
  if(im._overlay){var top=fmt==='story'?200:30,lg=110;
    // logo + brand (top-left, the AI keeps that corner empty)
    if(LOGO_IMG){try{x.save();x.beginPath();x.arc(40+lg/2,top+lg/2,lg/2,0,7);x.closePath();x.clip();x.drawImage(LOGO_IMG,40,top,lg,lg);x.restore();x.strokeStyle='#FFD21F';x.lineWidth=5;x.beginPath();x.arc(40+lg/2,top+lg/2,lg/2+3,0,7);x.stroke()}catch(e){}}
    var bf=fitF(x,brandName().toUpperCase(),50,330,'Anton, Impact, sans-serif');x.textAlign='left';x.save();x.translate(40+lg+18,top+lg*0.62);x.transform(1,0,-0.18,1,0,0);text3d(x,brandName().toUpperCase(),0,0,{size:bf,base:'#FFFFFF',face:['#FFFFFF','#F1F1F1','#BDBDBD'],side:'#222',stroke:'#000',strokeW:bf*0.12,depth:bf*0.09});x.restore();
    // app link pill (bottom)
    var link=String(siteLink()||'').replace(/^https?:\/\//,'').replace(/\/$/,'');if(link){var bot=fmt==='story'?220:28;x.font='800 34px Inter, Arial, sans-serif';x.textAlign='center';var lw=x.measureText('🔗 '+link).width+56,ly=H-bot-60;x.fillStyle='rgba(0,0,0,.78)';rr(x,W/2-lw/2,ly,lw,58,29);x.fill();x.strokeStyle='#FFD21F';x.lineWidth=3;rr(x,W/2-lw/2,ly,lw,58,29);x.stroke();x.fillStyle='#fff';x.fillText('🔗 '+link,W/2,ly+41)}}
  return cv}
document.addEventListener('change',function(ev){var el=ev.target;if(el.id!=='soc_ref'||!el.files[0])return;var rd=new FileReader();
  rd.onload=function(){shrinkTo(rd.result,1024).then(async function(u){if(!u)return;try{var bin=atob(u.split(',')[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);
    var path='ref/'+Date.now()+'.jpg',up=await sb.storage.from('banners').upload(path,new Blob([a],{type:'image/jpeg'}),{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;
    var url=sb.storage.from('banners').getPublicUrl(path).data.publicUrl,cf=Object.assign({},S.config||{});cf.posterRef=url;
    run(function(){return sb.from('app_settings').update({config:cf}).eq('id',1)},'✓')}catch(e){toast('⚠ '+(e.message||e))}})};rd.readAsDataURL(el.files[0])});
