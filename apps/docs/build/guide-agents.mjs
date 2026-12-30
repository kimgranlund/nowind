const cdn = "https://cdn.jsdelivr.net/npm/";
const entry = cdn + "nowind-ui@__VERSION__/agents.json";
const catalog = cdn + "@nowind-ui/catalogs@__VERSION__/dist/";
const manifests = cdn + "nowind-ui@__VERSION__/dist/manifests/";

export const agentGuides = [
  {
    slug: "agents", title: "Coding agents", icon: "ph-robot",
    description: "Give an agent the manifests for your version of Nowind. Follow one button from a prompt to the utility class and theme token that set its color.",
    sections: [
      {
        id: "start", title: "Start with agents.json",
        blocks: [
          `Give the agent <a href="${entry}">agents.json</a> and a page that <a href="packages.html">loads Nowind</a>. The file points to the class list, tokens and components for the same release. If the agent reads local files, use <code>node_modules/nowind-ui/agents.json</code>.`,
          { file: "Prompt", lang: "Text", source: `Read ${entry}
Add a “Send invite” button to this page. Use a solid fill from the first accent and its matching text color. Keep the color value in my theme. Return the HTML and name the token that sets the fill.` },
          "Check that the button uses <code>type=\"button\"</code> if it sits in a form and should leave submission to your app. The prompt asks for markup. Your app still needs to handle the invitation.",
        ],
      },
      {
        id: "lookup", title: "Check utility classes and tokens",
        blocks: [
          `Find <code>bg-accent-1-9</code> in the <a href="${manifests}classes.manifest.json">class manifest</a>. It reads <code>--accent-1-9</code>. Look up that token in the <a href="${manifests}tokens.registry.json">token registry</a>. The matching text utility is <code>fg-accent-1-contrast</code>.`,
          { file: "invite.html", lang: "HTML", source: '<button type="button" class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer">Send invite</button>' },
          { file: "Terminal", lang: "Shell", source: "npx -p nowind-ui@__VERSION__ nowind find bg-accent-1-9 --accent-1-9 --json" },
          'Change the accent in <a href="themes.html">your theme</a> and reload. The fill should change while the HTML stays the same. Run the <a href="cli.html#lint">page linter</a> to check the surrounding layout.',
        ],
      },
      {
        id: "choose", title: "Choose a component",
        blocks: [
          `Suppose the button needs a second action. Use <a href="${catalog}chooser.json">chooser.json</a> to compare options. For two equally important actions, use a <a href="c-button-group.html">Button group</a>. For one default action with alternatives behind a menu, use a <a href="c-split-button.html">Split button</a>.`,
          `Find the chosen ID in <a href="${catalog}components.index.json">components.index.json</a>. Read its contract before setting properties. Keep the names and data types from the contract. When the example has children, include those records as well.`,
          'For plain HTML, copy Utility from the component page. For structured messages, follow <a href="a2ui.html">A2UI</a> and use the catalog for the same version as the runtime.',
        ],
      },
    ],
  },
  {
    slug: "playground", title: "Playground guide", icon: "ph-flask",
    description: "Try a design in Studio, inspect a generated form or adapt a Night Shift template. Choose between replaying a session and connecting a gateway.",
    sections: [
      {
        id: "demos", title: "Agent chat and Studio",
        blocks: [
          'Open <a href="../playground/agent-chat/index.html">Agent chat</a> to replay a conversation and follow how a reply appears. In <a href="../playground/studio/index.html">NOWIND Studio</a>, select a frame to see the conversation and versions that belong to it.',
          "A replay uses recorded messages. For a new reply, connect a provider through the local gateway or use a configured Studio server. A live request sends content to the provider and may incur a charge.",
        ],
      },
      {
        id: "inspect", title: "Inspect a surface",
        blocks: [
          'In the <a href="../playground/a2ui/index.html">surface demo</a>, start with the contact form. Use Load to try a component or a pattern. Compare its IDs and properties with the <a href="a2ui.html">messages that draw a surface</a>.',
          'Open the <a href="../playground/bridge/index.html">WebMCP bridge</a> to run the surface tools by hand. Take a snapshot, make a change and compare the next snapshot. For the equivalent file workflow, use <a href="surface-tools.html">Surface tools</a>.',
          'To inspect a control’s dimensions, open the <a href="../playground/geometry/index.html">Geometry jig</a>. For a particular component, pick a case in <a href="components-index.html">Components</a> and read its Geometry section.',
        ],
      },
      {
        id: "night-shift", title: "Night Shift templates",
        blocks: [
          'Open the <a href="https://nowind.nonoun.io/site/playground/night-shift/">eight Night Shift sites</a> and compare the same event under two identities. Try Lunar Garden and Moon Garden. Look at how the type, illustration and ticket layout change.',
          'Use the floating NOWIND menu to visit the design system or download the template. Start with <code>theme.css</code> for the tokens. The layout rules live in <code>site.css</code>. Copying the tokens alone leaves the artwork and layout behind.',
        ],
      },
      {
        id: "gateway", title: "Run the local gateway",
        blocks: [
          'From a <a href="https://github.com/kimgranlund/nowind">Nowind checkout</a>, run these commands. The server also serves the demos, so no additional server is needed.',
          { file: "Terminal", lang: "Shell", source: "npm ci\nnpm run build\nnpm run dev" },
          'Open <code>http://127.0.0.1:8765/site/playground/</code>. Try a replay first. For live requests, set <code>NOWIND_ANTHROPIC_API_KEY</code> in the server environment and restart the server. Keep the key out of page code and version control.',
        ],
      },
      {
        id: "signals", title: "Try the Signals prototype locally",
        blocks: [
          'The <a href="https://github.com/kimgranlund/nowind/tree/main/apps/signals-prototype">ticket queue</a> runs from a checkout with Node.js 24 or later. Its gateway replays a script on your computer. The prototype is separate from the published packages.',
          { file: "Terminal", lang: "Shell", source: "cd apps/signals-prototype\nnode server.mjs" },
          'Open <code>http://127.0.0.1:5253/tickets.html</code>. Start a move and keep typing in the selected ticket. Check the receipt for the focus and text selection, then undo the move.',
        ],
      },
    ],
  },
];
