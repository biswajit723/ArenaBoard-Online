/* ============ AUTO SOCIAL: banner → Storage → social_queue → Edge Function posts it ============ */
function socialOn(){return cfg('socialAuto',true)!==false}
function socialLink(){var l=siteLink();return /^https:\/\//.test(l)?l.slice(0,300):''}
function canvasBlob(cv,type,q){type=type||'image/png';return new Promise(function(res){var done=false,fin=function(b){if(!done){done=true;res(b)}};
  setTimeout(function(){if(done)return;try{var u=cv.toDataURL(type,q),bin=atob(u.split(',')[1]),a=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);fin(new Blob([a],{type:type}))}catch(e){fin(null)}},4000);
  try{cv.toBlob(function(b){fin(b)},type,q)}catch(e){fin(null)}})}
/* the picture that gets posted: AI poster (new look each time) or the classic poster */
async function postCanvas(c,data,fresh){if(cfg('hypePosters',true)===false)return promoCanvas(c,'post',(PROMO.data===data&&PROMO.theme!=null)?PROMO.theme:undefined);
  if(PROMO.data===data&&PROMO.v&&PROMO.hype){if(PROMO.full&&PROMO.full.post)return fullCanvas(PROMO.full.post,'post');await hypeFonts();return hypeCanvas(c,'post',PROMO.v,PROMO.bg)}
  var v=hypeVariant();if(fresh){var im=await aiFullPoster(c,'post',v);if(im)return fullCanvas(im,'post')}
  return await hypePoster(c,'post',v,fresh)}
var SOCIAL_BUSY=0;
async function autoSocial(kind,data,opt){opt=opt||{};
  if(!isAdmin()||(!opt.manual&&!socialOn()))return false;
  if(SOCIAL_BUSY&&Date.now()-SOCIAL_BUSY<70000){if(opt.manual)toast(t('working'));return false}
  SOCIAL_BUSY=Date.now();
  try{var c=promoContent(kind,data),blob=await canvasBlob(await postCanvas(c,data,true),'image/jpeg',0.9);if(!blob)throw new Error('image');
    var path=kind+'/'+((data&&data.id)||'post')+'-'+Date.now()+'.jpg';
    var up=await sb.storage.from('banners').upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;
    var url=sb.storage.from('banners').getPublicUrl(path).data.publicUrl;
    var cap=(opt.tab==='ig'&&opt.text)?opt.text:c.ig,sh=(opt.tab&&opt.tab!=='ig'&&opt.text)?opt.text:c.yt;
    var row={kind:kind==='season'?'custom':kind,image_url:url,caption:String(cap).slice(0,2200),short:String(sh).slice(0,1000),link:socialLink()};
    if(data&&data.id&&/^[0-9a-f-]{36}$/i.test(data.id))row.ref_id=data.id;
    var r=await sb.from('social_queue').insert(row);if(r.error)throw r.error;
    if(opt.manual)toast(t('socialQueued'));setTimeout(loadSocialLog,4000);return true}
  catch(e){toast('⚠ '+t('socialFail')+': '+niceErr(e));return false}
  finally{SOCIAL_BUSY=0}}
async function socialRepost(id){var r=(SOCIAL_LOG||[]).filter(function(x){return x.id===id})[0];if(!r)return;
  var row={kind:r.kind,image_url:r.image_url,caption:r.caption,short:r.short,link:r.link};if(r.ref_id&&r.kind!=='reminder')row.ref_id=r.ref_id;if(r.kind==='reminder')row.kind='custom';
  var x=await sb.from('social_queue').insert(row);if(x.error){toast('⚠ '+niceErr(x.error));return}toast(t('socialQueued'));setTimeout(loadSocialLog,4000)}
var SOCIAL_LOG=null;
var SOC_KIND={lfg:'🎯 Player looking',recruit:'🛡 Team recruiting',match:'🔥 New match',tourney:'🏆 Tournament',results:'🏅 Results',reminder:'⏰ Last call',founder:'🌟 Founder',weekly:'📊 Weekly recap',custom:'📣 Post'};
var SOC_NAMES={telegram:'Telegram',discord:'Discord',facebook:'Facebook',instagram:'Instagram'};
function socialLogHtml(){if(SOCIAL_LOG===null)return '<p class="tiny muted">…</p>';if(!SOCIAL_LOG.length)return '<p class="tiny muted">'+t('socialNone')+'</p>';
  var pend=SOCIAL_LOG.filter(function(r){return r.status==='pending'}),rest=SOCIAL_LOG.filter(function(r){return r.status!=='pending'}).slice(0,8);
  return pend.concat(rest).map(function(r){var res=r.result||{},bits=Object.keys(SOC_NAMES).filter(function(k){return res[k]}).map(function(k){var o=res[k];return '<span title="'+esc(o.ok?'':o.error||'')+'" style="margin-right:8px">'+(o.ok?'✅':'❌')+' '+SOC_NAMES[k]+'</span>'}).join('');
    if(r.status==='pending')return '<div class="card st" style="padding:10px;margin:6px 0;border-color:var(--acc)"><div class="row between"><b class="small">⏸ '+t('socialWait')+' · '+esc(SOC_KIND[r.kind]||r.kind)+'</b><span class="tiny muted">'+esc(enTime(new Date(r.created_at).getTime()))+'</span></div>'+
      '<img src="'+esc(r.image_url)+'" alt="" loading="lazy" style="width:100%;max-height:340px;object-fit:contain;border-radius:10px;background:#000">'+
      '<div class="tiny muted" style="white-space:pre-line;max-height:90px;overflow:auto">'+esc(r.short)+'</div>'+
      '<div class="grid2"><button class="btn no sm" data-a="socReview" data-k="0" data-id="'+r.id+'">✕ '+t('reject')+'</button><button class="btn sm" data-a="socReview" data-k="1" data-id="'+r.id+'">✓ '+t('socialApprove')+'</button></div></div>';
    if(r.status==='rejected')return '<div class="card st" style="padding:8px 10px;margin:6px 0;opacity:.6"><span class="small">🚫 '+esc(SOC_KIND[r.kind]||r.kind)+' · '+t('rejected')+'</span></div>';
    var st=r.status==='queued'||r.status==='sending'?'⏳ '+t('socialSending'):r.status==='done'?'✅':r.status==='partial'?'⚠':'❌';
    var err=Object.keys(SOC_NAMES).filter(function(k){return res[k]&&!res[k].ok}).map(function(k){return SOC_NAMES[k]+': '+res[k].error}).join(' · ')||res.note||'';
    return '<div class="card st" style="padding:10px;margin:6px 0"><div class="row between"><b class="small">'+st+' '+esc(SOC_KIND[r.kind]||r.kind)+'</b><span class="tiny muted">'+esc(enTime(new Date(r.created_at).getTime()))+'</span></div>'+
      '<div class="tiny">'+(bits||'')+'</div>'+(err?'<div class="tiny" style="color:#ff8a8a">'+esc(String(err).slice(0,240))+'</div>':'')+
      (r.status!=='queued'&&r.status!=='sending'?'<button class="btn sec sm" data-a="socRepost" data-id="'+r.id+'">🔁 '+t('socialAgain')+'</button>':'')+'</div>'}).join('')}
async function loadSocialLog(){if(!isAdmin())return;try{var r=await sb.from('social_queue').select('*').range(0,49);if(r.error)throw r.error;
  SOCIAL_LOG=(r.data||[]).sort(function(a,b){return new Date(b.created_at)-new Date(a.created_at)})}catch(e){SOCIAL_LOG=[]}
  var el=$('socialLog');if(el)el.innerHTML=socialLogHtml()}
function socialCard(){setTimeout(function(){var el=$('socialLog');if(!el)return;if(SOCIAL_LOG===null)loadSocialLog();else el.innerHTML=socialLogHtml()},0);
  return '<h2>🤖 '+t('socialTitle')+'</h2><div class="card st"><p class="small muted">'+t('socialNote')+'</p>'+
   '<label class="row small b"><input type="checkbox" id="soc_auto" style="width:auto" '+(socialOn()?'checked':'')+'> '+t('socialAutoL')+'</label>'+
   '<label class="row small b"><input type="checkbox" id="soc_rem" style="width:auto" '+(cfg('socialRemind',true)!==false?'checked':'')+'> '+t('socialRemindL')+'</label>'+
   '<label class="row small b"><input type="checkbox" id="soc_finder" style="width:auto" '+(cfg('socialFinder',true)!==false?'checked':'')+'> '+t('socialFinderL')+'</label>'+
   '<label class="row small b" style="padding-left:22px"><input type="checkbox" id="soc_fauto" style="width:auto" '+(cfg('finderAutoApprove',false)===true?'checked':'')+'> '+t('socialFautoL')+'</label>'+
   '<label class="row small b"><input type="checkbox" id="soc_hype" style="width:auto" '+(cfg('hypePosters',true)!==false?'checked':'')+'> 🤖 '+t('hypeL')+'</label>'+
   '<label class="row small b" style="padding-left:22px"><input type="checkbox" id="soc_gem" style="width:auto" '+(cfg('geminiPosters',true)!==false?'checked':'')+'> ✨ '+t('gemL')+'</label>'+
   '<div class="row" style="padding-left:22px">'+(cfg('posterRef','')?'<img src="'+esc(cfg('posterRef',''))+'" alt="" style="width:48px;height:60px;object-fit:cover;border-radius:6px">':'')+'<label class="btn sec sm" style="position:relative;overflow:hidden">🖼 '+t(cfg('posterRef','')?'refChange':'refAdd')+'<input type="file" id="soc_ref" accept="image/*" style="position:absolute;inset:0;opacity:0"></label>'+(cfg('posterRef','')?'<button class="btn sec sm" data-a="refDel">✕</button>':'')+'</div>'+
   '<div class="grid2"><button class="btn sec sm" data-a="socSave">💾 '+t('save')+'</button><button class="btn sec sm" data-a="socLoad">🔄 '+t('socialRefresh')+'</button></div>'+
   '<div id="socialLog"></div></div>'}
function socialSave(){var c=Object.assign({},S.config||{});c.socialAuto=$('soc_auto').checked;c.socialRemind=$('soc_rem').checked;c.socialFinder=$('soc_finder').checked;c.finderAutoApprove=$('soc_fauto').checked;c.hypePosters=$('soc_hype').checked;c.geminiPosters=$('soc_gem').checked;
  return run(function(){return sb.from('app_settings').update({config:c}).eq('id',1)},'✓')}

/* ---- player / team finder posters → your channels ---- */
async function finderAutoPost(kind,ref){if(cfg('socialFinder',true)===false||!S.me.pid)return;
  try{var c=promoContent(kind,ref),blob=await canvasBlob(await postCanvas(c,ref,false),'image/jpeg',0.9);if(!blob)throw new Error('image');
    var path='finder/'+S.me.pid+'/'+kind+'-'+Date.now()+'.jpg';
    var up=await sb.storage.from('banners').upload(path,blob,{contentType:'image/jpeg',upsert:false});if(up.error)throw up.error;
    var url=sb.storage.from('banners').getPublicUrl(path).data.publicUrl,tm=kind==='recruit'?TM(ref):null;
    var link=kind==='lfg'?siteLink()+'?lfg='+ref:(tm&&tm.code?siteLink()+'?team='+tm.code:siteLink());
    var auto=cfg('finderAutoApprove',false)===true;
    var r=await sb.from('social_queue').insert({kind:kind,ref_id:ref,image_url:url,caption:String(c.ig).slice(0,2200),short:String(c.yt).slice(0,1000),link:/^https:/.test(link)?link.slice(0,300):'',status:auto?'queued':'pending'});
    if(r.error)throw r.error;toast(auto?t('finderPosted'):t('finderSent'))}
  catch(e){var m=niceErr(e);toast('⚠ '+(/row-level security/i.test(m)?t('finderLimit'):m))}}
