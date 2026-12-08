// Minimal stand-in for supabase-js v2 used only in tests. Talks to bridge.py.
(function(){
  function api(op){return fetch('http://127.0.0.1:8765/api',{method:'POST',body:JSON.stringify(op)}).then(function(r){return r.json()})}
  function createClient(){
    var session=null;try{session=JSON.parse(localStorage.getItem('mock.session')||'null')}catch(e){}
    var listeners=[];
    function setSession(s){session=s;try{localStorage.setItem('mock.session',JSON.stringify(s))}catch(e){}listeners.forEach(function(f){f(s?'SIGNED_IN':'SIGNED_OUT',s)})}
    function uidOf(){return session&&session.user.id}
    function builder(table){
      var op={table:table,eq:[]};
      var b={
        select:function(c){op.kind='select';if(c&&c!=='*')op.cols=c;return b},
        range:function(a,z){op.from=a;op.to=z;return b},
        insert:function(rows){op.kind='insert';op.rows=rows;return b},
        upsert:function(rows,o){op.kind='upsert';op.rows=rows;o=o||{};op.onConflict=o.onConflict;op.ignoreDuplicates=o.ignoreDuplicates;return b},
        update:function(v){op.kind='update';op.values=v;return b},
        delete:function(){op.kind='delete';return b},
        eq:function(c,v){op.eq.push([c,v]);return b},in:function(c,v){op.eq.push([c,v.slice()]);return b},
        order:function(){return b},limit:function(){return b},
        then:function(res,rej){op.user=uidOf();window.__mockCalls=(window.__mockCalls||0)+1;window.__mockPending=(window.__mockPending||0)+1;return api(op).then(function(r){window.__mockPending--;return {data:r.data,error:r.error||null}},function(e){window.__mockPending--;throw e}).then(res,rej)}
      };
      return b;
    }
    return {
      auth:{
        getSession:function(){return Promise.resolve({data:{session:session},error:null})},
        signUp:function(c){return api({kind:'signup',email:c.email,password:c.password}).then(function(r){if(r.error)return {data:{},error:r.error};var s={user:r.data.user};if(window.__mockConfirm){return {data:{user:r.data.user,session:null},error:null}}setSession(s);return {data:{user:r.data.user,session:s},error:null}})},
        signInWithPassword:function(c){return api({kind:'signin',email:c.email,password:c.password}).then(function(r){if(r.error)return {data:{},error:r.error};var s={user:r.data.user};setSession(s);return {data:{session:s},error:null}})},
        updateUser:function(c){return api({kind:'updatepw',password:c.password,user:uidOf()}).then(function(){return {data:{},error:null}})},
        signOut:function(){setSession(null);return Promise.resolve({error:null})},
        signInWithOAuth:function(c){window.__oauth=c;return Promise.resolve({data:{url:'https://accounts.google.com/x'},error:null})},
        exchangeCodeForSession:function(c){window.__exch=c;return Promise.resolve({data:{},error:{message:'no code verifier'}})},
        resetPasswordForEmail:function(e,o){window.__reset={email:e,opt:o};return Promise.resolve({data:{},error:null})},
        onAuthStateChange:function(f){listeners.push(f);return {data:{subscription:{unsubscribe:function(){}}}}}
      },
      from:builder,
      storage:{from:function(b){return {
        upload:function(path,blob,o){window.__uploads=window.__uploads||[];window.__uploads.push({bucket:b,path:path,size:blob.size,type:(o&&o.contentType)||blob.type});return Promise.resolve({data:{path:path},error:null})},
        getPublicUrl:function(path){return {data:{publicUrl:'https://test.local/storage/v1/object/public/'+b+'/'+path}}},
        list:function(){return Promise.resolve({data:[],error:null})},
        remove:function(ps){window.__removed=(window.__removed||[]).concat(ps.map(function(x){return b+'/'+x}));return Promise.resolve({data:[],error:null})},
        createSignedUrl:function(p){return Promise.resolve({data:{signedUrl:'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22200%22 height=%22120%22><rect width=%22200%22 height=%22120%22 fill=%22%23345%22/><text x=%2210%22 y=%2260%22 fill=%22white%22>'+encodeURIComponent(p)+'</text></svg>'},error:null})}}}},
      functions:{invoke:function(name,o){o=o||{};var a=(name.split('a=')[1]||'').split('&')[0];window.__fnCalls=window.__fnCalls||[];var __cors=["authorization", "x-client-info", "apikey", "content-type", "x-up-url", "x-up-off", "x-up-final", "x-up-seq", "x-up-size", "x-up-mime"];var __bad=Object.keys(o.headers||{}).filter(function(h){return __cors.indexOf(h.toLowerCase())<0});if(__bad.length)return Promise.resolve({data:null,error:{message:'Failed to send a request to the Edge Function',context:null}});window.__fnCalls.push({a:a,h:o.headers||{},size:o.body&&o.body.size,body:o.body&&!o.body.size?o.body:null});
        function err(m){return Promise.resolve({data:null,error:{message:'Edge Function returned a non-2xx status code',context:{json:function(){return Promise.resolve({error:m})}}}})}
        function ok(d){return new Promise(function(r){setTimeout(function(){r({data:d,error:null})},60)})}
        if(window.__fnDown)return Promise.resolve({data:null,error:{message:'Failed to send a request to the Edge Function'}});
        if(a==='start'){window.__upGot=0;return ok({url:'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=t',chunk:65536})}
        if(a==='query')return ok({status:'active',received:window.__upGot||0});
        if(a==='chunk')return (async function(){var off=+o.headers['x-up-off'];window.__upLive=(window.__upLive||0)+1;await new Promise(function(r){setTimeout(r,60)});window.__upMax=Math.max(window.__upMax||0,window.__upLive);for(var w=0;w<200&&off>(window.__upGot||0);w++)await new Promise(function(r){setTimeout(r,20)});window.__upLive--;if(off!==(window.__upGot||0))return err('Upload piece failed (400): offset mismatch');window.__upGot=off+o.body.size;
          if(window.__chunkFail>0&&off>0){window.__chunkFail--;return err('network lost')}
          if(o.headers['x-up-final']==='1')return ok({ok:true,file:{name:'files/t1',uri:'https://generativelanguage.googleapis.com/v1beta/files/t1',mime:'video/mp4',state:'PROCESSING'}});return ok({ok:true})})();
        if(a==='loc'){(window.__locCalls=window.__locCalls||[]).push(o.body);return ok({source:'en',items:{hi:{title:'1 बनाम 4 क्लच #freefire',description:'हिंदी विवरण'},bn:{title:'১ বনাম ৪ ক্লাচ #freefire',description:'বাংলা বিবরণ'}}})}
        if(a==='metaPut'){var mm=o.headers&&o.headers['x-up-mime'];(window.__metaPuts=window.__metaPuts||[]).push(mm);if(mm!=='image/jpeg')window.__metaPut={size:o.body&&o.body.size,mime:mm};var ext=mm==='image/jpeg'?'jpg':'mp4';return ok({url:'https://p.supabase.co/storage/v1/object/public/reels-tmp/u1/x.'+ext,path:'u1/x.'+ext})}
        if(a==='metaFb'){window.__metaFb=o.body;return ok({id:'fbreel1'})}
        if(a==='metaDel'){window.__metaDel=(o.body||{}).path;return ok({ok:true})}
        if(a==='state'){window.__stateN=(window.__stateN||0)+1;return ok({state:window.__stateN>1?'ACTIVE':'PROCESSING'})}
        if(a==='frames'){var fr=[];['#c0392b','#2980b9','#27ae60'].forEach(function(c){var cv=document.createElement('canvas');cv.width=640;cv.height=360;var x=cv.getContext('2d');x.fillStyle=c;x.fillRect(0,0,640,360);x.fillStyle='#fff';x.fillRect(200,100,240,160);fr.push(cv.toDataURL('image/jpeg',0.8))});return ok({frames:fr})}
        if(a==='refs'){var rb=o.body||{};if(window.__noYtKey&&!rb.url)return err('no_yt_key');var rr=[];for(var k=0;k<6;k++)rr.push({id:'ref'+k+'xxxxxxx'.slice(0,8-String(k).length),title:'Ref '+k,channel:'C'+k,views:(6-k)*100000,thumb:'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22160%22 height=%2290%22><rect width=%22160%22 height=%2290%22 fill=%22%23'+['c0392b','8e44ad','2980b9','16a085','d35400','2c3e50'][k]+'%22/></svg>'});return ok({refs:rr})}
        if(a==='design'){var db=o.body||{};return api({kind:'rpc',fn:'yt_take_thumb',args:{p_source:String(db.text||'x')},user:uidOf()}).then(function(r){if(r.error)return err(/yt_limit/.test(r.error.message)?'yt_limit':r.error.message);
            return ok({job:r.data,engine:'cloudflare',design:{style_notes:'Big face on one side, huge 3D title on the other, bright purple-orange colours.',headline:'1V4 CLUTCH',sub:'LAST ZONE',text_side:'left',person_side:'right',palette:['#FFB000','#8A2BE2','#00E5FF'],text_style:'3d',scene:'neon arena'}})})}
        if(a==='gen'){var gb=o.body||{};return api({kind:'rpc',fn:'yt_thumb_gen',args:{p_id:gb.job},user:uidOf()}).then(function(r){if(r.error)return err('yt_limit');
            var cv=document.createElement('canvas');cv.width=1280;cv.height=720;var x=cv.getContext('2d'),g=x.createLinearGradient(0,0,1280,720);g.addColorStop(0,'#2b0a5e');g.addColorStop(0.5,'#c2185b');g.addColorStop(1,'#ff9800');x.fillStyle=g;x.fillRect(0,0,1280,720);
            for(var i=0;i<40;i++){x.fillStyle='rgba(255,255,255,'+(Math.random()*0.5)+')';x.beginPath();x.arc(700+Math.random()*560,Math.random()*720,Math.random()*6+1,0,7);x.fill()}
            x.fillStyle='#1b1b1b';x.beginPath();x.arc(960,300,110,0,7);x.fill();x.beginPath();x.ellipse(960,690,230,280,0,0,7);x.fill();x.fillStyle='#f1c27d';x.beginPath();x.arc(960,300,92,0,7);x.fill();
            return ok({image:cv.toDataURL('image/jpeg',0.9),engine:'cloudflare',withFace:!!gb.face})})}
        if(a==='poster'){var pb=o.body||{};if(window.__noBill)return err('no_free');var W=1080,H=pb.fmt==='story'?1920:pb.fmt==='square'?1080:1350;
            var cv3=document.createElement('canvas');cv3.width=W;cv3.height=H;var x3=cv3.getContext('2d');x3.fillStyle='#123';x3.fillRect(0,0,W,H);x3.fillStyle='#FFD21F';x3.fillRect(80,260,W-160,300);x3.fillStyle='#111';x3.font='bold 120px sans-serif';x3.textAlign='center';x3.fillText((pb.text||{}).head1||'',W/2,400);x3.fillStyle='#E8141B';x3.fillText((pb.text||{}).head2||'',W/2,530);x3.fillStyle='#fff';x3.font='bold 60px sans-serif';x3.fillText('GEMINI '+pb.fmt,W/2,H-200);
            return api({kind:'rpc',fn:'yt_take_promo',args:{},user:uidOf()}).then(function(r){if(r.error)return err(r.error.message);return ok({image:cv3.toDataURL('image/jpeg',0.85),engine:'phoenix',overlay:true})})}
        if(a==='bg'){window.__bgN=(window.__bgN||0)+1;var bb=o.body||{};var pals=[['#0b3d91','#f39c12','#1abc9c'],['#2c0b4d','#ff2e88','#22e7ff'],['#3d1a00','#ff7a00','#ffd21f']][window.__bgN%3];
            var cv2=document.createElement('canvas');cv2.width=896;cv2.height=1120;var x2=cv2.getContext('2d'),g2=x2.createLinearGradient(0,0,0,1120);g2.addColorStop(0,pals[0]);g2.addColorStop(0.6,pals[1]);g2.addColorStop(1,'#111');x2.fillStyle=g2;x2.fillRect(0,0,896,1120);
            x2.fillStyle='rgba(0,0,0,.55)';x2.beginPath();x2.moveTo(0,800);for(var q=0;q<=14;q++)x2.lineTo(64*q,700+Math.random()*120);x2.lineTo(896,1120);x2.lineTo(0,1120);x2.fill();
            x2.fillStyle=pals[2];for(var q2=0;q2<5;q2++){var px=100+Math.random()*700,py=150+Math.random()*300;x2.beginPath();x2.arc(px,py,30,Math.PI,0);x2.fill();x2.fillRect(px-2,py,4,50)}
            return api({kind:'rpc',fn:'yt_take_promo',args:{},user:uidOf()}).then(function(r){if(r.error)return err(r.error.message);return ok({image:cv2.toDataURL('image/jpeg',0.85),engine:'cloudflare'})})}
        if(a==='clips'){var cb=o.body||{};
          return api({kind:'rpc',fn:'yt_take_quota',args:{p_kind:cb.src,p_source:cb.src==='url'?cb.url:(cb.fname||'video'),p_lang:cb.lang||'hinglish'},user:uidOf()}).then(function(r){
            if(r.error)return err(/yt_limit/.test(r.error.message)?'yt_limit':r.error.message);
            var L=cb.len||45,res={clips:[{s:3,e:3+Math.min(L,9),hook:'1v4 CLUTCH',title:'Insane 1v4',caption:'Last zone clutch #freefire #shorts',why:'clutch at low HP',score:92,peaks:[8],skip:[{s:5.5,e:7.5}],subs:[{t:4,text:'bhai dekho ye clutch'},{t:7,text:'last zone mein'}]},{s:14,e:19,hook:'BOOYAH',title:'Booyah',caption:'#booyah',why:'win',score:80,subs:[]}],parts:1,partsOk:1,timing:{ai:20}};
            setTimeout(function(){api({kind:'rpc',fn:'yt_finish',args:{p_id:r.data,p_ok:true,p_result:res,p_error:'',p_title:''},user:uidOf()})},window.__fnSlow||800);
            return ok({job:r.data,parts:1})})}
        if(a==='analyze'){var b=o.body||{};var src=b.src==='url'?b.url:(b.fname||'video');
          return api({kind:'rpc',fn:'yt_take_quota',args:{p_kind:b.src,p_source:src,p_lang:b.lang||'hinglish'},user:uidOf()}).then(function(r){
            if(r.error)return err(/yt_limit/.test(r.error.message)?'yt_limit':/yt_busy/.test(r.error.message)?'yt_busy':r.error.message);
            var job=r.data;var res={timing:{data:2,ai:30,check:b.mode==='fast'?0:25,retries:0},checked:b.mode!=='fast',fixes:['map is Bermuda'],facts:[{t:'07:45',what:'1 vs 4 clutch in last zone'}],used_chan:!!b.chan,summary:'Squad match on Bermuda, a 1v4 clutch at the end.',game:'Free Fire',video_type:'gameplay',
              titles:['1 vs 4 CLUTCH 😱 last zone Booyah','Solo vs Squad on Bermuda — insane ending','Ye 1v4 dekh ke dimag hil jayega','Last zone 1v4 with only M1887','Best Free Fire clutch of my life','Win ₹500 daily with this app'],
              description:'Last zone mein 1 vs 4 clutch!\nPoora match dekho.\n\n00:00 Start\n02:10 First fight\n07:45 1v4 clutch\n\nLike, subscribe & join our free tournaments!',
              tags:['free fire','free fire 1v4','1 vs 4 clutch','free fire clutch','bermuda','booyah','free fire hindi','ff max','solo vs squad','free fire tips','earn money online'],
              hashtags:['#freefire','#1v4','#booyah'],chapters:[{t:'00:00',label:'Start'},{t:'07:45',label:'1v4 clutch'}],
              thumbnail:[{text:'1 VS 4 😱',sub:'LAST ZONE',frame:'00:01',emotion:'shock',colors:'yellow red'},{text:'IMPOSSIBLE?',sub:'',frame:'00:02',emotion:'hype',colors:'cyan'}],
              best_moments:[{t:'07:45',why:'1v4 clutch with low HP'}],scores:{hook:7,seo:8,thumbnail_potential:9},tips:['Start with the clutch in the first 5 seconds','Add a face reaction'],model:'test'};
            setTimeout(function(){api({kind:'rpc',fn:'yt_finish',args:{p_id:job,p_ok:true,p_result:res,p_error:'',p_title:b.src==='url'?'Test YouTube video':src},user:uidOf()})},window.__fnSlow||800);
            return ok({job:job,title:b.src==='url'?'Test YouTube video':'',source:src})})}
        return err('Unknown action')}},
      rpc:function(fn,args){return api({kind:'rpc',fn:fn,args:args||{},user:uidOf()}).then(function(r){return {data:r.data,error:r.error||null}})},
      channel:function(){var c={on:function(){return c},subscribe:function(){return c}};return c}
    };
  }
  window.supabase={createClient:createClient};
})();
