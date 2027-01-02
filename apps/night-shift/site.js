(()=>{
 const one=selector=>document.querySelector(selector)
 const all=selector=>[...document.querySelectorAll(selector)]
 const memory={}
 function read(key){
   try{return sessionStorage.getItem('foundry-2027:'+key)}catch{return memory[key]}
 }
 function write(key,value){
   try{sessionStorage.setItem('foundry-2027:'+key,value)}catch{memory[key]=value}
 }
 const filter=one('[data-filter]')
 if(filter){
   const acts=all('[data-set]')
   let mine=read('filter')==='true'&&!location.hash
   function update(){
     let count=0
     for(const action of acts){
       const saved=read('set'+action.dataset.set)==='true'
       action.setAttribute('aria-pressed',saved)
       action.firstElementChild.textContent=saved?'✓':'+'
       action.lastElementChild.textContent=saved?'Saved':'Save set'
       action.closest('article').hidden=mine&&!saved
       if(saved)count++
     }
     one('#empty').hidden=!mine||count>0
     one('#count').textContent=count+' saved'
     filter.textContent=mine?'All sets':'My night'
     filter.setAttribute('aria-pressed',mine)
   }
   for(const action of acts)action.onclick=()=>{
     const key='set'+action.dataset.set
     write(key,read(key)!=='true'?'true':'false')
     update()
     if(mine)filter.focus()
   }
   filter.onclick=()=>{mine=!mine;write('filter',String(mine));update()}
   window.addEventListener('pageshow',update)
   update()
 }
 if(one('#sample')){
   const draw=()=>{
     const n=one('[name=seat]:checked').value
     const mode=one('[name=kind]:checked').value
     const query=new URLSearchParams({seat:n,kind:mode}).toString()
     if(location.protocol!=='file:')history.replaceState(null,'','?'+query)
     for(const link of all('[data-theme-link],.nexttheme'))link.search=query
     const ticket=one('#'+mode).innerHTML.replaceAll('>12</text>','>'+n+'</text>').replace('B   E12','B   E'+n)
     const data='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(ticket)
     one('#sample').src=data
     one('#sample').alt='Night Shift, '+(mode==='stub'?'one-ink':'full-color')+' ticket. Gate B, row E, seat '+n
     one('#export').href=data
     one('#export').download=document.body.classList[0]+'-night-shift-E'+n+'-'+mode+'.svg'
     one('#sample').hidden=false
     one('#export').hidden=false
     one('#receipt').textContent='Gate B · Row E · Seat '+n
   }
   function restore(){
     const params=new URLSearchParams(location.search)
     for(const input of all('input[type=radio]')){
       if((params.get(input.name)||read(input.name))===input.value){
         input.checked=true
         write(input.name,input.value)
       }
     }
     draw()
   }
   document.addEventListener('change',e=>{if(e.target.matches('input[type=radio]')){write(e.target.name,e.target.value);draw()}})
   window.addEventListener('pageshow',restore)
   restore()
 }
 const menu=one('#switchboard')
 if(menu){
  const launch=one('#launch')
  const organizer=document.body.classList[0]
  const updateReturnLinks=()=>{
    const seat=one('[name=seat]:checked')?.value||read('seat')
    const mode=read('gallery')||one('[name=kind]:checked')?.value
    const back=new URLSearchParams({mode:['admit','stub'].includes(mode)?mode:'poster',organizer})
    const guide=new URLSearchParams()
    if(['catnap','signal','moonpool'].includes(organizer))guide.set('organizer',organizer)
    if(/^1[1-4]$/.test(seat)){
      back.set('seat',seat)
      guide.set('seat',seat)
    }
    one('.boardlink').search=back
    one('.resources a[href*="design-system/"]').search=guide
  }
  updateReturnLinks()
  window.addEventListener('pageshow',updateReturnLinks)
  document.addEventListener('change',updateReturnLinks)
  const updateTargets=()=>{
    const hash=/^#([0-2]|tokens)$/.test(location.hash)?location.hash:''
    for(const link of all('[data-theme-link],.nexttheme'))link.hash=hash
  }
  updateTargets()
  window.addEventListener('hashchange',updateTargets)
  menu.addEventListener('toggle',()=>{
    const open=menu.matches(':popover-open')
    launch.setAttribute('aria-expanded',open)
    if(open)menu.querySelector('[popovertargetaction="hide"]').focus({preventScroll:true})
    else if(document.activeElement===document.body||menu.contains(document.activeElement))launch.focus({preventScroll:true})
  })
  window.addEventListener('pagehide',()=>menu.hidePopover())
 }
})()

if(document.querySelector('#overrides')){
 const result=document.querySelector('.copy-result')
 const code=document.querySelector('#overrides')
 // The linked stylesheet is editable in each ZIP. file: may hide its CSS rules.
 const styles=getComputedStyle(document.documentElement)
 const value=key=>styles.getPropertyValue(key).trim()
 const source=document.querySelector('link[data-theme-source]')
 let rules
 try{rules=source.sheet?.cssRules}catch{}
 if(rules){
   const declarations=new Map()
   for(const rule of rules){
     if(rule.selectorText!==':root')continue
     for(const key of rule.style)if(key.startsWith('--')){
       const important=rule.style.getPropertyPriority(key)?' !important':''
       declarations.set(key,rule.style.getPropertyValue(key).trim()+important)
     }
   }
   code.textContent=[':root {',...[...declarations].map(([key,v])=>'  '+key+': '+v+';'),'}',''].join('\n')
 }else{
   // Preserve aliases that still resolve to the live value, even after a palette edit.
   code.textContent=code.textContent.replace(/^  (--[\w-]+): (.+);$/gm,(line,key,original)=>{
     const resolved=original.replace(/var\((--[\w-]+)\)/g,(_,ref)=>value(ref))
     const current=value(key)
     return resolved===current?line:current?'  '+key+': '+current+';':''
   })
   const note=document.querySelector('.source-note')
   note.textContent='This preview reads the current values of the original tokens. Open theme.css for the exact source and any new tokens.'
   note.hidden=false
 }
 for(const button of document.querySelectorAll('[data-copy]')){
   const [key,label]=button.querySelectorAll('code')
   const color=value(key.textContent)
   label.textContent=color
   button.dataset.copy=key.textContent+': '+color+';'
   const role=button.querySelector('.swatch-name').textContent.trim()
   button.setAttribute('aria-label','Copy '+role+' declaration, '+key.textContent+', '+color)
 }
 const font=key=>value(key).split(',')[0].replace(/["']/g,'')
 document.querySelector('#heading-face').textContent='Heading · '+font('--font-heading')+' '+value('--night-weight')
 document.querySelector('#label-face').textContent='Label · '+font('--night-label')
 const radius=value('--button-radius')
 const shape=radius==='999rem'?'Pill':radius==='0'?'Square':radius+' radius'
 document.querySelector('#geometry').textContent=shape+' · '+value('--border-width')+' dividers.'
 let timer
 async function copyText(value){
   clearTimeout(timer)
   try{
     await navigator.clipboard.writeText(value)
     result.textContent=value.startsWith(':root')?'Theme CSS copied':value.split(':')[0]+' copied'
   }catch{
     const range=document.createRange()
     const start=code.textContent.indexOf(value)
     if(start!==-1){
       range.setStart(code.firstChild,start)
       range.setEnd(code.firstChild,start+value.length)
     }else range.selectNodeContents(code)
     const selection=window.getSelection()
     selection.removeAllRanges()
     selection.addRange(range)
     code.parentElement.focus()
     result.textContent='Clipboard unavailable. Copy the selected CSS.'
   }
   timer=setTimeout(()=>{result.textContent=''},2400)
 }
 document.querySelector('#copy-all').onclick=()=>copyText(code.textContent)
 for(const button of document.querySelectorAll('[data-copy]'))button.onclick=()=>copyText(button.dataset.copy)
 for(const radio of document.querySelectorAll('[name=example]')){
   radio.onchange=()=>{document.querySelector('#try-seat').href='tickets.html?seat='+radio.value+'&kind=admit'}
 }
}
