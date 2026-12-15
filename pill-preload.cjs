const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('capsule',{
  action:(id,value)=>ipc.send('pill',id,value),
  listen:fn=>ipc.on('media',(_,state)=>fn(state))
})
