(() => {
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const doc = document.documentElement;
  const design = document.body.dataset.chapter === 'design';
  const data = window.nowindGuide;
  if (!data) {
    $('#bar').textContent = 'The examples could not load. Reload the page to try again.';
    return;
  }
  const icon = path => '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const search = icon('<circle cx="10" cy="10" r="6.6"/><path d="m15 15 6 6"/>');
  const moon = icon('<path d="M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z"/>');
  const sun = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>');
  const check = icon('<path d="m5 12 4 4 10-10"/>');
  const destinations = [
    ['Product', data.nowind.origin, '<path d="m12 3 9 5v9l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v9"/>'],
    ['Docs', new URL('site/docs/docs-home.html',data.nowind.origin).href, '<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>'],
    ['Playground', '../site/playground/', '<path d="m7 4 13 8-13 8z"/>'],
    ['Brand System', '../brand-system/', '<path d="M3 17V3h6v14a3 3 0 0 1-6 0Zm6-8 5-5 5 5-10 10m5-5h7v6H6"/><circle cx="6" cy="17" r=".6"/>'],
    ['Design System', '../design-system/', '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>']
  ];
  const current = design ? 'Design System' : 'Brand System';
  $('#bar').innerHTML = `<div class="nav-inner">
    <a class="guide-home" href="${data.nowind.origin}" aria-label="Nowind home">${data.nowind.signature}</a>
    <nav class="chapter-pair" aria-label="Guides">${destinations.slice(-2).map(([label,href])=>
      `<a href="${href}" ${label===current?'aria-current="page"':''}>${label.split(' ')[0]}<span> System</span></a>`
    ).join('')}</nav>
    <details id="site-menu">
      <summary aria-label="Nowind menu">${icon('<path d="M3 5h18M3 12h18M3 19h18"/>')}</summary>
      <nav aria-label="Nowind">${destinations.map(([label,href,path])=>
        `<a href="${href}" ${label===current?'aria-current="page"':''}>${icon(path)}${label}${label===current?check:''}</a>`
      ).join('')}</nav>
    </details>

    <div class="tools"><button id="find" aria-label="Search guide">${search}<span>Search guide</span><kbd>⌘ K</kbd></button><button id="mode"></button></div></div>`;
  const menu = $('#site-menu');
  const trigger = $('#site-menu summary');
  const links = all('#site-menu a');
  function dismissMenu(event) {
    if (!menu.contains(event.target)) menu.open=false;
  }
  document.addEventListener('pointerdown',dismissMenu);
  document.addEventListener('focusin',dismissMenu);
  menu.addEventListener('keydown',event=>{
    if(event.altKey || event.metaKey || event.ctrlKey) return;
    if(event.key==='Escape' && menu.open) {
      event.preventDefault();
      menu.open=false;
      trigger.focus();
      return;
    }
    const i=links.indexOf(event.target);
    const last=links.length-1;
    const index={
      ArrowDown:i===last?0:i+1,
      ArrowUp:i<=0?last:i-1,
      Home:0, End:last
    }[event.key];
    if(index===undefined || (!menu.open && !event.key.startsWith('Arrow')))return;
    event.preventDefault();
    menu.open=true;
    links[index].focus();
  });
  function mode(dark) {
    doc.dataset.colorMode = dark?'dark':'light';
    $('#mode').innerHTML = dark?sun:moon;
    $('#mode').setAttribute('aria-label',dark?'Use light mode':'Use dark mode');
    try { sessionStorage.setItem('guide-mode',doc.dataset.colorMode); } catch {}
  }
  let initial;
  try { initial=sessionStorage.getItem('guide-mode'); } catch {}
  mode(initial ? initial==='dark' : matchMedia('(prefers-color-scheme:dark)').matches);
  $('#mode').onclick=()=>{ mode(doc.dataset.colorMode==='light'); refresh(); };
  const sections = all('main section[data-nav]');
  $('#contents').innerHTML = `<div class="tag">On this page</div><nav aria-label="On this page">${sections.map(s=>'<a href="#'+s.id+'">'+s.dataset.nav+'</a>').join('')}</nav>
    <div class="related"><div class="tag">Reference</div><a href="../site/docs/components-index.html">Components ↗</a><a href="../packages/core/dist/manifests/tokens.registry.json">Token registry ↗</a><a href="../nowind.svg">Nowind mark ↗</a></div>
    <div class="edition">Nowind · Working Proof</div>`;
  const items = all('#contents nav a');
  function locate() {
    const atEnd=window.innerHeight+window.scrollY>=doc.scrollHeight-2;
    const current=atEnd?sections.at(-1):sections.filter(el=>el.getBoundingClientRect().top<175).at(-1)||sections[0];
    items.forEach(a=>{if(a.hash==='#'+current.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  }
  window.addEventListener('scroll',locate,{passive:true});
  locate();
  const dialog=document.createElement('dialog');
  dialog.id='finder';
  dialog.setAttribute('aria-label','Search guide');
  dialog.innerHTML='<div class="query">'+search+'<input aria-label="Find in guide" placeholder="Find a topic or component" type="search"><button class="plain" aria-label="Close search">Esc</button></div><div id="results"></div>';
  document.body.append(dialog);
  const query=$('#finder input');
  function editionLink(href) {
    const [path,fragment]=href.split('#');
    const [page,search]=path.split('?');
    const query=new URLSearchParams(search);
    const edition=document.body.dataset.edition;
    if(edition&&edition!=='crimson')query.set('edition',edition);
    else query.delete('edition');
    return page+(query.toString()?'?'+query:'')+(fragment?'#'+fragment:'');
  }
  data.editionLink=editionLink;
  const localChoices=all('a[data-local-choice]').map(link=>[link,new URL(link.href)]);
  function refreshChoices(){
    for(const [link,target] of localChoices){
      const query=new URLSearchParams(location.search);
      if(link.dataset.localChoice==='tone')query.delete('theme');
      for(const [key,value] of target.searchParams)query.set(key,value);
      link.setAttribute('href','?'+query+target.hash);
    }
  }
  data.replaceGuideURL=url=>{
    history.replaceState(null,'',url);
    refreshChoices();
  };
  refreshChoices();
  window.addEventListener('popstate',refreshChoices);
  const choices = data.topics;
  function results() {
    const needle=query.value.toLowerCase().trim();
    const matches=choices.filter(x=>x.words.includes(needle));
    $('#results').replaceChildren(...matches.map(x=>{
      const a=document.createElement('a');
      a.href=x.chapter===document.body.dataset.chapter?'#'+x.id:editionLink('../'+x.chapter+'-system/#'+x.id);
      a.textContent=x.name;
      const note=document.createElement('span');
      note.textContent=x.chapter==='brand'?'Brand':'Design';
      a.append(note);
      a.onclick=()=>dialog.close();
      return a;
    }));
    if(!matches.length)$('#results').textContent='No matching topics. Try one word or shorten the name.';
  }
  $('#find').onclick=()=>{ menu.open=false; query.value=''; results(); dialog.showModal(); query.focus(); };
  query.oninput=results;
  query.onkeydown=e=>{if(e.key==='Enter')$('#results a')?.click();};
  $('#finder button').onclick=()=>dialog.close();
  document.addEventListener('keydown',e=>{
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#find').click();}
  });
  function toggle(attr,value) {
    all('button[data-'+attr+']').forEach(button=>button.setAttribute('aria-pressed',String(button.getAttribute('data-'+attr)===value)));
  }
  function refresh() {
    if(design){measure(); inspectToken();}
  }
  if(!design) {
    $('#signature-view').innerHTML=data.nowind.signature;
    const zoom=n=>{toggle('zoom',n);$('#signature-view').style.zoom=n;};
    all('[data-zoom]').forEach(btn=>btn.onclick=()=>zoom(btn.dataset.zoom));
    zoom('2');
    $('#share-card').alt=data.nowind.share.alt;
    $('#share-card').src='../nowind-share.png';
    return;
  }
  const style=document.createElement('style');
  style.textContent=data.scopedCSS;
  document.head.append(style);
  const sample=$('#sample');
  sample.innerHTML=data.nowind.primary;
  sample.firstElementChild.insertAdjacentHTML('beforeend','<a class="fg-accent-1-11 underline" id="customer-link" href="../brand-system/#phone">See the weekend program</a>');
  const email=$('#sample input');
  const submit=$('#sample button[type=submit]');
  email.required=true;
  email.setAttribute('aria-describedby','feedback');
  const feedback=$('#feedback');
  let validation='';
  function hint(){
    const accent=$('button[data-action=accent]').getAttribute('aria-pressed')==='true';
    const colour=sample.dataset.theme==='customer'?'crimson':'orange';
    feedback.textContent=validation;
    feedback.hidden=sample.hidden || !validation;
    $('#tone-hint').hidden=Boolean(validation) && !sample.hidden;
    $('#tone-hint').textContent=sample.hidden?'Preview the form to measure the button.':
      (accent?'Accent follows the palette. The button is '+colour+'.':'Primary keeps its neutral fill.');
  }
  function clearError(){email.removeAttribute('aria-invalid');validation='';hint();}
  email.oninput=clearError;
  sample.onsubmit=e=>{
    e.preventDefault();
    if(!email.checkValidity()){
      email.setAttribute('aria-invalid','true');
      validation=email.validity.valueMissing?'Enter your email address.':'Check the address. Use ada@example.com as a guide.';
      email.focus();
    }else{
      email.removeAttribute('aria-invalid');
      validation='The address is in the right format. Nothing was sent.';
    }
    hint();
  };
  const px=n=>Number.parseFloat(n).toFixed(2).replace(/\.?0+$/,'')+' px';
  function measure(){
    if(sample.hidden)return;
    const css=getComputedStyle(submit);
    $('#height').textContent=px(css.height);
    $('#radius').textContent=px(css.borderTopLeftRadius);
    $('#size').textContent=px(css.fontSize);
    $('#fill').style.backgroundColor=css.backgroundColor;
    const canvas=document.createElement('canvas').getContext('2d');
    canvas.fillStyle=css.backgroundColor;
    canvas.fillRect(0,0,1,1);
    $('#hex').textContent='#'+[...canvas.getImageData(0,0,1,1).data].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  function action(value) {
    toggle('action',value);
    const html=data.nowind[value];
    const template=document.createElement('template');
    template.innerHTML=html;
    submit.className=template.content.querySelector('button[type=submit]').className;
    const fields=sample.firstElementChild.cloneNode(true);
    fields.querySelector('input').removeAttribute('aria-invalid');
    $('#markup').textContent=fields.outerHTML.replace(/<svg .*?<\/svg>/g,'<!-- inline envelope icon -->').replaceAll('><','>\n<');
  }
  function restoreForm() {
    const params=new URLSearchParams(location.search);
    const theme=params.get('theme')==='customer'?'customer':'default';
    toggle('theme',theme);
    sample.dataset.theme=theme;
    action(params.get('tone')==='accent'?'accent':'primary');
    hint();
    measure();
  }
  function changeOption(name,value,initial) {
    const url=new URL(location.href);
    if(value===initial)url.searchParams.delete(name);
    else url.searchParams.set(name,value);
    data.replaceGuideURL(url);
    restoreForm();
  }
  function view(v) {
    toggle('view',v);
    sample.hidden=v==='code';
    $('#markup').hidden=!sample.hidden;
    $('#measurements').hidden=sample.hidden;
    $('#measurement-title').textContent=sample.hidden?'HTML':'Live values';
    hint();
    all('button[data-theme]').forEach(b=>b.disabled=sample.hidden);
    measure();
  }
  all('button[data-action]').forEach(b=>b.onclick=()=>changeOption('tone',b.dataset.action,'primary'));
  all('button[data-theme]').forEach(b=>b.onclick=()=>changeOption('theme',b.dataset.theme,'default'));
  all('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
  $('#clear').onclick=()=>{sample.reset();clearError();view('preview');changeOption('theme','default','default');changeOption('tone','primary','primary');email.focus();};
  window.addEventListener('popstate',restoreForm);
  restoreForm();
  new ResizeObserver(measure).observe(submit);
  submit.ontransitionend=measure;
  $('#tones').innerHTML=data.nowind.buttons.join('')+data.nowind.disabled;
  $('#scale-button').innerHTML=data.nowind.buttons[0];
  const scaleButton=$('#scale-button button');
  scaleButton.textContent='Show times';
  scaleButton.setAttribute('aria-expanded','false');
  scaleButton.setAttribute('aria-controls','showtimes');
  scaleButton.onclick=()=>{
    const times=$('#showtimes');
    times.hidden=!times.hidden;
    scaleButton.setAttribute('aria-expanded',String(!times.hidden));
    scaleButton.textContent=times.hidden?'Show times':'Hide times';
  };
  function scale(){
    const base=$('#base').value;
    $('#scale').style.fontSize=base+'px';
    $('#base-value').textContent=base+' px';
    measureScale();
  }
  function measureScale(){
    const css=getComputedStyle($('#scale-button button'));
    $('#space').textContent=px(getComputedStyle($('#unit')).width);
    $('#control').textContent=px(css.height);
    $('#corner').textContent=px(css.borderTopLeftRadius);
  }
  new ResizeObserver(measureScale).observe($('#scale-button button'));
  new ResizeObserver(measureScale).observe($('#unit'));
  $('#base').oninput=scale;
  scale();
  let selected='--accent-1-9';
  function inspectToken(){
    const t=data.colors.find(t=>t.token===selected);
    const value=doc.dataset.colorMode==='dark'&&t.dark?t.dark:t.value;
    $('#token-info').textContent=t.token+'  →  '+t.reads[0]+'  ·  '+value;
    toggle('token',selected);
  }
  for(const [family,label] of [['neutral','Sand'],['accent-1','Orange'],['accent-4','Crimson']]){
    const row=document.createElement('div');
    row.className='ramp';
    const title=document.createElement('b');
    title.textContent=label;
    row.append(title);
    for(let n=1;n<=12;n++){
      const button=document.createElement('button');
      const token='--'+family+'-'+n;
      button.dataset.token=token;
      button.setAttribute('aria-label',label+' '+n);
      button.title=token;
      const number=document.createElement('span');
      number.textContent=n;
      button.append(number);
      button.style.backgroundColor='var('+token+')';
      button.onclick=()=>{selected=token;inspectToken();};
      row.append(button);
    }
    $('#swatches').append(row);
  }
  inspectToken();
})();
