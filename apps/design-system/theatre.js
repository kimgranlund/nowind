(() => {
  const $ = selector => document.querySelector(selector);
  const design = document.body.dataset.chapter === 'design';
  const requests = {
    sat: {
      before: 'evening', after: 'matinee', row: 'sat3',
      brief: 'Saturday evening has sold out. Put on a matinee at three.',
      question: 'Where should “Sold out” go now?',
      action: 'Add Saturday at 3 pm',
      decision: 'The box office moved “Sold out” beside 8 pm. The matinee still has tickets.',
      check: 'The new row has its own ticket link. Only the evening show says “Sold out”.'
    },
    sun: {
      before: 'matinee', after: 'weekend', row: 'sun3',
      brief: 'Add a second matinee at three on Sunday.',
      question: 'If you send someone the Saturday link, will they know which day to come?',
      action: 'Add Sunday at 3 pm',
      decision: 'Sunday got a new link. Saturday needed new words too. Both links now name the day.',
      check: 'Try both links. Each should open a different day. “Just added” goes with Sunday.'
    },
    back: {
      before: 'matinee', after: 'returns',
      brief: 'Two seats have come back for Saturday evening.',
      question: 'Which performance still deserves the “Just added” label?',
      action: 'Release returned seats',
      decision: 'The box office can sell seats for 8 pm again. Only the matinee is a new show.',
      check: 'The 8 pm link replaces “Sold out”. The matinee keeps its label and its link.'
    }
  };
  const linkStyle = 'fg-accent-1-11 font-medium underline';
  function currentRequest() {
    const value = new URLSearchParams(location.search).get('edit');
    return Object.hasOwn(requests, value) ? value : 'sat';
  }
  let choice = currentRequest();
  let edited = false;

  function programme(state) {
    const weekend = state === 'weekend';
    const shows = [];
    if (state !== 'evening') shows.push({
      id:'sat3', day:'Saturday', time:'3 pm', badge:!weekend,
      link:weekend ? 'See tickets for Saturday at 3 pm' : 'See tickets for 3 pm'
    });
    shows.push({
      id:'sat8', day:'Saturday', time:'8 pm',
      link:state === 'returns' ? 'See returned seats for 8 pm' : ''
    });
    if (weekend) shows.push({
      id:'sun3', day:'Sunday', time:'3 pm', badge:true,
      link:'See tickets for Sunday at 3 pm'
    });
    return shows;
  }

  function render(id, state, dark = false) {
    const host = document.getElementById(id);
    const weekend = state === 'weekend';
    const destinations = [];
    function link(key, label, heading, description) {
      const target = id + '-' + key;
      destinations.push(`<div class="destination p-4 bg-neutral-3 rounded-md mt-2" id="${target}" tabindex="-1">
  <b>${heading}</b>
  <p>${description}</p>
  <a class="${linkStyle}" href="#${target}-link">Back to listing</a>
</div>`);
      return `<a class="${linkStyle}" id="${target}-link" href="#${target}">${label}</a>`;
    }
    const venue = link('venue', 'Main stage', 'Main stage', 'The theater’s largest auditorium.');
    const rows = programme(state).map(show => {
      const ticket = show.link
        ? link(show.id, show.link, show.day+' at '+show.time, 'The Seagull · Main stage · Seat preview only')
        : state === 'evening' ? '' : '<span class="text-sm">Sold out</span>';
      return `<div data-show="${show.id}" class="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-6 py-3">
  <div class="when flex flex-wrap items-center gap-2">
    ${weekend?'<span class="font-mono">'+show.day+'</span> ':''}<time class="font-mono font-medium" datetime="${show.id==='sat8'?'20:00':'15:00'}">${show.time}</time>${show.badge?'\n    <span class="bg-neutral-4 rounded-full px-2 py-1 text-sm font-medium">Just added</span>':''}
  </div>${ticket?'\n  '+ticket:''}
</div>`;
    });
    host.innerHTML = `<article class="${design?'listing-card':'playbill'}${dark?' dark':''} bg-neutral-1 fg-neutral-12 rounded-md p-5">
<div class="bill-top flex flex-wrap justify-between gap-2 text-sm font-mono">
  <span>${weekend?'Weekend':'Saturday'}</span>
  ${venue}
</div>
<h3 class="text-4xl font-semibold my-5">The Seagull</h3>${state==='evening'?'\n<div class="notice text-sm mb-3">Sold out</div>':''}
<div class="times">
${rows.join('\n')}
</div>
</article>
${destinations.join('\n')}`;
  }

  function closePreviews(host) {
    host.querySelectorAll('.destination[data-open]').forEach(node => node.removeAttribute('data-open'));
  }
  for (const host of document.querySelectorAll('.programme')) {
    host.addEventListener('click', event => {
      const anchor = event.target.closest('a');
      if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = document.getElementById(anchor.hash.slice(1));
      if (!host.contains(target)) return;
      event.preventDefault();
      closePreviews(host);
      if (target.matches('.destination')) target.setAttribute('data-open','');
      target.focus({preventScroll:true});
      const rect = target.getBoundingClientRect();
      if (rect.top < 84 || rect.bottom > innerHeight-16) target.scrollIntoView({block:'center'});
    });
  }

  function draw() {
    const task = requests[choice];
    for (const button of document.querySelectorAll('[data-case]'))
      button.setAttribute('aria-pressed', String(button.dataset.case === choice));
    if (!design) {
      render('before', task.before, true);
      render('after', task.after, true);
      $('#decision').textContent = task.decision;
      $('#try-edit').href = window.nowindGuide.editionLink('../design-system/?edit='+choice+'#matinee');
      return;
    }
    render('desk', edited ? task.after : task.before);
    $('#brief').textContent = task.brief;
    $('#edit').textContent = edited ? 'Undo edit' : task.action;
    $('#annotation').textContent = edited ? task.check : task.question;
    $('#edition-name').textContent = edited ? 'Edited listing' : 'Original listing';
    $('#compare').href = window.nowindGuide.editionLink('../brand-system/?edit='+choice+'#idea');
    $('#fragment').hidden = !edited || !task.row;
    $('#row-code').textContent = edited && task.row ? $('#desk [data-show="'+task.row+'"]').outerHTML : '';
    $('#listing-code').textContent = $('#desk').innerHTML.trim();
    $('#code-title').textContent = 'Complete HTML · '+(edited?'edited':'original')+' listing';
  }
  for (const button of document.querySelectorAll('[data-case]')) {
    button.onclick = () => {
      if (choice === button.dataset.case) return;
      choice = button.dataset.case;
      edited = false;
      const current = new URL(location.href);
      current.searchParams.set('edit',choice);
      window.nowindGuide.replaceGuideURL(current);
      draw();
    };
  }
  window.addEventListener('popstate', () => {
    const requested = currentRequest();
    if (requested === choice) return;
    choice = requested;
    edited = false;
    draw();
  });
  draw();

  if (!design) {
    render('launch-cut', 'matinee');
    const fullNote = $('#crop-note').textContent;
    $('#crop-toggle').onclick = () => {
      const card = $('#launch-cut');
      closePreviews(card);
      const cropped = card.classList.toggle('cropped');
      $('#crop-toggle').setAttribute('aria-expanded', String(!cropped));
      $('#crop-toggle').textContent = cropped ? 'Show the venue' : 'Crop to the ticket';
      $('#crop-note').textContent = cropped
        ? 'You can see the ticket link. Which other link uses this style? The crop cuts out the answer.'
        : fullNote;
    };
    render('phone', 'weekend');
    render('voice-example', 'weekend');
    const voice = $('#voice-example');
    const labels = [...voice.querySelectorAll('.times a')].map(link => [link,link.textContent]);
    function wording(choice) {
      closePreviews(voice);
      for (const button of document.querySelectorAll('[data-words]'))
        button.setAttribute('aria-pressed',String(button.dataset.words === choice));
      for (const [link,full] of labels)
        link.textContent = choice === 'days' ? full : 'See tickets for 3 pm';
    }
    for (const button of document.querySelectorAll('[data-words]'))
      button.onclick = () => wording(button.dataset.words);
    wording('draft');
    $('#bounds').onclick = () => {
      const showing = $('#studio-example').classList.toggle('outlined');
      $('#bounds').setAttribute('aria-pressed',String(showing));
      $('#bounds').textContent = showing ? 'Hide control bounds' : 'Show control bounds';
    };
    $('#fold').onclick = () => {
      const note = $('#poster-note');
      note.hidden = !note.hidden;
      $('#fold').textContent = note.hidden ? 'Show note' : 'Fold note away';
      $('#fold').setAttribute('aria-expanded',String(!note.hidden));
    };
    $('#context').onclick = () => {
      const host = $('#voice-example');
      closePreviews(host);
      const isolated = host.classList.toggle('isolated');
      $('#context').textContent = isolated ? 'Show the program' : 'Isolate the links';
      $('#context').setAttribute('aria-expanded',String(!isolated));
    };
    return;
  }

  $('#edit').onclick = () => { edited = !edited; draw(); };
  $('#download').onclick = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Seagull · Fictional listing</title>
<link rel="icon" type="image/svg+xml" href="../nowind.svg">
<style>${window.nowindExampleCSS}
.destination{display:none}.destination:target{display:block}
</style>
</head>
<body class="bg-page fg-neutral-12 p-4">
<main class="max-w-lg mx-auto">
${$('#listing-code').textContent}
<p class="mt-4 text-sm">Fictional listing. No seats are reserved.</p>
</main>
</body>
</html>`;
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    anchor.download = 'the-seagull-'+choice+(edited?'-edited':'-original')+'.html';
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(anchor.href),30000);
  };

  render('lab', 'matinee');
  const badge = $('#lab .rounded-full');
  const ticket = $('#lab .times a');
  let step = 0;
  function readStyles() {
    $('#radius-result').textContent = getComputedStyle(badge).borderTopLeftRadius;
    $('#line-result').textContent = getComputedStyle(ticket).textDecorationLine;
  }
  $('#corners').onclick = () => {
    const rounded = badge.classList.toggle('rounded-full');
    $('#corners').textContent = rounded ? 'Remove rounded-full' : 'Restore rounded-full';
    readStyles();
  };
  $('#decoration').onclick = () => {
    step = (step+1)%3;
    ticket.classList.toggle('underline',step===0);
    ticket.classList.toggle('no-underline',step===2);
    $('#decoration').textContent = ['Remove underline','Try no-underline','Restore underline'][step];
    $('#why-line').textContent = [
      'Will the line go away if you remove the class?',
      'The default link already has an underline. Try overriding it.',
      'Only the ticket link lost its line. The venue link kept its own.'
    ][step];
    readStyles();
  };
  readStyles();
})();
