const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('app',{
  onCmd:f=>ipcRenderer.on('cmd',(e,a,v)=>f(a,v)),
  update:()=>ipcRenderer.invoke('update'),
  download:()=>ipcRenderer.send('download'),
  bookmarks:()=>ipcRenderer.invoke('bookmarks'),
  block:v=>ipcRenderer.send('block',v)
});
