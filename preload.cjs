const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('player',{
  library:a=>ipc.invoke('library',a),
  preview:id=>ipc.invoke('preview',id),
  status:(label,on)=>ipc.send('status',label,on),
  window:cmd=>ipc.send('window',cmd),
  listen:fn=>ipc.on('action',(_,id)=>fn(id))
})
