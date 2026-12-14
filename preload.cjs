const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('player',{
  library:a=>ipc.invoke('library',a),
  preview:id=>ipc.invoke('preview',id),
  wallpaper:()=>ipc.invoke('wallpaper'),
  status:(label,on,speed)=>ipc.send('status',label,on,speed),
  window:cmd=>ipc.send('window',cmd),
  listen:fn=>ipc.on('action',(_,id)=>fn(id))
})
