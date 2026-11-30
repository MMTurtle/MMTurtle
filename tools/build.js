// Generates the profile graphics for github.com/MMTurtle (light + dark variants).
// All text is converted to vector paths so it renders identically everywhere.
const fs = require('fs');
const path = require('path');
const opentype = require('opentype.js');
const si = require('simple-icons');

const OUT = process.argv[2] || path.join(__dirname, '..', 'assets');
fs.mkdirSync(OUT, { recursive: true });

const loadFont = (rel) => {
  const b = fs.readFileSync(path.join(__dirname, 'node_modules/@fontsource', rel));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const SG7 = loadFont('space-grotesk/files/space-grotesk-latin-700-normal.woff');
const SG5 = loadFont('space-grotesk/files/space-grotesk-latin-500-normal.woff');
const JM5 = loadFont('jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff');
const JM7 = loadFont('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff');

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

// ---------- text -> path ----------
function layout(font, str, size, ls = 0) {
  const pos = [];
  font.forEachGlyph(str, 0, 0, size, { kerning: true, features: { liga: false, rlig: false } }, (g, gx) => {
    pos.push({ g, x: gx, adv: (g.advanceWidth * size) / font.unitsPerEm });
  });
  // apply letter spacing ourselves (no trailing space after the last glyph)
  pos.forEach((p, i) => (p.x += i * ls));
  const last = pos[pos.length - 1];
  return { pos, width: last ? last.x + last.adv : 0 };
}
const measure = (font, str, size, ls = 0) => layout(font, str, size, ls).width;

// opentype.js's own toPathData can emit NaN for values with float noise, so serialise here.
function pathData(p, dp) {
  const k = 10 ** dp;
  const f = (v) => String(Math.round(v * k) / k);
  const pair = (x, y) => `${f(x)} ${f(y)}`;
  return p.commands
    .map((c) => {
      switch (c.type) {
        case 'M': return 'M' + pair(c.x, c.y);
        case 'L': return 'L' + pair(c.x, c.y);
        case 'Q': return 'Q' + pair(c.x1, c.y1) + ' ' + pair(c.x, c.y);
        case 'C': return 'C' + pair(c.x1, c.y1) + ' ' + pair(c.x2, c.y2) + ' ' + pair(c.x, c.y);
        case 'Z': return 'Z';
        default: throw new Error('unknown path command ' + c.type);
      }
    })
    .join('');
}

// Each unique glyph is stored once per SVG (in font units) and placed with <use>,
// which keeps the files small. beginGlyphs() starts a new SVG, glyphDefs() emits the symbols.
let GLY = null;
const fontId = new Map();
const beginGlyphs = () => (GLY = new Map());
function glyphRef(font, g) {
  if (!fontId.has(font)) fontId.set(font, 'abcdefgh'[fontId.size]);
  const id = fontId.get(font) + g.index;
  if (!GLY.has(id)) GLY.set(id, pathData(g.getPath(0, 0, font.unitsPerEm), 0));
  return id;
}
const glyphDefs = () => [...GLY].filter(([, d]) => d).map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('');

function text(font, str, x, y, size, o = {}) {
  const { pos, width } = layout(font, str, size, o.ls || 0);
  const x0 = o.anchor === 'middle' ? x - width / 2 : o.anchor === 'end' ? x - width : x;
  const attrs = `${o.cls ? ` class="${o.cls}"` : ''}${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.extra || ''}`;
  if (o.raw) {
    // plain path (needed when the fill is a userSpaceOnUse pattern)
    const d = pos.map((p) => pathData(p.g.getPath(x0 + p.x, y, size), 1)).join('');
    return { svg: `<path d="${d}" fill="${o.fill}"${attrs}/>`, width, x0 };
  }
  const s = r2(size / font.unitsPerEm * 1e3) / 1e3;
  const glyphs = pos.map((p, i) => {
    const empty = !p.g.path || p.g.getPath(0, 0, 10).commands.length === 0;
    const gx = x0 + p.x;
    return {
      ch: str[i], x: gx, w: p.adv, empty,
      use: empty ? '' : `<use href="#${glyphRef(font, p.g)}" transform="translate(${r2(gx)} ${r2(y)})scale(${s})"`,
    };
  });
  const uses = glyphs.filter((g) => !g.empty).map((g) => g.use + '/>').join('');
  return { svg: `<g fill="${o.fill}"${attrs}>${uses}</g>`, width, x0, glyphs };
}

function wrap(font, str, size, maxW, ls = 0) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (measure(font, t, size, ls) > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------- themes ----------
const THEMES = {
  dark: {
    name: 'dark',
    bg0: '#0a1628', bg1: '#0e2342',
    gridMinor: 'rgba(125,180,255,0.055)', gridMajor: 'rgba(125,180,255,0.11)',
    frame: 'rgba(121,184,255,0.35)',
    line: '#79b8ff', lineSoft: 'rgba(121,184,255,0.45)', lineFaint: 'rgba(121,184,255,0.22)',
    ink: '#eaf2ff', inkDim: '#93aacb',
    accent: '#ff5a5f', accentText: '#ff7b7f',
    panel: 'rgba(16,40,72,0.85)', panelStroke: 'rgba(121,184,255,0.28)',
    gearFill: 'rgba(121,184,255,0.07)',
    layerLine: 'rgba(10,22,40,0.30)',
    brass: '#e5b453', heater: '#ff5a5f', heaterDark: '#c53030', fins: '#9fb3cc',
    device: '#141b2b', deviceStroke: 'rgba(121,184,255,0.35)',
    ctaFill: '#79b8ff', ctaText: '#0a1628',
  },
  light: {
    name: 'light',
    bg0: '#fbfcfe', bg1: '#eef3fb',
    gridMinor: 'rgba(29,78,216,0.05)', gridMajor: 'rgba(29,78,216,0.095)',
    frame: 'rgba(29,78,216,0.28)',
    line: '#1d4ed8', lineSoft: 'rgba(29,78,216,0.42)', lineFaint: 'rgba(29,78,216,0.2)',
    ink: '#0b1730', inkDim: '#4b5c78',
    accent: '#e5484d', accentText: '#c62a2f',
    panel: 'rgba(255,255,255,0.9)', panelStroke: 'rgba(29,78,216,0.22)',
    gearFill: 'rgba(29,78,216,0.045)',
    layerLine: 'rgba(255,255,255,0.20)',
    brass: '#c99a2e', heater: '#e5484d', heaterDark: '#b42318', fins: '#64748b',
    device: '#1a2233', deviceStroke: 'rgba(29,78,216,0.25)',
    ctaFill: '#1d4ed8', ctaText: '#ffffff',
  },
};

// ---------- shared pieces ----------
const svgOpen = (W, H, title, desc) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">` +
  `<title id="t">${title}</title><desc id="d">${desc}</desc>`;

const baseDefs = (T) => `
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.bg0}"/><stop offset="1" stop-color="${T.bg1}"/></linearGradient>
<pattern id="gm" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="${T.gridMinor}"/></pattern>
<pattern id="gM" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="${T.gridMajor}"/></pattern>`;

const sheet = (T, W, H) =>
  `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#bg)"/>` +
  `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#gm)"/>` +
  `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="url(#gM)"/>` +
  `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="16" fill="none" stroke="${T.frame}" stroke-width="1.5"/>`;

function cropMarks(T, x, y, w, h, s = 10) {
  const c = [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]];
  return c
    .map(([cx, cy, dx, dy]) => `<path d="M${cx} ${cy + dy * s}V${cy}H${cx + dx * s}" fill="none" stroke="${T.lineSoft}" stroke-width="1.5"/>`)
    .join('');
}

const reducedMotion = `@media (prefers-reduced-motion: reduce){*{animation:none!important}}`;

function arrowHead(x, y, dir, fill, len = 9, half = 3.2) {
  // dir: +1 points right, -1 points left (horizontal), 'u'/'d' vertical
  if (dir === 1 || dir === -1)
    return `<path d="M${x} ${y}L${x - dir * len} ${y - half}L${x - dir * len} ${y + half}Z" fill="${fill}"/>`;
  const s = dir === 'd' ? 1 : -1;
  return `<path d="M${x} ${y}L${x - half} ${y - s * len}L${x + half} ${y - s * len}Z" fill="${fill}"/>`;
}

// horizontal dimension line with centred label (label drawn in a gap)
function hDim(T, x0, x1, y, label, o = {}) {
  const lab = text(JM5, label, (x0 + x1) / 2, y + 4, o.size || 12, { fill: o.labelFill || T.inkDim, anchor: 'middle', ls: o.ls ?? 1.5 });
  const gap = lab.width / 2 + 12;
  const mid = (x0 + x1) / 2;
  const ext = o.ext || [y - 8, y + 18];
  const cls = o.cls ? ` class="${o.cls}"` : '';
  return (
    `<g${o.groupCls ? ` class="${o.groupCls}"` : ''}>` +
    `<path d="M${x0} ${ext[0]}V${ext[1]}M${x1} ${ext[0]}V${ext[1]}" stroke="${T.lineSoft}" stroke-width="1"/>` +
    `<path${cls} pathLength="1" d="M${r1(mid - gap)} ${y}H${x0 + 1}" stroke="${T.line}" stroke-width="1.2" fill="none"/>` +
    `<path${cls} pathLength="1" d="M${r1(mid + gap)} ${y}H${x1 - 1}" stroke="${T.line}" stroke-width="1.2" fill="none"/>` +
    `<g${o.headCls ? ` class="${o.headCls}"` : ''}>${arrowHead(x0, y, -1, T.line)}${arrowHead(x1, y, 1, T.line)}</g>` +
    `<g${o.labelCls ? ` class="${o.labelCls}"` : ''}>${lab.svg}</g></g>`
  );
}

// ---------- gears ----------
function gearPath(z, m) {
  const rp = (m * z) / 2, ro = rp + m, rr = rp - 1.25 * m;
  const p = (2 * Math.PI) / z;
  const P = (r, t) => `${r2(r * Math.cos(t))} ${r2(r * Math.sin(t))}`;
  let d = '';
  for (let i = 0; i < z; i++) {
    const a = i * p;
    d += i === 0 ? `M${P(rr, a - p * 0.3)}` : `A${r2(rr)} ${r2(rr)} 0 0 1 ${P(rr, a - p * 0.3)}`;
    d += `L${P(ro, a - p * 0.14)}A${r2(ro)} ${r2(ro)} 0 0 1 ${P(ro, a + p * 0.14)}L${P(rr, a + p * 0.3)}`;
  }
  d += `A${r2(rr)} ${r2(rr)} 0 0 1 ${P(rr, -p * 0.3)}Z`;
  return { d, rp, ro, rr };
}

function gear(T, { cx, cy, z, m, phase, cls, holes = 0, holeR = 0, holeAt = 0, hub, bore, ext }) {
  const g = gearPath(z, m);
  let inner = `<path d="${g.d}" fill="${T.gearFill}" stroke="${T.line}" stroke-width="1.6" stroke-linejoin="round"/>`;
  inner += `<circle r="${hub}" fill="none" stroke="${T.line}" stroke-width="1.3"/>`;
  inner += `<circle r="${bore}" fill="none" stroke="${T.line}" stroke-width="1.3"/>`;
  inner += `<rect x="${-2.2}" y="${-bore - 2.6}" width="4.4" height="4" fill="${T.line}"/>`; // keyway
  for (let i = 0; i < holes; i++) {
    const t = (i / holes) * 2 * Math.PI;
    inner += `<circle cx="${r2(holeAt * Math.cos(t))}" cy="${r2(holeAt * Math.sin(t))}" r="${holeR}" fill="none" stroke="${T.line}" stroke-width="1.2"/>`;
  }
  const L = g.ro + ext;
  const centre =
    `<path d="M${-L} 0H${L}M0 ${-L}V${L}" stroke="${T.lineSoft}" stroke-width="1" stroke-dasharray="14 4 3 4"/>` +
    `<circle r="${g.rp}" fill="none" stroke="${T.lineSoft}" stroke-width="1" stroke-dasharray="14 4 3 4"/>`;
  return {
    svg: `<g transform="translate(${r2(cx)} ${r2(cy)})">${centre}<g class="${cls}"><g transform="rotate(${r2(phase)})">${inner}</g></g></g>`,
    ...g,
  };
}

// ======================================================================
// HEADER
// ======================================================================
function header(T) {
  beginGlyphs();
  const W = 1200, H = 360;
  const IX = 28, IY = 28, IW = W - 56, IH = H - 56; // inner frame
  let s = '';

  // zone band labels
  let zones = '';
  for (let k = 0; k < 6; k++) {
    const cx = IX + ((k + 0.5) * IW) / 6;
    zones += text(JM5, String(k + 1), cx, 18.5, 10, { fill: T.inkDim, anchor: 'middle' }).svg;
    zones += text(JM5, String(6 - k), cx, H - 10.5, 10, { fill: T.inkDim, anchor: 'middle' }).svg;
    if (k > 0) {
      const x = r1(IX + (k * IW) / 6);
      zones += `<path d="M${x} ${IY}V${IY - 9}M${x} ${IY + IH}V${IY + IH + 9}" stroke="${T.lineSoft}"/>`;
    }
  }
  ['A', 'B', 'C'].forEach((L, k) => {
    const cy = IY + ((k + 0.5) * IH) / 3 + 3.6;
    zones += text(JM5, L, 14.5, cy, 10, { fill: T.inkDim, anchor: 'middle' }).svg;
    zones += text(JM5, ['C', 'B', 'A'][k], W - 14.5, cy, 10, { fill: T.inkDim, anchor: 'middle' }).svg;
    if (k > 0) {
      const y = r1(IY + (k * IH) / 3);
      zones += `<path d="M${IX} ${y}H${IX - 9}M${IX + IW} ${y}H${IX + IW + 9}" stroke="${T.lineSoft}"/>`;
    }
  });

  // ---- name, printed layer by layer ----
  const NX = 70, NB = 206, NS = 100;
  const name = text(SG7, 'MITHIL MALI', NX, NB, NS, { fill: T.ink, ls: 1, raw: true });
  const bb = SG7.getPath('MITHIL MALI', NX, NB, NS).getBoundingBox();
  const top = Math.floor(bb.y1) - 1, bot = Math.ceil(bb.y2) + 1, nh = bot - top;
  const nx0 = r1(name.x0), nx1 = r1(name.x0 + name.width);
  const LAYERS = 16, PER = 0.2, PRINT = LAYERS * PER, P0 = 0.45;
  const bh = nh / LAYERS;
  const nameD = name.svg.match(/ d="([^"]+)"/)[1];
  // each layer is a thick line, clipped to the letters, drawn left/right in turn under the nozzle
  let layerLines = '';
  const passes = [];
  for (let k = 0; k < LAYERS; k++) {
    const yc = r2(bot - (k + 0.5) * bh), dir = k % 2 ? -1 : 1;
    const xa = dir > 0 ? nx0 - 4 : nx1 + 4, xb = dir > 0 ? nx1 + 4 : nx0 - 4;
    layerLines += `<path class="nl" style="animation-delay:${r2(P0 + k * PER)}s" pathLength="1" d="M${xa} ${yc}H${xb}" stroke="${T.ink}" stroke-width="${r2(bh - 0.9)}" fill="none"/>`;
    passes.push({ t0: P0 + k * PER, t1: P0 + k * PER + PER * 0.9, xa, xb, y: r2(bot - (k + 1) * bh) });
  }
  const ND = P0 + PRINT + 0.6;
  const pc = (t) => r2((t / ND) * 100);
  let nkf = `0%{opacity:0;transform:translate(${passes[0].xa}px,${passes[0].y}px)}${pc(P0 - 0.15)}%{opacity:1;transform:translate(${passes[0].xa}px,${passes[0].y}px)}`;
  passes.forEach((q) => (nkf += `${pc(q.t0)}%{opacity:1;transform:translate(${q.xa}px,${q.y}px)}${pc(q.t1)}%{opacity:1;transform:translate(${q.xb}px,${q.y}px)}`));
  const lastP = passes[passes.length - 1];
  nkf += `${pc(lastP.t1 + 0.1)}%{opacity:1;transform:translate(${lastP.xb}px,${lastP.y}px)}100%{opacity:0;transform:translate(${lastP.xb}px,${r2(lastP.y - 40)}px)}`;

  // dimension line over the name
  const dimY = 104;
  const dim = hDim(T, nx0, nx1, dimY, 'MAKER  ·  MELBOURNE, AU', {
    ext: [dimY - 8, top - 8], cls: 'draw', headCls: 'fadeA', labelCls: 'fadeA', size: 14, ls: 2,
  });

  // subtitle
  const items = ['CAD', '3D PRINTING', 'MECHATRONICS', 'SOFTWARE'];
  let sx = NX + 2, sub = '';
  const SUBY = 256, SUBS = 18, SLS = 2.6, GAP = 30;
  items.forEach((it, i) => {
    const t = text(JM5, it, sx, SUBY, SUBS, { fill: T.ink, ls: SLS });
    sub += t.svg;
    sx += t.width;
    if (i < items.length - 1) {
      const cx = sx + GAP / 2, cy = SUBY - 6;
      sub += `<rect x="${r1(cx - 3.2)}" y="${r1(cy - 3.2)}" width="6.4" height="6.4" fill="${T.accent}" transform="rotate(45 ${r1(cx)} ${r1(cy)})"/>`;
      sx += GAP;
    }
  });
  const tag = text(JM5, '// design it, print it, wire it, code it.', NX + 2, 298, 16, { fill: T.inkDim, ls: 0.3 });

  // ---- gears ----
  const m = 11, z1 = 14, z2 = 8;
  const C1 = { x: 990, y: 150 };
  const ang = (145 * Math.PI) / 180, cd = (m * (z1 + z2)) / 2;
  const C2 = { x: C1.x + cd * Math.cos(ang), y: C1.y + cd * Math.sin(ang) };
  const g1 = gear(T, { cx: C1.x, cy: C1.y, z: z1, m, phase: 145 + 180 / z1, cls: 'cw', holes: 5, holeR: 9.5, holeAt: 40, hub: 17, bore: 7, ext: 12 });
  const g2 = gear(T, { cx: C2.x, cy: C2.y, z: z2, m, phase: -35, cls: 'ccw', hub: 13, bore: 5.5, ext: 6 });
  // leader annotation on the big gear
  const la = (-40 * Math.PI) / 180;
  const lp = { x: C1.x + g1.ro * Math.cos(la), y: C1.y + g1.ro * Math.sin(la) };
  const leader =
    `<path d="M${r1(lp.x)} ${r1(lp.y)}L1088 66H1160" fill="none" stroke="${T.lineSoft}" stroke-width="1"/>` +
    `<circle cx="${r1(lp.x)}" cy="${r1(lp.y)}" r="2.6" fill="${T.accent}"/>` +
    text(JM5, 'Z14 · m11', 1160, 59, 13, { fill: T.inkDim, anchor: 'end', ls: 1 }).svg;

  // ---- title block ----
  const TBX = 760, TBY = 282, TBH = IY + IH - TBY;
  const cells = [['DRAWN BY', 'M. MALI', 118], ['GITHUB', '@MMTurtle', 130], ['SCALE', '1 : 1', 76], ['SHEET', '1 / 1', 88]];
  let tb = `<rect x="${TBX}" y="${TBY}" width="${IX + IW - TBX}" height="${TBH}" fill="${T.panel}" stroke="${T.line}" stroke-width="1.25"/>`;
  let cxp = TBX;
  cells.forEach(([lab, val, w], i) => {
    if (i > 0) tb += `<path d="M${cxp} ${TBY}V${TBY + TBH}" stroke="${T.lineSoft}"/>`;
    tb += text(JM5, lab, cxp + 10, TBY + 17, 10, { fill: T.inkDim, ls: 1.2 }).svg;
    tb += text(JM7, val, cxp + 10, TBY + 39.5, 15, { fill: T.ink }).svg;
    cxp += w;
  });

  // ---- nozzle (tip at 0,0) ----
  const nozzle =
    `<rect x="-6" y="-56" width="12" height="16" fill="${T.fins}"/>` +
    `<path d="M-9 -52H9M-9 -48H9M-9 -44H9" stroke="${T.fins}" stroke-width="2"/>` +
    `<rect x="-13" y="-40" width="26" height="15" rx="2" fill="${T.heater}" stroke="${T.heaterDark}" stroke-width="1.2"/>` +
    `<path d="M-6 -25H6L2.2 -4H-2.2Z" fill="${T.brass}"/>` +
    `<rect x="-1.6" y="-4.5" width="3.2" height="4.5" fill="${T.brass}"/>` +
    `<circle cx="0" cy="0" r="3.4" fill="${T.accent}" opacity=".55"/>`;

  const css = `
.draw{stroke-dasharray:1;stroke-dashoffset:0;animation:draw .7s cubic-bezier(.4,0,.2,1) .05s both}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.fadeA{animation:fade .5s ease .55s both}
@keyframes fade{from{opacity:0}to{opacity:1}}
.nl{stroke-dasharray:1;stroke-dashoffset:0;animation:nl ${r2(PER * 0.9)}s linear both}
@keyframes nl{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.noz{opacity:0;animation:noz ${r2(ND)}s linear both}
@keyframes noz{${nkf}}
.up{animation:up .7s cubic-bezier(.2,.7,.2,1) ${P0 + PRINT + 0.15}s both}
.up2{animation:up .7s cubic-bezier(.2,.7,.2,1) ${P0 + PRINT + 0.4}s both}
@keyframes up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
.cw{animation:spin 30s linear infinite}
.ccw{animation:spin ${(30 * z2) / z1}s linear infinite reverse}
@keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
${reducedMotion}`;

  s += svgOpen(W, H, 'Mithil Mali: maker, CAD and 3D printing, mechatronics, software', 'An engineering-drawing style banner. The name Mithil Mali is 3D printed layer by layer, next to two meshing gears and a drawing title block.');
  s += `<defs>${baseDefs(T)}
<clipPath id="nameclip"><path d="${nameD}"/></clipPath>
</defs><style>${css}</style>`;
  s += sheet(T, W, H);
  s += `<rect x="${IX}" y="${IY}" width="${IW}" height="${IH}" fill="none" stroke="${T.line}" stroke-opacity=".6" stroke-width="1.25"/>`;
  s += zones;
  s += g1.svg + g2.svg + leader;
  s += dim;
  s += `<g clip-path="url(#nameclip)">${layerLines}</g>`;
  s += `<g class="noz">${nozzle}</g>`;
  s += `<g class="up">${sub}</g><g class="up2">${tag.svg}</g>`;
  s += tb;
  s += '</svg>';
  return s.replace('</defs>', glyphDefs() + '</defs>');
}

// ======================================================================
// NOVA CARD
// ======================================================================
function novaCard(T) {
  beginGlyphs();
  const W = 1200, H = 500;
  const CYC = 11; // seconds per loop
  let s = '';
  let css = '';
  const pct = (t) => r2((t / CYC) * 100);
  const THINK_END = 1.6, WRITE_END = 7.0;
  const pT = pct(THINK_END), pW = pct(WRITE_END);

  // ---- Nova screen, native 320x240 coordinates ----
  const N = {
    hdr: '#1e1b4b', llm: '#a5a8e6', pill: '#312e81', pillText: '#e0e7ff', green: '#34d399', amber: '#fbbf24',
    body: '#f3f4fa', indigo: '#4f46e5', bubbleText: '#1f2937', bubbleStroke: '#dcdff0', caption: '#6b7280',
    inputStroke: '#d4d7e6', placeholder: '#9ca3af', btnOff: '#c9cce3',
  };
  const FS = 11, LH = 14.5;
  const sparkle = (cx, cy, r) => {
    const a = r * 0.62, b = r * 0.13;
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${N.indigo}"/>` +
      `<path d="M${cx} ${r2(cy - a)}Q${r2(cx + b)} ${r2(cy - b)} ${r2(cx + a)} ${cy}Q${r2(cx + b)} ${r2(cy + b)} ${cx} ${r2(cy + a)}Q${r2(cx - b)} ${r2(cy + b)} ${r2(cx - a)} ${cy}Q${r2(cx - b)} ${r2(cy - b)} ${cx} ${r2(cy - a)}Z" fill="#fff"/>`;
  };
  let scr = `<rect width="320" height="240" fill="${N.body}"/>`;
  // header
  scr += `<rect width="320" height="22" fill="${N.hdr}"/>`;
  scr += sparkle(12, 11, 7.2);
  const nova = text(SG7, 'Nova', 24, 15.6, 12.5, { fill: '#fff', dp: 1 });
  scr += nova.svg;
  scr += text(SG5, 'LLM', 24 + nova.width + 3.5, 15.4, 8.5, { fill: N.llm, dp: 1, ls: 0.4 }).svg;
  const pill = (label, dot, cls) => {
    const t = layout(SG5, label, 8);
    const w = 12 + t.width + 7, x = 314 - w;
    return `<g class="${cls}"><rect x="${r2(x)}" y="5" width="${r2(w)}" height="12" rx="6" fill="${N.pill}"/>` +
      `<circle cx="${r2(x + 6.5)}" cy="11" r="2.5" fill="${dot}"/>` +
      text(SG5, label, x + 12, 13.9, 8, { fill: N.pillText, dp: 1 }).svg + '</g>';
  };
  scr += pill('Medium · thinking', N.amber, 'think') + pill('Medium · writing', N.amber, 'writing') + pill('Medium · effort 1', N.green, 'done');

  // welcome bubble
  let y = 30;
  const BX = 25, BW = 283, PADX = 7;
  const welcome = wrap(SG5, "Hi! I'm Nova, a neural language model running on your calculator. Ask me anything.", FS, BW - 2 * PADX);
  const wH = welcome.length * LH + 8;
  scr += sparkle(12, y + 8.5, 7);
  scr += `<rect x="${BX}" y="${y}" width="${BW}" height="${r2(wH)}" rx="6" fill="#fff" stroke="${N.bubbleStroke}"/>`;
  welcome.forEach((ln, i) => (scr += text(SG5, ln, BX + PADX, y + 14.6 + i * LH, FS, { fill: N.bubbleText, dp: 1 }).svg));
  y += wH + 8;
  // user bubble
  const q = 'what is photosynthesis';
  const qw = measure(SG5, q, FS) + 2 * PADX;
  scr += `<rect x="${r2(312 - qw)}" y="${r2(y)}" width="${r2(qw)}" height="20" rx="6" fill="${N.indigo}"/>`;
  scr += text(SG5, q, 312 - qw + PADX, y + 14, FS, { fill: '#fff', dp: 1 }).svg;
  y += 28;
  // answer
  const ansY = y;
  const answer = 'Photosynthesis is how plants use sunlight to turn carbon dioxide and water into glucose and oxygen. It happens in chloroplasts using chlorophyll.';
  const lines = wrap(SG5, answer, FS, BW - 2 * PADX - 8);
  const aH = lines.length * LH + 8;
  scr += sparkle(12, ansY + 8.5, 7);
  // thinking bubble
  scr += `<g class="think"><rect x="${BX}" y="${r2(ansY)}" width="40" height="18" rx="6" fill="#fff" stroke="${N.bubbleStroke}"/>` +
    [0, 1, 2].map((i) => `<circle class="dot dot${i}" cx="${BX + 11 + i * 9}" cy="${r2(ansY + 9)}" r="2.4" fill="${N.indigo}"/>`).join('') +
    text(SG5, 'thinking', BX + 47, ansY + 12.3, 8, { fill: N.caption, dp: 1 }).svg + '</g>';
  // answer bubble + glyphs
  scr += `<g class="answer"><rect x="${BX}" y="${r2(ansY)}" width="${BW}" height="${r2(aH)}" rx="6" fill="#fff" stroke="${N.bubbleStroke}"/></g>`;
  const lineData = lines.map((ln, i) => {
    const t = text(SG5, ln, BX + PADX, ansY + 14.6 + i * LH, FS, { fill: N.bubbleText, dp: 1 });
    return { t, y: ansY + 14.6 + i * LH, x0: t.x0, w: t.width };
  });
  const totalW = lineData.reduce((a, l) => a + l.w, 0);
  const typeDur = WRITE_END - THINK_END;
  let acc = 0, gi = 0;
  const caretKF = [`0%,${pT}%{opacity:0;transform:translate(${r2(lineData[0].x0 + 4)}px,${r2(lineData[0].y - 3.6)}px)}`];
  lineData.forEach((l, li) => {
    const tStart = THINK_END + (acc / totalW) * typeDur;
    const tEnd = THINK_END + ((acc + l.w) / totalW) * typeDur;
    const ps = li === 0 ? r2(pT + 0.01) : r2(pct(tStart) + 0.01);
    caretKF.push(`${ps}%{opacity:1;transform:translate(${r2(l.x0 + 4)}px,${r2(l.y - 3.6)}px)}`);
    caretKF.push(`${pct(tEnd)}%{opacity:1;transform:translate(${r2(l.x0 + l.w + 4)}px,${r2(l.y - 3.6)}px)}`);
    l.t.glyphs.forEach((g) => {
      if (g.empty) return;
      const rel = g.x - l.x0 + g.w;
      const tg = THINK_END + ((acc + rel) / totalW) * typeDur;
      const p = pct(tg);
      css += `@keyframes g${gi}{0%,${p}%{opacity:0}${r2(p + 0.01)}%,100%{opacity:1}}.g${gi}{animation:g${gi} ${CYC}s linear infinite}`;
      scr += `<g fill="${N.bubbleText}">${g.use} class="g${gi}"/></g>`;
      gi++;
    });
    acc += l.w;
  });
  caretKF.push(`${r2(pW + 0.01)}%,100%{opacity:0}`);
  css += `@keyframes caret{${caretKF.join('')}}.caret{opacity:0;animation:caret ${CYC}s linear infinite}`;
  scr += `<circle class="caret" r="2.6" fill="${N.indigo}"/>`;
  scr += `<g class="done">${text(SG5, 'Medium brain · 28.3 s', BX + 4, ansY + aH + 11, 8, { fill: N.caption, dp: 1 }).svg}</g>`;
  // input bar
  scr += `<rect x="6" y="218" width="289" height="17" rx="8.5" fill="#fff" stroke="${N.inputStroke}"/>`;
  scr += `<g class="busy">${text(SG5, 'Writing... esc stops', 14, 229.8, 9.5, { fill: N.placeholder, dp: 1 }).svg}` +
    `<circle cx="306.5" cy="226.5" r="8" fill="${N.indigo}"/><rect x="303.9" y="223.9" width="5.2" height="5.2" rx="1" fill="#fff"/></g>`;
  scr += `<g class="done"><rect class="blink" x="13" y="221.6" width="1" height="10" fill="#374151"/>` +
    text(SG5, 'Ask Nova anything...', 16.5, 229.8, 9.5, { fill: N.placeholder, dp: 1 }).svg +
    `<circle cx="306.5" cy="226.5" r="8" fill="${N.btnOff}"/><path d="M306.5 222.4V230.6M302.9 225.9L306.5 222.4L310.1 225.9" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;

  css += `
.think{opacity:0;animation:ph-think ${CYC}s linear infinite}
@keyframes ph-think{0%,${pT}%{opacity:1}${r2(pT + 0.01)}%,100%{opacity:0}}
.writing{opacity:0;animation:ph-writing ${CYC}s linear infinite}
@keyframes ph-writing{0%,${pT}%{opacity:0}${r2(pT + 0.01)}%,${pW}%{opacity:1}${r2(pW + 0.01)}%,100%{opacity:0}}
.busy{opacity:0;animation:ph-busy ${CYC}s linear infinite}
@keyframes ph-busy{0%,${pW}%{opacity:1}${r2(pW + 0.01)}%,100%{opacity:0}}
.done{animation:ph-done ${CYC}s linear infinite}
@keyframes ph-done{0%,${pW}%{opacity:0}${r2(pW + 0.01)}%,100%{opacity:1}}
.answer{animation:ph-answer ${CYC}s linear infinite}
@keyframes ph-answer{0%,${pT}%{opacity:0}${r2(pT + 0.01)}%,100%{opacity:1}}
.dot{animation:pulse .9s ease-in-out infinite}.dot1{animation-delay:.15s}.dot2{animation-delay:.3s}
@keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}
.blink{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
${reducedMotion}`;

  // ---- device + dimension lines ----
  const SX = 62, SY = 68, SC = 1.475, SW = 320 * SC, SH = 240 * SC;
  let dev = `<rect x="44" y="50" width="508" height="390" rx="22" fill="${T.device}" stroke="${T.deviceStroke}" stroke-width="1.5"/>`;
  dev += `<clipPath id="scr"><rect width="320" height="240" rx="3"/></clipPath>`;
  dev += `<g transform="translate(${SX} ${SY}) scale(${SC})"><g clip-path="url(#scr)">${scr}</g></g>`;
  const dimB = hDim(T, SX, r1(SX + SW), 466, '320 PX', { ext: [446, 474], size: 11, ls: 1.5 });
  // vertical dimension on the left
  const vx = 30, vy0 = SY, vy1 = r1(SY + SH), vmid = (vy0 + vy1) / 2;
  const vlab = text(JM5, '240 PX', 0, 0, 11, { fill: T.inkDim, anchor: 'middle', ls: 1.5 });
  const vgap = vlab.width / 2 + 10;
  const dimL =
    `<path d="M24 ${vy0}H40M24 ${vy1}H40" stroke="${T.lineSoft}"/>` +
    `<path d="M${vx} ${r1(vmid - vgap)}V${vy0 + 1}M${vx} ${r1(vmid + vgap)}V${vy1 - 1}" stroke="${T.line}" stroke-width="1.2"/>` +
    arrowHead(vx, vy0, 'u', T.line) + arrowHead(vx, vy1, 'd', T.line) +
    `<g transform="translate(${vx + 4} ${r1(vmid)}) rotate(-90)">${vlab.svg}</g>`;

  // ---- right column ----
  const RX = 600, RW = 548;
  let r = '';
  r += text(JM7, 'PROJECT  ·  SOFTWARE', RX, 92, 14, { fill: T.accentText, ls: 2.4 }).svg;
  r += text(SG7, 'Nova LLM', RX - 2, 146, 54, { fill: T.ink, ls: -0.5 }).svg;
  const desc = 'Small language models that run offline on a TI-Nspire calculator. Each answer is written letter by letter by a GRU neural network running on the calculator itself.';
  const DS = 20, DLH = 28.5;
  const dl = wrap(SG5, desc, DS, RW);
  dl.forEach((ln, i) => (r += text(SG5, ln, RX, 186 + i * DLH, DS, { fill: T.inkDim }).svg));
  let ty = 186 + (dl.length - 1) * DLH + 38;
  // tech row
  const tech = ['Lua', 'GRU networks', 'int8 quantization', 'symbolic math'];
  let tx = RX;
  tech.forEach((t, i) => {
    const tt = text(JM5, t, tx, ty, 14.5, { fill: T.line, ls: 0.4 });
    r += tt.svg;
    tx += tt.width;
    if (i < tech.length - 1) {
      r += `<circle cx="${r1(tx + 11)}" cy="${ty - 4.8}" r="2.2" fill="${T.accent}"/>`;
      tx += 22;
    }
  });
  if (tx - RX > RW) console.warn('tech row too wide', tx - RX);
  // stat tiles
  const tiles = [['913k', 'parameters'], ['6', 'GRU brains'], ['int8', 'weights'], ['8', 'personalities']];
  const TW = 128, TH = 84, TG = 12, TY = ty + 20;
  tiles.forEach(([num, lab], i) => {
    const x = RX + i * (TW + TG);
    r += `<rect x="${x}" y="${TY}" width="${TW}" height="${TH}" rx="10" fill="${T.panel}" stroke="${T.panelStroke}"/>`;
    r += `<rect x="${x + 14}" y="${TY}" width="20" height="3" fill="${T.accent}"/>`;
    r += text(SG7, num, x + 14, TY + 42, 31, { fill: T.ink }).svg;
    r += text(JM5, lab, x + 14, TY + 67, 13, { fill: T.inkDim }).svg;
  });
  // CTA
  const CY = TY + TH + 18;
  const ctaT = layout(SG5, 'View repository', 17);
  const cw = 20 + ctaT.width + 12 + 16 + 18;
  r += `<rect x="${RX}" y="${CY}" width="${r1(cw)}" height="38" rx="19" fill="${T.ctaFill}"/>`;
  r += text(SG5, 'View repository', RX + 20, CY + 25, 17, { fill: T.ctaText }).svg;
  const ax = RX + 20 + ctaT.width + 12;
  r += `<path d="M${r1(ax)} ${CY + 19}H${r1(ax + 15)}M${r1(ax + 9)} ${CY + 13}L${r1(ax + 15)} ${CY + 19}L${r1(ax + 9)} ${CY + 25}" stroke="${T.ctaText}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  r += text(JM5, 'github.com/MMTurtle/nova-llm', RX + cw + 16, CY + 24, 13.5, { fill: T.inkDim }).svg;
  if (CY + 38 > H - 28) console.warn('nova card content overflows', CY + 36);

  s += svgOpen(W, H, 'Nova LLM: language models that run offline on a TI-Nspire calculator', 'A calculator screen shows Nova LLM typing an answer about photosynthesis letter by letter, next to project stats: 913k parameters, 6 GRU brains, int8 weights, 8 personalities.');
  s += `<defs>${baseDefs(T)}</defs><style>${css}</style>`;
  s += sheet(T, W, H);
  s += cropMarks(T, 20, 20, W - 40, H - 40);
  s += dev + dimB + dimL + r;
  s += '</svg>';
  return s.replace('</defs>', glyphDefs() + '</defs>');
}

// ======================================================================
// WORKSHOP (printer + toolbox)
// ======================================================================
function workshop(T) {
  beginGlyphs();
  const W = 1200, H = 540;
  const lum = (hex) => {
    const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ic = (k) => ({ path: si[k].path, hex: si[k].hex });

  // ---------------- Ender-3 V3 SE, front view, drawn in millimetres ----------------
  // Approximate machine size 349 x 364 x 490 mm (W x D x H), build volume 220 x 220 x 250 mm.
  const S = 0.56, CX = 282, FLOOR = 458;
  const X = (mm) => r1(CX + mm * S);
  const Y = (mm) => r1(FLOOR - mm * S);
  const R = (x0, y0, x1, y1, o = {}) =>
    `<rect x="${X(x0)}" y="${Y(y1)}" width="${r1((x1 - x0) * S)}" height="${r1((y1 - y0) * S)}" rx="${o.rx ?? 1.5}" fill="${o.fill ?? T.gearFill}" stroke="${o.stroke ?? T.line}" stroke-width="${o.sw ?? 1.4}"/>`;
  // relative to the nozzle tip (for parts that move)
  const rx = (mm) => r1(mm * S), ry = (mm) => r1(-mm * S);
  const Rr = (x0, y0, x1, y1, o = {}) =>
    `<rect x="${rx(x0)}" y="${ry(y1)}" width="${r1((x1 - x0) * S)}" height="${r1((y1 - y0) * S)}" rx="${o.rx ?? 1.5}" fill="${o.fill ?? T.bg0}" stroke="${o.stroke ?? T.line}" stroke-width="${o.sw ?? 1.4}"/>`;
  const poly = (pts, fill) => `<path d="M${pts.map(([x, y]) => `${rx(x)} ${ry(y)}`).join('L')}Z" fill="${fill}"/>`;

  let p = '';
  p += text(JM7, 'PRINTER  ·  ENDER-3 V3 SE', 56, 58, 13, { fill: T.accentText, ls: 2 }).svg;

  // spool on its holder on top of the frame
  const SPY = 578;
  p += R(-6, 470, 6, SPY, { rx: 1 });
  p += `<circle cx="${X(0)}" cy="${Y(SPY)}" r="${r1(98 * S)}" fill="${T.bg0}" stroke="${T.line}" stroke-width="1.4"/>`;
  p += `<circle cx="${X(0)}" cy="${Y(SPY)}" r="${r1(92 * S)}" fill="none" stroke="${T.lineSoft}"/>`;
  p += [86, 78, 70, 62, 54, 46].map((r) => `<circle cx="${X(0)}" cy="${Y(SPY)}" r="${r1(r * S)}" fill="none" stroke="${T.accent}" stroke-opacity=".5"/>`).join('');
  p += `<circle cx="${X(0)}" cy="${Y(SPY)}" r="${r1(28 * S)}" fill="${T.bg0}" stroke="${T.line}" stroke-width="1.3"/>`;
  p += `<circle cx="${X(0)}" cy="${Y(SPY)}" r="${r1(8 * S)}" fill="none" stroke="${T.line}" stroke-width="1.3"/>`;

  // Z towers, top beam, dual Z motors and lead screws
  p += R(-170, 66, -146, 470) + R(146, 66, 170, 470) + R(-170, 450, 170, 470);
  p += `<path d="M${X(-158)} ${Y(76)}V${Y(446)}M${X(158)} ${Y(76)}V${Y(446)}M${X(-142)} ${Y(460)}H${X(142)}" stroke="${T.lineFaint}"/>`;
  p += `<path d="M${X(-125)} ${Y(108)}V${Y(440)}M${X(125)} ${Y(108)}V${Y(440)}" stroke="${T.lineSoft}" stroke-width="2.6" stroke-dasharray="1.2 2.2"/>`;
  p += R(-133, 440, -117, 450, { rx: 1 }) + R(117, 440, 133, 450, { rx: 1 });
  p += R(-146, 66, -104, 108, { rx: 2 }) + R(104, 66, 146, 108, { rx: 2 });

  // build volume
  p += `<rect x="${X(-110)}" y="${Y(352)}" width="${r1(220 * S)}" height="${r1(250 * S)}" fill="none" stroke="${T.lineSoft}" stroke-dasharray="5 4"/>`;

  // base, feet, knob screen
  p += R(-160, 0, -140, 6, { rx: 1 }) + R(140, 0, 160, 6, { rx: 1 });
  p += R(-170, 6, 170, 66, { rx: 4 });
  p += `<path d="M${X(-160)} ${Y(22)}H${X(96)}" stroke="${T.lineFaint}"/>`;
  p += R(112, 12, 182, 60, { rx: 3, fill: T.bg0 });
  p += R(118, 20, 160, 52, { rx: 1.5, fill: T.lineFaint, stroke: T.lineSoft, sw: 1 });
  p += `<circle cx="${X(171)}" cy="${Y(36)}" r="${r1(6 * S)}" fill="none" stroke="${T.line}" stroke-width="1.3"/>`;

  // Y axis: dual linear shafts, carriage, heated bed + steel sheet
  for (const sx of [-60, 60]) {
    p += R(sx - 9, 66, sx + 9, 80, { rx: 1 });
    p += `<circle cx="${X(sx)}" cy="${Y(74)}" r="${r1(4 * S)}" fill="${T.bg0}" stroke="${T.line}" stroke-width="1.2"/>`;
  }
  p += R(-105, 82, 105, 88, { rx: 1 });
  p += R(-117.5, 90, 117.5, 99, { rx: 1.5 });
  p += R(-117.5, 99, 117.5, 102, { rx: 1, fill: T.lineFaint, sw: 1 });
  const BED = 102;

  // ---- the print: a vase, layer by layer ----
  const N = 30, VH = 90, LH = VH / N;
  const hw = (t) => 16 + 14 * Math.sin(Math.PI * t) + (t > 0.92 ? 3 : 0);
  const CYC = 12, P0 = 4, P1 = 70;
  const slot = (P1 - P0) / N;
  const layers = [];
  for (let k = 0; k < N; k++) {
    const w = hw((k + 0.5) / N), dir = k % 2 ? -1 : 1;
    const ps = P0 + k * slot, pe = ps + slot * 0.92;
    layers.push({ k, w, dir, ps, pe, x0: -dir * w, x1: dir * w });
  }
  let vase = '', css = '';
  for (const L of layers) {
    css += `.L${L.k}{transform-box:fill-box;transform-origin:${L.dir > 0 ? '0%' : '100%'} 50%;animation:L${L.k} ${CYC}s linear infinite}` +
      `@keyframes L${L.k}{0%,${r2(L.ps)}%{transform:scaleX(0)}${r2(L.pe)}%,100%{transform:scaleX(1)}}`;
    vase += `<rect class="L${L.k}" x="${X(-L.w)}" y="${r2(FLOOR - (BED + (L.k + 1) * LH) * S)}" width="${r1(2 * L.w * S)}" height="${r2(LH * S + 0.15)}" fill="${T.accent}"${L.k % 2 ? ' fill-opacity=".8"' : ''}/>`;
  }
  p += `<g class="vase">${vase}</g>`;

  // ---- moving parts: gantry (Z) and print head (X) ----
  const PARK = { x: -78, z: 150 };
  let gantry = '';
  gantry += Rr(-146, 42, 146, 62, { fill: T.gearFill });
  gantry += `<path d="M${rx(-142)} ${ry(52)}H${rx(142)}" stroke="${T.lineFaint}"/>`;
  gantry += Rr(-178, 28, -138, 76, { rx: 3, fill: T.gearFill }) + Rr(138, 28, 178, 76, { rx: 3, fill: T.gearFill });
  gantry += `<circle cx="${rx(158)}" cy="${ry(52)}" r="${r1(5 * S)}" fill="none" stroke="${T.line}" stroke-width="1.2"/>`;
  gantry += Rr(-138, 62, -98, 102, { rx: 2, fill: T.gearFill });
  gantry += Rr(-133, 46, -117, 58, { rx: 1, fill: T.gearFill }) + Rr(117, 46, 133, 58, { rx: 1, fill: T.gearFill });
  let head = '';
  head += `<path d="M0 ${ry(100)}V${ry(122)}" stroke="${T.accent}" stroke-width="1.8"/>`;
  head += Rr(-3, 92, 3, 100, { rx: 0.5 });
  head += Rr(-24, 64, 24, 92, { rx: 3 });
  head += `<circle cx="${rx(10)}" cy="${ry(78)}" r="${r1(6 * S)}" fill="none" stroke="${T.line}" stroke-width="1.1"/>`;
  head += Rr(-30, 16, 30, 64, { rx: 4 });
  head += `<circle cx="0" cy="${ry(40)}" r="${r1(17 * S)}" fill="none" stroke="${T.line}" stroke-width="1.2"/>`;
  head += `<path d="M0 ${ry(40)}V${ry(52)}M0 ${ry(40)}L${rx(10.4)} ${ry(34)}M0 ${ry(40)}L${rx(-10.4)} ${ry(34)}" stroke="${T.lineSoft}" stroke-width="1.4"/>`;
  head += poly([[-30, 16], [30, 16], [18, 7], [-18, 7]], T.lineFaint);
  head += `<path d="M${rx(-30)} ${ry(16)}L${rx(-18)} ${ry(7)}H${rx(18)}L${rx(30)} ${ry(16)}" fill="none" stroke="${T.line}" stroke-width="1.2"/>`;
  head += poly([[-6, 7], [6, 7], [2, 1.5], [-2, 1.5]], T.brass) + Rr(-1, 0, 1, 1.5, { rx: 0, fill: T.brass, stroke: 'none' });
  // CR Touch probe on the side of the head
  head += Rr(-44, 26, -32, 46, { rx: 1.5 }) + Rr(-39.5, 19, -36.5, 26, { rx: 0.5, fill: T.line, stroke: 'none' });
  head += `<circle class="glow" r="3.4" fill="${T.accent}" opacity=".55"/>`;

  // keyframes for X (head) and Z (gantry): travel to the first layer, print, park
  const px = (mm) => r1(mm * S), pz = (mm) => r1(-mm * S);
  let kx = `0%{transform:translateX(${px(PARK.x)}px);animation-timing-function:ease-in-out}`;
  let kz = `0%{transform:translateY(${pz(PARK.z)}px);animation-timing-function:ease-in-out}`;
  for (const L of layers) {
    const z = pz((L.k + 1) * LH);
    kx += `${r2(L.ps)}%{transform:translateX(${px(L.x0)}px);animation-timing-function:linear}${r2(L.pe)}%{transform:translateX(${px(L.x1)}px);animation-timing-function:ease-in-out}`;
    kz += `${r2(L.ps)}%{transform:translateY(${z}px);animation-timing-function:linear}${r2(L.pe)}%{transform:translateY(${z}px);animation-timing-function:ease-in-out}`;
  }
  kx += `${P1 + 5}%,100%{transform:translateX(${px(PARK.x)}px)}`;
  kz += `${P1 + 5}%,100%{transform:translateY(${pz(PARK.z)}px)}`;
  css += `
.hx{transform:translateX(${px(PARK.x)}px);animation:hx ${CYC}s infinite}@keyframes hx{${kx}}
.hz{transform:translateY(${pz(PARK.z)}px);animation:hz ${CYC}s infinite}@keyframes hz{${kz}}
.vase{animation:vf ${CYC}s linear infinite}@keyframes vf{0%,92%{opacity:1}96%,100%{opacity:0}}
.glow{opacity:0;animation:gl ${CYC}s linear infinite}@keyframes gl{0%,${P0 - 0.5}%{opacity:0}${P0}%,${P1}%{opacity:.6}${P1 + 0.5}%,100%{opacity:0}}
${reducedMotion}`;
  p += `<g transform="translate(${X(0)} ${Y(BED)})"><g class="hz">${gantry}<g class="hx">${head}</g></g></g>`;

  // ---- callouts ----
  const call = (pt, elbow, end, lines, anchor) => {
    let c = `<path d="M${pt[0]} ${pt[1]}L${elbow[0]} ${elbow[1]}H${end}" fill="none" stroke="${T.lineSoft}"/>` +
      `<circle cx="${pt[0]}" cy="${pt[1]}" r="2.6" fill="${T.accent}"/>`;
    lines.forEach((ln, i) => {
      const tx = anchor === 'end' ? end - 6 : end + 6;
      c += text(JM5, ln, tx, elbow[1] + 4.5 + (i - (lines.length - 1) / 2) * 16, 12.5, { fill: T.inkDim, anchor, ls: 0.4 }).svg;
    });
    return c;
  };
  const sa = (210 * Math.PI) / 180, sr = 98 * S;
  p += call([r1(X(0) + sr * Math.cos(sa)), r1(Y(SPY) - sr * Math.sin(sa))], [190, 166], 172, ['SPOOL ON TOP'], 'end');
  p += call([X(-125), Y(395)], [X(-125) - 12, Y(395)], 172, ['DUAL Z', 'LEAD SCREWS'], 'end');
  p += call([X(110), Y(352)], [X(110) + 40, Y(352) - 22], 404, ['BUILD VOLUME', '220×220×250 mm'], 'start');
  p += call([X(182), Y(36)], [X(182) + 10, Y(36)], 404, ['3.2" KNOB SCREEN'], 'start');
  p += text(JM5, '250 mm/s  ·  CR Touch auto leveling  ·  Sprite direct drive', 56, 502, 12.5, { fill: T.inkDim, ls: 0.3 }).svg;

  // ---------------- toolbox (right) ----------------
  const rows = [
    ['01', 'LANGUAGES', [['Lua', ic('siLua')], ['C#', { text: 'C#', hex: '68217A' }], ['JavaScript', ic('siJavascript')], ['HTML', ic('siHtml5')]]],
    ['02', 'CAD', [['AutoCAD', ic('siAutocad')], ['Fusion', { text: 'F', hex: 'F37021' }], ['Tinkercad', ic('siTinkercad')], ['Blender', ic('siBlender')]]],
    ['03', 'ELECTRONICS', [['Arduino', ic('siArduino')], ['Raspberry Pi', ic('siRaspberrypi')], ['ESP32', ic('siEspressif')]]],
  ];
  const TX = 584;
  let t = text(JM7, 'TOOLBOX', TX, 58, 13, { fill: T.accentText, ls: 2 }).svg;
  rows.forEach(([idx, label, chips], ri) => {
    const RY = 96 + ri * 136;
    t += text(JM7, idx, TX, RY + 18, 13, { fill: T.accentText, ls: 1 }).svg;
    t += text(JM7, label, TX + 34, RY + 18, 14, { fill: T.ink, ls: 2 }).svg;
    if (ri < rows.length - 1) t += `<path d="M${TX} ${RY + 112}H1144" stroke="${T.lineFaint}" stroke-dasharray="3 6"/>`;
    let x = TX;
    const cy = RY + 34;
    chips.forEach(([name, icon]) => {
      const w = 46 + layout(SG5, name, 17).width + 15;
      const fg = lum(icon.hex) > 0.45 ? '#111111' : '#ffffff';
      t += `<rect x="${r1(x)}" y="${cy}" width="${r1(w)}" height="46" rx="11" fill="${T.panel}" stroke="${T.panelStroke}"/>`;
      t += `<rect x="${r1(x + 8)}" y="${cy + 8}" width="30" height="30" rx="7.5" fill="#${icon.hex}" stroke="rgba(255,255,255,0.14)"/>`;
      if (icon.path) t += `<path transform="translate(${r1(x + 14)} ${cy + 14}) scale(0.75)" d="${icon.path}" fill="${fg}"/>`;
      else t += text(JM7, icon.text, x + 23, cy + 28, 14, { fill: fg, anchor: 'middle' }).svg;
      t += text(SG5, name, x + 46, cy + 29.5, 17, { fill: T.ink }).svg;
      x += w + 10;
    });
    if (x - 10 > 1150) console.warn('toolbox row too wide', label, x - 10);
  });

  let s = svgOpen(W, H, 'Workshop', 'A blueprint drawing of a Creality Ender-3 V3 SE 3D printer printing a vase layer by layer, next to a toolbox: Lua, C#, JavaScript, HTML; AutoCAD, Fusion, Tinkercad, Blender; Arduino, Raspberry Pi, ESP32.');
  s += `<defs>${baseDefs(T)}</defs><style>${css}</style>`;
  s += sheet(T, W, H);
  s += cropMarks(T, 20, 20, W - 40, H - 40);
  s += `<path d="M544 44V${H - 44}" stroke="${T.lineFaint}" stroke-dasharray="3 6"/>`;
  s += p + t;
  s += '</svg>';
  return s.replace('</defs>', glyphDefs() + '</defs>');
}

// ======================================================================
// FOOTER
// ======================================================================
function footer(T) {
  beginGlyphs();
  const W = 1200, H = 96;
  let s = svgOpen(W, H, 'Footer', 'A scale bar and the sheet label: MMTurtle, Melbourne, Australia, sheet 1 of 1.');
  s += `<defs>${baseDefs(T)}</defs>`;
  s += sheet(T, W, H);
  const bx = 56, by = 34, bw = 36;
  for (let i = 0; i < 5; i++) {
    s += `<rect x="${bx + i * bw}" y="${by}" width="${bw}" height="8" fill="${i % 2 ? 'none' : T.line}" stroke="${T.line}" stroke-width="1.2"/>`;
    s += text(JM5, String(i * 10), bx + i * bw, by + 27, 12, { fill: T.inkDim, anchor: 'middle' }).svg;
  }
  s += text(JM5, '50 mm', bx + 5 * bw + 6, by + 27, 12, { fill: T.inkDim, anchor: 'middle' }).svg;
  s += text(JM5, 'MMTURTLE  ·  MELBOURNE, AU  ·  SHEET 1 OF 1', W - 56, 54, 14, { fill: T.inkDim, anchor: 'end', ls: 1.4 }).svg;
  s += `<path d="M${W - 56 - measure(JM5, 'MMTURTLE  ·  MELBOURNE, AU  ·  SHEET 1 OF 1', 14, 1.4)} 67H${W - 56}" stroke="${T.accent}" stroke-width="2"/>`;
  s += '</svg>';
  return s.replace('</defs>', glyphDefs() + '</defs>');
}

for (const T of Object.values(THEMES)) {
  const files = { header: header(T), nova: novaCard(T), workshop: workshop(T), footer: footer(T) };
  for (const [k, v] of Object.entries(files)) {
    const f = path.join(OUT, `${k}-${T.name}.svg`);
    fs.writeFileSync(f, v);
    console.log(f, (v.length / 1024).toFixed(1) + ' KB');
  }
}
