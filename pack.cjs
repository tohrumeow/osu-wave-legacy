const fs=require('node:fs')
const {join}=require('node:path')
if(process.platform!=='win32'||process.arch!=='x64')throw Error('Use Windows x64')
require('./build-bar.cjs')
const folder='dist/osu-wave'
const app=join(folder,'resources/app')
const copy=(from,to,filter)=>fs.cpSync(from,to,{recursive:true,filter})
fs.accessSync('node_modules/realm/prebuilds/node/realm.node')
copy('node_modules/electron/dist',folder,p=>!p.endsWith('default_app.asar'))
fs.renameSync(join(folder,'electron.exe'),join(folder,'osu-wave.exe'))
fs.mkdirSync(app,{recursive:true})
copy('dist/wave.png',join(app,'wave.png'))
copy('design/wave.svg',join(app,'design/wave.svg'))
copy('dist/bar-metrics.exe',join(app,'bar-metrics.exe'))
for(const file of ['package.json','index.html','pill.html','pill.js','pill-preload.cjs','main.cjs','scan.cjs','library.cjs','watch.cjs','themes.js','icons.js','preload.cjs','taskbar.cjs','nightcore.js','style.css','surface.js','cursor.svg','target.svg','scrub.svg','ui.js','LICENSE','README.md'])
  copy(file,join(app,file))
for(const [dir,info] of Object.entries(require('./package-lock.json').packages)){
  if(!dir||info.dev||!fs.existsSync(dir))continue
  copy(dir,join(app,dir),p=>!/[\\/]prebuilds[\\/](apple|android)$/.test(p))
}
