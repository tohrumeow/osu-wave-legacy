const {contextBridge,ipcRenderer:ipc}=require('electron')
ipc.on('pill-height',(_,height)=>document.documentElement.style.setProperty('--pill-height',height+'px'))
contextBridge.exposeInMainWorld('capsule',{
  action:(id,value)=>ipc.send('pill',id,value),
  listen:fn=>ipc.on('media',(_,state)=>fn(state))
})
