const {fork}=require('node:child_process')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const watchLibrary=require('./watch.cjs')

function readSources(roots){
  return new Promise((resolve,reject)=>{
    const child=fork(join(__dirname,'scan.cjs'),[],{env:{...process.env,ELECTRON_RUN_AS_NODE:'1'}})
    child.on('error',reject)
    child.on('exit',code=>reject(Error('Ошибка чтения библиотеки '+code)))
    child.once('message',resolve)
    child.send(roots)
  })
}

// Keep the last successful snapshot of each folder independently. A locked
// database must not clear the queue or unload the playing audio element.
function createLibrary(notify,read=readSources,watch=watchLibrary){
  const sources=new Map()
  let closed=false
  function invalidate(root){
    const source=sources.get(root)
    if(!source)return
    source.dirty=true
    notify()
  }
  function forget(root){
    const source=sources.get(root)
    source.stop()
    clearTimeout(source.retry)
    sources.delete(root)
  }
  function sync(roots){
    for(const root of sources.keys())if(!roots.includes(root))forget(root)
    for(const root of roots){
      if(sources.has(root))continue
      sources.set(root,{tracks:[],dirty:true,stop:watch(root,invalidate),failures:0})
    }
  }
  async function refresh(roots,automatic){
    sync(roots)
    const changed=roots.filter(root=>!automatic||sources.get(root).dirty)
    if(automatic && !changed.length)return
    for(const root of changed){
      const source=sources.get(root)
      clearTimeout(source.retry)
      source.dirty=false
    }
    let results
    try{ results=await read(changed) }
    catch(error){ results=changed.map(root=>({errors:[root+' — '+error.message]})) }
    if(closed)return
    changed.forEach((root,index)=>{
      const source=sources.get(root)
      const {tracks,errors}=results[index]
      source.errors=errors
      if(errors.length){
        // Retry transient Realm copy errors without looping on a missing drive.
        if(++source.failures<=3)source.retry=setTimeout(()=>invalidate(root),4000*source.failures)
        return
      }
      source.failures=0
      for(const t of tracks){
        t.audio=pathToFileURL(t.audio).href
        if(t.cover)t.cover=pathToFileURL(t.cover).href
        if(t.map)t.map=pathToFileURL(t.map).href
      }
      source.tracks=tracks
    })
    const merged=new Map(),errors=[]
    for(const root of roots){
      const source=sources.get(root)
      errors.push(...source.errors)
      for(const t of source.tracks)merged.set(t.audio,t)
    }
    return {tracks:[...merged.values()],errors,roots}
  }
  return {refresh,close:()=>{closed=true;sync([])}}
}

module.exports=createLibrary
