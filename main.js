const {app,BrowserWindow,Menu,ipcMain,session,shell,net}=require('electron');
let win, block=true;
const ADS=/(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|adservice\.google\.com|google-analytics\.com|an\.yandex\.ru|mc\.yandex\.ru|adfox\.ru|taboola\.com|outbrain\.com|criteo\.com|adnxs\.com)$/;
const send=(a,v)=>win.webContents.send('cmd',a,v);
app.whenReady().then(()=>{
  const s=session.fromPartition('persist:web');
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:block&&ADS.test(new URL(d.url).hostname)}));
  const ok=p=>['fullscreen','clipboard-sanitized-write'].includes(p);
  s.setPermissionRequestHandler((w,p,cb)=>cb(ok(p)));
  s.setPermissionCheckHandler((w,p)=>ok(p));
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
  if(c.getType()==='webview') c.setWindowOpenHandler(({url})=>{if(/^https?:/.test(url))send('open',url);return{action:'deny'};});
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
ipcMain.on('block',(e,v)=>block=v);
app.on('window-all-closed',()=>app.quit());
