/* ============ PRO POSTER THEMES (a different style every time) ============ */
var THEMES=[
 {name:'Crimson Rush', bg:['#14060a','#3a0710','#0b0b0f'],acc:'#ff2d2d',acc2:'#ffb020',ink:'#ffffff',sub:'rgba(255,255,255,.62)',panel:'rgba(0,0,0,.42)',line:'rgba(255,60,60,.28)',boxInk:'#1a0a00',pattern:'slash',layout:'cards'},
 {name:'Neon Grid',    bg:['#05010f','#160b44','#020617'],acc:'#22d3ee',acc2:'#f0abfc',ink:'#f8fafc',sub:'rgba(226,232,240,.68)',panel:'rgba(15,23,42,.62)',line:'rgba(34,211,238,.22)',boxInk:'#140320',pattern:'grid',layout:'list'},
 {name:'Gold Elite',   bg:['#0b0906','#1d1608','#000000'],acc:'#d4a73c',acc2:'#f5d77a',ink:'#fff8e6',sub:'rgba(255,240,200,.58)',panel:'rgba(212,167,60,.09)',line:'rgba(212,167,60,.22)',boxInk:'#1a1200',pattern:'stripes',layout:'split'},
 {name:'Frost Ops',    bg:['#031024','#0a3a78','#020814'],acc:'#38bdf8',acc2:'#e0f2fe',ink:'#ffffff',sub:'rgba(224,242,254,.7)',panel:'rgba(2,12,30,.55)',line:'rgba(56,189,248,.22)',boxInk:'#04223b',pattern:'hex',layout:'cards'},
 {name:'Toxic Zone',   bg:['#020803','#0c2e12','#000000'],acc:'#a3e635',acc2:'#facc15',ink:'#f7fee7',sub:'rgba(236,252,203,.62)',panel:'rgba(0,0,0,.5)',line:'rgba(163,230,53,.25)',boxInk:'#0d1a02',pattern:'dots',layout:'list'},
 {name:'Sunset Drop',  bg:['#26093a','#8a1f4f','#f26b1d'],acc:'#ff8a3d',acc2:'#fde047',ink:'#ffffff',sub:'rgba(255,237,213,.8)',panel:'rgba(20,6,30,.5)',line:'rgba(255,255,255,.18)',boxInk:'#2a0a00',pattern:'sun',layout:'cards'},
 {name:'Carbon Strike',bg:['#111214','#1d1e23','#0a0a0b'],acc:'#ff6a00',acc2:'#ffd166',ink:'#ffffff',sub:'rgba(255,255,255,.58)',panel:'rgba(255,255,255,.05)',line:'rgba(255,106,0,.3)',boxInk:'#1a0b00',pattern:'carbon',layout:'split'},
 {name:'Clean Pro',    bg:['#f7f5f0','#efe9df','#e6dfd2'],acc:'#d90429',acc2:'#111111',ink:'#111111',sub:'rgba(17,17,17,.55)',panel:'rgba(0,0,0,.045)',line:'rgba(0,0,0,.12)',boxInk:'#ffffff',pattern:'corner',layout:'list',light:true}
];
function nextTheme(){var h=[];try{h=JSON.parse(localStorage.getItem('ab.themeHist')||'[]')}catch(e){}
  var keep=Math.min(4,THEMES.length-1),opts=[];for(var i=0;i<THEMES.length;i++)if(h.indexOf(i)<0)opts.push(i);
  var pick=opts[Math.floor(Math.random()*opts.length)];h.push(pick);while(h.length>keep)h.shift();
  try{localStorage.setItem('ab.themeHist',JSON.stringify(h))}catch(e){}return pick}
function pFont(w,s,fam){return w+' '+Math.round(s)+'px '+(fam||'Rajdhani, Inter, "Noto Sans Bengali", sans-serif')}
function fitText(x,str,maxW){str=String(str);if(x.measureText(str).width<=maxW)return str;while(str.length>1&&x.measureText(str+'…').width>maxW)str=str.slice(0,-1);return str+'…'}
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function drawPattern(x,T,W,H){x.save();
  if(T.pattern==='slash'){x.strokeStyle=T.line;x.lineWidth=3;for(var i=0;i<7;i++){x.beginPath();x.moveTo(W*(.5+i*.08),0);x.lineTo(W*(.1+i*.08),H);x.stroke()}}
  else if(T.pattern==='grid'){var hz=H*.62;x.strokeStyle=T.line;x.lineWidth=2;for(var g=0;g<=16;g++){x.beginPath();x.moveTo(W/2,hz);x.lineTo(g*W/16*2-W/2,H);x.stroke()}for(var k=1;k<10;k++){var yy=hz+(H-hz)*Math.pow(k/10,1.8);x.beginPath();x.moveTo(0,yy);x.lineTo(W,yy);x.stroke()}
    var gl=x.createRadialGradient(W/2,hz,10,W/2,hz,W*.55);gl.addColorStop(0,'rgba(240,171,252,.35)');gl.addColorStop(1,'rgba(240,171,252,0)');x.fillStyle=gl;x.fillRect(0,0,W,H)}
  else if(T.pattern==='stripes'){x.globalAlpha=.07;x.fillStyle=T.acc;for(var s=-H;s<W;s+=90){x.beginPath();x.moveTo(s,0);x.lineTo(s+40,0);x.lineTo(s+40+H*.6,H);x.lineTo(s+H*.6,H);x.closePath();x.fill()}x.globalAlpha=1;
    x.strokeStyle=T.acc;x.lineWidth=4;x.strokeRect(28,28,W-56,H-56);x.lineWidth=1.5;x.strokeRect(42,42,W-84,H-84)}
  else if(T.pattern==='hex'){x.strokeStyle=T.line;x.lineWidth=2;var r=46,hh=r*Math.sqrt(3);for(var row=0;row*hh*.5<H+hh;row++)for(var col=0;col*r*3<W+r*3;col++){var cx=col*r*3+(row%2?r*1.5:0),cy=row*hh*.5;if((cx*7+cy*3)%5<2)continue;x.beginPath();for(var a=0;a<6;a++){var an=Math.PI/3*a;x.lineTo(cx+r*Math.cos(an),cy+r*Math.sin(an))}x.closePath();x.stroke()}}
  else if(T.pattern==='dots'){for(var dy=0;dy<H;dy+=34)for(var dx=0;dx<W;dx+=34){var rad=Math.max(0,5.5*(1-Math.hypot(dx-W*.85,dy-H*.15)/(W*1.1)));if(rad<.4)continue;x.fillStyle=T.line;x.beginPath();x.arc(dx,dy,rad,0,7);x.fill()}}
  else if(T.pattern==='sun'){var sx=W*.78,sy=H*.32;var sg=x.createRadialGradient(sx,sy,40,sx,sy,360);sg.addColorStop(0,'rgba(253,224,71,.85)');sg.addColorStop(.5,'rgba(251,146,60,.45)');sg.addColorStop(1,'rgba(251,146,60,0)');x.fillStyle=sg;x.beginPath();x.arc(sx,sy,360,0,7);x.fill();
    x.fillStyle='rgba(38,9,58,.55)';for(var b=0;b<6;b++){x.fillRect(0,sy+40+b*34,W,6+b*3)}}
  else if(T.pattern==='carbon'){for(var cy2=0;cy2<H;cy2+=24)for(var cx2=0;cx2<W;cx2+=24){x.fillStyle=((cx2+cy2)/24)%2?'rgba(255,255,255,.035)':'rgba(0,0,0,.25)';x.fillRect(cx2,cy2,24,12);x.fillStyle=((cx2+cy2)/24)%2?'rgba(0,0,0,.25)':'rgba(255,255,255,.035)';x.fillRect(cx2,cy2+12,24,12)}
    x.fillStyle=T.acc;x.beginPath();x.moveTo(W*.62,0);x.lineTo(W,0);x.lineTo(W,H*.2);x.closePath();x.globalAlpha=.9;x.fill();x.globalAlpha=1}
  else if(T.pattern==='corner'){x.fillStyle=T.acc;x.beginPath();x.moveTo(W,0);x.lineTo(W,H*.34);x.lineTo(W*.55,0);x.closePath();x.fill();x.fillStyle='#111';x.fillRect(0,H-16,W,16);x.fillStyle=T.acc;x.fillRect(0,H-16,W*.3,16)}
  x.restore()}
function promoCanvas(c,fmt,ti){if(ti==null)ti=nextTheme();var T=THEMES[ti%THEMES.length];
  var W=1080,H=fmt==='square'?1080:fmt==='story'?1920:1350,cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d');
  var g=x.createLinearGradient(0,0,W*.6,H);g.addColorStop(0,T.bg[0]);g.addColorStop(.55,T.bg[1]);g.addColorStop(1,T.bg[2]);x.fillStyle=g;x.fillRect(0,0,W,H);
  drawPattern(x,T,W,H);
  if(!T.light){var vg=x.createRadialGradient(W/2,H/2,H*.25,W/2,H/2,H*.85);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');x.fillStyle=vg;x.fillRect(0,0,W,H)}
  var M=80,top=fmt==='story'?170:fmt==='square'?60:80,sq=fmt==='square';
  // watermark word
  x.save();x.translate(W*.52,H*(sq?.55:.5));x.rotate(-0.14);x.font=pFont('bold',sq?260:320);x.textAlign='center';x.globalAlpha=T.light?.05:.06;x.fillStyle=T.ink;x.fillText(String(c.badge||'').split(' ')[0],0,0);x.restore();
  // header: logo + brand
  var lg=sq?118:140;
  if(LOGO_IMG){try{x.save();x.beginPath();x.arc(M+lg/2,top+lg/2,lg/2,0,7);x.closePath();x.clip();x.drawImage(LOGO_IMG,M,top,lg,lg);x.restore();x.strokeStyle=T.acc;x.lineWidth=5;x.beginPath();x.arc(M+lg/2,top+lg/2,lg/2+3,0,7);x.stroke()}catch(e){}}
  x.textAlign='left';x.fillStyle=T.ink;x.font=pFont('bold',sq?44:50);x.fillText(fitText(x,brandName().toUpperCase(),W-M*2-lg-30),M+lg+30,top+lg*.48);
  x.fillStyle=T.acc;x.font=pFont('600',sq?24:27,'Inter, sans-serif');x.fillText('FREE TOURNAMENTS  ·  NO ENTRY FEE',M+lg+32,top+lg*.48+44);
  // badge pill
  var y=top+lg+(sq?44:70);x.font=pFont('bold',30,'Inter, sans-serif');var bt=String(c.badge||'').toUpperCase(),bw=x.measureText(bt).width+64;
  x.fillStyle=T.acc;rr(x,M,y,bw,60,T.layout==='split'?8:30);x.fill();x.fillStyle=T.light?'#fff':(T.layout==='list'?T.boxInk:'#fff');x.fillText(bt,M+32,y+41);
  // title (auto size, max 2 lines)
  var title=String(c.title||''),ts=sq?92:112,lines;
  for(;ts>52;ts-=6){x.font=pFont('bold',ts);lines=wrapTxt(x,title,W-M*2);if(lines.length<=2&&lines.every(function(l){return x.measureText(l).width<=W-M*2}))break}
  y+=60+(sq?18:26)+ts*.76;lines=lines.slice(0,2);x.fillStyle=T.ink;lines.forEach(function(l,i){x.fillText(fitText(x,l,W-M*2),M,y+i*ts*.98)});
  y+=(lines.length-1)*ts*.98+28;x.fillStyle=T.acc;x.fillRect(M,y,150,8);x.fillStyle=T.acc2;x.fillRect(M+160,y,40,8);
  y+=sq?40:56;
  // rows
  var rows=(c.rows||[]).slice(0,6),boxY=fmt==='story'?H-430:H-(sq?205:250),avail=boxY-34-y,n=Math.max(1,rows.length),rh=Math.min(fmt==='story'?150:118,avail/n),k=rh/118;
  rows.forEach(function(r,i){var ry=y+i*rh,ih=rh-14*k;
    if(T.layout==='cards'){x.fillStyle=T.panel;rr(x,M,ry,W-M*2,ih,22*k);x.fill();x.strokeStyle=T.line;x.lineWidth=2;x.stroke();
      x.font=Math.round(44*k)+'px sans-serif';x.fillStyle=T.ink;x.fillText(r[0],M+28,ry+ih*.66);
      x.fillStyle=T.sub;x.font=pFont('600',30*k,'Inter, sans-serif');x.fillText(String(r[1]).toUpperCase(),M+104*k+20,ry+ih*.62);
      x.fillStyle=T.ink;x.font=pFont('bold',40*k,'Inter, sans-serif');x.textAlign='right';x.fillText(fitText(x,r[2],W-M*2-380),W-M-28,ry+ih*.64);x.textAlign='left'}
    else if(T.layout==='list'){x.fillStyle=T.acc;x.font=pFont('bold',26*k,'Inter, sans-serif');x.fillText(String(r[1]).toUpperCase(),M,ry+ih*.36);
      x.fillStyle=T.ink;x.font=pFont('bold',46*k);x.fillText(fitText(x,r[0]+'  '+r[2],W-M*2),M,ry+ih*.86);
      x.fillStyle=T.line;x.fillRect(M,ry+rh-4,W-M*2,2)}
    else{x.fillStyle=T.acc;x.fillRect(M,ry,8,ih);x.fillStyle=T.panel;x.fillRect(M+8,ry,W-M*2-8,ih);
      x.fillStyle=T.acc2;x.globalAlpha=.16;x.fillRect(M+26,ry+ih*.14,ih*.72,ih*.72);x.globalAlpha=1;x.font=Math.round(40*k)+'px sans-serif';x.fillStyle=T.ink;x.textAlign='center';x.fillText(r[0],M+26+ih*.36,ry+ih*.64);x.textAlign='left';
      x.fillStyle=T.sub;x.font=pFont('600',24*k,'Inter, sans-serif');x.fillText(String(r[1]).toUpperCase(),M+46+ih*.8,ry+ih*.4);
      x.fillStyle=T.ink;x.font=pFont('bold',40*k,'Inter, sans-serif');x.fillText(fitText(x,r[2],W-M*2-ih-80),M+46+ih*.8,ry+ih*.82)}});
  // bottom: highlight box + call to action
  x.font=pFont('bold',38,'Inter, sans-serif');var bx=String(c.box||''),bxw=Math.min(W-M*2,x.measureText(bx).width+76);
  x.fillStyle=T.acc2;rr(x,M,boxY,bxw,78,T.layout==='split'?6:18);x.fill();x.fillStyle=T.boxInk;x.fillText(fitText(x,bx,bxw-60),M+38,boxY+53);
  x.font=pFont('600',24,'Inter, sans-serif');var tagW=x.measureText('FREE · FAIR · FUN').width;
  if(M+bxw+40+tagW<W-M){x.fillStyle=T.sub;x.textAlign='right';x.fillText('FREE · FAIR · FUN',W-M,boxY+50);x.textAlign='left'}
  x.fillStyle=T.ink;x.font=pFont('bold',sq?38:42,'Inter, sans-serif');x.fillText(fitText(x,c.cta||'',W-M*2),M,boxY+(sq?140:150));
  return cv}
function wrapTxt(x,t,maxW){var w=String(t).split(' '),out=[],line='';w.forEach(function(word){var test=line?line+' '+word:word;if(x.measureText(test).width>maxW&&line){out.push(line);line=word}else line=test});if(line)out.push(line);return out}
