const shortcuts=(()=>{
  const defaults={play:'Ctrl+Alt+Space',prev:'Ctrl+Alt+Left',next:'Ctrl+Alt+Right',
    ht:'Ctrl+Alt+1',nm:'Ctrl+Alt+2',dt:'Ctrl+Alt+3',nc:'Ctrl+Alt+4',
    mini:'Ctrl+Alt+M',bar:'Ctrl+Alt+B',full:'Ctrl+Alt+L'}
  function accelerator(e){
    if(e.metaKey)return ''
    const code=e.code.replace(/^(?:Key|Digit|Arrow)/,'')
    if(!/^(?:[0-9A-Z]|Space|Left|Right|Up|Down|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(code))return ''
    if(!e.altKey&&!e.ctrlKey&&!/^F\d+$/.test(code))return ''
    return [e.ctrlKey&&'Ctrl',e.altKey&&'Alt',e.shiftKey&&'Shift',code].filter(Boolean).join('+')
  }
  function valid(key){
    return typeof key==='string' && key.length<=32 &&
      /^(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:[0-9A-Z]|Space|Left|Right|Up|Down|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(key) &&
      /^(?:Ctrl\+|Alt\+|(?:Shift\+)?F\d+$)/.test(key)
  }
  return {defaults,valid,accelerator}
})()
if(typeof module!=='undefined')module.exports=shortcuts
