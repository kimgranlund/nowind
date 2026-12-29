// Night Shift artwork. All coordinates are in the local viewBox of the illustration.
const ink = "#171514",
  sun = "#ffca32",
  milk = "#fff5d9",
  pink = "#ff8276",
  red = "#ff4826",
  night = "#14254b",
  peach = "#ffdeac";
const fill = (w, h, c, x = 0, y = 0, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const group = (content, transform = "", c = ink) => `<g transform="${transform}" fill="${c}">${content}</g>`;
const at = (x, y, s, content, sy = s) => group(content, `translate(${x} ${y}) scale(${s} ${sy})`);
const path = (d, c = "inherit", attr = "") => `<path d="${d}" fill="${c}" ${attr}/>`;
const line = (d, c, width, attr = "") => path(d, "none", `stroke="${c}" stroke-width="${width}" ${attr}`);
const oval = (x, y, rx, ry, c = "inherit", a = 0) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`;
const circle = (x, y, r, c) => oval(x, y, r, r, c);
const txt = (
  x,
  y,
  size,
  content,
  c = ink,
  weight = 500,
  anchor = "start",
  spacing = 0,
  face = "Helvetica Neue,Arial,sans-serif",
  extra = "",
) =>
  `<text x="${x}" y="${y}" font-family="${face}" font-size="${size}" font-weight="${weight}" fill="${c}" text-anchor="${anchor}" letter-spacing="${spacing}" ${extra}>${content}</text>`;
const caps = (x, y, size, str, c = ink, spacing = 1, align = "middle") => txt(x, y, size, str, c, 700, align, spacing);
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const rnd = (i) => (((Math.sin(i * 579.321 + 43.2) * 32981) % 1) + 1) % 1;
const spark = (x, y, s, c) => at(x, y, s, path("M0 -26Q3 -3 20 0Q3 3 0 26Q-3 3 -20 0Q-3 -3 0 -26Z", c));
const round = 'stroke-linecap="round" stroke-linejoin="round"';
// Hand-cut lettering. The same letterforms appear at three sizes.
const letters = {
  N: "M4 127 Q-1 79 6 15 Q8 3 29 4 Q43 3 48 16 L70 66 L70 12 Q71 0 92 1 Q107 0 106 16 L103 116 Q102 132 81 132 Q66 132 60 119 L38 71 L40 118 Q41 132 22 132 Q7 133 4 127",
  I: "M4 16 Q3 1 29 2 Q51 1 50 14 L49 119 Q48 135 24 132 Q1 132 3 118Z",
  G: "M63 0 C105 -1 119 26 109 44 Q103 55 80 52 C74 51 75 32 64 32 C48 31 44 100 62 101 Q74 102 74 82 Q59 84 61 72 Q60 59 70 59 L102 58 Q116 57 114 77 C113 117 95 136 55 134 C16 133 -2 111 2 64 C4 22 22 0 63 0",
  H: "M4 16 Q3 1 28 2 Q48 0 47 16 L46 48 L65 47 L66 13 Q66 -1 91 1 Q111 1 110 17 L109 119 Q108 133 86 132 Q65 133 65 121 L65 82 L46 83 L46 118 Q46 134 22 132 Q2 133 3 116Z",
  T: "M12 2 L99 2 Q115 2 112 23 Q112 42 100 41 L79 40 L80 117 Q80 134 57 132 Q32 134 33 117 L33 41 L13 42 Q0 41 1 20 Q1 3 12 2",
  S: "M57 0 C110 -3 123 41 88 46 C69 49 71 28 57 29 C46 29 44 40 56 45 C86 57 111 61 108 94 C106 123 81 136 50 134 C-7 133 -11 86 20 85 C42 82 39 106 57 104 C68 103 69 94 56 88 C29 77 1 73 4 38 C6 17 24 1 57 0",
  F: "M4 18 Q4 2 22 2 L91 1 Q106 1 104 21 Q103 38 91 38 L50 38 L50 55 L81 54 Q94 54 93 72 Q93 88 81 88 L49 89 L49 119 Q48 134 25 132 Q2 133 3 119Z",
};
function chunky(c = ink) {
  const row = (word, xs, ys, angles) =>
    [...word].map((k, i) => group(path(letters[k]), `translate(${xs[i]} ${ys[i]}) rotate(${angles[i]} 48 68)`, c)).join("");
  return (
    row("NIGHT", [5, 114, 168, 286, 400], [13, 4, 1, 5, 13], [-7, -4, -2, 3, 7]) +
    row("SHIFT", [5, 115, 230, 286, 395], [150, 145, 141, 141, 150], [-5, -2, 1, 3, 5])
  );
}
function catFace(bw = false) {
  const k = bw ? "#000" : ink,
    p = bw ? "#fff" : milk,
    blush = bw ? p : pink;
  const half = (dir) =>
    group(
      oval(46, -5, 37, 46, p, 9) +
        oval(36, -6, 16, 30, k, 8) +
        circle(41, -22, 5, p) +
        oval(80, 34, 14, 8, blush, -8) +
        line("M0 30 C4 54 30 54 37 37", p, 5, round) +
        line("M97 15L152 3 M100 30L159 37 M96 43L143 68", k, 6, round),
      `scale(${dir} 1)`,
      k,
    );
  return (
    path(
      "M-108 -35 Q-116 -94 -103 -135 Q-98 -151 -84 -139 L-37 -86 Q0 -92 34 -86 L91 -144 Q103 -154 106 -139 Q118 -91 108 -43 C151 37 98 86 0 86 C-98 86 -150 40 -108 -35Z",
      k,
    ) +
    path("M-93 -111L-63 -80L-93 -68Z M94 -113L65 -81L94 -68Z", blush) +
    half(1) +
    half(-1) +
    path("M-12 21Q-17 13 0 13Q17 13 12 21L0 34Z", blush)
  );
}
function recordCat(bw = false) {
  const k = bw ? "#000" : ink,
    p = bw ? "#fff" : milk,
    hot = bw ? p : pink,
    edge = bw ? p : sun;
  const arm = (dir) =>
    group(
      line("M93 193 Q169 204 141 276", k, 48, round) +
        path(
          "M96 275 C93 244 107 228 134 228 C163 227 182 249 177 278 Q173 296 156 289 Q142 304 127 292 Q103 302 96 275Z",
          p,
          `stroke="${k}" stroke-width="7"`,
        ) +
        line("M126 292 Q120 284 122 267 M156 289 Q149 277 151 267", k, 5, round),
      `translate(260 0) scale(${dir} 1)`,
    );
  return (
    line("M319 231 C510 216 418 114 473 111 Q509 109 490 149", k, 39, round) +
    oval(260, 218, 108, 84, k) +
    oval(260, 293, 229, 69, k) +
    oval(260, 285, 229, 69, k) +
    rep(
      6,
      (i) =>
        `<ellipse cx="260" cy="284" rx="${215 - 18 * i}" ry="${57 - 5 * i}" fill="none" stroke="${edge}" stroke-width="${i % 3 === 0 ? 2 : 1}" opacity=".72"/>`,
    ) +
    path("M51 275Q57 263 83 257L189 274L176 281Z M344 292L470 299Q457 312 437 316L335 297Z", p) +
    oval(260, 284, 79, 25, hot) +
    oval(260, 284, 13, 5, k) +
    arm(1) +
    arm(-1) +
    group(catFace(bw), "translate(254 149) rotate(-9)") +
    spark(54, 151, 1.35, k) +
    spark(110, 40, 0.63, k) +
    spark(465, 35, 1.02, k) +
    group(oval(0, 0, 15, 10, k, -17) + path("M8 0V-51L39 -43V-27L16 -35V0Z", k), "translate(56 84) rotate(-14)") +
    group(oval(0, 0, 15, 10, k, -17) + path("M8 0V-51L39 -43V-27L16 -35V0Z", k), "translate(402 101) rotate(10)")
  );
}
const block = {
  N: "M0 0H35L61 79V0H94V160H58L32 79V160H0Z",
  I: "M0 0H39V160H0Z",
  G: "M0 15L15 0H79L94 15V60H56V31H38V129H56V98H47V70H94V160H62V147L50 160H15L0 145Z",
  H: "M0 0H38V64H56V0H94V160H56V96H38V160H0Z",
  T: "M0 0H94V32H66V160H28V32H0Z",
  S: "M0 15L15 0H79L94 15V57H56V31H38V61L79 71L94 85V145L79 160H15L0 145V102H38V129H56V99L14 89L0 75Z",
  F: "M0 0H94V32H38V64H82V96H38V160H0Z",
};
function signalType(c = ink) {
  const row = (word) =>
    [...word]
      .map((k, i) => at([0, 101, 202, 303, 404][i] - (i > word.indexOf("I") ? 55 : 0), 0, 1, path(block[k], c)))
      .join("");
  return group(row("NIGHT") + at(0, 167, 1, row("SHIFT")), "translate(69 2) skewX(-11) scale(1 .86)");
}
function bolt(c = ink) {
  return path("M-15 -134H98L16 -24H85L-96 146L-35 21H-96Z", c);
}
function blast(k = ink, bg = red) {
  const rays = rep(58, (i) => {
    const t = (i * 360) / 58,
      a = (t / 180) * Math.PI,
      len = (0.46 + 0.54 * rnd(i + 12)) * Math.min(286 / Math.abs(Math.sin(a)), 177 / Math.abs(Math.cos(a)));
    return group(path(`M-6 -25L0 ${-len} L${i % 2 ? 7 : 13} -28Z`, k), `rotate(${t})`);
  });
  return group(rays + circle(0, 0, 100, k) + group(bolt(k), "scale(1.19)") + bolt(bg), "translate(260 178)");
}
function moonType(c = peach) {
  const row = (word, base, w, italic) =>
    txt(
      260,
      base,
      180,
      word,
      c,
      400,
      "middle",
      -11,
      "Times New Roman,Times,serif",
      `textLength="${w}" lengthAdjust="spacingAndGlyphs" font-style="${italic ? "italic" : "normal"}"`,
    );
  return row("Night", 107, 464, false) + row("Shift", 273, 385, true) + spark(55, 179, 1.05, c) + spark(478, 220, 0.67, c);
}
function reflection(c = peach) {
  return rep(23, (i) => {
    const w = (114 - i * 3.4) * (1 - 0.48 * rnd(i)),
      x = (rnd(i + 5) - 0.5) * 55,
      y = 210 + i * 6.6;
    return (
      oval(260 + x, y, w, (23 - i) / 11 + 0.5, c) +
      oval(260 - x + w + 13, y, 8 * rnd(i + 1), 1.2, c) +
      oval(260 - x - w - 18, y, 10 * rnd(i), 1.2, c)
    );
  });
}
// At favicon and ticket sizes three thick ripples replace the fine reflection.
function ripples(c) {
  return oval(260, 231, 116, 13, c) + oval(248, 273, 84, 12, c) + oval(271, 313, 49, 10, c);
}
function sea(simple = false, bw = false) {
  const c = bw ? "black" : peach,
    b = bw ? "white" : night;
  const waves = rep(simple ? 0 : 140, (i) =>
    oval(rnd(i) * 520, 205 + rnd(i + 98) * 160, 5 + rnd(i + 36) * 47, 0.5 + rnd(i + 5) * 0.7, "#7592c8"),
  );
  const sky = rep(simple ? 0 : 58, (i) => circle(rnd(i + 23) * 520, rnd(i + 11) * 186, rnd(i) * 1.6, c));
  const disc = path("M141 200 A127 127 0 1 1 379 200Z", bw ? c : "url(#luna)");
  const clouds = rep(simple ? 0 : 5, (i) =>
    group(
      rep(6, (j) =>
        oval(j * 10, rnd(i * 6 + j) * 10, 15 + 55 * rnd(i * 6 + j + 17), 2 + rnd(j) * 1.5, i % 2 ? "#819cd6" : "#526da2"),
      ),
      `translate(${[80, 361, 6, 433, 114][i]} ${[145, 89, 133, 80, 157][i]})`,
    ),
  );
  return (
    sky +
    spark(72, 65, 1.1, c) +
    spark(118, 20, 0.5, c) +
    spark(444, 141, 0.65, c) +
    spark(385, 21, 0.9, c) +
    disc +
    clouds +
    waves +
    (simple ? ripples(c) : reflection(c)) +
    path(
      "M0 201V156Q27 155 48 173L61 170L126 198L186 201Z M520 201V143L496 150L475 169L458 165L395 196L337 201Z",
      bw ? c : "#405693",
    ) +
    path("M0 200V170L60 187L97 204L0 208Z M520 170V208L434 202Z", bw ? b : "#091d3b") +
    line("M0 201H520", c, 1.9)
  );
}
const grad =
  '<linearGradient id="luna" x2="0" y2="1"><stop stop-color="#fff2c8"/><stop offset=".73" stop-color="#ffca9c"/><stop offset="1" stop-color="#ff9483"/></linearGradient>';
const texture = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".58" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`;

function svg(w, h, desc, art, opacity = 0) {
  const defs = (art.includes("url(#luna)") ? grad : "") + (opacity ? texture : "");
  const grain = opacity
    ? `<rect width="100%" height="100%" opacity="${opacity}" filter="url(#grain)" style="mix-blend-mode:multiply"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${desc}">${defs ? "<defs>" + defs + "</defs>" : ""}${art}${grain}</svg>`;
}
function barcode(x, y, w, h) {
  const bars = rep(77, (i) => fill([1, 1.5, 3, 2, 1, 3, 1.5][Math.floor(rnd(i) * 7)], 100, "#000", i * 4.4, 0));
  return at(x, y, w / 339, bars, h / 100);
}
function cut(id, h, x, content) {
  const d = `M14 0H${x - 15}a15 15 0 0 0 30 0H826Q840 0 840 14V${h - 14}Q840 ${h} 826 ${h}H${x + 15}a15 15 0 0 0 -30 0H14Q0 ${h} 0 ${h - 14}V14Q0 0 14 0Z`;
  return (
    `<defs><clipPath id="${id}">${path(d)}</clipPath></defs><g clip-path="url(#${id})">` +
    fill(840, h, id === "reprint" ? "white" : "#fffefa") +
    content +
    line(`M${x} 20 V${h - 20}`, id === "reprint" ? "black" : "#878782", 1.5, 'stroke-dasharray="7 7"') +
    "</g>"
  );
}
function entry(y) {
  return (
    fill(624, 2, "black", 33, y) +
    [
      ["DOORS", "8 PM", 33],
      ["GATE", "B", 236],
      ["ROW", "E", 406],
      ["SEAT", "12", 558],
    ]
      .map(([key, value, x]) => caps(x, y + 42, 29, key, "black", 0.5, "start") + txt(x, y + 99, 46, value, "black", 600))
      .join("")
  );
}

// The three artists each get a sleeve in the host's visual language.
function sleeves(i) {
  return Array.from({ length: 3 }, (_, j) => {
    const color = [pink, sun, milk][j];
    const grooves = rep(18, (k) =>
      circle(200, 200, 188 - 6 * k, "none").replace(
        'fill="none"',
        'fill="none" stroke="' + color + '" stroke-width=".75" opacity=".6"',
      ),
    );
    const center = [
      at(200, 205, 0.404, catFace()),
      at(200, 200, 1, spark(0, 0, 2.38, ink) + circle(0, 0, 12, milk)),
      group(oval(0, 0, 19, 14, ink, -18) + path("M13 0V-63L53 -50V-30L23 -42V0Z", ink), "translate(185 220) rotate(12)"),
    ][j];
    const lp = circle(200, 200, 200, ink) + grooves + circle(200, 200, 78, color) + center + circle(200, 200, 5, milk);
    const grid = rep(15, (k) => line("M0 " + k * 29 + "h400 M" + k * 29 + " 0v400", ink, 0.55));
    const label = [
      at(200, 197, 1, bolt()),
      rep(17, (k) => line("M-10 " + k * 18 + "l420 95", ink, 11)),
      at(
        36,
        36,
        1,
        rep(12, (k) => line("M" + k * 12 + " 0L" + (326 - k * 10) + " 328", ink, 8)),
      ),
    ][j];
    const technic = fill(400, 400, red) + grid + label;
    const sky = rep(36, (k) => circle(rnd(k + j + 13) * 400, rnd(k * 3 + 17) * 400, 0.5 + 1.5 * rnd(k), peach));
    const orb =
      fill(400, 400, night) +
      sky +
      spark(72, 83, 0.65, peach) +
      spark(j === 2 ? 355 : 330, 255, 1, peach) +
      (j === 2
        ? at(-60, 26, 1, path("M141 200 A127 127 0 1 1 379 200Z", "url(#luna)") + ripples(peach))
        : circle(200, 200, 129, "url(#luna)") +
          (j === 0 ? circle(145, 160, 118, night) : rep(14, (k) => fill(300, k + 2, night, 50, 200 + 10 * k)))) +
      spark(j === 2 ? 318 : 295, 83, 0.48, peach);

    return [lp, technic, orb][i];
  });
}

function catPrint() {
  const k = "#000";
  const paw = (dir) =>
    group(
      path(
        "M-17 0 Q-17 -15 0 -15 Q17 -15 17 0 Q16 13 6 11 Q1 16 -6 12 Q-17 14 -17 0Z",
        "#fff",
        'stroke="black" stroke-width="4"',
      ) + line("M-6 11V3 M6 10V3", k, 3, round),
      `translate(${50 + dir * 29} 76)`,
    );
  return at(50, 48, 0.3, catFace(true)) + line("M-65 75 H165", k, 4) + paw(-1) + paw(1);
}
function firstRun(i) {
  const title = [at(10, 10, 1, chunky()), at(3, 10, 0.99, signalType()), at(14, 22, 1, moonType())][i];
  const symbol = [at(50, 58, 0.303, catFace()), at(50, 49, 0.34, bolt()), at(2, 18, 0.184, sea(true))][i];
  const hero = [at(19, 14, 1, recordCat()), at(20, 20, 1, blast()), at(0, 4, 560 / 520, sea())][i];
  const mono = [catPrint(), at(50, 48, 0.34, bolt("black")), at(-20, 5, 0.27, sea(true, true))][i];
  return { title, symbol, hero, mono, sets: sleeves(i) };
}

function gardens(key) {
  const moon = key === "moon-garden",
    bg = moon ? "#15122f" : "#33101f",
    ink = moon ? "#fff2de" : "#ffead4";
  const [lite, med, dark, deep, gold, stem, leaf, vein] = moon
    ? ["#fff2ea", "#c1b7ef", "#6458a2", "#261e57", "#ffd77e", "#7774b3", "#e7d9ef", "#3a3266"]
    : ["#ffe0bf", "#ff9186", "#ce4246", "#661027", "#ef932f", "#978047", "#e1db8d", "#493521"];
  const path = (d, fill = "currentColor", attr = "") => '<path fill="' + fill + '" d="' + d + '" ' + attr + "/>";
  const g = (transform, body, attr = "") => '<g transform="' + transform + '" ' + attr + ">" + body + "</g>";
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const n = (x) => Math.round(x * 10) / 10;
  const star = (x, y, r, c = ink) =>
    g(
      "translate(" + x + " " + y + ") scale(" + n(r / 10) + ")",
      path(
        moon
          ? "M0-12L.9-2 6-6 2-1 10 0 2 1 6 6 1 2 0 12-1 2-6 6-2 1-10 0-2-1-6-6-.9-2Z"
          : "M0-12C1-1 1-1 10 0 1 1 1 1 0 12-1 1-1 1-10 0-1-1-1-1 0-12Z",
        c,
      ),
    );
  const N =
    "M9 47C3 21 26 3 54 5L67 5 91 77 113 23C119 8 106 9 100 8L101 6Q123 5 146 0L145 2Q127 6 117 25L84 109 82 109 52 19 29 82Q20 104 42 101L41 103Q23 103 0 112L1 110Q17 104 26 82L50 16C44 0 5 17 11 47Z";
  const i =
    "M4 47Q21 42 32 35L12 87C7 101 20 95 28 83L29 85C18 102-10 111-2 88L11 54Q14 46 4 49ZM24 24A7.5 7.5 0 1 1 39 24 7.5 7.5 0 1 1 24 24Z";
  const h =
    "M-3 100L31 16Q34 8 24 12L24 10Q42 4 51 0L26 61C48 29 72 30 63 54L49 88Q44 105 65 83L66 85C52 104 26 109 34 89L48 54C55 33 27 51 18 76L9 100Z";
  const t = "M3 37Q20 35 34 14L36 14 27 36H48L46 39H26L7 85Q1 110 31 80L32 82C14 105-17 110-7 84L11 39H2Z";
  const G =
    "M17 83C-3 77 11 36 44 36Q54 36 60 40Q76 27 76 37Q74 45 67 41L62 42C75 64 39 88 21 84C12 86 8 93 21 95L42 98C75 102 43 139 11 139C-20 139-28 118 1 110L3 111C-20 125 5 148 33 130C49 118 45 111 32 110L12 107C-8 104-3 90 17 83ZM44 38C30 38 12 82 29 82C44 82 62 38 44 38Z";
  const S =
    "M84 25C97 1 52-5 52 20C52 37 80 52 75 76C69 114 0 128 1 94C2 71 33 53 47 69L46 70C34 59 11 74 12 95C13 123 63 108 63 81C63 62 35 45 39 25C43 2 73-4 88 3Q94 6 101 0Q97 15 86 26Z";
  const f =
    "M-1 37L12 37C23 9 45-2 61 1C82 5 62 26 55 20Q68 3 55 3Q39 3 27 37H48L46 40H26L4 98C-14 146-64 147-55 126Q-52 118-44 117C-50 135-28 151-9 93L11 40H-2Z";
  const draw = (x, d) => g("translate(" + x + " 0)", path(d));
  const title =
    '<g color="' +
    ink +
    '" fill-rule="evenodd" stroke="' +
    ink +
    '" stroke-width="' +
    (moon ? 0.95 : 0) +
    '" stroke-linejoin="round">' +
    g(
      moon ? "translate(12 14) scale(1.24 1.18)" : "translate(26 10) scale(1.51 1.17) skewX(-4)",
      draw(0, N) + draw(122, i) + draw(153, G) + draw(217, h) + draw(291, t),
    ) +
    g(
      moon ? "translate(143 213) rotate(-16) scale(1.24 .91)" : "translate(36 141) scale(1.53 1.17) skewX(-4)",
      draw(0, S) +
        g(
          "translate(84 32) scale(1.08 .68)",
          path(
            h
              .replace("51 0", "49 10")
              .replace("24 10", "24 18")
              .replace("24 12", "24 20")
              .replace("31 16Q34 8", "28 24Q31 16"),
          ),
        ) +
        draw(169, i) +
        draw(206, f) +
        draw(259, t),
    ) +
    (moon ? star(65, 222, 18) + star(487, 68, 24) + star(453, 35, 8) : star(516, 176, 13) + star(112, 293, 10)) +
    "</g>";
  let seed = moon ? 38 : 96;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const line = (d, c, w = 1, o = 1) => path(d, "none", 'stroke="' + c + '" stroke-width="' + w + '" opacity="' + o + '"');
  const dot = (x, y, r, c) => '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + c + '"/>';
  const paint = (id, colors) =>
    '<linearGradient id="' +
    id +
    '" x1="0" y1="1" x2=".2" y2="0">' +
    colors.map((c, i) => '<stop offset="' + i / (colors.length - 1) + '" stop-color="' + c + '"/>').join("") +
    "</linearGradient>";
  const build = (part) => {
    const id = (moon ? "mg" : "lg") + part + "-";
    const use = (name, x, y, r = 0, s = 1, w = s) =>
      '<use href="#' +
      id +
      name +
      '" transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      r +
      ") scale(" +
      w +
      " " +
      s +
      ')"/>';
    const def = (name, body) => '<g id="' + id + name + '">' + body + "</g>";
    const wash = (name) => "url(#" + id + name + ")";
    // The veins follow individual arcs, branching from the throat toward the curled edge.
    const blade = (a, b, fill, c, l, count, spots = false) => {
      const arc = (u) => a.map((x, i) => n(x + (b[i] - x) * u));
      const curve = (u) => "M0 0C" + arc(u).join(" ");
      let ribs = "",
        flecks = "";
      for (let j = 1; j < count; j++) {
        const u = (j + rand() * 0.6) / count,
          v = arc(u);
        ribs += line(curve(u), j % 3 === 0 ? l : c, n(0.45 + rand() * 0.9), j % 3 === 0 ? 0.85 : 0.55);
        if (spots && j % 2 === 0) {
          for (let k = 0; k < 4; k++) {
            const t = 0.22 + rand() * 0.52,
              q = 1 - t;
            const p = (i) => n(3 * t * q * q * v[i] + 3 * t * t * q * v[i + 2] + t * t * t * v[i + 4]);
            const dx = n((v[4] - v[0]) * 0.014),
              dy = n((v[5] - v[1]) * 0.018);
            flecks += line("M" + p(0) + " " + p(1) + "l" + dx + " " + dy, c, n(rand() * 2.8 + 0.8), 0.83);
          }
        }
      }
      const d = curve(0) + "C" + [b[2], b[3], b[0], b[1], 0, 0].join(" ") + "Z";
      return (
        path(d, wash(fill)) +
        ribs +
        '<g stroke-linecap="round">' +
        flecks +
        "</g>" +
        line(d, l, 1.6) +
        line(curve(0.51), l, 2, 0.73)
      );
    };
    const petal = blade([-1, -90, -99, -174, 29, -217], [132, -128, 26, -85, 29, -217], "bloom", dark, lite, 41, !moon);
    const curl = blade([-35, -108, -137, -158, -33, -211], [123, -139, 8, -92, -33, -211], "bloom", dark, lite, 42, !moon);
    const foliage = blade([-37, -71, -17, -158, 65, -193], [36, -66, 53, -171, 65, -193], "foliage", vein, leaf, 20);
    const bud =
      blade([-71, -63, -2, -132, -21, -183], [61, -46, 14, -162, -21, -183], "bloom", dark, lite, 26) +
      line("M-11 -9Q-1 8 15 -6", stem, 6);
    const filaments = times(6, (j) => {
      const end = -123 - [13, 35, 26, 49, 30, 19][j],
        x = j % 2 ? 8 : -10;
      return g(
        "rotate(" + (-53 + j * 10) + ")",
        line("M0 15Q-5 -62 " + x + " " + end, deep, 7) +
          line("M0 15Q-5 -62 " + x + " " + end, lite, 3.5) +
          g(
            "translate(" + x + " " + end + ") rotate(" + (-30 + j * 9) + ")",
            path("M0-19C-10-20-11 18-1 19C9 20 12-18 0-19", gold, 'stroke="' + bg + '" stroke-width="3"') +
              line("M1 -16Q-4 0 1 13", deep, 2),
          ),
      );
    });
    const blossom =
      use("petal", 0, 0, -23, 0.82) +
      use("curl", 0, 0, -56, 0.8) +
      use("petal", 0, 0, 73, 0.95) +
      use("petal", 0, 0, 15, 1.05, -1.1) +
      filaments +
      use("curl", 0, 0, -116, 1.04, -1.08) +
      use("curl", 0, 0, 129, 0.89) +
      use("petal", 0, 0, 183, 0.37, 0.58);
    const cres = "M-38-147A152 152 0 1 0 142 54C36 146-114 10-38-147Z";
    const lunar = moon
      ? path(cres, wash("rock")) +
        '<clipPath id="' +
        id +
        'cut">' +
        path(cres) +
        '</clipPath><g clip-path="' +
        wash("cut") +
        '">' +
        times(145, (j) =>
          line("M-177 " + (j * 2.5 - 165) + "q60 -62 148 0t170 0", j % 2 ? (moon ? dark : stem) : ink, n(1 + rand()), 0.6),
        ) +
        times(90, (j) => {
          const x = n(rand() * 294 - 153),
            y = n(rand() * 305 - 153),
            r = n(rand() ** 3 * 12 + 1);
          return (
            dot(x, y, r, moon ? "#796da6" : "#b66b45") +
            line("M" + (x - r) + " " + y + "a" + r + " " + r + " 0 1 0 " + r * 2 + " 0", ink, 1.6)
          );
        }) +
        times(93, (j) => line("M-180 " + (j * 4 - 190) + "q90 80 180 50t178 -40", ink, n(0.5 + rand()), 0.66)) +
        "</g>" +
        line(cres, ink, 1.4)
      : "";
    const stars = times(part === "hero" ? 58 : 36, () =>
      dot(rand() * (part === "hero" ? 550 : 400), rand() * 380, rand() * 1.4 + 0.4, ink),
    );
    let art = "";
    if (part === "hero" && moon) {
      art =
        stars +
        star(67, 75, 16) +
        star(424, 48, 19) +
        star(513, 161, 10) +
        star(315, 108, 40, gold) +
        line("M191 390Q-7 254 86 93M195 390Q271 312 432 256M410 269Q352 204 419 130", stem, 4) +
        use("bud", 86, 95, 12, 0.45) +
        use("leaf", 64, 159, 32, 0.53) +
        use("leaf", 72, 240, -46, 0.52) +
        use("leaf", 190, 389, -58, 0.61, -0.61) +
        use("leaf", 196, 387, 66, 0.61) +
        use("leaf", 391, 190, 24, 0.7) +
        use("moon", 261, 166, -7, 1.06) +
        use("flower", 130, 281, -7, 0.6) +
        use("flower", 410, 244, 33, 0.61, -0.61) +
        use("leaf", 295, 314, 97, 0.7);
    } else if (part === "hero") {
      art =
        stars +
        star(163, 47, 13) +
        star(52, 168, 19) +
        star(498, 305, 14) +
        line("M160 164Q98 150 91 111", stem, 4) +
        use("bud", 91, 111, -44, 0.49) +
        line("M400 394Q437 290 475 97M398 393Q341 308 303 289M166 395Q139 381 100 349", stem, 5) +
        use("leaf", 454, 182, 35, 0.58) +
        use("leaf", 468, 111, -4, 0.51) +
        use("leaf", 426, 301, -6, 0.84) +
        use("leaf", 397, 390, 58, 0.78) +
        use("leaf", 393, 390, -93, 0.8, 0.8) +
        use("bud", 104, 354, -59, 0.49) +
        use("flower", 301, 256, 5, 1.09, 1.17);
    } else {
      art =
        path("M0 0H400V400H0Z", part === 1 ? dark : part === 2 ? vein : bg) +
        stars +
        (part === 1
          ? moon
            ? use("moon", 184, 193, 22, 1.13) + star(243, 131, 58) + star(298, 204, 13)
            : line("M190 403Q185 305 214 278", stem, 8) + use("leaf", 189, 358, -30, 0.96) + use("bud", 214, 278, 23, 1.14)
          : part === 2
            ? times(8, (j) => use("leaf", 200, 200, 45 * j, 0.96)) + use("flower", 200, 219, 30, 0.74)
            : (moon ? use("moon", 335, 83, -103, 0.42) : "") + use("flower", 169, 289, 19, 1.45));
    }
    return (
      "<defs>" +
      paint(id + "bloom", [deep, dark, med, lite, med]) +
      (moon ? paint(id + "rock", [dark, med, ink, ink]) : "") +
      paint(id + "foliage", [vein, stem, leaf]) +
      def("petal", petal) +
      def("curl", curl) +
      def("leaf", foliage) +
      def("bud", bud) +
      def("flower", blossom) +
      (moon ? def("moon", lunar) : "") +
      "</defs>" +
      art
    );
  };

  // A flared lily seen from the side, with three stamens above the open mouth.
  const lily = (c) =>
    path(
      "M47 73C25 70 36 37 0 35C24 22 35 36 42 49Q37 31 24 23C35 20 43 24 50 41Q58 20 76 23Q63 31 58 49C66 36 78 22 100 35C64 37 75 70 53 73V95H47Z",
      c,
    ) +
    path("M50 93Q48 73 77 67Q72 87 50 93M49 93Q26 88 23 67Q49 74 49 93", c) +
    line("M50 42V9M49 40L37 14M51 40L63 14", c, 4) +
    dot(50, 8, 4.7, c) +
    dot(36, 13, 4.7, c) +
    dot(64, 13, 4.7, c);
  const icon = (c) =>
    moon
      ? g("translate(47 51) scale(.29)", path("M-38-147A152 152 0 1 0 142 54C36 146-114 10-38-147Z", c)) +
        star(63, 37, 23, c) +
        star(85, 12, 6, c)
      : lily(c);
  return { title, hero: build("hero"), symbol: icon(ink), mono: icon("#000"), sets: [0, 1, 2].map(build) };
}

function transmission(isFM) {
  const tone = isFM ? "#181311" : "#d8ff13";
  const ground = isFM ? "#ff6013" : "#0c0c0d";
  const radiate = (n, c) =>
    rep(n, (i) => {
      const t = i / n,
        r = 11 + t * 149,
        phi = 3.08 * t - 1.62;
      const x = 6 + 78 * Math.cos(phi),
        y = 8 + 88 * Math.sin(phi);
      return `<ellipse cx="${x}" cy="${y}" rx="${r * 1.21}" ry="${r * 0.93}" stroke="${c}" stroke-width="${1 + 7 * t}" fill="none"/>`;
    });
  const fan = (c, j = 0) =>
    rep(
      19,
      (i) =>
        `<ellipse rx="${51 + i * 9.5}" ry="${32 + i * 5.8}" cx="${66 - 2 * i}" cy="${-41 + i * 4}" fill="none" stroke="${c}" stroke-width="${3 + i * 0.35}" transform="rotate(${-36 + j * 80 + i * 1.1})"/>`,
    );
  const coil = (c, n = 44, weight = 1.95, angle = 0) =>
    rep(n, (i) => {
      const theta = (i * 2 * Math.PI) / n;
      const x = 156 * Math.cos(theta),
        y = 73 * Math.sin(theta);
      return `<ellipse cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" rx="101" ry="69" transform="rotate(${Math.round((180 * theta) / Math.PI) + angle} ${x.toFixed(2)} ${y.toFixed(2)})" fill="none" stroke="${c}" stroke-width="${weight}"/>`;
    });
  const corner = (c) => line("M12 48V12H48 M512 12H548V48 M548 346V382H512 M48 382H12V346", c, 2);
  const hero = isFM
    ? group(fan(tone), "translate(258 192) rotate(-12) scale(1.01 .96)")
    : corner(tone) +
      group(coil(tone), "translate(280 197) rotate(-16) scale(1.04)") +
      line("M0 221H51 M25 196V246 M509 174H560 M535 149V199", tone, 1.75);
  const brand = (c) =>
    isFM
      ? group(
          rep(
            4,
            (i) =>
              `<ellipse cx="${51 - i * 3}" cy="${49 + 2 * i}" rx="${14 + 9 * i}" ry="${10 + 7 * i}" stroke="${c}" stroke-width="5" fill="none"/>`,
          ),
          "rotate(-32 50 50)",
        )
      : group(
          rep(3, (i) => path(`M${i * 27 + 13} 15h19l-22 70h-19Z`, c)),
          "translate(11 0)",
        );
  const condensed = {
    N: "M0 0H29L49 76V0H76V144H47L27 69V144H0Z",
    I: "M0 0H30V144H0Z",
    G: "M77 53H47V35Q47 25 39 25T31 35V109Q31 119 39 119T47 109V89H38V64H77V144H59L56 132Q51 146 33 146Q0 146 0 109V36Q0 -2 39 -2T77 36Z",
    H: "M0 0H30V58H46V0H76V144H46V86H30V144H0Z",
    T: "M0 0H76V28H53V144H23V28H0Z",
    S: "M74 49H45V33Q45 24 38 24T31 33Q31 45 49 59Q76 80 76 107Q76 146 38 146Q0 146 0 107V93H30V110Q30 120 38 120T46 110Q46 98 26 82Q1 61 1 36Q1 -2 38 -2Q74 -2 74 36Z",
    F: "M0 0H72V28H30V60H64V87H30V144H0Z",
  };
  function words(word, y) {
    let x = 0;
    const row = [...word]
      .map((ch) => {
        const pos = x;
        x += (ch === "I" ? 30 : 76) + 5;
        return at(pos, 0, 1, path(condensed[ch], tone));
      })
      .join("");
    return isFM ? at(6, y, 536 / (x - 5), row, 1) : group(row, `translate(68 ${y}) skewX(-21) scale(${473 / (x - 5)} 1)`);
  }
  const title = words("NIGHT", 6) + words("SHIFT", 160);
  const sets = Array.from(
    { length: 3 },
    (_, j) =>
      fill(400, 400, ground) +
      (isFM
        ? group(
            j === 2 ? radiate(21, tone) : fan(tone, j),
            `translate(200 200) scale(${j ? 0.92 : 1.34}) rotate(${j * 47})`,
          )
        : group(coil(tone, 33, 2.7, 18 * j), `translate(200 200) rotate(${35 * j - 26}) scale(.8)`)),
  );
  return {
    title,
    hero,
    symbol: brand(tone),
    mono: isFM
      ? brand("black")
      : rep(
          2,
          (i) =>
            `<ellipse cx="50" cy="50" rx="55" ry="23" transform="rotate(${-31 + 62 * i} 50 50)" stroke="black" stroke-width="6" fill="none"/>`,
        ),
    sets,
  };
}

function wax() {
  const red = "#c52916",
    ink = "#201711",
    paper = "#ffeacd";
  const path = (d, f = ink, s = "none", w = 0) =>
    `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const line = (d, w = 3, c = ink) => path(d, "none", c, w);
  const cut = (d, f = paper, w = 4.5) => path(d, f, ink, w);
  const g = (x, y, r, k, a) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${a}</g>`;
  const ring = (x, y, r, f = ink, s = "none", w = 0) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
  const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
  const glyphs = {
    N: "M2 87 C5 69 28 43 13 26 C3 14 11 1 33 0 C63 -2 51 37 70 45 C80 49 79 29 70 16 C61 2 81 -1 94 1 C113 4 84 27 96 63 C105 88 88 101 73 99 C45 97 56 65 40 50 C30 40 44 74 37 85 C31 96 -1 109 2 87Z",
    I: "M4 90 C23 66 25 43 8 24 C-10 4 30 0 70 0 C121 0 84 20 82 40 C78 65 121 81 82 93 C59 100 -5 104 4 90Z",
    G: "M62 0 C114 -4 102 35 73 33 C56 32 79 11 60 19 C40 27 24 75 48 72 C58 71 73 55 57 60 C43 64 50 41 75 38 C101 35 104 46 95 69 C85 94 62 101 36 100 C-15 97 -7 10 62 0Z",
    H: "M2 84 C12 64 19 39 6 20 C-3 6 9 0 31 0 C61 0 31 34 51 34 C72 34 39 1 78 0 C120 -1 88 19 88 41 C88 64 119 99 74 100 C41 100 74 54 51 54 C28 54 71 94 27 99 C12 101 -4 100 2 84Z",
    T: "M3 33 C1 11 9 0 26 0 L73 0 C108 0 106 54 84 48 C73 45 77 25 68 25 C53 25 73 62 77 77 C83 101 62 100 42 100 C11 100 11 85 26 64 C41 45 43 17 32 25 C24 31 26 44 13 44 C8 44 4 40 3 33Z",
    S: "M71 0 C116 0 98 31 79 30 C63 29 82 14 66 17 C54 19 47 32 64 34 C125 38 97 100 37 100 C-18 100 0 52 31 54 C54 55 28 75 45 74 C61 73 70 55 42 52 C-11 47 20 0 71 0Z",
    F: "M3 87 C14 56 20 46 7 18 C-1 1 11 0 31 0 L86 0 C108 0 99 36 89 32 C80 29 80 18 61 18 C43 18 41 46 55 39 C93 19 97 78 69 65 C44 53 49 67 56 82 C65 101 38 100 22 100 C5 100 -1 98 3 87Z",
  };
  function row(word, widths, bottom) {
    let start = 1;
    return Array.from(word, (letter, i) => {
      const d = glyphs[letter].replace(/(-?\d+) (-?\d+)/g, (_, a, b) => {
        const x = start + (widths[i] * a) / 100;
        const bend = ((x - 395) / 395) ** 2;
        const y = bottom
          ? 134 + 51 * bend + ((120 + 11 * bend + Math.max(x - 405, 0) * 0.15) * b) / 100
          : 3 + 55 * bend + ((125 - 3 * bend) * b) / 100;
        return x.toFixed(1) + " " + y.toFixed(1);
      });
      start += widths[i] + 2;
      return path(d, red);
    }).join("");
  }
  const title = row("NIGHT", [153, 56, 106, 113, 109], false) + row("SHIFT", [145, 119, 57, 96, 120], true);
  const star = (x, y, k, c = red) =>
    g(x, y, 0, k, path("M0 -39 L4 -9 23 -25 9 -4 33 0 9 4 23 25 4 9 0 39 -4 9 -23 25 -9 4 -33 0 -9 -4 -23 -25 -4 -9Z", c));
  const notes = (x, y, k, r) =>
    g(
      x,
      y,
      r,
      k,
      path(
        "M0 0 L3 -42 36 -50 33 -9 C33 3 14 6 14 -3 C14 -9 22 -15 29 -13 L31 -38 7 -33 5 -2 C3 10 -14 14 -14 5 C-14 -1 -6 -5 0 -4Z",
      ),
    );
  const face =
    path(
      "M-72 -10 C-81 -26 -83 -63 -78 -72 Q-74 -80 -36 -53 Q-6 -63 22 -54 Q59 -81 63 -75 Q70 -67 70 -31 C103 10 69 66 -2 57 Q-33 58 -67 34 L-81 31 -72 21 -92 15 -77 5 -94 -4Z",
    ) +
    path("M-70 -59 Q-69 -45 -63 -31 L-47 -46Z M39 -48 L56 -61 59 -37Z", paper) +
    path("M-29 -16 C-26 -41 2 -44 14 -15 C-5 -26 -17 -26 -29 -16Z M31 -15 C34 -39 55 -44 60 -21 Q47 -32 31 -15Z", paper) +
    line("M-17 -42 Q-11 -46 -4 -43 M39 -43 Q45 -48 50 -45", 2.7, paper) +
    path("M-10 10 C-14 -6 9 -13 29 -5 C42 -16 65 -12 65 4 C65 13 58 18 53 20 C47 47 13 42 8 26 Q-10 23 -10 10Z", paper) +
    path("M18 1 Q16 -4 29 -2 Q43 -6 41 -1 Q38 6 32 8 C46 3 49 28 36 31 C24 33 21 15 27 8 Q21 7 18 1Z") +
    path("M28 19 Q32 13 40 17 C43 31 28 31 28 19Z", red) +
    line("M14 9 Q27 17 30 6 Q39 14 48 6", 2.8) +
    path(
      "M-3 2 Q-43 -17 -119 -1 Q-69 -22 -3 -2Z M-3 10 Q-58 2 -123 25 Q-77 -3 -3 6Z M56 -1 Q89 -11 126 -3 Q97 -5 56 2Z M57 6 Q90 3 125 24 Q94 11 57 9Z",
    ) +
    path(
      "M-9 0 Q-40 -13 -66 -9 Q-35 -16 -8 -4Z M-9 10 Q-37 4 -72 12 Q-48 1 -8 6Z M64 -1 L82 -5 82 -2 64 2Z M64 6 L82 6 82 9 64 9Z",
      paper,
    );
  const head = g(305, 95, -12, 1.04, face);
  const lp =
    ring(0, 0, 79, ink, paper, 4) +
    ring(0, 0, 73, "none", paper, 0.8) +
    ring(0, 0, 26, red) +
    ring(0, 0, 4.4) +
    rep(9, (i) => {
      const r = 33 + 4.5 * i;
      return g(
        0,
        0,
        i * 0.85,
        1,
        path(
          `M0 -${r} Q${r * 0.91} -${r * 0.78} ${r} 0 Q${r * 0.81} -${r * 0.72} 0 -${r}Z M0 ${r} Q-${r * 0.91} ${r * 0.78} -${r} 0 Q-${r * 0.81} ${r * 0.75} 0 ${r}Z`,
          paper,
        ),
      );
    }) +
    ring(0, 0, 30, "none", paper, 0.9);
  const shoe =
    cut("M-61 6 Q-67 -33 -48 -44 L-9 -42 Q-7 -21 21 -23 Q69 -26 71 11 L68 20 Q19 31 -58 24Z", red) +
    cut("M-54 -38 Q-66 -40 -59 -50 Q-56 -55 -45 -53 L-15 -50 Q2 -51 -4 -39 L-8 -35 Q-27 -40 -54 -38Z", red) +
    line("M-53 -40 Q-33 -42 -12 -37", 3, paper) +
    cut("M18 8 C24 -26 52 -35 68 0 L70 9Z") +
    cut("M-62 4 Q41 12 70 0 Q75 6 72 18 Q44 32 -63 22Z") +
    line("M-56 15 Q41 21 66 11", 1.8) +
    rep(3, (i) =>
      g(
        -20 + 13 * i,
        -26 + 5 * i,
        12 - 12 * i,
        1,
        ring(0, 0, 5.2) + cut("M-3 0 Q-2 -14 10 -14 L15 -10 Q6 -7 4 1 Q1 4 -3 0Z", paper, 2.1),
      ),
    ) +
    ring(-42, -15, 10, paper, ink, 2) +
    star(-42, -15, 0.23, red);
  const tread =
    cut("M-63 15 C-68 6 45 5 71 4 Q79 26 52 30 L-39 29 Q-63 26 -63 15Z") +
    rep(10, (i) => g(-50 + i * 11, 8, -3, 1, path("M0 0 L8 9 2 17 9 17 14 9 7 0Z")));
  const tail =
    path(
      "M225 228 C177 284 113 235 139 177 C154 143 126 130 110 155 C91 186 58 152 91 123 C128 89 194 122 165 187 C147 225 174 249 213 212Z",
    ) + line("M85 119 Q108 94 137 103 M127 217 Q123 209 125 193", 2.7);
  const stride = line("M264 242 Q234 292 145 312 M273 245 Q327 248 390 327", 42);
  const torso =
    path("M273 112 C253 137 189 161 200 221 C215 304 333 283 333 196 Q334 137 310 118Z") +
    line("M301 147 Q374 152 411 204", 30);
  const fist = g(
    419,
    209,
    -18,
    1,
    cut("M-22 -4 Q-33 23 -9 24 Q3 32 18 22 C45 9 16 -26 0 -19 Q-11 -12 -22 -4Z") +
      line("M-13 10 Q-8 16 -14 22 M2 7 Q10 19 1 26 M16 3 Q22 11 17 22", 3.4),
  );
  const arm =
    path("M259 125 C220 109 153 159 175 215 L208 202 Q201 167 227 149Z") +
    cut(
      "M177 204 Q187 190 203 194 C219 187 238 204 230 217 Q224 224 215 215 Q233 225 215 234 Q201 245 184 233 Q168 224 177 204Z",
    ) +
    line("M206 207 Q216 211 220 220 M205 220 Q207 228 217 233 M192 224 Q195 236 203 238", 3.2);
  const shadow = rep(9, (i) => line(`M${54 + ((i * 31) % 83)} ${374 + i * 1.5} q155 -6 ${414 - ((i * 47) % 79)} -3`, 1.9));
  const hero =
    star(497, 65, 1.05) +
    star(50, 193, 0.56) +
    star(505, 185, 0.76) +
    star(179, 61, 0.48) +
    notes(63, 248, 0.98, -10) +
    notes(434, 147, 0.94, 8) +
    shadow +
    tail +
    stride +
    torso +
    fist +
    g(257, 207, 1, 1, lp) +
    arm +
    head +
    g(135, 331, 30, 1.04, shoe) +
    g(423, 316, -37, 1.2, shoe + tread) +
    line("M52 272 L77 281 M44 288 L66 295 M469 252 Q491 255 503 278 M486 249 L501 258", 3);
  const symbol = g(49, 58, -10, 0.394, face);
  const mono =
    ring(38, 37, 34, "black") +
    ring(38, 37, 14, "white") +
    ring(38, 37, 4, "black") +
    g(61, 67, -24, 0.58, shoe.replaceAll(paper, "white").replaceAll(ink, "black"));
  const sets = [
    `<rect width="400" height="400" fill="${red}"/>` + star(200, 200, 5, paper) + g(205, 225, -12, 1.46, face),
    `<rect width="400" height="400" fill="${ink}"/>` + star(200, 200, 5, red) + g(200, 197, -9, 1.9, lp),
    `<rect width="400" height="400" fill="${paper}"/>` +
      rep(7, (i) => line(`M0 ${80 + i * 42} Q165 ${150 + i * 42} 400 ${25 + i * 42}`, 4)) +
      g(201, 239, -27, 2.5, shoe + tread) +
      star(62, 109, 1.1) +
      star(314, 285, 1.8),
  ];
  return { title, hero, symbol, mono, sets };
}

const editions = [
  ["catnap", "Catnap", sun, ink, () => firstRun(0)],
  ["signal", "Signal", red, ink, () => firstRun(1)],
  ["moonpool", "Moonpool", night, peach, () => firstRun(2)],
  ["lunar-garden", "Lunar Garden", "#33101f", "#ffead4", () => gardens("lunar-garden")],
  ["relay-radio", "Relay Radio", "#ff6013", "#181311", () => transmission(true)],
  ["hot-wax", "Hot Wax", "#ffeacd", "#c52916", () => wax()],
  ["relay", "Relay", "#0c0c0d", "#d8ff13", () => transmission(false)],
  ["moon-garden", "Moon Garden", "#15122f", "#fff2de", () => gardens("moon-garden")],
];

function poster(key, name, bg, fg, title, hero) {
  const artist = caps(300, 45, 22, name.toUpperCase() + " PRESENTS", fg, 3);
  const footer = (c) =>
    caps(27, 768, 27, "SAT 16 OCT", c, 0.1, "start") +
    caps(573, 768, 27, "DOORS 8 PM", c, 0.1, "end") +
    caps(300, 812, 24, "THE FOUNDRY  /  BRISTOL", c, 1.6);
  const base = fill(600, 840, bg);
  if (key === "catnap")
    return (
      base +
      artist +
      spark(82, 37, 0.55, ink) +
      spark(518, 37, 0.55, ink) +
      at(32, 65, 1.035, chunky()) +
      at(33, 382, 1.01, recordCat(), 0.883) +
      line("M35 718H565", ink, 2) +
      footer(ink)
    );
  if (key === "signal")
    return (
      base +
      fill(600, 61, ink) +
      caps(300, 39, 25, "SIGNAL PRESENTS", bg, 3) +
      rep(6, (i) => fill(6 + i * 2, 61, bg, i * 24)) +
      rep(6, (i) => fill(6 + i * 2, 61, bg, 594 - i * 26)) +
      at(30, 83, 1.055, signalType(), 1.06) +
      at(14, 393, 1.1, blast(), 0.86) +
      fill(600, 125, ink, 0, 715) +
      footer(bg)
    );
  if (key === "moonpool")
    return (
      base +
      artist +
      at(10, 85, 1.105, moonType(), 0.96) +
      at(0, 392, 600 / 520, sea(), 0.88) +
      footer(fg) +
      spark(300, 755, 0.62, fg)
    );
  return base + artist + at(37, 65, 0.96, title) + at(54, 354, 0.88, hero) + line("M27 725H573", fg, 2) + footer(fg);
}

// Leave the long Catnap rule and the outer antenna rings clear of the trim.
const plateBounds = {
  catnap: [-69, 0, 238, 96],
  signal: [14, -1, 73, 102],
  moonpool: [-24, 0, 148, 96],
  "lunar-garden": [-3, 0, 106, 99],
  "moon-garden": [-1, 1, 96, 98],
  "relay-radio": [1, 18, 90, 79],
  "hot-wax": [0, -1, 111, 102],
  relay: [-5, 9, 110, 82],
};

function ticketPlate(key, mono) {
  const [x, y, w, h] = plateBounds[key];
  // Paper details become transparent knockouts on any stock.
  const negative = mono.replace(/#[\da-f]{6}/gi, "#000").replace(/#fff|white|black|#000/g, (c) =>
    c === "white" || c === "#fff" ? "black" : "white",
  );
  // Distinct IDs when the marks share one HTML document. Keep the quiz answer out of the ID.
  const plate = "night-ink-" + editions.findIndex(([id]) => id === key);
  const art =
    `<mask id="${plate}" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">${negative}</mask>` +
    `<g mask="url(#${plate})">${fill(w, h, "black", x, y)}</g>`;
  return { art, x, y, w, h };
}

// Build the same files for the guides, gallery, downloadable templates and ticket editor.
export function nightArt() {
  const files = new Map();
  const starry = rep(74, (j) => circle(rnd(j + 20) * 1200, rnd(j + 45) * 550, 0.2 + rnd(j * 6) * 1.3, peach));
  files.set("grain.svg", svg(250, 250, "Paper", "", 0.7));
  files.set(
    "sky.svg",
    svg(
      1200,
      550,
      "Sky",
      starry + spark(552, 82, 0.42, peach) + spark(72, 457, 0.55, peach) + spark(1106, 104, 0.62, peach),
    ),
  );
  files.set("star.svg", svg(50, 60, "Star", spark(25, 30, 0.95, ink)));
  for (const [key, name, bg, fg, create] of editions) {
    const { title, hero, symbol, mono, sets } = create();
    const save = (part, w, h, art, noise = 0) =>
      files.set(key + "-" + part + ".svg", svg(w, h, name + " · " + part, art, noise));
    save("title", 548, 310, title);
    save("hero", 560, 394, hero);
    save("symbol", 100, 100, symbol);
    sets.forEach((set, j) => save("set" + j, 400, 400, set));
    save("poster", 600, 840, poster(key, name, bg, fg, title, hero), 0.21);
    const face =
      fill(688, 271, bg) +
      caps(34, 44, 21, name.toUpperCase() + " PRESENTS", fg, 2, "start") +
      at(26, 71, 0.555, title) +
      at(365, 32, 0.53, hero);
    const venue =
      txt(34, 336, 46, "The Foundry, Bristol", ink, 600, "start", -1) +
      txt(34, 387, 37, "Sat 16 Oct 2027", ink) +
      entry(420);
    const side =
      group(barcode(0, 0, 376, 81) + caps(188, 112, 19, "NS   1610   B   E12", ink, 2), "translate(819 79) rotate(90)") +
      caps(764, 50, 23, "SAMPLE", ink, 1.5) +
      circle(764, 498, 38, bg) +
      at(735, 469, 0.58, symbol);
    save("admit", 840, 550, cut("admit", 550, 688, face + venue + side), 0.13);
    const { art, x, y, w, h } = ticketPlate(key, mono);
    save("mono", w, h, at(-x, -y, 1, art));
    const mark = at(34, 23, 0.358, title) + at(103, 136, 0.56, art);
    const host = caps(270, 53, 27, name.toUpperCase(), "black", 1, "start");
    const info =
      txt(270, 110, 40, "The Foundry, Bristol", "#000", 600, "start", -1.3) + txt(270, 158, 34, "Sat 16 Oct 2027", "#000");
    const tear =
      group(barcode(0, 0, 218, 79) + caps(109, 111, 21, "NS 1610", "black", 2), "translate(819 81) rotate(90)") +
      caps(764, 52, 24, "SAMPLE", "black", 0);
    // All paper cutouts use white. Convert every colored plate, including nested shoe details, to black.
    const reprint = (label) =>
      cut("reprint", 322, 688, mark + label + info + entry(193) + tear).replace(/#[\da-f]{6}/gi, "#000");
    save("stub", 840, 322, reprint(host));
    if (["catnap", "signal", "moonpool"].includes(key)) {
      files.set(
        key + "-blind.svg",
        svg(840, 322, "Night Shift · one-ink ticket", reprint(fill(183, 26, "black", 270, 30))),
      );
    }
  }

  return files;
}
