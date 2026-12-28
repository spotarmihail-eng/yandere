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
let win, block=true, saved={};const pend=new Map();
const ADS=/(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.com|google-analytics\.com|an\.yandex\.ru|mc\.yandex\.ru|adfox\.ru|taboola\.com|outbrain\.com|criteo\.com|adnxs\.com)$/;
const send=(a,v)=>win.webContents.send('cmd',a,v);
const done=new Set();let pid=0;
function setup(part){
  if(done.has(part))return;done.add(part);
  const s=session.fromPartition(part);
  if(level>=1)s.setSpellCheckerEnabled(false);
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:block&&d.resourceType!=='mainFrame'&&ADS.test(new URL(d.url).hostname)}));
  s.setUserAgent(`Mozilla/5.0 (${process.platform==='darwin'?'Macintosh; Intel Mac OS X 10_15_7':process.platform==='linux'?'X11; Linux x86_64':'Windows NT 10.0; Win64; x64'}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`);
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
  const items=[['new','CmdOrCtrl+T'],['close','CmdOrCtrl+W'],['address','CmdOrCtrl+L'],['reload','CmdOrCtrl+R'],['reload','F5'],['star','CmdOrCtrl+D'],['next','Ctrl+Tab'],['switch','CmdOrCtrl+K'],['back','Alt+Left'],['forward','Alt+Right']];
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
  fs.writeFileSync(accFile(),JSON.stringify(a));setup(part);
  return{ok:true,user:key,name:n,part,first};
});
ipcMain.handle('acc-login',async(e,n,p)=>{
  const a=readAcc(),u=a.users[String(n||'').trim().toLowerCase()];
  const h=hashPw(String(p||''),u?u.salt:'0'.repeat(32));
  if(!u||!crypto.timingSafeEqual(h,Buffer.from(u.hash,'hex'))){await new Promise(r=>setTimeout(r,900));return{ok:false,error:'Неверный логин или пароль'}}
  a.last=u.name;try{fs.writeFileSync(accFile(),JSON.stringify(a))}catch{}
  setup(u.part);return{ok:true,user:String(n).trim().toLowerCase(),name:u.name,part:u.part,first:false};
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
ipcMain.handle('wall-get',(e,id)=>{
  if(!/^w[a-z0-9]+$/.test(id))return null;
  try{return 'data:image/jpeg;base64,'+fs.readFileSync(path.join(wdir(),id+'.jpg')).toString('base64')}catch{return null}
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
