import { esc } from "../../../packages/components/lib/render.mjs";

function topics(record, cls) {
  return record.sections.map(({id,title}) => `<li><a class="${cls} no-underline fg-neutral-11 hover:fg-neutral-12" data-spy href="#${id}">${esc(title)}</a></li>`).join("\n");
}

export function navigation(record, components, mainId) {
  const groups = new Map();
  for (const item of components) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group).push(item);
  }
  const entries = [...groups].map(([group, items]) => `<details class="group" name="rail"${group === record.group ? " open" : ""}>
    <summary class="flex items-center justify-between min-h-8 ps-cap pe-0 rounded-sm border border-transparent state font-semibold cursor-pointer">
      <span class="py-1${record.prefix === "w" ? " text-balance" : ""}">${esc(group)}</span><i aria-hidden="true" class="icon ph ph-caret-down size-8 p-2 -me-px -my-px transition group-open:rotate-180"></i>
    </summary>
    <ul role="list" class="mb-2">${items.map(c => c.slug === record.slug
      ? `<li><a href="#${mainId}" aria-current="page" class="flex items-center min-h-8 px-cap py-1 rounded-sm border border-transparent font-medium bg-neutral-12 fg-neutral-1 no-underline">${esc(c.name)}</a>
        <ul role="list" aria-label="On this page" class="my-1 ms-4 border-s border-neutral-5">${topics(record, "block py-1 ps-3")}</ul></li>`
      : `<li><a href="${record.prefix ?? "c"}-${c.slug}.html" class="flex items-center min-h-8 px-cap py-1 rounded-sm border border-transparent state fg-neutral-12 no-underline">${esc(c.name)}</a></li>`).join("\n")}</ul>
  </details>`).join("\n");
  return `<details data-bar class="group bg-page border-b border-neutral-5">
    <summary class="flex items-center gap-1 mx-2 sm:mx-4 lg:mx-6 ps-cap pe-0 h-8 rounded-sm border border-transparent text-base cursor-pointer">
      <span class="shrink-0 fg-neutral-11">On this page</span><span data-here class="grow truncate font-medium">${esc(record.sections[0].title)}</span>
      <i aria-hidden="true" class="icon ph ph-caret-down size-8 p-2 -me-px -ms-1 transition group-open:rotate-180"></i>
    </summary>
    <nav aria-label="On this page"><ul role="list" class="grid grid-cols-2 md:grid-cols-3 gap-x-3 px-5 pb-3">${topics(record, "block py-2")}</ul></nav>
  </details>
  <div class="px-5 sm:px-8 lg:px-10 xl:px-12"><div class="mx-auto max-w-container xl:grid xl:grid-cols-12 xl:gap-x-8">
    <nav data-rail aria-label="${record.directory?.[1] ?? "Components"}" class="${record.prefix === "w" ? "-me-4 " : ""}${record.prefix ? "text-sm " : ""}hidden xl:flex flex-col gap-0.5 xl:col-span-2 self-start overflow-y-auto overscroll-contain scrollbar-thin py-8 -ms-4">
      ${entries}
    </nav>`;
}
