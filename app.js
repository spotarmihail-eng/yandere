const $=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage['u:'+USER+':'+k])}catch{return d}};
const save=(k,v)=>localStorage['u:'+USER+':'+k]=JSON.stringify(v);
const cfg={c1:'#2b0a2e',c2:'#c2185b',side:false,anim:true,radius:14,game:false,engine:'https://www.google.com/search?q=',block:true,sleep:'15',bar:true,memcap:'0',walls:[],restore:'new',https:true,widgets:true,city:'',gest:true,autoTheme:false,dayT:'sakura',nightT:'night',...load('cfg',{})};
let ml=0;
let marks=load('marks',[]),hist=load('hist',[]),tabs=[],cur;

const toUrl=q=>/^https?:\/\//i.test(q)?q:/^[^\s]+\.[^\s]{2,}$/.test(q)?'https://'+q:cfg.engine+encodeURIComponent(q);
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}

function newTab(url){const t={url:'',title:'Новая вкладка',used:Date.now(),fresh:true};tabs.push(t);select(t);if(url)go(url);else $('search').focus()}
function sleep(t){if(t===cur||!t.view||t.playing)return 0;drop(t);return 1}
function select(t){$('findbar').hidden=true;const old=cur;if(old)old.used=Date.now();cur=t;if(cfg.game&&old&&old!==t&&sleep(old))toast('Прошлая вкладка уснула');if(t.url&&!t.view)wake(t);draw()}
function wake(t){
  const v=t.view=document.createElement('webview');
  v.setAttribute('partition',PART);v.setAttribute('allowpopups','');v.src=t.url;
  const nav=()=>{t.url=v.getURL();draw()};
  v.addEventListener('dom-ready',()=>ready(t));
  v.addEventListener('console-message',e=>{if(e.message&&e.message.startsWith('YGEST:'))gesture(t,e.message.slice(6))});
  v.addEventListener('did-finish-load',()=>{if(t.scroll&&(t.scroll[0]||t.scroll[1])){const [x,y]=t.scroll;t.scroll=null;[0,900].forEach(ms=>setTimeout(()=>{if(t.view===v)v.executeJavaScript(`scrollTo(${x},${y})`).catch(()=>{})},ms))}});
  v.addEventListener('found-in-page',e=>{if(t===cur)$('fcnt').textContent=e.result.matches?`${e.result.activeMatchOrdinal}/${e.result.matches}`:'0'});
  v.addEventListener('did-fail-load',e=>{if(e.isMainFrame&&e.errorCode!==-3&&cfg.https&&/^https:/.test(e.validatedURL||''))toast('Страница не загрузилась. Если сайт без HTTPS, отключите «Только HTTPS» в настройках',6000)});
  v.addEventListener('did-navigate',nav);v.addEventListener('did-navigate-in-page',e=>e.isMainFrame&&nav());
  v.addEventListener('page-title-updated',e=>{t.title=e.title;
    hist=[{url:v.getURL(),title:e.title},...hist.filter(h=>h.url!==v.getURL())].slice(0,100);save('hist',hist);draw()});
  v.addEventListener('did-stop-loading',()=>{
    if(!/^https:\/\/accounts\.google\.com\//.test(v.getURL()))return;
    v.executeJavaScript('document.body.innerText').then(x=>{if(/небезопас|not secure|disallowed/i.test(x||''))toast('Google не пускает в этот браузер. Войдите на сайте по почте и паролю или через Microsoft/Apple',9000)}).catch(()=>{});
  });
  v.addEventListener('media-started-playing',()=>t.playing=true);
  v.addEventListener('media-paused',()=>t.playing=false);
  $('views').append(v);
}
function go(q){q=q.trim();if(!q)return;cur.url=toUrl(q);cur.title=q;if(cur.view)cur.view.src=cur.url;else wake(cur);draw()}
function close(t){const i=tabs.indexOf(t);if(t.url){reopenStack.push({url:t.url,title:t.title});if(reopenStack.length>20)reopenStack.shift()}t.view?.remove();tabs.splice(i,1);if(!tabs.length){cur=null;return newTab()}if(t===cur)select(tabs[Math.max(0,i-1)]);else draw()}

function draw(){
  $('tabs').replaceChildren(...[...tabs.filter(t=>t.pin),...tabs.filter(t=>!t.pin)].map(t=>{
    const d=document.createElement('div'),s=document.createElement('span');
    d.className='tab'+(t===cur?' on':'')+(t.url&&!t.view?' sleep':'')+(t.fresh?' new':'')+(t.pin?' pin':'');t.fresh=false;
    d.style.borderBottom=t.grp?`3px solid ${t.grp}`:'';
    s.textContent=t.pin?(t.title||'•')[0].toUpperCase():t.title;d.title=t.title;d.onclick=()=>select(t);
    d.onauxclick=e=>{if(e.button===1)close(t)};d.oncontextmenu=e=>{e.preventDefault();tabMenu(t,e.clientX,e.clientY)};
    d.append(s);if(!t.pin)d.append(button('×',e=>{e.stopPropagation();close(t)}));return d;
  }),button('+',()=>newTab()));
  if(split&&(!tabs.includes(split)||split===cur))split=null;
  tabs.forEach(t=>{const v=t.view;if(!v)return;v.classList.toggle('on',t===cur||t===split);v.classList.toggle('l',!!split&&t===cur);v.classList.toggle('r',t===split)});
  $('home').hidden=!!cur.url;
  if(document.activeElement!==$('address'))$('address').value=cur.url;
  document.body.classList.toggle('web',!!cur.url);runFx();saveSession();
  $('star').textContent=marks.some(m=>m.url===cur.url)?'♥':'♡';
  $('marks').replaceChildren(...marks.map(m=>button(m.title.slice(0,28),()=>go(m.url))));
  $('history').replaceChildren(...hist.slice(0,30).map(h=>button(h.title,()=>go(h.url))));
}
let fxId;
function apply(){
  const r=document.documentElement.style;
  r.setProperty('--c1',cfg.c1);r.setProperty('--c2',cfg.c2);r.setProperty('--r',cfg.radius+'px');
  const th=allThemes().find(t=>t.id===cfg.bg),bg=$('bg').style,img=th&&imgOf(th);
  bg.backgroundImage=img?`linear-gradient(rgba(0,0,0,${th.dim}),rgba(0,0,0,${th.dim+.15})),url(${img})`:'';bg.backgroundPosition=th?th.pos:'';
  if((th&&th.id)!==fxId){fxId=th&&th.id;setFx(th&&th.fx)}runFx();
  document.body.classList.toggle('side',cfg.side);document.body.classList.toggle('bar',cfg.bar);document.body.classList.toggle('still',!cfg.anim||cfg.game||ml>=2);document.body.classList.toggle('game',cfg.game);$('gamebtn').classList.toggle('on',cfg.game);
  for(const k in cfg){const e=$(k);if(e)e[e.type==='checkbox'?'checked':'value']=cfg[k]}
  app.block(cfg.block||cfg.game);app.httpsOnly(cfg.https);save('cfg',cfg);
}
for(const k in cfg)if(k!=='game')$(k)?.addEventListener('input',e=>{const el=e.target;cfg[k]=el.type==='checkbox'?el.checked:el.value;if(k==='c1'||k==='c2')cfg.bg='';apply()});
const look=(t)=>`linear-gradient(135deg,${t.c1}99,${t.c2}55),url(bg/t/${t.id}.jpg)`;
if(cfg.bg===undefined)cfg.bg=({'#2b0a2e':'yandere','#6d3b63':'sakura','#0b1026':'night','#06283d':'ocean','#4a1942':'sunset','#0b2b20':'forest'})[cfg.c1]||'';
const FXP={sparks:{g:['•','✦'],c:'#ffb347',m:'rise',n:28,s:[6,16],v:[20,45]},petals:{g:['🌸','✿'],c:'#ffb7d5',m:'fall',n:22,s:[14,24],v:[25,50]},stars:{g:['✦','✧','·'],c:'#cfd2ff',m:'twinkle',n:36,s:[8,16],v:[0,0]},rain:{g:['|','·'],c:'#9aa7b5',m:'fall',n:40,s:[10,16],v:[160,260]},hearts:{g:['♡','♥'],c:'#ff8aa8',m:'rise',n:20,s:[12,24],v:[18,38]},snow:{g:['❄','•'],c:'#ffffff',m:'fall',n:30,s:[8,16],v:[15,35]},bubbles:{g:['○','◦'],c:'#bfefff',m:'rise',n:24,s:[8,22],v:[18,38]}};
const thumbs={};let full={id:'',url:'',req:''},themesDrawn=false;
const allThemes=()=>[...THEMES,...cfg.walls.map(w=>({...w,fx:FXP[w.fxk]||null}))];
function imgOf(t){
  if(!t.custom)return `bg/${t.id}.jpg`;
  if(full.id===t.id)return full.url;
  if(full.req!==t.id){full.req=t.id;app.wallGet(t.id,'full').then(u=>{full={id:t.id,url:u,req:t.id};apply()})}
  return null;
}
function wallLoad(){for(const w of cfg.walls)if(!thumbs[w.id])app.wallGet(w.id,'thumb').then(u=>{if(u){thumbs[w.id]=u;drawThemes()}})}
function ensureThemes(){if(themesDrawn)return;themesDrawn=true;drawThemes();wallLoad()}
function drawThemes(){
  $('themes').replaceChildren(...allThemes().map(t=>{
    const btn=button(t.n,()=>{cfg.c1=t.c1;cfg.c2=t.c2;cfg.bg=t.id;apply()}),u=t.custom?thumbs[t.id]:`bg/t/${t.id}.jpg`;
    btn.style.background=`linear-gradient(135deg,${t.c1}99,${t.c2}55)${u?`,url(${u})`:''} center/cover`;
    if(t.custom){const x=document.createElement('span');x.textContent='×';x.className='del';x.title='Удалить обои';
      x.onclick=e=>{e.stopPropagation();app.wallDel(t.id);cfg.walls=cfg.walls.filter(w=>w.id!==t.id);if(cfg.bg===t.id)cfg.bg='';drawThemes();apply()};btn.append(x)}
    return btn;
  }));
}
const hsv=(r,g,b)=>{r/=255;g/=255;b/=255;const m=Math.max(r,g,b),d=m-Math.min(r,g,b);let h=0;
  if(d){h=m===r?((g-b)/d)%6:m===g?(b-r)/d+2:(r-g)/d+4;h*=60;if(h<0)h+=360}return[h,m?d/m:0,m]};
const rgbHex=(h,s,v)=>{const f=n=>{const k=(n+h/60)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1))};return'#'+[f(5),f(3),f(1)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')};
$('wadd').onclick=async()=>{
  const r=await app.wallAdd();if(!r)return;
  const [h,sa,v]=hsv(...r.rgb),lum=(.3*r.rgb[0]+.59*r.rgb[1]+.11*r.rgb[2])/255;
  const t={id:r.id,n:r.name||'Мои обои',c1:rgbHex(h,Math.min(1,sa+.1),.17),c2:rgbHex(h,Math.min(1,sa+.2),Math.max(.45,Math.min(.8,v))),dim:Math.round(Math.min(.7,.22+Math.max(0,lum-.35))*100)/100,pos:r.port?'50% 22%':'center',fxk:$('wfx').value,custom:true};
  cfg.walls.push(t);thumbs[t.id]=await app.wallGet(t.id,'thumb');cfg.c1=t.c1;cfg.c2=t.c2;cfg.bg=t.id;drawThemes();apply();toast('Обои добавлены');
};
const cv=$('fx'),g=cv.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
let W=0,H=0,P=[],T=null,raf=0,last=0,tm=0;
const rnd=(a,b)=>a+Math.random()*(b-a);
function size(){W=cv.width=innerWidth;H=cv.height=innerHeight}
addEventListener('resize',size);size();
function mk(init){const f=T,rise=f.m==='rise';
  return{x:rnd(0,W),y:init||f.m==='twinkle'?rnd(0,H):rise?H+30:-30,s:rnd(...f.s),v:rnd(...f.v),ph:rnd(0,6.28),w:rnd(.4,1.4),ch:f.g[Math.floor(Math.random()*f.g.length)]}}
const sprites=new Map();
function spr(ch,sz){const s=Math.round(sz),k=ch+s,e=sprites.get(k);if(e)return e;const c=document.createElement('canvas');c.width=c.height=Math.ceil(s*1.7);const x=c.getContext('2d');x.font=s+'px serif';x.fillStyle=T.c;x.textBaseline='top';x.fillText(ch,0,0);sprites.set(k,c);return c}
function setFx(f){T=f||null;P=[];sprites.clear();if(T)for(let i=0;i<T.n;i++)P.push(mk(true))}
function loop(now){
  raf=requestAnimationFrame(loop);if(now-last<34)return;const dt=Math.min(.05,(now-last)/1000);last=now;tm+=dt;
  g.clearRect(0,0,W,H);g.fillStyle=T.c;
  for(const p of P){
    if(T.m!=='twinkle'){
      p.y+=(T.m==='rise'?-p.v:p.v)*dt;p.x+=Math.sin(tm*p.w+p.ph)*10*dt*(T.g[0]==='|'?0:1);
      if(p.y<-40||p.y>H+40)Object.assign(p,mk(false));
    }
    g.globalAlpha=.35+.5*Math.abs(Math.sin(tm*p.w+p.ph));
    g.drawImage(spr(p.ch,p.s),p.x,p.y);
  }
}
function runFx(){
  const on=T&&cfg.anim&&!cfg.game&&ml<2&&!reduce&&!document.hidden&&document.hasFocus()&&cur&&!cur.url;
  if(on&&!raf){last=performance.now();raf=requestAnimationFrame(loop)}
  else if(!on&&raf){cancelAnimationFrame(raf);raf=0;g.clearRect(0,0,W,H)}
}
document.addEventListener('visibilitychange',runFx);const foc=()=>{document.body.classList.toggle('blur',!document.hasFocus());runFx()};addEventListener('focus',foc);addEventListener('blur',foc);
let tt;function toast(m,ms){const e=$('toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,ms||2800)}
function setGame(v){
  cfg.game=v;apply();
  if(v){const n=tabs.reduce((a,t)=>a+sleep(t),0);draw();toast(`🎮 Игровой режим: усыплено вкладок — ${n}, анимации и фон выключены`)}
  else toast('Игровой режим выключен');
}
$('gamebtn').onclick=()=>setGame(!cfg.game);$('game').onchange=e=>setGame(e.target.checked);
function addMarks(items){
  const have=new Set(marks.map(m=>m.url)),add=items.filter(i=>!have.has(i.url));
  marks=[...marks,...add];save('marks',marks);draw();toast(`Добавлено закладок: ${add.length}`);
}
$('scan').onclick=async()=>{
  const r=await app.bookmarks(),box=$('imports');
  if(!r.length){box.textContent='Закладки не найдены';return}
  box.replaceChildren(...r.map(b=>button(`${b.name}: ${b.items.length} шт. — перенести`,()=>addMarks(b.items))));
};
$('file').onclick=()=>$('pick').click();
$('pick').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const doc=new DOMParser().parseFromString(await f.text(),'text/html');
  addMarks([...doc.querySelectorAll('a[href^="http"]')].map(a=>({url:a.href,title:a.textContent.trim()||a.href})));
  e.target.value='';
};
const permQ=[];
function showPerm(){
  const r=permQ[0],bar=$('perm');if(!r){bar.hidden=true;return}
  const w=[r.types.includes('audio')&&'микрофон',r.types.includes('video')&&'камеру'].filter(Boolean).join(' и ')||'микрофон или камеру';
  bar.querySelector('span').textContent=r.perm==='media'?`${r.site} хочет использовать ${w}`:r.perm==='notifications'?`${r.site} хочет показывать уведомления`:`${r.site} хочет узнать ваше местоположение`;
  bar.hidden=false;
}
const answer=ok=>{const r=permQ.shift();app.permReply(r.id,ok,ok);showPerm()};
$('pyes').onclick=()=>answer(true);$('pno').onclick=()=>answer(false);
$('permreset').onclick=()=>{app.permReset();toast('Разрешения сайтов сброшены')};
app.memLevel().then(l=>{ml=l;$('memlevel').value=l;apply()});
$('memlevel').onchange=e=>app.setMem(+e.target.value);
setInterval(async()=>{
  if(!$('panel').classList.contains('open'))return;
  const ids={};tabs.forEach((t,i)=>{try{if(t.view)ids[i]=t.view.getWebContentsId()}catch{}});
  const r=await app.memory(ids),row=(a,b,c)=>{const d=document.createElement('div'),x=document.createElement('span'),y=document.createElement('span');x.textContent=a;y.textContent=b;d.append(x,y);if(c)d.className=c;return d};
  $('mem').replaceChildren(row('Всего браузер',r.total+' МБ','tot'),...tabs.map((t,i)=>row(t.title.slice(0,26),t.view?(r.tabs[i]!=null?r.tabs[i]+' МБ':'…'):(t.url?'спит':'пусто'))));
},3000);
let apps=load('apps',[{u:'https://discord.com/app',t:'Discord',i:'💬'},{u:'https://www.youtube.com',t:'YouTube',i:'▶'},{u:'https://www.twitch.tv',t:'Twitch',i:'🎮'},{u:'https://web.telegram.org',t:'Telegram',i:'✈'}]);
function drawBar(){setTimeout(()=>window.drawTiles&&drawTiles(),0);
  $('sidebar').replaceChildren(...apps.map(a=>{const b=button(a.i,()=>cur.url?newTab(a.u):go(a.u));b.title=a.t+' (ПКМ — убрать)';
    b.oncontextmenu=e=>{e.preventDefault();apps=apps.filter(x=>x!==a);save('apps',apps);drawBar()};return b}),
    Object.assign(button('+',()=>{if(!cur.url)return toast('Сначала откройте сайт');apps.push({u:cur.url,t:cur.title,i:(cur.title||'?')[0].toUpperCase()});save('apps',apps);drawBar()}),{title:'Добавить текущий сайт'}));
}
const savePins=()=>save('pins',tabs.filter(t=>t.pin&&t.url).map(t=>({url:t.url,title:t.title})));
const GR=[['красная','#ff5d73'],['синяя','#5db1ff'],['зелёная','#5ddc8a'],['жёлтая','#ffd35d']];
function ctxMenu(x,y,items){
  const m=$('ctx');m.replaceChildren(...items.map(([l,f])=>button(l,()=>{m.hidden=true;f()})));
  m.style.left=Math.min(x,innerWidth-190)+'px';m.style.top=y+'px';m.hidden=false;
}
document.addEventListener('click',()=>$('ctx').hidden=true);
function tabMenu(t,x,y){
  ctxMenu(x,y,[[t.pin?'Открепить':'Закрепить',()=>{t.pin=!t.pin;savePins();draw()}],
    ...GR.map(([n,c])=>['Группа: '+n,()=>{t.grp=c;draw()}]),['Без группы',()=>{t.grp='';draw()}],
    ['Закрыть остальные',()=>[...tabs].forEach(o=>o!==t&&!o.pin&&close(o))],['Закрыть',()=>close(t)]]);
}
let qi=0,qr=[];
function qsDraw(){
  const q=$('qin').value.toLowerCase(),has=(a,b)=>(a+' '+b).toLowerCase().includes(q);
  qr=[...tabs.filter(t=>has(t.title,t.url)).map(t=>({i:'🗂',t:t.title,u:t.url,f:()=>select(t)})),
    ...marks.filter(m=>has(m.title,m.url)).map(m=>({i:'★',t:m.title,u:m.url,f:()=>cur.url?newTab(m.url):go(m.url)})),
    ...hist.filter(h=>has(h.title,h.url)).map(h=>({i:'🕘',t:h.title,u:h.url,f:()=>cur.url?newTab(h.url):go(h.url)}))].slice(0,8);
  qi=Math.min(qi,Math.max(0,qr.length-1));
  $('qlist').replaceChildren(...qr.map((r,n)=>{const b=button(`${r.i}  ${r.t||r.u}`,()=>{$('qs').hidden=true;r.f()});b.className=n===qi?'on':'';return b}));
}
function openQs(){$('qs').hidden=false;$('qin').value='';qi=0;qsDraw();$('qin').focus()}
$('qin').oninput=()=>{qi=0;qsDraw()};
$('qin').onkeydown=e=>{
  if(e.key==='Escape')$('qs').hidden=true;
  else if(e.key==='ArrowDown'){qi=Math.min(qi+1,qr.length-1);qsDraw();e.preventDefault()}
  else if(e.key==='ArrowUp'){qi=Math.max(qi-1,0);qsDraw();e.preventDefault()}
  else if(e.key==='Enter'&&qr[qi]){$('qs').hidden=true;qr[qi].f()}
};
$('qs').onclick=e=>{if(e.target===$('qs'))$('qs').hidden=true};
const dl=[];
function drawDl(){
  $('dls').replaceChildren(...dl.slice(-6).reverse().map(d=>{
    const row=document.createElement('div'),top=document.createElement('div'),a=document.createElement('span'),b=document.createElement('span'),bar=document.createElement('i');
    a.textContent=d.name.slice(0,26);b.textContent=d.state==='progress'?(d.total?Math.round(d.rec*100/d.total)+'%':'…'):d.state==='completed'?'готово':d.state==='cancelled'?'отменено':d.state==='paused'?'пауза':'ошибка';
    top.append(a,b);bar.style.width=(d.state==='completed'?100:d.total?d.rec*100/d.total:0)+'%';row.append(top,bar);
    if(d.state==='completed')row.append(button('Показать в папке',()=>app.dlShow(d.id)));
    if(d.state==='progress'||d.state==='paused')row.append(button('Отменить',()=>app.dlCancel(d.id)));
    return row;
  }));
}
function onDl(r){
  const i=dl.findIndex(d=>d.id===r.id);
  if(i<0){dl.push(r);toast('⬇ Скачивание: '+r.name)}else{if(dl[i].state!==r.state&&r.state==='completed')toast('✅ Скачано: '+r.name);dl[i]=r}
  drawDl();
}
function showPicker(r){
  $('plist').replaceChildren(...r.list.map(s=>{const b=document.createElement('button'),im=new Image(),sp=document.createElement('span');
    im.src=s.thumb;sp.textContent=s.name.slice(0,30);b.append(im,sp);b.onclick=()=>{app.pickReply(r.id,s.id);$('picker').hidden=true};return b}));
  $('pcancel').onclick=()=>{app.pickReply(r.id,null);$('picker').hidden=true};$('picker').hidden=false;
}
let ac,nsrc,mg,vols=()=>+$('vol').value/100,trk=[],ti=0;const au=new Audio();
function stopNoise(){try{nsrc?.stop()}catch{}nsrc=null}
function noise(kind){
  stopNoise();if(!kind)return;
  ac=ac||new AudioContext();const len=ac.sampleRate*3,buf=ac.createBuffer(1,len,ac.sampleRate),d=buf.getChannelData(0);let last=0;
  for(let i=0;i<len;i++){const w=Math.random()*2-1;if(kind==='rain')d[i]=w*.5;else{last=(last+.02*w)/1.02;d[i]=last*3.5}}
  nsrc=ac.createBufferSource();nsrc.buffer=buf;nsrc.loop=true;
  const f=ac.createBiquadFilter();mg=ac.createGain();mg.gain.value=vols()*.7;
  if(kind==='rain'){f.type='bandpass';f.frequency.value=3200;f.Q.value=.35}
  else if(kind==='ocean'){f.type='lowpass';f.frequency.value=600}
  else{f.type='bandpass';f.frequency.value=450;f.Q.value=.8}
  const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=kind==='rain'?.05:.12;
  if(kind==='ocean'){lg.gain.value=.35*vols();lfo.connect(lg);lg.connect(mg.gain)}else if(kind==='wind'){lg.gain.value=250;lfo.connect(lg);lg.connect(f.frequency)}
  nsrc.connect(f);f.connect(mg);mg.connect(ac.destination);nsrc.start();lfo.start();
}
$('snd').onchange=e=>noise(e.target.value);
$('vol').oninput=()=>{if(mg)mg.gain.value=vols()*.7;au.volume=vols()};
function playTrk(n){if(!trk.length)return;ti=(n+trk.length)%trk.length;au.src=trk[ti].u;au.volume=vols();au.play().catch(()=>{});$('np').textContent='♪ '+trk[ti].n.slice(0,34)}
au.onended=()=>playTrk(ti+1);
$('mfile').onclick=()=>$('mpick').click();
$('mpick').onchange=e=>{trk=[...e.target.files].map(f=>({n:f.name.replace(/\.[^.]+$/,''),u:URL.createObjectURL(f)}));if(trk.length)playTrk(0);e.target.value=''};
$('mprev').onclick=()=>playTrk(ti-1);$('mnext').onclick=()=>playTrk(ti+1);$('mplay').onclick=()=>au.paused?au.play().catch(()=>{}):au.pause();
setInterval(async()=>{
  if(!+cfg.memcap)return;
  const ids={};tabs.forEach((t,i)=>{try{if(t.view)ids[i]=t.view.getWebContentsId()}catch{}});
  const r=await app.memory(ids);
  if(r.total>+cfg.memcap){const c=tabs.filter(t=>t!==cur&&t.view&&!t.playing).sort((a,b)=>a.used-b.used)[0];
    if(c&&sleep(c)){toast(`Лимит памяти: уснула «${c.title.slice(0,24)}»`);draw()}}
},10000);
const hostOf=u=>{try{return new URL(u).hostname}catch{return''}};
const reopenStack=[];
function reopen(){const r=reopenStack.pop();if(!r)return toast('Нет закрытых вкладок');newTab(r.url)}
let sesT=0,sesLast='';
function saveSession(){
  clearTimeout(sesT);
  sesT=setTimeout(()=>{
    const list=tabs.filter(t=>t.url),s=JSON.stringify({tabs:list.map(t=>({url:t.url,title:t.title,pin:!!t.pin,grp:t.grp||''})),cur:list.indexOf(cur)});
    if(s!==sesLast){sesLast=s;try{localStorage['u:'+USER+':session']=s}catch{}}
  },1200);
}
function drop(t){const v=t.view;if(!v)return;t.view=null;v.executeJavaScript('[scrollX,scrollY]').then(r=>t.scroll=r).catch(()=>{}).finally(()=>v.remove())}
const DARK='html{filter:invert(1) hue-rotate(180deg)!important;background:#fff}img,video,canvas,picture,svg image{filter:invert(1) hue-rotate(180deg)!important}';
function injectDark(t){const v=t.view;if(!v||t.darkKey)return;v.insertCSS(DARK).then(k=>{if(t.view===v)t.darkKey=k}).catch(()=>{})}
function toggleDark(){
  const h=hostOf(cur.url);if(!h||!cur.view)return toast('Сначала откройте сайт');
  const d=load('dark',{}),on=!d[h];if(on)d[h]=1;else delete d[h];save('dark',d);
  if(on)injectDark(cur);else if(cur.darkKey){cur.view.removeInsertedCSS(cur.darkKey).catch(()=>{});cur.darkKey=null}
  toast(on?`🌙 Тёмный вид: ${h}`:`Тёмный вид выключен: ${h}`);
}
function ready(t){
  const v=t.view;if(!v)return;const h=hostOf(v.getURL()),z=load('zoom',{})[h];
  if(z)v.setZoomFactor(z);t.darkKey=null;if(load('dark',{})[h])injectDark(t);if(cfg.gest)v.executeJavaScript(GEST).catch(()=>{});
}
function zoom(dir){
  if(!cur.view)return;const h=hostOf(cur.url),z=load('zoom',{});
  const f=dir===0?1:Math.min(3,Math.max(.5,Math.round(((z[h]||1)+dir*.1)*10)/10));
  if(f===1)delete z[h];else z[h]=f;save('zoom',z);cur.view.setZoomFactor(f);toast(`🔍 ${Math.round(f*100)}%`);
}
function findOpen(){if(!cur.view)return;$('findbar').hidden=false;$('fin').focus();$('fin').select()}
function findClose(){$('findbar').hidden=true;try{cur.view?.stopFindInPage('clearSelection')}catch{}}
function findGo(fwd,next){
  const q=$('fin').value;if(!cur.view)return;
  if(!q){cur.view.stopFindInPage('clearSelection');$('fcnt').textContent='';return}
  cur.view.findInPage(q,{forward:fwd,findNext:next});
}
$('fin').oninput=()=>findGo(true,false);
$('fin').onkeydown=e=>{if(e.key==='Enter')findGo(!e.shiftKey,true);else if(e.key==='Escape')findClose()};
$('fnext').onclick=()=>findGo(true,true);$('fprev').onclick=()=>findGo(false,true);$('fclose').onclick=findClose;
async function shot(){
  let id=0;try{id=cur.view?cur.view.getWebContentsId():0}catch{}
  toast('📸 Сохранено в «Изображения»: '+await app.shot(id),4500);
}
async function pip(){
  if(!cur.view)return;
  const r=await cur.view.executeJavaScript(`(()=>{const v=[...document.querySelectorAll('video')].sort((a,b)=>b.videoWidth*b.videoHeight-a.videoWidth*a.videoHeight)[0];if(!v)return 'no';if(document.pictureInPictureElement){document.exitPictureInPicture();return 'off'}v.disablePictureInPicture=false;v.requestPictureInPicture();return 'on'})()`,true).catch(()=>'err');
  if(r==='no')toast('На странице нет видео');
}
const READER=`(()=>{
 const old=document.getElementById('__yr');if(old){old.remove();return 'off'}
 let best=null,bs=0;
 for(const c of document.querySelectorAll('article,main,[role=main],.post,.article,.content,#content')){const n=c.querySelectorAll('p').length;if(n>bs){bs=n;best=c}}
 if(!best)for(const c of document.querySelectorAll('div,section')){const n=[...c.children].filter(x=>x.tagName==='P').length;if(n>bs){bs=n;best=c}}
 if(!best||bs<2)return 'no';
 const box=document.createElement('div');box.id='__yr';
 box.style.cssText='position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#f6f1e7;color:#222';
 const inner=document.createElement('div');inner.style.cssText='max-width:720px;margin:0 auto;padding:48px 24px 96px;font:20px/1.7 Georgia,serif';
 const h=document.createElement('h1');h.textContent=document.title;h.style.cssText='font-size:34px;line-height:1.25;margin:0 0 24px';inner.append(h);
 for(const el of best.querySelectorAll('h1,h2,h3,p,li,blockquote,pre,img')){
  if(el.closest('nav,aside,footer,form,header,script,style'))continue;
  if(el.tagName==='IMG'){const i=document.createElement('img');i.src=el.currentSrc||el.src;i.style.cssText='max-width:100%;height:auto;display:block;margin:16px auto';inner.append(i);continue}
  const t=document.createElement(el.tagName==='LI'?'p':el.tagName);t.textContent=el.textContent.trim();if(!t.textContent)continue;t.style.margin='0 0 1em';inner.append(t)}
 const x=document.createElement('button');x.textContent='✕';x.style.cssText='position:fixed;top:14px;right:22px;font:20px sans-serif;padding:6px 12px;border:0;border-radius:10px;background:#0002;cursor:pointer';x.onclick=()=>box.remove();
 box.append(x,inner);document.documentElement.append(box);return 'on'})()`;
async function reader(){
  if(!cur.view)return;
  if(await cur.view.executeJavaScript(READER).catch(()=>'err')==='no')toast('Не нашёл статью на этой странице');
}
let si=-1,sl=[];
function sugDraw(){
  const q=$('address').value.trim().toLowerCase(),b=$('sug');
  if(!q||document.activeElement!==$('address')){b.hidden=true;return}
  const has=(a,c)=>(a+' '+c).toLowerCase().includes(q);
  sl=[...marks.filter(m=>has(m.title,m.url)).map(m=>({i:'★',t:m.title,u:m.url})),...tabs.filter(t=>t.url&&has(t.title,t.url)).map(t=>({i:'🗂',t:t.title,u:t.url})),...hist.filter(h=>has(h.title,h.url)).map(h=>({i:'🕘',t:h.title,u:h.url}))].filter((r,n,a)=>a.findIndex(x=>x.u===r.u)===n).slice(0,6);
  if(!sl.length){b.hidden=true;return}
  si=Math.min(si,sl.length-1);
  const r=$('address').getBoundingClientRect();b.style.left=r.left+'px';b.style.width=r.width+'px';b.style.top=r.bottom+4+'px';b.hidden=false;
  b.replaceChildren(...sl.map((x,n)=>{const e=button(`${x.i}  ${x.t||x.u}`,()=>{b.hidden=true;go(x.u)});e.className=n===si?'on':'';return e}));
}
$('address').addEventListener('input',()=>{si=-1;sugDraw()});
$('address').addEventListener('blur',()=>setTimeout(()=>$('sug').hidden=true,150));
$('address').addEventListener('keydown',e=>{
  if($('sug').hidden)return;
  if(e.key==='ArrowDown'){si=Math.min(si+1,sl.length-1);sugDraw();e.preventDefault()}
  else if(e.key==='ArrowUp'){si=Math.max(si-1,-1);sugDraw();e.preventDefault()}
  else if(e.key==='Enter'&&si>=0){e.stopImmediatePropagation();e.preventDefault();$('sug').hidden=true;e.target.blur();go(sl[si].u)}
  else if(e.key==='Escape')$('sug').hidden=true;
},true);
$('pip').onclick=pip;$('dark').onclick=toggleDark;$('reader').onclick=reader;
$('note').value=load('note','');let noteT;$('note').oninput=e=>{clearTimeout(noteT);noteT=setTimeout(()=>save('note',e.target.value),500)};
$('bsave').onclick=async()=>{
  const o={},p='u:'+USER+':';for(const k of Object.keys(localStorage))if(k.startsWith(p))o[k.slice(p.length)]=localStorage[k];
  if(await app.backupSave(JSON.stringify({yandere:1,data:o})))toast('Резервная копия сохранена');
};
$('bload').onclick=async()=>{
  const t=await app.backupLoad();if(!t)return;
  try{const j=JSON.parse(t);if(!j.yandere||typeof j.data!=='object')throw 0;
    for(const [k,v] of Object.entries(j.data))if(/^[a-z]+$/.test(k)&&typeof v==='string')localStorage['u:'+USER+':'+k]=v;
    toast('Загружено, перезапускаю…');setTimeout(()=>location.reload(),900)}catch{toast('Этот файл не подходит')}
};
let hideT=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)hideT=setTimeout(()=>tabs.forEach(t=>{if(t.view&&!t.playing)drop(t)}),300000);
  else{clearTimeout(hideT);if(cur&&cur.url&&!cur.view){wake(cur);draw()}}
});
async function drawExt(){
  const list=await app.extList();
  $('exts').replaceChildren(...list.map(e=>{
    const row=document.createElement('div'),n=document.createElement('span'),cb=document.createElement('input');
    n.textContent=e.name+' '+e.version+(e.error?' ⚠':e.enabled&&!e.loaded?' …':'');n.title=e.error||e.name;
    cb.type='checkbox';cb.checked=e.enabled;cb.onchange=async()=>{await app.extToggle(e.key,cb.checked);drawExt()};
    row.append(n,cb,button('×',async()=>{await app.extRemove(e.key);drawExt()}));return row;
  }));
  $('extbar').replaceChildren(...list.filter(e=>e.popup).map(e=>{
    const b=button(e.icon?'':(e.name[0]||'?').toUpperCase(),()=>{const r=b.getBoundingClientRect();app.extPopup(e.key,r.left+r.width/2,r.bottom)});
    if(e.icon){const i=new Image();i.src=e.icon;i.width=i.height=18;b.append(i)}b.title=e.name;return b;
  }));
}
async function extDo(kind,value){
  toast('Устанавливаю…');const r=await app.extInstall(kind,value);
  if(r.error==='cancel'){$('toast').hidden=true;return}
  toast(r.ok?`✅ Установлено: ${r.name}`:'Не вышло: '+r.error,r.ok?3000:8000);drawExt();
}
$('extstore').onclick=()=>extDo('store',$('extid').value.trim());
$('extfile').onclick=()=>extDo('file');$('extdir').onclick=()=>extDo('dir');
$('extscan').onclick=async()=>{
  const r=await app.extScan(),b=$('extfound');
  if(!r.length){b.textContent='Ничего не найдено';return}
  b.replaceChildren(...r.map(x=>button(`${x.browser}: ${x.name} ${x.version}`,()=>extDo('browser',x.dir))));
};
setTimeout(drawExt,1500);
// ===== 1.0.13: статистика, сетка вкладок, виджеты, пароли, кино, помодоро, разделение, жесты, палитра =====
const el=(tag,props,...kids)=>{const e=document.createElement(tag);if(props)Object.assign(e,props);e.append(...kids.filter(k=>k!=null));return e};
const wid=t=>{try{return t.view?t.view.getWebContentsId():0}catch{return 0}};
let stats=load('stats',{days:{}});
const today=()=>new Date().toISOString().slice(0,10);
const day=()=>stats.days[today()]||(stats.days[today()]={ads:0,min:0,sleep:0,saved:0,mem:0,n:0});
let statT=0;
function statSave(){clearTimeout(statT);statT=setTimeout(()=>{const ks=Object.keys(stats.days).sort();while(ks.length>30)delete stats.days[ks.shift()];save('stats',stats)},3000)}
function drop(t){
  const v=t.view;if(!v)return;t.view=null;day().sleep++;
  const id=(()=>{try{return v.getWebContentsId()}catch{return 0}})();
  Promise.all([id?app.thumb(id):null,id?app.memory({0:id}):null,v.executeJavaScript('[scrollX,scrollY]').catch(()=>null)])
    .then(([th,m,sc])=>{if(th)t.thumb=th;if(m&&m.tabs[0])day().saved+=m.tabs[0];if(sc)t.scroll=sc;statSave()}).catch(()=>{}).finally(()=>v.remove());
}
setInterval(async()=>{const d=day();d.ads+=await app.ads();if(document.hasFocus())d.min++;statSave()},60000);
setInterval(async()=>{const r=await app.memory({}),d=day();d.mem=(d.mem*d.n+r.total)/(d.n+1);d.n++;statSave()},120000);
function showReport(){
  const ks=[...Array(7)].map((_,i)=>new Date(Date.now()-(6-i)*864e5).toISOString().slice(0,10));
  const D=ks.map(k=>stats.days[k]||{ads:0,min:0,sleep:0,saved:0,mem:0,n:0}),sum=f=>D.reduce((a,d)=>a+(d[f]||0),0),mx=Math.max(1,...D.map(d=>d.mem));
  const sv=sum('saved'),min=Math.round(sum('min'));
  const card=(i,v,t)=>el('div',{className:'wc'},el('div',{style:'font-size:26px',textContent:i}),el('div',{style:'font-size:30px;font-weight:600;margin:6px 0',textContent:v}),el('div',{style:'opacity:.7;font-size:13px',textContent:t}));
  $('repbody').replaceChildren(
    el('div',{className:'g4'},card('🧠',sv>=1024?(sv/1024).toFixed(1).replace('.',',')+' ГБ':Math.round(sv)+' МБ','памяти сэкономлено'),card('🛡',String(sum('ads')).replace(/\B(?=(\d{3})+$)/g,' '),'рекламы заблокировано'),card('💤',String(sum('sleep')),'вкладок усыплено'),card('⏱',Math.floor(min/60)+' ч '+min%60+' м','в браузере')),
    el('div',{className:'wc',style:'margin-top:14px'},el('div',{style:'opacity:.7;font-size:13px;margin-bottom:10px',textContent:'Средний расход памяти по дням, МБ'}),
      el('div',{className:'bars'},...D.map((d,i)=>el('div',null,el('div',{style:'font-size:11px;opacity:.7',textContent:d.mem?Math.round(d.mem):''}),el('div',{className:'bar',style:`height:${Math.max(3,d.mem/mx*130)}px`}),el('div',{style:'font-size:12px;opacity:.7;margin-top:6px',textContent:new Date(ks[i]).toLocaleDateString('ru',{weekday:'short'})}))))));
  $('rep').hidden=false;
}
async function showGrid(){
  $('tg').hidden=false;
  const render=()=>$('tgbody').replaceChildren(...tabs.map(t=>{
    const th=el('div',{className:'gt'});
    if(t.thumb)th.style.backgroundImage=`url(${t.thumb})`;else{th.style.background='linear-gradient(135deg,var(--c1),var(--c2))';th.textContent=(t.title||'•')[0].toUpperCase()}
    if(t.playing)th.append(el('span',{className:'pill',style:'left:8px',textContent:'🔊 играет'}));
    if(t.url&&!t.view)th.append(el('span',{className:'pill',style:'right:8px',textContent:'💤 спит'}));
    const c=el('div',{className:'gc'+(t===cur?' on':''),onclick:()=>{$('tg').hidden=true;select(t)}},th,
      el('div',{className:'gr'},el('span',{textContent:(t.pin?'📌 ':'')+(t.title||'Новая вкладка')}),el('i',{textContent:'✕',onclick:e=>{e.stopPropagation();close(t);render()}})));
    if(t.grp)c.style.borderBottom='3px solid '+t.grp;return c;
  }));
  render();
  await Promise.all(tabs.map(async t=>{const id=wid(t);if(id){const u=await app.thumb(id);if(u)t.thumb=u}}));
  if(!$('tg').hidden)render();
}
const WMO=c=>c===0?'☀':c<3?'⛅':c<4?'☁':c<50?'🌫':c<60?'🌦':c<70?'🌧':c<80?'🌨':c<90?'🌦':'⛈';
const fmt=n=>n.toFixed(2).replace('.',',');
function drawTodo(){
  const L=load('todos',[]);
  $('wtd').replaceChildren(el('div',{className:'wt',textContent:'Сегодня сделать'}),
    ...L.map((x,i)=>el('div',{className:'ti'},el('span',{textContent:(x.d?'☑ ':'☐ ')+x.t,style:x.d?'opacity:.55;text-decoration:line-through;flex:1;cursor:pointer':'flex:1;cursor:pointer',onclick:()=>{x.d=!x.d;save('todos',L);drawTodo()}}),el('i',{textContent:'✕',onclick:()=>{L.splice(i,1);save('todos',L);drawTodo()}}))),
    el('input',{placeholder:'＋ добавить дело',maxLength:80,onkeydown:e=>{if(e.key==='Enter'&&e.target.value.trim()){L.push({t:e.target.value.trim(),d:0});save('todos',L);drawTodo()}}}));
}
async function loadWidgets(){
  $('wg').hidden=!cfg.widgets;if(!cfg.widgets)return;drawTodo();
  const r=await app.widgets(cfg.city||'').catch(()=>({}));
  const w=r.weather;
  $('wxw').replaceChildren(el('div',{className:'wt',textContent:'Погода'}),
    !cfg.city?el('div',{className:'wm',textContent:'Укажите город в настройках ⚙'}):w?el('div',null,el('div',{style:'font-size:38px',textContent:WMO(w.code)+' '+(w.temp>0?'+':'')+w.temp+'°'}),el('div',{className:'wm',textContent:`${w.city} · ветер ${w.wind} м/с`})):el('div',{className:'wm',textContent:'Нет данных'}));
  $('wrt').replaceChildren(el('div',{className:'wt',textContent:'Курсы ЦБ'}),
    ...(r.rates?r.rates.map(x=>el('div',{style:'font-size:17px;margin-top:6px'},x.k+' ',el('b',{textContent:fmt(x.v)}),el('span',{style:`margin-left:8px;color:${x.d>=0?'#7dff9b':'#ff8a8a'}`,textContent:(x.d>=0?'▲':'▼')+fmt(Math.abs(x.d))}))):[el('div',{className:'wm',textContent:'Нет данных'})]));
}
function drawTiles(){
  $('tiles').replaceChildren(...apps.map(a=>el('div',{className:'tile',onclick:()=>go(a.u)},el('div',{className:'ti2',textContent:a.i}),el('div',{textContent:a.t}))));
}
const dateTick=()=>$('dateln').textContent=new Date().toLocaleDateString('ru',{weekday:'long',day:'numeric',month:'long'});
dateTick();setInterval(dateTick,60000);
$('city').addEventListener('change',()=>{loadWidgets()});
$('widgets').addEventListener('change',()=>loadWidgets());
let cin=false,cinT=0;
function cinema(on){
  cin=on===undefined?!cin:on;document.body.classList.toggle('cinema',cin);app.fs(cin);clearInterval(cinT);
  if(cin){toast('🎬 Режим кино · Esc — выйти',3500);cinT=setInterval(glow,2000);glow()}else $('views').style.boxShadow='';
}
async function glow(){
  if(!cur.view)return;
  const c=await cur.view.executeJavaScript(`(()=>{const v=[...document.querySelectorAll('video')].sort((a,b)=>b.videoWidth*b.videoHeight-a.videoWidth*a.videoHeight)[0];if(!v||!v.videoWidth)return null;try{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.drawImage(v,0,0,8,8);const d=x.getImageData(0,0,8,8).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}const n=d.length/4;return [r/n|0,g/n|0,b/n|0]}catch{return null}})()`).catch(()=>null);
  $('views').style.boxShadow=c?`0 0 140px 40px rgba(${c[0]},${c[1]},${c[2]},.65)`:'0 0 120px 20px color-mix(in srgb,var(--c2) 60%,transparent)';
}
let po=null;
function beep(){try{ac=ac||new AudioContext();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.4)}catch{}}
function pomoTick(){
  const s=Math.max(0,Math.round((po.end-Date.now())/1000));
  $('pomot').textContent=`${po.mode==='work'?'🍅':'☕'} ${String(s/60|0).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  if(s<=0){beep();const next=po.mode==='work'?'break':'work';toast(next==='break'?'🍅 Пора отдохнуть 5 минут':'☕ Отдых закончился, за работу',5000);startPomo(next)}
}
function startPomo(mode){if(po)clearInterval(po.t);po={mode,end:Date.now()+(mode==='work'?25:5)*60000};po.t=setInterval(pomoTick,1000);$('pomo').hidden=false;pomoTick()}
function pomo(){if(po){clearInterval(po.t);po=null;$('pomo').hidden=true;toast('Помодоро остановлен')}else startPomo('work')}
$('pomox').onclick=pomo;
let split=null;
function setSplit(t){split=t&&t!==cur?t:null;if(split&&split.url&&!split.view)wake(split);draw()}
const GEST=`(()=>{if(window.__yg)return;window.__yg=1;let s=null;addEventListener('mousedown',e=>{if(e.button===2)s=[e.clientX,e.clientY]},true);addEventListener('mouseup',e=>{if(e.button!==2||!s)return;const dx=e.clientX-s[0],dy=e.clientY-s[1];s=null;if(Math.max(Math.abs(dx),Math.abs(dy))<70)return;window.__ygs=true;console.log('YGEST:'+(Math.abs(dx)>Math.abs(dy)?(dx<0?'L':'R'):(dy<0?'U':'D')))},true);addEventListener('contextmenu',e=>{if(window.__ygs){e.preventDefault();window.__ygs=false}},true)})()`;
function gesture(t,d){
  if(t!==cur||!t.view)return;
  if(d==='L'&&t.view.canGoBack())t.view.goBack();else if(d==='R'&&t.view.canGoForward())t.view.goForward();
  else if(d==='U')t.view.executeJavaScript('scrollTo({top:0,behavior:"smooth"})').catch(()=>{});
  else if(d==='D')t.view.executeJavaScript('scrollTo({top:document.body.scrollHeight,behavior:"smooth"})').catch(()=>{});
}
function fillThemeSelects(){
  for(const id of ['dayT','nightT'])$(id).replaceChildren(...allThemes().map(t=>el('option',{value:t.id,textContent:t.n})));
  $('dayT').value=cfg.dayT;$('nightT').value=cfg.nightT;
}
function autoTick(){
  if(!cfg.autoTheme)return;const h=new Date().getHours(),id=h>=7&&h<19?cfg.dayT:cfg.nightT,t=allThemes().find(x=>x.id===id);
  if(t&&cfg.bg!==t.id){cfg.c1=t.c1;cfg.c2=t.c2;cfg.bg=t.id;apply()}
}
setInterval(autoTick,300000);$('autoTheme').addEventListener('change',autoTick);$('dayT').addEventListener('change',autoTick);$('nightT').addEventListener('change',autoTick);
// ---- пароли ----
async function showPw(){$('pwm').hidden=false;pwRender()}
async function pwRender(){
  const st=await app.pwState(),b=$('pwbody'),msg=el('div',{className:'err'});
  if(!st.exists){
    const a=el('input',{type:'password',placeholder:'Придумайте мастер-пароль (от 8 символов)'}),c=el('input',{type:'password',placeholder:'Повторите мастер-пароль'});
    b.replaceChildren(el('p',{className:'wm',textContent:'Все пароли шифруются одним мастер-паролем. Его нигде не хранят и восстановить нельзя: забудете — потеряете пароли.'}),a,c,msg,
      button('Создать хранилище',async()=>{if(a.value!==c.value){msg.textContent='Пароли не совпадают';return}const r=await app.pwSetup(a.value);if(!r.ok){msg.textContent=r.error;return}pwRender()}));
    a.focus();return;
  }
  if(!st.unlocked){
    const a=el('input',{type:'password',placeholder:'Мастер-пароль',onkeydown:e=>{if(e.key==='Enter')go2.click()}}),go2=button('Открыть',async()=>{const r=await app.pwUnlock(a.value);if(!r.ok){msg.textContent=r.error;return}pwRender()});
    b.replaceChildren(a,msg,go2);a.focus();return;
  }
  const list=await app.pwList()||[],q=el('input',{placeholder:'🔍 Найти сайт…',oninput:()=>draw2()}),rows=el('div');
  const site=el('input',{placeholder:'Сайт (например, github.com)',value:hostOf(cur.url)}),login=el('input',{placeholder:'Логин или почта'}),pass=el('input',{placeholder:'Пароль',type:'text'});let editId='';
  const draw2=()=>rows.replaceChildren(...list.filter(x=>(x.site+' '+x.login).toLowerCase().includes(q.value.toLowerCase())).map(x=>{
    const info=el('div',{style:'flex:1;min-width:0'},el('div',{textContent:x.site}),el('div',{className:'wm',textContent:x.login+' · ••••••••••'}));
    return el('div',{className:'pr'},el('div',{className:'av',textContent:(x.site[0]||'?').toUpperCase()}),info,
      button('👁',async()=>{const r=await app.pwGet(x.id);info.lastChild.textContent=x.login+' · '+r.password;setTimeout(()=>{info.lastChild.textContent=x.login+' · ••••••••••'},5000)}),
      button('📋',async()=>{await app.pwCopy(x.id);toast('Пароль скопирован на 20 секунд')}),
      button('⤵',async()=>{const r=await app.pwFill(x.id,wid(cur));toast(r===true?'Вставлено':r==='mismatch'?'Этот сайт не совпадает с сохранённым':'Не нашёл поле пароля на странице');if(r===true)$('pwm').hidden=true}),
      button('✎',async()=>{const r=await app.pwGet(x.id);editId=r.id;site.value=r.site;login.value=r.login;pass.value=r.password}),
      button('🗑',async()=>{await app.pwDel(x.id);pwRender()}));
  }));
  draw2();
  b.replaceChildren(q,rows,el('div',{className:'wt',style:'margin-top:12px',textContent:'Добавить или изменить'}),site,login,
    el('div',{className:'row'},pass,button('⚄',async()=>{pass.value=await app.pwGen(16)})),msg,
    el('div',{className:'row'},button('Сохранить',async()=>{const r=await app.pwSave({id:editId,site:site.value,login:login.value,password:pass.value});if(!r){msg.textContent='Заполните сайт и пароль';return}pwRender()}),button('🔒 Заблокировать',()=>{app.pwLock();pwRender()})),
    el('div',{className:'wm',style:'margin-top:8px',textContent:'Хранилище закроется само через 5 минут. Вставка работает только на сайте, совпадающем с сохранённым.'}));
}
// ---- палитра команд (Ctrl+K) ----
const CMDS=()=>[
  ['🎨','Сменить тему…','',()=>{ensureThemes();$('panel').classList.add('open');$('themes').scrollIntoView()}],
  ...allThemes().map(t=>['🖼','Тема: '+t.n,'',()=>{cfg.c1=t.c1;cfg.c2=t.c2;cfg.bg=t.id;apply()}]),
  ['🎮',cfg.game?'Выключить игровой режим':'Включить игровой режим','',()=>setGame(!cfg.game)],
  ['🗂','Сетка вкладок','Ctrl+Shift+A',showGrid],['🎬','Режим кино','Alt+C',()=>cinema()],['🔐','Менеджер паролей','Alt+K',showPw],
  ['📊','Отчёт за неделю','',showReport],['🍅',po?'Остановить помодоро':'Запустить помодоро (25 минут)','',pomo],
  ['📸','Скриншот страницы','Ctrl+Shift+S',shot],['🌙','Тёмный вид для этого сайта','Alt+D',toggleDark],['📖','Режим чтения','Alt+R',reader],
  ['🧠','Усыпить остальные вкладки','',()=>{let n=0;tabs.forEach(t=>n+=sleep(t));toast('Уснуло вкладок: '+n)}],
  ['🧹','Закрыть вкладки справа','',()=>{const i=tabs.indexOf(cur);tabs.slice(i+1).filter(t=>!t.pin).forEach(close)}],
  ['🗑','Очистить историю','',()=>{hist=[];save('hist',hist);draw()}],['◫','Закрыть разделение','',()=>setSplit(null)],
  ...tabs.filter(t=>t!==cur&&t.url).map(t=>['◫','Разделить экран: '+(t.title||t.url).slice(0,30),'',()=>setSplit(t)])];
function qsDraw(){
  const q=$('qin').value.toLowerCase().trim(),has=(a,b)=>(a+' '+b).toLowerCase().includes(q);
  const cm=CMDS().filter(c=>q?c[1].toLowerCase().includes(q):['Сетка вкладок','Режим кино','Менеджер паролей'].includes(c[1])).map(c=>({i:c[0],t:c[1],h:c[2],f:c[3]}));
  qr=[...cm,...tabs.filter(t=>has(t.title,t.url)).map(t=>({i:'🗂',t:t.title,u:t.url,f:()=>select(t)})),
    ...marks.filter(m=>has(m.title,m.url)).map(m=>({i:'★',t:m.title,u:m.url,f:()=>cur.url?newTab(m.url):go(m.url)})),
    ...hist.filter(h=>has(h.title,h.url)).map(h=>({i:'🕘',t:h.title,u:h.url,f:()=>cur.url?newTab(h.url):go(h.url)}))].slice(0,10);
  qi=Math.min(qi,Math.max(0,qr.length-1));
  $('qlist').replaceChildren(...qr.map((r,n)=>{const b=button(`${r.i}  ${r.t||r.u}`,()=>{$('qs').hidden=true;r.f()});if(r.h)b.append(el('span',{className:'kbd',textContent:r.h}));b.className=n===qi?'on':'';return b}));
}
const escAll=()=>{if(cin)return cinema(false);for(const i of ['tg','pwm','rep'])$(i).hidden=true;if(!$('findbar').hidden)findClose();$('ctx').hidden=true};
document.addEventListener('keydown',e=>{if(e.key==='Escape')escAll()});
for(const i of ['tg','pwm','rep'])$(i).onclick=e=>{if(e.target===$(i))$(i).hidden=true};
$('pwbtn').onclick=showPw;$('repbtn').onclick=showReport;$('gridbtn').onclick=showGrid;$('cinbtn').onclick=()=>cinema();$('pomobtn').onclick=pomo;
fillThemeSelects();autoTick();drawTiles();loadWidgets();setInterval(loadWidgets,1800000);
const actions={grid:showGrid,cinema:()=>cinema(),pw:showPw,esc:escAll,find:findOpen,reopen,shot,zoomin:()=>zoom(1),zoomout:()=>zoom(-1),zoom0:()=>zoom(0),pip,reader,dark:toggleDark,picker:showPicker,dl:onDl,switch:openQs,upd:v=>{$('update').hidden=false;$('update').querySelector('span').textContent=v<0?'Не удалось скачать, открываю страницу загрузки…':`Скачиваю обновление… ${v}%`},perm:r=>{permQ.push(r);showPerm()},
  new:()=>newTab(),close:()=>close(cur),address:()=>$('address').select(),
  reload:()=>cur.view?.reload(),back:()=>cur.view?.canGoBack()&&cur.view.goBack(),forward:()=>cur.view?.canGoForward()&&cur.view.goForward(),
  next:()=>select(tabs[(tabs.indexOf(cur)+1)%tabs.length]),
  star:()=>{if(!cur.url)return;const had=marks.some(m=>m.url===cur.url);marks=had?marks.filter(m=>m.url!==cur.url):[...marks,{url:cur.url,title:cur.title}];save('marks',marks);draw()},
  open:url=>newTab(url)
};
app.onCmd((a,v)=>actions[a](v));
for(const id of ['back','forward','reload','star'])$(id).onclick=actions[id];
$('menu').onclick=()=>{ensureThemes();$('panel').classList.toggle('open')};
$('clear').onclick=()=>{hist=[];save('hist',hist);draw()};
for(const id of ['address','search'])$(id).onkeydown=e=>{if(e.key==='Enter'){e.target.blur();go(e.target.value);e.target.value=id==='search'?'':cur.url}};
const tick=()=>$('clock').textContent=new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
setInterval(tick,5000);tick();
setInterval(()=>{const m=cfg.game?1:ml>=1?Math.min(+cfg.sleep||5,5):+cfg.sleep;if(!m)return;for(const t of tabs)if(Date.now()-t.used>m*60000&&sleep(t))draw()},30000);
apply();drawBar();
{const ses=cfg.restore==='last'?load('session',null):null;
 if(ses&&ses.tabs&&ses.tabs.length){ses.tabs.forEach(p=>tabs.push({url:p.url,title:p.title,used:0,pin:p.pin,grp:p.grp}));select(tabs[Math.max(0,ses.cur)]||tabs[0])}
 else{for(const p of load('pins',[]))tabs.push({url:p.url,title:p.title,used:0,pin:true});newTab()}}

async function check(){
  const v=await app.update();if(!v)return;
  $('update').hidden=false;
  $('update').querySelector('span').textContent=`Вышло обновление ${v}. Ваша версия может перестать работать.`;
}
$('update').querySelector('button').onclick=()=>app.install();
check();setInterval(check,3600000);
