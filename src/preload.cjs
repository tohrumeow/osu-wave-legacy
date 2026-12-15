const {contextBridge,ipcRenderer:ipc}=require('electron')
contextBridge.exposeInMainWorld('player',{
  library:a=>ipc.invoke('library',a),
  preview:id=>ipc.invoke('preview',id),
  wallpaper:()=>ipc.invoke('wallpaper'),
  status:state=>ipc.send('status',state),
  appearance:(enabled,cursor)=>ipc.send('appearance',enabled,cursor),
  window:cmd=>ipc.send('window',cmd),
  listen:fn=>ipc.on('action',(_,id,value)=>fn(id,value))
})
