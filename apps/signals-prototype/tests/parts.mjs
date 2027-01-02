// The page parts.py opens: a list whose rows hold the six components of #167, drawn from their contracts, with two rows
// from the server and the template beside them. Run alone, it prints the page.
import {readFileSync} from 'node:fs'
import {render} from '../../../packages/components/lib/render.mjs'

const contract = name => JSON.parse(readFileSync(new URL(`../../../packages/components/components/${name}.json`, import.meta.url)))
const draw = (name, props) => render(contract(name), props)
// The contracts draw plain markup. A page names the field an element follows by writing the attribute on it.
const bind = (html, find, attribute) => {
  if (html.split(find).length !== 2) throw Error(`${find} is in the markup ${html.split(find).length - 1} times`)
  return html.replace(find, find + ' ' + attribute)
}
const row = id => {
  // A menu and its button find each other by ID, so each row needs its own. The template's get theirs in mount.
  const own = name => id ? `${name}-${id}` : name
  let range = draw('segmented', {label:'Range', options:['Day','Week','Month'], value:'Day'})
  for (const day of ['Day','Week','Month']) range = bind(range, `data-value="${day}"`, `data-nw-pressed="is${day}"`).replace(/ aria-pressed="\w+"(?=[^>]*data-nw-pressed)/, '')
  return `<li${id ? ` data-nw-key="${id}"` : ''} class="flex flex-wrap items-center gap-2 p-3">
  <strong data-nw-text="title">${id ?? ''}</strong>
  ${bind(bind(draw('button', {label:'Pin', tone:'accent'}), '<button', 'data-action="Pin" data-nw-pressed="pinned"'), '<span', 'data-nw-text="pinText"')}
  ${draw('split-button', {id:own('save'), label:'Save', menuLabel:'More save options', options:[{label:'Save as copy'},{label:'Save and download'}]})}
  ${bind(draw('button-group', {label:'Zoom', buttons:[{label:'Zoom out', icon:'minus', iconOnly:true},{label:'100%', figures:true},{label:'Zoom in', icon:'plus', iconOnly:true}]}), 'data-action="100%"', 'data-nw-text="zoomText"')}
  ${bind(draw('icon-button', {label:'Close', icon:'x'}), '<button', 'data-action="Close"')}
  ${range}
  ${draw('action-menu', {id:own('more'), label:'More', options:[{label:'Rename'},{label:'Show grid', check:'checkbox'},{label:'Export'},{label:'PNG', under:'Export'},{label:'Delete', tone:'danger', group:true}]})}
</li>`
}

export const page = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Six components</title>
<link rel="stylesheet" href="/core/nowind.min.css">
<button id="out" type="button">Outside</button>
<ul id="list">${row('a')}${row('b')}<template data-nw-each="tickets">${row()}</template></ul>
<script type="module">
  import {createStore, computed, signal, effect, hydrate} from '/core/js/nowind.signals.js'
  import {controls} from '/a2ui/a2ui.bundle.js'
  const ticket = (id, more) => ({id, title:id, pinned:false, zoom:100, range:'Day', grid:false, accent:'', ...more})
  const store = createStore({
    value: {tickets: ['a','b','c'].map(id => ticket(id, id === 'b' && {accent:'oklch(0.6 0.2 30)'}))},
    check: next => next.tickets.filter(t => t.zoom < 50 || t.zoom > 200).map(t => t.id + ' zooms from 50% to 200%.'),
  })
  const tickets = computed(() => store.get().tickets.map(t => ({...t, pinText: t.pinned ? 'Pinned' : 'Pin', zoomText: t.zoom + '%', ...Object.fromEntries(['Day','Week','Month'].map(day => ['is' + day, t.range === day]))})))
  const log = [], find = id => store.get().tickets.find(t => t.id === id), change = (id, fields) => store.update('tickets', id, fields)
  const remove = id => store.set(now => ({...now, tickets: now.tickets.filter(t => t.id !== id)}))
  const commands = {
    Pin: t => change(t.id, {pinned: !t.pinned}),
    'Zoom in': t => change(t.id, {zoom: t.zoom + 50}),
    'Zoom out': t => change(t.id, {zoom: t.zoom - 50}),
    'Save as copy': t => store.set(now => ({...now, tickets: [...now.tickets, {...t, id: t.id + '2', title: t.id + '2'}]})),
    Close: t => remove(t.id), Delete: t => remove(t.id),
  }
  const mount = (row, item, gone) => {
    const {id} = item.get()
    if (!served.includes(row)) for (const button of row.querySelectorAll('[popovertarget]')) {
      const name = button.getAttribute('popovertarget')
      row.querySelector('#' + name).id = name + '-' + id
      button.setAttribute('popovertarget', name + '-' + id)
    }
    const close = row.querySelector('[data-action="Close"]'), grid = row.querySelector('[data-action="Show grid"]'), wide = signal(true)
    effect(() => close.setAttribute('aria-label', 'Close ' + item.get().title))
    effect(() => {
      const on = item.get().grid
      grid.setAttribute('aria-checked', on)
      grid.querySelector('[data-check]').classList.toggle('invisible', !on)
    })
    effect(() => { const {accent} = item.get(); if (accent) row.style.setProperty('--accent-1-9', accent); else row.style.removeProperty('--accent-1-9') })
    // What is measured goes to a signal, and a token follows it: the height changes, the width that was measured doesn't.
    const size = new ResizeObserver(([entry]) => { log.measured = (log.measured ?? 0) + 1; wide.set(entry.contentRect.width > 500) })
    size.observe(row)
    gone.addEventListener('abort', () => size.disconnect())
    effect(() => row.style.setProperty('--gap', wide.get() ? '0px' : '24px'))
    row.style.paddingBlock = 'var(--gap)'
    row.addEventListener('click', event => {
      const button = event.target.closest('[data-action], [data-value]')
      if (!button) return
      log.push(button.dataset.action ?? button.dataset.value)
      if (button.dataset.value) change(id, {range: button.dataset.value})
      else commands[button.dataset.action]?.(find(id))
    }, {signal: gone})
    row.addEventListener('change', event => { if (event.target.closest('[data-action="Show grid"]')) change(id, {grid: !find(id).grid}) }, {signal: gone})
  }
  const served = [...document.querySelectorAll('#list > li')]
  const stop = hydrate(document, {lists: {tickets}, mount})
  controls(document.body)
  const turn = () => store.set(now => ({...now, tickets: now.tickets.toReversed()}))
  window.test = {store, log, served, stop, turn, change, remove, add: id => store.set(now => ({...now, tickets: [...now.tickets, ticket(id)]}))}
</script></html>`

if (import.meta.main) process.stdout.write(page)
