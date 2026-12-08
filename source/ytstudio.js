/* ============ ☰ menu + YouTube Studio ============ */
var YT_TABS=['yt_an','yt_reel','yt_pub','yt_rep'];
var YT_IC={yt_an:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M9 8.5v5l4-2.5z"/>',
  yt_pub:'<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 20h16"/>',
  yt_reel:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.12 15.88"/><path d="M14.47 14.48L20 20"/><path d="M8.12 8.12L12 12"/>',
  yt_rep:'<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>'};
var YT_LANGS=['hinglish','hindi','bengali','english'];
var YT_COLORS=['#FFD400','#FF2D2D','#00E5FF','#39FF14','#FFFFFF','#FF4FD8'];
var YT=(function(){var d={src:'url',url:'',lang:'hinglish',game:'',note:'',title:'',fname:'',res:null,job:'',ti:0,tf:'',desc:'',tags:'',th:{text:'',sub:'',style:0,color:0,img:0},pub:{mode:'update',privacy:'keep',vid:'',newPriv:'private',thumb:true,notify:true},rlp:{src:'url',len:45,count:3,style:'smart',subs:true,hook:true,enh:true,hd:false,cap:'word',cta:true,subLang:'',fx:true,cut:true,sfx:true,logo:true,bpos:'tr',bcol:'#FFD400',bcta:''},lastView:'yt_an'};
  try{var s=JSON.parse(localStorage.getItem('jit_yt')||'null');if(s)['src','lang','game','pub','lastView','mode','rlp'].forEach(function(k){if(s[k]!=null)d[k]=s[k]});
    if(s&&(s.res||s.url||s.desc)){var c={};['src','lang','game','pub','lastView','mode','rlp'].forEach(function(k){c[k]=d[k]});localStorage.setItem('jit_yt',JSON.stringify(c))}localStorage.removeItem('jit_yt_face')}catch(e){}
  if(d.pub){d.pub.vid=''}
  try{d.acct=JSON.parse(localStorage.getItem('jit_yt_acct')||'null');var tk=JSON.parse(localStorage.getItem('jit_yt_tok')||'null');if(tk&&tk.exp>Date.now()){d.tok0=tk.t;d.exp0=tk.exp}}catch(e){}
  d.file=null;d.busy='';d.prog=0;d.frames=[];d.tok='';d.tokExp=0;d.ch=null;d.uploads=null;d.jobs=null;d.left=null;d.thumbBlob=null;d.out=null;d.dOpen={};d.adm={};d.cd=null;d.rv={};d.needScope=false;d.rl={url:'',file:null,fdur:0,clips:null,made:{},src:'',vid:''};d.loc=Object.assign({on:false,langs:['hi','bn','en']},d.loc||{});if(!Array.isArray(d.loc.langs))d.loc.langs=['hi','bn','en'];
  d.rlp=Object.assign({src:'url',len:45,count:3,style:'smart',subs:true,hook:true,enh:true,hd:false,cap:'word',cta:true,subLang:'',fx:true,cut:true,sfx:true,logo:true,bpos:'tr',bcol:'#FFD400',bcta:''},d.rlp||{});if(d.ai){d.ai.busy='';d.ai.tleft=null;d.ai.refs=d.ai.refs||null}return d})();
function ytSave(){try{var o={};['src','lang','game','pub','lastView','mode','rlp','loc'].forEach(function(k){o[k]=YT[k]});localStorage.setItem('jit_yt',JSON.stringify(o))}catch(e){}}
function isYt(){return YT_TABS.indexOf(view)>=0}
function ytAllowed(){var p=me();if(!p)return false;if(canAdminP())return true;var w=cfg('ytWho','all');if(w==='admin')return false;if(w==='verified'&&!p.verified)return false;return true}

/* ---------- ☰ drawer ---------- */
function menuBtn(){return '<button class="menuBtn" data-a="menu" aria-label="Menu"><span></span><span></span><span></span></button>'}
function openMenu(){var el=$('drawer');if(!el){el=document.createElement('div');el.id='drawer';document.body.appendChild(el)}
  var y=isYt(),c=cfg('yt','');
  el.innerHTML='<div class="dr-bg" data-a="menuX"></div><aside class="dr"><div class="row" style="gap:10px;margin-bottom:14px"><img src="icons/icon-192.png" alt="" style="width:44px;height:44px;border-radius:50%"><div><b>'+esc(brandName())+'</b><div class="tiny muted">'+esc((me()||{}).ign||'')+'</div></div></div>'+
    '<button class="dr-it'+(y?'':' on')+'" data-a="menuGo" data-v="t"><span class="dr-ic">🏆</span><span><b>'+t('menuT')+'</b><small>'+t('menuTs')+'</small></span></button>'+
    '<button class="dr-it'+(y?' on':'')+'" data-a="menuGo" data-v="y"><span class="dr-ic" style="background:#FF0033">▶</span><span><b>YouTube Studio</b><small>'+t('menuYs')+'</small></span></button>'+
    (safeUrl(c)?'<a class="dr-link" href="'+esc(safeUrl(c))+'" target="_blank" rel="noopener">📺 '+t('menuCh')+'</a>':'')+
    '<div class="tiny muted" style="margin-top:auto">'+t('menuFoot')+'</div></aside>';
  requestAnimationFrame(function(){el.classList.add('open')})}
function closeMenu(){var el=$('drawer');if(el){el.classList.remove('open');setTimeout(function(){if(el&&!el.classList.contains('open'))el.innerHTML=''},220)}}

/* ---------- render ---------- */
function ytRender(){
  S.me.role='player';YT.lastView=view;ytSave();
  $('tabs').innerHTML='<div class="in yt">'+YT_TABS.map(function(k){return '<button class="tab'+(view===k?' on':'')+'" data-go="'+k+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+YT_IC[k]+'</svg>'+t(k)+'</button>'}).join('')+'</div>';
  var body;if(!ytAllowed())body=ytHead()+'<div class="card st"><h3>🔒 '+t('ytLocked')+'</h3><p class="small muted">'+t(cfg('ytWho','all')==='verified'?'ytLockedV':'ytLockedA')+'</p>'+(cfg('ytWho','all')==='verified'?'<button class="btn sec sm" data-go="profile">✔ '+t('vfTitle')+'</button>':'')+'</div>';
  else body={yt_an:vYtAn,yt_reel:vYtReel,yt_pub:vYtPub,yt_rep:vYtRep}[view]();
  paintApp('<div class="stack ytv">'+body+'</div>');
  if(YT.left==null&&ytAllowed())ytLoadLeft();
  setTimeout(ytAfter,0);
}
function ytHead(){return hdr('<span class="ytlogo">▶</span> YouTube Studio',YT.left==null?'':'<span class="tag t-acc" title="'+esc(t('ytLeftT'))+'">⚡ '+(YT.left<0?'∞':YT.left)+' '+t('ytLeft')+'</span>')}
async function ytLoadLeft(){try{var r=await sb.rpc('yt_left');if(!r.error){YT.left=r.data;if(isYt())render()}}catch(e){}}
function ytIn(key,ph,extra){return '<input data-yi="'+key+'" value="'+esc(ytGet(key))+'" placeholder="'+esc(ph||'')+'"'+(extra||'')+'>'}
function ytGet(k){var o=YT,p=k.split('.');for(var i=0;i<p.length-1;i++)o=o[p[i]];return o[p[p.length-1]]==null?'':o[p[p.length-1]]}
function ytSet(k,v){var o=YT,p=k.split('.');for(var i=0;i<p.length-1;i++)o=o[p[i]];o[p[p.length-1]]=v;ytSave()}
function mb(n){return n>=1073741824?(n/1073741824).toFixed(2)+' GB':(n/1048576).toFixed(1)+' MB'}

/* ---------- 1) Analyse ---------- */
function vYtAn(){var busy=!!YT.busy,src=YT.src;
  var out=ytHead()+'<div class="card st yt-hero"><b>'+t('ytIntro')+'</b><div class="tiny muted">'+t('ytIntro2')+'</div></div>'+
   '<div class="card st"><div class="chips"><button class="chip'+(src==='url'?' on':'')+'" data-a="ytSrc" data-v="url">🔗 '+t('ytLinkT')+'</button><button class="chip'+(src==='file'?' on':'')+'" data-a="ytSrc" data-v="file">⬆ '+t('ytFileT')+'</button></div>'+
   (src==='url'?'<label class="f">'+t('ytUrlL')+ytIn('url','https://youtu.be/…',' inputmode="url" id="yt_url"')+'</label><div class="tiny muted">ℹ '+t('ytUrlNote')+'</div>'
    :'<label class="f">'+t('ytFileL')+'<input type="file" id="yt_file" accept="video/*,application/mp4" onchange="window.__ytPick&&__ytPick(this)"></label>'+'<label class="rlx-mini" style="margin-top:6px"><input type="file" data-pick="an" accept="*/*" onchange="window.__ytPick&&__ytPick(this)" hidden>📁 '+t('ytFilesBtn')+'</label><div class="tiny muted">'+t('ytFilesH')+'</div>'+(YT.file?'<div class="small b">🎬 '+esc(YT.file.name)+' · '+mb(YT.file.size)+'</div>':(YT.fname?'<div class="tiny muted">'+t('ytFilePick')+'</div>':''))+'<div class="tiny muted">ℹ '+t('ytFileNote')+'</div>'+(YT.file?'':'<div class="tiny muted">📁 '+t('ytPickTip')+'</div>'))+
   '<label class="f">'+t('ytLang')+'<select data-yi="lang">'+YT_LANGS.map(function(l){return '<option value="'+l+'"'+(YT.lang===l?' selected':'')+'>'+t('yl_'+l)+'</option>'}).join('')+'</select></label>'+
   '<details class="ytopt" data-yd="opt"'+(YT.dOpen.opt?' open':'')+'><summary class="small b">⚙ '+t('ytOpts')+'</summary><div class="st" style="margin-top:8px">'+
    '<div class="grid2"><label class="f">'+t('ytGame')+ytIn('game','Free Fire')+'</label><label class="f">'+t('ytWTitle')+ytIn('title',t('ytOptional'))+'</label></div>'+
    '<label class="f">'+t('ytNote')+ytIn('note',t('ytNotePh'))+'</label></div></details>'+
   '<div class="row" style="gap:6px;margin:6px 0">'+[['accurate','🎯 '+t('ytAcc')],['fast','⚡ '+t('ytFast')]].map(function(m){var on=(YT.mode==='fast'?'fast':'accurate')===m[0];return '<button class="btn sm'+(on?'':' sec')+'" data-a="ytMode2" data-v="'+m[0]+'">'+m[1]+'</button>'}).join('')+'</div>'+
   '<div class="tiny muted">'+t(YT.mode==='fast'?'ytFastH':'ytAccH')+'</div>'+
   ytChanLine()+
   '<button class="btn block" data-a="ytGo"'+(busy?' disabled':'')+'>🔍 '+t(src==='url'?'ytGo':'ytGoFile')+'</button>'+
   (busy?'<div class="ytbusy"><div class="small b" id="yt_stage">'+esc(YT.busy)+'</div><div class="bar"><i id="yt_bar" style="width:'+Math.round(YT.prog*100)+'%"></i></div><div class="tiny muted">'+t('ytKeepOpen')+'</div></div>':'')+'</div>';
  if(YT.res)out+=ytResults();
  if(canAdminP())out+=ytAdminCard();
  return out}

function ytResults(){var r=YT.res,sc=r.scores||{};
  var titles=(r.titles||[]).map(function(x,i){return '<div class="yt-ti'+(YT.ti===i?' on':'')+'" data-a="ytTi" data-k="'+i+'"><span class="grow">'+esc(x)+'</span><span class="tiny muted">'+x.length+'</span><button class="btn sm sec" data-copy="'+esc(x)+'">📋</button></div>'}).join('');
  var tagLen=ytTags().join(',').length;
  return '<div class="card st"><div class="row between"><h2>✨ '+t('ytResult')+'</h2><button class="btn sm sec" data-a="ytCopyAll">📋 '+t('ytCopyAll')+'</button></div>'+
   (YT.res.src_title?'<div class="tiny muted">🎬 '+esc(YT.res.src_title)+'</div>':'')+
   '<div class="grid3">'+[['ytHook',sc.hook],['SEO',sc.seo],['ytThumbS',sc.thumbnail_potential]].map(function(x){var v=+x[1]||0;return '<div class="stat"><span class="tiny muted b">'+(x[0]==='SEO'?'SEO':t(x[0]))+'</span><b style="color:'+(v>=8?'var(--green)':v>=5?'var(--acc2)':'var(--red)')+'">'+(v||'–')+'<small class="muted">/10</small></b></div>'}).join('')+'</div>'+
   (r.summary?'<p class="small">'+esc(r.summary)+'</p>':'')+
   '<div class="chips">'+(r.checked?'<span class="tag t-acc">✅ '+t('ytChecked')+'</span>':'')+(r.used_chan?'<span class="tag t-acc">📊 '+t('ytUsedChan')+'</span>':'')+'</div>'+
   (r.timing?'<div class="tiny muted">⏱ '+t('ytTData')+' '+r.timing.data+'s · AI '+r.timing.ai+'s'+(r.timing.check?' · '+t('ytTCheck')+' '+r.timing.check+'s':'')+(r.timing.retries?' · '+t('ytTBusy')+' ×'+r.timing.retries:'')+'</div>':'')+
   ((r.fixes||[]).length?'<div class="tiny muted">🛠 '+t('ytFixes')+': '+r.fixes.map(esc).join(' · ')+'</div>':'')+
   ((r.facts||[]).length?'<details class="ytopt"><summary class="small b">👀 '+t('ytFacts')+'</summary>'+r.facts.map(function(x){return '<div class="lr"><span class="tag">'+esc(x.t||'')+'</span><span class="small">'+esc(x.what)+'</span></div>'}).join('')+'</details>':'')+'</div>'+
   '<div class="card st"><h3>🏷 '+t('ytTitles')+'</h3><div class="tiny muted">'+t('ytTitlesH')+'</div>'+titles+
   '<label class="f">'+t('ytFinalT')+'<input data-yi="tf" value="'+esc(YT.tf)+'" maxlength="100"></label><div class="tiny muted" id="yt_tfc">'+YT.tf.length+'/100</div></div>'+
   '<div class="card st"><div class="row between"><h3>📝 '+t('ytDesc')+'</h3><button class="btn sm sec" data-copy-ta="yt_d">📋</button></div><textarea id="yt_d" data-yi="desc" rows="10">'+esc(YT.desc)+'</textarea></div>'+
   '<div class="card st"><div class="row between"><h3># '+t('ytTags')+'</h3><button class="btn sm sec" data-copy-ta="yt_tg">📋</button></div><div class="yt-tags">'+ytTags().map(function(x){return '<span class="tag">'+esc(x)+'</span>'}).join('')+'</div>'+
   '<textarea id="yt_tg" data-yi="tags" rows="3">'+esc(YT.tags)+'</textarea><div class="tiny '+(tagLen>500?'b" style="color:var(--red)':'muted')+'" id="yt_tgc">'+tagLen+'/500 · '+t('ytTagsH')+'</div>'+
   ((r.hashtags||[]).length?'<div class="small b">'+esc(r.hashtags.join(' '))+'</div>':'')+'</div>'+
   ((r.best_moments||[]).length?'<div class="card st"><h3>🎬 '+t('ytMoments')+'</h3>'+r.best_moments.map(function(x){return '<div class="lr"><span class="tag t-acc">'+esc(x.t)+'</span><span class="small">'+esc(x.why)+'</span></div>'}).join('')+'</div>':'')+
   ((r.tips||[]).length?'<div class="card st"><h3>💡 '+t('ytTips')+'</h3>'+r.tips.map(function(x){return '<div class="small">• '+esc(x)+'</div>'}).join('')+'</div>':'')+
   ytAnReelCard()+
   '<button class="btn block" data-go="yt_pub">🚀 '+t('ytPublish')+'</button>'}
/* from the analysis: make reels from the same video + best time to post */
function ytAnReelCard(){var can=YT.src==='url'?!!ytId(YT.url):!!YT.file;
  return '<div class="card st rlx-anc"><h3>🎬 '+t('ytAnReel')+'</h3><div class="tiny muted">'+t('ytAnReelH')+'</div>'+
   (can?'<button class="btn block" data-a="ytAnToReel" style="background:linear-gradient(90deg,#FF3355,#7a2cff)">✂ '+t('ytAnReelB')+'</button>':'')+
   (cfg('ytClientId','')?'<div class="rlx-best">🕒 '+t('ytBestT')+': '+ytBestLine()+' '+ytBestBtn()+'</div>':'')+'</div>'}
function ytAnToReel(){var R=YT.rl;if(YT.busy)return;
  if(YT.src==='url'&&ytId(YT.url)){R.url=YT.url;YT.rlp.src='url'}else if(YT.file){ytRlFile(YT.file);YT.rlp.src='file'}else return;
  ytSave();view='yt_reel';render();setTimeout(ytRlGo,50)}
function ytAppUrl(){var o=location.origin;return /^https?:\/\/(localhost|127\.)/.test(o)?'https://arenaboard-online.vercel.app':o}
/* the app link (and channel link) always go in the description, just above the hashtags */
function ytAddLinks(d,tags){d=String(d||'').replace(/\s+$/,'');var app=ytAppUrl(),yt=safeUrl(cfg('yt',''))||'',add=[];
  if(d.indexOf(app.replace(/^https?:\/\//,''))<0)add.push('🏆 '+t('ytJoinFree')+' 👉 '+app);
  if(yt&&d.indexOf(yt.replace(/^https?:\/\//,''))<0)add.push('🔔 '+t('ytSubLine')+' 👉 '+yt);
  var lines=d.split('\n'),last=lines[lines.length-1]||'',tagLine=/^\s*#\S+(\s+#\S+)*\s*$/.test(last);
  if(add.length){if(tagLine){lines.splice(lines.length-1,0,add.join('\n'),'');d=lines.join('\n')}else d+='\n\n'+add.join('\n')}
  if(tags.length&&d.indexOf(tags[0])<0)d+='\n\n'+tags.join(' ');return d}
function ytTags(){return String(YT.tags||'').split(',').map(function(x){return x.trim()}).filter(Boolean)}
function ytUseResult(res,meta){res=Object.assign({},res);res.titles=(res.titles||[]).filter(noMoneyC);res.tags=(res.tags||[]).filter(noMoneyC);res.description=String(res.description||'').split('\n').filter(noMoneyC).join('\n');res.thumbnail=(res.thumbnail||[]).filter(function(x){return noMoneyC(x.text+' '+(x.sub||''))});YT.res=res;if(meta&&meta.title)YT.res.src_title=meta.title;YT.ti=0;YT.tf=(res.titles||[])[0]||'';
  var d=ytAddLinks(res.description||'',res.hashtags||[]);YT.desc=d;YT.tags=(res.tags||[]).join(', ');
  var th=(res.thumbnail||[])[0];if(th){YT.th.text=th.text;YT.th.sub=th.sub||''}YT.frames=[];YT.aiN=0;ytSave()}

function ytAdm(k,d){return YT.adm[k]!=null?YT.adm[k]:cfg({who:'ytWho',n:'ytDaily',tn:'ytThumbDaily',cid:'ytClientId',aud:'ytAudited',colab:'ytColabUrl',mid:'metaAppId',mcf:'metaConfigId',open:'ytOpen'}[k],d)}
function ytAdminCard(){var w=ytAdm('who','all');
  return '<details class="card" data-yd="adm"'+(YT.dOpen.adm?' open':'')+'><summary class="b">⚙ '+t('ytAdmin')+'</summary><div class="st" style="margin-top:10px">'+
   '<label class="f">'+t('ytWho')+'<select id="yta_who" data-yi="adm.who">'+['all','verified','admin'].map(function(x){return '<option value="'+x+'"'+(w===x?' selected':'')+'>'+t('ytWho_'+x)+'</option>'}).join('')+'</select></label>'+
   '<label class="f">'+t('ytDaily')+'<input id="yta_n" data-yi="adm.n" type="number" min="0" max="50" value="'+esc(ytAdm('n',3))+'"></label>'+
   '<label class="f">Google OAuth Client ID<input id="yta_cid" data-yi="adm.cid" value="'+esc(ytAdm('cid',''))+'" placeholder="1234-abc.apps.googleusercontent.com"></label>'+
   '<label class="f">'+t('ytMetaAppL')+'<input id="yta_mid" data-yi="adm.mid" inputmode="numeric" value="'+esc(ytAdm('mid',''))+'" placeholder="123456789012345"></label>'+
   '<label class="f">'+t('ytMetaCfgL')+'<input id="yta_mcf" data-yi="adm.mcf" inputmode="numeric" value="'+esc(ytAdm('mcf',''))+'" placeholder="987654321098765"></label><div class="tiny muted">'+t('ytMetaDev')+'</div>'+
   '<label class="f">'+t('ytColabL')+'<input id="yta_colab" data-yi="adm.colab" value="'+esc(ytAdm('colab',''))+'" placeholder="'+esc(YT_COLAB_DEFAULT)+'"></label>'+
   '<label class="row small b"><input type="checkbox" id="yta_aud" data-yc="adm.aud" style="width:auto"'+(ytAdm('aud',false)===true?' checked':'')+'> '+t('ytAudited')+'</label>'+
   '<label class="row small b"><input type="checkbox" id="yta_open" data-yc="adm.open" style="width:auto"'+(ytAdm('open',false)===true?' checked':'')+'> '+t('ytOpenL')+'</label>'+ytAccessAdmin()+
   '<div class="tiny muted">'+t('ytAdminNote')+'</div><button class="btn sec sm" data-a="ytAdminSave">💾 '+t('save')+'</button></div></details>'}

/* ---------- YouTube connect access (Google app still in "Testing": only Gmail addresses added as test users can connect) ---------- */
function ytAccOpen(){return cfg('ytOpen',false)===true}
function ytAccLoad(){if(YT.acc&&YT.acc.loading)return;YT.acc={loading:1};
  sb.from('yt_access').select('*').eq('user_id',SESSION.user.id).then(function(r){YT.acc={row:(r.data||[])[0]||null};render()}).catch(function(){YT.acc={row:null}})}
function ytAccessCard(){if(canAdminP()||ytAccOpen()||!SESSION)return '';if(!YT.acc){ytAccLoad();return ''}if(YT.acc.loading)return '';
  var r=YT.acc.row,em=String((SESSION.user&&SESSION.user.email)||'');if(/@players\.arenaboard\.app$/i.test(em))em='';
  if(r&&r.status==='added'&&!YT.acc.edit)return '<div class="card st yt-acc"><b>✅ '+t('accAdded')+'</b><div class="tiny muted">'+esc(r.email)+' · '+t('accAddedH')+'</div><button class="btn sm sec" data-a="ytAccEdit">✏ '+t('accChange')+'</button></div>';
  if(r&&!YT.acc.edit)return '<div class="card st yt-acc"><b>⏳ '+t('accWait')+'</b><div class="tiny muted">'+esc(r.email)+' · '+t('accWaitH')+'</div><button class="btn sm sec" data-a="ytAccEdit">✏ '+t('accChange')+'</button></div>';
  return '<div class="card st yt-acc"><h3>🔓 '+t('accT')+'</h3><p class="small muted">'+t('accH')+'</p>'+
   '<label class="f">Gmail<input id="yt_acc_em" type="email" autocomplete="email" maxlength="120" value="'+esc((r&&r.email)||em)+'" placeholder="you@gmail.com"></label>'+
   '<button class="btn" data-a="ytAccAsk">📨 '+t('accAsk')+'</button></div>'}
function ytAccAsk(){var el=document.getElementById('yt_acc_em'),em=String(el&&el.value||'').trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){toast('⚠ '+t('accBad'));return}
  sb.from('yt_access').upsert({user_id:SESSION.user.id,email:em},{onConflict:'user_id'}).then(function(r){if(r.error){toast('⚠ '+niceErr(r.error));return}
    YT.acc=null;toast('📨 '+t('accSent'));render()}).catch(function(e){toast('⚠ '+niceErr(e))})}
/* admin: the list to paste into Google Cloud → Audience → Test users */
function ytAccessAdmin(){if(!YT.accAll){if(!YT._accL){YT._accL=1;sb.from('yt_access').select('*').order('created_at',{ascending:true}).then(function(r){YT._accL=0;YT.accAll=r.data||[];render()}).catch(function(){YT._accL=0})}return ''}
  var pend=YT.accAll.filter(function(x){return x.status==='pending'}),added=YT.accAll.filter(function(x){return x.status==='added'}).length;
  return '<div class="yt-accadm"><b class="small">🔓 '+t('accAdmT')+'</b><div class="tiny muted">'+t('accAdmH').replace('{p}',pend.length).replace('{a}',added)+'</div>'+
   (pend.length?'<textarea id="yt_acc_list" rows="3" readonly>'+esc(pend.map(function(x){return x.email}).join(', '))+'</textarea>'+
     '<div class="row"><button class="btn sm" data-a="ytAccCopy">📋 '+t('accCopy')+'</button><a class="btn sm sec" href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">↗ Google</a><button class="btn sm sec" data-a="ytAccMark">✅ '+t('accMark')+'</button></div>':'<div class="tiny muted">'+t('accNone')+'</div>')+'</div>'}
function ytAccCopy(){var el=document.getElementById('yt_acc_list');if(!el)return;var v=el.value;
  try{navigator.clipboard.writeText(v).then(function(){toast('📋 '+t('accCopied'))},function(){el.select();toast(v)})}catch(e){el.select()}}
function ytAccMark(){var ids=(YT.accAll||[]).filter(function(x){return x.status==='pending'}).map(function(x){return x.user_id});if(!ids.length)return;
  sb.from('yt_access').update({status:'added'}).in('user_id',ids).then(function(r){if(r.error){toast('⚠ '+niceErr(r.error));return}YT.accAll=null;toast('✅ '+t('accMarked').replace('{n}',ids.length));render()})}

/* ---------- talking to the Edge Function ---------- */
async function ytCall(a,body,headers){
  var r=await sb.functions.invoke('yt-ai?a='+a,{body:body,headers:headers||{}});
  if(r.error){var msg=r.error.message||'error';try{if(r.error.context&&r.error.context.json){var j=await r.error.context.json();msg=j.error||msg}}catch(e){}
    if(msg==='yt_limit')msg=t('ytLimit');else if(msg==='yt_busy')msg=t('ytBusy');else if(/Failed to send|fetch/i.test(msg))msg=a==='start'||a==='analyze'?t('ytNoFn'):t('ytNetErr')+' ('+msg+')';throw new Error(msg)}
  return r.data}
function ytStage(s,p){YT.busy=s;if(p!=null)YT.prog=p;var a=$('yt_stage'),b=$('yt_bar');if(a&&b){a.textContent=s;b.style.width=Math.round(YT.prog*100)+'%'}else if(isYt())render()}
function ytId(u){var m=String(u||'').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);return m?m[1]:''}
var ytSleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};

async function ytGo(){if(YT.busy)return;if(!ytAllowed())return;
  if(YT.left===0){toast('⚠ '+t('ytLimit'));return}
  if(YT.src==='url'){if(!ytId(YT.url)){toast('⚠ '+t('ytBadUrl'));return}}
  else if(!YT.file){toast('⚠ '+t('ytPickFile'));return}
  else if(YT.file.size>21474836480){toast('⚠ '+t('ytTooBig'));return}
  /* a new analysis: the old answer disappears at once (never shown for the new video) */
  YT.res=null;YT.tf='';YT.desc='';YT.tags='';YT.ti=0;if(YT.pub)YT.pub.vid='';
  var base={dur:YT.src==='file'?(YT.fdur||0):0,mode:YT.mode==='fast'?'fast':'accurate',lang:YT.lang,game:YT.game,note:YT.note,title:YT.title,channel:brandName(),app:ytAppUrl(),yt:safeUrl(cfg('yt',''))||''};
  try{
    var job;
    if(ytTokOk()){ytStage(t('ytS_chan'),0.02);var cd=await ytChanForAI();if(cd)base.chan=cd}
    if(YT.src==='url'){ytStage(t('ytS_send'),0.05);job=await ytCall('analyze',Object.assign({src:'url',url:YT.url},base))}
    else{var f=YT.file,info=await ytUploadFile(f);
      ytStage(t('ytS_send'),0.72);job=await ytCall('analyze',Object.assign({src:'file',uri:info.uri,name:info.name,mime:info.mime||f.type,fname:f.name},base))}
    var data=await ytWaitJob(job.job,job.runs);
    ytUseResult(data,{title:job.title});YT.busy='';YT.prog=0;YT.left=null;render();toast('✨ '+t('ytDone'));
    setTimeout(function(){var c=document.querySelector('.ytv .card:nth-of-type(3)');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},80);
  }catch(e){YT.busy='';YT.prog=0;YT.left=null;render();toast('⚠ '+(e.message||e))}}

/* upload a video file to the AI (fast, resumable) → {uri,name,mime}. Used by Analyse and Reels. */
/* ---- straight to Google: the upload link needs no key, so the phone sends big pieces directly (full speed).
   If this phone/network can't (first piece fails), the old relay through the server takes over from where Google is. ---- */
function ytXhrPiece(url,blob,off,fin,onp){return new Promise(function(ok,no){var x=new XMLHttpRequest();x.open('POST',url,true);
  x.setRequestHeader('X-Goog-Upload-Offset',String(off));x.setRequestHeader('X-Goog-Upload-Command',fin?'upload, finalize':'upload');x.timeout=240000;
  x.upload.onprogress=function(e){if(e.lengthComputable)onp(e.loaded)};
  x.onload=function(){if(x.status>=200&&x.status<300)ok(x.responseText||'');else{var e=new Error('Google '+x.status);e.http=x.status;no(e)}};
  x.onerror=function(){var e=new Error('network');e.net=1;no(e)};x.ontimeout=function(){var e=new Error('timeout');e.net=1;no(e)};x.send(blob)})}
function ytDirectOk(){try{var n=+localStorage.getItem('jit_up_direct_no')||0;return Date.now()-n>86400000}catch(e){return true}}
async function ytUpDirect(f,st){var pb=st.chunk||8388608,size=Math.max(pb,Math.floor(67108864/pb)*pb),off=0,t0=Date.now(),errs=0,sent=0;
  var show=function(at){var sp=(at-0)/Math.max(0.5,(Date.now()-t0)/1000);ytStage(t('ytS_up')+' '+(at/f.size*100).toFixed(at/f.size<0.1?1:0)+'% · '+mb(at)+' / '+mb(f.size)+(at>pb?' · '+mb(sp)+'/s':'')+' · ⚡ direct',0.05+0.6*at/f.size)};
  show(0);
  while(off<f.size){var e2=Math.min(f.size,off+size),fin=e2>=f.size;
    try{var txt=await ytXhrPiece(st.url,f.slice(off,e2),off,fin,function(l){show(off+l)});sent++;off=e2;show(off);
      if(fin){var j={};try{j=JSON.parse(txt)}catch(e){}var fl=j.file||{};if(fl.name)return {info:{name:fl.name,uri:fl.uri,mime:fl.mimeType,state:fl.state}};
        var q0=null;try{q0=await ytCall('query',{},{'x-up-url':st.url})}catch(e){}if(q0&&q0.file&&q0.file.name)return {info:q0.file};throw new Error(t('ytUpFail'))}}
    catch(e){if(e.message===t('ytUpFail'))throw e;
      /* first piece never got through: this phone/network can't talk to Google directly → relay */
      if(!sent&&e.net){try{localStorage.setItem('jit_up_direct_no',String(Date.now()))}catch(_){}}
      var q=null;try{q=await ytCall('query',{},{'x-up-url':st.url})}catch(_){}
      if(q&&q.status==='final'&&q.file&&q.file.name)return {info:q.file};
      var at=q&&q.received>=0&&q.received<=f.size&&q.received%pb===0?q.received:off;
      if(!sent&&e.net)return {from:at};
      if(++errs>3)return {from:at};
      off=at;size=Math.max(pb,Math.floor(size/2/pb)*pb);await ytSleep(1200*errs)}}
  return {from:off}}
async function ytUploadFile(f){
  ytStage(t('ytS_up')+' 0%',0.01);
  var st=await ytCall('start',{size:f.size,mime:f.type||'video/mp4',name:f.name}),from=0;
  if(ytDirectOk()&&!window.__noDirect){var dr=await ytUpDirect(f,st);if(dr.info)return await ytUpWait(dr.info);from=dr.from||0}
  /* Fast upload:
     • pieces grow 8 → 16 → 32 MB (fewer waits between pieces); if a big piece fails, back to 8 MB
     • after the first piece we ask Google how much it has: if it answers correctly, 4 pieces go at the same time
     • anything stalls → one piece at a time (always works), continuing from what Google already has */
  var pb=st.chunk||8388608,size=pb,maxSz=pb*4,info=null,next=from,done=from,hi=from,rounds=0,failed=null,t0=Date.now(),W=1,probed=false,lastErr='',
      PMS=window.__pieceMs||150000,PMS4=window.__pieceMs4||60000;
  var show=function(){var sp=done/Math.max(1,(Date.now()-t0)/1000);
    ytStage(t('ytS_up')+' '+(done/f.size*100).toFixed(done/f.size<0.1?1:0)+'% · '+mb(done)+' / '+mb(f.size)+(done>=pb?' · '+mb(sp)+'/s':'')+' · '+(W>1?'⚡×'+W:'×1')+' · '+mb(size)+(lastErr?' · ⚠ '+lastErr.slice(0,80):''),0.05+0.6*done/f.size)};
  var piece=function(o,e2,fin){var h={'x-up-url':st.url,'x-up-off':String(o),'x-up-final':fin?'1':'0'};
    return Promise.race([ytCall(W===1?'chunk&seq=1':'chunk',f.slice(o,e2),h),ytSleep(W>1?PMS4:PMS).then(function(){throw new Error('piece timeout')})])};
  var worker=async function(){while(!failed&&next<f.size){var o=next,e2=Math.min(f.size,o+size),fin=e2>=f.size;next=e2;
      try{var res=await piece(o,e2,fin);if(fin)info=res.file;done+=e2-o;if(e2>hi)hi=e2;
        if(!fin&&size<Math.min(maxSz,W>1?pb*2:pb*4)&&e2-o===size)size*=2;   // it worked: try a bigger piece next
        show();
        /* probe once after the first piece: can the server keep 4 pieces in order? */
        if(!probed&&W===1&&!fin&&f.size-hi>pb*2){probed=true;try{var pq=await ytCall('query',{},{'x-up-url':st.url});if(pq&&pq.received===hi){W=4;size=Math.min(size,pb*2);show();return}}catch(q){}}
      }catch(e){failed=failed||e;if(!fin&&e2-o>pb){maxSz=Math.max(pb,(e2-o)/2);size=Math.min(size,maxSz)}}}};   // big piece failed → one step smaller, never bigger again
  show();
  for(;;){var ws=[];for(var k=0;k<W;k++)ws.push(worker());await Promise.all(ws);
    if(!failed&&next>=f.size)break;
    if(!failed)continue;   /* switched to ×4 after the probe: start the 4 workers */
    lastErr=failed.message||String(failed);
    var waitErr=/piece_wait|piece timeout/.test(lastErr);
    if(W>1){W=1;rounds=0}else if(++rounds>=6)throw failed;
    if(!waitErr)await ytSleep(1500*Math.max(1,rounds));
    /* continue from Google's own count if it gives one, else from the last piece we know arrived */
    var at=hi,qy=null;try{qy=await ytCall('query',{},{'x-up-url':st.url})}catch(q){}
    if(qy&&qy.status==='final'&&!info)throw failed;
    if(qy&&qy.received>=0&&qy.received<=f.size&&qy.received%pb===0&&qy.received>=hi)at=qy.received;
    next=at;done=at;failed=null;show()}
  if(!info||!info.uri)throw new Error(t('ytUpFail'));
  return await ytUpWait(info)}
async function ytUpWait(info){if(!info||!info.uri)throw new Error(t('ytUpFail'));
  var waited=0,unk=0;while(info.state!=='ACTIVE'){ytStage(t('ytS_proc')+' '+waited+'s',0.68);await ytSleep(4000);waited+=4;var s=await ytCall('state',{name:info.name});info.state=s.state;if(s.state==='FAILED')throw new Error(t('ytUpFail'));if(s.state==='UNKNOWN'&&++unk>=4)throw new Error(t('ytUpFail')+(s.error?' ('+s.error+')':''));if(waited>900)throw new Error(t('ytTimeout'))}
  return info}

/* wait for a server job, take its answer once (the server row is deleted at the same time) */
/* long videos are watched in several server runs (~2.5 min each): wait for all of them */
async function ytWaitJob(jobId,runs){
  runs=Math.max(1,Math.min(6,+runs||1));var tAi=Date.now(),row=null,lim=200000+(runs-1)*150000;
  while(Date.now()-tAi<lim){var sec=Math.round((Date.now()-tAi)/1000);ytStage(t('ytS_ai')+' '+sec+'s'+(runs>1?' · '+t('ytLongWait').replace('{m}',Math.ceil(lim/60000)):''),Math.min(0.97,0.75+0.22*sec*1000/lim));await ytSleep(3500);
    var q=await sb.from('yt_jobs').select('id,status,error').eq('id',jobId);row=(q.data||[])[0];if(row&&row.status!=='working')break}
  if(!row||row.status==='working'){sb.rpc('yt_drop',{p_id:jobId}).then(function(){},function(){});throw new Error(t('ytTimeout'))}
  if(row.status==='error'){sb.rpc('yt_drop',{p_id:jobId}).then(function(){},function(){});throw new Error(row.error||'AI error')}
  var pop=await sb.rpc('yt_pop',{p_id:jobId});if(pop.error||!pop.data)throw new Error(t('ytTimeout'));
  return pop.data}

/* small helper: shrink a picture (used for the poster style reference) */
function shrinkTo(src,max){return new Promise(function(res){var im=new Image();im.onload=function(){var r=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*r);c.height=Math.round(im.height*r);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.9))};im.onerror=function(){res('')};im.src=src})}
function ytAfter(){}

/* ---------- 3) Publish to YouTube ---------- */
function vYtPub(){var p=YT.pub,cid=cfg('ytClientId',''),has=!!YT.res,aud=cfg('ytAudited',false)===true;
  var out=ytHead();
  if(!has)return out+'<div class="card st"><p>'+t('ytPubNeed')+'</p><button class="btn" data-go="yt_an">🔍 '+t('ytGo')+'</button></div>'+ytAcctCard();
  out+='<div class="card st"><h2>🚀 '+t('ytPublish')+'</h2><div class="yt-prev"><div class="grow st"><b class="small">'+esc(YT.tf||'—')+'</b><div class="tiny muted">'+esc(String(YT.desc).slice(0,140))+'…</div><div class="tiny muted"># '+ytTags().length+' tags</div></div></div>'+
   '<div class="row"><button class="btn sm sec" data-go="yt_an">✏ '+t('ytEdit')+'</button></div></div>';
  if(!cid)return out+'<div class="card st"><h3>🔌 '+t('ytConnect')+'</h3><p class="small muted">'+t(canAdminP()?'ytNoCidA':'ytNoCid')+'</p></div>';
  if(!ytTokOk()){if(YT.acct&&YT.acct.email)return out+'<div class="card st"><div class="row">'+(YT.acct.img?'<img src="'+esc(YT.acct.img)+'" alt="" style="width:40px;height:40px;border-radius:50%">':'')+'<div class="grow"><b>'+esc(YT.acct.title||'YouTube')+'</b><div class="tiny muted">'+esc(YT.acct.email)+'</div></div><button class="btn sm sec" data-a="ytDisc">'+t('ytDisc')+'</button></div><div class="tiny muted">'+t('ytRemembered')+'</div><button class="btn block" data-a="ytConnect" style="background:#FF0033">▶ '+t('ytContinue')+'</button></div>';
    return out+'<div class="card st"><h3>🔌 '+t('ytConnect')+'</h3><p class="small muted">'+t('ytConnectH')+'</p><button class="btn" data-a="ytConnect" style="background:#FF0033">▶ '+t('ytConnectB')+'</button></div>'+ytAccessCard()}
  /* (re)load the channel's video list whenever it is empty: after an upload it is cleared so the new video shows */
  if(YT.uploads==null&&!YT._chLoading){YT._chLoading=1;setTimeout(function(){ytLoadChannel().then(function(){YT._chLoading=0})},0)}
  out+='<div class="card st"><div class="row">'+(YT.ch&&YT.ch.img?'<img src="'+esc(YT.ch.img)+'" alt="" style="width:36px;height:36px;border-radius:50%">':'')+'<div class="grow"><b>'+esc(YT.ch?YT.ch.title:'YouTube')+'</b><div class="tiny muted">'+esc((YT.acct&&YT.acct.email)||t('ytConnected'))+'</div></div><button class="btn sm sec" data-a="ytDisc">'+t('ytDisc')+'</button></div>'+
   '<div class="chips"><button class="chip'+(p.mode==='update'?' on':'')+'" data-a="ytMode" data-v="update">✏ '+t('ytModeU')+'</button><button class="chip'+(p.mode==='upload'?' on':'')+'" data-a="ytMode" data-v="upload">⬆ '+t('ytModeN')+'</button></div></div>';
  if(p.mode==='update'){
    out+='<div class="card st"><h3>'+t('ytPickV')+'</h3><div class="tiny muted">'+t('ytPickH')+'</div>';
    if(YT.uploads==null)out+='<div class="small muted">⏳</div>';
    else if(!YT.uploads.length)out+='<div class="small muted">'+t('ytNoVids')+'</div>';
    else out+=YT.uploads.map(function(v){return '<div class="yt-vid'+(p.vid===v.id?' on':'')+'" data-a="ytPick" data-id="'+v.id+'"><img src="'+esc(v.img)+'" alt=""><div class="grow"><div class="small b">'+esc(v.title)+'</div><span class="tag">'+esc(v.privacy)+'</span></div></div>'}).join('');
    out+='<label class="f">'+t('ytPriv')+'<select data-yi="pub.privacy">'+['keep','public','unlisted','private'].map(function(x){return '<option value="'+x+'"'+(p.privacy===x?' selected':'')+'>'+t('yp_'+x)+'</option>'}).join('')+'</select></label>'+
     
     ytLocCard(YT.locOut&&YT.out?'✅ 🌐 '+esc(YT.locOut):'')+
     '<button class="btn block" data-a="ytApply"'+(!p.vid||YT.busy?' disabled':'')+'>✅ '+t('ytApply')+'</button>'+ytPubBusy()+'</div>'}
  else{
    if(!aud)out+='<div class="card st yt-warn"><h3>⚠ '+t('ytAudT')+'</h3><p class="small">'+t('ytAudH')+'</p><button class="btn sec sm" data-a="ytMode" data-v="update">✏ '+t('ytModeU')+'</button></div>';
    else if(!YT.file)out+='<div class="card st"><p class="small">'+t('ytNeedFile')+'</p><button class="btn sec sm" data-go="yt_an">⬆ '+t('ytFileT')+'</button></div>';
    else out+='<div class="card st"><div class="small b">🎬 '+esc(YT.file.name)+' · '+mb(YT.file.size)+'</div>'+
      '<label class="f">'+t('ytPriv')+'<select data-yi="pub.newPriv">'+['public','unlisted','private'].map(function(x){return '<option value="'+x+'"'+(p.newPriv===x?' selected':'')+'>'+t('yp_'+x)+'</option>'}).join('')+'</select></label>'+
      
      '<label class="row small b"><input type="checkbox" data-yc="pub.notify" style="width:auto"'+(p.notify?' checked':'')+'> '+t('ytNotify')+'</label>'+
      ytLocCard(YT.locOut&&YT.out?'✅ 🌐 '+esc(YT.locOut):'')+
      '<button class="btn block" data-a="ytUpload"'+(YT.busy?' disabled':'')+'>⬆ '+t('ytUploadB')+'</button>'+ytPubBusy()+'</div>'}
  if(YT.out)out+='<div class="card st yt-ok"><b>✅ '+t('ytLive')+'</b><a class="btn sec sm" href="https://studio.youtube.com/video/'+esc(YT.out)+'/edit" target="_blank" rel="noopener">YouTube Studio ↗</a><a class="btn sec sm" href="https://youtu.be/'+esc(YT.out)+'" target="_blank" rel="noopener">▶ '+t('ytWatch')+'</a></div>';
  return out}
/* the YouTube account box (shown even before an analysis) */
function ytAcctCard(){if(!cfg('ytClientId',''))return '';
  if(ytTokOk()){var em=(YT.acct&&YT.acct.email)||'',ti=(YT.ch&&YT.ch.title)||(YT.acct&&YT.acct.title)||'YouTube',im=(YT.ch&&YT.ch.img)||(YT.acct&&YT.acct.img)||'';
    return '<div class="card st"><div class="row">'+(im?'<img src="'+esc(im)+'" alt="" style="width:40px;height:40px;border-radius:50%">':'')+'<div class="grow"><b>'+esc(ti)+'</b><div class="tiny muted">✅ '+esc(em||t('ytConnected'))+'</div></div><button class="btn sm sec" data-a="ytDisc">'+t('ytDisc')+'</button></div></div>'}
  if(YT.acct&&YT.acct.email)return '<div class="card st"><div class="row">'+(YT.acct.img?'<img src="'+esc(YT.acct.img)+'" alt="" style="width:40px;height:40px;border-radius:50%">':'')+'<div class="grow"><b>'+esc(YT.acct.title||'YouTube')+'</b><div class="tiny muted">'+esc(YT.acct.email)+'</div></div><button class="btn sm sec" data-a="ytDisc">'+t('ytDisc')+'</button></div><div class="tiny muted">'+t('ytRemembered')+'</div><button class="btn block" data-a="ytConnect" style="background:#FF0033">▶ '+t('ytContinue')+'</button></div>';
  return '<div class="card st"><h3>🔌 '+t('ytConnect')+'</h3><p class="small muted">'+t('ytConnectH')+'</p><button class="btn" data-a="ytConnect" style="background:#FF0033">▶ '+t('ytConnectB')+'</button></div>'+ytAccessCard()}
function ytPubBusy(){return YT.busy?'<div class="ytbusy"><div class="small b" id="yt_stage">'+esc(YT.busy)+'</div><div class="bar"><i id="yt_bar" style="width:'+Math.round(YT.prog*100)+'%"></i></div></div>':''}

var GIS_CLIENT=null,GIS_NEXT=null;
function ytTokOk(){if(!YT.tok&&YT.tok0&&YT.exp0>Date.now()){YT.tok=YT.tok0;YT.tokExp=YT.exp0}return !!YT.tok&&Date.now()<YT.tokExp}
/* sign in once: the Gmail + channel are remembered on this phone; later only a quick tap (no password) */
function ytConnect(next,force){var cid=cfg('ytClientId','');if(!cid)return;GIS_NEXT=next||null;
  loadScript('https://accounts.google.com/gsi/client').then(function(){
    if(!GIS_CLIENT)GIS_CLIENT=google.accounts.oauth2.initTokenClient({client_id:cid,scope:'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl https://www.googleapis.com/auth/yt-analytics.readonly openid email profile',include_granted_scopes:false,
      callback:function(r){if(r&&r.access_token){YT.tok=r.access_token;YT.tokExp=Date.now()+((+r.expires_in||3600)-60)*1000;try{localStorage.setItem('jit_yt_tok',JSON.stringify({t:YT.tok,exp:YT.tokExp}))}catch(e){}
          YT.uploads=null;YT.cd=null;YT.cdErr='';YT.rv={};YT.anaErr='';
          var gotAna=!r.scope||/yt-analytics\.readonly/.test(r.scope);YT.needScope=!gotAna;YT.scopeDenied=!gotAna;ytLoadChannel();var n=GIS_NEXT;GIS_NEXT=null;if(n)setTimeout(n,300)}else toast('⚠ '+t('ytAuthFail'))},
      error_callback:function(){toast('⚠ '+t('ytAuthFail'))}});
    var em=YT.acct&&YT.acct.email;GIS_CLIENT.requestAccessToken(force?(em?{prompt:'consent',login_hint:em,hint:em}:{prompt:'consent'}):em?{prompt:'',login_hint:em,hint:em}:{prompt:'select_account'})}).catch(function(){toast('⚠ '+t('ytAuthFail'))})}
function ytForget(){try{if(window.google&&YT.tok)google.accounts.oauth2.revoke(YT.tok,function(){})}catch(e){}YT.tok='';YT.tok0='';YT.tokExp=0;YT.acct=null;YT.ch=null;YT.uploads=null;YT.cd=null;YT.cdErr='';YT.rv={};YT.needScope=false;YT.scopeDenied=false;YT.anaErr='';
  try{localStorage.removeItem('jit_yt_acct');localStorage.removeItem('jit_yt_tok')}catch(e){}ytDrvForget();render()}
async function ytApi(path,opt){opt=opt||{};var r=await fetch((opt.upload?'https://www.googleapis.com/upload/youtube/v3/':'https://www.googleapis.com/youtube/v3/')+path,{method:opt.method||'GET',headers:Object.assign({Authorization:'Bearer '+YT.tok},opt.json?{'Content-Type':'application/json'}:{},opt.headers||{}),body:opt.json?JSON.stringify(opt.json):opt.body});
  if(r.status===401){YT.tok='';YT.tok0='';try{localStorage.removeItem('jit_yt_tok')}catch(e){}render();throw new Error(t('ytAuthAgain'))}
  var j=await r.json().catch(function(){return {}});if(!r.ok){var m=(j.error&&j.error.message)||('YouTube error '+r.status);var rs=j.error&&j.error.errors&&j.error.errors[0]&&j.error.errors[0].reason;if(rs==='forbidden'&&/thumbnail/i.test(path))m=t('ytThumbVerify');if(rs==='youtubeSignupRequired')m=t('ytNoChannel');if(rs==='forbidden'&&/videos/.test(path))m=t('ytNotYours');throw new Error(m)}return j}
async function ytLoadChannel(){try{var c=await ytApi('channels?part=snippet,contentDetails&mine=true'),ch=(c.items||[])[0];if(!ch)throw new Error(t('ytNoChannel'));
  YT.ch={id:ch.id,title:ch.snippet.title,img:((ch.snippet.thumbnails||{}).default||{}).url||'',up:ch.contentDetails.relatedPlaylists.uploads};
  var em=(YT.acct&&YT.acct.email)||'';try{var ui=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+YT.tok}});if(ui.ok){var uj=await ui.json();em=uj.email||em}}catch(e){}
  YT.acct={email:em,title:YT.ch.title,img:YT.ch.img};try{localStorage.setItem('jit_yt_acct',JSON.stringify(YT.acct))}catch(e){}render();
  var l=await ytApi('playlistItems?part=snippet,status&maxResults=15&playlistId='+encodeURIComponent(YT.ch.up));
  YT.uploads=(l.items||[]).map(function(i){var s=i.snippet||{};return {id:(s.resourceId||{}).videoId,title:s.title,img:((s.thumbnails||{}).medium||(s.thumbnails||{}).default||{}).url||'',privacy:(i.status||{}).privacyStatus||''}}).filter(function(v){return v.id});
  var guess=ytId(YT.url);if(!YT.pub.vid&&guess&&YT.uploads.some(function(v){return v.id===guess}))YT.pub.vid=guess;render()}catch(e){YT.uploads=YT.uploads||[];render();toast('⚠ '+(e.message||e))}}
function ytSnippetNew(old){var o=old||{};return {title:YT.tf.slice(0,100),description:String(YT.desc).replace(/[<>]/g,'').slice(0,5000),tags:ytTagsSafe(),categoryId:o.categoryId||'20',defaultLanguage:o.defaultLanguage,defaultAudioLanguage:o.defaultAudioLanguage}}
function ytTagsSafe(){var out=[],n=0;ytTags().forEach(function(x){x=x.replace(/[<>,]/g,'').slice(0,100);var c=x.length+(/\s/.test(x)?2:0)+1;if(x&&n+c<=495){out.push(x);n+=c}});return out}
async function ytApply(){var vid=YT.pub.vid;if(!vid||YT.busy)return;if(!ytTokOk()){ytConnect(ytApply);return}if(!YT.tf){toast('⚠ '+t('ytNoTitle'));return}
  try{YT.out=null;ytStage(t('ytS_meta'),0.2);render();
    var g=await ytApi('videos?part=snippet,status&id='+encodeURIComponent(vid)),v=(g.items||[])[0];if(!v)throw new Error(t('ytNotYours'));
    var body={id:vid,snippet:ytSnippetNew(v.snippet)},parts='snippet';
    var lc=await ytLocGet(body.snippet.title,body.snippet.description);
    if(lc){try{var gl=await ytApi('videos?part=localizations,snippet&id='+encodeURIComponent(vid)),vl=(gl.items||[])[0]||{};
      if(ytLocApply(body,lc,vl.localizations))parts+=',localizations'}catch(e){}}
    if(YT.pub.privacy!=='keep'){var s=v.status||{};body.status={privacyStatus:YT.pub.privacy,embeddable:s.embeddable,license:s.license,publicStatsViewable:s.publicStatsViewable,selfDeclaredMadeForKids:!!s.selfDeclaredMadeForKids};parts+=',status'}
    await ytApi('videos?part='+parts,{method:'PUT',json:body});
    YT.out=vid;YT.locOut=parts.indexOf('localizations')>0?ytLocNames(lc):'';YT.busy='';YT.prog=0;YT.uploads=null;render();ytLoadChannel();toast('✅ '+t('ytApplied')+(YT.locOut?' · 🌐 '+YT.locOut:''))}
  catch(e){YT.busy='';YT.prog=0;render();toast('⚠ '+(e.message||e))}}
function ytYtSend(f,meta,notify,label){
  return fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status'+(meta.localizations?',localizations':'')+'&notifySubscribers='+(notify?'true':'false'),{method:'POST',
    headers:{Authorization:'Bearer '+YT.tok,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Length':String(f.size),'X-Upload-Content-Type':f.type||'video/mp4'},body:JSON.stringify(meta)})
  .then(function(r){if(!r.ok)return r.json().catch(function(){return {}}).then(function(j){throw new Error((j.error&&j.error.message)||('YouTube error '+r.status))});var loc=r.headers.get('Location');if(!loc)throw new Error('YouTube upload link missing');
    return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('PUT',loc);x.setRequestHeader('Content-Type',f.type||'video/mp4');
      x.upload.onprogress=function(e){if(e.lengthComputable)ytStage(label+' '+Math.round(e.loaded/e.total*100)+'%',0.02+0.95*e.loaded/e.total)};
      x.onload=function(){try{var j=JSON.parse(x.responseText||'{}');if(x.status>=200&&x.status<300&&j.id)res(j);else rej(new Error((j.error&&j.error.message)||('YouTube error '+x.status)))}catch(e){rej(e)}};
      x.onerror=function(){rej(new Error(t('ytNet')))};x.send(f)})})}
async function ytUpload(){var f=YT.file;if(!f||YT.busy)return;if(!ytTokOk()){ytConnect(ytUpload);return}if(!YT.tf){toast('⚠ '+t('ytNoTitle'));return}YT.out=null;
  ytStage(t('ytS_yt')+' 0%',0.01);render();
  var meta={snippet:ytSnippetNew(null),status:{privacyStatus:YT.pub.newPriv,selfDeclaredMadeForKids:false}};
  var lc=await ytLocGet(meta.snippet.title,meta.snippet.description);YT.locOut=ytLocApply(meta,lc)?ytLocNames(lc):'';
  fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status'+(meta.localizations?',localizations':'')+'&notifySubscribers='+(YT.pub.notify?'true':'false'),{method:'POST',
    headers:{Authorization:'Bearer '+YT.tok,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Length':String(f.size),'X-Upload-Content-Type':f.type||'video/mp4'},body:JSON.stringify(meta)})
  .then(function(r){if(!r.ok)return r.json().then(function(j){throw new Error((j.error&&j.error.message)||('YouTube error '+r.status))});var loc=r.headers.get('Location');if(!loc)throw new Error('YouTube upload link missing');
    return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('PUT',loc);x.setRequestHeader('Content-Type',f.type||'video/mp4');
      x.upload.onprogress=function(e){if(e.lengthComputable)ytStage(t('ytS_yt')+' '+Math.round(e.loaded/e.total*100)+'%',0.02+0.8*e.loaded/e.total)};
      x.onload=function(){try{var j=JSON.parse(x.responseText||'{}');if(x.status>=200&&x.status<300&&j.id)res(j);else rej(new Error((j.error&&j.error.message)||('YouTube error '+x.status)))}catch(e){rej(e)}};
      x.onerror=function(){rej(new Error(t('ytNet')))};x.send(f)})})
  .then(function(v){YT.out=v.id})
  .then(function(){YT.busy='';YT.prog=0;YT.uploads=null;render();toast('✅ '+t('ytUploaded'))})
  .catch(function(e){YT.busy='';YT.prog=0;render();toast('⚠ '+(e.message||e))})}

/* ---------- typing into YouTube Studio fields ---------- */
document.addEventListener('toggle',function(ev){var el=ev.target,k=el&&el.getAttribute&&el.getAttribute('data-yd');if(k)YT.dOpen[k]=el.open},true);
/* remember at the click itself: a redraw right after the click must not close the box again */
document.addEventListener('click',function(ev){var sm=ev.target&&ev.target.closest&&ev.target.closest('summary');var dt=sm&&sm.parentElement;var k=dt&&dt.tagName==='DETAILS'&&dt.getAttribute('data-yd');if(k)YT.dOpen[k]=!dt.open},true);
document.addEventListener('input',function(ev){var el=ev.target,k=el.getAttribute&&el.getAttribute('data-yi');if(!k)return;ytSet(k,el.value);
  if(k==='tf'&&$('yt_tfc'))$('yt_tfc').textContent=el.value.length+'/100';
  if(k==='tags'&&$('yt_tgc')){var n=ytTags().join(',').length;$('yt_tgc').textContent=n+'/500 · '+t('ytTagsH');$('yt_tgc').style.color=n>500?'var(--red)':''}
});
document.addEventListener('change',function(ev){var el=ev.target;
  if(el.getAttribute&&el.getAttribute('data-yi')){ytSet(el.getAttribute('data-yi'),el.value);if(el.tagName==='SELECT')render()}
  if(el.getAttribute&&el.getAttribute('data-yc')){ytSet(el.getAttribute('data-yc'),el.checked);if(/^loc\./.test(el.getAttribute('data-yc')))render()}
  if(el.id==='yt_rfile'||el.id==='yt_file'||(el.getAttribute&&el.getAttribute('data-pick')))ytPick(el)});

/* ---------- channel analytics (only in memory, never saved) ---------- */
function ytDay(d){return d.toISOString().slice(0,10)}
async function ytAna(q){var r=await fetch('https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&endDate='+ytDay(new Date())+'&'+q,{headers:{Authorization:'Bearer '+YT.tok}});
  var j=await r.json().catch(function(){return {}});
  if(r.status===401){YT.tok='';YT.tok0='';try{localStorage.removeItem('jit_yt_tok')}catch(e){}throw new Error(t('ytAuthAgain'))}
  if(r.status===403){var m=String((j.error&&j.error.message)||'');
    if(/insufficient|scope/i.test(m)){YT.needScope=true;YT.anaErr='';var e=new Error(t('ytNeedScope'));e.scope=1;throw e}
    YT.anaErr=m||('403');var e2=new Error(m);e2.scope=1;throw e2}
  if(!r.ok)throw new Error((j.error&&j.error.message)||('Analytics error '+r.status));
  return (j.rows||[])}
function ytAgo(days){return ytDay(new Date(Date.now()-days*86400000))}
async function ytChanData(force){
  if(!force&&YT.cd&&Date.now()-YT.cd.at<1800000)return YT.cd;
  if(!YT.ch)await ytLoadChannel();if(!YT.ch)throw new Error(t('ytNoChannel'));
  var pl=await ytApi('playlistItems?part=contentDetails&maxResults=20&playlistId='+encodeURIComponent(YT.ch.up));
  var ids=(pl.items||[]).map(function(i){return i.contentDetails&&i.contentDetails.videoId}).filter(Boolean);
  var vids=[];
  if(ids.length){var vr=await ytApi('videos?part=snippet,statistics&id='+ids.join(','));
    vids=(vr.items||[]).map(function(v){var sn=v.snippet||{},th=sn.thumbnails||{},pub=Date.parse(sn.publishedAt)||Date.now(),days=(Date.now()-pub)/86400000;
      return {id:v.id,title:sn.title||'',tags:(sn.tags||[]).slice(0,15),img:(th.medium||th.default||{}).url||'',pub:pub,days:days,views:+((v.statistics||{}).viewCount)||0,avp:0,mins:0}})}
  var srch=[],rows=[];
  var jobs=[ytAna('startDate='+ytAgo(90)+'&metrics=views&dimensions=insightTrafficSourceDetail&filters=insightTrafficSourceType==YT_SEARCH&sort=-views&maxResults=25').then(function(r){srch=r})];
  if(ids.length)jobs.push(ytAna('startDate=2006-01-01&metrics=views,averageViewPercentage,estimatedMinutesWatched&dimensions=video&filters=video=='+ids.join(',')+'&sort=-views&maxResults=50').then(function(r){rows=r}));
  await Promise.all(jobs);
  rows.forEach(function(x){var v=vids.find(function(y){return y.id===x[0]});if(v){v.views=Math.max(v.views,+x[1]||0);v.avp=Math.round(+x[2]||0);v.mins=Math.round(+x[3]||0)}});
  vids.forEach(function(v){v.perDay=Math.round(v.views/Math.max(1,v.days))});
  var ok=vids.filter(function(v){return v.days>=2}).sort(function(a,b){return b.perDay-a.perDay});
  var mid=ok.length?ok[Math.floor(ok.length/2)].perDay:0;
  YT.cd={at:Date.now(),vids:vids,mid:mid,search:srch.map(function(x){return {q:String(x[0]||''),views:+x[1]||0}}).filter(function(x){return x.q}),
    best:ok.slice(0,5),weak:ok.length>=6?ok.slice(-3):[]};
  return YT.cd}
/* what goes to the AI: small, no ids, no thumbnails */
async function ytChanForAI(){try{var c=await Promise.race([ytChanData(false),ytSleep(9000).then(function(){return null})]);if(!c)return null;
  var v=function(x){return {title:x.title,tags:x.tags,views:x.views,perDay:x.perDay,avp:x.avp}};
  if(!c.search.length&&!c.best.length)return null;
  return {search:c.search.slice(0,25),best:c.best.map(v),weak:c.weak.map(v)}}catch(e){return null}}
function ytChanLine(){if(!cfg('ytClientId',''))return '';
  if(ytTokOk()&&YT.anaErr)return '<div class="tiny muted">📊 '+t('ytAnaOff')+' <a href="#yt_rep" data-go="yt_rep">'+t('yt_rep')+'</a></div>';
  if(!ytTokOk())return '<div class="tiny muted">📊 '+t('ytChanOff')+' <a href="#yt_rep" data-go="yt_rep">'+t('ytConnect')+'</a></div>';
  if(YT.needScope)return '<div class="tiny muted">📊 '+t('ytNeedScope')+' <button class="btn sm sec" data-a="ytScope">'+t('ytAllow')+'</button></div>';
  return '<div class="tiny muted">📊 '+t('ytChanOn')+'</div>'}
function ytVerdict(v,mid){if(v.days<2)return '<span class="tag">⏳ '+t('ytWait2')+'</span>';if(!mid)return '';
  var r=v.perDay/mid;return r>=1.5?'<span class="tag" style="background:var(--green);color:#000">🔥 '+t('ytGood')+'</span>':r<=0.5?'<span class="tag" style="background:var(--red);color:#fff">📉 '+t('ytLow')+'</span>':'<span class="tag">👍 '+t('ytOk')+'</span>'}
function nf(n){n=+n||0;return n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':String(n)}
var YT_SRC={YT_SEARCH:'🔍 YouTube search',SUGGESTED:'👉 Suggested videos',BROWSE:'🏠 Home / browse',SHORTS:'📱 Shorts feed',EXT_URL:'🌐 Outside links',NOTIFICATION:'🔔 Notifications',SUBSCRIBER:'⭐ Subscribers',PLAYLIST:'📃 Playlists',CHANNEL:'📺 Channel page',YT_CHANNEL:'📺 Channel page',NO_LINK_OTHER:'❔ Direct / unknown',YT_OTHER_PAGE:'📄 Other YouTube pages',END_SCREEN:'🎬 End screens',HASHTAGS:'# Hashtags',RELATED_VIDEO:'👉 Related videos'};

/* ---------- 3) Report ---------- */
function vYtRep(){var a=vYtRep0();return a+ytWeekCard()+ytMetaRep()+ytCrCard()}
function vYtRep0(){var out=ytHead()+'<div class="card st yt-hero"><b>📊 '+t('ytRepT')+'</b><div class="tiny muted">'+t('ytRepH')+'</div></div>';
  if(!cfg('ytClientId',''))return out+'<div class="card st"><p class="small muted">'+t(canAdminP()?'ytNoCidA':'ytNoCid')+'</p></div>';
  if(!ytTokOk())return out+ytAcctCard();
  if(YT.anaErr)return out+'<div class="card st yt-warn"><h3>⚠ '+t('ytAnaOff')+'</h3><div class="tiny muted">Google: '+esc(YT.anaErr.slice(0,300))+'</div><p class="small">'+t(/not been used|disabled|accessNotConfigured|has not been enabled/i.test(YT.anaErr)?'ytAnaApi':'ytAnaOther')+'</p><button class="btn sec" data-a="ytRepRe">↻ '+t('ytRetry')+'</button></div>';
  if(YT.needScope)return out+'<div class="card st"><p class="small">'+t('ytNeedScopeH')+'</p>'+(YT.scopeDenied?'<p class="small b" style="color:var(--acc2)">☑ '+t('ytTickBox')+'</p>':'')+'<button class="btn block" data-a="ytScope" style="background:#FF0033">▶ '+t('ytAllow')+'</button></div>';
  var c=YT.cd;
  if(!c&&YT.cdErr)return out+'<div class="card st yt-warn"><div class="small">⚠ '+esc(YT.cdErr)+'</div><button class="btn sec sm" data-a="ytRepRe">↻ '+t('ytRetry')+'</button></div>';
  if(!c){if(!YT._cdLoading){YT._cdLoading=1;ytChanData(false).catch(function(e){if(!e.scope)YT.cdErr=String(e.message||e).slice(0,300)}).then(function(){YT._cdLoading=0;if(view==='yt_rep')render()})}
    return out+'<div class="card st"><div class="small muted">⏳ '+t('ytRepLoad')+'</div></div>'}
  out+='<div class="card st"><div class="row between"><h3>🔍 '+t('ytRepSearch')+'</h3><button class="btn sm sec" data-a="ytRepRe">↻</button></div><div class="tiny muted">'+t('ytRepSearchH')+'</div>'+
   (c.search.length?'<div class="yt-tags">'+c.search.slice(0,20).map(function(x){return '<span class="tag">'+esc(x.q)+' · '+nf(x.views)+'</span>'}).join('')+'</div>':'<div class="small muted">'+t('ytRepNone')+'</div>')+'</div>';
  out+='<div class="card st"><h3>🎬 '+t('ytRepVids')+'</h3><div class="tiny muted">'+t('ytRepVidsH')+(c.mid?' · '+t('ytRepMid')+': '+nf(c.mid)+'/'+t('ytDayS'):'')+'</div>'+
   (c.vids.length?c.vids.map(function(v){var o=YT.rv[v.id];
     return '<div class="yt-vid" data-a="ytRepV" data-id="'+esc(v.id)+'">'+(v.img?'<img src="'+esc(v.img)+'" alt="">':'')+'<div class="grow"><div class="small b">'+esc(v.title)+'</div>'+
      '<div class="tiny muted">👁 '+nf(v.views)+' · '+nf(v.perDay)+'/'+t('ytDayS')+(v.avp?' · ⏱ '+v.avp+'% '+t('ytWatched'):'')+'</div>'+ytVerdict(v,c.mid)+'</div></div>'+
      (o?'<div class="card st" style="margin:-4px 0 8px">'+(o.err?'<div class="small muted">⚠ '+esc(o.err)+'</div>':o.load?'<div class="small muted">⏳</div>':
        '<div class="small b">'+t('ytRepFrom')+'</div>'+(o.src.length?o.src.map(function(x){return '<div class="lr"><span class="small">'+esc(YT_SRC[x[0]]||x[0])+'</span><b class="small">'+nf(x[1])+'</b></div>'}).join(''):'<div class="small muted">'+t('ytRepNone')+'</div>')+
        '<div class="small b">'+t('ytRepTerms')+'</div>'+(o.q.length?'<div class="yt-tags">'+o.q.map(function(x){return '<span class="tag">'+esc(x[0])+' · '+nf(x[1])+'</span>'}).join('')+'</div>':'<div class="small muted">'+t('ytRepNone')+'</div>')+
        (v.tags.length?'<div class="small b">'+t('ytTags')+'</div><div class="tiny muted">'+v.tags.map(esc).join(', ')+'</div>':'')+
        '<div class="tiny muted">💡 '+ytTip(v,c.mid,o)+'</div>')+'</div>':'')}).join(''):'<div class="small muted">'+t('ytNoVids')+'</div>')+'</div>';
  return out}
/* ---- title + description in more languages: YouTube shows each viewer the title in their own language ---- */
var YT_LOC=['hi','bn','en','ta','te','mr','pt','id','es'];
function ytLocCard(note){var L=YT.loc||{on:false,langs:[]};
  return '<div class="rlx-loc"><label class="row"><input type="checkbox" data-yc="loc.on"'+(L.on?' checked':'')+'> <b class="small">🌐 '+t('ytLocT')+'</b></label>'+
   (L.on?'<div class="rlx-chips">'+YT_LOC.map(function(l){return '<button class="rlx-chip'+(L.langs.indexOf(l)>=0?' on':'')+'" data-a="ytLocLang" data-v="'+l+'">'+t('ylc_'+l)+'</button>'}).join('')+'</div><div class="tiny muted">'+t('ytLocH')+'</div>':'')+(note?'<div class="tiny b">'+note+'</div>':'')+'</div>'}
function ytLocLang(l){var L=YT.loc;if(YT_LOC.indexOf(l)<0)return;var k=L.langs.indexOf(l);if(k>=0)L.langs.splice(k,1);else if(L.langs.length<8)L.langs.push(l);ytSave();render()}
/* ask the AI once per title+description; never stops an upload (no translation = upload as before) */
async function ytLocGet(title,desc){var L=YT.loc;if(!L||!L.on||!L.langs.length||!String(title||'').trim())return null;
  var key=L.langs.join(',')+'|'+title+'|'+desc;YT._locC=YT._locC||{};if(YT._locC[key])return YT._locC[key];
  try{ytStage('🌐 '+t('ytLocWork'),0.02);var r=await ytCall('loc',{title:String(title).slice(0,100),desc:String(desc||'').slice(0,5000),langs:L.langs});
    if(!r||!r.items||!Object.keys(r.items).length)return null;var src=r.source||'en',items={};
    Object.keys(r.items).forEach(function(k){if(k!==src&&r.items[k]&&r.items[k].title)items[k]={title:String(r.items[k].title).slice(0,100),description:String(r.items[k].description||'').slice(0,5000)}});
    var out={src:src,items:items,n:Object.keys(items).length};YT._locC[key]=out;return out}
  catch(e){toast('⚠ 🌐 '+t('ytLocFail')+' ('+(e.message||e)+')');return null}}
/* the title we send is in the language the AI detected: that becomes the video's main language */
function ytLocApply(meta,lc,old){if(!lc||!lc.n)return false;meta.snippet.defaultLanguage=lc.src;
  meta.localizations=Object.assign({},old||{},lc.items);if(meta.localizations[meta.snippet.defaultLanguage])delete meta.localizations[meta.snippet.defaultLanguage];return true}
function ytLocNames(lc){return lc&&lc.n?Object.keys(lc.items).map(function(k){return t('ylc_'+k)}).join(', '):''}

/* ---- this week vs last week (YouTube + Instagram/Facebook), with what to do next ---- */
function ytWeekCard(){if(!ytTokOk()||YT.needScope||!YT.cd)return '';var W=YT.week;
  if(!W||Date.now()-W.at>3600000){if(!YT._wkL){YT._wkL=1;ytWeekLoad().then(function(){YT._wkL=0;if(view==='yt_rep')render()}).catch(function(){YT._wkL=0})}
    if(!W)return '<div class="card st rlx-week"><h3>📅 '+t('wkT')+'</h3><div class="small muted">⏳ '+t('ytRepLoad')+'</div></div>'}
  var pc=function(a,b){if(!b)return a?'<span class="wk-up">▲ '+t('wkNew')+'</span>':'';var d=Math.round((a-b)/b*100);return '<span class="'+(d>=0?'wk-up':'wk-dn')+'">'+(d>=0?'▲ ':'▼ ')+Math.abs(d)+'%</span>'};
  var tile=function(ic,l,v,p){return '<div class="wk-tile"><div class="tiny muted">'+ic+' '+l+'</div><b>'+v+'</b>'+p+'</div>'};
  var c=W.cur,o=W.prev;
  return '<div class="card st rlx-week"><h3>📅 '+t('wkT')+'</h3><div class="tiny muted">'+esc(W.range)+' · '+t('wkH')+'</div>'+
   '<div class="wk-grid">'+tile('👁',t('wkViews'),nf(c.views),pc(c.views,o.views))+tile('⏱',t('wkHours'),nf(Math.round(c.min/60)),pc(c.min,o.min))+tile('👥',t('wkSubs'),(c.subs>=0?'+':'')+nf(c.subs),pc(Math.max(0,c.subs),Math.max(0,o.subs)))+tile('⬆',t('wkPosted'),W.ups,'')+'</div>'+
   (W.top?'<div class="small">🏆 '+t('wkTop')+': <b>'+esc(W.top.title)+'</b> · 👁 '+nf(W.top.views)+'</div>':'')+
   (W.ig?'<div class="small">📸 '+t('wkIg')+': <b>'+esc(String(W.ig.text||'').slice(0,60))+'</b>'+(W.ig.views!=null?' · 👁 '+nf(W.ig.views):W.ig.likes!=null?' · ❤ '+nf(W.ig.likes):'')+'</div>':'')+
   '<div class="wk-tips">'+W.tips.map(function(x){return '<div class="small">'+x+'</div>'}).join('')+'</div>'+
   '<button class="rlx-mini" data-go="yt_reel">✂ '+t('wkGoReel')+'</button></div>'}
async function ytWeekLoad(){var m='metrics=views,estimatedMinutesWatched,subscribersGained,subscribersLost';
  var r1=await ytAna('startDate='+ytAgo(7)+'&'+m),r0=await ytAna('startDate='+ytAgo(14)+'&'+m),
      cut=function(rows){var x=(rows||[])[0]||[];return {views:+x[0]||0,min:+x[1]||0,subs:(+x[2]||0)-(+x[3]||0)}};
  /* ytAna always ends today: the last 7 days minus the 7 before them */
  var cur=cut(r1),both=cut(r0),prev={views:Math.max(0,both.views-cur.views),min:Math.max(0,both.min-cur.min),subs:both.subs-cur.subs};
  var top=null;try{var tv=await ytAna('startDate='+ytAgo(7)+'&metrics=views&dimensions=video&sort=-views&maxResults=1');var row=(tv||[])[0];
    if(row){var vid=String(row[0]),known=(YT.cd.vids||[]).filter(function(v){return v.id===vid})[0],title=known?known.title:'';
      if(!title){try{var g=await ytApi('videos?part=snippet&id='+encodeURIComponent(vid));title=((g.items||[])[0]||{snippet:{}}).snippet.title||''}catch(e){}}
      top={id:vid,title:title||vid,views:+row[1]||0}}}catch(e){}
  var ups=(YT.cd.vids||[]).filter(function(v){return Date.now()-new Date(v.pub).getTime()<7*86400000}).length;
  var ig=null;if(YT.mrep&&YT.mrep.ig&&YT.mrep.ig.length){ig=YT.mrep.ig.filter(function(x){return Date.now()-new Date(x.at).getTime()<7*86400000}).sort(function(a,b){return (b.views||b.likes||0)-(a.views||a.likes||0)})[0]||null}
  var tips=[],d=prev.views?(cur.views-prev.views)/prev.views:0,bd=YT.best&&YT.best.day>=0?t('yd_'+YT_DAYS[YT.best.day]):'';
  if(!ups)tips.push('⚠ '+t('wkTipNone'));
  else if(ups<3)tips.push('📈 '+t('wkTipMore').replace('{n}',ups));
  if(prev.views&&d<=-0.1)tips.push('🔻 '+t('wkTipDown')+(bd?' '+t('wkTipDay').replace('{d}',bd):''));
  if(prev.views&&d>=0.1)tips.push('🔥 '+t('wkTipUp')+(top?' "'+esc(top.title.slice(0,50))+'"':''));
  if(cur.subs>0)tips.push('👥 '+t('wkTipSubs').replace('{n}',nf(cur.subs)));
  if(!tips.length)tips.push('✅ '+t('wkTipOk'));
  var f=function(dd){return new Date(Date.now()-dd*86400000).toLocaleDateString([], {day:'numeric',month:'short'})};
  YT.week={at:Date.now(),cur:cur,prev:prev,top:top,ups:ups,ig:ig,tips:tips,range:f(7)+' – '+f(0)}}

/* ---- creators like you (admins only): small Free Fire channels in Hindi / Bangla, public YouTube data only.
   "Girl gamer" = the channel itself says so in its own name/description/keywords; the app never guesses anyone's gender. ---- */
var YT_CRQ={hi:{girl:['free fire girl gamer hindi','free fire female gamer india','free fire ladki gamer','gamer girl free fire live hindi'],all:['free fire hindi gamer live','free fire hindi gameplay small channel']},
  bn:{girl:['free fire girl gamer bangla','free fire bengali female gamer','ফ্রি ফায়ার গেমার মেয়ে','gamer girl free fire bangla live'],all:['free fire bangla gamer live','ফ্রি ফায়ার বাংলা গেমার']}};
var YT_GIRL=/\b(girl|girls|female|lady|ladies|ladki|gamer ?girl|girl ?gamer|queen)\b|लड़की|गर्ल|মেয়ে|গার্ল|লেডি/i;
function ytCrPrefs(){if(!YT.cr)YT.cr={lang:'both',girl:true,min:500,max:100000,list:null,busy:0,err:''};return YT.cr}
function ytCrCard(){if(!canAdminP()||!ytTokOk())return '';var C=ytCrPrefs();
  var ch=function(k,v,l){return '<button class="rlx-chip'+(C[k]===v?' on':'')+'" data-a="ytCrSet" data-k="'+k+'" data-v="'+v+'">'+l+'</button>'};
  var out='<div class="card st rlx-cr"><div class="row between"><h3>🤝 '+t('crT')+'</h3><span class="pill">🔒 '+t('crAdmin')+'</span></div><div class="tiny muted">'+t('crH')+'</div>'+
   '<div class="rlx-chips">'+ch('lang','both','🇮🇳 Hindi + Bangla')+ch('lang','hi','Hindi')+ch('lang','bn','Bangla')+'</div>'+
   '<div class="rlx-chips"><button class="rlx-chip'+(C.girl?' on':'')+'" data-a="ytCrSet" data-k="girl" data-v="'+(C.girl?0:1)+'">👩 '+t('crGirl')+'</button>'+
    ch('max',10000,'≤ 10K')+ch('max',50000,'≤ 50K')+ch('max',100000,'≤ 100K')+'</div>'+
   (C.girl?'<div class="tiny muted">'+t('crGirlH')+'</div>':'')+
   '<button class="btn block" data-a="ytCrGo"'+(C.busy?' disabled':'')+'>'+(C.busy?'⏳ '+t('crLoad'):'🔍 '+t(C.list?'crAgain':'crFind'))+'</button>';
  if(C.err)out+='<div class="rlx-warn">⚠ '+esc(C.err)+'</div>';
  if(C.list){var L=C.list.filter(function(x){return x.subs<=C.max&&(!C.girl||x.girl)&&(C.lang==='both'||x.lang===C.lang||x.lang==='')});
    out+='<div class="tiny muted">'+t('crCount').replace('{n}',L.length)+'</div>'+(L.length?L.slice(0,40).map(function(x){
      return '<div class="cr-row">'+(safeUrl(x.img)?'<img src="'+esc(safeUrl(x.img))+'" alt="" loading="lazy">':'<span class="rlx-ic">▶</span>')+'<div class="grow"><a class="small b" href="https://www.youtube.com/channel/'+esc(x.id)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a>'+
       '<div class="tiny muted">👥 '+nf(x.subs)+' · 🎬 '+nf(x.vids)+(x.last?' · 🕒 '+t('crLast')+' '+x.last+'d':'')+(x.lang?' · '+(x.lang==='bn'?'Bangla':'Hindi'):'')+(x.girl?' · 👩 '+t('crGirlTag'):'')+'</div></div>'+
       '<button class="rlx-mini" data-a="ytCrCopy" data-v="'+esc(x.id)+'" title="'+esc(t('crCopy'))+'">📋</button></div>'}).join(''):'<div class="small muted">'+t('crNone')+'</div>');
    out+='<div class="tiny muted">'+t('crNote')+'</div>'}
  return out+'</div>'}
async function ytCrGo(){var C=ytCrPrefs();if(C.busy)return;if(!ytTokOk()){ytConnect(ytCrGo);return}C.busy=1;C.err='';render();
  try{var key='jit_cr_'+C.lang+'_'+(C.girl?1:0),cache=null;try{cache=JSON.parse(sessionStorage.getItem(key)||'null')}catch(e){}
    if(cache&&Date.now()-cache.at<6*3600000){C.list=cache.list;return}
    var mine='';try{var me=await ytApi('channels?part=id&mine=true');mine=((me.items||[])[0]||{}).id||''}catch(e){}
    var langs=C.lang==='both'?['hi','bn']:[C.lang],ids={},order=[];
    for(var li=0;li<langs.length;li++){var qs=YT_CRQ[langs[li]][C.girl?'girl':'all'];
      for(var qi=0;qi<qs.length;qi++){var r=await ytApi('search?part=snippet&type=channel&maxResults=50&regionCode=IN&relevanceLanguage='+langs[li]+'&q='+encodeURIComponent(qs[qi]));
        (r.items||[]).forEach(function(it){var id=it.id&&it.id.channelId;if(id&&id!==mine&&!ids[id]){ids[id]=langs[li];order.push(id)}})}}
    var list=[];
    for(var k=0;k<order.length;k+=50){var g=await ytApi('channels?part=snippet,statistics,contentDetails,brandingSettings&maxResults=50&id='+order.slice(k,k+50).join(','));
      (g.items||[]).forEach(function(c){var st=c.statistics||{};if(st.hiddenSubscriberCount)return;var subs=+st.subscriberCount||0,vids=+st.videoCount||0;
        var sn=c.snippet||{},kw=((c.brandingSettings||{}).channel||{}).keywords||'',txt=(sn.title||'')+' '+(sn.description||'')+' '+kw;
        if(!/free ?fire|\bff\b|ফ্রি ফায়ার|फ्री फायर/i.test(txt))return;if(subs<C.min||subs>100000||vids<5)return;
        var lang=/[ঀ-৿]|bangla|bengali|kolkata|bangladesh/i.test(txt)?'bn':/[ऀ-ॿ]|hindi/i.test(txt)?'hi':ids[c.id];
        list.push({id:c.id,title:String(sn.title||'').slice(0,80),img:((sn.thumbnails||{}).default||{}).url||'',subs:subs,vids:vids,lang:lang,girl:YT_GIRL.test(txt),up:((c.contentDetails||{}).relatedPlaylists||{}).uploads||''})})}
    /* most like you first (closest subscriber count), then check who is still active */
    var my=0;try{var ms=await ytApi('channels?part=statistics&mine=true');my=+(((ms.items||[])[0]||{}).statistics||{}).subscriberCount||0}catch(e){}
    var lg=function(n){return Math.log10(Math.max(10,n))};list.sort(function(a,b){return my?Math.abs(lg(a.subs)-lg(my))-Math.abs(lg(b.subs)-lg(my)):a.subs-b.subs});
    await Promise.all(list.slice(0,40).map(function(x){if(!x.up)return null;return ytApi('playlistItems?part=contentDetails&maxResults=1&playlistId='+encodeURIComponent(x.up)).then(function(p){var it=(p.items||[])[0];
      var d=it&&it.contentDetails&&(it.contentDetails.videoPublishedAt||'');if(d)x.last=Math.max(0,Math.round((Date.now()-new Date(d).getTime())/86400000))}).catch(function(){})}));
    list=list.filter(function(x){return x.last==null||x.last<=90}).map(function(x){delete x.up;return x});
    C.list=list;try{sessionStorage.setItem(key,JSON.stringify({at:Date.now(),list:list}))}catch(e){}}
  catch(e){C.err=/quota/i.test(String(e.message))?t('crQuota'):String(e.message||e)}
  finally{C.busy=0;render()}}
function ytCrCopy(id){var C=ytCrPrefs(),x=(C.list||[]).filter(function(c){return c.id===id})[0];if(!x)return;
  var msg=t('crMsg').replace('{name}',x.title).replace('{me}',(YT.ch&&YT.ch.title)||'JIT IS LIVE');
  try{navigator.clipboard.writeText(msg).then(function(){toast('📋 '+t('crCopied'))},function(){toast(msg)})}catch(e){toast(msg)}}

/* Instagram + Facebook reel stats (read live, never saved) */
function ytMetaRep(){if(!ytMetaOn())return '';var M=YT.meta||{},RP=YT.mrep;
  var out='<div class="card st"><div class="row between"><h3>📸 📘 '+t('ytMetaRepT')+'</h3>'+(ytMetaOk()?'<button class="btn sm sec" data-a="ytMetaRep">↻</button>':'')+'</div><div class="tiny muted">'+t('ytMetaRepH')+'</div>';
  if(!ytMetaOk())return out+'<button class="btn block sec" data-a="ytMetaConnect">🔗 '+t('ytMetaConnect')+'</button></div>';
  if(!RP){if(!YT._mrepL){YT._mrepL=1;ytMetaRepLoad().then(function(){YT._mrepL=0;if(view==='yt_rep')render()})}return out+'<div class="small muted">⏳ '+t('ytRepLoad')+'</div></div>'}
  var row=function(x,ic){return '<a class="yt-vid" href="'+esc(safeUrl(x.link)||'#')+'" target="_blank" rel="noopener">'+(safeUrl(x.img)?'<img src="'+esc(safeUrl(x.img))+'" alt="">':'<span class="rlx-ic">'+ic+'</span>')+
    '<div class="grow"><div class="small b">'+esc(String(x.text||'—').slice(0,90))+'</div><div class="tiny muted">'+[x.views!=null?'👁 '+nf(x.views):'',x.reach!=null?'👥 '+nf(x.reach):'',x.likes!=null?'❤ '+nf(x.likes):'',x.comments!=null?'💬 '+nf(x.comments):'',x.at?new Date(x.at).toLocaleDateString():''].filter(Boolean).join(' · ')+'</div></div></a>'};
  out+=(RP.ig?'<div class="small b">📸 Instagram'+(RP.igName?' · @'+esc(RP.igName):'')+'</div>'+(RP.ig.length?RP.ig.map(function(x){return row(x,'📸')}).join(''):'<div class="small muted">'+t('ytMetaRepNone')+'</div>'):'')+
    (RP.igErr?'<div class="tiny muted">⚠ '+esc(RP.igErr)+'</div>':'')+
    '<div class="small b" style="margin-top:8px">📘 Facebook · '+esc(RP.page||'')+'</div>'+(RP.fb&&RP.fb.length?RP.fb.map(function(x){return row(x,'📘')}).join(''):'<div class="small muted">'+t('ytMetaRepNone')+'</div>')+
    (RP.fbErr?'<div class="tiny muted">⚠ '+esc(RP.fbErr)+'</div>':'');
  if(RP.ig&&RP.ig.length>1){var best=RP.ig.slice().sort(function(a,b){return (b.views||b.likes||0)-(a.views||a.likes||0)})[0];out+='<div class="tiny muted">🏆 '+t('ytMetaBest')+': '+esc(String(best.text||'').slice(0,60))+'</div>'}
  return out+'</div>'}
async function ytMetaRepLoad(){var pg=ytMetaPg(),RP={ig:null,fb:[],page:pg?pg.name:''};if(!pg){YT.mrep=RP;return}
  if(pg.ig){RP.igName=pg.ig.username;try{var j=await ytGraph(pg.ig.id+'/media',{fields:'id,caption,media_product_type,timestamp,permalink,like_count,comments_count,thumbnail_url',limit:'12',access_token:pg.tok});
      RP.ig=(j.data||[]).map(function(x){return {id:x.id,text:x.caption||'',link:x.permalink,img:x.thumbnail_url||'',likes:x.like_count,comments:x.comments_count,at:x.timestamp,reel:x.media_product_type==='REELS'}});
      await Promise.all(RP.ig.filter(function(x){return x.reel}).slice(0,8).map(function(x){return ytGraph(x.id+'/insights',{metric:'views,reach',access_token:pg.tok}).then(function(r){(r.data||[]).forEach(function(d){var v=d.values&&d.values[0]?d.values[0].value:d.total_value&&d.total_value.value;if(d.name==='views')x.views=+v||0;if(d.name==='reach')x.reach=+v||0})}).catch(function(){})}))}
    catch(e){RP.igErr=String(e.message||e);RP.ig=RP.ig||[]}}
  try{var f=await ytGraph(pg.id+'/video_reels',{fields:'id,description,created_time,permalink_url',limit:'10',access_token:pg.tok});
    RP.fb=(f.data||[]).map(function(x){var l=String(x.permalink_url||'');return {id:x.id,text:x.description||'',link:/^https?:/.test(l)?l:'https://www.facebook.com'+l,at:x.created_time}});
    await Promise.all(RP.fb.slice(0,8).map(function(x){return ytGraph(x.id+'/video_insights',{metric:'blue_reels_play_count',access_token:pg.tok}).then(function(r){var d=(r.data||[])[0];if(d&&d.values&&d.values[0])x.views=+d.values[0].value||0}).catch(function(){})}))}
  catch(e){RP.fbErr=String(e.message||e)}
  YT.mrep=RP}
function ytTip(v,mid,o){if(v.days<2)return t('ytTipWait');
  var s=0,all=0;o.src.forEach(function(x){all+=+x[1]||0;if(x[0]==='YT_SEARCH')s+=+x[1]||0});
  if(v.avp&&v.avp<30)return t('ytTipHook');
  if(all&&s/all<0.1)return t('ytTipSearch');
  if(mid&&v.perDay>=1.5*mid)return t('ytTipGood');
  return t('ytTipOk')}
async function ytRepOpen(id){if(YT.rv[id]&&YT.rv[id].load)return;if(YT.rv[id]&&!YT.rv[id].err){delete YT.rv[id];render();return}
  YT.rv[id]={load:1};render();
  try{var a=await Promise.all([ytAna('startDate=2006-01-01&metrics=views&dimensions=insightTrafficSourceType&filters=video=='+id+'&sort=-views'),
    ytAna('startDate=2006-01-01&metrics=views&dimensions=insightTrafficSourceDetail&filters=video=='+id+';insightTrafficSourceType==YT_SEARCH&sort=-views&maxResults=15')]);
    YT.rv[id]={src:a[0],q:a[1]}}catch(e){YT.rv[id]={err:e.message||String(e)}}
  if(view==='yt_rep')render()}

/* length of a video file in seconds, read by the phone (0 if it cannot tell) */
function ytDur(f){return new Promise(function(ok){try{var v=document.createElement('video'),u=URL.createObjectURL(f),done=function(x){try{URL.revokeObjectURL(u)}catch(e){}ok(isFinite(x)&&x>0?Math.round(x):0)};
  v.preload='metadata';v.muted=true;v.onloadedmetadata=function(){done(v.duration)};v.onerror=function(){done(0)};setTimeout(function(){done(0)},6000);v.src=u}catch(e){ok(0)}})}

/* ================= REELS: AI finds the best 30/45/60 s moments, the phone cuts them (nothing uploaded for links) ================= */
function ytRlFile(f){var R=YT.rl;Object.keys(R.made).forEach(function(k){try{URL.revokeObjectURL(R.made[k].url)}catch(e){}});R.made={};R.file=f;R.fdur=0;ytDur(f).then(function(d){if(R.file===f){R.fdur=d;if(isYt())render()}})}
function ytMm(x){x=Math.max(0,Math.round(x));var h=Math.floor(x/3600),m=Math.floor(x%3600/60),s=x%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')}
function vYtReel(){var R=YT.rl,P=YT.rlp,busy=!!YT.busy,src=P.src==='file'?'file':'url',first=!R._seen;R._seen=1;
  var chip=function(k,v,ic,l){var on=P[k]===v;return '<button class="rlx-chip'+(on?' on':'')+'" data-a="ytRlSet" data-k="'+k+'" data-v="'+v+'">'+ic+' '+l+'</button>'};
  var tog=function(k,ic,l){return '<label class="rlx-chip'+(P[k]?' on':'')+'"><input type="checkbox" data-yc="rlp.'+k+'"'+(P[k]?' checked':'')+' hidden> '+ic+' '+l+'</label>'};
  var out=ytHead()+'<div class="rlx'+(first?' rlx-in':'')+'">'+
   '<div class="rlx-hero"><div class="rlx-glow"></div><h2>✂ '+t('ytRlIntro')+'</h2><p>'+t('ytRlIntro2')+'</p></div>'+
   '<div class="rlx-box">'+
    '<div class="rlx-seg" data-s="'+src+'"><i></i><button data-a="ytRlSet" data-k="src" data-v="url"'+(src==='url'?' class="on"':'')+'>🔗 '+t('ytRlTabLink')+'</button><button data-a="ytRlSet" data-k="src" data-v="file"'+(src==='file'?' class="on"':'')+'>⬆ '+t('ytFileT')+'</button></div>'+
    (src==='url'
     ?'<div class="rlx-field"><span>🔗</span>'+ytIn('rl.url',t('ytRlDrop'),' inputmode="url" id="yt_rurl"')+'<button class="rlx-go" data-a="ytRlGo"'+(busy?' disabled':'')+'>'+t('ytRl1Click')+'</button></div>'+
      '<div class="rlx-note">⚡ '+t('ytRlLinkNote')+'</div>'
     :'<label class="rlx-drop'+(R.file?' has':'')+'"><input type="file" id="yt_rfile" accept="video/*,application/mp4" onchange="window.__ytPick&&__ytPick(this)" hidden><b>'+(R.file?'🎬 '+esc(R.file.name):'⬆ '+t('ytRlPick'))+'</b><small>'+(R.file?mb(R.file.size)+(R.fdur?' · '+ytMm(R.fdur):''):t('ytRlFileNote'))+'</small></label>'+(R.file?'':'<div class="rlx-note">📁 '+t('ytPickTip')+'</div>')+
      '<label class="rlx-mini"><input type="file" data-pick="rl" accept="*/*" onchange="window.__ytPick&&__ytPick(this)" hidden>📁 '+t('ytFilesBtn')+'</label><div class="rlx-note">'+t('ytFilesH')+'</div>'+
      '<button class="rlx-go wide" data-a="ytRlGo"'+(busy?' disabled':'')+'>'+t('ytRl1Click')+'</button>')+
    '<div class="rlx-chips">'+chip('len',30,'⏱','30s')+chip('len',45,'⏱','45s')+chip('len',60,'⏱','60s')+'<span class="rlx-sep"></span>'+chip('count',1,'🎬','1')+chip('count',3,'🎬','3')+chip('count',5,'🎬','5')+'</div>'+
    '<div class="rlx-lbl">'+t('ytRlLayout')+'</div><div class="rlx-chips">'+chip('style','smart','🎯',t('ytRlSmart'))+chip('style','game','🎮',t('ytRlGame'))+chip('style','blur','▣',t('ytRlBlur'))+chip('style','crop','▮',t('ytRlCrop'))+'</div>'+
    '<div class="rlx-lbl">'+t('ytRlCapStyle')+'</div><div class="rlx-chips">'+chip('cap','word','⚡',t('ytRlCapWord'))+chip('cap','box','🟥',t('ytRlCapBox'))+chip('cap','classic','Aa',t('ytRlCapClassic'))+
     '<select class="rlx-chip sel" data-yi="rlp.subLang"><option value="">💬 '+t('ytRlSubOrig')+'</option>'+YT_LANGS.map(function(l){return '<option value="'+l+'"'+(P.subLang===l?' selected':'')+'>💬 '+t('yl_'+l)+'</option>'}).join('')+'</select></div>'+
    '<div class="rlx-lbl">'+t('ytRlFx')+'</div><div class="rlx-chips">'+tog('fx','🔍',t('ytRlZoom'))+tog('cut','✂',t('ytRlCut'))+tog('sfx','🔊',t('ytRlSfx'))+(YT_LOGO.src?tog('logo','🏷',t('ytRlLogo')):'')+'</div>'+
    '<div class="rlx-chips">'+tog('hook','🔥',t('ytRlHookS'))+tog('subs','💬',t('ytRlSubsS'))+tog('cta','👉',t('ytRlCta'))+tog('enh','✨',t('ytRlEnh'))+tog('hd','💎',t('ytRlHd'))+
     '<select class="rlx-chip sel" data-yi="lang">'+YT_LANGS.map(function(l){return '<option value="'+l+'"'+(YT.lang===l?' selected':'')+'>🌐 '+t('yl_'+l)+'</option>'}).join('')+'</select></div>'+
    ytBrandCard()+'</div>';
  if(busy)out+='<div class="rlx-busy"><div class="rlx-stage"><span class="rlx-dot"></span><b id="yt_stage">'+esc(YT.busy)+'</b></div><div class="rlx-bar"><i id="yt_bar" style="width:'+Math.round(YT.prog*100)+'%"></i></div><div class="tiny muted">'+t('ytKeepOpen')+'</div>'+
    (!R.clips?'<div class="rlx-skel"><div></div><div></div><div></div></div>':'')+'</div>';
  if(R.clips)out+=ytRlList();
  return out+'</div>'}
function ytRlList(){var R=YT.rl,anim=R._new;R._new=0;
  var vid=R.src==='url'?R.vid:'';
  var head='<div class="rlx-head"><h3>🎬 '+t('ytRlFound')+' <span>'+R.clips.length+'</span></h3>'+(R.capMsg?'<div class="rlx-cap'+(R.capOk?' ok':'')+'">'+R.capMsg+(R.capAsk?' <button class="rlx-mini" data-a="ytRlCapAllow">'+t('ytAllow2')+'</button>':'')+'</div>':'')+'</div>';
  var need=R.file?'':'<div class="rlx-need"><b>📂 '+t('ytRlNeedFile')+'</b><div class="row" style="gap:8px;flex-wrap:wrap"><label class="rlx-go sm"><input type="file" id="yt_rfile" accept="video/*,application/mp4" onchange="window.__ytPick&&__ytPick(this)" hidden>🖼 '+t('ytGalleryBtn')+'</label><label class="rlx-mini"><input type="file" data-pick="rl" accept="*/*" onchange="window.__ytPick&&__ytPick(this)" hidden>📁 '+t('ytFilesBtn')+'</label>'+
    (vid?'<a class="rlx-mini" href="https://studio.youtube.com/video/'+esc(vid)+'/edit" target="_blank" rel="noopener">⬇ '+t('ytRlStudio')+'</a>':'')+'</div>'+(vid?'<small>'+t('ytRlStudioH')+'</small>':'')+'<small>📁 '+t('ytPickTip')+'</small></div>';
  ytBatchInit();var bb='<div class="rlx-allbar"><button class="rlx-go'+(R.batch.open?' sec':'')+'" data-a="ytBatchOpen"'+(YT.busy?' disabled':'')+'>🚀 '+t('ytBatchB')+'</button>'+(YT.batchMsg?'<span class="small b">'+esc(YT.batchMsg)+'</span>':'')+'</div>'+ytBatchPanel();
  return '<div class="rlx-res">'+head+need+bb+'<div class="rlx-grid">'+R.clips.map(function(c,i){var mk=R.made[i],yt=vid?'https://www.youtube.com/watch?v='+vid+'&t='+Math.floor(c.s)+'s':'';
    var ring='<span class="rlx-score" style="--p:'+c.score+'"><b>'+c.score+'</b></span>',fxs=((c.peaks||[]).length?'<span class="rlx-tagf">🔍 '+c.peaks.length+' '+t('ytRlPeaks')+'</span>':'')+((c.skip||[]).length?'<span class="rlx-tagf">✂ −'+Math.round(c.skip.reduce(function(a,k){return a+k.e-k.s},0))+'s</span>':'');
    return '<div class="rlx-card'+(anim?' rlx-up':'')+'" style="--d:'+(i*70)+'ms">'+
     '<div class="rlx-ct">'+ring+'<div class="grow"><b>'+esc(c.hook||c.title||('#'+(i+1)))+'</b><small>⏱ '+ytMm(c.s)+' – '+ytMm(c.e)+' · '+Math.round(c.e-c.s)+'s'+(c.subsYt?' · 💬 YouTube':'')+'</small></div></div>'+
     (fxs?'<div class="rlx-chips">'+fxs+'</div>':'')+(c.title?'<div class="rlx-title">'+esc(c.title)+'</div>':'')+(c.why?'<div class="tiny muted">✨ '+esc(c.why)+'</div>':'')+
     (c.caption?'<div class="rlx-capt">'+esc(c.caption)+'<button class="rlx-mini" data-a="ytRlCopy" data-i="'+i+'">📋</button></div>':'')+
     '<div class="rlx-acts">'+(yt?'<a class="rlx-mini" href="'+esc(yt)+'" target="_blank" rel="noopener">▶ '+t('ytRlWatch')+'</a>':'')+
      '<button class="rlx-mini'+(R.edit&&R.edit[i]?' on':'')+'" data-a="ytRlEdit" data-i="'+i+'">✏ '+t('ytRlEditB')+'</button>'+
      (R.file?'<button class="rlx-go sm'+(mk?' sec':' pulse')+'" data-a="ytRlMake" data-i="'+i+'"'+(YT.busy?' disabled':'')+'>✂ '+t(mk?'ytRlRemake':'ytRlMake')+'</button>':'')+'</div>'+ytRlEdit(i,c)+
     (mk&&mk.url?'<div class="rlx-made'+(mk.fresh?' rlx-pop':'')+'"><video src="'+mk.url+'" controls playsinline></video><div class="rlx-acts"><a class="rlx-go sm" href="'+mk.url+'" download="'+esc(mk.name)+'">⬇ '+t('ytRlSave')+'</a>'+(navigator.canShare?'<button class="rlx-mini" data-a="ytRlShare" data-i="'+i+'">↗ '+t('ytRlShare')+'</button>':'')+
       '<button class="rlx-go sm yt" data-a="ytRlUpOpen" data-i="'+i+'">▶ '+t('ytRlToYt')+'</button>'+
       (mk.drive?'<a class="rlx-mini ok" href="https://drive.google.com/file/d/'+esc(mk.drive)+'/view" target="_blank" rel="noopener">✅ '+t('ytDrvSaved')+'</a>':'<button class="rlx-mini" data-a="ytRlDrive" data-i="'+i+'"'+(YT.busy?' disabled':'')+'>☁ '+t('ytDrvSend')+'</button>')+
       '<a class="rlx-mini" href="'+esc(ytColabUrl())+'" target="_blank" rel="noopener">🚀 '+t('ytOpenColab')+'</a></div>'+
       (mk.drive?'<div class="tiny muted">✨ '+t('ytDrvNext')+'</div>':'')+
       (mk.cover?'<div class="rlx-cover"><img src="'+mk.cover.url+'" alt="cover"><div><b>🖼 '+t('ytRlCover')+'</b><div class="tiny muted">'+t('ytRlCoverH')+'</div><a class="rlx-mini" href="'+mk.cover.url+'" download="'+esc(mk.name.replace(/\.\w+$/,''))+'-cover.jpg">⬇ '+t('ytRlSave')+'</a></div></div>':'')+
       (mk.webm?'<div class="tiny muted">ℹ '+t('ytRlWebm')+'</div>':'')+ytRlUpPanel(i,c)+'</div>':'')+
     '</div>'}).join('')+'</div></div>'}
async function ytRlGo(){if(YT.busy)return;if(!ytAllowed())return;ytAskNotify();var R=YT.rl,P=YT.rlp,src=P.src==='file'?'file':'url';
  if(YT.left===0){toast('⚠ '+t('ytLimit'));return}
  if(src==='url'&&!ytId(R.url)){toast('⚠ '+t('ytBadUrl'));return}
  if(src==='file'&&!R.file){toast('⚠ '+t('ytPickFile'));return}
  if(src==='file'&&R.file.size>21474836480){toast('⚠ '+t('ytTooBig'));return}
  R.clips=null;R.capMsg='';R.capAsk=0;R.capOk=0;R.src=src;R.vid=src==='url'?ytId(R.url):'';Object.keys(R.made).forEach(function(k){try{URL.revokeObjectURL(R.made[k].url)}catch(e){}});R.made={};
  var base={len:P.len,count:P.count,lang:YT.lang,dur:R.fdur||0,subLang:P.subLang||''};
  try{var job;
    if(src==='url'){ytStage(t('ytS_send'),0.05);job=await ytCall('clips',Object.assign({src:'url',url:R.url},base))}
    else{var f=R.file,info=await ytUploadFile(f);ytStage(t('ytS_send'),0.72);job=await ytCall('clips',Object.assign({src:'file',uri:info.uri,name:info.name,mime:info.mime||f.type,fname:f.name},base))}
    var data=await ytWaitJob(job.job,job.runs);
    R.clips=(data.clips||[]).filter(function(c){return c&&c.e>c.s});R._new=1;
    if(src==='url')await ytRlCaptions(R);
    YT.busy='';YT.prog=0;YT.left=null;render();toast('✨ '+t('ytRlDone').replace('{n}',R.clips.length));ytNotify('JIT Reels ✨',t('ytRlDone').replace('{n}',R.clips.length));
  }catch(e){YT.busy='';YT.prog=0;YT.left=null;render();toast('⚠ '+(e.message||e))}}

/* ---- the phone cuts the reel: plays the part once, draws it 9:16 with hook + subtitles, records it ---- */
function ytRlMime(){var L=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1,mp4a','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  if(!window.MediaRecorder)return null;for(var i=0;i<L.length;i++){try{if(MediaRecorder.isTypeSupported(L[i]))return L[i]}catch(e){}}return ''}
function ytWrap(g,text,maxW){var w=String(text||'').split(/\s+/),lines=[],cur='';w.forEach(function(x){var tt=cur?cur+' '+x:x;if(g.measureText(tt).width>maxW&&cur){lines.push(cur);cur=x}else cur=tt});if(cur)lines.push(cur);return lines.slice(0,3)}
function ytTextBox(g,lines,cx,y,size,fill){g.font='900 '+size+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';g.textAlign='center';g.textBaseline='top';g.lineJoin='round';
  lines.forEach(function(l,i){var yy=y+i*size*1.18;g.lineWidth=size*0.18;g.strokeStyle='rgba(0,0,0,.9)';g.strokeText(l,cx,yy);g.fillStyle=fill;g.fillText(l,cx,yy)})}
var YT_ENH='contrast(1.08) saturate(1.22) brightness(1.04)';
function ytEase(p){p=Math.max(0,Math.min(1,p));return 1-Math.pow(1-p,3)}
function ytRR(g,x,y,w,h,r){g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else{g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}}
/* where the action is (0 left … 1 right) at this moment, from the AI's focus points; moves smoothly */
function ytFocusAt(clip,now,o){var f=clip.focus||[],x=0.5;
  if(f.length){if(now<=f[0].t)x=f[0].x;else if(now>=f[f.length-1].t)x=f[f.length-1].x;else for(var i=0;i<f.length-1;i++)if(now>=f[i].t&&now<f[i+1].t){var k=(now-f[i].t)/Math.max(0.01,f[i+1].t-f[i].t);x=f[i].x+(f[i+1].x-f[i].x)*k;break}}
  if(o._cx==null)o._cx=x;else o._cx+=(x-o._cx)*0.08;return o._cx}
function ytCover(g,v,sx,sy,sw,sh,dx,dy,dw,dh){var a=dw/dh;if(sw/sh>a){var nw=sh*a;sx+=(sw-nw)/2;sw=nw}else{var nh=sw/a;sy+=(sh-nh)/2;sh=nh}g.drawImage(v,sx,sy,sw,sh,dx,dy,dw,dh)}
/* caption line now + which word is being said (word times spread over the line by word length) */
function ytSubNow(clip,now){var s=clip.subs||[];for(var i=0;i<s.length;i++){var a=s[i].t,n=s[i+1],e=Math.min(n?n.t:clip.e,a+3.5);if(now>=a&&now<e){
    var w=String(s[i].text).split(/\s+/).filter(Boolean),tot=0;w.forEach(function(x){tot+=x.length+2});var acc=0,k=w.length-1;
    for(var j=0;j<w.length;j++){acc+=w[j].length+2;if((now-a)/(e-a)<acc/tot){k=j;break}}return {words:w,k:k,start:a}}}return null}
function ytWords(g,words,k,cx,y,size,o,now,start){var maxW=g.canvas.width*0.88,sp=size*0.28,lines=[[]],lw=[0];
  g.font='900 '+size+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  words.forEach(function(w,i){var ww=g.measureText(w).width,L=lines.length-1;if(lw[L]&&lw[L]+sp+ww>maxW){lines.push([]);lw.push(0);L++}lines[L].push({w:w,i:i,ww:ww});lw[L]+=(lw[L]?sp:0)+ww});
  var pop=0.85+0.15*ytEase((now-start)/0.15);g.textBaseline='middle';g.textAlign='left';g.lineJoin='round';
  lines.slice(0,3).forEach(function(line,li){var x=cx-lw[li]*pop/2,yy=y+li*size*1.25;
    line.forEach(function(it){var on=it.i===k,sc=pop*(on&&o.cap==='word'?1.14:1),fs=size*sc,ww=it.ww*pop;
      g.save();g.translate(x+ww/2,yy);g.font='900 '+fs+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';g.textAlign='center';
      if(on&&o.cap==='box'){var bw=g.measureText(it.w).width+fs*0.4;g.fillStyle=o.col&&o.col!=='#FFD400'?o.col:'#FF3355';ytRR(g,-bw/2,-fs*0.62,bw,fs*1.24,fs*0.22);g.fill()}
      g.lineWidth=fs*0.2;g.strokeStyle='rgba(0,0,0,.92)';g.strokeText(it.w,0,0);g.fillStyle=on&&o.cap==='word'?(o.col||'#FFD400'):'#FFFFFF';g.fillText(it.w,0,0);g.restore();x+=ww+sp*pop})})}
/* zoom: punch in on the big moments (and a small kick on each jump cut) */
function ytZoomAt(clip,now,o){var z=0;
  if(o.fx)(clip.peaks||[]).forEach(function(p){var d=now-p,a=d<-0.35||d>1.3?0:d<0?ytEase((d+0.35)/0.35):d<0.7?1:1-ytEase((d-0.7)/0.6);if(a>z)z=a});
  var k=o._cutAt?Math.max(0,1-(performance.now()-o._cutAt)/260):0;return 1+0.22*z+0.06*k}
function ytZ(g,z,x,y,w,h,fn){if(!(z>1.001)){fn();return}g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x+w/2,y+h/2);g.scale(z,z);g.translate(-(x+w/2),-(y+h/2));fn();g.restore()}
/* sound effects made by the phone (no music = no copyright problem) */
function ytSfx(ac,out,kind,vol){try{var t0=ac.currentTime,sr=ac.sampleRate,g=ac.createGain();g.connect(out);vol=vol||1;
  var noise=function(sec){var b=ac.createBuffer(1,Math.round(sr*sec),sr),d=b.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;var n=ac.createBufferSource();n.buffer=b;return n};
  if(kind==='whoosh'){var n=noise(0.55),f=ac.createBiquadFilter();f.type='bandpass';f.Q.value=1.2;f.frequency.setValueAtTime(300,t0);f.frequency.exponentialRampToValueAtTime(3200,t0+0.45);
    g.gain.setValueAtTime(0.0001,t0);g.gain.exponentialRampToValueAtTime(0.45*vol,t0+0.18);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.52);n.connect(f);f.connect(g);n.start(t0);n.stop(t0+0.55)}
  else{var os=ac.createOscillator();os.type='sine';os.frequency.setValueAtTime(160,t0);os.frequency.exponentialRampToValueAtTime(42,t0+0.28);
    g.gain.setValueAtTime(0.9*vol,t0);g.gain.exponentialRampToValueAtTime(0.0001,t0+0.34);os.connect(g);os.start(t0);os.stop(t0+0.36);
    var c=noise(0.06),hp=ac.createBiquadFilter(),cg=ac.createGain();hp.type='highpass';hp.frequency.value=2500;cg.gain.setValueAtTime(0.35*vol,t0);cg.gain.exponentialRampToValueAtTime(0.0001,t0+0.06);c.connect(hp);hp.connect(cg);cg.connect(out);c.start(t0)}}catch(e){}}
function ytRlDraw(g,v,W,H,o,small,sg,clip,now){var vw=v.videoWidth||16,vh=v.videoHeight||9,fx=o.enh?YT_ENH:'none',st=o.style,cam=st==='game'?clip.cam:null,top=0,z=ytZoomAt(clip,now,o);
  g.fillStyle='#000';g.fillRect(0,0,W,H);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  if(cam){ /* GAME: streamer cam on top, gameplay under it */
    top=Math.round(H*0.36);g.filter=fx;ytCover(g,v,cam.x*vw,cam.y*vh,cam.w*vw,cam.h*vh,0,0,W,top);
    var hb=H-top,sw2=Math.min(vw,vh*W/hb),cx2=ytFocusAt(clip,now,o),sx2=Math.max(0,Math.min(vw-sw2,cx2*vw-sw2/2));ytZ(g,z,0,top,W,hb,function(){g.drawImage(v,sx2,0,sw2,vh,0,top,W,hb)});g.filter='none';
    g.fillStyle='#FF3355';g.fillRect(0,top-3,W,6)}
  else if(st==='crop'||st==='smart'||st==='game'){var sw=Math.min(vw,vh*W/H),cx=st==='crop'?0.5:ytFocusAt(clip,now,o),sx=Math.max(0,Math.min(vw-sw,cx*vw-sw/2));g.filter=fx;ytZ(g,z,0,0,W,H,function(){g.drawImage(v,sx,0,sw,vh,0,0,W,H)});g.filter='none'}
  else{ /* blurred background (cheap: tiny copy scaled up) + the full frame in the middle */
    sg.drawImage(v,0,0,small.width,small.height);var bw=H*vw/vh;g.globalAlpha=0.55;g.drawImage(small,(W-bw)/2,0,bw,H);g.globalAlpha=1;
    var fh=W*vh/vw;if(fh>H*0.62){fh=H*0.62}var fw=fh*vw/vh;g.filter=fx;ytZ(g,z,(W-fw)/2,(H-fh)/2,fw,fh,function(){g.drawImage(v,(W-fw)/2,(H-fh)/2,fw,fh)});g.filter='none'}
  if(o.fx)(clip.peaks||[]).forEach(function(p){var d=now-p;if(d>=0&&d<0.15){g.fillStyle='rgba(255,255,255,'+(0.35*(1-d/0.15)).toFixed(3)+')';g.fillRect(0,0,W,H)}});
  if(o.logo&&o.logoImg&&o.logoImg.complete&&o.logoImg.naturalWidth){var ls=Math.round(W*0.14),lh=ls*o.logoImg.naturalHeight/o.logoImg.naturalWidth,m=Math.round(W*0.035),bp=o.bpos||'tr';
    var lx=bp.charAt(1)==='l'?m:W-ls-m,ly=bp.charAt(0)==='t'?m:H-lh-m-(bp.charAt(0)==='b'?H*0.03:0);g.globalAlpha=0.92;g.drawImage(o.logoImg,lx,ly,ls,lh);g.globalAlpha=1}
  var pad=W*0.06,t0=now-clip.s;
  if(o.hook&&clip.hook){var hs=Math.round(W*0.085),pk=t0<0.35?0.6+0.45*ytEase(t0/0.25)-(t0>0.25?0.05*ytEase((t0-0.25)/0.1):0):1;
    g.save();var hy=cam?top+H*0.025:H*0.08;g.translate(W/2,hy);g.scale(pk,pk);g.font='900 '+hs+'px system-ui,sans-serif';ytTextBox(g,ytWrap(g,clip.hook.toUpperCase(),W-pad*2),0,0,hs,o.col||'#FFD400');g.restore()}
  if(o.subs&&clip.subs&&clip.subs.length){var cur=ytSubNow(clip,now);
    if(cur){if(o.cap==='classic'){var ss=Math.round(W*0.062);g.font='900 '+ss+'px system-ui,sans-serif';ytTextBox(g,ytWrap(g,cur.words.join(' '),W-pad*2),W/2,H*0.72,ss,'#FFFFFF')}
      else ytWords(g,cur.k>=0?cur.words.map(function(w){return w.toUpperCase()}):cur.words,cur.k,W/2,H*0.74,Math.round(W*0.078),o,now,cur.start)}}
  var ctaT=String(o.ctaText||clip.cta||'');if(o.cta&&ctaT&&now>=clip.e-2.8){var p=ytEase((now-(clip.e-2.8))/0.35),cs=Math.round(W*0.05);g.font='900 '+cs+'px system-ui,sans-serif';
    var txt='👉 '+ctaT,tw=g.measureText(txt).width+cs*1.2,cy=H*0.885+(1-p)*H*0.12;g.globalAlpha=p;g.fillStyle='#FF3355';ytRR(g,(W-tw)/2,cy-cs*0.8,tw,cs*1.6,cs*0.8);g.fill();
    g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,W/2,cy);g.globalAlpha=1}}
function ytRlMake(file,clip,o,onProg){return new Promise(function(resolve,reject){
  var mime=ytRlMime();if(mime===null||!HTMLCanvasElement.prototype.captureStream){reject(new Error(t('ytRlNoRec')));return}
  var url=URL.createObjectURL(file),v=document.createElement('video'),W=o.hd?1080:720,H=o.hd?1920:1280,cv=document.createElement('canvas'),g,small=document.createElement('canvas'),sg,ac=null,rec=null,chunks=[],done=false,lock=null,timer=null;
  cv.width=W;cv.height=H;g=cv.getContext('2d',{willReadFrequently:false});o._cx=null;small.width=48;small.height=27;sg=small.getContext('2d');
  var fail=function(e){if(done)return;done=true;cleanup();reject(e instanceof Error?e:new Error(String(e)))};
  var cleanup=function(){try{v.pause()}catch(e){}try{clearInterval(timer)}catch(e){}try{ac&&ac.close()}catch(e){}try{lock&&lock.release()}catch(e){}try{URL.revokeObjectURL(url)}catch(e){}v.removeAttribute('src');try{v.load()}catch(e){}};
  v.muted=false;v.playsInline=true;v.preload='auto';v.src=url;
  v.onerror=function(){fail(new Error(t('ytRlBadFile')))};
  v.onloadedmetadata=function(){
    if(isFinite(v.duration)&&clip.s>=v.duration){fail(new Error(t('ytRlOutside')));return}
    var end=Math.min(clip.e,isFinite(v.duration)?v.duration:clip.e);
    v.currentTime=clip.s;
    v.onseeked=async function(){v.onseeked=null;
      try{
        /* can this phone draw HD / enhanced frames in time? measure 12 frames; turn the heavy options off if not (smooth reel first) */
        var fit=function(){cv.width=W=o.hd?1080:720;cv.height=H=o.hd?1920:1280;var n=12,t0=performance.now();for(var k=0;k<n;k++)ytRlDraw(g,v,W,H,o,small,sg,clip,clip.s);g.getImageData(0,0,1,1);return (performance.now()-t0)/n};
        o.off=[];var budget=function(){return (1000/30)*(o.hd?0.3:0.4)};   /* drawing must leave most of the frame time for recording */
        if(o.enh&&fit()>budget()){o.enh=false;o.off.push('enh')}
        if(o.hd&&fit()>budget()){o.hd=false;o.off.push('hd')}
        if(!o.hd&&o.enh&&o.off.indexOf('enh')<0&&fit()>budget()){o.enh=false;o.off.push('enh')}
        var tracks=[cv.captureStream(30).getVideoTracks()[0]];
        try{var AC=window.AudioContext||window.webkitAudioContext;ac=new AC();await ac.resume();var srcN=ac.createMediaElementSource(v),dst=ac.createMediaStreamDestination();srcN.connect(dst);dst.stream.getAudioTracks().forEach(function(a){tracks.push(a)});o._dst=dst}catch(e){ac=null}
        rec=new MediaRecorder(new MediaStream(tracks),mime?{mimeType:mime,videoBitsPerSecond:o.hd?12000000:7000000,audioBitsPerSecond:160000}:{});
        rec.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data)};
        rec.onstop=function(){if(done)return;done=true;var type=(rec.mimeType||mime||'video/webm').split(';')[0];cleanup();resolve({blob:new Blob(chunks,{type:type}),webm:/webm/.test(type),off:o.off||[],hd:!!o.hd})};
        try{if(navigator.wakeLock)lock=await navigator.wakeLock.request('screen')}catch(e){}
        var skips=o.cut?(clip.skip||[]).filter(function(k){return k.s>clip.s&&k.e<end}).map(function(k){return {s:k.s,e:k.e}}):[],peaks=(clip.peaks||[]).filter(function(p){return p>clip.s&&p<end}),hit={};
        var draw=function(){if(done)return;var now=v.currentTime;
          /* jump cut: hop over the boring parts */
          for(var q=0;q<skips.length;q++){var k=skips[q];if(!k.done&&now>=k.s-0.03&&now<k.e){k.done=1;o._cutAt=performance.now();if(o.sfx&&ac&&o._dst)ytSfx(ac,o._dst,'whoosh',0.45);try{v.currentTime=k.e}catch(e){}break}}
          /* slow motion + hit sound on the big moments */
          if(o.fx){var slow=peaks.some(function(p){return now>=p-0.5&&now<p+0.8}),rate=slow?0.5:1;if(v.playbackRate!==rate)v.playbackRate=rate}
          if(o.sfx&&ac&&o._dst)peaks.forEach(function(p,pi){if(!hit[pi]&&now>=p-0.04&&now<p+0.5){hit[pi]=1;ytSfx(ac,o._dst,'hit')}});
          ytRlDraw(g,v,W,H,o,small,sg,clip,now);onProg&&onProg(Math.min(1,(now-clip.s)/Math.max(1,end-clip.s)));
          if(now>=end-0.04||v.ended){try{v.pause()}catch(e){}if(rec.state!=='inactive')rec.stop();return}
          if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(draw);else requestAnimationFrame(draw)};
        ytRlDraw(g,v,W,H,o,small,sg,clip,clip.s);
        rec.start(1000);await v.play();if(o.sfx&&ac&&o._dst&&o.hook&&clip.hook)ytSfx(ac,o._dst,'whoosh');
        if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(draw);else requestAnimationFrame(draw);
        /* safety: stop even if frames stop coming (phone locked / tab hidden) */
        var t0=Date.now(),lim=(end-clip.s+20+(o.fx?peaks.length*1.4:0))*1000;timer=setInterval(function(){if(done)return;if(v.currentTime>=end-0.04||v.ended||Date.now()-t0>lim){try{v.pause()}catch(e){}if(rec&&rec.state!=='inactive')rec.stop()}},250);
      }catch(e){fail(e)}};
  }})}
function ytRlOpts(){var P=YT.rlp;return {style:P.style,hook:!!P.hook,subs:!!P.subs,enh:!!P.enh,hd:!!P.hd,cap:P.cap||'word',cta:!!P.cta,fx:!!P.fx,cut:!!P.cut,sfx:!!P.sfx,
  logo:!!P.logo&&!!YT_LOGO.img,logoImg:YT_LOGO.img,bpos:P.bpos||'tr',col:/^#[0-9A-Fa-f]{6}$/.test(P.bcol||'')?P.bcol:'#FFD400',ctaText:String(P.bcta||'').replace(/[<>]/g,'').slice(0,40)}}
/* the user's own caption lines (edit box): same timing, new words */
function ytRlApplyEdits(c){if(c.subsTxt==null)return;var lines=String(c.subsTxt).split('\n').map(function(x){return x.replace(/\s+/g,' ').trim().slice(0,80)}).filter(Boolean),old=c.subs||[],out=[];
  lines.forEach(function(tx,k){var tm=old[k]?old[k].t:(out.length?Math.min(c.e-1,out[out.length-1].t+2):c.s+0.3);if(noMoneyC(tx))out.push({t:tm,text:tx})});c.subs=out}
async function ytRlMakeAt(i){var R=YT.rl,c=R.clips&&R.clips[i];if(!c||!R.file||YT.busy)return false;
  try{ytStage(t('ytRlCutting')+' 0%',0.01);ytRlApplyEdits(c);var opts=ytRlOpts();
    var r=await ytRlMake(R.file,c,opts,function(p){ytStage(t('ytRlCutting')+' '+Math.round(p*100)+'%',p)});
    if(!r.blob.size)throw new Error(t('ytRlNoRec'));
    if(R.made[i])try{URL.revokeObjectURL(R.made[i].url)}catch(e){}
    var nm='reel-'+(i+1)+'-'+(c.hook||'clip').replace(/[^\wऀ-৿]+/g,'-').replace(/^-|-$/g,'').slice(0,30)+(r.webm?'.webm':'.mp4');
    var cv0=null;try{ytStage(t('ytRlCoverMk'),0.98);cv0=await ytRlCover(R.file,c,opts)}catch(e){cv0=null}
    R.made[i]={url:URL.createObjectURL(r.blob),blob:r.blob,name:nm,webm:r.webm,fresh:1,cover:cv0?{blob:cv0,url:URL.createObjectURL(cv0)}:null};YT.busy='';YT.prog=0;render();R.made[i].fresh=0;toast('✅ '+t('ytRlMade')+((r.off||[]).length?' · '+t('ytRlSlowOff').replace('{x}',r.off.map(function(k){return k==='hd'?'HD':t('ytRlEnh')}).join(' + ')):''));
    return true}
  catch(e){YT.busy='';YT.prog=0;render();toast('⚠ '+(e.message||e));return false}}
async function ytRlShareAt(i){var m=YT.rl.made[i];if(!m)return;try{var f=new File([m.blob],m.name,{type:m.blob.type});if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:(YT.rl.clips[i]||{}).title||''});else toast('⚠ '+t('ytRlNoShare'))}catch(e){}}

/* ---- cover: the best frame + big hook text (YouTube thumbnail, Instagram cover, download) ---- */
function ytRlCover(file,clip,o){return new Promise(function(ok,no){var u=URL.createObjectURL(file),v=document.createElement('video'),done=false;
  var fin=function(x,e){if(done)return;done=true;try{URL.revokeObjectURL(u)}catch(_){}v.removeAttribute('src');try{v.load()}catch(_){}x?ok(x):no(e||new Error('cover'))};
  v.muted=true;v.playsInline=true;v.preload='auto';v.onerror=function(){fin(null)};setTimeout(function(){fin(null)},12000);
  v.onloadedmetadata=function(){var at=(clip.peaks&&clip.peaks[0])||Math.min(clip.e-0.5,clip.s+1.5);v.currentTime=Math.max(0,Math.min(at,(v.duration||at+1)-0.1));
    v.onseeked=function(){try{var W=720,H=1280,cv=document.createElement('canvas');cv.width=W;cv.height=H;var g=cv.getContext('2d'),sm=document.createElement('canvas');sm.width=48;sm.height=27;
      var o2=Object.assign({},o,{subs:false,cta:false,hook:false,fx:false,_cx:null,_cutAt:0,logo:o.logo});ytRlDraw(g,v,W,H,o2,sm,sm.getContext('2d'),clip,Math.max(clip.s+0.4,v.currentTime));
      var gr=g.createLinearGradient(0,H*0.45,0,H);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.78)');g.fillStyle=gr;g.fillRect(0,H*0.45,W,H*0.55);
      var hk=String(clip.hook||clip.title||'').toUpperCase();if(hk){var fs=Math.round(W*0.12);g.font='900 '+fs+'px system-ui,sans-serif';var ln=ytWrap(g,hk,W*0.88);ytTextBox(g,ln,W/2,H*0.86-ln.length*fs*1.1,fs,o.col||'#FFD400')}
      cv.toBlob(function(b){b&&b.size?fin(b):fin(null)},'image/jpeg',0.9)}catch(e){fin(null,e)}}};
  v.src=u})}
/* brand logo: small PNG kept on this phone only */
var YT_LOGO={img:null,src:''};
(function(){try{var d=localStorage.getItem('jit_brand_logo');if(d&&/^data:image\/png;base64,/.test(d)){var im=new Image();im.src=d;YT_LOGO.img=im;YT_LOGO.src=d}}catch(e){}})();
function ytLogoPick(el){var f=el&&el.files&&el.files[0];if(!f)return;if(!/^image\//.test(f.type)){toast('⚠ '+t('ytLogoBad'));return}
  var u=URL.createObjectURL(f),im=new Image();im.onload=function(){var m=256,sc=Math.min(1,m/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*sc));cv.height=Math.max(1,Math.round(im.naturalHeight*sc));
    cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);try{URL.revokeObjectURL(u)}catch(e){}var d=cv.toDataURL('image/png');try{localStorage.setItem('jit_brand_logo',d)}catch(e){}
    var i2=new Image();i2.onload=function(){render()};i2.src=d;YT_LOGO.img=i2;YT_LOGO.src=d;YT.rlp.logo=true;ytSave();toast('✅ '+t('ytLogoOk'))};
  im.onerror=function(){toast('⚠ '+t('ytLogoBad'))};im.src=u}
window.__ytLogo=ytLogoPick;
function ytLogoDel(){YT_LOGO.img=null;YT_LOGO.src='';try{localStorage.removeItem('jit_brand_logo')}catch(e){}render()}
function ytBrandCard(){var P=YT.rlp,cols=['#FFD400','#FF3355','#22E7FF','#7CFF4F','#FFFFFF'];
  return '<details class="rlx-brand" data-yd="brand"'+(YT.dOpen.brand?' open':'')+'><summary>🎨 '+t('ytBrand')+'</summary>'+
   '<div class="rlx-chips">'+(YT_LOGO.src?'<img class="rlx-logo" src="'+YT_LOGO.src+'" alt="logo">':'')+
    '<label class="rlx-mini"><input type="file" accept="image/*" onchange="window.__ytLogo&&__ytLogo(this)" hidden>🖼 '+t(YT_LOGO.src?'ytLogoChange':'ytLogoAdd')+'</label>'+
    (YT_LOGO.src?'<button class="rlx-mini" data-a="ytLogoDel">🗑</button>':'')+'</div>'+
   (YT_LOGO.src?'<div class="rlx-chips">'+[['tl','↖'],['tr','↗'],['bl','↙'],['br','↘']].map(function(x){return '<button class="rlx-chip'+(P.bpos===x[0]?' on':'')+'" data-a="ytRlSet" data-k="bpos" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>':'')+
   '<div class="rlx-lbl">'+t('ytBrandCol')+'</div><div class="rlx-chips">'+cols.map(function(c){return '<button class="rlx-sw'+(P.bcol===c?' on':'')+'" style="background:'+c+'" data-a="ytRlSet" data-k="bcol" data-v="'+c+'" aria-label="'+c+'"></button>'}).join('')+'</div>'+
   '<label class="f">👉 '+t('ytBrandCta')+'<input data-yi="rlp.bcta" maxlength="40" value="'+esc(P.bcta||'')+'" placeholder="'+esc(t('ytBrandCtaPh'))+'"></label></details>'}
/* edit one moment before making it: move start/end, change hook and caption lines */
function ytRlEdit(i,c){var R=YT.rl;if(!R.edit||R.edit[i]!==1)return '';if(c.subsTxt==null)c.subsTxt=(c.subs||[]).map(function(x){return x.text}).join('\n');
  var nb=function(k,v,l){return '<button class="rlx-mini" data-a="ytRlTrim" data-i="'+i+'" data-k="'+k+'" data-v="'+v+'">'+l+'</button>'};
  return '<div class="rlx-edit rlx-pop"><div class="rlx-trim"><span>▶ '+ytMm(c.s)+'</span>'+nb('s',-1,'−1s')+nb('s',1,'+1s')+'<span class="rlx-sep"></span><span>⏹ '+ytMm(c.e)+'</span>'+nb('e',-1,'−1s')+nb('e',1,'+1s')+'<b>'+Math.round(c.e-c.s)+'s</b></div>'+
   '<label class="f">🔥 '+t('ytRlHookS')+'<input data-yi="rl.clips.'+i+'.hook" maxlength="40" value="'+esc(c.hook||'')+'"></label>'+
   '<label class="f">💬 '+t('ytRlSubsEdit')+'<textarea data-yi="rl.clips.'+i+'.subsTxt" rows="4">'+esc(c.subsTxt)+'</textarea></label><div class="tiny muted">'+t('ytRlSubsEditH')+'</div></div>'}
function ytRlTrim(i,k,d){var c=YT.rl.clips&&YT.rl.clips[i];if(!c)return;var dur=YT.rl.fdur||0;
  if(k==='s')c.s=Math.max(0,Math.min(c.e-5,c.s+d));else c.e=Math.max(c.s+5,Math.min(dur>0?dur:c.e+d,c.s+90,c.e+d));render()}

/* ---- best time to post: weekday from your channel's daily views, hour from when your best videos went up ---- */
var YT_DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
async function ytBestTime(){var B={day:-1,hour:19,min:0,src:[]};
  try{var rows=await ytAna('startDate='+ytAgo(90)+'&metrics=views&dimensions=day');var sum=[0,0,0,0,0,0,0],n=[0,0,0,0,0,0,0];
    rows.forEach(function(r){var d=new Date(r[0]+'T12:00:00').getDay();sum[d]+=+r[1]||0;n[d]++});var best=-1,bv=-1;for(var k=0;k<7;k++){var av=n[k]?sum[k]/n[k]:0;if(av>bv){bv=av;best=k}}
    if(bv>0){B.day=best;B.src.push('days')}}catch(e){if(e.scope)B.scope=1}
  try{var c=await ytChanData(false),vs=(c.vids||[]).filter(function(v){return v.days>=2});if(vs.length>=4){var hs={};vs.forEach(function(v){var h=new Date(v.pub).getHours();hs[h]=hs[h]||{s:0,n:0};hs[h].s+=v.perDay;hs[h].n++});
      var bh=-1,bs=-1;Object.keys(hs).forEach(function(h){var a=hs[h].s/hs[h].n;if(a>bs){bs=a;bh=+h}});if(bh>=0){B.hour=bh;B.src.push('hours')}}}catch(e){if(e.scope)B.scope=1}
  YT.best=B;return B}
function ytBestLine(){var B=YT.best;if(!B)return '<span>'+t('ytBestDef')+'</span>';
  return '<b>'+(B.day>=0?t('yd_'+YT_DAYS[B.day])+' · ':'')+String(B.hour).padStart(2,'0')+':'+String(B.min).padStart(2,'0')+'</b> <span class="tiny muted">'+(B.src.length?t('ytBestFrom'):t('ytBestDef'))+'</span>'}
function ytBestBtn(){if(!cfg('ytClientId',''))return '';return YT.best&&!YT.best.scope?'':'<button class="rlx-mini" data-a="ytBest">📊 '+t(YT.best&&YT.best.scope?'ytAllow':'ytBestFind')+'</button>'}
async function ytBestGo(){if(!ytTokOk()){ytConnect(ytBestGo);return}if(YT.best&&YT.best.scope){YT.needScope=false;ytConnect(function(){YT.best=null;YT.cd=null;ytBestGo()},true);return}
  toast('⏳ '+t('ytBestLoad'));await ytBestTime();var b=YT.rl.batch;if(b&&YT.best)b.time=String(YT.best.hour).padStart(2,'0')+':'+String(YT.best.min).padStart(2,'0');render()}
function ytPad(n){return String(n).padStart(2,'0')}
function ytLocalDT(d){return d.getFullYear()+'-'+ytPad(d.getMonth()+1)+'-'+ytPad(d.getDate())+'T'+ytPad(d.getHours())+':'+ytPad(d.getMinutes())}
/* the posting times: one reel a day at the best time (first on the best weekday when known) */
function ytSlots(n,time,startDay){var hm=String(time||'19:00').split(':'),d=new Date();d.setHours(+hm[0]||19,+hm[1]||0,0,0);
  if(startDay){var sd=new Date(startDay+'T00:00:00');if(!isNaN(sd))d.setFullYear(sd.getFullYear(),sd.getMonth(),sd.getDate())}
  else if(YT.best&&YT.best.day>=0){while(d.getDay()!==YT.best.day||d.getTime()<Date.now()+15*60000)d.setDate(d.getDate()+1)}
  while(d.getTime()<Date.now()+15*60000)d.setDate(d.getDate()+1);
  var out=[];for(var k=0;k<n;k++){var x=new Date(d.getTime());x.setDate(d.getDate()+k);out.push(ytLocalDT(x))}return out}
/* phone notification when long work finishes (only if the app is in the background) */
function ytAskNotify(){try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission()}catch(e){}}
function ytNotify(title,body){try{if(!document.hidden||!('Notification' in window)||Notification.permission!=='granted')return;
  if(navigator.serviceWorker&&navigator.serviceWorker.ready)navigator.serviceWorker.ready.then(function(r){r.showNotification(title,{body:body,icon:'icons/icon-192.png',tag:'jit-yt'})}).catch(function(){try{new Notification(title,{body:body})}catch(e){}});else new Notification(title,{body:body})}catch(e){}}

/* ---- make all + post all ---- */
function ytBv(b,k){return b[k]==null?(k==='yt'?1:ytMetaOn()?1:0):b[k]}
function ytBatchInit(){var R=YT.rl;if(!R.batch)R.batch={open:0,yt:1,mode:'daily',time:YT.best?ytPad(YT.best.hour)+':'+ytPad(YT.best.min):'19:00',day:''};return R.batch}
function ytBatchPanel(){var R=YT.rl,b=R.batch;if(!b||!b.open)return '';var meta=ytMetaOn(),n=R.clips.length;
  var ch=function(k,l,dis){return '<button class="rlx-chip'+(ytBv(b,k)&&!dis?' on':'')+'" data-a="ytBatchSet" data-k="'+k+'"'+(dis?' disabled':'')+'>'+l+'</button>'};
  var slots=b.mode==='daily'?ytSlots(n,b.time,b.day):[];
  return '<div class="rlx-batch rlx-pop"><div class="rlx-lbl">'+t('ytRlTo')+'</div><div class="rlx-chips">'+ch('yt','▶ YouTube')+(meta?ch('ig','📸 Instagram',b.mode==='daily')+ch('fb','📘 Facebook'):'')+'</div>'+
   (meta&&b.mode==='daily'?'<div class="tiny muted">📸 '+t('ytBatchIgNow')+'</div>':'')+
   '<div class="rlx-chips"><button class="rlx-chip'+(b.mode==='daily'?' on':'')+'" data-a="ytBatchSet" data-k="mode" data-v="daily">🗓 '+t('ytBatchDaily')+'</button><button class="rlx-chip'+(b.mode==='now'?' on':'')+'" data-a="ytBatchSet" data-k="mode" data-v="now">⚡ '+t('ytBatchNow')+'</button></div>'+
   (b.mode==='daily'?'<div class="rlx-best">🕒 '+t('ytBestT')+': '+ytBestLine()+' '+ytBestBtn()+'</div>'+
     '<div class="grid2"><label class="f">'+t('ytBatchTime')+'<input type="time" data-yi="rl.batch.time" value="'+esc(b.time)+'"></label><label class="f">'+t('ytBatchStart')+'<input type="date" data-yi="rl.batch.day" value="'+esc(b.day||'')+'"></label></div>'+
     '<div class="tiny muted">'+slots.map(function(x,k){return '#'+(k+1)+' → '+esc(new Date(x).toLocaleString([], {weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}).join(' · ')+'</div>':'')+
   '<button class="rlx-go wide" data-a="ytBatchGo"'+(YT.busy||!R.file?' disabled':'')+'>🚀 '+t('ytBatchGo').replace('{n}',n)+'</button>'+
   (!R.file?'<div class="tiny muted">📂 '+t('ytRlNeedFile')+'</div>':'')+'<div class="tiny muted">'+t('ytBatchH')+'</div></div>'}
async function ytBatchGo(){var R=YT.rl,b=ytBatchInit();if(YT.busy||!R.clips||!R.clips.length||!R.file)return;
  var ig=ytBv(b,'ig')&&b.mode==='now'&&ytMetaOn(),fb=ytBv(b,'fb')&&ytMetaOn();if(!b.yt&&!ig&&!fb){toast('⚠ '+t('ytBatchPick'));return}
  ytAskNotify();
  if(b.yt&&!ytTokOk()){ytConnect(ytBatchGo);return}
  if((ig||fb)&&!ytMetaOk()){ytMetaSignIn(ytBatchGo);return}
  var order=R.clips.map(function(c,i){return i}).sort(function(a,c){return (R.clips[c].score||0)-(R.clips[a].score||0)}),slots=b.mode==='daily'?ytSlots(order.length,b.time,b.day):[],ok=0,bad=0;
  b.running=1;b.open=0;
  for(var k=0;k<order.length;k++){var i=order[k],c=R.clips[i];YT.batchMsg=t('ytBatchStep').replace('{k}',k+1).replace('{n}',order.length);
    if(!R.made[i]){var made=await ytRlMakeAt(i);if(!made){bad++;continue}}
    var m=R.made[i],u=ytRlUpInit(i,c);u.yt=b.yt?1:0;u.ig=ig?1:0;u.fb=fb?1:0;u.when=slots[k]||'';u.open=1;if(!u.when)u.priv=cfg('ytAudited',false)===true?'public':'private';
    var good=true;if(u.yt&&!u.vid)good=await ytRlUpYt(i,m,u);
    if((u.ig&&!u.igId)||(u.fb&&!u.fbId))await ytMetaPost(i,m,u);
    if(good&&!u.igErr&&!u.fbErr)ok++;else bad++}
  b.running=0;YT.batchMsg='';YT.busy='';YT.prog=0;render();
  var msg=t('ytBatchDone').replace('{n}',ok)+(bad?' · ⚠ '+bad:'');toast((bad?'⚠ ':'✅ ')+msg);ytNotify('JIT Reels',msg)}

/* a picked video file: handled on the input itself, so it is not lost if the screen is redrawn while the picker is open */
function ytPick(el){var f=el&&el.files&&el.files[0];if(!f||el.__ytDone===f)return;el.__ytDone=f;
  if(!/^video\//.test(f.type)&&!/\.(mp4|mov|mkv|webm|3gp)$/i.test(f.name)){toast('⚠ '+t('ytPickFile'));return}
  if(el.id==='yt_rfile'||el.getAttribute('data-pick')==='rl'){ytRlFile(f);render();return}
  YT.file=f;YT.fdur=0;ytDur(f).then(function(d){if(YT.file===f)YT.fdur=d});YT.fname=f.name;YT.frames=[];YT._autoFr=0;ytSave();render()}
window.__ytPick=ytPick;

/* ---- exact subtitles for YOUR OWN video, from YouTube's caption track (read only, nothing saved) ---- */
function ytSrt(txt){var out=[];String(txt||'').replace(/\r/g,'').split(/\n\n+/).forEach(function(b){var m=b.match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n([\s\S]*)/);if(!m)return;
  var a=(+m[1])*3600+(+m[2])*60+(+m[3])+(+m[4])/1000,e=(+m[5])*3600+(+m[6])*60+(+m[7])+(+m[8])/1000,tx=m[9].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();if(!tx)return;
  var w=tx.split(' '),n=Math.ceil(w.length/8);for(var i=0;i<n;i++)out.push({t:a+(e-a)*i/n,text:w.slice(i*8,(i+1)*8).join(' ')})});return out}
async function ytRlCaptions(R){if(!R.vid||!R.clips||!R.clips.length)return;
  if(!ytTokOk()){R.capMsg='💬 '+t('ytCapConnect');return}
  try{var h={Authorization:'Bearer '+YT.tok},r=await fetch('https://www.googleapis.com/youtube/v3/captions?part=snippet&videoId='+encodeURIComponent(R.vid),{headers:h});
    if(r.status===403){var j=await r.json().catch(function(){return {}}),m=String((j.error&&j.error.message)||'');
      if(/insufficient|scope/i.test(m)){R.capMsg='💬 '+t('ytCapScope');R.capAsk=1}else R.capMsg='💬 '+t('ytCapNotOwn');return}
    if(!r.ok){R.capMsg='';return}
    var items=((await r.json()).items||[]),want={hinglish:'hi',hindi:'hi',bengali:'bn',english:'en'}[YT.lang]||'';
    items.sort(function(a,b){var sa=a.snippet||{},sb2=b.snippet||{};var k=function(x){return (x.trackKind==='standard'?0:2)+(String(x.language||'').indexOf(want)===0?0:1)};return k(sa)-k(sb2)});
    for(var i=0;i<items.length;i++){var d=await fetch('https://www.googleapis.com/youtube/v3/captions/'+encodeURIComponent(items[i].id)+'?tfmt=srt',{headers:h});if(!d.ok)continue;
      var lines=ytSrt(await d.text());if(!lines.length)continue;
      R.clips.forEach(function(c){var ss=lines.filter(function(l){return l.t>=c.s-0.5&&l.t<c.e}).slice(0,80);if(ss.length){c.subs=ss.map(function(l){return {t:l.t,text:l.text}});c.subsYt=1}});
      R.capMsg='💬 '+t('ytCapOk');R.capOk=1;return}
    R.capMsg='💬 '+t('ytCapNone')}catch(e){R.capMsg=''}}

/* ---- put a made reel on YouTube: title, description, tags (editable) ---- */
function ytRlTags(c){var out=[],seen={};var add=function(x){x=String(x||'').replace(/^#/,'').replace(/[<>,]/g,'').trim();var k=x.toLowerCase();if(x&&x.length<=30&&!seen[k]&&noMoneyC(x)){seen[k]=1;out.push(x)}};
  (String(c.caption||'').match(/#[\wऀ-ॿঀ-৿]+/g)||[]).forEach(add);if(YT.game)add(YT.game);add('shorts');
  String(c.hook||'').split(/\s+/).filter(function(w){return w.length>3}).slice(0,3).forEach(add);return out.slice(0,15)}
function ytRlUpInit(i,c){var R=YT.rl;R.up=R.up||{};if(R.up[i])return R.up[i];
  var title=String(c.title||c.hook||'Reel').replace(/[<>]/g,'');if(!/#shorts/i.test(title))title=(title.slice(0,90)+' #Shorts').trim();
  var links=[ytAppUrl()?'🎮 '+ytAppUrl():'',safeUrl(cfg('yt',''))?'▶ '+safeUrl(cfg('yt','')):''].filter(Boolean).join('\n');
  var desc=String(c.caption||'').replace(/[<>]/g,'')+(links?'\n\n'+links:'');
  R.up[i]={open:0,title:title.slice(0,100),desc:desc.slice(0,5000),tags:ytRlTags(c).join(', '),priv:cfg('ytAudited',false)===true?'public':'private',vid:'',yt:1,ig:ytMetaOn()?1:0,fb:ytMetaOn()?1:0};return R.up[i]}
function ytRlUpDoneHtml(u){var L=[];
  if(u.vid)L.push('<b>✅ '+t('ytRlUpDone')+(u.at?' · 🗓 '+esc(new Date(u.at).toLocaleString()):'')+'</b>'+(u.loc?'<div class="tiny muted">🌐 '+esc(u.loc)+'</div>':'')+(u.thumb===0?'<div class="tiny muted">🖼 '+t('ytRlThumbNo')+'</div>':'')+'<a class="rlx-mini" href="https://studio.youtube.com/video/'+esc(u.vid)+'/edit" target="_blank" rel="noopener">✏ YouTube Studio</a><a class="rlx-mini" href="https://youtube.com/shorts/'+esc(u.vid)+'" target="_blank" rel="noopener">▶ '+t('ytRlOpenShort')+'</a>');
  if(u.igId)L.push('<b>✅ Instagram</b>'+(safeUrl(u.igLink)?'<a class="rlx-mini" href="'+esc(safeUrl(u.igLink))+'" target="_blank" rel="noopener">📸 '+t('ytRlOpenIg')+'</a>':''));
  if(u.fbId)L.push('<b>✅ Facebook'+(u.fbAt?' · 🗓 '+esc(new Date(u.fbAt).toLocaleString()):'')+'</b><a class="rlx-mini" href="https://www.facebook.com/reel/'+esc(u.fbId)+'" target="_blank" rel="noopener">📘 '+t('ytRlOpenFb')+'</a>');
  if(u.igErr)L.push('<div class="rlx-warn">📸 Instagram: '+esc(u.igErr)+'</div>');if(u.fbErr)L.push('<div class="rlx-warn">📘 Facebook: '+esc(u.fbErr)+'</div>');
  return L.join('')}
function ytRlUpLeft(u){return (u.yt&&!u.vid)||(u.ig&&ytMetaOn()&&!u.igId)||(u.fb&&ytMetaOn()&&!u.fbId)}
function ytRlUpPanel(i,c){var u=YT.rl.up&&YT.rl.up[i];if(!u||!u.open)return '';var aud=cfg('ytAudited',false)===true,done=ytRlUpDoneHtml(u);
  var pv=function(v,l){return '<button class="rlx-chip'+(u.priv===v?' on':'')+'" data-a="ytRlUpPriv" data-i="'+i+'" data-v="'+v+'">'+l+'</button>'};
  var to=function(k,l,ok){return '<button class="rlx-chip'+(u[k]?' on':'')+(ok?' ok':'')+'" data-a="ytRlUpTo" data-i="'+i+'" data-v="'+k+'">'+(ok?'✅ ':'')+l+'</button>'};
  if(done&&!ytRlUpLeft(u))return '<div class="rlx-up-box rlx-pop">'+done+(ytMetaOn()&&(!u.igId||!u.fbId)?'<div class="rlx-lbl">'+t('ytRlAlso')+'</div><div class="rlx-chips">'+(!u.igId?to('ig','📸 Instagram'):'')+(!u.fbId?to('fb','📘 Facebook'):'')+'</div>':'')+'</div>';
  var meta=ytMetaOn(),M=YT.meta||{},pg=ytMetaPg(),n=(u.yt&&!u.vid?1:0)+(meta&&u.ig&&!u.igId?1:0)+(meta&&u.fb&&!u.fbId?1:0);
  return '<div class="rlx-up-box rlx-pop">'+(done?'<div class="rlx-up-done">'+done+'</div>':'')+
   '<label class="f">'+t('ytTitleL2')+ytIn('rl.up.'+i+'.title','',' maxlength="100"')+'</label>'+
   '<label class="f">'+t('ytDesc')+'<textarea data-yi="rl.up.'+i+'.desc" rows="4">'+esc(u.desc)+'</textarea></label>'+
   '<label class="f">'+t('ytTags')+ytIn('rl.up.'+i+'.tags','')+'</label>'+
   (meta?'<div class="rlx-lbl">'+t('ytRlTo')+'</div><div class="rlx-chips">'+to('yt','▶ YouTube',!!u.vid)+to('ig','📸 Instagram',!!u.igId)+to('fb','📘 Facebook',!!u.fbId)+'</div>':'')+
   (meta&&(u.ig||u.fb)?(ytMetaOk()&&M.pages&&M.pages.length?
      '<div class="rlx-chips">'+M.pages.map(function(p){return '<button class="rlx-chip'+(pg&&pg.id===p.id?' on':'')+'" data-a="ytMetaPage" data-v="'+esc(p.id)+'">📘 '+esc(p.name)+(p.ig?' · 📸 @'+esc(p.ig.username||''):'')+'</button>'}).join('')+'</div>'+
      (u.ig&&pg&&!pg.ig?'<div class="rlx-warn">⚠ '+t('ytMetaNoIg')+'</div>':'')
     :'<button class="rlx-mini" data-a="ytMetaConnect">🔗 '+t('ytMetaConnect')+'</button>'):'')+
   (u.yt?'<div class="rlx-chips">'+pv('public','🌍 '+t('yp_public'))+pv('unlisted','🔗 '+t('yp_unlisted'))+pv('private','🔒 '+t('yp_private'))+'</div>':'')+
   '<label class="f">🗓 '+t('ytRlWhen')+'<input type="datetime-local" data-yi="rl.up.'+i+'.when" value="'+esc(u.when||'')+'"></label>'+(u.when?'<div class="tiny muted">'+t('ytRlWhenH')+(meta&&u.ig?' '+t('ytMetaNow'):'')+'</div>':'')+
   (u.yt?ytLocCard():'')+(u.yt&&!aud?'<div class="rlx-warn">⚠ '+t('ytRlAudWarn')+'</div>':'')+
   '<div class="rlx-acts"><button class="rlx-go sm yt" data-a="ytRlUpGo" data-i="'+i+'"'+(YT.busy||!n?' disabled':'')+'>⬆ '+(meta?t('ytRlPostSel')+' ('+n+')':t('ytRlUpGo'))+'</button>'+
   (navigator.canShare?'<button class="rlx-mini" data-a="ytRlPostApp" data-i="'+i+'">📲 '+t('ytRlPostApp')+'</button>':'')+'</div>'+
   (navigator.canShare?'<div class="tiny muted">'+t('ytRlPostAppH')+'</div>':'')+'</div>'}
async function ytRlUpGo(i){var R=YT.rl,m=R.made[i],u=R.up&&R.up[i];if(!m||!u||YT.busy)return;
  if(!String(u.title).trim()){toast('⚠ '+t('ytNoTitle'));return}
  if(u.when&&!(new Date(u.when).getTime()>Date.now()+5*60000)){toast('⚠ '+t('ytRlWhenPast'));return}
  var wantMeta=ytMetaOn()&&((u.ig&&!u.igId)||(u.fb&&!u.fbId));
  if(wantMeta&&!ytMetaOk()){ytMetaSignIn(function(){ytRlUpGo(i)});return}
  if(u.yt&&!u.vid){if(!ytTokOk()){ytConnect(function(){ytRlUpGo(i)});return}
    if(!(await ytRlUpYt(i,m,u)))return}
  if(wantMeta)await ytMetaPost(i,m,u)}
async function ytRlUpYt(i,m,u){
  var tags=[],n=0;String(u.tags||'').split(',').forEach(function(x){x=x.replace(/^#/,'').replace(/[<>]/g,'').trim().slice(0,100);var c=x.length+(/\s/.test(x)?2:0)+1;if(x&&n+c<=495&&noMoneyC(x)){tags.push(x);n+=c}});
  var f=new File([m.blob],m.name,{type:m.blob.type||'video/mp4'});
  var meta={snippet:{title:String(u.title).replace(/[<>]/g,'').slice(0,100),description:String(u.desc||'').replace(/[<>]/g,'').slice(0,5000),tags:tags,categoryId:'20'},status:{privacyStatus:u.priv,selfDeclaredMadeForKids:false}};
  var lc=await ytLocGet(meta.snippet.title,meta.snippet.description);u.loc=ytLocApply(meta,lc)?ytLocNames(lc):'';
  if(u.when){var at=new Date(u.when);
    meta.status.privacyStatus='private';meta.status.publishAt=at.toISOString()}   /* YouTube makes it Public at that time */
  try{ytStage(t('ytS_yt')+' 0%',0.01);var v=await ytYtSend(f,meta,true,t('ytS_yt'));u.vid=v.id;u.at=meta.status.publishAt||'';
    if(m.cover){try{ytStage(t('ytRlCoverUp'),0.99);var tr=await fetch('https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media&videoId='+encodeURIComponent(v.id),{method:'POST',headers:{Authorization:'Bearer '+YT.tok,'Content-Type':'image/jpeg'},body:m.cover.blob});u.thumb=tr.ok?1:0}catch(e){u.thumb=0}}
    YT.busy='';YT.prog=0;YT.uploads=null;render();toast('✅ '+t('ytUploaded'));ytNotify('YouTube ✅',String(u.title||''));return true}
  catch(e){YT.busy='';YT.prog=0;render();toast('⚠ '+(e.message||e));return false}}
/* without the audit: copy the text, then open the share sheet (choose YouTube) — the YouTube app uploads it normally */
async function ytRlPostApp(i){var R=YT.rl,m=R.made[i],u=R.up&&R.up[i];if(!m||!u)return;
  var txt=u.title+'\n\n'+u.desc+(u.tags?'\n\n'+u.tags.split(',').map(function(x){x=x.trim().replace(/^#/,'').replace(/\s+/g,'');return x?'#'+x:''}).filter(Boolean).join(' '):'');
  try{await navigator.clipboard.writeText(txt);toast('📋 '+t('ytRlCopied'))}catch(e){}
  try{var f=new File([m.blob],m.name,{type:m.blob.type});if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:u.title,text:txt})}catch(e){}}

/* ---- Instagram + Facebook (Meta). Login with the Facebook SDK; the reel is posted to the chosen Page and its linked
   Instagram professional account. Instagram/Facebook fetch the reel from a short-lived link the server makes (deleted after). ---- */
var META_V='v26.0',/* only what posting needs: extra stats permissions are refused by apps that have not added them (views/reach then simply stay hidden) */
META_SCOPE='pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management';
function ytMetaOn(){return /^\d{5,25}$/.test(String(cfg('metaAppId','')||'').trim())}
function ytMetaOk(){var M=YT.meta;return !!(M&&M.tok&&M.exp>Date.now())}
function ytMetaPg(){var M=YT.meta;if(!M||!M.pages||!M.pages.length)return null;var id=M.page;try{id=id||localStorage.getItem('jit_meta_page')}catch(e){}
  return M.pages.filter(function(p){return p.id===id})[0]||M.pages.filter(function(p){return p.ig})[0]||M.pages[0]}
var META_READY=null;
function ytMetaLoad(){if(META_READY)return META_READY;var id=String(cfg('metaAppId','')).trim();
  META_READY=loadScript('https://connect.facebook.net/en_US/sdk.js').then(function(){if(!window.FB)throw new Error('sdk');FB.init({appId:id,version:META_V,cookie:false,xfbml:false,status:false})}).catch(function(e){META_READY=null;throw e});return META_READY}
async function ytGraph(path,params,post){params=Object.assign({},params||{});var q=new URLSearchParams(params).toString();
  var r=await fetch('https://graph.facebook.com/'+META_V+'/'+path+(post?'':'?'+q),post?{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:q}:{});
  var j={};try{j=await r.json()}catch(e){}
  if(!r.ok||j.error)throw new Error(String((j.error&&(j.error.error_user_msg||j.error.message))||('Facebook '+r.status)).slice(0,220));return j}
function ytMetaSignIn(next){if(!ytMetaOn())return;
  if(!window.FB||!META_READY){ytMetaLoad().then(function(){toast('👆 '+t('ytDrvTapAgain'))}).catch(function(){toast('⚠ '+t('ytMetaAuthFail'))});return}
  FB.login(function(r){var a=r&&r.authResponse;if(!a||!a.accessToken){toast('⚠ '+t('ytMetaAuthFail'));return}
    var got=String(a.grantedScopes||'');if(got&&!/pages_manage_posts/.test(got)){toast('⚠ '+t('ytMetaScope'));return}
    YT.meta={tok:a.accessToken,exp:Date.now()+Math.max(600,+a.expiresIn||3600)*1000-60000,pages:[],page:''};
    ytGraph('me/accounts',{fields:'id,name,access_token,instagram_business_account{id,username}',limit:'50',access_token:a.accessToken}).then(function(j){
      YT.meta.pages=(j.data||[]).filter(function(p){return p&&p.id&&p.access_token}).map(function(p){var g=p.instagram_business_account;return {id:String(p.id),name:String(p.name||'Page').slice(0,60),tok:p.access_token,ig:g&&g.id?{id:String(g.id),username:String(g.username||'')}:null}});
      if(!YT.meta.pages.length){toast('⚠ '+t('ytMetaNoPage'));YT.meta.tok='';render();return}
      render();if(next)setTimeout(next,200)}).catch(function(e){toast('⚠ '+(e.message||e))})},ytMetaLoginOpts())}
/* "Facebook Login for Business" apps log in with a configuration (made in the Meta dashboard), others with a scope list */
function ytMetaLoginOpts(){var cf=String(cfg('metaConfigId','')||'').trim();return /^\d{5,25}$/.test(cf)?{config_id:cf,return_scopes:true}:{scope:META_SCOPE,return_scopes:true,auth_type:'rerequest'}}
function ytMetaCaption(u){var tags=String(u.tags||'').split(',').map(function(x){x=x.trim().replace(/^#/,'').replace(/[\s<>#]+/g,'');return x&&noMoneyC(x)?'#'+x:''}).filter(Boolean).slice(0,25);
  var title=String(u.title||'').replace(/#shorts/ig,'').replace(/[<>]/g,'').trim(),body=String(u.desc||'').replace(/[<>]/g,'').trim();
  var txt=(title+(body?'\n\n'+body:'')).slice(0,2200-tags.join(' ').length-4);return (txt+(tags.length?'\n\n'+tags.join(' '):'')).trim()}
async function ytMetaPost(i,m,u){var pg=ytMetaPg();if(!pg){toast('⚠ '+t('ytMetaNoPage'));return}
  var doIg=u.ig&&!u.igId,doFb=u.fb&&!u.fbId,cap=ytMetaCaption(u),type=String(m.blob.type||'video/mp4').split(';')[0];
  if(doIg&&!pg.ig){u.igErr=t('ytMetaNoIg');doIg=false}
  if(doIg&&type!=='video/mp4'){u.igErr=t('ytMetaIgMp4');doIg=false}
  if(!doIg&&!doFb){render();return}
  var put=null;
  try{ytStage(t('ytMetaKeep'),0.05);put=await ytCall('metaPut',m.blob,{'x-up-mime':type});if(!put||!put.url)throw new Error(t('ytNetErr'))}
  catch(e){YT.busy='';YT.prog=0;render();toast('⚠ '+(e.message||e));return}
  if(doIg){u.igErr='';try{ytStage('📸 Instagram…',0.2);
      var cp={media_type:'REELS',video_url:put.url,caption:cap,share_to_feed:'true',access_token:pg.tok};
      if(m.cover){try{var cu=await ytCall('metaPut',m.cover.blob,{'x-up-mime':'image/jpeg'});if(cu&&cu.url){cp.cover_url=cu.url;setTimeout(function(){ytCall('metaDel',{path:cu.path}).catch(function(){})},180000)}}catch(e){}}
      var c=await ytGraph(pg.ig.id+'/media',cp,true);
      var st='',t0=Date.now();
      while(Date.now()-t0<6*60000){await ytSleep(4000);var s2=await ytGraph(c.id,{fields:'status_code,status',access_token:pg.tok});st=s2.status_code||'';
        ytStage('📸 '+t('ytMetaWait')+'…',Math.min(0.6,0.2+(Date.now()-t0)/180000));if(st==='FINISHED')break;if(st==='ERROR'||st==='EXPIRED')throw new Error(String(s2.status||st).slice(0,200))}
      if(st!=='FINISHED')throw new Error(t('ytMetaSlow'));
      var pub=await ytGraph(pg.ig.id+'/media_publish',{creation_id:c.id,access_token:pg.tok},true);u.igId=String(pub.id||'');
      try{var pl=await ytGraph(u.igId,{fields:'permalink',access_token:pg.tok});u.igLink=pl.permalink||''}catch(e){}
      toast('✅ Instagram')}catch(e){u.igErr=String(e.message||e)}}
  if(doFb){u.fbErr='';try{ytStage('📘 Facebook…',0.75);var at=u.when?new Date(u.when):null;
      var fb=await ytCall('metaFb',{page:pg.id,token:pg.tok,url:put.url,desc:cap,at:at?Math.round(at.getTime()/1000):0});u.fbId=String(fb.id||'');u.fbAt=at?at.toISOString():'';toast('✅ Facebook')}
    catch(e){u.fbErr=String(e.message||e)}}
  /* Facebook may still be reading the link for a moment: delete a bit later (the server also sweeps old ones) */
  setTimeout(function(){ytCall('metaDel',{path:put.path}).catch(function(){})},doFb?120000:3000);
  YT.busy='';YT.prog=0;render();if(u.igId||u.fbId)ytNotify('Instagram / Facebook ✅',String(u.title||''))}

/* ---- send a made reel to the user's Google Drive ("JIT Reels" folder) → the Colab notebook enhances it ---- */
var YT_COLAB_DEFAULT='https://colab.research.google.com/github/biswajit723/arenaboard-online/blob/main/colab/JIT_Reel_Enhancer.ipynb';
function ytColabUrl(){var u=String(cfg('ytColabUrl','')||'').trim();return /^https:\/\/colab\.research\.google\.com\//.test(u)?u:YT_COLAB_DEFAULT}
var GIS_DRV=null;
function ytDrvTokOk(){if(!YT.dtok){try{var j=JSON.parse(localStorage.getItem('jit_drv_tok')||'null');if(j&&j.t&&j.exp>Date.now()){YT.dtok=j.t;YT.dexp=j.exp}}catch(e){}}return !!YT.dtok&&YT.dexp>Date.now()}
/* must be called straight from the tap (Google opens a small permission window) */
function ytDrvSignIn(next,force){var cid=cfg('ytClientId','');if(!cid){toast('⚠ '+t('ytAuthFail'));return}
  loadScript('https://accounts.google.com/gsi/client').then(function(){
    if(!GIS_DRV)GIS_DRV=google.accounts.oauth2.initTokenClient({client_id:cid,scope:'https://www.googleapis.com/auth/drive.file',include_granted_scopes:false,
      callback:function(r){if(r&&r.access_token){YT.dtok=r.access_token;YT.dexp=Date.now()+((+r.expires_in||3600)-60)*1000;try{localStorage.setItem('jit_drv_tok',JSON.stringify({t:YT.dtok,exp:YT.dexp}))}catch(e){}
          if(r.scope&&!/drive\.file/.test(r.scope)){toast('⚠ '+t('ytDrvScope'));return}var n=GIS_DRV._next;GIS_DRV._next=null;if(n)setTimeout(n,200)}else toast('⚠ '+t('ytAuthFail'))},
      error_callback:function(){toast('⚠ '+t('ytAuthFail'))}});
    GIS_DRV._next=next||null;var em=YT.acct&&YT.acct.email;
    GIS_DRV.requestAccessToken(force?(em?{prompt:'consent',login_hint:em,hint:em}:{prompt:'consent'}):em?{prompt:'',login_hint:em,hint:em}:{prompt:'select_account'})}).catch(function(){toast('⚠ '+t('ytAuthFail'))})}
function ytDrvForget(){YT.dtok='';YT.dexp=0;YT._drvFolder='';try{localStorage.removeItem('jit_drv_tok')}catch(e){}}
async function ytDrv(path,o){o=o||{};var r=await fetch('https://www.googleapis.com/'+path,{method:o.method||'GET',headers:Object.assign({Authorization:'Bearer '+YT.dtok},o.json?{'Content-Type':'application/json; charset=UTF-8'}:{},o.headers||{}),body:o.json?JSON.stringify(o.json):o.body});
  if(r.status===401){ytDrvForget();var e1=new Error(t('ytAuthAgain'));e1.scope=true;throw e1}
  if(r.status===403){var j=await r.json().catch(function(){return {}}),m=String((j.error&&j.error.message)||'');var e=new Error(/insufficient|scope/i.test(m)?t('ytDrvScope'):/not been used|disabled/i.test(m)?t('ytDrvApi'):m||'Drive 403');e.scope=/insufficient|scope/i.test(m);throw e}
  if(!r.ok){var j2=await r.json().catch(function(){return {}});throw new Error((j2.error&&j2.error.message)||('Drive error '+r.status))}
  return r}
async function ytDrvFolder(){if(YT._drvFolder)return YT._drvFolder;
  var q=encodeURIComponent("name='JIT Reels' and mimeType='application/vnd.google-apps.folder' and trashed=false");
  var l=await (await ytDrv('drive/v3/files?q='+q+'&fields=files(id,name)&spaces=drive')).json();
  if(l.files&&l.files[0])return (YT._drvFolder=l.files[0].id);
  var c=await (await ytDrv('drive/v3/files?fields=id',{method:'POST',json:{name:'JIT Reels',mimeType:'application/vnd.google-apps.folder'}})).json();
  return (YT._drvFolder=c.id)}
async function ytRlDriveAt(i){var R=YT.rl,m=R.made[i],c=R.clips&&R.clips[i];if(!m||YT.busy)return;
  if(!ytDrvTokOk()){ytDrvSignIn(function(){ytRlDriveAt(i)});return}
  try{ytStage(t('ytDrvUp')+' 0%',0.01);var folder=await ytDrvFolder();
    var name=m.name.replace(/\.(mp4|webm)$/i,'')+'-'+new Date().toISOString().slice(0,16).replace(/[-:T]/g,'')+(/webm$/i.test(m.name)?'.webm':'.mp4');
    var desc=c?String((c.title||'')+'\n\n'+(c.caption||'')).slice(0,2000):'';
    var st=await ytDrv('upload/drive/v3/files?uploadType=resumable&fields=id,name',{method:'POST',json:{name:name,parents:[folder],description:desc,mimeType:m.blob.type||'video/mp4'},headers:{'X-Upload-Content-Type':m.blob.type||'video/mp4','X-Upload-Content-Length':String(m.blob.size)}});
    var loc=st.headers.get('Location');if(!loc)throw new Error('Drive upload link missing');
    var f=await new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('PUT',loc);x.setRequestHeader('Content-Type',m.blob.type||'video/mp4');
      x.upload.onprogress=function(e){if(e.lengthComputable)ytStage(t('ytDrvUp')+' '+Math.round(e.loaded/e.total*100)+'%',0.02+0.95*e.loaded/e.total)};
      x.onload=function(){try{var j=JSON.parse(x.responseText||'{}');if(x.status>=200&&x.status<300&&j.id)res(j);else rej(new Error((j.error&&j.error.message)||('Drive error '+x.status)))}catch(e){rej(e)}};
      x.onerror=function(){rej(new Error(t('ytNet')))};x.send(m.blob)});
    m.drive=f.id;YT.busy='';YT.prog=0;render();toast('☁ '+t('ytDrvDone'))}
  catch(e){YT.busy='';YT.prog=0;render();
    if(e.scope){ytDrvForget();toast('⚠ '+e.message+' '+t('ytDrvTapAgain'))}else toast('⚠ '+(e.message||e))}}
