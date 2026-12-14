// The same record and play mark is used in the title bar, tray and portable icon.
function bitmap(size){
  const pixels=Buffer.alloc(size*size*4)
  for(let row=0;row<size;row++)for(let col=0;col<size;col++){
    let ink=0,alpha=0
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=(col+(i+.5)/4)/size*2-1,y=(row+(j+.5)/4)/size*2-1
      const r=Math.hypot(x,y)
      if(r>.985)continue
      alpha++
      if((r>.717 && r<.825) || (x>-.225 && x<.46-Math.abs(y)*1.6))ink++
    }
    const p=(row*size+col)*4
    for(const [k,c] of [162,112,255].entries())
      pixels[p+k]=Math.round((c*(alpha-ink)+[26,19,21][k]*ink)/16)
    pixels[p+3]=Math.round(255*alpha/16)
  }
  return pixels
}

module.exports=bitmap
if(require.main===module){
  const sizes=[16,32,48,64,128,256]
  const header=Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  let offset=header.length
  const frames=sizes.map((n,i)=>{
    const data=bitmap(n)
    const stride=n*4
    const frame=Buffer.alloc(40+n*stride+n*Math.ceil(n/32)*4)
    frame.writeUInt32LE(40,0)
    frame.writeUInt32LE(n,4)
    frame.writeUInt32LE(n*2,8)
    frame.writeUInt16LE(1,12)
    frame.writeUInt16LE(32,14)
    frame.writeUInt32LE(n*stride,20)
    for(let y=0;y<n;y++)data.copy(frame,40+(n-1-y)*stride,y*stride,(y+1)*stride)
    const entry=6+i*16
    header[entry]=header[entry+1]=n%256
    header.writeUInt16LE(1,entry+4)
    header.writeUInt16LE(32,entry+6)
    header.writeUInt32LE(frame.length,entry+8)
    header.writeUInt32LE(offset,entry+12)
    offset+=frame.length
    return frame
  })
  require('node:fs').writeFileSync('dist/beatloop.ico',Buffer.concat([header,...frames]))
}
