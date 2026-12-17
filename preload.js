const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('app',{
  onCmd:f=>ipcRenderer.on('cmd',(e,a,v)=>f(a,v)),
  update:()=>ipcRenderer.invoke('update'),
  download:()=>ipcRenderer.send('download'),
  block:v=>ipcRenderer.send('block',v)
});
