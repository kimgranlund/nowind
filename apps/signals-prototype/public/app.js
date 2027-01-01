import {signal, computed, effect, batch, hydrate} from '/core/js/nowind.signals.js'
import {requestPlan} from './gateway.js'
const $ = s => document.querySelector(s)
const owner = new AbortController()
const native = 'moveBefore' in Element.prototype
if (new URLSearchParams(location.search).get('fallback')==='1') delete Element.prototype.moveBefore
const fallback = !('moveBefore' in Element.prototype)
$('#engine').textContent=fallback?'Sibling fallback':'Native moveBefore'
$('#switch').href=fallback?'tickets.html':'?fallback=1'
$('#switch').textContent=fallback?'Reload default':'Reload with fallback'
if (!native) $('#switch').hidden=true

const initial = [
  ['Print the door list','Box office','Leave two copies at the entrance.'],
  ['Test the booth lights','Lighting','Check the blue preset before soundcheck.'],
  ['Collect artist passes','Backstage','Meet the tour manager at the side door.'],
  ['Check the monitors','Sound','Test the stage mix before the first set.'],
  ['Hang the Night Shift posters','Front of house','Keep the fire exits clear.',true],
  ['Confirm the last train','Transport','Add the departure time to the call sheet.']
].map(([title,area,detail,closed=false],i)=>({id:'NW-'+(101+i),title,area,detail,closed}))
const queue = signal(initial), filter = signal('All'), order = signal('queue')
const history = [], drafts = new Map()
let marker=null, resultRev=0
let revision=0, serial=107, pop=null, current=null, draft=null, lastRender, target
const shown = computed(()=>{
  const view=filter.get(), sort=order.get()
  const items=queue.get().filter(t=>view==='All'|| t.closed===(view==='Closed'))
  if(sort==='title') items.sort((a,b)=>a.title.localeCompare(b.title,'en'))
  if(sort==='new') items.sort((a,b)=>Number(b.id.slice(3))-Number(a.id.slice(3)))
  return items
})
const ticket=id=>queue.get().find(t=>t.id===id)
const row=id=>$('#tickets [data-nw-key="'+id+'"]')
const focusRow=id=>row(id)?.querySelector('input')
function fullView(){filter.set('All');order.set('queue')}
function local(text){$('#local').textContent=text}
function change(next, text, resetView=false){
  if(!next.every(t=>t.title.trim() && t.title.length<=80 && typeof t.closed==='boolean')||new Set(next.map(t=>t.id)).size!==next.length) throw Error('Invalid ticket data')
  const prior=queue.get(), moved=next[0]!==prior[0] && next.length===prior.length && prior.includes(next[0])
  const undo=moved ? 'Move undone. '+next[0].id+' is back at position '+(prior.indexOf(next[0])+1)+' in queue order.'
    :text.replace(/^(Saved|Closed|Reopened|Added) /,(_,verb)=>({Saved:'Title restored for ',Closed:'Reopened ',Reopened:'Closed ',Added:'Removed '})[verb])
  history.push({items:prior, undo, revision:revision+1})
  restore(next, text, resetView)
}
function restore(next,text,resetView){
  revision++
  marker?.remove()
  marker=null
  batch(()=>{
    if(resetView) fullView()
    queue.set(next)
  })
  $('#undo').disabled=!history.length
  local(text)
  if(draft){draft=null;finish('The queue changed. Preview again.')}
}
function update(id,fields,text){
  change(queue.get().map(t=>t.id===id?{...t,...fields}:t),text)
}
function hide(){
  if(!pop)return
  const el=pop;pop=null
  el.hidePopover()
  el.parentNode?.querySelector('.more').setAttribute('aria-expanded','false')
}
function position(){
  if(!pop)return
  const box=pop.parentNode.getBoundingClientRect()
  pop.style.insetInlineStart=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,box.right-pop.offsetWidth-4))+'px'
  const active=document.activeElement
  const other=active.closest('#tickets li') && !pop.parentNode.contains(active)
  const placeAbove=other ? active.getBoundingClientRect().top>=box.bottom : box.bottom+pop.offsetHeight+8>innerHeight
  const above=box.top-pop.offsetHeight-4, below=box.bottom+4
  // Never over what has the focus, wherever on the page it is.
  const held=active!==document.body && !pop.parentNode.contains(active) && active.getBoundingClientRect()
  const covers=top=>held && held.top<top+pop.offsetHeight && held.bottom>top
  const top=placeAbove?above:below
  pop.style.top=(covers(top)?(placeAbove?below:above):top)+'px'
}
function show(el){
  hide()
  pop=el.querySelector('.pop')
  pop.showPopover()
  el.querySelector('.more').setAttribute('aria-expanded','true')
  position()
}
document.addEventListener('focusin',()=>{if(pop)position()})
window.addEventListener('scroll',position,{passive:true})
window.addEventListener('resize',position)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&pop){
    e.preventDefault()
    // From a cancel control too: left there, the focus would keep a paused move waiting.
    const opener=(pop.contains(document.activeElement)||document.activeElement.matches(cancels))&&pop.parentNode.querySelector('.more')
    hide();opener?.focus?.()
  }
},true)
// A held key presses once: its repeats would press whatever button the focus has gone to.
document.addEventListener('keydown',e=>{
  if(e.repeat&&e.key==='Enter'&&e.target.closest('button'))e.preventDefault()
},true)
document.addEventListener('pointerdown',e=>{
  if(pop&&!pop.parentNode.contains(e.target)&&!e.target.closest('#sort,#undo,#run,'+cancels))hide()
})
function mount(el,item,signal){
  const {id}=item.get()
  const input=el.querySelector('input'), save=el.querySelector('.save'), more=el.querySelector('.more'), details=el.querySelector('.pop')
  const status=el.querySelector('.status')
  const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal})
  input.setAttribute('aria-label','Title '+id)
  status.setAttribute('aria-label','Closed '+id)
  more.setAttribute('aria-label','Details '+id)
  details.id='details-'+id
  more.setAttribute('aria-controls',details.id)
  if(drafts.has(id))input.value=drafts.get(id)
  function edited(){
    input.setCustomValidity('')
    if(input.value===ticket(id).title)drafts.delete(id)
    else drafts.set(id,input.value)
    save.hidden=!drafts.has(id)
  }
  edited()
  function commit(){
    const title=input.value.trim()
    if(!title){input.setCustomValidity('Enter a title.');input.reportValidity();return}
    drafts.delete(id);save.hidden=true;input.value=title
    input.focus({preventScroll:true})
    if(title!==ticket(id).title)update(id,{title},'Saved '+id+'.')
  }
  listen(input,'input',edited)
  listen(input,'keydown',e=>{
    if(e.isComposing||e.defaultPrevented)return
    if(e.key==='Enter')commit()
    if(e.key==='Escape'){input.value=ticket(id).title;edited()}
  })
  listen(save,'click',commit)
  listen(status,'click',()=>{
    const index=shown.get().findIndex(t=>t.id===id)
    const closed=!ticket(id).closed
    update(id,{closed},(closed?'Closed ':'Reopened ')+id+'.')
    if(!el.isConnected)([...$('#tickets').querySelectorAll('li .status')][Math.min(index,shown.get().length-1)]||$('#empty button')).focus()
  })
  listen(more,'click',()=>pop===details?hide():show(el))
  listen(details.querySelector('button'),'click',()=>{hide();more.focus()})
  signal.addEventListener('abort',()=>{if(pop===details)hide()},{once:true})
  effect(()=>{
    const t=item.get()
    if(drafts.has(id)&&input.value!==drafts.get(id))input.value=drafts.get(id)
    el.classList.toggle('closed',t.closed)
    status.title=t.closed?'Reopen ticket':'Close ticket'
  })
}
const list=$('#tickets')
hydrate(list,{lists:{visibleTickets:shown},mount,signal:owner.signal})
// What the renderer did, seen from outside: the rows it moved, and whether the page waits for the list's order.
function look(records){
  const had=new Set(records.flatMap(r=>[...r.removedNodes])), moves=records.flatMap(r=>[...r.addedNodes]).filter(node=>had.has(node)&&node.matches?.('li')).length
  const now=[...list.querySelectorAll(':scope>li')].map(el=>el.dataset.nwKey), pending=now.join()!==shown.get().map(t=>t.id).join()
  lastRender={moves,method:moves?(fallback?'insertBefore':'moveBefore'):'none',pending}
  $('#pending').hidden=!pending
  position()
}
const moves=new MutationObserver(look)
moves.observe(list,{childList:true})
effect(()=>{shown.get();look(moves.takeRecords())})
// The controls that stop a request. Reaching for one can end what a paused move waits for (the focus leaves its row), so
// the pause holds while one is pressed, until its click has had time to arrive, or has the focus.
const cancels='#stop,.nearby button'
let heldUntil=0
document.addEventListener('pointerdown',e=>{if(e.button===0&&e.target.closest(cancels))heldUntil=Infinity},true)
for(const type of ['pointerup','pointercancel','contextmenu'])document.addEventListener(type,()=>{if(heldUntil===Infinity)heldUntil=performance.now()+400},true)
const cancelling=()=>performance.now()<heldUntil || document.activeElement.matches(cancels)
const form=$('#request')
function guide(){
  const items=queue.get()
  target=items[0].id==='NW-104'?'NW-101':'NW-104'
  $('#intro').textContent='The demo selects the last word and opens the details. Type while the ticket moves. Wait to press Enter until it lands.'
  $('#run').textContent=$('#receipt').hidden?'Move '+target+' to the top ↑':'Try again with '+target
}
effect(()=>{
  const items=queue.get(), view=shown.get()
  guide()
  $('#sort').value=order.get()
  $('#empty').hidden=!!view.length
  $('#count').textContent=view.length+' of '+items.length+' · Revision '+revision
  for(const btn of $('#filters').children)btn.setAttribute('aria-pressed',btn.textContent===filter.get())
  const prev=form.elements.id.value
  form.elements.id.replaceChildren(...items.map(t=>new Option(t.id+' · '+t.title,t.id)))
  form.elements.id.value=ticket(prev)?prev:target
  position()
},{signal:owner.signal})
$('#filters').onclick=e=>{if(e.target.matches('button'))filter.set(e.target.textContent)}
$('#empty button').onclick=()=>{filter.set('All');$('#filters button').focus()}
$('#sort').onchange=e=>order.set(e.target.value)
$('#add').onsubmit=e=>{
  e.preventDefault()
  const input=e.target.elements.title, title=input.value.trim()
  if(!title){input.value='';input.reportValidity();return}
  const id='NW-'+serial++
  change([...queue.get(),{id,title,area:'Production',detail:'Added in this session.',closed:false}],'Added '+id+'.',true)
  input.value=''
  focusRow(id).focus()
}
$('#undo').onclick=()=>{
  hide()
  const prev=history.pop()
  if(!prev)return
  const rollingBack=prev.revision===resultRev && !current && !draft
  restore(prev.items,prev.undo,false)
  if(rollingBack){
    message(prev.undo)
    $('#receipt').hidden=true
    $('#intro').hidden=false
    $('#run').classList.add('primary')
    guide()
  }
}
$('#reset').onclick=()=>location.reload()

function message(text){$('#result').textContent=text}
function finish(text){
  current=null
  $('#progress').hidden=$('#stop').hidden=true
  $('#run').disabled=form.querySelector('button').disabled=!!draft
  $('#decision').hidden=!draft
  message(text)
  position()
}
function describe({id,action}){
  return action==='promote'?'Move '+id+' to the top':(action==='close'?'Close ':'Reopen ')+id
}
function probe(id){
  const input=focusRow(id)
  return {input,focus:document.activeElement===input,value:input.value,start:input.selectionStart,end:input.selectionEnd,open:row(id).querySelector('.pop').matches(':popover-open')}
}
function receipt(id,before){
  const after=probe(id)
  const readings={
    'Input node':before.input===after.input?'Same':'Replaced',
    'Focus':before.focus?(after.focus?'Kept':'Lost'):'Elsewhere',
    'Text range':!before.focus?'Unobserved':before.start===after.start&&before.end===after.end&&before.value===after.value?(before.start===before.end?'Caret kept':'Selection kept'):'Changed',
    'Details':before.open?(after.open?'Open':'Closed'):'Already closed',
    'DOM moves':lastRender.moves+' · '+lastRender.method
  }
  $('#receipt dl').replaceChildren(...Object.entries(readings).flatMap(([key,val])=>['dt','dd'].map((tag,i)=>{
    const node=document.createElement(tag);node.textContent=i?val:key;return node
  })))
  $('#receipt h3').textContent=id+' at revision '+revision
  $('#receipt').hidden=false
  $('#intro').hidden=true
  $('#run').classList.remove('primary')
  $('#run').textContent='Try again with '+target

}
function apply(plan,guided=false){
  draft=null
  if(plan.base!==revision)return finish('The queue changed. Preview again.')
  const {action,id}=plan, t=ticket(id)
  if(action==='promote'){
    if(queue.get()[0]===t)return finish(id+' is already first in queue order.')
    const from=queue.get().indexOf(t)+1
    const before=guided&&row(id)?probe(id):null
    change([t,...queue.get().filter(item=>item!==t)],'Moved '+id+' to the top.',true)
    if(before&&!lastRender.pending)receipt(id,before)
    resultRev=revision
    finish(id+' moved from position '+from+' to 1.')
    if(guided) mark(id,'Moved from '+from+' to 1','Undo',()=>{
      $('#undo').click()
      if(row(id)){
        mark(id,'Move undone. Back at position '+from+'.')
        marker.tabIndex=-1
        marker.focus({preventScroll:true})
        marker.scrollIntoView({block:'center',behavior:'instant'})
      }
    })
    position()
    if(guided&&document.activeElement===focusRow(id)) {
      focusRow(id).scrollIntoView({block:innerWidth<=840?'center':'nearest'})
      position()
    }
  }else{
    const closed=action==='close'
    if(t.closed===closed)return finish('That status is already set.')
    const text=(closed?'Closed ':'Reopened ')+id+'.'
    update(id,{closed},text)
    resultRev=revision
    finish(text)
  }
}
function mark(id,text,action,fn){
  marker?.remove()
  marker=document.createElement('div')
  marker.className='nearby'
  marker.textContent=text
  if(action){
    const btn=document.createElement('button')
    btn.textContent=action
    btn.onclick=fn
    marker.append(btn)
  }
  row(id)?.prepend(marker)
}
function waitForRelease(plan,ctrl){
  // Without moveBefore, a row holding focus and a row holding open details can't cross: moving either would drop its state.
  const next=[plan.id,...queue.get().map(t=>t.id).filter(id=>id!==plan.id)]
  const conflicts=()=>{
    const active=document.activeElement.closest('#tickets li'), open=pop?.parentNode
    if(!fallback || plan.action!=='promote' || !open || !active || active===open)return false
    const openFirst=Boolean(open.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)
    return openFirst!==(next.indexOf(open.dataset.nwKey)<next.indexOf(active.dataset.nwKey))
  }
  if(!conflicts())return
  message(pop.parentNode===row(plan.id)?'Move paused. Press Escape to close details, or return to '+plan.id+'.'
    :'Move paused. Press Escape to close the details of '+pop.parentNode.dataset.nwKey+'.')
  $('#stop').textContent='Cancel move'
  mark(plan.id,'Paused. Close details to move.','Cancel',()=>$('#stop').click())
  marker.classList.add('paused')
  position()
  return new Promise((resolve,reject)=>{
    function check(){
      if(ctrl.signal.aborted)return reject(ctrl.signal.reason)
      if(plan.base!==revision || (!conflicts() && !cancelling()))return resolve()
      setTimeout(check,50)
    }
    check()
  })
}
async function start(request,guided){
  if(current||draft)return
  marker?.remove()
  marker=null
  $('#stop').textContent='Stop stream'
  $('#receipt').hidden=true
  $('#intro').hidden=false
  $('#run').classList.add('primary')
  guide()
  if(guided){
    hide()
    batch(fullView)
    mark(request.id,'Moving to the top…','Stop',()=>$('#stop').click())
    const el=row(request.id),input=el.querySelector('input')
    input.focus({preventScroll:true})
    input.setSelectionRange(input.value.lastIndexOf(' ')+1,input.value.length)
    show(el)
    el.scrollIntoView({block:innerWidth<=840?'center':'nearest'})
    position()
  }
  const ctrl=current=new AbortController()
  $('#run').disabled=form.querySelector('button').disabled=true
  $('#progress').hidden=$('#stop').hidden=false
  $('#log').textContent=''
  $('#frames').textContent='0 / 3'
  $('#progress').dataset.step='0'
  message('Contacting the local gateway…')
  try{
    const plan=await requestPlan(request,{signal:ctrl.signal,onFrame(frame){
      $('#progress').dataset.step=frame.seq
      $('#frames').textContent=frame.seq+' / 3'
      $('#log').textContent+=JSON.stringify(frame)+'\n'
      message(['','Connected. Waiting for a plan…',guided?'Plan received. Moving '+request.id+' when the stream finishes…':'Plan received. Checking the stream…','Checking the revision…'][frame.seq])
    }})
    if(guided)await waitForRelease(plan,ctrl)
    ctrl.signal.throwIfAborted()
    if(plan.base!==revision){
      const reason=$('#local').textContent
      if(guided)mark(request.id,reason.startsWith('Saved ')?'Saved. Move skipped. Try again.':'Queue changed. Move skipped.')
      return finish((reason.startsWith('Saved ')?reason+' ':'')+'The queue changed. The agent skipped this request. Run it again.')
    }
    if(guided)apply(plan,true)
    else{draft=plan;finish(describe(plan)+(plan.action==='promote'?' and show all tickets':'')+'?')}
  }catch(e){
    // The pressed control goes away. Its message takes the focus, or the run button when the panel's own was pressed.
    const inline=marker?.contains(document.activeElement), panel=document.activeElement===$('#stop')
    if(guided)mark(request.id,ctrl.signal.aborted?'Stopped. No changes.':'Move skipped.')
    finish(ctrl.signal.aborted?'Stopped. No agent changes.':e.message+' No agent changes.')
    if(panel)$('#run').focus({preventScroll:true})
    if(inline&&marker.isConnected){
      marker.classList.add('paused')
      marker.tabIndex=-1
      marker.focus({preventScroll:true})
    }
  }
}
$('#run').onclick=()=>start({id:target,action:'promote',base:revision},true)
form.onsubmit=e=>{
  e.preventDefault()
  const {id,action,fault}=form.elements
  start({id:id.value,action:action.value,base:revision,...(fault.checked?{fault:'truncate'}:{})},false)
}
$('#apply').onclick=()=>apply(draft)
$('#discard').onclick=()=>{draft=null;finish('Discarded. No agent changes.')}
$('#stop').onclick=()=>current?.abort()
window.addEventListener('pagehide',e=>{current?.abort();if(!e.persisted) owner.abort()})
