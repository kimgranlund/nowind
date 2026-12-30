const lab = location.pathname.endsWith('tickets.html')
const logo = `<svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9 0H16V7H13V3H9Z"/><path d="M0 0H4L16 12V16H12L0 4Z"/><path d="M9 0H16V7H13V3H9Z" transform="rotate(180 8 8)"/></svg>`
document.querySelector('#mast').innerHTML=`<div><a class="word" href="/">${logo} NOWIND</a><nav aria-label="Signals"><a href="/" ${!lab?'aria-current="page"':''}>Spec &amp; roadmap</a><a href="tickets.html" ${lab?'aria-current="page"':''}>Ticket list</a></nav><button class="icon" id="mode" aria-label="Toggle color mode"></button></div>`
const root = document.documentElement
function theme(mode){
  root.dataset.colorMode=mode
  document.querySelector('#mode').innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/></svg>`
}
theme(localStorage.signalsTheme || 'dark')
document.querySelector('#mode').onclick=()=>theme(localStorage.signalsTheme=root.dataset.colorMode==='dark'?'light':'dark')
if(!lab){
document.querySelector('#diagram').innerHTML=`<svg viewBox="0 0 430 212" role="img" aria-label="Ticket NW-104 moves to the first position, keeping its text selection.">
<g fill="none" stroke="var(--neutral-7)" stroke-dasharray="4 5"><rect x="38" y="20" width="300" height="48" rx="8"/></g>
<g stroke="var(--accent-1-9)" fill="none" stroke-width="2"><path d="M338 166 H375 Q392 166 392 149 V61 Q392 44 375 44 H351 M360 35 L351 44 L360 53"/></g>
<g fill="var(--neutral-3)" stroke="var(--neutral-6)"><rect x="38" y="81" width="300" height="47" rx="8"/><rect x="38" y="142" width="300" height="47" rx="8"/></g>
<g stroke="var(--neutral-8)" stroke-width="6" stroke-linecap="round"><path d="M58 104h44m20 0h119 M58 166h44m20 0h142"/></g>
<g transform="translate(17,-5)"><rect x="38" y="32" width="300" height="48" rx="8" fill="var(--neutral-2)" stroke="var(--accent-1-9)" stroke-width="1.5"/>
<rect x="201" y="44" width="66" height="24" rx="2" fill="var(--accent-1-5)"/><path d="M267 44v24" stroke="var(--accent-1-11)" stroke-width="2"/>
<text x="54" y="61" font-family="var(--font-mono)" fill="var(--accent-1-11)" font-size="14">NW-104</text><text x="122" y="61" font-size="15" font-weight="500" fill="currentColor">Check the <tspan x="204">monitors</tspan></text><circle cx="316" cy="56" r="5" fill="var(--accent-1-9)"/></g></svg>`
}
