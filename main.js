const fs=require('fs'),path=require('path'),os=require('os');
const {app,BrowserWindow,Menu,ipcMain,session,shell,net}=require('electron');
let win, block=true, saved={};const pend=new Map();
const ADS=/(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.com|google-analytics\.com|an\.yandex\.ru|mc\.yandex\.ru|adfox\.ru|taboola\.com|outbrain\.com|criteo\.com|adnxs\.com)$/;
const send=(a,v)=>win.webContents.send('cmd',a,v);
app.whenReady().then(()=>{
  const s=session.fromPartition('persist:web');
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:block&&d.resourceType!=='mainFrame'&&ADS.test(new URL(d.url).hostname)}));
  s.setUserAgent(`Mozilla/5.0 (${process.platform==='darwin'?'Macintosh; Intel Mac OS X 10_15_7':process.platform==='linux'?'X11; Linux x86_64':'Windows NT 10.0; Win64; x64'}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome.split('.')[0]}.0.0.0 Safari/537.36`);
  const SAFE=['fullscreen','clipboard-sanitized-write'],ASK=['media','notifications','geolocation'];
  const pf=path.join(app.getPath('userData'),'perms.json');
  try{saved=JSON.parse(fs.readFileSync(pf,'utf8'))}catch{}
  const keyOf=(u,p,t)=>{let o=u;try{o=new URL(u).origin}catch{}return o+'|'+p+(t?'|'+[].concat(t).sort().join(','):'')};
  let pid=0;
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
  win=new BrowserWindow({width:1280,height:800,minWidth:700,minHeight:450,backgroundColor:'#1a0b1e',
    titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:'#ffffff',height:42},
    webPreferences:{preload:__dirname+'/preload.js',webviewTag:true}});
  win.webContents.on('will-attach-webview',(e,p)=>{delete p.preload;p.nodeIntegration=false;p.contextIsolation=true;});
  const items=[['new','CmdOrCtrl+T'],['close','CmdOrCtrl+W'],['address','CmdOrCtrl+L'],['reload','CmdOrCtrl+R'],['reload','F5'],['star','CmdOrCtrl+D'],['next','Ctrl+Tab'],['back','Alt+Left'],['forward','Alt+Right']];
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
ipcMain.on('block',(e,v)=>block=v);
app.on('window-all-closed',()=>app.quit());
