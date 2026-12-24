const $=id=>document.getElementById(id);
const load=(k,d)=>{try{return JSON.parse(localStorage[k])}catch{return d}};
const save=(k,v)=>localStorage[k]=JSON.stringify(v);
const cfg={c1:'#2b0a2e',c2:'#c2185b',side:false,anim:true,radius:14,game:false,engine:'https://www.google.com/search?q=',block:true,sleep:'15',...load('cfg',{})};
let marks=load('marks',[]),hist=load('hist',[]),tabs=[],cur;

const toUrl=q=>/^https?:\/\//i.test(q)?q:/^[^\s]+\.[^\s]{2,}$/.test(q)?'https://'+q:cfg.engine+encodeURIComponent(q);
function button(text,fn){const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}

function newTab(url){const t={url:'',title:'Новая вкладка',used:Date.now(),fresh:true};tabs.push(t);select(t);if(url)go(url);else $('search').focus()}
function sleep(t){if(t!==cur&&t.view&&!t.playing){t.view.remove();t.view=null;return 1}return 0}
function select(t){const old=cur;if(old)old.used=Date.now();cur=t;if(cfg.game&&old&&old!==t&&sleep(old))toast('Прошлая вкладка уснула');if(t.url&&!t.view)wake(t);draw()}
function wake(t){
  const v=t.view=document.createElement('webview');
  v.setAttribute('partition','persist:web');v.setAttribute('allowpopups','');v.src=t.url;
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
  $('star').textContent=marks.some(m=>m.url===cur.url)?'♥':'♡';
  $('marks').replaceChildren(...marks.map(m=>button(m.title.slice(0,28),()=>go(m.url))));
  $('history').replaceChildren(...hist.slice(0,30).map(h=>button(h.title,()=>go(h.url))));
}
function apply(){
  const r=document.documentElement.style;
  r.setProperty('--c1',cfg.c1);r.setProperty('--c2',cfg.c2);r.setProperty('--r',cfg.radius+'px');
  document.body.style.backgroundImage=cfg.bg&&!cfg.game?`linear-gradient(#0003,#0005),url(bg/${cfg.bg}.jpg)`:'';
  document.body.classList.toggle('side',cfg.side);document.body.classList.toggle('still',!cfg.anim||cfg.game);document.body.classList.toggle('game',cfg.game);$('gamebtn').classList.toggle('on',cfg.game);
  for(const k in cfg){const e=$(k);if(e)e[e.type==='checkbox'?'checked':'value']=cfg[k]}
  app.block(cfg.block||cfg.game);save('cfg',cfg);
}
for(const k in cfg)if(k!=='game')$(k)?.addEventListener('input',e=>{const el=e.target;cfg[k]=el.type==='checkbox'?el.checked:el.value;if(k==='c1'||k==='c2')cfg.bg='';apply()});
const THEMES=[['Яндере','#2a0d02','#b84a0a','yandere'],['Сакура','#3a1040','#c2418f','sakura'],['Полночь','#0b0a35','#3d2c9d','night'],['Океан','#03263d','#0b7fa8','ocean'],['Закат','#3d0f45','#d1482d','sunset'],['Лес','#0b2410','#4f7d24','forest']];
const look=(a,b,bg)=>`linear-gradient(135deg,${a}99,${b}66),url(bg/${bg}.jpg)`;
if(cfg.bg===undefined)cfg.bg=THEMES.find(t=>t[0]===({'#2b0a2e':'Яндере','#6d3b63':'Сакура','#0b1026':'Полночь','#06283d':'Океан','#4a1942':'Закат','#0b2b20':'Лес'})[cfg.c1])?.[3]||'';
for(const [n,a,b,bg] of THEMES){
  const btn=button(n,()=>{cfg.c1=a;cfg.c2=b;cfg.bg=bg;apply()});btn.style.background=look(a,b,bg)+' center/cover';$('themes').append(btn);
}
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
setInterval(()=>{const m=cfg.game?1:+cfg.sleep;if(!m)return;for(const t of tabs)if(Date.now()-t.used>m*60000&&sleep(t))draw()},30000);
apply();newTab();

async function check(){
  const v=await app.update();if(!v)return;
  $('update').hidden=false;
  $('update').querySelector('span').textContent=`Вышло обновление ${v}. Ваша версия может перестать работать.`;
}
$('update').querySelector('button').onclick=()=>app.download();
check();setInterval(check,3600000);
