const fs=require('fs'),path=require('path'),os=require('os');
const crypto=require('crypto');
const {app,BrowserWindow,Menu,ipcMain,session,shell,net,dialog,webContents,desktopCapturer,nativeImage}=require('electron');
const memFile=()=>path.join(app.getPath('userData'),'mem.json');
let level=0;try{level=JSON.parse(fs.readFileSync(memFile(),'utf8')).level|0}catch{}
if(level>=1){
  app.commandLine.appendSwitch('disable-features','BackForwardCache,MediaRouter,OptimizationHints');
  app.commandLine.appendSwitch('js-flags',level>=2?'--max-old-space-size=512 --optimize-for-size':'--max-old-space-size=1024');
  app.commandLine.appendSwitch('renderer-process-limit',level>=2?'3':'6');
  app.commandLine.appendSwitch('disable-background-networking');
  if(level>=2)app.commandLine.appendSwitch('process-per-site');
}
const dls=new Map(),dlItems=new Map(),wdir=()=>path.join(app.getPath('userData'),'walls');
const adCache=new Map();let adSet=null,httpsOnly=true;
const isAd=h=>{
  if(adCache.has(h))return adCache.get(h);
  if(!adSet){adSet=new Set();try{fs.readFileSync(path.join(__dirname,'adblock.txt'),'utf8').split('\n').forEach(l=>l&&adSet.add(l))}catch{}}
  let r=ADS.test(h),i=h;
  while(!r){if(adSet.has(i)){r=true;break}const k=i.indexOf('.');if(k<0)break;const rest=i.slice(k+1);if(!rest.includes('.'))break;i=rest}
  if(adCache.size>6000)adCache.clear();adCache.set(h,r);return r;
};
const extRoot=()=>path.join(app.getPath('userData'),'extensions');
const extReg=()=>path.join(extRoot(),'registry.json');
const readExt=()=>{try{return JSON.parse(fs.readFileSync(extReg(),'utf8'))}catch{return[]}};
const writeExt=l=>{fs.mkdirSync(extRoot(),{recursive:true});fs.writeFileSync(extReg(),JSON.stringify(l))};
const sessions=new Map();let curPart='persist:web',lastScan=new Set();
function msgOf(dir,man,v){
  if(typeof v!=='string'||!v.startsWith('__MSG_'))return v;
  try{
    const j=JSON.parse(fs.readFileSync(path.join(dir,'_locales',man.default_locale||'en','messages.json'),'utf8')),k=v.slice(6,-2).toLowerCase();
    for(const n of Object.keys(j))if(n.toLowerCase()===k)return j[n].message;
  }catch{}
  return v;
}
function readMan(dir){
  const man=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  return{man,name:String(msgOf(dir,man,man.name)||'Расширение').slice(0,60),version:String(man.version||'')};
}
function iconOf(dir,man){
  try{
    const ic=man.icons||(man.action&&man.action.default_icon)||{},ks=Object.keys(ic).map(Number).filter(Boolean).sort((a,b)=>a-b);
    if(!ks.length)return '';const f=ic[ks.find(k=>k>=32)||ks[ks.length-1]],ext=path.extname(f).slice(1).toLowerCase();
    const mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml'}[ext];
    return mime?`data:${mime};base64,`+fs.readFileSync(path.join(dir,f)).toString('base64'):'';
  }catch{return ''}
}
function findRoot(dir){
  if(fs.existsSync(path.join(dir,'manifest.json')))return dir;
  for(const n of fs.readdirSync(dir)){const p=path.join(dir,n);if(fs.statSync(p).isDirectory()&&fs.existsSync(path.join(p,'manifest.json')))return p}
  throw new Error('В папке нет manifest.json');
}
const newDest=()=>path.join(extRoot(),'x'+Date.now().toString(36)+crypto.randomBytes(2).toString('hex'));
function unpack(buf){
  let AdmZip;try{AdmZip=require('adm-zip')}catch{throw new Error('Не хватает модуля adm-zip: выполните npm install')}
  let off=0;
  if(buf.subarray(0,4).toString()==='Cr24'){const v=buf.readUInt32LE(4);off=v===3?12+buf.readUInt32LE(8):16+buf.readUInt32LE(8)+buf.readUInt32LE(12)}
  const zip=new AdmZip(buf.subarray(off)),dest=newDest();
  for(const en of zip.getEntries()){const t=path.resolve(dest,en.entryName);if(t!==dest&&!t.startsWith(dest+path.sep))throw new Error('Небезопасный архив')}
  zip.extractAllTo(dest,true);return findRoot(dest);
}
function copyIn(src){const dest=newDest();fs.cpSync(findRoot(src),dest,{recursive:true});return dest}
async function fromStore(input){
  const m=String(input).match(/[a-p]{32}/);if(!m)throw new Error('Не нашёл ID расширения (32 буквы a–p)');
  const url=`https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${process.versions.chrome}&acceptformat=crx2,crx3&x=${encodeURIComponent('id='+m[0]+'&uc')}`;
  const r=await net.fetch(url);if(!r.ok)throw new Error('Магазин не отдал файл ('+r.status+')');
  const buf=Buffer.from(await r.arrayBuffer());if(buf.subarray(0,4).toString()!=='Cr24')throw new Error('Магазин не отдал расширение');
  return unpack(buf);
}
const loadOne=(s,e)=>s.extensions.loadExtension(e.path).then(()=>{delete e.error}).catch(err=>{e.error=String(err&&err.message||err).slice(0,140)});
function loadAllExt(s){for(const e of readExt())if(e.enabled)loadOne(s,e)}
async function addExt(dir){
  const {name,version}=readMan(dir),list=readExt(),e={key:crypto.randomBytes(6).toString('hex'),name,version,path:dir,enabled:true};
  list.push(e);writeExt(list);
  for(const s of sessions.values())await loadOne(s,e);
  if(e.error){const l=readExt();l.find(x=>x.key===e.key).error=e.error;writeExt(l)}
  return e;
}
const idOf=(s,p)=>{const x=s.extensions.getAllExtensions().find(a=>a.path===p);return x&&x.id};
ipcMain.handle('ext-list',()=>{
  const s=sessions.get(curPart);
  return readExt().map(e=>{
    let icon='',popup=false;
    try{const {man}=readMan(e.path);popup=!!(man.action||man.browser_action||{}).default_popup;icon=iconOf(e.path,man)}catch{}
    return{key:e.key,name:e.name,version:e.version,enabled:e.enabled,loaded:!!(s&&idOf(s,e.path)),popup:popup&&!!(s&&idOf(s,e.path)),icon,error:e.error||''};
  });
});
const BR=[['Chrome',[process.env.LOCALAPPDATA||'','Google/Chrome/User Data'],'Google/Chrome','google-chrome'],['Edge',[process.env.LOCALAPPDATA||'','Microsoft/Edge/User Data'],'Microsoft Edge','microsoft-edge'],['Brave',[process.env.LOCALAPPDATA||'','BraveSoftware/Brave-Browser/User Data'],'BraveSoftware/Brave-Browser','BraveSoftware/Brave-Browser'],['Vivaldi',[process.env.LOCALAPPDATA||'','Vivaldi/User Data'],'Vivaldi','vivaldi'],['Яндекс Браузер',[process.env.LOCALAPPDATA||'','Yandex/YandexBrowser/User Data'],'Yandex/YandexBrowser','yandex-browser'],['Opera',[process.env.APPDATA||'','Opera Software/Opera Stable'],'com.operasoftware.Opera','opera'],['Opera GX',[process.env.APPDATA||'','Opera Software/Opera GX Stable'],'com.operasoftware.OperaGX','opera-gx']];
const SKIP=new Set(['nmmhkkegccagdldgiimedpiccmgmieda','mhjfbmdgcfjbbpaeojofohoefgiehjai','neajdppkdcdipfabeoofebfddakdcjhd','ghbmnnjooekpmoecnnnilnnbdlolhkhi','pkedcjkdefgpdelpbcmbmeomcjbeemfm']);
ipcMain.handle('ext-scan',()=>{
  const h=os.homedir(),w=process.platform==='win32',m=process.platform==='darwin',out=[];lastScan=new Set();
  for(const [name,wp,mp,lp] of BR){
    const dir=w?path.join(...wp):m?path.join(h,'Library/Application Support',mp):path.join(h,'.config',lp),seen=new Set();
    let profs=[];try{profs=fs.readdirSync(dir).filter(n=>n==='Default'||/^Profile \d+$/.test(n))}catch{}
    for(const pr of profs){
      const ed=path.join(dir,pr,'Extensions');let ids=[];try{ids=fs.readdirSync(ed)}catch{continue}
      for(const id of ids){
        if(SKIP.has(id)||seen.has(id))continue;
        try{
          const vs=fs.readdirSync(path.join(ed,id)).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
          for(const v of vs){const d=path.join(ed,id,v);if(fs.existsSync(path.join(d,'manifest.json'))){const {name:n,version}=readMan(d);seen.add(id);lastScan.add(d);out.push({browser:name,name:n,version,dir:d});break}}
        }catch{}
      }
    }
  }
  return out;
});
ipcMain.handle('ext-install',async(e,kind,value)=>{
  try{
    let dir;
    if(kind==='store')dir=await fromStore(value);
    else if(kind==='file'){
      const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Расширения',extensions:['crx','zip','nex']}]});
      if(r.canceled||!r.filePaths[0])return{ok:false,error:'cancel'};dir=unpack(fs.readFileSync(r.filePaths[0]));
    }else if(kind==='dir'){
      const r=await dialog.showOpenDialog(win,{properties:['openDirectory']});
      if(r.canceled||!r.filePaths[0])return{ok:false,error:'cancel'};dir=copyIn(r.filePaths[0]);
    }else if(kind==='browser'){
      if(!lastScan.has(value))throw new Error('Неизвестная папка');dir=copyIn(value);
    }else throw new Error('Неизвестный способ');
    const x=await addExt(dir);
    return x.error?{ok:false,error:'Установлено, но не запустилось: '+x.error}:{ok:true,name:x.name};
  }catch(err){return{ok:false,error:String(err&&err.message||err).slice(0,160)}}
});
ipcMain.handle('ext-toggle',async(e,key,on)=>{
  const l=readExt(),x=l.find(v=>v.key===key);if(!x)return;x.enabled=!!on;
  for(const s of sessions.values()){if(on)await loadOne(s,x);else{const id=idOf(s,x.path);if(id)s.extensions.removeExtension(id)}}
  writeExt(l);
});
ipcMain.handle('ext-remove',(e,key)=>{
  const l=readExt(),x=l.find(v=>v.key===key);if(!x)return;
  for(const s of sessions.values()){const id=idOf(s,x.path);if(id)s.extensions.removeExtension(id)}
  writeExt(l.filter(v=>v.key!==key));
  try{if(path.resolve(x.path).startsWith(extRoot()+path.sep))fs.rmSync(x.path,{recursive:true,force:true})}catch{}
});
ipcMain.on('ext-popup',(e,key,x,y)=>{
  const s=sessions.get(curPart),en=readExt().find(v=>v.key===key);if(!s||!en)return;
  const ex=s.extensions.getAllExtensions().find(a=>a.path===en.path);if(!ex)return;
  const man=ex.manifest,p=(man.action||man.browser_action||{}).default_popup;if(!p)return;
  const cb=win.getContentBounds();
  const pw=new BrowserWindow({parent:win,x:Math.round(cb.x+x-190),y:Math.round(cb.y+y+6),width:380,height:520,frame:false,resizable:false,skipTaskbar:true,backgroundColor:'#ffffff',webPreferences:{session:s}});
  pw.loadURL(new URL(p,ex.url).href);
  pw.on('blur',()=>{if(!pw.isDestroyed())pw.close()});
});
let win, block=true, saved={};const pend=new Map();
const ADS=/(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.com|google-analytics\.com|an\.yandex\.ru|mc\.yandex\.ru|adfox\.ru|taboola\.com|outbrain\.com|criteo\.com|adnxs\.com)$/;
const send=(a,v)=>win.webContents.send('cmd',a,v);
const done=new Set();let pid=0;
function setup(part){
  if(done.has(part))return;done.add(part);
  const s=session.fromPartition(part);
  if(level>=1)s.setSpellCheckerEnabled(false);
  s.webRequest.onBeforeRequest((d,cb)=>{
    let u;try{u=new URL(d.url)}catch{return cb({})}
    if(d.resourceType==='mainFrame'){
      if(httpsOnly&&u.protocol==='http:'&&!/^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)|\.local$|\.lan$/.test(u.hostname)){u.protocol='https:';return cb({redirectURL:u.toString()})}
      return cb({});
    }
    cb({cancel:block&&u.protocol.startsWith('http')&&isAd(u.hostname)});
  });
  s.setUserAgent(`Mozilla/5.0 (${process.platform==='darwin'?'Macintosh; Intel Mac OS X 10_15_7':process.platform==='linux'?'X11; Linux x86_64':'Windows NT 10.0; Win64; x64'}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`);
  s.webRequest.onBeforeSendHeaders((d,cb)=>{
    const h=d.requestHeaders,M=process.versions.chrome.split('.')[0];
    for(const k of Object.keys(h)){
      if(/^sec-ch-ua$/i.test(k))h[k]=`"Chromium";v="${M}", "Not.A/Brand";v="24", "Yandere";v="1"`;
      else if(/^sec-ch-ua-full-version-list$/i.test(k))h[k]=`"Chromium";v="${process.versions.chrome}", "Yandere";v="1.0"`;
    }
    cb({requestHeaders:h});
  });
  const SAFE=['fullscreen','clipboard-sanitized-write'],ASK=['media','notifications','geolocation'];
  const pf=path.join(app.getPath('userData'),'perms.json');
  try{saved=JSON.parse(fs.readFileSync(pf,'utf8'))}catch{}
  const keyOf=(u,p,t)=>{let o=u;try{o=new URL(u).origin}catch{}return o+'|'+p+(t?'|'+[].concat(t).sort().join(','):'')};
  
  s.setPermissionRequestHandler((w,p,cb,d)=>{
    if(SAFE.includes(p))return cb(true);
    if(!ASK.includes(p))return cb(false);
    const k=keyOf(d.requestingUrl,p,d.mediaTypes);
    if(k in saved)return cb(saved[k]);
    const id=++pid;pend.set(id,{cb,k,pf});
    let site=d.requestingUrl;try{site=new URL(site).hostname}catch{}
    send('perm',{id,site,perm:p,types:d.mediaTypes||[]});
  });
  s.setPermissionCheckHandler((w,p,origin,d)=>{
    if(SAFE.includes(p))return true;
    if(p==='media'){const t=d&&d.mediaType;return Object.entries(saved).some(([k,v])=>v&&k.startsWith(origin+'|media|')&&(!t||t==='unknown'||k.includes(t)))}
    return saved[origin+'|'+p]===true;
  });
  sessions.set(part,s);loadAllExt(s);
  s.setDisplayMediaRequestHandler(async(req,cb)=>{
    try{
      const src=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:260,height:160}});
      const id=++pid;pend.set(id,{pick:true,src,cb});
      send('picker',{id,list:src.map(x=>({id:x.id,name:x.name,thumb:x.thumbnail.toDataURL()}))});
    }catch{cb({})}
  });
  s.on('will-download',(e,item)=>{
    const dir=app.getPath('downloads'),name=item.getFilename(),ext=path.extname(name),base=path.basename(name,ext);
    let p=path.join(dir,name),n=1;while(fs.existsSync(p))p=path.join(dir,`${base} (${n++})${ext}`);
    item.setSavePath(p);const id=++pid;dls.set(id,p);dlItems.set(id,item);
    const info=st=>send('dl',{id,name:path.basename(p),rec:item.getReceivedBytes(),total:item.getTotalBytes(),state:st});
    info('progress');let t=0;
    item.on('updated',()=>{if(Date.now()-t>500){t=Date.now();info(item.isPaused()?'paused':'progress')}});
    item.once('done',(e2,st)=>{info(st);dlItems.delete(id)});
  });
}
app.whenReady().then(()=>{
  win=new BrowserWindow({width:1280,height:800,minWidth:700,minHeight:450,backgroundColor:'#1a0b1e',
    titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#ffffff',height:42},
    icon:path.join(__dirname,'icon.png'),webPreferences:{preload:__dirname+'/preload.js',webviewTag:true}});
  win.webContents.on('will-attach-webview',(e,p)=>{if(!/^persist:(web|u-[0-9a-f]+)$/.test(p.partition||'')){e.preventDefault();return}delete p.preload;p.nodeIntegration=false;p.contextIsolation=true;});
  const items=[['new','CmdOrCtrl+T'],['close','CmdOrCtrl+W'],['address','CmdOrCtrl+L'],['reload','CmdOrCtrl+R'],['reload','F5'],['star','CmdOrCtrl+D'],['next','Ctrl+Tab'],['switch','CmdOrCtrl+K'],['find','CmdOrCtrl+F'],['reopen','CmdOrCtrl+Shift+T'],['shot','CmdOrCtrl+Shift+S'],['zoomin','CmdOrCtrl+Plus'],['zoomin','CmdOrCtrl+='],['zoomout','CmdOrCtrl+-'],['zoom0','CmdOrCtrl+0'],['pip','Alt+P'],['reader','Alt+R'],['dark','Alt+D'],['back','Alt+Left'],['forward','Alt+Right']];
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Яндере',submenu:[...items.map(([a,k])=>({label:a,accelerator:k,click:()=>send(a)})),{role:'quit'}]},{role:'editMenu'}]));
  win.setMenuBarVisibility(false);
  win.loadFile('index.html');
});
app.on('web-contents-created',(e,c)=>{
  if(c.getType()==='webview') {
    const APPS=/^(mailto|tel|tg):/i;
    c.setWindowOpenHandler(({url,disposition})=>{
      if(APPS.test(url)){shell.openExternal(url);return{action:'deny'}}
      if(disposition==='new-window')return{action:'allow'};
      if(/^https?:/.test(url))send('open',url);
      return{action:'deny'};
    });
    c.on('will-navigate',(ev,url)=>{if(APPS.test(url)){ev.preventDefault();shell.openExternal(url)}});
  }
});
ipcMain.handle('update',async()=>{
  const {repo}=require('./package.json'); if(!repo)return null;
  try{
    const r=await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`); if(!r.ok)return null;
    const v=(await r.json()).tag_name.replace(/^v/,'');
    return v.localeCompare(app.getVersion(),undefined,{numeric:true})>0?v:null;
  }catch{return null}
});
ipcMain.on('download',()=>shell.openExternal(`https://github.com/${require('./package.json').repo}/releases/latest/download/Yandere-Setup.exe`));
function findBookmarks(){
  const h=os.homedir(),w=process.platform==='win32',m=process.platform==='darwin';
  const L=process.env.LOCALAPPDATA||'',A=process.env.APPDATA||'';
  const B=[['Chrome',[L,'Google/Chrome/User Data'],'Google/Chrome','google-chrome'],
   ['Edge',[L,'Microsoft/Edge/User Data'],'Microsoft Edge','microsoft-edge'],
   ['Brave',[L,'BraveSoftware/Brave-Browser/User Data'],'BraveSoftware/Brave-Browser','BraveSoftware/Brave-Browser'],
   ['Vivaldi',[L,'Vivaldi/User Data'],'Vivaldi','vivaldi'],
   ['Яндекс Браузер',[L,'Yandex/YandexBrowser/User Data'],'Yandex/YandexBrowser','yandex-browser'],
   ['Opera',[A,'Opera Software/Opera Stable'],'com.operasoftware.Opera','opera'],
   ['Opera GX',[A,'Opera Software/Opera GX Stable'],'com.operasoftware.OperaGX','opera-gx']];
  const out=[];
  for(const [name,wp,mp,lp] of B){
    const dir=w?path.join(...wp):m?path.join(h,'Library/Application Support',mp):path.join(h,'.config',lp);
    let dirs=[dir];try{dirs.push(...fs.readdirSync(dir).filter(n=>n==='Default'||/^Profile \d+$/.test(n)).map(n=>path.join(dir,n)))}catch{continue}
    const seen=new Map();
    const walk=n=>{if(n.type==='url'&&/^https?:/.test(n.url))seen.set(n.url,n.name||n.url);(n.children||[]).forEach(walk)};
    for(const d of dirs)try{Object.values(JSON.parse(fs.readFileSync(path.join(d,'Bookmarks'),'utf8')).roots).forEach(r=>r&&typeof r==='object'&&walk(r))}catch{}
    if(seen.size)out.push({name,items:[...seen].map(([url,title])=>({url,title}))});
  }
  return out;
}
ipcMain.handle('bookmarks',findBookmarks);
ipcMain.on('perm-reply',(e,id,allow,remember)=>{
  const p=pend.get(id);if(!p)return;pend.delete(id);p.cb(allow);
  if(remember){saved[p.k]=allow;try{fs.writeFileSync(p.pf,JSON.stringify(saved))}catch{}}
});
ipcMain.on('perm-reset',()=>{saved={};try{fs.writeFileSync(path.join(app.getPath('userData'),'perms.json'),'{}')}catch{}});
ipcMain.handle('memlevel',()=>level);
ipcMain.on('setmem',async(e,v)=>{
  try{fs.writeFileSync(memFile(),JSON.stringify({level:v}))}catch{}
  const r=await dialog.showMessageBox(win,{type:'question',buttons:['Перезапустить сейчас','Позже'],defaultId:0,message:'Режим памяти изменится после перезапуска браузера.'});
  if(r.response===0){app.relaunch();app.exit(0)}
});
ipcMain.handle('mem',(e,ids)=>{
  const m=app.getAppMetrics(),by=new Map(m.map(p=>[p.pid,p.memory.workingSetSize]));
  let total=0;m.forEach(p=>total+=p.memory.workingSetSize);
  const tabs={};
  for(const [i,id] of Object.entries(ids)){const c=webContents.fromId(id);if(c){const pid=c.getOSProcessId();if(by.has(pid))tabs[i]=Math.round(by.get(pid)/1024)}}
  return{total:Math.round(total/1024),tabs};
});
const accFile=()=>path.join(app.getPath('userData'),'accounts.json');
const readAcc=()=>{try{return JSON.parse(fs.readFileSync(accFile(),'utf8'))}catch{return{users:{}}}};
const hashPw=(p,s)=>crypto.scryptSync(p,s,64);
const OKNAME=/^[\w\u0400-\u04FF-]{3,20}$/;
ipcMain.handle('acc-list',()=>{const a=readAcc();return{names:Object.values(a.users).map(u=>u.name),last:a.last||''}});
ipcMain.handle('acc-reg',(e,n,p)=>{
  n=String(n||'').trim();p=String(p||'');
  if(!OKNAME.test(n))return{ok:false,error:'Логин: 3–20 символов, буквы, цифры, _ и -'};
  if(p.length<6)return{ok:false,error:'Пароль: минимум 6 символов'};
  const a=readAcc(),key=n.toLowerCase();
  if(a.users[key])return{ok:false,error:'Такой логин уже занят'};
  const first=!Object.keys(a.users).length,salt=crypto.randomBytes(16).toString('hex');
  const part=first?'persist:web':'persist:u-'+Buffer.from(key).toString('hex');
  a.users[key]={name:n,salt,hash:hashPw(p,salt).toString('hex'),part};a.last=n;
  fs.writeFileSync(accFile(),JSON.stringify(a));setup(part);curPart=part;
  return{ok:true,user:key,name:n,part,first};
});
ipcMain.handle('acc-login',async(e,n,p)=>{
  const a=readAcc(),u=a.users[String(n||'').trim().toLowerCase()];
  const h=hashPw(String(p||''),u?u.salt:'0'.repeat(32));
  if(!u||!crypto.timingSafeEqual(h,Buffer.from(u.hash,'hex'))){await new Promise(r=>setTimeout(r,900));return{ok:false,error:'Неверный логин или пароль'}}
  a.last=u.name;try{fs.writeFileSync(accFile(),JSON.stringify(a))}catch{}
  setup(u.part);curPart=u.part;return{ok:true,user:String(n).trim().toLowerCase(),name:u.name,part:u.part,first:false};
});
ipcMain.on('pick-reply',(e,id,sid)=>{
  const p=pend.get(id);if(!p||!p.pick)return;pend.delete(id);
  const x=p.src.find(v=>v.id===sid);
  p.cb(x?(process.platform==='win32'?{video:x,audio:'loopback'}:{video:x}):{});
});
ipcMain.on('dl-show',(e,id)=>{const p=dls.get(id);if(p)shell.showItemInFolder(p)});
ipcMain.on('dl-cancel',(e,id)=>{const i=dlItems.get(id);if(i)i.cancel()});
ipcMain.handle('wall-add',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'Картинки',extensions:['jpg','jpeg','png','webp','bmp']}]});
  if(r.canceled||!r.filePaths[0])return null;
  let img=nativeImage.createFromPath(r.filePaths[0]);if(img.isEmpty())return null;
  const sz=img.getSize();if(sz.width>1920)img=img.resize({width:1920,quality:'good'});
  const id='w'+Date.now().toString(36);fs.mkdirSync(wdir(),{recursive:true});
  fs.writeFileSync(path.join(wdir(),id+'.jpg'),img.toJPEG(85));
  const px=img.resize({width:1,height:1}).toBitmap();
  return{id,rgb:[px[2],px[1],px[0]],port:sz.width/sz.height<1.2,name:path.basename(r.filePaths[0],path.extname(r.filePaths[0])).slice(0,14)};
});
ipcMain.on('httpsonly',(e,v)=>httpsOnly=!!v);
ipcMain.handle('wall-get',(e,id,kind)=>{
  if(!/^w[a-z0-9]+$/.test(id))return null;
  try{
    const full=path.join(wdir(),id+'.jpg');
    if(kind!=='thumb')return 'data:image/jpeg;base64,'+fs.readFileSync(full).toString('base64');
    const tp=path.join(wdir(),id+'.t.jpg');
    if(!fs.existsSync(tp))fs.writeFileSync(tp,nativeImage.createFromPath(full).resize({width:260}).toJPEG(75));
    return 'data:image/jpeg;base64,'+fs.readFileSync(tp).toString('base64');
  }catch{return null}
});
ipcMain.handle('shot',async(e,wcid)=>{
  const c=(wcid&&webContents.fromId(wcid))||win.webContents,img=await c.capturePage();
  const f=path.join(app.getPath('pictures'),'Yandere-'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.png');
  fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,img.toPNG());return path.basename(f);
});
ipcMain.handle('backup-save',async(e,text)=>{
  const r=await dialog.showSaveDialog(win,{defaultPath:'yandere-backup.json',filters:[{name:'JSON',extensions:['json']}]});
  if(r.canceled||!r.filePath)return false;fs.writeFileSync(r.filePath,String(text));return true;
});
ipcMain.handle('backup-load',async()=>{
  const r=await dialog.showOpenDialog(win,{properties:['openFile'],filters:[{name:'JSON',extensions:['json']}]});
  if(r.canceled||!r.filePaths[0])return null;try{return fs.readFileSync(r.filePaths[0],'utf8')}catch{return null}
});
ipcMain.on('wall-del',(e,id)=>{if(/^w[a-z0-9]+$/.test(id))try{fs.unlinkSync(path.join(wdir(),id+'.jpg'))}catch{}});
ipcMain.on('install',async()=>{
  const {repo}=require('./package.json'),url=`https://github.com/${repo}/releases/latest/download/Yandere-Setup.exe`;
  if(process.platform!=='win32'||!repo){shell.openExternal(url);return}
  try{
    const r=await net.fetch(url);if(!r.ok)throw 0;
    const total=+r.headers.get('content-length')||0,file=path.join(os.tmpdir(),'Yandere-Setup.exe'),ws=fs.createWriteStream(file),rd=r.body.getReader();
    let got=0;
    for(;;){const {done,value}=await rd.read();if(done)break;got+=value.length;ws.write(value);if(total)send('upd',Math.round(got*100/total))}
    await new Promise(res=>ws.end(res));
    require('child_process').spawn(file,['/S','--force-run'],{detached:true,stdio:'ignore'}).unref();
    app.quit();
  }catch{send('upd',-1);shell.openExternal(url)}
});
ipcMain.on('block',(e,v)=>block=v);
app.on('window-all-closed',()=>app.quit());
