"""Run python3 tests/core.py in the prototype directory."""
from playwright.sync_api import sync_playwright
from pathlib import Path
source = (Path(__file__).resolve().parents[1]/'public/signals.js').read_text()
html = """<ul>
<li data-key="b"><span data-nw-text="id"></span><input data-nw-value="title" value="bravo"><button data-nw-pressed="pin">Pin</button><div popover="manual"></div></li>
<template data-nw-each="visibleTickets" data-nw-key="id">
<li><span data-nw-text="id"></span><input data-nw-value="title"><button data-nw-pressed="pin">Pin</button><div popover="manual"></div></li>
</template></ul>"""
with sync_playwright() as pw:
 for engine in [pw.chromium,pw.webkit,pw.firefox]:
  browser=engine.launch()
  page=browser.new_page()
  def handle(route):
   if route.request.url.endswith('js'): route.fulfill(body=source,content_type='application/javascript')
   else: route.fulfill(body=html,content_type='text/html')
  page.route('**/*',handle)
  for suffix in ['', '?fallback=1']:
   page.goto('http://localhost/'+suffix)
   print(engine.name,browser.version,suffix or 'auto',page.evaluate("""async () => {
   const {signal,computed,effect,batch,hydrate}=await import('/signals.js')
   function check(ok, message){if (!ok) throw Error(message)}
   const a=signal(0), b=signal(10), branch=signal(true), x=computed(()=>branch.get()?a.get():b.get())
   const ac=new AbortController(), trace=[]
   effect(()=>{trace.push(x.get()+a.get()); return ()=>trace.push('stop')},{signal:ac.signal})
   batch(()=>{a.set(1);batch(()=>{a.set(2); b.set(15)})})
   branch.set(false)
   batch(()=>{b.set(16); ac.abort()})
   check(JSON.stringify(trace)==='[0,"stop",4,"stop",17,"stop"]','batch/cleanup')
   let reads = 0
   const derived=computed(()=>{reads++; return x.get()})
   check(!reads && derived.get()===16 && derived.get()===16 && reads===1,'lazy cached computation')
   a.set(100);check(derived.get()===16 && reads===1,'detached old branch')
   const left=computed(()=>a.get()+1),right=computed(()=>a.get()*2),calls=[]
   const unwatch=effect(()=>{calls.push(left.get()+right.get())})
   a.set(1); unwatch(); a.set(2)
   check(JSON.stringify(calls)==='[301,4]','diamond')
   let refused=false
   try {batch(async()=>a.set(100))} catch(e) {refused=true}
   check(refused && a.get()===2,'async batch')
   const source = signal([{id:'a',title:'alpha'},{id:'b',title:'bravo',pin:true},{id:'c',title:'charlie'}])
   const ul=document.querySelector('ul'), initial=ul.firstElementChild, input=initial.querySelector('input'), popup=initial.querySelector('[popover]')
   const order=()=>[...ul.querySelectorAll('li')].map(el=>el.dataset.key).join('')
   input.value='draft'; input.focus();input.setSelectionRange(1,4)
   let mounts=0, exits=0, report
   const life=new AbortController()
   const options={lists:{visibleTickets:computed(()=>source.get().slice())},signal:life.signal,onRender:r=>report=r,
    onMount(el,data,signal){mounts++;signal.addEventListener('abort',()=>exits++)}}
   const stop=hydrate(ul,options)
   check(hydrate(ul,options)===stop && mounts===3 && order()==='abc','initial adoption')
   check(input.value==='draft' && input.selectionStart===1 && initial.querySelector('button').ariaPressed==='true','draft + pressed')
   popup.showPopover()
   const [A,B,C]=source.get()
   source.set([B,A,C])
   const method=report.method
   check(order()==='bac' && report.moves===1 && method!=='none','promote')
   for(const next of [[C,A,B],[C,B,A],[B,C,A],[A,C,B],[A,B,C]]){
    source.set(next)
    check(order()===next.map(t=>t.id).join(''),'order')
    check(document.activeElement===input && input.value==='draft' && input.selectionStart===1 && input.selectionEnd===4 && popup.matches(':popover-open'),'state')
   }
   let rejected=0
   for(const invalid of [[{...A,title:'wrong'},A],[B,C,{}],[C,{id:'__proto__'}]]) {
    try {source.set(invalid)} catch(e) {rejected++}
    check(order()==='abc' && ul.firstElementChild.querySelector('input').value==='alpha','invalid key caused mutation')
   }
   check(rejected===3,'invalid keys')
   if(method==='insertBefore'){
    ul.firstElementChild.querySelector('input').focus()
    source.set([B,A,C]);check(report.pending && order()==='abc','deferral')
    popup.hidePopover();await new Promise(done=>setTimeout(done,100));check(order()==='bac','deferred completion')
   }
   source.set([A,{...B,title:'edited',pin:false}])
   check(exits===1 && mounts===3 && input.value==='edited' && initial.querySelector('button').ariaPressed==='false','remove + change')
   life.abort();stop();source.set([])
   check(order()==='ab' && exits===3,'abort')
   return {reactivity:'ok',method, mounts, exits, rejected, permutations:6, focus:true,selection:true,popover:true}
   }"""))
  browser.close()
