(() => {
  const data = window.nowindGuide;
  if (!data) return;
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const design = document.body.dataset.chapter === 'design';
  const editions = {
    crimson: ['Crimson','Georgia'],
    cobalt: ['Cobalt','Inter Tight'],
    pine: ['Pine','Paper Mono']
  };
  const icons = {
    invite:'<circle cx="9" cy="8" r="4"/><path d="M2 20c1-8 13-8 14 0M19 8v7m-3.5-3.5h7"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H3v13h2"/>'
  };
  function action(kind) {
    return `<button type="button" class="example-button inline-flex items-center justify-between gap-0 border border-transparent h-8 rounded-sm font-medium ps-0 pe-4 text-base cursor-pointer bg-accent-1-9 fg-accent-1-contrast">
      <span class="icon-cell size-8 -ms-px inline-flex items-center justify-center shrink-0"><svg viewBox="0 0 24 24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor" class="size-4" aria-hidden="true">${icons[kind]}</svg></span>
      <span class="action-label">${kind==='invite'?'Send invite':'Copy link'}</span></button>`;
  }
  function controls(label, attr, entries) {
    return `<div class="proof-tabs" role="group" aria-label="${label}">${Object.entries(entries).map(([key,name]) =>
      `<button type="button" data-${attr}="${key}" aria-pressed="false">${name}</button>`).join('')}</div>`;
  }
  const names=Object.fromEntries(Object.entries(editions).map(([id,[name]])=>[id,name]));
  $('.edition-picker').innerHTML=controls('Theater edition','edition-choice',names);
  if(!design) $('.scene-picker').innerHTML=controls('Poster and booking page edition','scene',names);
  const views=[];
  const params=()=>new URLSearchParams(location.search);
  function updateURL(changes){
    const url=new URL(location.href);
    for(const [key,value] of Object.entries(changes)){
      if(value)url.searchParams.set(key,value);
      else url.searchParams.delete(key);
    }
    data.replaceGuideURL(url);
  }
  function chooseEdition(id){
    document.body.dataset.edition=id;
    const links=all('a[href^="../design-system/"],a[href^="../brand-system/"]');
    for(const link of links)link.setAttribute('href',data.editionLink(link.getAttribute('href')));
    all('[data-edition-choice],[data-scene]').forEach(btn=>
      btn.setAttribute('aria-pressed',String((btn.dataset.editionChoice||btn.dataset.scene)===id)));
    const [name,face]=editions[id];
    if(!design){
      $('.edition-description').textContent=name+' / '+face;
      $('.cover-poster svg').setAttribute('aria-label','A folded paper gull flies across a '+name.toLowerCase()+' sun.');
    }
    views.forEach(draw=>draw());
  }
  all('[data-edition-choice],[data-scene]').forEach(btn=>btn.onclick=()=>{
    const id=btn.dataset.editionChoice||btn.dataset.scene;
    updateURL({edition:id==='crimson'?null:id});
    chooseEdition(id);
  });
  if(!design){
    $('.cover-poster img').outerHTML=data.gull;
    $('.cover-poster svg').setAttribute('role','img');
    $('.cover-poster svg').id='harbor-art';
    const [withIcon,labelOnly]=all('.detail-print');
    withIcon.innerHTML=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${icons.invite}</svg><i></i><span>Send invite</span>`;
    labelOnly.innerHTML='<span>Send invite</span>';
    $('#old-action').innerHTML=action('copy');
    $('#new-action').innerHTML=action('invite');
    $('#old-action button').onclick=()=>$('.demo-message').textContent='Preview only. Nothing copied.';
    $('#new-action button').onclick=()=>$('.demo-message').textContent='Preview for Alex Chen. No email sent.';
  }

  const parts={cell:'Cell',icon:'Icon',gap:'Gap',padding:'Padding',margin:'Margin',gutter:'Gutter'};
  const descriptions={
    cell:'The square cell is as tall as the button. Its center lines up with the icon in a text field of the same size.',
    icon:'The icon box follows the type size. The drawing sits inside that box.',
    gap:'The icon sits in the center of its cell. The space up to the label is part of the cell. A wider button can put extra space here with justify-between.',
    padding:'End padding separates the label from the border. Hide the icon and the button adds matching padding at the start.',
    margin:'The margin lies outside the button. The dashed outline includes that extra space on both sides.',
    gutter:'The gutter belongs to the grid. It ends where the button’s margin begins.'
  };
  const px=n=>Math.round(n*10)/10+' px';
  function buildView(host){
    const row=host.id==='row-detail';
    const find=s=>host.querySelector(s);
    const choices=row?['gutter','margin','padding','gap']:['icon','cell','gap','padding','margin'];
    const unit=`<div class="button-slot">${action('invite')}</div>`;
    const specimen=row?`<div class="staff-row gap-6"><div class="person"><b>Alex Chen</b><small>Box office</small></div>${unit}</div>`:unit;
    host.innerHTML=`<div class="part-bar">
      ${controls(row?'Staff row spacing':'Button anatomy','inspect',Object.fromEntries(choices.map(k=>[k,parts[k]])))}
      <button type="button" class="toggle-icon plain">Hide icon</button>
    </div>
    <div class="drawing grid-paper scope">
      <div class="drawing-title">Send invite &nbsp; / &nbsp; ${row?'Staff row':'Button detail'}</div>
      <div class="drawing-field">
        <div class="magnified" inert>${specimen}</div>
        <div class="dimension" aria-hidden="true"></div>
      </div>
      <div class="drawing-values"><b></b><span></span></div>
    </div>
    <p class="explanation" aria-live="polite"></p>
    <div class="anatomy-code"><code></code><span></span></div>
    <div class="actual-size scope"><span>Actual size</span>${specimen}</div>
    <p class="demo-message" role="status">Preview only. No email will be sent.</p>`;
    host.querySelectorAll('.button-slot button').forEach(el=>el.classList.add('mx-3'));
    const field=find('.drawing-field');
    const zoom=find('.magnified');
    const mark=find('.dimension');
    const button=find('.magnified button');
    const actual=find('.actual-size button');
    actual.onclick=()=>find('.demo-message').textContent='Preview for Alex Chen. No email sent.';
    const box=selector=>find(selector).getBoundingClientRect();
    function draw(){
      const part=host.dataset.item;
      const area=field.getBoundingClientRect();
      if(!area.width||!zoom.offsetWidth)return;
      const scale=Math.min(row?2:4,area.width*.82/zoom.offsetWidth,(area.height-108)/zoom.offsetHeight);
      zoom.style.setProperty('--zoom',scale);
      const bounds=button.getBoundingClientRect();
      const person=row&&box('.person');
      const slot=box('.button-slot');
      const stacked=row&&person.bottom<slot.top;
      const icon=box('.magnified svg');
      const text=box('.magnified .action-label');
      const absent=button.querySelector('.icon-cell').hidden&&['icon','cell','gap'].includes(part);
      const css=getComputedStyle(button);
      let {left,top,width,height}=bounds;
      switch(part){
        case 'cell':
          ({left,top,width,height}=box('.magnified .icon-cell'));
          break;
        case 'icon':
          ({left,top,width,height}=icon);
          break;
        case 'gap':
          left=icon.right;
          width=text.left-left;
          break;
        case 'padding':
          width=parseFloat(css.paddingInlineEnd)*scale;
          left=bounds.right-width-parseFloat(css.borderInlineEndWidth)*scale;
          break;
        case 'margin':
          left=slot.left;
          width=bounds.left-left;
          break;
        case 'gutter':
          if(stacked){
            left=slot.left;top=person.bottom;width=slot.width;height=slot.top-top;
          }else{
            left=person.right;width=slot.left-left;
          }
      }
      const vertical=part==='gutter'&&stacked;
      const original=getComputedStyle(actual);
      const metrics={
        cell:['size-8','span',8,actual.querySelector('.icon-cell').getBoundingClientRect().width],
        icon:['size-4','svg',4,actual.querySelector('svg').getBoundingClientRect().width],
        gap:['justify-between','button',2,actual.querySelector('.action-label').getBoundingClientRect().left-actual.querySelector('svg').getBoundingClientRect().right],
        padding:['pe-4','button',4,parseFloat(original.paddingInlineEnd)],
        margin:['mx-3','button',3,parseFloat(original.marginInlineStart)]
      };
      if(row){
        const grid=getComputedStyle(find('.actual-size .staff-row'));
        metrics.gutter=['gap-6','div',6,parseFloat(vertical?grid.rowGap:grid.columnGap)];
      }
      const [utility,tag,units,measurement]=metrics[part];
      const value=px(absent?0:measurement);
      find('.anatomy-code code').textContent=`<${tag} class="${utility}">`;
      find('.anatomy-code span').textContent=absent
        ? (part==='gap'?'One item · no gap':'Icon hidden')
        : part==='gap'?'Space from icon to label':`${units} × var(--spacing)`;
      mark.hidden=absent;
      mark.classList.toggle('between-rows',vertical);
      mark.dataset.label=value;
      for(const [key,n] of Object.entries({x:left-area.left,y:top-area.top,width,height}))
        mark.style.setProperty('--'+key,n+'px');
      const reading=parts[part]+' · '+value;
      find('.drawing-values b').textContent=reading;
      find('.drawing-values span').textContent=Math.round(scale*100)+'% view';
      const note=absent?'The cell and its icon are gone. Both ends now have the same padding.':
        vertical?'The staff row now stacks. The grid puts the gutter between the name and the button.':descriptions[part];
      find('.explanation').innerHTML=`<span class="sr-only">${reading}. </span>${note}`;
    }
    const tabs=[...host.querySelectorAll('[data-inspect]')];
    function select(key){
      host.dataset.item=key;
      tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.inspect===key)));
      draw();
    }
    tabs.forEach(tab=>tab.onclick=()=>select(tab.dataset.inspect));
    select(host.dataset.item);
    const observer=new ResizeObserver(draw);
    observer.observe(field);
    observer.observe(zoom);
    observer.observe(actual);
    views.push(draw);
  }
  function showIcon(visible){
    all('.anatomy .example-button').forEach(button=>{
      button.querySelector('.icon-cell').hidden=!visible;
      button.classList.toggle('ps-0',visible);
      button.classList.toggle('ps-4',!visible);
    });
    all('.toggle-icon').forEach(btn=>btn.textContent=visible?'Hide icon':'Show icon');
    views.forEach(draw=>draw());
  }
  if(design){
    all('.anatomy').forEach(buildView);
    all('.toggle-icon').forEach(btn=>btn.onclick=()=>{
      const show=$('.magnified .icon-cell').hidden;
      showIcon(show);
      updateURL({icon:show?null:'off'});
    });
    document.fonts.ready.then(()=>views.forEach(draw=>draw()));
  }

  function renderStarter(){
    const agent=data.nowind.agent;
    const query=params();
    const color=query.get('invite')==='orange'?'orange':'crimson';
    const full=query.get('starter')==='1';
    const css=agent[color];
    const accent=css.match(/--accent-1-9: ([^;]+);/)[0];
    const preview=$('#agent-preview');
    preview.style.cssText=full?css.slice(css.indexOf('{')+1,css.lastIndexOf('}')):accent;
    all('[data-invite]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.invite===color)));
    all('[data-preview]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.preview===(full?'starter':'accent'))));
    $('#invite-rule').textContent=accent;
    $('#agent-theme').textContent=css;
    $('#invite-css').href='../'+(color==='orange'?'theme.css':'theme-crimson.css');
    const style=getComputedStyle(preview.querySelector('button'));
    $('#theme-caption').textContent=(full?'System font':'Paper Mono')+' · '+px(parseFloat(style.height))+' high · '+px(parseFloat(style.borderStartStartRadius))+' radius';
  }
  if(design){
    const agent=data.nowind.agent;
    $('#agent-preview').innerHTML=agent.html;
    $('#agent-prompt').textContent=agent.prompt;
    $('#agent-html').textContent=agent.html;
    $('#agent-preview button').onclick=()=>$('#starter-status').textContent='Invitation preview. No email sent.';
    all('[data-invite],[data-preview]').forEach(btn=>btn.onclick=()=>{
      if(btn.dataset.invite)updateURL({invite:btn.dataset.invite==='orange'?'orange':null});
      else updateURL({starter:btn.dataset.preview==='starter'?'1':null});
      renderStarter();
    });
    new ResizeObserver(renderStarter).observe($('#agent-preview button'));
  }
  const playground='../site/playground/night-shift/';
  const clues={
    catnap:['A cat at a turntable','A cat’s face','The paws and the heavy, rounded letters still belong to Catnap.'],
    signal:['A lightning bolt in a burst of rays','A lightning bolt','The bolt leans into the same sharp angles as Signal’s letters.'],
    moonpool:['A moon rising over water','A moon reflected in the water','Moonpool keeps the fine serifs on the title and just a few ripples under the moon.']
  };
  const organizers=Object.keys(clues);
  const art=(id,part)=>playground+'assets/'+id+'-'+part+'.svg';

  if(!design){
    const step=$('#match-step');
    const note=$('#match-note');
    const ticket=$('#black-ticket');
    const choices=organizers.map(id=>{
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML=`<img src="${art(id,'poster')}" width="600" height="840" alt="${clues[id][0]}"><span>${data.nightShift[id].name}</span>`;
      button.onclick=()=>{
        if(revealed) return;
        if(id===current()) reveal('That’s right. ');
        else note.textContent=data.nightShift[id].name+' uses a different mark. Try again.';
      };
      $('.bill-choices').append(button);
      return button;
    });
    let order=['signal','moonpool','catnap'];
    let index=0, revealed=false;
    const current=()=>order[index];
    function present(){
      const id=current();
      revealed=false;
      $('#match-count').textContent='One ink · '+(index+1)+' of '+order.length;
      ticket.src=art(id,'blind');
      ticket.alt=clues[id][1]+' under the Night Shift title. Organizer’s name hidden.';
      note.textContent='Which poster matches this reprint?';
      step.textContent='Show answer';
      for(const button of choices){
        button.removeAttribute('aria-disabled');
        button.classList.remove('matched');
      }
      $('#try-ticket').hidden=true;
      $('#inspect-ticket').hidden=true;
      $('#inspect-ticket').removeAttribute('href');
    }
    function reveal(prefix){
      const id=current();
      revealed=true;
      ticket.src=art(id,'stub');
      ticket.alt=data.nightShift[id].name+' reprint. '+clues[id][1]+' under the Night Shift title.';
      note.textContent=prefix+clues[id][2];
      step.textContent=index===order.length-1?'Play again':'Next ticket →';
      for(const [i,button] of choices.entries()){
        button.setAttribute('aria-disabled','true');
        button.classList.toggle('matched',id===organizers[i]);
      }
      $('#try-ticket').href=playground+id+'/tickets.html?seat=12&kind=stub';
      $('#try-ticket').hidden=false;
      $('#inspect-ticket').textContent='Inspect '+data.nightShift[id].name+' · E12 →';
      $('#inspect-ticket').hidden=false;
      $('#inspect-ticket').href=data.editionLink('../design-system/?organizer='+id+'&seat=12#ticket');
    }
    step.onclick=()=>{
      if(!revealed) return reveal('');
      index=(index+1)%order.length;
      if(!index) order.push(order.shift());
      present();
      choices[0].focus();
    };
    present();
  }

  const seats=['11','12','13','14'];
  const regions={artwork:'Artwork',entry:'Entry details',stub:'Stub'};
  if(design){
    $('#organizers').innerHTML=controls('Night Shift organizer','organizer',
      Object.fromEntries(organizers.map(id=>[id,data.nightShift[id].name])));
    $('#ticket-parts').innerHTML=controls('Ticket anatomy','region',regions);
    $('#seats').innerHTML=seats.map(n=>`<button type="button" data-seat="${n}">E${n}</button>`).join('');
    all('[data-organizer],[data-seat],[data-region]').forEach(button=>button.onclick=()=>{
      updateURL({...button.dataset});
      renderTicket();
    });
  }
  function renderTicket(){
    const query=params();
    const id=organizers.includes(query.get('organizer'))?query.get('organizer'):'catnap';
    const seat=seats.includes(query.get('seat'))?query.get('seat'):'14';
    const region=Object.hasOwn(regions,query.get('region'))?query.get('region'):'entry';
    const theme=data.nightShift[id];
    const folder=playground+id+'/';
    for(const [key,value] of Object.entries({organizer:id,seat,region}))
      all('[data-'+key+']').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset[key]===value)));
    // Keep the seat in the entry panel and printed stub in sync with the downloadable ticket.
    const front=theme.ticket.replaceAll('>12</text>','>'+seat+'</text>').replace('B   E12','B   E'+seat);
    $('#ticket-print').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(front);
    $('#ticket-print').alt=theme.name+' sample ticket. '+clues[id][0]+'. The Foundry, Bristol, October 16, 2027. Doors at 8 PM, Gate B, row E, seat '+seat+'.';
    $('.ticket-print').dataset.highlight=region;
    $('#ticket-facts').textContent=theme.name+' · Gate B · E'+seat;
    $('#ticket-detail').textContent={
      artwork:clues[id][0]+'. '+theme.name+' supplies the illustration and the lettering for the top panel.',
      entry:'The venue prints the time, gate, row and seat along the bottom edge. Only the last number changes when you move seats.',
      stub:'Tear along the dotted line. The stub repeats E'+seat+' beside the sample barcode, so staff can still identify the seat.'
    }[region];
    const comparison=$('#ticket-comparison');
    if(comparison.dataset.theme!==id){
      comparison.dataset.theme=id;
      comparison.innerHTML=theme.comparison;
    }
    $('#open-ticket').textContent='Open '+theme.name+' · E'+seat+' in Playground ↗';
    $('#open-tokens').textContent='View '+theme.name+'’s theme CSS ↗';
    $('#open-ticket').href=folder+'tickets.html?seat='+seat+'&kind=admit';
    $('#ticket-css').textContent=theme.css.split('\n').filter(line=>/^\s*--(bg-page|neutral-12|accent-1-9|button-radius):/.test(line)).map(line=>line.trim()).join('\n');
    $('#open-tokens').href=folder+'design-system.html#tokens';
    $('.art-samples').style.setProperty('--art-paper',theme.paper);
    $('#ticket-lettering').src=art(id,'title');
    $('#ticket-art').src=$('#save-art').href=art(id,'hero');
    $('#ticket-art').alt=clues[id][0];
  }

  function restore(){
    const id=params().get('edition');
    chooseEdition(Object.hasOwn(editions,id)?id:'crimson');
    if(design){
      renderTicket();
      showIcon(params().get('icon')!=='off');
      renderStarter();
    }
  }
  restore();
  window.addEventListener('popstate',restore);
})();
