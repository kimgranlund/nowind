import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { deflateRawSync } from "node:zlib";
import { themes, pages, base } from "../../apps/night-shift/themes.mjs";
import { feature, gallery, sitePage } from "../../apps/night-shift/templates.mjs";
import { nightArt } from "./night-art.mjs";

// ZIP entry checksums also on Node 18, before zlib.crc32.
const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n;
});
function crc32(content) {
  let crc = -1;
  for (const byte of content) crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
  return ~crc;
}

// ZIP32, deflated entries, fixed DOS date. Build from an explicit list of public files
// without a shell command, filesystem timestamps or a runtime compression dependency.
function archive(entries) {
  const local = [], directory = [];
  let offset = 0;
  const u16 = n => Buffer.from([n, n >>> 8]);
  const u32 = n => Buffer.concat([u16(n), u16(n >>> 16)]);
  for (const [path, value] of entries) {
    const name = Buffer.from(path);
    const content = Buffer.from(value);
    const compressed = deflateRawSync(content);
    const fields = Buffer.concat([u16(20), u16(0), u16(8), u16(0), u16(33), u32(crc32(content)),
      u32(compressed.length), u32(content.length), u16(name.length), u16(0)]);
    const header = Buffer.concat([u32(0x04034b50), fields, name]);
    local.push(header, compressed);
    directory.push(u32(0x02014b50), u16(20), fields, Buffer.alloc(10), u32(offset), name);
    offset += header.length + compressed.length;
  }
  const records = Buffer.concat(directory);
  return Buffer.concat([...local, records, u32(0x06054b50), u32(0), u16(entries.length),
    u16(entries.length), u32(records.length), u32(offset), u16(0)]);
}

export function stageNightShift(out, root) {
  const source = path => readFileSync(join(root, "apps/night-shift", path), "utf8");
  const output = join(out, base);
  let count = 0;
  const write = (file, data) => {
    const path = join(output, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
    count++;
  };
  const art = nightArt();
  const mark = readFileSync(join(root, "apps/docs/build/nowind.svg"), "utf8")
    .replace('role="img" aria-label="Nowind"', 'width="17" height="17" aria-hidden="true"');
  const landing = join(out, "site/playground/index.html");
  const slot = "<!--night-shift-->";
  const html = readFileSync(landing, "utf8");
  if (!html.includes(slot)) throw Error("Missing Night Shift entry on Playground");
  writeFileSync(landing, html.replace(slot, feature()).replace("Every page here is built from Nowind utility classes only.",
    "Night Shift combines Nowind utilities, theme.css, custom layouts in site.css and original artwork."));
  write("index.html", gallery(mark));
  for (const [file, drawing] of art) write("assets/" + file, drawing);
  for (const file of ["gallery.js", "gallery.css", "site.js", "site.css", "viewer.css"]) write(file, source(file));

  const core = join(out, "packages/core/dist");
  const vendor = ["nowind.min.css", "nowind.fonts.local.css",
    ...readdirSync(join(core, "fonts")).filter(f => /^(?:OFL-[\w-]+\.txt|[\w-]+\.woff2)$/.test(f)).sort().map(f => "fonts/"+f)];
  for (const theme of Object.values(themes)) {
    const {id, name, css} = theme;
    const files = [["site.js", source("site.js")], ["site.css", source("site.css")], [id+"/theme.css", css],
      ["vendor/LICENSE", readFileSync(join(root,"LICENSE"))], ...vendor.map(f => ["vendor/"+f,readFileSync(join(core,f))])];
    write(id+"/theme.css",css);
    for (const page of Object.keys(pages)) {
      const file = id+"/"+page+".html";
      write(file, sitePage(theme,page,art,mark));
      files.push([file, sitePage(theme,page,art)]);
    }
    for (const part of ["poster", "symbol", "mono", "title", "hero", "admit", "stub", "set0", "set1", "set2"]) {
      const file = id+"-"+part+".svg";
      files.push(["assets/"+file, art.get(file)]);
    }
    files.push(["assets/grain.svg",art.get("grain.svg")]);
    if (id==="moonpool") files.push(["assets/sky.svg",art.get("sky.svg")]);
    files.push(["README.md", `# ${name} · Night Shift

Extract the whole folder. Open ${id}/index.html or serve this folder and visit /${id}/.
The design system in ${id}/design-system.html uses the same ${id}/theme.css as the site.
Edit the theme there, the shared layout in site.css and the illustrations in assets/.
Update both inline ticket templates in tickets.html when adapting the sample event.
This is a fictional show. Seats are previews only. Saved acts last for the tab.
The Nowind license, fonts and font notices are in vendor/.
`]);
    write(id+".zip",archive(files));
  }
  return count;
}
