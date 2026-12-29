(()=>{
 const buttons=[...document.querySelectorAll('.choice button')]
 const images=[...document.querySelectorAll('img[data-key]')]
 const tools=document.querySelector('.tools')
 const params=new URLSearchParams(location.search)
 const seat=/^1[1-4]$/.test(params.get('seat'))?params.get('seat'):'12'
 let mode=buttons.find(btn=>btn.value===params.get('mode'))||buttons[0]
 let anchor=images.find(img=>img.dataset.key===params.get('organizer'))
 let anchorY
 history.scrollRestoration='manual'

 function remember(img){
   anchor=img
   anchorY=scrollY
   if(location.protocol==='file:')return
   const url=new URL(location.href)
   url.searchParams.set('mode',mode.value)
   if(img)url.searchParams.set('organizer',img.dataset.key)
   else url.searchParams.delete('organizer')
   history.replaceState(history.state,'',url)
 }
 function focalImage(){
   if(anchor&&scrollY===anchorY)return anchor
   const bar=tools.getBoundingClientRect()
   if(bar.top>0)return
   const center=(bar.bottom+innerHeight)/2
   let nearest,distance=Infinity
   for(const img of images){
     const rect=img.getBoundingClientRect()
     if(rect.bottom<=bar.bottom||rect.top>=innerHeight)continue
     const delta=Math.abs(rect.top+rect.height/2-center)
     if(delta<distance){nearest=img;distance=delta}
   }
   return nearest
 }
 function center(img){
   if(!img)return
   const rect=img.getBoundingClientRect()
   const inset=tools.offsetHeight
   const top=Math.max(inset+12,(innerHeight+inset-rect.height)/2)
   window.scrollBy(0,rect.top-top)
   anchorY=scrollY
 }
 // The gallery's source artwork shows E12. Keep the printed number and link together on return.
 async function ticket(img,path,kind){
   if(seat==='12'||kind==='poster'){
     img.src=path
     return
   }
   img.removeAttribute('src')
   let svg
   try{
     const response=await fetch(path)
     if(!response.ok)return
     svg=await response.text()
   }catch{return}
   if(mode.value!==kind)return
   const face=svg.replaceAll('>12</text>','>'+seat+'</text>').replace('B   E12','B   E'+seat)
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(face)
 }
 function render(){
   const kind=mode.value
   for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn===mode))
   for(const img of images){
     const key=img.dataset.key
     const link=img.closest('a')
     const name=img.closest('article').querySelector('h2').textContent.replace('↗','').trim()
     img.dataset.description??=img.alt
     img.alt=kind==='poster'?img.dataset.description:name+' · '+mode.textContent
     const width=kind==='poster'?600:840
     const height={poster:840,admit:550,stub:322}[kind]
     img.width=width
     img.height=height
     img.style.aspectRatio=width+' / '+height
     link.href=key+'/'+(kind==='poster'?'':'tickets.html?seat='+seat+'&kind='+kind)
     ticket(img,'assets/'+key+'-'+kind+'.svg',kind)
     link.setAttribute('aria-label','Open '+name+' · '+mode.textContent)
   }
   try{sessionStorage.setItem('foundry-2027:gallery',kind)}catch{}
 }
 for(const btn of buttons)btn.onclick=()=>{
   if(mode===btn)return
   const img=focalImage()
   mode=btn
   render()
   center(img)
   remember(img)
 }
 for(const img of images)img.closest('article').addEventListener('click',event=>{
   if(event.target.closest('a'))remember(img)
 })
 window.addEventListener('scrollend',()=>{
   const img=focalImage()
   if(img!==anchor)remember(img)
 })
 render()
 window.addEventListener('pageshow',()=>center(anchor))
})()
