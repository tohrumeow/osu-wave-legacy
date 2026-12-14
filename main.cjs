const {app,BrowserWindow,Tray,Menu,nativeImage,ipcMain,dialog,screen}=require('electron')
const fs=require('node:fs'),path=require('node:path')
const createLibrary=require('./library.cjs')
const {pathToFileURL}=require('node:url')
const join=path.join
let win,tray,mini=false,fullBounds,roots
const library=createLibrary(()=>send('sync'))
const config=join(app.getPath('userData'),'folders.json')
function logo(){
  const pixels=Buffer.alloc(64*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    if(Math.hypot(x-31.5,y-31.5)>31)continue
    const bar=[9,18,12].some((h,i)=>Math.abs(x-19-i*13)<4 && Math.abs(y-32)<h)
    pixels.writeUInt32LE(bar?0xffffffff:0xffff5599,(y*64+x)*4)
  }
  return nativeImage.createFromBitmap(pixels,{width:64,height:64})
}
function mode(small){
  if(!mini) fullBounds=win.getBounds()
  mini=small
  win.setMinimumSize(1,1)
  win.setResizable(true)
  if(small){
    const {x,y,width,height}=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    win.setBounds({x:x+width-438,y:y+height-168,width:420,height:150})
    win.setResizable(false)
  }else{
    win.setBounds(fullBounds)
    win.setMinimumSize(820,550)
  }
  win.setAlwaysOnTop(small)
  win.show()
}
function send(action){
  if(win && !win.isDestroyed())win.webContents.send('action',action)
}
function status(_,label,playing,speed){
  label=String(label||'Beatloop').slice(0,120)
  tray.setToolTip(label)
  tray.setContextMenu(Menu.buildFromTemplate([
    {label,enabled:false},
    ...[['Назад','prev'],[playing?'Пауза':'Играть','play'],['Дальше','next']].map(([label,id])=>({label,click:()=>send(id)})),
    {type:'separator'},
    ...[['HT   ×0,75','ht'],['Обычная   ×1','nm'],['DT   ×1,5','dt']].map(([label,id])=>({
      label,type:'radio',checked:(speed||'nm')===id,click:()=>send(id)
    })),
    {type:'separator'},{label:'Библиотека',click:()=>mode(false)},
    {label:'Мини-плеер',click:()=>mode(true)},{label:'Выход',click:()=>app.quit()}
  ]))
}
ipcMain.handle('library',async(_,action)=>{
  if(action==='add'){
    const result=await dialog.showOpenDialog(win,{title:'Папка Songs или папка с client.realm',properties:['openDirectory']})
    if(result.canceled)return
    roots=[...new Set([...roots,...result.filePaths])]
  }else if(Number.isInteger(action) && action>=0) roots.splice(action,1)
  if(action!=='auto')fs.writeFileSync(config,JSON.stringify(roots))
  return library.refresh(roots,action==='auto')
})
ipcMain.handle('wallpaper',async()=>{
  const result=await dialog.showOpenDialog(win,{title:'Фон мини-плеера',properties:['openFile'],
    filters:[{name:'Изображения',extensions:['png','jpg','jpeg','webp']}]})
  if(result.canceled)return
  return pathToFileURL(result.filePaths[0]).href
})
ipcMain.handle('preview',async(_,id)=>{
  if(!/^\d{1,10}$/.test(id))return
  const url='https://osu.ppy.sh/beatmapsets/'+id
  const html=await (await fetch(url,{signal:AbortSignal.timeout(9000)})).text()
  for(const [,body] of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)){
    if(!body.includes('"preview_url"'))continue
    const data=JSON.parse(body)
    if(data.id===Number(id) && data.preview_url)return {
      artist:data.artist,title:data.title,mapper:data.creator,source:'превью',
      audio:'https://b.ppy.sh/preview/'+id+'.mp3',
      cover:'https://assets.ppy.sh/beatmaps/'+id+'/covers/cover.jpg'
    }
  }
})
ipcMain.on('status',status)
ipcMain.on('window',(_,cmd)=>{
  if(cmd==='mini')mode(!mini)
  if(cmd==='hide')win.hide()
  if(cmd==='min')win.minimize()
  if(cmd==='quit')app.quit()
})
if(!app.requestSingleInstanceLock())app.quit()
else app.whenReady().then(()=>{
  const icon=logo()
  try{roots=JSON.parse(fs.readFileSync(config,'utf8'))}
  catch{roots=[join(app.getPath('appData'),'osu'),join(process.env.LOCALAPPDATA,'osu!','Songs')].filter(p=>fs.existsSync(p))}
  win=new BrowserWindow({width:1160,height:760,minWidth:820,minHeight:550,frame:false,icon,
    backgroundColor:'#17141d',webPreferences:{preload:join(__dirname,'preload.cjs'),sandbox:true,backgroundThrottling:false}})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.on('closed',()=>{library.close();app.quit()})
  tray=new Tray(icon)
  tray.on('click',()=>mode(true))
  status()
  app.on('second-instance',()=>mode(false))
  win.loadFile(join(__dirname,'index.html'))
})
