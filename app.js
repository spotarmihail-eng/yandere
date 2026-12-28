const $=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage['u:'+USER+':'+k])}catch{return d}};
const save=(k,v)=>localStorage['u:'+USER+':'+k]=JSON.stringify(v);
const cfg={c1:'#2b0a2e',c2:'#c2185b',side:false,anim:true,radius:14,game:false,engine:'https://www.google.com/search?q=',block:true,sleep:'15',...load('cfg',{})};
let ml=0;
let marks=load('marks',[]),hist=load('hist',[]),tabs=[],cur;

const toUrl=q=>/^https?:\/\//i.test(q)?q:/^[^\s]+\.[^\s]{2,}$/.test(q)?'https://'+q:cfg.engine+encodeURIComponent(q);
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}

function newTab(url){const t={url:'',title:'Новая вкладка',used:Date.now(),fresh:true};tabs.push(t);select(t);if(url)go(url);else $('search').focus()}
function sleep(t){if(t!==cur&&t.view&&!t.playing){t.view.remove();t.view=null;return 1}return 0}
function select(t){const old=cur;if(old)old.used=Date.now();cur=t;if(cfg.game&&old&&old!==t&&sleep(old))toast('Прошлая вкладка уснула');if(t.url&&!t.view)wake(t);draw()}
function wake(t){
  const v=t.view=document.createElement('webview');
  v.setAttribute('partition',PART);v.setAttribute('allowpopups','');v.src=t.url;
  const nav=()=>{t.url=v.getURL();draw()};
  v.addEventListener('did-navigate',nav);v.addEventListener('did-navigate-in-page',e=>e.isMainFrame&&nav());
  v.addEventListener('page-title-updated',e=>{t.title=e.title;
    hist=[{url:v.getURL(),title:e.title},...hist.filter(h=>h.url!==v.getURL())].slice(0,100);save('hist',hist);draw()});
  v.addEventListener('media-started-playing',()=>t.playing=true);
  v.addEventListener('media-paused',()=>t.playing=false);
  $('views').append(v);
}
function go(q){q=q.trim();if(!q)return;cur.url=toUrl(q);cur.title=q;if(cur.view)cur.view.src=cur.url;else wake(cur);draw()}
function close(t){const i=tabs.indexOf(t);t.view?.remove();tabs.splice(i,1);if(!tabs.length){cur=null;return newTab()}if(t===cur)select(tabs[Math.max(0,i-1)]);else draw()}

function draw(){
  $('tabs').replaceChildren(...tabs.map(t=>{
    const d=document.createElement('div'),s=document.createElement('span');
    d.className='tab'+(t===cur?' on':'')+(t.url&&!t.view?' sleep':'')+(t.fresh?' new':'');t.fresh=false;
    s.textContent=t.title;d.onclick=()=>select(t);
    d.append(s,button('×',e=>{e.stopPropagation();close(t)}));return d;
  }),button('+',()=>newTab()));
  tabs.forEach(t=>t.view?.classList.toggle('on',t===cur));
  $('home').hidden=!!cur.url;
  if(document.activeElement!==$('address'))$('address').value=cur.url;
  runFx();
  $('star').textContent=marks.some(m=>m.url===cur.url)?'♥':'♡';
  $('marks').replaceChildren(...marks.map(m=>button(m.title.slice(0,28),()=>go(m.url))));
  $('history').replaceChildren(...hist.slice(0,30).map(h=>button(h.title,()=>go(h.url))));
}
let fxId;
function apply(){
  const r=document.documentElement.style;
  r.setProperty('--c1',cfg.c1);r.setProperty('--c2',cfg.c2);r.setProperty('--r',cfg.radius+'px');
  const th=THEMES.find(t=>t.id===cfg.bg),bg=$('bg').style;
  bg.backgroundImage=th?`linear-gradient(rgba(0,0,0,${th.dim}),rgba(0,0,0,${th.dim+.15})),url(bg/${th.id}.jpg)`:'';bg.backgroundPosition=th?th.pos:'';
  if((th&&th.id)!==fxId){fxId=th&&th.id;setFx(th&&th.fx)}runFx();
  document.body.classList.toggle('side',cfg.side);document.body.classList.toggle('still',!cfg.anim||cfg.game||ml>=2);document.body.classList.toggle('game',cfg.game);$('gamebtn').classList.toggle('on',cfg.game);
  for(const k in cfg){const e=$(k);if(e)e[e.type==='checkbox'?'checked':'value']=cfg[k]}
  app.block(cfg.block||cfg.game);save('cfg',cfg);
}
for(const k in cfg)if(k!=='game')$(k)?.addEventListener('input',e=>{const el=e.target;cfg[k]=el.type==='checkbox'?el.checked:el.value;if(k==='c1'||k==='c2')cfg.bg='';apply()});
const look=(t)=>`linear-gradient(135deg,${t.c1}99,${t.c2}55),url(bg/t/${t.id}.jpg)`;
if(cfg.bg===undefined)cfg.bg=({'#2b0a2e':'yandere','#6d3b63':'sakura','#0b1026':'night','#06283d':'ocean','#4a1942':'sunset','#0b2b20':'forest'})[cfg.c1]||'';
for(const t of THEMES){
  const btn=button(t.n,()=>{cfg.c1=t.c1;cfg.c2=t.c2;cfg.bg=t.id;apply()});btn.style.background=look(t)+' center/cover';$('themes').append(btn);
}
const cv=$('fx'),g=cv.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
let W=0,H=0,P=[],T=null,raf=0,last=0,tm=0;
const rnd=(a,b)=>a+Math.random()*(b-a);
function size(){W=cv.width=innerWidth;H=cv.height=innerHeight}
addEventListener('resize',size);size();
function mk(init){const f=T,rise=f.m==='rise';
  return{x:rnd(0,W),y:init||f.m==='twinkle'?rnd(0,H):rise?H+30:-30,s:rnd(...f.s),v:rnd(...f.v),ph:rnd(0,6.28),w:rnd(.4,1.4),ch:f.g[Math.floor(Math.random()*f.g.length)]}}
function setFx(f){T=f||null;P=[];if(T)for(let i=0;i<T.n;i++)P.push(mk(true))}
function loop(now){
  raf=requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;tm+=dt;
  g.clearRect(0,0,W,H);g.fillStyle=T.c;
  for(const p of P){
    if(T.m!=='twinkle'){
      p.y+=(T.m==='rise'?-p.v:p.v)*dt;p.x+=Math.sin(tm*p.w+p.ph)*10*dt*(T.g[0]==='|'?0:1);
      if(p.y<-40||p.y>H+40)Object.assign(p,mk(false));
    }
    g.globalAlpha=.35+.5*Math.abs(Math.sin(tm*p.w+p.ph));
    g.font=p.s+'px serif';g.fillText(p.ch,p.x,p.y);
  }
}
function runFx(){
  const on=T&&cfg.anim&&!cfg.game&&ml<2&&!reduce&&!document.hidden&&cur&&!cur.url;
  if(on&&!raf){last=performance.now();raf=requestAnimationFrame(loop)}
  else if(!on&&raf){cancelAnimationFrame(raf);raf=0;g.clearRect(0,0,W,H)}
}
document.addEventListener('visibilitychange',runFx);
let tt;function toast(m){const e=$('toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2800)}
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
$('who').textContent='Вы вошли как '+NAME;
$('logout').onclick=()=>location.reload();
const actions={perm:r=>{permQ.push(r);showPerm()},
  new:()=>newTab(),close:()=>close(cur),address:()=>$('address').select(),
  reload:()=>cur.view?.reload(),back:()=>cur.view?.canGoBack()&&cur.view.goBack(),forward:()=>cur.view?.canGoForward()&&cur.view.goForward(),
  next:()=>select(tabs[(tabs.indexOf(cur)+1)%tabs.length]),
  star:()=>{if(!cur.url)return;const had=marks.some(m=>m.url===cur.url);marks=had?marks.filter(m=>m.url!==cur.url):[...marks,{url:cur.url,title:cur.title}];save('marks',marks);draw()},
  open:url=>newTab(url)
};
app.onCmd((a,v)=>actions[a](v));
for(const id of ['back','forward','reload','star'])$(id).onclick=actions[id];
$('menu').onclick=()=>$('panel').classList.toggle('open');
$('clear').onclick=()=>{hist=[];save('hist',hist);draw()};
for(const id of ['address','search'])$(id).onkeydown=e=>{if(e.key==='Enter'){e.target.blur();go(e.target.value);e.target.value=id==='search'?'':cur.url}};
const tick=()=>$('clock').textContent=new Date().toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'});
setInterval(tick,5000);tick();
setInterval(()=>{const m=cfg.game?1:ml>=1?Math.min(+cfg.sleep||5,5):+cfg.sleep;if(!m)return;for(const t of tabs)if(Date.now()-t.used>m*60000&&sleep(t))draw()},30000);
apply();newTab();

async function check(){
  const v=await app.update();if(!v)return;
  $('update').hidden=false;
  $('update').querySelector('span').textContent=`Вышло обновление ${v}. Ваша версия может перестать работать.`;
}
$('update').querySelector('button').onclick=()=>app.download();
check();setInterval(check,3600000);
