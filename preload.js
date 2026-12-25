const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('app',{
  onCmd:f=>ipcRenderer.on('cmd',(e,a,v)=>f(a,v)),
  update:()=>ipcRenderer.invoke('update'),
  download:()=>ipcRenderer.send('download'),
  bookmarks:()=>ipcRenderer.invoke('bookmarks'),
  permReply:(i,a,r)=>ipcRenderer.send('perm-reply',i,a,r),
  permReset:()=>ipcRenderer.send('perm-reset'),
  memLevel:()=>ipcRenderer.invoke('memlevel'),
  setMem:v=>ipcRenderer.send('setmem',v),
  memory:ids=>ipcRenderer.invoke('mem',ids),
  block:v=>ipcRenderer.send('block',v)
});
