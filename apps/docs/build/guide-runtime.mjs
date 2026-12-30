const welcome = `{
  "surfaceId": "welcome",
  "components": [
    { "id": "root", "component": "Column", "gap": "md",
      "children": ["name", "greet"] },
    { "id": "name", "component": "TextField", "label": "Name",
      "value": { "path": "/name" } },
    { "id": "greet", "component": "Button", "label": "Say hello",
      "action": { "name": "greet", "context": { "name": { "path": "/name" } } } }
  ],
  "data": { "name": "Ada" }
}`;

const edits = `'set #greet label="Welcome"' 'data /name="Grace"'`;

export const runtimeGuides = [
  {
    slug: "a2ui", title: "A2UI", icon: "ph-tree-structure",
    description: "Render a form from JSON, bind a field to data and read the current value when someone presses a button.",
    sections: [
      {
        id: "render", title: "Render a surface",
        blocks: [
          'A surface is a set of components and the data they share. Try the <a href="../playground/a2ui/index.html">A2UI playground</a> to watch the data change as you type, or save this page as <code>welcome.html</code> and open it in a browser.',
          { file: "welcome.html", lang: "HTML", source: `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Welcome</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">
<main class="max-w-sm mx-auto p-4 space-y-4">
  <div id="app"></div>
  <output class="block"></output>
</main>
<script type="module">
  import { loadCatalog, Surface } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@__VERSION__/dist/js/a2ui.bundle.js";

  const { surfaceId, components, data } = ${welcome.replaceAll("\n", "\n  ")};
  const output = document.querySelector("output");
  const surface = new Surface(document.querySelector("#app"), await loadCatalog(), {
    onError: console.error,
    onAction({ name, context }) {
      if (name === "greet") output.value = "Hello, " + context.name + "!";
    }
  });

  surface.apply({ createSurface: { surfaceId, catalogId: "nowind" } });
  surface.apply({ updateDataModel: { surfaceId, path: "/", value: data } });
  surface.apply({ updateComponents: { surfaceId, components } });
</script>
</html>` },
          'The Name field starts with Ada. Replace it with Grace and press <strong>Say hello</strong>. You should see <strong>Hello, Grace!</strong> below the button.',
        ],
      },
      {
        id: "bindings", title: "Bind a field to an action",
        blocks: [
          'Drawing starts at the component with ID <code>root</code>. Its <code>children</code> list puts the <a href="c-text-field.html">text field</a> above the <a href="c-button.html">button</a>. If the surface is blank, check the console for a missing root or invalid properties reported by <code>onError</code>.',
          'The field writes each edit to <code>/name</code>. The button reads that same path into <code>context.name</code> when pressed. Your <code>onAction</code> handler decides what happens next. Here it updates the greeting locally.',
        ],
      },
      {
        id: "updates", title: "Update one value",
        blocks: [
          'Add this line at the end of the module. The field now starts with Lin. Sending <code>createSurface</code> again would clear both the components and the data.',
          { file: "welcome.html", lang: "JS", source: `surface.apply({ updateDataModel: { surfaceId, path: "/name", value: "Lin" } });` },
          'To change a label, send <code>updateComponents</code> with the complete button and its original ID. Include the action so the button keeps working. You can also <a href="surface-tools.html">edit the surface as a file</a>.',
        ],
      },
      {
        id: "catalog", title: "Choose a catalog",
        blocks: [
          'The experimental <a href="packages.html">@nowind-ui/a2ui package</a> renders Nowind classes. Link the CSS separately and pin both versions. By default <code>loadCatalog()</code> fetches the runtime catalog relative to the script. Keep the <code>dist</code> directory structure if you host it yourself.',
          'For ready-made patterns, blocks and widgets, pass the <a href="https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@__VERSION__/dist/nowind.catalog.json">full catalog URL</a> to <code>loadCatalog()</code>. The <a href="agents.html">agent guide</a> explains how to find examples by task.',
        ],
      },
    ],
  },
  {
    slug: "surface-tools", title: "Surface tools", icon: "ph-file-code",
    description: "Preview and undo edits to an A2UI file with nowind-surface, or let an agent work with a file or a running page.",
    sections: [
      {
        id: "inspect", title: "Inspect a surface file",
        blocks: [
          'Save the <a href="a2ui.html">welcome form</a> as <code>surface.json</code>. The <code>nowind-surface</code> command accepts this object or an array of A2UI messages for one surface.',
          { file: "surface.json", lang: "JSON", source: welcome },
          'In a project with Node.js 18 or later, install the experimental runtime and list the component IDs. The <a href="cli.html">Nowind CSS commands</a> ship separately.',
          { file: "Terminal", lang: "Shell", source: `npm install --save-exact @nowind-ui/a2ui@__VERSION__
node -p "require('./surface.json').components.map(c => c.id)"` },
          'You should see <code>root</code>, <code>name</code> and <code>greet</code>. Commands use <code>#greet</code> to address the button and <code>/name</code> to address its shared data.',
        ],
      },
      {
        id: "plan", title: "Preview a change",
        blocks: [
          'Plan a new button label and a different starting name. Quote each command separately so the shell passes it as one argument.',
          { file: "Terminal", lang: "Shell", source: `npx nowind-surface surface.json ${edits} --plan` },
          'Look for <code>planned</code> and two changes in the diff. “Say hello” becomes “Welcome” and “Ada” becomes “Grace”. The file stays untouched. Add <code>--json</code> to inspect the result in a script.',
          'A batch applies as one transaction. If a command fails, the whole batch is refused. For longer edits, put one command per line in a file and use <code>-f edits.txt</code>. Add <code>--lint</code> to reject new composition problems.',
        ],
      },
      {
        id: "undo", title: "Save and undo",
        blocks: [
          'Replace <code>--plan</code> with <code>--write</code> to save the change. Without <code>--write</code>, even an <code>applied</code> result leaves the file alone.',
          { file: "Terminal", lang: "Shell", source: `npx nowind-surface surface.json ${edits} --write` },
          'Keep the printed <code>undo</code> lines. Run them in the order shown to restore the original values.',
          { file: "Terminal", lang: "Shell", source: `npx nowind-surface surface.json 'data /name="Ada"' 'set #greet label="Say hello"' --write` },
          'Use <code>--as agent</code> to turn edits touching more than 12 components into proposals. The command exits with 3 for a proposal, 1 for a refusal, 2 for invalid usage and 0 for a successful plan or edit.',
        ],
      },
      {
        id: "session", title: "Check a proposal before accepting it",
        blocks: [
          'In a <a href="https://github.com/kimgranlund/nowind">checkout of main</a>, run <code>npm ci</code> and <code>npm run build</code>. Save the original <a href="#inspect">surface.json</a> and this script at the repository root. Version 1.11.1 lacks the <code>stale</code> and <code>unchanged</code> flags used here.',
          { file: "session.mjs", lang: "JS", source: `import { readFileSync } from "node:fs";
import { Session } from "./packages/a2ui/src/kernel.js";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const session = new Session(read("surface.json"), {
  catalog: read("packages/catalogs/dist/nowind.catalog.json"),
  settings: { proposeAbove: 0 }
});
const draft = session.run('set #greet label="Welcome"', { caller: "agent" });
session.run('set #greet label="Continue"');
console.log(session.accept(draft.proposal).stale);
session.undo();
console.log(session.run('set #greet label="Say hello"').unchanged);
console.log(session.redo()?.steps.length);` },
          'Run <code>node session.mjs</code>. The first <code>true</code> means the newer edit prevented the agent’s proposal from overwriting “Continue”. Undo restores “Say hello”. Setting that same label returns <code>true</code> for <code>unchanged</code>, so Redo still has one step to apply.',
        ],
      },
      {
        id: "mcp", title: "Edit a file over MCP",
        blocks: [
          'Configure an MCP client to launch this command over standard input and output in your project directory. The server keeps one <code>Session</code> in memory. Add <code>--write</code> if you want it to persist edits to the file.',
          { file: "Terminal", lang: "Shell", source: "npx nowind-surface surface.json --mcp" },
          'Read the current document with <code>surface_snapshot</code>. Pass this input to <code>surface_plan</code>, then to <code>surface_run</code> to apply it. MCP uses the agent proposal limit by default.',
          { file: "Tool input", lang: "JSON", source: `{ "commands": ["set #greet label=\\"Welcome\\""] }` },
          'Call <code>surface_undo</code> or <code>surface_redo</code> in the same session. Use <code>surface_script</code> to get commands you can replay on the original file.',
        ],
      },
      {
        id: "webmcp", title: "Connect a live page with WebMCP",
        blocks: [
          'For a browser agent, add the bridge to the <a href="a2ui.html#render">welcome page module</a> after creating the surface. Enable it only where the agent may read the data, edit fields and trigger actions.',
          { file: "welcome.html", lang: "JS", source: `import { bridge } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@__VERSION__/dist/js/bridge.js";
const handle = bridge(surface);` },
          'Read the page with <code>nowind_snapshot</code> or query <code>/name</code> with <code>nowind_query</code>. Try <code>nowind_act</code> with <code>{"press":"greet","dryRun":true}</code> to check the action without firing it. Use <code>nowind_subscribe</code> to read events since the previous cursor.',
          'Call <code>handle.dispose()</code> when the surface closes. Without a browser model context the bridge registers no tools. The <a href="../playground/bridge/index.html">WebMCP playground</a> supplies a stand-in so you can still try all four.',
        ],
      },
    ],
  },
];
