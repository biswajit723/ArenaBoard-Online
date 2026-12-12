import os
import asyncio, json, subprocess, time, urllib.request
from playwright.async_api import async_playwright
MOCK=open('/home/claude/online/test/mock-supabase.js').read()
SH='/home/claude/online/test/'
def adminsql(sql):
    req=urllib.request.Request('http://127.0.0.1:8765/api',data=json.dumps({'kind':'admin_sql','sql':sql}).encode(),method='POST')
    return json.loads(urllib.request.urlopen(req).read())
async def ctxpage(b,errs,tag):
    ctx=await b.new_context(viewport={'width':400,'height':860},service_workers='block')
    await ctx.route('**/supabase-js@2/**',lambda r: r.fulfill(body=MOCK,content_type='application/javascript'))
    await ctx.route('**/fonts.googleapis.com/**',lambda r: r.abort())
    await ctx.route('https://accounts.google.com/gsi/client',lambda r: r.fulfill(content_type='application/javascript',body="window.google={accounts:{oauth2:{initTokenClient:function(o){(window.__gisScopes=window.__gisScopes||[]).push(o.scope);return {requestAccessToken:function(op){window.__gisOpt=op;window.__gisLast=o.scope;setTimeout(function(){o.callback({access_token:'ya29.test',expires_in:3599,scope:window.__gisScope})},50)}}},revoke:function(){}}}};"))
    await ctx.route('https://www.googleapis.com/**',google_api)
    await ctx.route('https://connect.facebook.net/**',lambda r: r.fulfill(content_type='application/javascript',body="window.FB={init:function(o){window.__fbInit=o},login:function(cb,op){window.__fbScope=op.scope;window.__fbOpt=op;setTimeout(function(){cb({authResponse:{accessToken:'EAAtest',expiresIn:3600,grantedScopes:op.scope||'pages_show_list,pages_manage_posts,instagram_basic,instagram_content_publish'}})},50)}};"))
    await ctx.route('https://graph.facebook.com/**',graph_api)
    await ctx.route('https://generativelanguage.googleapis.com/upload/**',gem_upload)
    await ctx.route('https://youtubeanalytics.googleapis.com/**',analytics_api)
    await ctx.route('**/auth/v1/settings',lambda r: r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},content_type='application/json',body='{"external":{"google":true,"email":true},"mailer_autoconfirm":true}'))
    await ctx.route('https://openidconnect.googleapis.com/**',lambda r: r.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'},content_type='application/json',body='{"email":"tester@gmail.com"}'))
    await ctx.add_init_script("window.__autoConsent=true;new MutationObserver(function(){if(!window.__autoConsent)return;var a=document.getElementById('cs_adult'),r=document.getElementById('cs_read'),b=document.querySelector('[data-a=consentOk]');if(a&&r&&b&&!b.dataset.auto){b.dataset.auto=1;a.click();r.checked=true;b.click()}}).observe(document,{subtree:true,childList:true})")
    pg=await ctx.new_page(); pg.on('pageerror',lambda e:errs.append(tag+': '+str(e)))
    pg.on('console',lambda m: m.type=='error' and 'net::' not in m.text and errs.append(tag+' console: '+m.text))
    await pg.goto('http://127.0.0.1:8765/')
    return pg
async def newuser(b,email,ign,uidv,errs):
    pg=await ctxpage(b,errs,email)
    if email.startswith('admin'):
        await pg.wait_for_selector('[data-m=in]'); await pg.click('[data-m=in]')
        await pg.click('[data-a=authToggle]')
        await pg.fill('#au_email',email); await pg.fill('#au_pass','secret123'); await pg.click('[data-a=signUp]')
        await pg.wait_for_selector('#pf_ign')
        await pg.fill('#pf_ign',ign); await pg.fill('#pf_uid',uidv); await pg.click('[data-a=saveProfile]')
    else:
        await pg.wait_for_selector('[data-m=pinNew]'); await pg.click('[data-m=pinNew]')
        await pg.fill('#lg_ign',ign); await pg.fill('#lg_uid',uidv); await pg.fill('#lg_pin','1234'); await pg.fill('#lg_pin2','1234'); await pg.click('[data-a=pinRegister]')
    await pg.wait_for_selector('.hero',timeout=15000)
    return pg
async def toast(pg):
    try:
        for i in range(100):
            if not await pg.evaluate('window.__busy'): break
            await pg.wait_for_timeout(100)
        el=await pg.wait_for_selector('.toast >> nth=-1',timeout=6000); txt=await el.inner_text()
        await pg.evaluate("document.querySelectorAll('.toast').forEach(e=>e.remove())")
        return txt
    except Exception as e: return 'NO TOAST'
ADMIN_SEL={'[data-go=players]','[data-go=settings]','[data-go=social]','[data-go=growth]','[data-go=amatches]','[data-go=atourneys]'}
async def nav(pg,sel):
    if await pg.is_visible('.modal-bg'):
        await pg.evaluate("document.getElementById('layer').innerHTML=''")
    if sel in ADMIN_SEL and not await pg.is_visible('#anav '+sel):
        await pg.click('.tabs [data-go=dash]'); await pg.wait_for_selector('#anav')
    if sel in ADMIN_SEL: sel='#anav '+sel
    elif sel=='[data-go=dash]': sel='.tabs [data-go=dash]'
    await pg.click(sel)
async def closepromo(pg):
    try:
        await pg.wait_for_selector('#promoCap',timeout=8000)
    except Exception:
        return False
    await pg.evaluate("document.getElementById('layer').innerHTML=''")
    return True
GREQ=[]
ANA={'scope':False,'calls':[]}
async def analytics_api(route):
    rq=route.request; u=rq.url
    H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}
    if rq.method=='OPTIONS': return await route.fulfill(status=204,headers=H)
    ANA['calls'].append(u)
    if ANA['scope']=='off': return await route.fulfill(status=403,headers=H,content_type='application/json',body='{"error":{"message":"YouTube Analytics API has not been used in project 123 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/youtubeanalytics.googleapis.com"}}')
    if not ANA['scope']: return await route.fulfill(status=403,headers=H,content_type='application/json',body='{"error":{"message":"Request had insufficient authentication scopes."}}')
    from urllib.parse import unquote; uu=unquote(u)
    if 'dimensions=insightTrafficSourceType' in uu: rows=[['YT_SEARCH',700],['SUGGESTED',250],['BROWSE',50]]
    elif 'dimensions=insightTrafficSourceDetail' in uu and 'video==' in uu: rows=[['jit 1v4 clutch',400],['free fire cs',300]]
    elif 'dimensions=insightTrafficSourceDetail' in uu: rows=[['jit is live',500],['free fire 1 vs 4',320]]
    elif 'dimensions=video' in uu: rows=[['v1aaaaaaaaa',9000,62,3000],['v6aaaaaaaaa',100,18,20]]
    elif 'subscribersLost' in uu and 'dimensions' not in uu:
        import datetime as _d; sd=_d.date.fromisoformat(uu.split('startDate=')[1][:10]); days=(_d.date.today()-sd).days
        rows=[[1200,3000,15,2]] if days<=8 else [[2000,5000,20,4]]
    elif 'dimensions=day' in uu:
        import datetime as _d; base=_d.date.today(); rows=[[(base-_d.timedelta(days=k)).isoformat(), 900 if (base-_d.timedelta(days=k)).weekday()==5 else 100] for k in range(1,60)]
    else: rows=[]
    return await route.fulfill(status=200,headers=H,content_type='application/json',body=json.dumps({'rows':rows}))
async def google_api(route):
    rq=route.request; u=rq.url; m=rq.method
    H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PUT,OPTIONS','Access-Control-Expose-Headers':'Location'}
    if m=='OPTIONS': return await route.fulfill(status=204,headers=H)
    body=rq.post_data_buffer
    GREQ.append({'m':m,'u':u,'auth':rq.headers.get('authorization'),'ct':rq.headers.get('content-type'),'len':len(body) if body else 0,'json':(json.loads(body) if body and (rq.headers.get('content-type') or '').startswith('application/json') else None)})
    def J(d,status=200,extra=None): return route.fulfill(status=status,headers=dict(H,**(extra or {})),content_type='application/json',body=json.dumps(d))
    if '/youtube/v3/search' in u and 'type=channel' in u: CRS['n']+=1; return await J({'items':[{'id':{'channelId':x}} for x in ['UC1','c1','c2','c3','c4','c5','c6','c7']]})
    if '/youtube/v3/channels' in u and 'brandingSettings' in u:
        def ch(i,ti,de,sub,vids=60,hid=False): return {'id':i,'snippet':{'title':ti,'description':de,'thumbnails':{'default':{'url':'https://yt3.ggpht.com/'+i}}},'statistics':{'subscriberCount':str(sub),'videoCount':str(vids),'hiddenSubscriberCount':hid},'contentDetails':{'relatedPlaylists':{'uploads':'UU'+i}},'brandingSettings':{'channel':{'keywords':''}}}
        return await J({'items':[ch('c1','Riya Gaming','Free Fire girl gamer from Kolkata, বাংলা live',4200,120),ch('c2','Pooja FF','free fire female gamer hindi',8000,50),ch('c3','Rocky FF Hindi','Free Fire hindi gameplay',3000,80),
          ch('c4','Big Girl Gamer','free fire girl gamer',500000),ch('c5','Cooking Girl','recipes for girls',2000),ch('c6','Ananya Gamer Girl','फ्री फायर लाइव',1500),ch('c7','Hidden Girl FF','free fire girl',3000,60,True)]})
    if '/youtube/v3/playlistItems' in u and 'playlistId=UUc' in u:
        import time as _t; d=200 if 'UUc2' in u else 3
        return await J({'items':[{'contentDetails':{'videoId':'x','videoPublishedAt':_t.strftime('%Y-%m-%dT%H:%M:%SZ',_t.gmtime(_t.time()-d*86400))}}]})
    if '/youtube/v3/channels' in u: return await J({'items':[{'id':'UC1','snippet':{'title':'JIT IS LIVE','thumbnails':{'default':{'url':''}}},'contentDetails':{'relatedPlaylists':{'uploads':'UU1'}}}]})
    if '/drive/v3/files?q=' in u: return await J({'files':[]})
    if '/drive/v3/files?fields=id' in u and m=='POST': return await J({'id':'fold1'})
    if '/upload/drive/v3/files?uploadType=resumable' in u and m=='POST': return await J({},extra={'Location':'https://www.googleapis.com/upload/drive/v3/files?upload_id=drv1'})
    if '/upload/drive/v3/files?upload_id=drv1' in u: return await J({'id':'drvfile1','name':'reel.mp4'})
    if '/youtube/v3/captions?' in u: return await J({'items':[{'id':'capA','snippet':{'language':'hi','trackKind':'asr'}},{'id':'capB','snippet':{'language':'hi','trackKind':'standard'}}]})
    if '/youtube/v3/captions/capB' in u:
        return await route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*'},content_type='text/plain',body='1\n00:00:04,000 --> 00:00:06,500\nYouTube wala asli caption\n\n2\n00:00:07,000 --> 00:00:09,000\nlast zone mein clutch\n')
    if '/youtube/v3/playlistItems' in u and 'part=contentDetails' in u: return await J({'items':[{'contentDetails':{'videoId':x}} for x in ['v1aaaaaaaaa','v2aaaaaaaaa','v3aaaaaaaaa','v4aaaaaaaaa','v5aaaaaaaaa','v6aaaaaaaaa','v7newaaaaaa']]})
    if '/youtube/v3/videos' in u and 'part=snippet,statistics' in u:
        import time as _t; now=_t.time()
        def iso(d): return _t.strftime('%Y-%m-%dT%H:%M:%SZ',_t.gmtime(now-d*86400))
        return await J({'items':[{'id':'v%daaaaaaaaa'%i,'snippet':{'title':'Video %d'%i,'tags':['ff tag %d'%i],'publishedAt':iso(10),'thumbnails':{}},'statistics':{'viewCount':str(v)}} for i,v in [(1,9000),(2,1000),(3,1100),(4,900),(5,1000),(6,100)]]+[{'id':'v7newaaaaaa','snippet':{'title':'Brand new','publishedAt':iso(0.5),'thumbnails':{}},'statistics':{'viewCount':'50'}}]})
    if '/youtube/v3/playlistItems' in u: return await J({'items':[{'snippet':{'title':'My 1v4 clutch','resourceId':{'videoId':'dQw4w9WgXcQ'},'thumbnails':{}},'status':{'privacyStatus':'unlisted'}},{'snippet':{'title':'Old video','resourceId':{'videoId':'abcdefghijk'},'thumbnails':{}},'status':{'privacyStatus':'public'}}]})
    if '/upload/youtube/v3/thumbnails/set' in u: return await J({'items':[{'default':{}}]})
    if '/upload/youtube/v3/videos' in u and 'uploadType=resumable' in u and m=='POST': return await J({},extra={'Location':'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=ytup1'})
    if 'upload_id=ytup1' in u: return await J({'id':'newvid12345'})
    if '/youtube/v3/videos' in u and m=='GET': return await J({'items':[{'id':'dQw4w9WgXcQ','snippet':{'title':'old','categoryId':'20','defaultLanguage':'hi'},'status':{'privacyStatus':'unlisted','embeddable':True,'license':'youtube','publicStatsViewable':True,'selfDeclaredMadeForKids':False}}]})
    if '/youtube/v3/videos' in u and m=='PUT': return await J(GREQ[-1]['json'] or {})
    return await J({'error':{'message':'unknown'}},404)
async def settle(pg):
    await pg.wait_for_timeout(300); last=-1; quiet=0
    for i in range(80):
        n=await pg.evaluate("(window.__mockCalls||0)+((window.__mockPending||0)>0?1e7:0)+(window.__busy?1e6:0)")
        if n==last and n<1e6: quiet+=1
        else: quiet=0
        if quiet>=2: break
        last=n; await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(250)
def q1x(sql): return adminsql(sql)['data'].strip()
ERRS=[]
MREQ=[]; MST={'n':0}; CRS={'n':0}
DIRECT={'on':False,'got':0,'pieces':[],'pre':0}
async def gem_upload(route):
    rq=route.request; H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'x-goog-upload-offset,x-goog-upload-command,content-type','Access-Control-Allow-Methods':'POST,OPTIONS'}
    if not DIRECT['on']: await route.abort(); return
    if rq.method=='OPTIONS': DIRECT['pre']+=1; await route.fulfill(status=204,headers=H); return
    off=int(rq.headers.get('x-goog-upload-offset','-1')); body=rq.post_data_buffer or b''; cmd=rq.headers.get('x-goog-upload-command','')
    if off!=DIRECT['got']: await route.fulfill(status=400,headers=H,body='bad offset'); return
    DIRECT['got']+=len(body); DIRECT['pieces'].append([off,len(body),cmd])
    if 'finalize' in cmd: await route.fulfill(status=200,headers=H,content_type='application/json',body='{"file":{"name":"files/direct1","uri":"https://generativelanguage.googleapis.com/v1beta/files/direct1","mimeType":"video/mp4","state":"ACTIVE"}}')
    else: await route.fulfill(status=200,headers=H,body='')
async def graph_api(route):
    import json as _j, urllib.parse as up
    rq=route.request; u=rq.url; body=dict(up.parse_qsl(rq.post_data or '')) if rq.method=='POST' else {}
    MREQ.append({'m':rq.method,'u':u,'b':body}); H={'Access-Control-Allow-Origin':'*'}
    if '/me/accounts' in u: d={'data':[{'id':'1234567890','name':'JIT IS LIVE','access_token':'PAGETOK','instagram_business_account':{'id':'17841400000000','username':'jitislive'}}]}
    elif u.split('?')[0].endswith('/17841400000000/media') and rq.method=='GET': d={'data':[{'id':'igm1','caption':'Clutch reel #ff','media_product_type':'REELS','timestamp':'2026-11-20T10:00:00+0000','permalink':'https://www.instagram.com/reel/AAA/','like_count':120,'comments_count':9},{'id':'igm2','caption':'Booyah','media_product_type':'REELS','timestamp':'2026-11-21T10:00:00+0000','permalink':'https://www.instagram.com/reel/BBB/','like_count':40,'comments_count':2}]}
    elif '/igm1/insights' in u or '/igm2/insights' in u: d={'data':[{'name':'views','values':[{'value':5400 if 'igm1' in u else 800}]},{'name':'reach','values':[{'value':3100}]}]}
    elif '/1234567890/video_reels' in u and rq.method=='GET': d={'data':[{'id':'fbv1','description':'FB clutch reel','created_time':'2026-11-22T10:00:00+0000','permalink_url':'/reel/fbv1'}]}
    elif '/fbv1/video_insights' in u: d={'data':[{'name':'blue_reels_play_count','values':[{'value':2222}]}]}
    elif u.split('?')[0].endswith('/17841400000000/media'): d={'id':'cont1'}
    elif '/cont1?' in u: MST['n']+=1; d={'status_code':'FINISHED' if MST['n']>1 else 'IN_PROGRESS'}
    elif '/media_publish' in u: d={'id':'igmedia1'}
    elif '/igmedia1?' in u: d={'permalink':'https://www.instagram.com/reel/ABC123/'}
    else: d={'error':{'message':'unknown '+u}}
    await route.fulfill(status=200,headers=H,content_type='application/json',body=_j.dumps(d))
async def main():
  errs=ERRS
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    A=await newuser(b,'admin@x.com','BossAdmin','1000000001',errs)
    await A.screenshot(path=SH+'o1_player_home.png')
    adminsql("update public.profiles set role='admin' where ign='BossAdmin';")
    await nav(A,'[data-go=profile]'); await A.click('[data-a=sync]'); await A.wait_for_timeout(800)
    await A.click('[data-role=admin]'); await A.wait_for_selector('text=Dashboard')
    print('admin view ok')
    # create solo match
    await nav(A,'[data-go=amatches]'); await A.click('[data-a=newMatch]')
    await A.fill('#nm_t','Night Solo Rush'); await A.select_option('#nm_mode','solo'); await A.fill('#nm_slots','10')
    await A.click('[data-a=createMatch]'); print('create match:',await toast(A))
    await A.wait_for_selector('#promoCap',timeout=10000)
    cap=await A.input_value('#promoCap'); print('auto promo after match:', 'NEW MATCH ALERT' in cap and 'Night Solo Rush' in cap and '#FreeFire' in cap)
    await A.click('[data-a=promoTab][data-v=wa]'); print('whatsapp caption:', (await A.input_value('#promoCap')).splitlines()[0])
    await A.click('[data-a=promoFmt][data-v=story]'); dims=await A.evaluate("new Promise(r=>{var i=new Image();i.onload=()=>r(i.width+'x'+i.height);i.src=document.getElementById('promoImg').src})"); print('story image:',dims)
    # ---- AI posters: full Gemini poster first, own 3D poster when there is no billing ----
    import base64 as _b64
    async def saveimg(pg,name):
        u=await pg.get_attribute('#promoImg','src'); open(SH+name,'wb').write(_b64.b64decode(u.split(',')[1]))
    async def idle(pg): await pg.wait_for_function("document.querySelector('.modal') && !/⏳/.test(document.querySelector('.modal').innerText)",timeout=20000); await pg.wait_for_timeout(200)
    fc="(t)=>(window.__fnCalls||[]).filter(c=>c.a===t).length"
    await idle(A); txt=await A.inner_text('.modal'); print('full AI poster shown:', 'Made fully by AI' in txt, '| poster calls:', await A.evaluate(fc,'poster'), '| fmt sent:', await A.evaluate("(window.__fnCalls.filter(c=>c.a==='poster').pop()||{body:{}}).body.fmt"))
    words=await A.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='poster').pop()||{body:{}}).body.text)"); print('exact words sent:', words[:160])
    await saveimg(A,'h_full_story.jpg'); await A.click('[data-a=promoFmt][data-v=post]'); await idle(A); print('new fmt → new poster:', await A.evaluate(fc,'poster'), await A.evaluate("(window.__fnCalls.filter(c=>c.a==='poster').pop()||{body:{}}).body.fmt"))
    await A.click('[data-a=promoStyle]'); await idle(A); print('new style → new poster:', await A.evaluate(fc,'poster'))
    await A.evaluate("window.__noBill=1"); await A.click('[data-a=promoStyle]'); await idle(A)
    txt=await A.inner_text('.modal'); print('no free left → own 3D poster:', 'Made fully by AI' not in txt, '| bg calls:', await A.evaluate(fc,'bg')); await saveimg(A,'h_post1.jpg')
    await A.click('[data-a=promoStyle]'); await idle(A); await saveimg(A,'h_post2.jpg'); print('after no billing, no more poster calls:', await A.evaluate(fc,'poster'), '| bg calls:', await A.evaluate(fc,'bg'))
    print('pool saved:', adminsql("select jsonb_array_length(coalesce(config->'bgPool','[]'::jsonb)) from public.app_settings;")['data'].strip())
    await A.click('[data-a=promoFmt][data-v=square]'); await A.wait_for_timeout(300); await saveimg(A,'h_square.jpg')
    await A.click('[data-a=promoMode][data-v=classic]'); print('classic mode label:', (await A.inner_text('.modal')).count('⏳')==0)
    await A.click('[data-a=promoMode][data-v=ai]'); await idle(A)
    async with A.expect_download() as dlp:
        await A.click('[data-a=promoShareImg]')
    print('promo image file:',(await dlp.value).suggested_filename)
    await A.screenshot(path=SH+'p1_promo.png',full_page=True)
    await closepromo(A)
    await A.wait_for_selector('text=Night Solo Rush')
    await A.click('text=Night Solo Rush'); await A.click('[data-a=room]'); await A.fill('#rm_id','5566123'); await A.fill('#rm_pass','fire'); await A.click('[data-a=saveRoom]')
    print('room:',await toast(A))
    # squad match
    await A.click('[data-a=newMatch]'); await A.fill('#nm_t','Squad Clash'); await A.select_option('#nm_mode','squad'); await A.click('[data-a=createMatch]'); print('squad create:',await toast(A)); await closepromo(A); await A.wait_for_timeout(500); print('LAYER:',(await A.inner_text('#layer'))[:300])
    # announcement + template
    await nav(A,'[data-go=social]'); await A.fill('#annTxt','Welcome to ArenaBoard online!'); await A.click('[data-a=postAnn]'); await toast(A)
    await nav(A,'[data-go=amatches]'); await A.click('[data-amt=tpl]'); await A.click('[data-a=newTpl]'); await A.fill('#tp_t','Daily 9PM'); await A.click('[data-a=createTpl]')
    print('template:',await toast(A))
    print('db matches:',adminsql("select count(*) from public.matches;")['data'],'tpl matches:',adminsql("select count(*) from public.matches where tpl_key is not null;")['data'])
    # players
    Bp=await newuser(b,'b@x.com','RageX','2000000002',errs)
    Cp=await newuser(b,'c@x.com','NightOwl','3000000003',errs)
    Dp=await newuser(b,'d@x.com','Zyro','4000000004',errs)
    Ep=await newuser(b,'e@x.com','Hexa','5000000005',errs)
    print('dup uid test:'); F=await b.new_context(); await F.route('**/supabase-js@2/**',lambda r: r.fulfill(body=MOCK,content_type='application/javascript'))
    for pg in (Bp,Cp):
        await nav(pg,'[data-go=matches]'); await pg.click('text=Night Solo Rush'); await pg.click('[data-a=join]'); print('join:',await toast(pg))
    await Bp.click('[data-a=mclose]') if await Bp.is_visible('[data-a=mclose]') else None
    await Bp.click('text=Night Solo Rush')
    print('B room before reveal shows lock:', 'appears here' in await Bp.inner_text('.modal'))
    adminsql("update public.matches set start_at=now()+interval '5 minutes' where title='Night Solo Rush';")
    await Bp.click('[data-a=mclose]'); await nav(Bp,'[data-go=profile]'); await Bp.click('[data-a=sync]'); await Bp.wait_for_timeout(800)
    await nav(Bp,'[data-go=home]')
    print('B sees room after reveal:', '5566123' in await Bp.inner_text('#app'))
    print('D (not joined) sees room:', '5566123' in await Dp.inner_text('#app'))
    await Bp.screenshot(path=SH+'o2_room.png',full_page=True)
    # team
    await nav(Cp,'[data-go=profile]'); await Cp.click('[data-a=createTeam]'); await Cp.fill('#tm_n','Bengal Wolves'); await Cp.fill('#tm_t','BWL'); await Cp.click('[data-a=doCreateTeam]'); await toast(Cp)
    code=(await Cp.inner_text('b.mono')).strip(); print('team code',code)
    for pg in (Dp,Ep,Bp):
        await nav(pg,'[data-go=profile]'); await pg.click('[data-a=joinTeam]'); await pg.fill('#tm_code',code.lower()); await pg.click('[data-a=doJoinTeam]'); print('join team:',await toast(pg))
    await nav(Dp,'[data-go=matches]'); await Dp.click('text=Squad Clash')
    print('non-captain join disabled:', await Dp.is_disabled('[data-a=join]'))
    await nav(Cp,'[data-go=profile]'); await Cp.click('[data-a=sync]'); await Cp.wait_for_timeout(500)
    await nav(Cp,'[data-go=matches]'); await Cp.click('text=Squad Clash'); await Cp.click('[data-a=join]'); print('captain squad join:',await toast(Cp))
    # results for solo match via paste
    adminsql("update public.matches set start_at=now()-interval '1 minute' where title='Night Solo Rush';")
    await nav(A,'[data-go=dash]'); await nav(A,'[data-go=amatches]'); await A.click('[data-amt=list]'); await A.click('[data-mf=all]')
    await A.click('text=Night Solo Rush'); await A.click('[data-a=results]'); await A.wait_for_selector('#ocrText')
    await A.fill('#ocrText','#1 NightOwI 9\n#2 RageX 3'); await A.click('[data-a=parseText]'); await toast(A)
    await A.click('[data-a=publish]'); print('publish:',await toast(A))
    print('results in db:',adminsql("select string_agg(r.pos||':'||r.kills||':'||r.pts, ' ' order by r.pos) from public.results r join public.matches m on m.id=r.match_id where m.title='Night Solo Rush';")['data'])
    await A.screenshot(path=SH+'o3_results.png',full_page=True)
    # report & ban
    await nav(Bp,'[data-go=profile]'); await Bp.click('[data-a=sync]'); await Bp.wait_for_timeout(500)
    await nav(Bp,'[data-go=matches]'); await Bp.click('[data-mf=completed]'); await Bp.click('text=Night Solo Rush'); await Bp.click('[data-a=report]')
    await Bp.fill('#rp_e','https://youtu.be/abc'); await Bp.click('[data-a=sendReport]'); print('report:',await toast(Bp))
    await A.click('[data-a=mclose]') if await A.is_visible('.modal') else None
    await nav(A,'[data-go=settings]'); await A.click('[data-a=sync]'); await A.wait_for_timeout(500)
    await nav(A,'[data-go=players]'); await A.screenshot(path=SH+'o4_players.png',full_page=True)
    await A.click('[data-rep=warn]'); print('warn:',await toast(A))
    print('NightOwl warns/trust:',adminsql("select warns||'/'||trust from public.profiles where ign='NightOwl';")['data'])
    # tournament
    await nav(A,'[data-go=atourneys]'); await A.click('[data-a=newT]'); await A.fill('#nt_name','Bengal Cup'); await A.select_option('#nt_mode','solo')
    await A.fill('#nt_q','1'); await A.fill('#nt_qn','2'); await A.fill('#nt_f','1'); await A.click('[data-a=createT]'); print('tourney:',await toast(A)); await A.wait_for_selector('#promoCap'); print('auto promo after tournament:', 'TOURNAMENT ANNOUNCEMENT' in await A.input_value('#promoCap')); await closepromo(A)
    for pg in (Bp,Dp,Ep):
        await nav(pg,'[data-go=profile]'); await pg.click('[data-a=sync]'); await pg.wait_for_timeout(400)
        await settle(pg)
        for _try in range(3):
            await pg.evaluate("document.querySelectorAll('.toast').forEach(e=>e.remove())")
            await nav(pg,'[data-go=tourneys]'); await pg.click('text=Bengal Cup'); await pg.click('[data-a=treg]'); tg=await toast(pg)
            if 'booked' in tg.lower() or 'already' in tg.lower(): break
            await pg.click('[data-a=mclose]') if await pg.is_visible('.modal') else None; await pg.wait_for_timeout(800)
        print('treg:',tg)
    adminsql("update public.matches set start_at=now()-interval '1 minute' where tournament_id is not null;")
    await A.click('[data-a=mclose]') if await A.is_visible('.modal') else None
    await nav(A,'[data-go=settings]'); await A.click('[data-a=sync]'); await A.wait_for_timeout(600)
    await nav(A,'[data-go=atourneys]'); await A.click('text=Bengal Cup'); await A.click('.modal [data-om]'); await A.click('[data-a=results]'); await A.wait_for_selector('#ocrText')
    await A.fill('#ocrText','1 Zyro 6\n2 Hexa 2\n3 RageX 1'); await A.click('[data-a=parseText]'); await toast(A); await A.click('[data-a=publish]'); print('q publish:',await toast(A))
    await nav(A,'[data-go=atourneys]'); await A.click('text=Bengal Cup'); await A.click('[data-a=advance]'); print('advance:',await toast(A))
    print('finals entries:',adminsql("select count(*) from public.match_entries e join public.matches m on m.id=e.match_id where m.title like '%Finals%';")['data'])
    adminsql("update public.matches set start_at=now()-interval '1 minute' where title like '%Finals%';")
    await nav(A,'[data-go=settings]'); await A.click('[data-a=sync]'); await A.wait_for_timeout(600)
    await nav(A,'[data-go=atourneys]'); await A.click('text=Bengal Cup'); 
    fin=await A.query_selector_all('.modal [data-om]'); await fin[-1].click(); await A.click('[data-a=results]'); await A.wait_for_selector('#ocrText')
    await A.fill('#ocrText','1 Hexa 4\n2 Zyro 3'); await A.click('[data-a=parseText]'); await toast(A); await A.click('[data-a=publish]'); await toast(A)
    await nav(A,'[data-go=atourneys]'); await A.click('text=Bengal Cup')
    try: await A.wait_for_selector('.modal:has-text("Champion")',timeout=6000)
    except Exception: pass
    txt=await A.inner_text('.modal'); print('champion:', 'Champion' in txt and 'Hexa' in txt.split('Champion')[1][:40])
    await A.screenshot(path=SH+'o5_tourney.png',full_page=True)
    # leaderboard as player
    await nav(Ep,'[data-go=profile]'); await Ep.click('[data-a=sync]'); await Ep.wait_for_timeout(500); await nav(Ep,'[data-go=board]')
    await Ep.screenshot(path=SH+'o6_board.png',full_page=True)
    # player cannot see admin toggle
    await nav(Ep,'[data-go=profile]'); print('player has admin toggle:', await Ep.is_visible('[data-role=admin]'))
    # logout / login
    await toast(Ep); await Ep.click('[data-a=logout]'); await Ep.wait_for_selector('#lg_uid'); await Ep.fill('#lg_uid','5000000005'); await Ep.fill('#lg_pin','9876'); await Ep.click('[data-a=pinLogin]'); print('bad login:',await toast(Ep))
    await Ep.fill('#lg_pin','1234'); await Ep.click('[data-a=pinLogin]'); await Ep.wait_for_selector('.hero'); print('relogin ok')

    # ---- UID + PIN login checks ----
    X=await ctxpage(b,errs,'dup'); await X.wait_for_selector('[data-m=pinNew]'); await X.click('[data-m=pinNew]')
    await X.fill('#lg_ign','Faker'); await X.fill('#lg_uid','2000000002'); await X.fill('#lg_pin','1111'); await X.fill('#lg_pin2','1111'); await X.click('[data-a=pinRegister]')
    print('dup UID register:',await toast(X))
    await X.click('[data-m=pin]'); await X.fill('#lg_uid','2000000002'); await X.fill('#lg_pin','0000'); await X.click('[data-a=pinLogin]'); print('wrong PIN:',await toast(X))
    await X.fill('#lg_pin','1234'); await X.click('[data-a=pinLogin]'); await X.wait_for_selector('.hero'); print('right PIN login as:', (await X.inner_text('h1')).strip())
    await nav(X,'[data-go=profile]'); print('UID field locked:', await X.get_attribute('#pf_uid','readonly') is not None)
    await X.click('[data-a=changePin]'); await X.fill('#cp1','5678'); await X.fill('#cp2','5678'); await X.click('[data-a=doChangePin]'); print('change PIN:',await toast(X))
    await X.click('[data-a=logout]'); await X.wait_for_selector('#lg_uid'); print('after logout shows player login: True')
    await X.fill('#lg_uid','2000000002'); await X.fill('#lg_pin','1234'); await X.click('[data-a=pinLogin]'); print('old PIN:',await toast(X))
    await X.fill('#lg_pin','5678'); await X.click('[data-a=pinLogin]'); await X.wait_for_selector('.hero'); print('new PIN login ok')
    await nav(A,'[data-go=players]'); 
    rid=adminsql("select id from public.profiles where game_uid='2000000002';")['data'].strip()
    await A.click('[data-a=resetPin][data-id="%s"]'%rid); await A.fill('#rpn','9999'); await A.click('[data-a=doResetPin]'); print('admin reset PIN:',await toast(A))
    await nav(X,'[data-go=profile]'); await X.click('[data-a=logout]'); await X.wait_for_selector('#lg_uid')
    await X.fill('#lg_uid','2000000002'); await X.fill('#lg_pin','9999'); await X.click('[data-a=pinLogin]'); await X.wait_for_selector('.hero'); print('login with admin-reset PIN ok')
    await X.screenshot(path=SH+'o7_after_reset.png')
    L=await ctxpage(b,errs,'login'); await L.wait_for_selector('#lg_uid'); await L.screenshot(path=SH+'o0_login.png')
    await L.click('[data-m=pinNew]'); await L.screenshot(path=SH+'o0_register.png')

    # ---- admin settings panel ----
    await nav(A,'[data-go=settings]'); await A.screenshot(path=SH+'o8_settings_top.png',full_page=True)
    await A.fill('#cf_name','Bengal Arena'); await A.fill('#cf_rules','1. No hacks\n2. Join on time'); await A.fill('#cf_wa','https://chat.whatsapp.com/abc123')
    await A.fill('#cf_kill','2'); await A.fill('#cf_sq','16'); await A.uncheck('#cf_reg'); await A.fill('#cf_kf','12')
    await A.click('[data-a=saveSettings]'); print('save settings:',await toast(A))
    print('db config:',adminsql("select config->>'name'||'|'||(config->>'regOpen')||'|'||(config->>'defKill')||'|'||(config->>'slotsSquad') from public.app_settings;")['data'])
    print('admin header brand:', 'BENGAL ARENA' in await A.inner_text('#app'))
    await nav(X,'[data-go=profile]'); await X.click('[data-a=sync]'); await X.wait_for_timeout(700); await nav(X,'[data-go=home]')
    hx=await X.inner_text('#app'); print('player sees brand + WhatsApp + rules:', 'BENGAL ARENA' in hx, 'Join WhatsApp group' in hx, 'Rules' in hx)
    await X.screenshot(path=SH+'o9_player_branding.png',full_page=True)
    N=await ctxpage(b,errs,'newbie'); await N.wait_for_selector('[data-m=pinNew]'); await N.click('[data-m=pinNew]')
    await N.fill('#lg_ign','Newbie'); await N.fill('#lg_uid','7000000007'); await N.fill('#lg_pin','1234'); await N.fill('#lg_pin2','1234'); await N.click('[data-a=pinRegister]')
    print('register while closed:',await toast(N))
    await A.check('#cf_reg'); await A.click('[data-a=saveSettings]'); await toast(A)
    N2=await ctxpage(b,errs,'newbie2'); await N2.wait_for_selector('[data-m=pinNew]'); await N2.click('[data-m=pinNew]')
    await N2.fill('#lg_ign','Newbie2'); await N2.fill('#lg_uid','7000000008'); await N2.fill('#lg_pin','1234'); await N2.fill('#lg_pin2','1234'); await N2.click('[data-a=pinRegister]')
    await N2.wait_for_selector('.hero',timeout=15000); print('register after reopening: ok')
    await nav(A,'[data-go=settings]')
    hid=adminsql("select id from public.profiles where ign='Hexa';")['data'].strip()
    await A.select_option('#ad_pick',hid); await A.click('[data-a=makeAdmin]'); await A.click('#yesBtn'); print('make admin:',await toast(A))
    print('Hexa role:',adminsql("select role from public.profiles where ign='Hexa';")['data'].strip())
    await A.click('[data-a=setRole][data-id="%s"]'%hid); await A.click('#yesBtn'); await toast(A)
    print('Hexa role after remove:',adminsql("select role from public.profiles where ign='Hexa';")['data'].strip())
    async with A.expect_download() as dl:
        await A.click('[data-a=exp][data-k=board]')
    d=await dl.value; path=await d.path(); txt=open(path,encoding='utf-8-sig').read()
    print('download:',d.suggested_filename,'| header:',txt.splitlines()[0][:60],'| rows:',len(txt.splitlines())-1)
    await A.click('[data-a=mclose]')
    async with A.expect_download() as dl2:
        await A.click('[data-a=exp][data-k=results]')
    d2=await dl2.value; print('results csv lines:',len(open(await d2.path(),encoding='utf-8-sig').read().splitlines())); await A.click('[data-a=mclose]')
    await nav(A,'[data-go=amatches]'); await A.click('[data-amt=list]'); await A.click('[data-a=newMatch]'); await A.select_option('#nm_mode','squad'); await A.wait_for_timeout(200)
    print('new match defaults kill/pp:', await A.input_value('#nm_kp'), await A.input_value('#nm_pp'))
    await A.fill('#nm_t','To cancel'); await A.click('[data-a=createMatch]'); await toast(A); await closepromo(A)
    print('squad slots default:',adminsql("select slots||'/'||kill_pts from public.matches where title='To cancel';")['data'].strip())
    adminsql("update public.matches set status='cancelled' where title='To cancel';")
    await nav(A,'[data-go=settings]'); await A.click('[data-a=sync]'); await A.wait_for_timeout(700)
    await A.click('[data-a=delCancelled]'); await A.click('#yesBtn'); print('cleanup:',await toast(A))
    print('cancelled left:',adminsql("select count(*) from public.matches where status='cancelled';")['data'].strip())
    await A.screenshot(path=SH+'o10_settings_full.png',full_page=True)

    # ---- social ----
    await nav(A,'[data-go=settings]'); await A.fill('#cf_yt','https://youtube.com/@bengalarena'); await A.fill('#cf_ig','https://instagram.com/bengalarena')
    await A.fill('#cf_vid','not a video'); await A.click('[data-a=saveSettings]'); print('bad video link:',await toast(A))
    await A.fill('#cf_vid','https://youtu.be/dQw4w9WgXcQ'); await A.click('[data-a=saveSettings]'); print('save socials:',await toast(A))
    await nav(X,'[data-go=profile]'); await X.click('[data-a=sync]'); await X.wait_for_timeout(700); await nav(X,'[data-go=home]')
    ifr=await X.get_attribute('iframe','src'); print('player embed:',ifr)
    links=await X.eval_on_selector_all('a[target=_blank]','els=>els.map(e=>e.href)'); print('player links:',sorted(set(links)))
    await X.screenshot(path=SH+'o11_social.png',full_page=True)

    # ---- admin email account uses UID, then same person registers PIN account with same UID ----
    Z=await ctxpage(b,errs,'samePerson'); await Z.wait_for_selector('[data-m=pinNew]'); await Z.click('[data-m=pinNew]')
    await Z.fill('#lg_ign','jit is live'); await Z.fill('#lg_uid','1000000001'); await Z.fill('#lg_pin','1234'); await Z.fill('#lg_pin2','1234'); await Z.click('[data-a=pinRegister]')
    await Z.wait_for_selector('.hero',timeout=15000); print('PIN player with admin UID: home ok ->',(await Z.inner_text('h1')).strip())
    print('profiles with UID 1000000001:',adminsql("select string_agg(ign||'/'||role, ', ') from public.profiles where game_uid='1000000001';")['data'].strip())
    Y=await ctxpage(b,errs,'copycat'); await Y.wait_for_selector('[data-m=pinNew]'); await Y.click('[data-m=pinNew]')
    await Y.fill('#lg_ign','copycat'); await Y.fill('#lg_uid','3000000003'); await Y.fill('#lg_pin','1234'); await Y.fill('#lg_pin2','1234'); await Y.click('[data-a=pinRegister]')
    print('copy a player UID:',await toast(Y))

    # ================= CRAZY features =================
    async def sync(pg):
        tab='[data-go=settings]' if await pg.is_visible('#anav') else '[data-go=profile]'
        await nav(pg,tab); await pg.click('[data-a=sync]'); await settle(pg)
    # check-in + avatar + share card (player X = RageX)
    await nav(X,'[data-go=home]'); await X.click('[data-a=checkin]'); print('checkin:',await toast(X))
    print('checkin button now:', (await X.inner_text('[data-a=checkin]')).strip())
    await nav(X,'[data-go=profile]'); await X.click('[data-a=setAvatar][data-v="🐯"]'); await toast(X)
    print('avatar in db:',adminsql("select avatar from public.profiles where ign='RageX';")['data'].strip())
    async with X.expect_download() as dl3:
        await X.click('[data-a=shareCard]')
    print('player card:',(await dl3.value).suggested_filename); await X.click('[data-a=mclose]')
    await nav(X,'[data-go=home]'); hx=await X.inner_text('#app'); print('home has level+missions:', 'Level' in hx, 'Weekly missions' in hx)
    await X.screenshot(path=SH+'c1_home.png',full_page=True)
    # MVP vote on completed solo match (RageX & NightOwl played)
    await nav(X,'[data-go=matches]'); await X.click('[data-mf=completed]'); await X.click('text=Night Solo Rush')
    await X.click('[data-a=voteMvp]'); print('mvp vote:',await toast(X))
    print('MVP shown:', 'MVP' in await X.inner_text('.modal'))
    async with X.expect_download() as dl4:
        await X.click('[data-a=poster]')
    print('poster:',(await dl4.value).suggested_filename); await X.click('[data-a=mclose]')
    # live standings: admin saves live for Squad Clash, captain Cp sees it
    adminsql("update public.matches set start_at=now()-interval '2 minutes' where title='Squad Clash';")
    await sync(A); await nav(A,'[data-go=amatches]'); await A.click('[data-amt=list]'); await A.click('[data-mf=all]'); await A.click('text=Squad Clash'); await A.click('[data-a=results]'); await A.wait_for_selector('.rpos')
    await A.fill('.rpos >> nth=0','1'); await A.click('[data-a=saveLive]'); print('save live:',await toast(A))
    await sync(Cp); await nav(Cp,'[data-go=matches]'); await Cp.click('[data-mf=all]'); await Cp.click('text=Squad Clash')
    print('player sees LIVE standings:', 'LIVE standings' in await Cp.inner_text('.modal'))
    # chat in Squad Clash
    await Cp.fill('#chatIn','gg all, room soon?'); await Cp.click('[data-a=chatSend]'); await Cp.wait_for_timeout(800)
    print('chat shows msg for sender:', 'gg all' in await Cp.inner_text('#chatBox'))
    await A.click('[data-a=mclose]') if await A.is_visible('.modal') else None
    await A.click('text=Squad Clash'); await A.wait_for_timeout(800); print('admin sees chat:', 'gg all' in await A.inner_text('#chatBox'))
    await A.click('[data-a=mclose]')
    await nav(N2,'[data-go=matches]'); await N2.click('[data-mf=all]'); await N2.click('text=Squad Clash'); print('outsider has no chat box:', not await N2.is_visible('#chatBox')); await N2.click('[data-a=mclose]')
    # team challenge: N2 makes team STM, NightOwl (captain BWL) challenges
    await nav(N2,'[data-go=profile]'); await N2.click('[data-a=createTeam]'); await N2.fill('#tm_n','Storm Squad'); await N2.fill('#tm_t','STM'); await N2.click('[data-a=doCreateTeam]'); await toast(N2)
    await sync(Cp); await nav(Cp,'[data-go=hub]'); await Cp.click('[data-a=newChallenge]'); await Cp.fill('#ch_msg','ready to lose?'); await Cp.click('[data-a=sendChallenge]'); print('challenge:',await toast(Cp))
    await sync(N2); await nav(N2,'[data-go=hub]'); print('N2 sees incoming:', 'challenged you' in await N2.inner_text('#app'))
    await N2.click('[data-a=chResp][data-ok="1"]'); print('accept:',await toast(N2))
    print('challenge match:',adminsql("select title||' slots='||slots||' entries='||(select count(*) from public.match_entries e where e.match_id=m.id) from public.matches m where challenge;")['data'].strip())
    await sync(Cp); await nav(Cp,'[data-go=matches]'); await Cp.click('[data-mf=upcoming]'); await Cp.click('text=BWL vs STM'); await Cp.click('[data-a=capRoom]'); await Cp.fill('#cr_id','445566'); await Cp.fill('#cr_pw','gg'); await Cp.click('[data-a=doCapRoom]'); print('captain room:',await toast(Cp))
    # clips
    await nav(X,'[data-go=hub]'); await X.fill('#clip_url','https://youtu.be/dQw4w9WgXcQ'); await X.fill('#clip_title','1v4 clutch'); await X.click('[data-a=postClip]'); print('clip:',await toast(X))
    await X.fill('#clip_url','https://evil.com/x'); await X.click('[data-a=postClip]'); print('bad clip:',await toast(X))
    await sync(A); await nav(A,'[data-go=dash]'); await A.click('[data-a=clipSet][data-s=approved]'); print('approve clip:',await toast(A))
    await sync(Ep); await nav(Ep,'[data-go=hub]'); await Ep.click('[data-a=likeClip]'); await toast(Ep); print('likes:', (await Ep.inner_text('[data-a=likeClip]')).strip())
    await Ep.screenshot(path=SH+'c2_hub.png',full_page=True)
    # bracket
    await nav(A,'[data-go=atourneys]'); await A.click('text=Bengal Cup'); print('bracket crown:', '👑' in await A.inner_text('.modal'))
    await A.screenshot(path=SH+'c3_bracket.png'); await A.click('[data-a=mclose]')

    # ---- PWA installability ----
    pctx=await b.new_context(viewport={'width':400,'height':860})
    await pctx.route('**/supabase-js@2/**',lambda r: r.fulfill(body=MOCK,content_type='application/javascript'))
    PW=await pctx.new_page(); await PW.goto('http://127.0.0.1:8765/')
    reg=await PW.evaluate("navigator.serviceWorker.ready.then(r=>r.active?r.active.scriptURL:'none')")
    print('service worker active:',reg)
    man=await PW.evaluate("fetch(document.querySelector('link[rel=manifest]').href).then(r=>r.json()).then(j=>j.name+' | '+j.display+' | icons='+j.icons.length)")
    print('manifest:',man)
    icons=await PW.evaluate("Promise.all(['icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'].map(u=>fetch(u).then(r=>r.status)))")
    print('icons status:',icons)
    await nav(X,'[data-go=profile]'); print('install card:', 'Install app' in await X.inner_text('#app'))

    # ---- founder + invites ----
    await nav(X,'[data-go=profile]'); px=await X.inner_text('#app')
    print('X founder badge:', 'Founder #' in px, '| invite card:', 'Invite friends' in px)
    link=await X.inner_text('div.mono >> nth=0'); print('invite link:', link)
    F=await (await b.new_context(viewport={'width':400,'height':860},service_workers='block')).new_page()
    await F.context.route('**/supabase-js@2/**',lambda r: r.fulfill(body=MOCK,content_type='application/javascript'))
    await F.goto(link); await F.wait_for_selector('#lg_ign'); print('opens register + invited tag:', 'Invited by UID 2000000002' in await F.inner_text('#app'), '| url cleaned:', '?ref' not in F.url)
    await F.fill('#lg_ign','FriendOfRage'); await F.fill('#lg_uid','8000000008'); await F.fill('#lg_pin','1234'); await F.fill('#lg_pin2','1234'); await F.click('[data-a=pinRegister]'); await F.wait_for_selector('.cs-card',timeout=15000); await F.check('#cs_adult'); await F.check('#cs_read'); await F.click('[data-a=consentOk]'); await F.wait_for_selector('.hero',timeout=15000)
    print('invited_by in db:', adminsql("select (select ign from public.profiles i where i.id=p.invited_by) from public.profiles p where ign='FriendOfRage';")['data'].strip())
    await sync(X); await nav(X,'[data-go=profile]'); print('X invite counts:', [l for l in (await X.inner_text('#app')).splitlines() if 'joined' in l][:1])
    await nav(X,'[data-go=board]'); await X.click('[data-bt=recruiters]'); print('recruiters tab:', 'RageX' in await X.inner_text('#app'))
    await nav(A,'[data-go=settings]'); await A.fill('#cf_fl','3'); await A.click('[data-a=saveSettings]'); await toast(A)
    await sync(F); await nav(F,'[data-go=profile]'); print('late joiner not founder when limit=3:', 'Founder #' not in await F.inner_text('#app'))
    await X.screenshot(path=SH+'i1_board.png',full_page=True)

    # ---- promo studio on dashboard ----
    await nav(A,'[data-go=social]'); print('founder button hidden when full:', not await A.is_visible('[data-a=promo][data-k=founder]'))
    await nav(A,'[data-go=settings]'); await A.fill('#cf_fl','50'); await A.click('[data-a=saveSettings]'); await toast(A); await nav(A,'[data-go=social]')
    await A.click('[data-a=promo][data-k=founder]'); fc=await A.input_value('#promoCap'); print('founder post:', fc.splitlines()[0], '|', [l for l in fc.splitlines() if 'spots left' in l][:1])
    await A.screenshot(path=SH+'p3_founder.png',full_page=True); await closepromo(A); await A.click('[data-a=promo][data-k=weekly]'); print('weekly post:', (await A.input_value('#promoCap')).splitlines()[0]); await A.screenshot(path=SH+'p2_weekly.png',full_page=True); await closepromo(A)
    await A.click('[data-a=promo][data-k=results]'); print('results post:', (await A.input_value('#promoCap')).splitlines()[0]); await closepromo(A)

    # ---- smart suggestions ----
    await nav(A,'[data-go=social]'); chips=await A.eval_on_selector_all('#annSug [data-a=sug]','els=>els.map(e=>e.textContent)')
    print('announcement suggestions:', len(chips), '|', chips[0][:70])
    await A.click('#annSug [data-a=sug] >> nth=0'); print('chip fills box:', (await A.input_value('#annTxt'))==chips[0])
    await A.click('[data-a=sugMore][data-w=ann]'); chips2=await A.eval_on_selector_all('#annSug [data-a=sug]','els=>els.map(e=>e.textContent)'); print('more gives new ones:', chips2!=chips)
    await A.click('[data-a=postAnn]'); await toast(A)
    await nav(A,'[data-go=amatches]'); await A.click('[data-amt=list]'); await A.click('[data-a=newMatch]'); await A.wait_for_selector('#nmSug [data-a=sug]')
    print('name suggestions (squad):', await A.eval_on_selector_all('#nmSug [data-a=sug]','els=>els.map(e=>e.textContent)'))
    await A.select_option('#nm_mode','duo'); await A.wait_for_timeout(200)
    duo=await A.eval_on_selector_all('#nmSug [data-a=sug]','els=>els.map(e=>e.textContent)'); print('after switching to duo:', all('Duo' in x for x in duo), duo[0])
    await A.click('[data-a=createMatch]'); await toast(A)
    print('empty title used suggestion:', adminsql("select title from public.matches order by created_at desc limit 1;")['data'].strip())
    await closepromo(A)
    await nav(A,'[data-go=atourneys]'); await A.click('[data-a=newT]'); await A.wait_for_selector('#ntSug [data-a=sug]')
    print('tournament name suggestions:', await A.eval_on_selector_all('#ntSug [data-a=sug]','els=>els.map(e=>e.textContent)'))
    await A.screenshot(path=SH+'s1_tourney_sug.png'); await A.click('[data-a=mclose]')

    # ---- link preview tags ----
    import urllib.request as _u
    html=_u.urlopen('http://127.0.0.1:8765/').read().decode()
    print('og tags:', all(x in html for x in ['og:title','og:image','og:description','twitter:card']), '| title:', html.split('<title>')[1].split('</title>')[0])
    # ---- check-in + waitlist ----
    adminsql("insert into public.matches(title,mode,start_at,slots,season) values ('CI Test','solo',now()+interval '12 minutes',2,1);")
    for pg in (Ep,N2):
        await sync(pg); await nav(pg,'[data-go=matches]'); await pg.click('[data-mf=upcoming]'); await pg.click('text=CI Test'); await pg.click('[data-a=join]'); print('CI join:', await toast(pg))
    await sync(F); await nav(F,'[data-go=matches]'); await F.click('[data-mf=upcoming]'); await F.click('text=CI Test')
    if not await F.is_visible('[data-a=wlJoin]'):
        await F.evaluate("document.getElementById('layer').innerHTML=''"); await sync(F); await nav(F,'[data-go=matches]'); await F.click('[data-mf=upcoming]'); await F.click('text=CI Test'); await F.wait_for_timeout(500)
    print('full match shows waitlist button:', await F.is_visible('[data-a=wlJoin]'))
    await F.click('[data-a=wlJoin]'); print('join waitlist:', await toast(F)); print('waitlist position shown:', 'on the waitlist' in await F.inner_text('.modal'))
    await sync(Ep); await nav(Ep,'[data-go=home]'); print('home shows check-in button:', await Ep.is_visible('[data-a=mcheckin]'))
    await Ep.click('[data-a=mcheckin]'); print('check-in:', await toast(Ep)); await nav(Ep,'[data-go=home]'); print('checked-in badge:', "Checked in" in await Ep.inner_text('#app'))
    adminsql("update public.matches set start_at=now()+interval '4 minutes' where title='CI Test';")
    await sync(N2); await N2.wait_for_timeout(2500)
    print('after deadline entries:', adminsql("select string_agg(p.ign||':'||e.checked_in, ', ' order by p.ign) from public.match_entries e join public.profiles p on p.id=e.player_id join public.matches m on m.id=e.match_id where m.title='CI Test';")['data'].strip(), '| released:', adminsql("select released from public.matches where title='CI Test';")['data'].strip())
    await sync(F); await nav(F,'[data-go=home]'); print('promoted player sees ready:', 'Checked in' in await F.inner_text('#app'))
    await F.screenshot(path=SH+'w1_promoted.png',full_page=True)
    # ---- notifications ----
    await nav(X,'[data-go=home]'); print('push banner on home:', await X.is_visible('[data-a=pushOn]'))
    await X.click('[data-a=pushOn]'); print('turn on (headless, no permission):', await toast(X))
    await pctx.grant_permissions(['notifications'], origin='http://127.0.0.1:8765')
    cdp=await pctx.new_cdp_session(PW); regs={}
    cdp.on('ServiceWorker.workerRegistrationUpdated', lambda ev: [regs.__setitem__(r['scopeURL'], r['registrationId']) for r in ev['registrations']])
    await cdp.send('ServiceWorker.enable'); await PW.wait_for_timeout(800)
    rid=list(regs.values())[0] if regs else None
    await cdp.send('ServiceWorker.deliverPushMessage', {'origin':'http://127.0.0.1:8765','registrationId':rid,'data':'{"title":"🔑 Room ready: Night Clash","body":"Room ID shows in the app from 8:50 pm","url":"./#home"}'})
    await PW.wait_for_timeout(1200)
    notes=await PW.evaluate("navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.map(n=>n.title+' | '+n.body))")
    print('push shows phone notification:', notes)

    # ---- team switch + team invite link ----
    await nav(Z,'[data-go=profile]'); await Z.click('[data-a=createTeam]'); await Z.fill('#tm_n','Solo Kings'); await Z.fill('#tm_t','SLK'); await Z.click('[data-a=doCreateTeam]'); await toast(Z)
    await sync(N2); await nav(N2,'[data-go=profile]'); stm_code=(await N2.inner_text('b.mono')).strip(); tlink=await N2.inner_text('div.mono >> nth=1')
    print('team invite link:', tlink)
    await nav(Z,'[data-go=profile]'); await Z.click('[data-a=joinTeam]'); print('switch warning shown:', 'You will leave' in await Z.inner_text('.modal'))
    await Z.fill('#tm_code',stm_code); await Z.click('[data-a=doJoinTeam]'); print('switch team:', await toast(Z))
    print('old team deleted:', adminsql("select count(*) from public.teams where tag='SLK';")['data'].strip()=='0', '| Z now in:', adminsql("select t.tag from public.profiles p join public.teams t on t.id=p.team_id where p.ign='jit is live' and p.role='player';")['data'].strip())
    G=await (await b.new_context(viewport={'width':400,'height':860},service_workers='block')).new_page()
    await G.context.route('**/supabase-js@2/**',lambda r: r.fulfill(body=MOCK,content_type='application/javascript'))
    await G.goto(tlink); await G.wait_for_selector('[data-m=pinNew]'); await G.click('[data-m=pinNew]')
    await G.fill('#lg_ign','LinkJoiner'); await G.fill('#lg_uid','8800000088'); await G.fill('#lg_pin','1234'); await G.fill('#lg_pin2','1234'); await G.click('[data-a=pinRegister]')
    await G.wait_for_selector('.cs-card',timeout=15000); await G.check('#cs_adult'); await G.check('#cs_read'); await G.click('[data-a=consentOk]')
    await G.wait_for_selector('.modal',timeout=15000); print('join-team prompt after register:', 'Join the team with code' in await G.inner_text('.modal'))
    await G.click('[data-a=doJoinTeam]'); print('joined via link:', await toast(G))
    print('STM members:', adminsql("select string_agg(p.ign, ', ' order by p.ign) from public.profiles p join public.teams t on t.id=p.team_id where t.tag='STM';")['data'].strip())

    # ---- auto social posting ----
    await A.wait_for_timeout(1500)
    print('social rows by kind:', adminsql("select string_agg(kind||'='||n, ', ' order by kind) from (select kind, count(*) n from public.social_queue group by kind) x;")['data'].strip())
    print('banner uploads:', await A.evaluate("(window.__uploads||[]).map(u=>u.bucket+':'+u.type+':'+(u.size>20000)).slice(0,3).join(' ')"), 'count', await A.evaluate("(window.__uploads||[]).length"))
    print('caption sample ok:', adminsql("select bool_and(char_length(caption)>20 and short like '%http%' and image_url like 'https://test.local/storage/v1/object/public/banners/%' and status='queued') from public.social_queue;")['data'].strip())
    perr=await Z.evaluate("window.supabase.createClient().from('social_queue').insert({kind:'custom',image_url:'https://evil/x.png'}).then(r=>r.error&&r.error.message)")
    print('player blocked from social_queue:', bool(perr), perr)
    pread=await Z.evaluate("window.supabase.createClient().from('social_queue').select('*').then(r=>(r.data||[]).length)"); print('player sees social rows:', pread)
    aupd=await A.evaluate("window.supabase.createClient().from('social_queue').update({status:'done'}).eq('kind','match').then(r=>r.error&&r.error.message)"); print('admin cannot fake status:', bool(aupd))
    adminsql("insert into public.matches(id,title,mode,map,start_at,slots) values ('11111111-1111-1111-1111-111111111111','Reminder Test','solo','Bermuda',now()+interval '55 minutes',20);"
             "insert into public.social_queue(kind,ref_id,image_url,caption,short,link,created_at) values ('match','11111111-1111-1111-1111-111111111111','https://test.local/b.png','x','y','https://jit.example',now()-interval '2 hours');")
    print('reminders queued:', adminsql("select public.enqueue_reminders();")['data'].strip(), '| again:', adminsql("select public.enqueue_reminders();")['data'].strip())
    print('reminder text:', adminsql("select short from public.social_queue where kind='reminder';")['data'].strip()[:120])
    adminsql("update public.app_settings set config=config||'{\"socialRemind\":false}' where id=1; delete from public.social_queue where kind='reminder';")
    print('reminder off respected:', adminsql("select public.enqueue_reminders();")['data'].strip()=='0')
    await nav(A,'[data-go=social]'); await A.wait_for_selector('#socialLog .card',timeout=8000)
    print('admin social log rows:', await A.locator('#socialLog .card').count())
    await A.set_input_files('#soc_ref','/home/claude/online/site/icons/og-image.jpg'); print('style ref upload:', await toast(A), adminsql("select (config->>'posterRef') like '%/banners/ref/%' from public.app_settings;")['data'].strip())
    await A.uncheck('#soc_auto'); await A.click('[data-a=socSave]'); print('save social:', await toast(A))
    n0=int(adminsql("select count(*) from public.social_queue;")['data'].strip())
    await nav(A,'[data-go=amatches]'); await A.click('[data-a=newMatch]'); await A.fill('#nm_t','No Auto Match'); await A.click('[data-a=createMatch]'); await toast(A); await closepromo(A); await A.wait_for_timeout(1200)
    print('auto off -> no new row:', int(adminsql("select count(*) from public.social_queue;")['data'].strip())==n0)
    await nav(A,'[data-go=social]'); await A.click('[data-a=promo][data-k=match] >> nth=0'); await A.wait_for_selector('#promoCap'); await A.click('[data-a=promoAuto]'); print('manual auto-post:', await toast(A))
    print('manual row added:', int(adminsql("select count(*) from public.social_queue;")['data'].strip())==n0+1)
    await A.screenshot(path=SH+'o_social_promo.png')
    await nav(A,'[data-go=social]'); await A.wait_for_timeout(1500); await A.locator('#socialLog').scroll_into_view_if_needed(); await A.screenshot(path=SH+'o_social_log.png')

    # ================= HOST / LFG / NO-SHOW / BOUNTY / DISTRICT / CALENDAR / GROWTH =================
    def q1(sql): return adminsql(sql)['data'].strip()
    async def sbq(pg,js): return await pg.evaluate("(async()=>{const sb=window.supabase.createClient();"+js+"})()")
    adminsql("update public.app_settings set config=config||'{\"socialAuto\":false,\"ig\":\"https://instagram.com/jitislive\",\"wa\":\"https://chat.whatsapp.com/abc\",\"yt\":\"https://youtube.com/@jit\"}' where id=1;")
    H1=await newuser(b,'h1@x.com','HostHero','7100000071',errs)
    P1=await newuser(b,'p1@x.com','LoneWolf','7200000072',errs)
    # creators: Google / email login without a Free Fire UID (YouTube Studio only)
    CR=await ctxpage(b,errs,'creator'); await CR.wait_for_selector('[data-a=googleLogin]',timeout=10000)
    print('login screen: creator card + Google button:', await CR.locator('text=YouTube creator').count()>0, await CR.locator('[data-a=googleLogin]').count()==1)
    await CR.click('[data-a=googleLogin]'); await CR.wait_for_timeout(300); print('google login asked:', await CR.evaluate("JSON.stringify([window.__oauth.provider,window.__oauth.options.redirectTo])"))
    await CR.click('[data-m=in]'); await CR.fill('#au_email','creator@gmail.com'); await CR.click('[data-a=forgotPass]'); await CR.wait_for_timeout(300)
    print('forgot password:', await CR.evaluate("JSON.stringify(window.__reset)"))
    await CR.click('[data-a=authToggle]'); await CR.fill('#au_email','creator@gmail.com'); await CR.fill('#au_pass','secret123'); await CR.click('[data-a=signUp]')
    await CR.wait_for_selector('#pf_ign'); print('UID is optional here:', 'Leave the Free Fire UID empty' in await CR.inner_text('body'))
    await CR.fill('#pf_ign','Riya Creator'); await CR.click('[data-a=saveProfile]'); await CR.wait_for_timeout(1500)
    print('creator saved, no UID:', q1("select coalesce(game_uid,'NULL') from public.profiles where ign='Riya Creator';"), '| opens YouTube Studio:', await CR.evaluate("location.hash"), await CR.locator('.tabs [data-go=yt_reel]').count()>0)
    adminsql("insert into public.matches(id,title,mode,start_at,slots) values ('9c9c9c9c-0000-4000-8000-000000000001','Creator test','solo',now()+interval '2 days',50) on conflict do nothing;"); mid='9c9c9c9c-0000-4000-8000-000000000001'
    print('creator cannot join a match (database):', await sbq(CR,"return (await sb.rpc('join_match',{p_match:'"+str(mid)+"'})).error?.message||'joined'") if mid else 'no match')
    await CR.goto('http://127.0.0.1:8765/#profile'); await CR.wait_for_selector('[data-a=createTeam]',timeout=15000); await CR.click('[data-a=createTeam]'); print('team needs UID:', await toast(CR))
    adminsql("delete from public.matches where id='9c9c9c9c-0000-4000-8000-000000000001';")
    await CR.close()
    # host application
    await nav(H1,'[data-go=profile]'); await H1.click('[data-a=hostApply]'); await H1.wait_for_selector('#ha_ig')
    await H1.click('[data-a=hostSubmit]'); print('host apply w/o steps:', await toast(H1))
    for k in ['ig','wa']:
        await H1.evaluate("document.querySelector('[data-a=hostStep][data-k=%s]').removeAttribute('href')"%k); await H1.click('[data-a=hostStep][data-k=%s]'%k)
    await H1.fill('#ha_ig','@HostHero_FF'); await H1.fill('#ha_note','I run a squad group'); await H1.check('#ha_rules')
    await H1.screenshot(path=SH+'p_host_apply.png')
    await H1.click('[data-a=hostSubmit]'); print('host apply:', await toast(H1))
    print('app row:', q1("select ig||'/'||status||'/'||(steps->>'ig')||(steps->>'wa') from public.host_apps;"))
    print('not-host insert blocked:', bool(await sbq(H1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='HostHero');return (await sb.from('matches').insert({title:'x',mode:'solo',start_at:new Date(Date.now()+864e5).toISOString(),slots:10,host_id:me.id})).error?.message")))
    print('self-promote blocked:', bool(await sbq(H1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='HostHero');return (await sb.from('profiles').update({is_host:true}).eq('id',me.id)).error?.message")))
    await sync(A); await nav(A,'[data-go=growth]'); print('growth card:', 'New (7 days)' in await A.inner_text('#app'))
    await nav(A,'[data-go=players]'); await A.wait_for_selector('[data-a=hostAct][data-k=approve]')
    await A.locator('[data-a=hostAct][data-k=approve]').scroll_into_view_if_needed(); await A.screenshot(path=SH+'p_admin_hosts.png')
    await A.click('[data-a=hostAct][data-k=approve]'); print('approve host:', await toast(A)); print('is_host:', q1("select is_host from public.profiles where ign='HostHero';"))
    # host creates a match
    await sync(H1); await nav(H1,'[data-go=matches]'); print('host button:', 'Host a match' in await H1.inner_text('#app'))
    await H1.click('[data-a=newMatch]'); await H1.fill('#nm_t','Host Hero Solo Cup'); await H1.select_option('#nm_mode','solo'); await H1.click('[data-a=createMatch]'); print('host create:', await toast(H1)); await closepromo(H1)
    hm=q1("select id from public.matches where title='Host Hero Solo Cup';"); print('host_id set:', q1("select (host_id is not null) from public.matches where id='%s';"%hm))
    adminsql("insert into public.matches(title,mode,map,start_at,slots) values ('Admin Solo Open','solo','Bermuda',now()+interval '1 day',48);"); am=q1("select id from public.matches where title='Admin Solo Open';")
    await H1.click('[data-om="%s"]'%hm); await H1.wait_for_selector('[data-a=room]'); await H1.screenshot(path=SH+'p_host_match.png')
    await H1.click('[data-a=room]'); await H1.fill('#rm_id','5551234'); await H1.fill('#rm_pass','77'); await H1.click('[data-a=saveRoom]'); print('host set room:', await toast(H1))
    print('host sees room:', await sbq(H1,"return (await sb.from('match_rooms').select('*')).data.filter(r=>r.match_id==='%s').length"%hm), '| outsider sees:', await sbq(P1,"return (await sb.from('match_rooms').select('*')).data.filter(r=>r.match_id==='%s').length"%hm))
    await sbq(H1,"return (await sb.from('matches').update({title:'HACKED'}).eq('id','%s')).error"%am); print('host cannot edit admin match:', q1("select title from public.matches where id='%s';"%am)!='HACKED')
    for i in range(5):
        r=await sbq(H1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='HostHero');return (await sb.from('matches').insert({title:'Extra %d',mode:'solo',start_at:new Date(Date.now()+864e5).toISOString(),slots:10,host_id:me.id})).error?.message||'ok'"%i)
    print('6th hosted match blocked:', r!='ok')
    adminsql("delete from public.matches where title like 'Extra %';")
    # player joins, host marks no-show -> block
    await sync(P1); await nav(P1,'[data-go=matches]'); await P1.click('[data-om="%s"]'%hm); await P1.click('[data-a=join]'); print('P1 join host match:', await toast(P1))
    adminsql("update public.matches set start_at=now()-interval '20 minutes' where id='%s'; update public.app_settings set config=config||'{\"noShowLimit\":1}' where id=1;"%hm)
    await sync(H1); await nav(H1,'[data-go=matches]'); await H1.evaluate("document.querySelectorAll('[data-mf]').forEach(b=>{if(/live|all/i.test(b.dataset.mf))b.click()})"); await H1.wait_for_timeout(300)
    await H1.click('[data-om="%s"]'%hm); await H1.click('[data-a=noShow]'); await H1.check('.nsChk >> nth=0'); await H1.screenshot(path=SH+'p_noshow.png'); await H1.click('[data-a=noShowSave]'); print('mark no-show:', await toast(H1))
    print('P1 blocked:', q1("select (blocked_until>now())||'/'||noshows||'/'||trust from public.profiles where ign='LoneWolf';"))
    await sync(P1); await nav(P1,'[data-go=profile]'); print('blocked banner:', 'Joining blocked' in await P1.inner_text('#app'))
    jerr=await sbq(P1,"const m=(await sb.from('matches').select('*')).data.find(x=>x.id==='%s');return (await sb.rpc('join_match',{p_match:m.id})).error?.message"%am); print('blocked join msg:', jerr)
    # host publishes results only for own match
    eid=q1("select id from public.match_entries where match_id='%s' limit 1;"%hm)
    ok=await sbq(H1,"return (await sb.rpc('publish_results',{p_match:'%s',p_rows:[{entry_id:'%s',pos:1,kills:3,pts:15}],p_flags:[]})).error?.message||'ok'"%(hm,eid)); print('host publish own:', ok)
    bad=await sbq(H1,"return (await sb.rpc('publish_results',{p_match:'%s',p_rows:[],p_flags:[]})).error?.message||'ok'"%am); print('host publish other blocked:', bad!='ok')
    await sync(A); await nav(A,'[data-go=players]'); await A.click('[data-a=unblock]'); print('unblock:', await toast(A)); print('P1 unblocked:', q1("select blocked_until is null from public.profiles where ign='LoneWolf';"))
    # team finder
    await sync(P1); await nav(P1,'[data-go=hub]'); await P1.select_option('#lfg_role','sniper'); await P1.fill('#lfg_note','Active 9-11 PM'); await P1.click('[data-a=lfgSave]'); print('lfg post:', await toast(P1))
    await P1.wait_for_selector('#promoCap'); cap=await P1.input_value('#promoCap'); print('lfg share caption ok:', 'LOOKING FOR A TEAM' in cap and 'Sniper' in cap, '| style label:', '🎨' in await P1.inner_text('.modal')); await P1.screenshot(path=SH+'q_lfg_share.png')
    await P1.click('[data-a=promoTab][data-v=yt]'); print('fb tab link:', '?lfg=' in await P1.input_value('#promoCap'), '| tab label FB:', 'Facebook' in await P1.inner_text('.modal')); await closepromo(P1)
    print('role saved on profile:', q1("select play_role from public.profiles where ign='LoneWolf';"))
    await nav(H1,'[data-go=profile]'); await H1.click('[data-a=createTeam]'); await H1.fill('#tm_n','Host Squad'); await H1.fill('#tm_t','HSQ'); await H1.click('[data-a=doCreateTeam]'); await toast(H1)
    await sync(H1); await nav(H1,'[data-go=hub]'); await H1.wait_for_selector('[data-a=tInvite]'); await H1.screenshot(path=SH+'p_lfg.png')
    await H1.click('.card:has-text("LoneWolf") [data-a=tInvite]'); print('captain invite:', await toast(H1), '| to:', q1x("select p.ign from public.team_invites i join public.profiles p on p.id=i.player_id;"))
    print('outsider cannot invite for HSQ:', bool(await sbq(P1,"const t=(await sb.from('teams').select('*')).data.find(x=>x.tag==='HSQ');const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='RageX');return (await sb.from('team_invites').insert({team_id:t.id,player_id:me.id})).error?.message")))
    for _ in range(3):
        await sync(P1); await nav(P1,'[data-go=hub]')
        try: await P1.wait_for_selector('[data-a=invYes]',timeout=6000); break
        except Exception: pass
    await P1.click('[data-a=invYes]'); print('accept invite:', await toast(P1))
    print('P1 team:', q1("select t.tag from public.profiles p join public.teams t on t.id=p.team_id where p.ign='LoneWolf';"), '| lfg cleared:', q1("select count(*) from public.lfg;")=='0')
    # district
    await nav(P1,'[data-go=profile]'); await P1.select_option('#pf_state','West Bengal'); await P1.select_option('#pf_dist','North 24 Parganas'); await P1.fill('#pf_city','barasat'); await P1.click('[data-a=saveDistrict]'); print('location:', await toast(P1), q1("select city||' / '||district||' / '||state from public.profiles where ign='LoneWolf';"))
    await P1.click('[data-a=myRole][data-v=igl]'); print('set role:', await toast(P1), q1("select play_role from public.profiles where ign='LoneWolf';"))
    # recruiting: HSQ captain (H1) posts need, a teamless player joins from the post
    R1=await newuser(b,'r1@x.com','RecruitMe','7300000073',errs)
    await sync(P1); await nav(P1,'[data-go=hub]'); await P1.click('[data-a=finderTab][data-v=teams]'); await P1.check('.rcChk[value=support]'); await P1.check('.rcChk[value=rusher]'); await P1.fill('#rec_note','Scrims 9 PM'); await P1.click('[data-a=recSave]'); print('member (not captain) recruit post:', await toast(P1))
    try: await P1.wait_for_selector('#promoCap', timeout=10000)
    except Exception:
        await P1.screenshot(path=SH+'dbg_recruit.png'); print('DBG modal:', await P1.evaluate("(document.querySelector('.modal')||{}).innerText||'none'"), '| toast:', await P1.evaluate("(document.querySelector('.toast')||{}).innerText||''"), '| q:', q1("select count(*) from public.team_recruit;"))
        await P1.click('[data-a=recSave]'); await P1.wait_for_selector('#promoCap')
    rc=await P1.input_value('#promoCap'); print('recruit caption:', 'RECRUITING' in rc, 'Support' in rc, 'LoneWolf — IGL' in rc)
    s1=await P1.inner_text('.modal'); await P1.click('[data-a=promoStyle]'); await P1.wait_for_timeout(300); s2=await P1.inner_text('.modal'); print('style changes:', s1.split('\n')[0:3]!=s2.split('\n')[0:3] or s1!=s2)
    await P1.wait_for_timeout(1500); await P1.screenshot(path=SH+'q_recruit_share.png'); await closepromo(P1)
    print('finder rows:', q1("select string_agg(kind||'/'||status||'/'||(image_url like '%/banners/finder/%'), ', ' order by created_at) from public.social_queue where kind in ('lfg','recruit');"))
    print('3rd finder post blocked:', bool(await sbq(P1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='LoneWolf');return (await sb.from('social_queue').insert({kind:'lfg',ref_id:me.id,image_url:'https://test.local/storage/v1/object/public/banners/finder/'+me.id+'/x.png',status:'pending'})).error?.message")))
    print('fake queued blocked:', bool(await sbq(R1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='RecruitMe');return (await sb.from('social_queue').insert({kind:'lfg',ref_id:me.id,image_url:'https://test.local/storage/v1/object/public/banners/finder/'+me.id+'/x.png',status:'queued'})).error?.message")))
    await sync(A); await nav(A,'[data-go=social]'); await A.click('[data-a=socLoad]'); await A.wait_for_selector('[data-a=socReview][data-k="1"]',timeout=8000); await A.locator('[data-a=socReview][data-k="1"] >> nth=0').scroll_into_view_if_needed(); await A.screenshot(path=SH+'q_admin_approve.png')
    await A.click('[data-a=socReview][data-k="1"] >> nth=0'); print('approve:', await toast(A)); await A.wait_for_timeout(800)
    await A.click('[data-a=socReview][data-k="0"] >> nth=0'); print('reject:', await toast(A))
    print('after review:', q1("select string_agg(kind||'/'||status, ', ' order by kind,status) from public.social_queue where kind in ('lfg','recruit');"))
    print('outsider cannot post for HSQ:', bool(await sbq(R1,"const t=(await sb.from('teams').select('*')).data.find(x=>x.tag==='HSQ');return (await sb.from('team_recruit').upsert({team_id:t.id,roles:['any']},{onConflict:'team_id'})).error?.message")))
    await sync(R1); await nav(R1,'[data-go=hub]'); await R1.click('[data-a=finderTab][data-v=teams]'); await R1.wait_for_selector('[data-a=joinRecruit]'); await R1.screenshot(path=SH+'q_recruit_list.png')
    print('members+roles shown:', 'IGL' in await R1.inner_text('#app'))
    await R1.click('[data-a=joinRecruit]'); print('join from post:', await toast(R1)); print('R1 team:', q1("select t.tag from public.profiles p join public.teams t on t.id=p.team_id where p.ign='RecruitMe';"))
    adminsql("delete from public.team_recruit;"); print('join without post blocked:', bool(await sbq(Y,"const t=(await sb.from('teams').select('*')).data.find(x=>x.tag==='HSQ');return (await sb.rpc('join_recruit',{p_team:t.id})).error?.message")))
    # smooth: typing is not wiped by live updates
    await nav(P1,'[data-go=hub]'); await P1.click('[data-a=finderTab][data-v=players]')
    if await P1.query_selector('#lfg_note'):
        await P1.click('#lfg_note'); await P1.fill('#lfg_note','typing here'); adminsql("update public.app_settings set config=config||'{\"x\":1}' where id=1;"); await P1.wait_for_timeout(1500)
        print('typing kept during live update:', await P1.input_value('#lfg_note')=='typing here')
    await nav(P1,'[data-go=board]'); await P1.click('[data-bt=districts]'); await P1.click('[data-a=locMode][data-v=city]'); print('city board:', 'Barasat' in await P1.inner_text('#app'))
    await P1.click('[data-a=locMode][data-v=district]')
    # bounty (admin plays)
    await nav(A,'[data-go=amatches]'); await A.click('[data-a=newMatch]'); await A.fill('#nm_t','Hunt Jit Night'); await A.select_option('#nm_mode','solo'); await A.check('#nm_bounty'); await A.click('[data-a=createMatch]'); await toast(A); await closepromo(A)
    bm=q1("select id from public.matches where title='Hunt Jit Night';"); print('bounty flag:', q1("select bounty from public.matches where id='%s';"%bm))
    adminsql("insert into public.match_entries(match_id,kind,player_id) select '%s','p',id from public.profiles where ign in ('LoneWolf','RageX') and role='player'; update public.matches set start_at=now()-interval '5 minutes' where id='%s';"%(bm,bm))
    await sync(A); await nav(A,'[data-go=amatches]'); await A.evaluate("document.querySelectorAll('[data-mf]').forEach(b=>{if(/live|all/i.test(b.dataset.mf))b.click()})"); await A.wait_for_timeout(300)
    await A.click('[data-om="%s"]'%bm); await A.click('[data-a=bountyOpen]'); await A.check('.bkChk >> nth=0'); await A.click('[data-a=bountySave]'); print('bounty save:', await toast(A))
    print('bounty rows:', q1("select count(*) from public.bounty_kills;"))
    print('player cannot set bounty:', bool(await sbq(P1,"return (await sb.rpc('admin_bounty',{p_match:'%s',p_players:[]})).error?.message"%bm)))
    await sync(P1); await nav(P1,'[data-go=profile]'); hunter=q1("select p.ign from public.bounty_kills k join public.profiles p on p.id=k.player_id;"); print('hunter:', hunter)
    await nav(P1,'[data-go=board]'); await P1.click('[data-bt=hunters]'); await P1.wait_for_timeout(600); print('hunters board:', hunter in await P1.inner_text('#app'))
    await P1.click('[data-bt=districts]'); print('district board:', 'North 24 Parganas' in await P1.inner_text('#app')); await P1.screenshot(path=SH+'p_districts.png')
    # calendar
    await nav(P1,'[data-go=matches]'); await P1.click('[data-a=calendar]'); await P1.wait_for_selector('.modal'); print('calendar gcal link:', await P1.locator('a[href*="calendar.google.com"]').count()>0)
    async with P1.expect_download() as dl: await P1.click('[data-a=icsAll]')
    d=await dl.value; pth=await d.path(); txt=open(pth).read(); print('ics events:', txt.count('BEGIN:VEVENT'), d.suggested_filename)
    await P1.screenshot(path=SH+'p_calendar.png')
    await nav(A,'[data-go=growth]'); await A.screenshot(path=SH+'p_growth.png')
    # one admin tab: player tabs work as a normal player, Admin tab has everything
    await nav(A,'[data-go=home]'); print('admin on Home is player view:', 'ADMIN' not in (await A.inner_text('#app'))[:40])
    await nav(A,'[data-go=board]'); await A.click('[data-bt=recruiters]'); print('board chips scroll, no page shift:', await A.evaluate('window.scrollX')==0, await A.evaluate("document.documentElement.scrollWidth<=window.innerWidth+1"))
    await nav(A,'[data-go=dash]'); print('admin tab sections:', await A.locator('#anav .chip').count())

    # ================= UID VERIFICATION =================
    await nav(P1,'[data-go=profile]'); await P1.wait_for_selector('#vf_file')
    await P1.click('[data-a=vfSend]'); print('verify w/o file:', await toast(P1))
    await P1.set_input_files('#vf_file','/home/claude/online/site/icons/icon-192.png'); await P1.click('[data-a=vfSend]'); print('verify send:', await toast(P1))
    print('uid check row:', q1("select status||'/'||(image_path like (player_id::text||'/%')) from public.uid_checks;"), '| upload:', await P1.evaluate("(window.__uploads||[]).filter(u=>u.bucket==='proofs').map(u=>u.type).join(',')"))
    print('player cannot self-verify:', bool(await sbq(P1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='LoneWolf');return (await sb.from('profiles').update({verified:true}).eq('id',me.id)).error?.message")))
    print('player cannot review:', bool(await sbq(P1,"const me=(await sb.from('profiles').select('*')).data.find(p=>p.ign==='LoneWolf');return (await sb.rpc('review_uid',{p_player:me.id,p_ok:true,p_note:''})).error?.message")))
    await sync(A); await nav(A,'[data-go=players]'); await A.wait_for_selector('[data-a=vfReview][data-k="0"]'); await A.locator('[data-a=vfReview]').first.scroll_into_view_if_needed(); await A.screenshot(path=SH+'v_uid_admin.png')
    await A.click('[data-a=vfReview][data-k="0"]'); print('reject w/o reason:', await toast(A))
    await A.select_option('select[id^=vfr_]', index=2); await A.click('[data-a=vfReview][data-k="0"]'); print('reject:', await toast(A), q1("select status||'/'||note from public.uid_checks;"))
    await sync(P1); await nav(P1,'[data-go=profile]'); print('player sees reason:', 'does not match' in await P1.inner_text('#app'))
    await P1.set_input_files('#vf_file','/home/claude/online/site/icons/icon-192.png'); await P1.click('[data-a=vfSend]'); await toast(P1)
    await sync(A); await nav(A,'[data-go=players]'); await A.click('[data-a=vfReview][data-k="1"]'); print('approve uid:', await toast(A), q1("select verified from public.profiles where ign='LoneWolf';")); print('proof images deleted after review:', await A.evaluate("(window.__removed||[]).filter(x=>x.startsWith('proofs/')).length"))
    await sync(P1); await nav(P1,'[data-go=board]'); await P1.click('[data-bt=season]'); print('✔ on leaderboard:', await P1.locator('.vmark').count()>0)
    adminsql("update public.profiles set game_uid='7200000099' where ign='LoneWolf';"); print('uid change removes ✔:', q1("select verified from public.profiles where ign='LoneWolf';")=='f', '| check cleared:', q1("select count(*) from public.uid_checks;")=='0')
    adminsql("update public.profiles set game_uid='7200000072' where ign='LoneWolf';")
    # ================= SPONSORS & PRIZES =================
    await nav(A,'[data-go=sponsors]'); await A.fill('#sp_n','Kolkata Gaming Cafe'); await A.fill('#sp_l','https://instagram.com/kgc'); await A.fill('#sp_c','98300 00000'); await A.click('[data-a=spSave]'); print('add sponsor:', await toast(A))
    await A.fill('#pz_t','Booyah prize'); await A.fill('#pz_v','₹300 voucher'); await A.select_option('#pz_s', label='Kolkata Gaming Cafe'); await A.select_option('#pz_e', index=1); await A.fill('#pz_w','lonewolf'); await A.click('[data-a=pzSave]'); print('add prize:', await toast(A))
    print('prize row:', q1("select p.title||'/'||p.status||'/'||coalesce(pr.ign,'?') from public.prizes p left join public.profiles pr on pr.id=p.winner_id;"))
    await A.screenshot(path=SH+'v_sponsors.png', full_page=True)
    await A.click('[data-a=pzGive]'); print('mark given:', await toast(A), q1("select status||'/'||(given_at is not null) from public.prizes;"))
    await A.click('[data-a=spReport]'); rep=await A.input_value('#spRep'); print('report:', 'Kolkata Gaming Cafe' in rep and 'given' in rep); await A.click('[data-a=mclose]')
    print('player cannot read sponsor contact:', await sbq(P1,"return (await sb.from('sponsors').select('*')).data.length")==0, '| sponsor_list:', await sbq(P1,"return JSON.stringify((await sb.from('sponsor_list').select('*')).data.map(x=>Object.keys(x).sort()))"))
    print('player cannot add prize:', bool(await sbq(P1,"return (await sb.from('prizes').insert({title:'free'})).error?.message")))
    ok_p=False
    for _ in range(3):
        await sync(P1); await nav(P1,'[data-go=profile]'); await P1.wait_for_timeout(400)
        if 'Booyah prize' in await P1.inner_text('#app'): ok_p=True; break
    print('my prizes card:', ok_p)
    await nav(P1,'[data-go=home]'); print('home sponsor row:', 'Kolkata Gaming Cafe' in await P1.inner_text('#app'))
    # ================= SEASON HALL OF FAME =================
    await nav(A,'[data-go=settings]'); await A.click('[data-a=newSeason]'); await A.click('#yesBtn')
    await A.wait_for_selector('#promoCap', timeout=15000); hc=await A.input_value('#promoCap'); print('season promo:', hc.splitlines()[0]); await A.screenshot(path=SH+'v_hof_promo.png'); await closepromo(A)
    print('archive hof saved:', q1("select (archive->-1->'hof'->'top'->0->>'ign') is not null from public.app_settings;"), '| season now:', q1("select season from public.app_settings;"))
    await sync(P1); await nav(P1,'[data-go=board]'); await P1.click('[data-bt=hof]'); txt=await P1.inner_text('#app'); print('hall of fame tab:', 'Season 1' in txt and '🥇' in txt); await P1.screenshot(path=SH+'v_hof.png')


    # ================= ALL-INDIA LOCATION =================
    await H1.goto('http://127.0.0.1:8765/#profile'); await H1.reload(); await H1.wait_for_selector('#pf_state')
    print('states:', await H1.locator('#pf_state option').count()-1, '| district locked before state:', await H1.is_disabled('#pf_dist'), '| city locked:', await H1.is_disabled('#pf_city'))
    await H1.select_option('#pf_state','Uttar Pradesh'); print('UP districts:', await H1.locator('#pf_dist option').count()-1, await H1.inner_text('#loc_dn'))
    await H1.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await H1.wait_for_timeout(500); await settle(H1)
    print('draft kept after live refresh:', await H1.input_value('#pf_state'))
    await H1.fill('#loc_q','noida'); await H1.wait_for_timeout(200); res=await H1.locator('.locit').all_inner_texts(); print('search noida:', [r.replace('\n',' / ') for r in res][:3])
    await H1.click('.locit:has-text("Noida") >> nth=0'); print('picked:', await H1.input_value('#pf_state'), '|', await H1.input_value('#pf_dist'), '|', await H1.input_value('#pf_city'))
    await H1.screenshot(path=SH+'loc_card.png')
    await H1.click('[data-a=saveDistrict]'); print('save india loc:', await toast(H1), q1("select city||' / '||district||' / '||state from public.profiles where ign='HostHero';"))
    await H1.fill('#loc_q','aurangabad'); await H1.wait_for_timeout(200); print('aurangabad hits:', [r.replace('\n',' / ') for r in await H1.locator('.locit').all_inner_texts()][:4])
    await H1.fill('#loc_q','bangalore'); await H1.wait_for_timeout(200); print('old name bangalore:', (await H1.locator('.locit').first.inner_text()).replace('\n',' / '))
    await H1.fill('#loc_q','zzzz'); await H1.wait_for_timeout(200); print('no hit msg:', 'Not found' in await H1.inner_text('#loc_res'))
    await H1.fill('#loc_q','')
    await H1.select_option('#pf_state','Maharashtra'); await H1.select_option('#pf_dist','Chhatrapati Sambhajinagar'); print('city suggestions:', await H1.locator('#cityList option').count())
    await H1.fill('#pf_city','chhatrapati sambhajinagar (aurangabad)'); await H1.click('[data-a=saveDistrict]'); print('long names save:', await toast(H1), q1("select city||' / '||district from public.profiles where ign='HostHero';"))
    await H1.select_option('#pf_state','Kerala'); await H1.click('[data-a=saveDistrict]'); print('state without district:', await toast(H1))
    adminsql("update public.profiles set state='' where ign='LoneWolf';")
    await H1.goto('http://127.0.0.1:8765/#board'); await H1.reload(); await H1.wait_for_selector('[data-bt=districts]'); await H1.click('[data-bt=districts]')
    await H1.click('[data-a=locMode][data-v=state]'); tx=await H1.inner_text('#app'); print('state board:', 'Maharashtra' in tx and 'West Bengal' in tx)
    await H1.click('[data-a=locMode][data-v=district]'); tx=await H1.inner_text('#app'); print('district board codes:', 'North 24 Parganas (WB)' in tx, 'Chhatrapati Sambhajinagar (MH)' in tx)
    await H1.screenshot(path=SH+'loc_board.png')
    # ================= ☰ MENU + YOUTUBE STUDIO =================
    async def ytsync(pg):
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(500); await settle(pg)
    await nav(P1,'[data-go=home]'); await P1.click('.menuBtn'); await P1.wait_for_selector('#drawer.open .dr'); await P1.wait_for_timeout(300); await P1.screenshot(path=SH+'y_menu.png')
    await P1.click('[data-a=menuGo][data-v=y]'); await P1.wait_for_selector('.ytv'); print('yt tabs:', await P1.locator('.tabs .tab').count(), '| hash:', await P1.evaluate('location.hash'), '| drawer closed:', not await P1.is_visible('#drawer.open'))
    await P1.wait_for_timeout(600); print('left badge:', (await P1.inner_text('.ytv h1 + *, .ytv .tag.t-acc')).strip() if await P1.locator('.ytv .tag.t-acc').count() else 'none')
    await P1.fill('[data-yi=url]','https://example.com/x'); await P1.click('[data-a=ytGo]'); print('bad url:', await toast(P1))
    await P1.fill('[data-yi=url]','https://youtu.be/dQw4w9WgXcQ?si=abc'); await P1.select_option('[data-yi=lang]','hindi')
    await P1.click('[data-a=ytGo]'); await P1.wait_for_selector('.ytbusy',timeout=5000); await P1.screenshot(path=SH+'y_busy.png')
    await P1.wait_for_selector('.yt-ti',timeout=30000); print('analyse done toast:', await toast(P1))
    print('titles:', await P1.locator('.yt-ti').count(), '| final title:', await P1.input_value('[data-yi=tf]'), '| tags:', await P1.locator('.yt-tags .tag').count(), '| desc has hashtags:', '#freefire' in await P1.input_value('#yt_d'))
    dsc=await P1.input_value('#yt_d'); print('app link in description:', 'arenaboard-online.vercel.app' in dsc, '| link before hashtags:', dsc.index('arenaboard-online') < dsc.rindex('#freefire'), '| sent app link:', await P1.evaluate("(window.__fnCalls.find(c=>c.a==='analyze')||{body:{}}).body.app"))
    print('job row:', q1("select status||'/'||kind||'/lang='||lang||'/result wiped='||(result is null)::text from public.yt_jobs order by created_at desc limit 1;"), '| fn calls:', await P1.evaluate("JSON.stringify(window.__fnCalls.map(c=>c.a))"))
    await P1.click('.yt-ti >> nth=2'); print('pick title 3:', await P1.input_value('[data-yi=tf]'))
    await P1.fill('#yt_tg','free fire, booyah, '+'x'*520); print('tag counter warns:', '/500' in await P1.inner_text('#yt_tgc'), await P1.evaluate("getComputedStyle(document.getElementById('yt_tgc')).color"))
    await P1.fill('#yt_tg','free fire, 1v4 clutch, booyah, bermuda, free fire hindi')
    await P1.screenshot(path=SH+'y_results.png', full_page=True)
    # survives a live refresh while typing
    await P1.click('#yt_d'); await P1.evaluate("(()=>{const e=document.getElementById('yt_d');e.setSelectionRange(e.value.length,e.value.length)})()"); await P1.keyboard.type(' EXTRA'); adminsql("insert into public.announcements(text) values ('live update test');"); await P1.wait_for_timeout(2500)
    print('typing kept after live update:', (await P1.input_value('#yt_d')).endswith('EXTRA'))
    await P1.click('h1')
    _t=(await P1.inner_text('.ytv'))+(await P1.input_value('#yt_tg'))+(await P1.input_value('#yt_d')); print('no money in AI text:', '₹' not in _t and 'earn money' not in _t)
    print('thumbnail tab removed:', await P1.locator('.tabs [data-go=yt_th]').count()==0, '| tabs:', await P1.locator('.tabs .tab').count())
    # upload a video file
    await P1.click('.tabs [data-go=yt_an]'); await P1.click('[data-a=ytSrc][data-v=file]'); await P1.set_input_files('#yt_file','/home/claude/online/test/clip.mp4')
    print('file shown:', 'clip.mp4' in await P1.inner_text('.ytv'))
    await P1.evaluate('window.__chunkFail=1')
    await P1.click('[data-a=ytGo]'); await P1.wait_for_function("document.querySelectorAll('.yt-ti').length && !document.querySelector('.ytbusy')",timeout=40000)
    fb=await P1.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='analyze').pop()||{}).body||{})"); print('file analyse keeps lang/mode/app link:', '"lang"' in fb and '"mode":"accurate"' in fb and '"app"' in fb, fb[:120]); import re as _re; print('file length sent:', (_re.search(r'"dur":(\d+)',fb) or [0,'none'])[1])
    print('pieces sent at the same time:', await P1.evaluate('window.__upMax')); print('upload resumed after network break:', await P1.evaluate("window.__chunkFail===0 && window.__upGot===require_size".replace('require_size',str(os.path.getsize('/home/claude/online/test/clip.mp4'))) ), await P1.evaluate('window.__upGot'))
    calls=await P1.evaluate("JSON.stringify(window.__fnCalls.filter(c=>c.a==='chunk').map(c=>[c.h['x-up-off'],c.h['x-up-final'],c.size]))"); print('chunks:', calls, '| file size:', __import__('os').path.getsize('/home/claude/online/test/clip.mp4'))
    print('file job:', q1("select kind||'/'||source||'/'||status from public.yt_jobs order by created_at desc limit 1;"))
    print('direct blocked → relay used, remembered for a day:', await P1.evaluate("!!localStorage.getItem('jit_up_direct_no')"))
    # straight to Google (no relay) when Google allows this app
    DIRECT['on']=True; await P1.evaluate("localStorage.removeItem('jit_up_direct_no');window.__fnCalls=[]")
    big='/tmp/big_direct.mp4'; open(big,'wb').write(open('/home/claude/online/test/clip.mp4','rb').read()*1)
    await P1.set_input_files('#yt_file',big); await P1.click('[data-a=ytGo]'); await P1.wait_for_function("document.querySelectorAll('.yt-ti').length && !document.querySelector('.ytbusy')",timeout=40000)
    dc=await P1.evaluate("JSON.stringify(window.__fnCalls.map(c=>c.a))"); fb2=await P1.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='analyze').pop()||{}).body||{})")
    print('direct upload:', DIRECT['got']==os.path.getsize(big), DIRECT['pieces'][-1][2], '| no relay pieces:', 'chunk' not in dc, '| analysed file:', 'files/direct1' in fb2, '| calls:', dc)
    DIRECT['on']=False
    # limit
    left=await sbq(P1,"return (await sb.rpc('yt_left')).data"); print('left after 2:', left)
    adminsql("update public.app_settings set config=config||'{\"ytDaily\":2}'::jsonb;")
    await ytsync(P1); await P1.click('.tabs [data-go=yt_an]'); await P1.click('[data-a=ytSrc][data-v=url]')
    r=await sbq(P1,"return (await sb.functions.invoke('yt-ai?a=analyze',{body:{src:'url',url:'https://youtu.be/dQw4w9WgXcQ'}})).error ? 'blocked':'allowed'"); print('3rd analysis over limit:', r)
    await P1.wait_for_timeout(2700); await P1.evaluate("window.__fnCalls=[];document.querySelectorAll('.toast').forEach(e=>e.remove())"); await P1.click('[data-a=ytGo]'); print('limit toast:', await toast(P1))
    adminsql("update public.app_settings set config=config||'{\"ytDaily\":3,\"ytWho\":\"verified\"}'::jsonb;"); await ytsync(P1); await P1.wait_for_timeout(500)
    print('verified-only lock:', 'locked' in (await P1.inner_text('.ytv')).lower())
    adminsql("update public.app_settings set config=config||'{\"ytWho\":\"all\"}'::jsonb;"); await ytsync(P1)
    print('cannot read others jobs:', await sbq(H1,"return (await sb.from('yt_jobs').select('*')).data.length"), '| player insert blocked:', bool(await sbq(P1,"return (await sb.from('yt_jobs').insert({user_id:(await sb.auth.getSession()).data.session.user.id,kind:'url'})).error?.message")))
    # admin settings card
    await A.goto('http://127.0.0.1:8765/#yt_an'); await A.wait_for_selector('.ytv'); await A.click('summary:has-text("YouTube Studio settings")')
    await A.fill('#yta_cid','test-client.apps.googleusercontent.com'); await A.fill('#yta_mid','123456789012345'); await A.fill('#yta_mcf','987654321098765'); await A.fill('#yta_n','3'); await A.click('[data-a=ytAdminSave]'); print('admin yt save:', await toast(A), q1("select config->>'ytClientId' from public.app_settings;"), '| meta app id:', q1("select config->>'metaAppId' from public.app_settings;"), '| config id:', q1("select config->>'metaConfigId' from public.app_settings;")); adminsql("update public.app_settings set config=config-'metaAppId';")
    print('admin unlimited:', await sbq(A,"return (await sb.rpc('yt_left')).data"))
    # publish: a fresh analysis first (a blocked try clears the old answer on purpose)
    adminsql("update public.app_settings set config=config||'{\"ytDaily\":10}'::jsonb; delete from public.yt_uses;")
    await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_an'); await P1.wait_for_selector('.ytv'); await P1.wait_for_timeout(800); await P1.click('[data-a=ytSrc][data-v=url]'); await P1.fill('[data-yi=url]','https://youtu.be/dQw4w9WgXcQ'); await P1.click('[data-a=ytGo]')
    await P1.wait_for_function("document.querySelectorAll('.yt-ti').length && !document.querySelector('.ytbusy')",timeout=40000)
    await P1.click('[data-a=ytSrc][data-v=file]'); await P1.set_input_files('#yt_file', '/home/claude/online/test/clip.mp4'); await P1.wait_for_timeout(300)
    await P1.click('.tabs [data-go=yt_pub]')
    try: await P1.wait_for_selector('[data-a=ytConnect]',timeout=8000)
    except Exception:
        await P1.screenshot(path=SH+'dbg_pub.png'); print('DBG pub:', (await P1.inner_text('.ytv'))[:400], '| active:', await P1.evaluate('document.activeElement.tagName'), '| cfg:', q1("select config->>'ytClientId' from public.app_settings;")); raise
    await P1.click('[data-a=ytConnect]')
    await P1.wait_for_selector('.yt-vid',timeout=10000); print('channel:', 'JIT IS LIVE' in await P1.inner_text('.ytv'), '| videos:', await P1.locator('.yt-vid').count())
    await P1.click('.yt-vid >> nth=0'); await P1.select_option('[data-yi="pub.privacy"]','public'); await P1.screenshot(path=SH+'y_publish.png', full_page=True)
    await P1.click('[data-a=ytApply]'); print('apply:', await toast(P1))
    put=[g for g in GREQ if g['m']=='PUT' and '/youtube/v3/videos' in g['u']][-1]; 
    print('PUT parts:', put['u'].split('part=')[1], '| title:', put['json']['snippet']['title'], '| tags:', len(put['json']['snippet']['tags']), '| privacy:', put['json']['status']['privacyStatus'], '| lang kept:', put['json']['snippet'].get('defaultLanguage'), '| token:', put['auth'])
    print('done card:', await P1.locator('.yt-ok').count())
    # title in more languages (update an existing video)
    await P1.check('[data-yc="loc.on"]'); await P1.wait_for_selector('[data-a=ytLocLang][data-v=hi].on'); await P1.click('[data-a=ytLocLang][data-v=ta]')
    print('language chips:', await P1.locator('[data-a=ytLocLang].on').count(), '| saved on phone:', await P1.evaluate("JSON.stringify(JSON.parse(localStorage.getItem('jit_yt')).loc)"))
    await P1.click('[data-a=ytLocLang][data-v=ta]'); await P1.click('[data-a=ytApply]'); await P1.wait_for_selector('.toast:has-text("Hindi")',timeout=15000)
    put2=[g for g in GREQ if g['m']=='PUT' and '/youtube/v3/videos' in g['u']][-1]
    print('localized update:', put2['u'].split('part=')[1], '| main lang:', put2['json']['snippet'].get('defaultLanguage'), '| langs:', sorted(put2['json'].get('localizations',{}).keys()), '| hi title:', put2['json']['localizations']['hi']['title'], '| asked:', await P1.evaluate("JSON.stringify(window.__locCalls.pop().langs)"))
    await P1.uncheck('[data-yc="loc.on"]')
    await P1.click('[data-a=ytMode][data-v=upload]'); print('audit warning:', await P1.locator('.yt-warn').count())
    adminsql("update public.app_settings set config=config||'{\"ytAudited\":true}'::jsonb;")
    for _try in range(4):
        await ytsync(P1); await P1.click('.tabs [data-go=yt_pub]')
        try: await P1.wait_for_selector('[data-a=ytUpload]',timeout=6000); break
        except Exception: print('DBG upload card try', _try, (await P1.inner_text('.ytv'))[-300:].replace('\n',' | '))
    await P1.wait_for_selector('[data-a=ytUpload]')
    await P1.click('[data-a=ytUpload]'); print('upload:', await toast(P1))
    # after an upload the video list is cleared: going back to "update my video" must load it again (was stuck on ⏳)
    await P1.wait_for_timeout(800); await P1.click('[data-a=ytMode][data-v=update]')
    try: await P1.wait_for_selector('[data-a=ytPick]',timeout=15000)
    except Exception: print('DBG pub:', (await P1.inner_text('body'))[:700].replace('\n',' | '))
    print('video list loads again after an upload:', await P1.locator('[data-a=ytPick]').count()>0)
    await P1.click('[data-a=ytMode][data-v=upload]')
    ins=[g for g in GREQ if 'uploadType=resumable' in g['u']][-1]; up=[g for g in GREQ if 'upload_id=ytup1' in g['u']][-1]
    print('resumable meta:', ins['json']['status']['privacyStatus'], ins['json']['snippet']['categoryId'], '| bytes sent:', up['len'], '| out:', await P1.evaluate("document.querySelector('.yt-ok a').href"))
    # nothing saved + YouTube account remembered
    print('nothing about the video left in Supabase:', q1x("select count(*) from public.yt_jobs where kind in ('url','file');"), 'rows | counts only (user,time):', q1x("select count(*) from public.yt_uses;"), '| yt_uses columns:', q1x("select string_agg(column_name,',' order by ordinal_position) from information_schema.columns where table_name='yt_uses';"))
    print('no saved answer on server:', q1x("select string_agg(coalesce(source,'')||'|'||(result is null)::text||'|'||coalesce(title,''),',') from public.yt_jobs where kind in ('url','file');"))
    print('player cannot read answers:', bool(await sbq(P1,"return (await sb.from('yt_jobs').select('*')).error?.message")), '| phone keeps no answer:', await P1.evaluate("!/res|desc|url/.test(Object.keys(JSON.parse(localStorage.getItem('jit_yt')||'{}')).join(','))"))
    print('history tab gone:', await P1.locator('.tabs [data-go=yt_hist]').count()==0, '| acct saved:', await P1.evaluate("(JSON.parse(localStorage.getItem('jit_yt_acct')||'{}')).email"))
    await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_pub'); await P1.wait_for_selector('.ytv'); await P1.wait_for_timeout(800)
    t1=await P1.inner_text('.ytv'); print('after reload still connected (nothing saved, account kept):', 'tester@gmail.com' in t1 and 'Analyse a video first' in t1 and await P1.locator('[data-a=ytConnect]').count()==0)
    await P1.evaluate("localStorage.setItem('jit_yt_tok',JSON.stringify({t:'old',exp:Date.now()-1000}))"); await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_pub'); await P1.wait_for_selector('.ytv'); await P1.wait_for_timeout(500)
    t2=await P1.inner_text('.ytv'); print('expired → remembered gmail + Continue:', 'tester@gmail.com' in t2 and 'Continue with this account' in t2)
    await P1.click('[data-a=ytConnect]'); await P1.wait_for_selector('.ytv:has-text("✅")',timeout=10000); print('one tap reconnect with hint:', await P1.evaluate("JSON.stringify(window.__gisOpt)"))
    # REELS: link → AI moments, then the phone cuts the reel from the same file (nothing uploaded)
    await P1.reload(); await P1.wait_for_timeout(1200); await P1.goto('http://127.0.0.1:8765/#yt_an'); await P1.wait_for_selector('.ytv')
    await P1.evaluate("document.querySelectorAll('.toast').forEach(e=>e.remove())"); await P1.click('[data-a=ytSrc][data-v=file]'); await P1.click('[data-a=ytGo]'); await P1.wait_for_timeout(400)
    print('analyse without a file → asks for file:', 'Choose a video file' in (await toast(P1)), '| nothing started:', await P1.locator('.ytbusy').count()==0)
    await P1.click('[data-a=ytSrc][data-v=url]')
    await P1.click('.tabs [data-go=yt_reel]'); await P1.wait_for_selector('[data-a=ytRlGo]'); print('reels tab:', await P1.locator('.tabs .tab').count(), 'tabs')
    await P1.click('[data-a=ytRlSet][data-k=src][data-v=url]'); await P1.fill('[data-yi="rl.url"]','https://youtu.be/dQw4w9WgXcQ'); await P1.click('[data-a=ytRlSet][data-k=len][data-v="30"]')
    await P1.evaluate("window.__fnCalls=[]"); await P1.click('[data-a=ytRlGo]')
    await P1.wait_for_selector('[data-a=ytRlCopy]',timeout=30000); tr=await P1.inner_text('.ytv')
    rb=await P1.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='clips').pop()||{}).body||{})")
    print('clips asked:', rb, '| no upload call:', await P1.evaluate("window.__fnCalls.filter(c=>c.a==='start'||c.a==='chunk').length")==0)
    print('moments listed:', '1v4 CLUTCH' in tr and '0:03 – 0:12' in tr, '| youtube at time:', await P1.get_attribute('a[href*="&t=3s"]','href'), '| asks for file:', 'Choose the same video file' in tr, '| captions:', 'Exact captions from your YouTube video' in tr and '💬 YouTube' in tr)
    await P1.set_input_files('#yt_rfile','/home/claude/online/test/clip20.webm'); await P1.wait_for_selector('[data-a=ytRlMake][data-i="0"]')
    await P1.click('[data-a=ytRlSet][data-k=cap][data-v=box]'); cbox=await P1.locator('[data-a=ytRlSet][data-k=cap][data-v=box].on').count()==1
    await P1.click('[data-a=ytRlSet][data-k=cap][data-v=word]'); print('caption style chip works:', cbox and await P1.locator('[data-a=ytRlSet][data-k=cap][data-v=word].on').count()==1)
    print('effects chips:', await P1.locator('input[data-yc="rlp.fx"]').count(), await P1.locator('input[data-yc="rlp.cut"]').count(), await P1.locator('input[data-yc="rlp.sfx"]').count(), '| big moments + cut tags:', (await P1.inner_text('.rlx-card >> nth=0')).count('big moments')==1 and '−2s' in await P1.inner_text('.rlx-card >> nth=0'))
    await P1.click('.rlx-brand summary'); await P1.set_input_files('input[onchange*="__ytLogo"]','/home/claude/online/test/logo.png'); await P1.wait_for_selector('.rlx-logo',timeout=8000)
    await P1.click('.rlx-sw[data-v="#22E7FF"]'); await P1.fill('[data-yi="rlp.bcta"]','Follow JIT IS LIVE')
    print('brand kit: logo kept on phone:', await P1.evaluate("(localStorage.getItem('jit_brand_logo')||'').startsWith('data:image/png')"), '| colour:', await P1.evaluate("JSON.parse(localStorage.getItem('jit_yt')).rlp.bcol"), '| cta:', await P1.evaluate("JSON.parse(localStorage.getItem('jit_yt')).rlp.bcta"), '| logo chip:', await P1.locator('input[data-yc="rlp.logo"]').count()==1)
    await P1.click('[data-a=ytRlEdit][data-i="0"]'); await P1.wait_for_selector('.rlx-edit')
    await P1.click('[data-a=ytRlTrim][data-i="0"][data-k=s][data-v="1"]'); t1=await P1.inner_text('.rlx-trim'); await P1.click('[data-a=ytRlTrim][data-i="0"][data-k=s][data-v="-1"]'); t2=await P1.inner_text('.rlx-trim')
    print('trim start +1/−1:', '0:04' in t1, '0:03' in t2)
    await P1.fill('[data-yi="rl.clips.0.hook"]','MEGA CLUTCH'); await P1.fill('[data-yi="rl.clips.0.subsTxt"]','line one here\nline two here')
    await P1.click('[data-a=ytRlMake][data-i="0"]'); await P1.wait_for_selector('.ytv video[src^="blob:"]',timeout=60000)
    b64=await P1.evaluate("(async()=>{var a=document.querySelector('a[download$=\".mp4\"],a[download$=\".webm\"]');var b=await (await fetch(a.href)).blob();var r=new FileReader();return await new Promise(ok=>{r.onload=()=>ok([a.getAttribute('download'),b.type,r.result.split(',')[1]]);r.readAsDataURL(b)})})()")
    import base64, subprocess; fn='/tmp/reel_out'+('.mp4' if 'mp4' in b64[1] else '.webm'); open(fn,'wb').write(base64.b64decode(b64[2]))
    pr=subprocess.run(['ffprobe','-v','error','-show_entries','stream=codec_type,width,height:format=duration','-of','compact',fn],capture_output=True,text=True).stdout.replace('\n',' ')
    print('reel file:', b64[0], b64[1], '|', pr)
    dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',fn],capture_output=True,text=True).stdout.strip() or 0)
    print('jump cut + slow-mo length (9s clip −2s cut +~1.3s slow):', round(dur,1), 7.0<dur<9.0, '| cover shown:', await P1.locator('.rlx-cover img').count()==1, '| edited hook used:', 'MEGA-CLUTCH' in b64[0])
    subprocess.run(['ffmpeg','-v','error','-y','-ss','0.3','-i',fn,'-frames:v','1','-vf','scale=270:-1','/tmp/reel_f0.png']); subprocess.run(['ffmpeg','-v','error','-y','-ss','1.0','-i',fn,'-frames:v','1','-vf','scale=270:-1','/tmp/reel_f1.png'])
    await P1.screenshot(path=SH+'reels_done.png',full_page=True)
    await P1.set_viewport_size({'width':390,'height':844}); await P1.wait_for_timeout(300); await P1.screenshot(path=SH+'reels_mobile.png',full_page=False); await P1.set_viewport_size({'width':1280,'height':900})
    await ytsync(P1)
    await P1.click('[data-a=ytRlUpOpen][data-i="0"]'); await P1.wait_for_selector('.rlx-up-box'); ub=await P1.inner_text('.rlx-up-box')
    tv=await P1.input_value('[data-yi="rl.up.0.title"]'); tg=await P1.input_value('[data-yi="rl.up.0.tags"]'); dv=await P1.input_value('[data-yi="rl.up.0.desc"]')
    print('yt upload form:', tv, '| tags:', tg, '| desc has caption + app link:', 'Last zone clutch' in dv and 'http' in dv, '| audit warning:', 'audit' in ub)
    await P1.fill('[data-yi="rl.up.0.title"]','My clutch reel #Shorts'); await P1.click('[data-a=ytRlUpPriv][data-i="0"][data-v=unlisted]')
    await P1.check('.rlx-up-box [data-yc="loc.on"]'); await P1.wait_for_selector('.rlx-up-box [data-a=ytLocLang]')
    GREQ.clear(); await P1.click('[data-a=ytRlUpGo][data-i="0"]'); await P1.wait_for_selector('.rlx-up-box:has-text("Uploaded to your channel")',timeout=20000)
    ins=[g for g in GREQ if 'uploadType=resumable' in g['u']][-1]; up=[g for g in GREQ if 'upload_id=ytup1' in g['u']][-1]
    lb=await P1.evaluate("(()=>{var l=document.querySelector('.rlx-loc>label.row');if(!l)return null;var i=l.querySelector('input').getBoundingClientRect(),b=l.querySelector('b').getBoundingClientRect();return Math.round(b.left-i.right)})()"); print('language checkbox next to its text (gap px):', lb)
    yti=[g for g in GREQ if 'uploadType=resumable' in g['u'] and '/youtube/' in g['u']][-1]
    print('reel upload in more languages:', 'localizations' in yti['u'], sorted((yti['json'] or {}).get('localizations',{}).keys()), (yti['json'] or {}).get('snippet',{}).get('defaultLanguage'), '| shown:', 'Hindi' in await P1.inner_text('.rlx-up-box'))
    print('cover set as youtube thumbnail:', any('/thumbnails/set' in g['u'] and 'videoId=newvid12345' in g['u'] and g['ct']=='image/jpeg' for g in GREQ))
    print('reel uploaded to YouTube:', ins['json']['snippet']['title'], '|', ins['json']['status']['privacyStatus'], '| tags:', ins['json']['snippet']['tags'][:4], '| bytes:', up['len'], '| download still there:', await P1.locator('a[download$=".mp4"],a[download$=".webm"]').count()==1)
    # Instagram + Facebook after YouTube
    print('no meta app id → no insta/fb buttons:', await P1.locator('[data-a=ytRlUpTo]').count()==0)
    adminsql("update public.app_settings set config=(config||'{\"metaAppId\":\"123456789012345\"}'::jsonb)-'metaConfigId';"); await ytsync(P1); await P1.wait_for_selector('[data-a=ytRlUpTo][data-v=ig]',timeout=10000)
    await P1.click('[data-a=ytRlUpTo][data-i="0"][data-v=ig]'); await P1.click('[data-a=ytRlUpTo][data-i="0"][data-v=fb]')
    print('post button counts only new targets:', (await P1.inner_text('[data-a=ytRlUpGo][data-i="0"]')).strip())
    await P1.click('[data-a=ytMetaConnect]'); await P1.wait_for_timeout(600)
    if await P1.locator('[data-a=ytMetaConnect]').count(): await P1.click('[data-a=ytMetaConnect]')
    await P1.wait_for_selector('[data-a=ytMetaPage]',timeout=10000)
    fo=await P1.evaluate("window.__fbOpt"); print('no config id → scope login, stats-only scopes left out:', 'pages_manage_posts' in fo.get('scope','') and 'insights' not in fo.get('scope',''), fo.get('scope'))
    print('fb sdk init app id:', await P1.evaluate("window.__fbInit&&window.__fbInit.appId"), '| scopes:', await P1.evaluate("window.__fbScope"), '| page chip:', (await P1.inner_text('[data-a=ytMetaPage]')).strip())
    MREQ.clear(); await P1.click('[data-a=ytRlUpGo][data-i="0"]'); await P1.wait_for_selector('.rlx-up-box:has-text("Open on Facebook")',timeout=40000)
    mc=[x for x in MREQ if x['u'].split('?')[0].endswith('/17841400000000/media')][0]['b']; pub=[x for x in MREQ if '/media_publish' in x['u']][0]['b']
    print('insta container:', mc['media_type'], mc['video_url'][-20:], '| page token used:', mc['access_token']=='PAGETOK', '| caption:', repr(mc['caption'][:40]), '| #Shorts removed:', '#Shorts' not in mc['caption'].split('\n')[0], '| hashtags:', '#freefire' in mc['caption'])
    print('insta published:', pub['creation_id'], '| link:', await P1.get_attribute('a[href="https://www.instagram.com/reel/ABC123/"]','href'))
    fbb=await P1.evaluate("window.__metaFb"); print('facebook reel:', fbb['page'], fbb['token'], fbb['url'][-12:], '| link:', await P1.get_attribute('a[href="https://www.facebook.com/reel/fbreel1"]','href'))
    print('reel sent once:', await P1.evaluate("window.__metaPut"), '| youtube not uploaded again:', not [g for g in GREQ if 'uploadType=resumable' in g['u']][1:] )
    print('insta cover sent:', 'cover_url' in mc and mc['cover_url'].endswith('.jpg'), '| uploads:', await P1.evaluate("window.__metaPuts"))
    await P1.screenshot(path=SH+'reels_meta.png',full_page=True)
    # make all + post all: one a day
    await P1.click('[data-a=ytBatchOpen]'); await P1.wait_for_selector('.rlx-batch'); bt=await P1.inner_text('.rlx-batch')
    print('batch panel: insta off in daily:', await P1.locator('[data-a=ytBatchSet][data-k=ig][disabled]').count()==1, '| slots:', '#1 →' in bt and '#2 →' in bt, '| best time default:', '19:00' in bt)
    GREQ.clear(); await P1.evaluate("window.__metaFb=null"); await P1.click('[data-a=ytBatchGo]')
    await P1.wait_for_selector('.toast:has-text("reels posted")',timeout=90000)
    ins2=[g for g in GREQ if 'uploadType=resumable' in g['u'] and '/youtube/' in g['u']]; fb2=await P1.evaluate("window.__metaFb")
    import time as _tm
    print('batch: made 2nd reel:', await P1.locator('a[download$=".mp4"], a[download$=".webm"]').count(), '| youtube uploads:', len(ins2), '| scheduled:', ins2[0]['json']['status'].get('publishAt','')[:16] if ins2 else None, ins2[0]['json']['status']['privacyStatus'] if ins2 else None, '| fb scheduled:', bool(fb2) and fb2.get('at',0)>_tm.time()+600)
    if not (fb2 and fb2.get('at',0)>_tm.time()+600): print('DBG batch fb:', fb2 and {k:fb2[k] for k in fb2 if k!='token'}, _tm.time(), (await P1.inner_text('.rlx-grid'))[-600:].replace('\n',' | '))
    await P1.evaluate("localStorage.removeItem('jit_drv_tok')")
    GREQ.clear(); await P1.click('[data-a=ytRlDrive][data-i="0"]'); await P1.wait_for_timeout(600)
    print('drive asks its own permission:', await P1.evaluate("window.__gisLast"), '| youtube sign-in has no drive:', await P1.evaluate("(window.__gisScopes||[]).filter(s=>/youtube/.test(s)).every(s=>!/drive/.test(s))"))
    await P1.click('[data-a=ytRlDrive][data-i="0"]') if await P1.locator('[data-a=ytRlDrive][data-i="0"]').count() else None; await P1.wait_for_selector('a[href="https://drive.google.com/file/d/drvfile1/view"]',timeout=20000)
    fo=[g for g in GREQ if '/drive/v3/files?fields=id' in g['u']]; um=[g for g in GREQ if 'uploadType=resumable' in g['u'] and '/drive/' in g['u']][-1]; ub=[g for g in GREQ if 'upload_id=drv1' in g['u']][-1]
    print('drive: folder', fo[0]['json']['name'] if fo else None, '| file in folder:', um['json']['parents'], '| name:', um['json']['name'][:22], '| desc has caption:', 'Last zone clutch' in um['json'].get('description',''), '| bytes:', ub['len'])
    print('open colab link:', await P1.get_attribute('a[href*="colab.research.google.com"]','href'), '| next-step hint:', 'Run all' in await P1.inner_text('.ytv'))
    print('reel shown + download:', await P1.locator('a[download$=".mp4"],a[download$=".webm"]').count()>=1, '| reels data saved on phone:', await P1.evaluate("(localStorage.getItem('jit_yt')||'').includes('CLUTCH')"), '| prefs kept:', await P1.evaluate("JSON.parse(localStorage.getItem('jit_yt')).rlp.len"))
    await P1.click('[data-a=ytRlSet][data-k=src][data-v=file]'); await P1.set_input_files('input[data-pick=rl]','/home/claude/online/test/clip20.webm'); await P1.wait_for_timeout(400)
    print('files button (reels):', await P1.locator('.rlx-drop.has').count()==1, '| gallery + files buttons:', await P1.locator('#yt_rfile').count(), await P1.locator('input[data-pick=rl]').count())
    print('new file clears old reels:', await P1.locator('a[download]').count()==0)
    await P1.click('[data-a=ytRlSet][data-k=src][data-v=url]')
    # 2) report tab: asks for the analytics permission once, then shows stats
    await P1.click('.tabs [data-go=yt_rep]'); await P1.wait_for_selector('[data-a=ytScope]',timeout=10000); print('report asks permission once:', True); ERRS[:]=[e for e in ERRS if '403' not in e]
    await P1.evaluate("window.__gisScope='https://www.googleapis.com/auth/youtube openid'"); await P1.click('[data-a=ytScope]'); await P1.wait_for_selector('.ytv:has-text("tick the box")',timeout=10000); print('box not ticked → clear message:', True)
    await P1.evaluate("window.__gisScope=undefined")
    ANA['scope']='off'; await P1.click('[data-a=ytScope]'); await P1.wait_for_selector('.ytv:has-text("Enable")',timeout=10000); ta0=await P1.inner_text('.ytv'); await P1.wait_for_timeout(800)
    print('api disabled shows real reason:', 'YouTube Analytics API has not been used' in ta0 and 'Retry' in ta0, '| consent forced:', await P1.evaluate("window.__gisOpt.prompt"))
    ANA['scope']=True; await P1.click('[data-a=ytRepRe]'); await P1.wait_for_selector('.ytv:has-text("Doing great")',timeout=15000); print('retry after enabling works:', True); ERRS[:]=[e for e in ERRS if '403' not in e]
    tr=await P1.inner_text('.ytv')
    if 'Doing great' not in tr: print('DBG report:', tr[-500:].replace('\n',' | '))
    await P1.wait_for_selector('.rlx-week .wk-tile',timeout=15000); wk=await P1.inner_text('.rlx-week')
    print('weekly card:', '1,200' in wk or '1.2K' in wk or '1200' in wk, '| views up 50%:', '50%' in wk, '| subs +13:', '+13' in wk, '| top video:', 'Top video' in wk, '| tips:', wk.count('\n'), '| next-week button:', await P1.locator('.rlx-week [data-go=yt_reel]').count()==1)
    print('report search terms + verdicts:', 'jit is live' in tr and 'Doing great' in tr and 'Below normal' in tr and 'Wait 2 days' in tr, '| v1 avp:', '62% watched' in tr)
    await P1.click('[data-a=ytRepV][data-id=v1aaaaaaaaa]'); await P1.wait_for_selector('.ytv:has-text("jit 1v4 clutch")',timeout=8000); tv=await P1.inner_text('.ytv'); print('per video sources + words:', 'Suggested videos' in tv and 'jit 1v4 clutch' in tv)
    if not ('Suggested videos' in tv and 'jit 1v4 clutch' in tv): print('DBG rep:', tv[-700:].replace('\n',' | '))
    await P1.wait_for_selector('.ytv:has-text("Clutch reel")',timeout=10000); mt=await P1.inner_text('.ytv')
    print('report insta/fb:', '5.4K' in mt or '5,400' in mt or '5400' in mt, '| fb plays:', '2.2K' in mt or '2,222' in mt or '2222' in mt, '| best so far:', 'Best so far' in mt)
    if not ('Clutch reel' in mt): print('DBG meta rep:', mt[-600:])
    print('report saved nothing:', await P1.evaluate("Object.keys(localStorage).filter(k=>/yt/.test(k)).sort().join(',')"), '| stats text in storage:', await P1.evaluate("JSON.stringify(localStorage).includes('jit is live')"))
    # creators like you: admins only
    print('player cannot see creator finder:', await P1.locator('.rlx-cr').count()==0)
    r0=q1("select role from public.profiles where ign='LoneWolf';"); adminsql("update public.profiles set role='admin' where ign='LoneWolf';")
    await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_rep'); await P1.wait_for_selector('.rlx-cr',timeout=20000)
    await P1.click('[data-a=ytCrGo]'); await P1.wait_for_selector('.cr-row',timeout=20000); ct=await P1.inner_text('.rlx-cr')
    print('finder (girl gamers):', await P1.locator('.cr-row').count(), '| Riya bangla:', 'Riya Gaming' in ct, '| Ananya hindi:', 'Ananya Gamer Girl' in ct, '| not: own/inactive/big/non-FF/hidden/boy:', not any(x in ct for x in ['JIT IS LIVE','Pooja FF','Big Girl Gamer','Cooking Girl','Hidden Girl','Rocky']), '| searches:', CRS['n'])
    await P1.click('.cr-row [data-a=ytCrCopy] >> nth=0'); print('invite:', await toast(P1))
    await P1.click('[data-a=ytCrSet][data-k=girl]'); await P1.click('[data-a=ytCrGo]'); await P1.wait_for_selector('.cr-row:has-text("Rocky")',timeout=20000)
    print('all creators incl. Rocky:', await P1.locator('.cr-row').count(), '| sorted small first:', (await P1.inner_text('.cr-row >> nth=0')).split('\n')[0])
    n0=CRS['n']; await P1.click('[data-a=ytCrSet][data-k=girl]'); await P1.click('[data-a=ytCrGo]'); await P1.wait_for_selector('.cr-row',timeout=10000)
    print('cached (no new searches):', CRS['n']==n0, '| nothing in localStorage:', await P1.evaluate("!Object.keys(localStorage).some(k=>/cr/.test(k)&&k!=='jit_brand_logo')"))
    adminsql("update public.profiles set role='"+(r0 or 'player')+"' where ign='LoneWolf';")
    # 1) analyse sends the channel data to the AI (not saved) + 3) double-check shown
    adminsql("delete from public.yt_jobs;"); await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_an'); await P1.wait_for_selector('.ytv'); await P1.evaluate("window.__fnCalls=[]"); await P1.wait_for_selector('.ytv:has-text("channel stats will be used")',timeout=5000)
    await P1.click('[data-a=ytSrc][data-v=url]'); await P1.fill('[data-yi=url]','https://youtu.be/dQw4w9WgXcQ'); await P1.click('[data-a=ytGo]')
    await P1.wait_for_function("document.querySelectorAll('.yt-ti').length && !document.querySelector('.ytbusy')",timeout=40000)
    cb=await P1.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='analyze').pop()||{}).body.chan)"); print('chan sent to AI:', cb[:230])
    print('timing line shown:', '⏱' in await P1.inner_text('.ytv'))
    print('new analysis hides old answer at once:', await P1.evaluate("(()=>{var b=document.querySelector('[data-a=ytGo]');var before=document.querySelectorAll('.yt-ti').length;b.click();return before>0&&document.querySelectorAll('.yt-ti').length===0})()"))
    await P1.wait_for_function("!document.querySelector('.ytbusy')",timeout=40000)
    await P1.click('.tabs [data-go=yt_an]'); await P1.click('[data-a=ytMode2][data-v=fast]'); await P1.wait_for_timeout(300)
    print('fast mode saved on phone:', await P1.evaluate("JSON.parse(localStorage.getItem('jit_yt')).mode"), '| hint:', 'watches once' in await P1.inner_text('.ytv'))
    ta=await P1.inner_text('.ytv'); print('double-check + channel badge + facts:', 'AI double-checked' in ta and 'Your channel data used' in ta and 'map is Bermuda' in ta and 'What the AI saw' in ta)
    print('no ids/thumbs sent:', 'v1aaaaaaaaa' not in cb and 'img' not in cb)
    print('analyse has reels card:', await P1.locator('[data-a=ytAnToReel]').count()==1)
    await P1.click('.rlx-anc [data-a=ytBest]'); await P1.wait_for_selector('.rlx-anc .rlx-best:has-text("Saturday")',timeout=15000); print('best time from channel:', (await P1.inner_text('.rlx-anc .rlx-best')).replace('\n',' ').strip()[:80])
    await P1.evaluate("window.__fnCalls=[]"); await P1.click('[data-a=ytAnToReel]'); await P1.wait_for_selector('.rlx-card',timeout=30000)
    print('analyse → reels same video:', await P1.evaluate("JSON.stringify((window.__fnCalls.filter(c=>c.a==='clips').pop()||{}).body.url)"), '| on reels tab:', await P1.locator('.rlx-hero').count()==1)
    await P1.click('.tabs [data-go=yt_an]'); await P1.wait_for_selector('.yt-ti')
    await P1.click('.tabs [data-go=yt_pub]'); await P1.wait_for_selector('[data-a=ytDisc]')
    await P1.click('[data-a=ytDisc]'); await P1.wait_for_timeout(500); print('sign out forgets:', await P1.evaluate("localStorage.getItem('jit_yt_acct')===null&&localStorage.getItem('jit_yt_tok')===null"), 'Sign in with Google' in await P1.inner_text('.ytv'))
    # privacy: age consent before the profile + delete my account
    K=await ctxpage(b,errs,'kid'); await K.evaluate("window.__autoConsent=false")
    await K.wait_for_selector('[data-m=pinNew]'); await K.click('[data-m=pinNew]')
    await K.fill('#lg_ign','KidGamer'); await K.fill('#lg_uid','6600000066'); await K.fill('#lg_pin','1234'); await K.fill('#lg_pin2','1234'); await K.click('[data-a=pinRegister]')
    await K.wait_for_selector('.cs-card',timeout=15000); print('consent screen before profile:', q1("select count(*) from public.profiles where game_uid='6600000066';")=='0')
    await K.click('[data-a=consentOk]'); print('no choice:', await toast(K))
    await K.check('#cs_parent'); await K.click('[data-a=consentOk]'); print('parent name needed:', await toast(K))
    await K.fill('#cs_pname','Rina Das'); await K.click('[data-a=consentOk]'); print('read needed:', await toast(K))
    await K.check('#cs_read'); await K.click('[data-a=consentOk]'); await K.wait_for_selector('.hero',timeout=15000)
    print('consent saved + profile made:', q1("select c.age||'/'||c.parent_name||'/'||p.ign from public.consents c join public.profiles p on p.id=c.user_id where p.game_uid='6600000066';"))
    await K.reload(); await K.wait_for_selector('.hero',timeout=15000); print('not asked again:', await K.locator('.cs-card').count()==0)
    await K.click('.tabs [data-go=profile]'); await K.wait_for_selector('[data-a=delAcct]'); await K.click('[data-a=delAcct]')
    await K.fill('#del_word','nope'); await K.click('[data-a=delAcctGo]'); print('wrong word:', await toast(K))
    await K.fill('#del_word','delete'); await K.click('[data-a=delAcctGo]'); await K.wait_for_selector('[data-m=pinNew],#lg_uid',timeout=15000)
    print('deleted:', await toast(K), '| rows left:', q1("select (select count(*) from auth.users where email like '%6600000066%')+(select count(*) from public.profiles where game_uid='6600000066')+(select count(*) from public.consents c where not exists(select 1 from auth.users u where u.id=c.user_id));"), '| jit_ keys:', await K.evaluate("Object.keys(localStorage).filter(k=>/^jit_/.test(k)).length"))
    await K.click('[data-m=pin]') if await K.locator('[data-m=pin]').count() else None
    await K.fill('#lg_uid','6600000066'); await K.fill('#lg_pin','1234'); await K.click('[data-a=pinLogin]'); print('old login gone:', (await toast(K))[:50])
    await K.close()
    # YouTube access request (Google app in Testing)
    await P1.wait_for_selector('.yt-acc',timeout=10000); print('access card under connect:', await P1.locator('.yt-acc [data-a=ytAccAsk]').count()==1)
    await P1.fill('#yt_acc_em','bad'); await P1.click('[data-a=ytAccAsk]'); print('bad email:', await toast(P1))
    await P1.fill('#yt_acc_em',' Wolf.Gamer@Gmail.com '); await P1.click('[data-a=ytAccAsk]'); await P1.wait_for_selector('.yt-acc:has-text("Waiting")',timeout=10000)
    print('request saved pending:', q1("select email||'/'||status from public.yt_access;"))
    r0=q1("select role from public.profiles where ign='LoneWolf';"); adminsql("update public.profiles set role='admin' where ign='LoneWolf';")
    await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_an'); await P1.wait_for_selector('.ytv'); await P1.click('summary:has-text("YouTube Studio settings")'); await P1.wait_for_selector('.yt-accadm textarea',timeout=20000)
    print('admin: no request card:', await P1.locator('.yt-acc').count()==0 or 'yt_pub', '| list:', await P1.input_value('#yt_acc_list'), '|', (await P1.inner_text('.yt-accadm')).split('\n')[1])
    await P1.click('[data-a=ytAccCopy]'); print('copy:', (await toast(P1))[:40])
    await P1.click('[data-a=ytAccMark]'); await P1.wait_for_selector('.yt-accadm:has-text("No new requests")',timeout=10000); print('marked:', q1("select status from public.yt_access;"))
    await P1.check('#yta_open'); await P1.click('[data-a=ytAdminSave]'); await P1.wait_for_timeout(800)
    adminsql("update public.profiles set role='"+(r0 or 'player')+"' where ign='LoneWolf';")
    await P1.reload(); await P1.wait_for_timeout(1500); await P1.goto('http://127.0.0.1:8765/#yt_pub'); await P1.wait_for_selector('[data-a=ytConnect]',timeout=20000); await P1.wait_for_timeout(800)
    print('open = card hidden:', await P1.locator('.yt-acc').count()==0)
    print('ytOpen saved:', q1("select config->>'ytOpen' from public.app_settings where id=1;")); adminsql("update public.app_settings set config=config-'ytOpen';")
    # back to tournaments
    await P1.click('.menuBtn'); await P1.click('[data-a=menuGo][data-v=t]'); await P1.wait_for_selector('.hero'); print('back to tournaments tabs:', await P1.locator('.tabs .tab').count())
    await P1.goto('http://127.0.0.1:8765/#yt_th'); await P1.wait_for_timeout(1500); print('old #yt_th link goes home:', await P1.locator('.hero').count()>0)
    print('ERRORS',errs)
    await b.close()
try:
    asyncio.run(main())
finally:
    print('PAGE ERRORS', ERRS)
