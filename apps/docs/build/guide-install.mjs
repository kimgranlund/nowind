export const installGuides = [
  {
    slug: "packages", title: "Packages", icon: "ph-package",
    description: "Install Nowind with npm or link the CSS from a CDN. Choose a stylesheet, host the fonts locally and get class suggestions in VS Code.",
    sections: [
      {
        id: "install", title: "Install nowind-ui with npm",
        blocks: [
          'For an app that bundles CSS, install <code>nowind-ui</code> in the project root. It includes the stylesheets, fonts and <a href="cli.html">command-line tools</a>. Use Node.js 18 or later.',
          { file: "Terminal", lang: "Shell", source: "npm install --save-exact nowind-ui@__VERSION__" },
          "Import the styles once in your entry file, before your own CSS. Skip the first line to use system fonts.",
          { file: "src/main.js", lang: "JS", source: `import "nowind-ui/fonts.local.css";
import "nowind-ui/core.css";` },
          'Try <code>class="p-4 rounded-md bg-neutral-2"</code> on a paragraph. You should see padding and rounded corners on a subtle background. In React, use <code>className</code>.',
        ],
      },
      {
        id: "cdn", title: "Use a CDN in plain HTML",
        blocks: [
          "For a page without a bundler, put these links in the <code>&lt;head&gt;</code>. No install or build is required.",
          { file: "index.html", lang: "HTML", source: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.local.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">` },
          'Keep the version the same in every link. Check the <a href="changelog.html">changelog</a> before updating. A minor release can change how a class looks.',
        ],
      },
      {
        id: "css", title: "Choose core or classless CSS",
        blocks: [
          '<code>nowind-ui/core.css</code> includes the theme, reset, <a href="resets.html">element defaults</a> and <a href="classes.html">utilities</a>. Importing <code>nowind-ui</code> loads the same file.',
          "For plain HTML without utilities, replace the core import with <code>nowind-ui/classless.css</code>. On the CDN, use <code>nowind.classless.min.css</code>.",
          'If you already style native controls, you can skip the defaults. Load <code>nowind-ui/theme.css</code>, <code>nowind-ui/reset.css</code> and <code>nowind-ui/utilities.css</code> separately. See <a href="themes.html">Themes</a> to change the tokens.',
        ],
      },
      {
        id: "packs", title: "Add roles and recipes",
        blocks: [
          'After core, import <code>nowind-ui/roles.css</code> for <a href="roles.html">role classes</a> such as <code>p-surface</code> or <code>nowind-ui/recipes.css</code> for <a href="recipes.html">recipes</a> such as <code>btn</code>. The CDN files are <code>nowind.roles.min.css</code> and <code>nowind.recipes.min.css</code>.',
          'Want both packs? Replace core and the two packs with <code>nowind-ui/all.css</code> or <code>nowind.all.min.css</code> on the CDN. Fonts still load separately.',
        ],
      },
      {
        id: "fonts", title: "Host fonts locally",
        blocks: [
          "The local font stylesheet loads Inter, Inter Tight and Paper Mono from the same host as the stylesheet. With the CDN links above, that host is jsDelivr.",
          "To serve everything yourself without a bundler, copy <code>nowind.min.css</code>, <code>nowind.fonts.local.css</code> and the entire <code>fonts/</code> folder from <code>node_modules/nowind-ui/dist/</code> into one public directory. Point both links there.",
          "The alternative <code>nowind-ui/fonts.css</code> uses Google Fonts for Inter and Inter Tight. It still needs the local <code>fonts/</code> folder for Paper Mono.",
        ],
      },
      {
        id: "packages", title: "Which npm package do I need?",
        blocks: [
          '<strong>CSS and tools.</strong> <code>nowind-ui</code> installs both <code>@nowind-ui/core</code> and <code>@nowind-ui/tools</code>. Choose core alone for stylesheets, fonts and <a href="themes.html#tokens">design tokens</a>. Choose tools for the CLI and build plugins in a project that already loads CSS from a CDN. <code>nowind</code> holds only the command, so <code>npx nowind</code> works without an install.',
          '<strong>Components and patterns.</strong> Use <code>@nowind-ui/components</code> to render HTML from component contracts. <code>@nowind-ui/patterns</code> provides JSON trees for patterns, blocks and widgets.',
          '<strong>Generated interfaces.</strong> Install <code>@nowind-ui/a2ui</code> to <a href="a2ui.html">render A2UI messages</a> alongside the CSS. Use <code>@nowind-ui/catalogs</code> directly if you only need the catalogs and component manifest. See <a href="agents.html">Coding agents</a> for the machine-readable guides.',
          "<code>@nowind-ui/components</code>, <code>@nowind-ui/patterns</code>, <code>@nowind-ui/a2ui</code> and <code>@nowind-ui/catalogs</code> are experimental. Pin them to the same exact version as your stylesheet. A minor release can introduce breaking changes in these packages.",
        ],
      },
      {
        id: "editor", title: "Enable VS Code class suggestions",
        blocks: [
          'Add the HTML data file to your workspace settings. If <code>html.customData</code> already exists, append the path to its list.',
          { file: ".vscode/settings.json", lang: "JSON", source: `{
  "html.customData": ["./node_modules/nowind-ui/dist/vscode/nowind.html-data.json"]
}` },
          'In an HTML file, type inside <code>class=""</code> for base classes and hover over a name to see its CSS. Type variant prefixes like <code>md:</code> yourself. For JSX and TSX, <a href="cli.html#lint">lint the source files</a>.',
        ],
      },
      {
        id: "repository", title: "Build from the source repository",
        blocks: [
          'To work on Nowind itself, clone the <a href="https://github.com/kimgranlund/nowind">Nowind repository</a>. Run <code>npm ci</code> and then <code>npm run build</code> at the root. This generates the package files under <code>packages/*/dist/</code> and builds the docs.',
        ],
      },
    ],
  },
  {
    slug: "cli", title: "CLI", icon: "ph-terminal-window",
    description: "Look up a class, lint HTML or JSX, and remove unused CSS with the Nowind CLI. Run the same purge in a Vite or PostCSS build.",
    sections: [
      {
        id: "find", title: "Find a class, recipe or token",
        blocks: [
          'Run a single lookup with Node.js 18 or later. The <code>-p</code> option tells npm which package provides the <code>nowind</code> command.',
          { file: "Terminal", lang: "Shell", source: "npx -p nowind-ui@__VERSION__ nowind find p-surface" },
          'Look for the <code>needs</code> line. Here it points to the <a href="packages.html#packs">roles pack</a>. After you <a href="packages.html#install">install nowind-ui</a>, run the shorter commands below in your project root. Without a local install, <code>npx nowind</code> fetches the <code>nowind</code> package, which runs the newest release.',
          { file: "Terminal", lang: "Shell", source: `npx nowind find md:grid btn
npx nowind find --accent-1-9 --json` },
          'Check which variants a class accepts, which utilities a recipe uses or whether you can set a token. A partial name returns suggestions and exit code <code>1</code>. An exact, usable name returns <code>0</code>.',
        ],
      },
      {
        id: "lint", title: "Lint HTML, JSX and TSX",
        blocks: [
          "Scan source files for undefined classes, conflicting utilities and missing state attributes. Use <code>--page</code> on complete HTML pages to check sizes, spacing and control geometry too.",
          { file: "Terminal", lang: "Shell", source: `npx nowind lint src/
npx nowind lint --page index.html` },
          "For example, <code>flex grid</code> sets display twice. Keep the layout you want. If your entry file loads both packs, add <code>--packs roles,recipes</code> when linting a component. If you only load roles, use <code>--packs roles</code>.",
          'Add <code>--json</code> for automation. Lint exits with <code>0</code> for a clean run, <code>1</code> for findings and <code>2</code> for errors such as a missing file. Check the skipped count for expressions lint could not read. To edit A2UI data, use the <a href="surface-tools.html">surface tools</a>.',
        ],
      },
      {
        id: "purge", title: "Purge unused CSS",
        blocks: [
          "If a CMS or an agent can add arbitrary classes after deployment, keep the full stylesheet. For a fixed set of pages, give <code>purge</code> the stylesheet first, then every file or folder that supplies classes.",
          { file: "Terminal", lang: "Shell", source: "npx nowind purge nowind-ui/core.css index.html src/ --out public/nowind.css" },
          "Serve <code>public/nowind.css</code> in place of core. Compare the original and reduced sizes in the terminal, both raw and gzipped. Rerun the command whenever your markup changes. If you use packs, start with <code>nowind-ui/all.css</code>.",
        ],
      },
      {
        id: "keep", title: "Keep dynamic classes and tokens",
        blocks: [
          'Purge recognizes templates like <code>fg-${tone}-11</code> and keeps the possible matches. Use <code>--keep</code> for names built from separate strings or supplied by a server. For A2UI, add the installed <code>@nowind-ui/a2ui</code> package as another content path.',
          { file: "Terminal", lang: "Shell", source: `npx nowind purge nowind-ui/all.css index.html src/ src/app.css \\
  --keep 'tier-*,material-*,relief-*' --tokens --out public/nowind.css` },
          "By default the theme stays intact. Add <code>--tokens</code> to remove unused tokens too. Name your CSS files explicitly, as with <code>src/app.css</code> here. Folder scans skip CSS, so tokens read only by those files could otherwise disappear.",
        ],
      },
      {
        id: "plugins", title: "Purge with Vite or PostCSS",
        blocks: [
          'Choose one plugin to run the purge during your build. Both look for <code>index.html</code> and common source files under <code>src/</code>. Set <code>content</code> to include other paths. With Vite, keep the <a href="packages.html#install">CSS imports</a> in your entry file.',
          { file: "vite.config.mjs", lang: "JS", source: `import { nowindVite } from "nowind-ui/vite";
export default { plugins: [nowindVite({ keep: ["tier-*"] })] };` },
          "With PostCSS, process the Nowind stylesheet directly or inline its import first. The plugin can remove unused rules from the entire combined file. By default it runs unless <code>NODE_ENV</code> is <code>development</code>. Set <code>force: true</code> to run it in development or <code>force: false</code> to skip it in any environment.",
          { file: "postcss.config.mjs", lang: "JS", source: `import { nowindPostcss } from "nowind-ui/postcss";
export default { plugins: [nowindPostcss({ keep: ["tier-*"] })] };` },
        ],
      },
    ],
  },
];
