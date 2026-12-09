/* uml.js — pequena biblioteca para desenhar diagramas UML em SVG a partir de especificações declarativas.
   Uso: UML.draw('idDoSvg', { w: 800, h: 400, items: [ ... ] }) */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const LH = 16; // altura de linha de texto

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // texto (aceita \n). opts: anchor, cls, size, bold, italic, underline, halo
  function txt(g, x, y, s, o) {
    o = o || {};
    const lines = String(s).split('\n');
    const size = o.size || 12;
    const t = el('text', {
      x, y, 'text-anchor': o.anchor || 'middle', 'font-size': size,
      'font-weight': o.bold ? 700 : null, 'font-style': o.italic ? 'italic' : null,
      'text-decoration': o.underline ? 'underline' : null,
      class: (o.cls || '') + (o.halo ? ' halo' : ''), 'dominant-baseline': 'middle'
    }, g);
    const lh = o.lh || size + 3;
    const y0 = y - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => {
      const ts = el('tspan', { x, y: y0 + i * lh }, t);
      ts.textContent = ln;
    });
    return t;
  }

  // ---------- formas para recorte de arestas ----------
  function inside(sh, p) {
    const dx = p[0] - sh.cx, dy = p[1] - sh.cy;
    if (sh.k === 'rect') return Math.abs(dx) <= sh.w / 2 && Math.abs(dy) <= sh.h / 2;
    if (sh.k === 'ell') return (dx * dx) / ((sh.w / 2) ** 2) + (dy * dy) / ((sh.h / 2) ** 2) <= 1;
    if (sh.k === 'dia') return Math.abs(dx) / (sh.w / 2) + Math.abs(dy) / (sh.h / 2) <= 1;
    return false;
  }
  function clip(sh, from, toward) {
    // a partir de 'from' (dentro da forma), caminha na direção de 'toward' até sair da forma
    const dx = toward[0] - from[0], dy = toward[1] - from[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    let lo = 0, hi = 2000;
    if (!inside(sh, from)) return from;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (inside(sh, [from[0] + ux * m, from[1] + uy * m])) lo = m; else hi = m;
    }
    return [from[0] + ux * hi, from[1] + uy * hi];
  }

  // ---------- desenho de elementos ----------
  const D = {};

  D.class = function (g, it) {
    const w = it.w || 150;
    const hasSt = !!it.stereo;
    const headH = 10 + (hasSt ? 14 : 0) + LH;
    const comp = (arr) => (arr === undefined ? 0 : Math.max(arr.length * LH + 8, 10));
    const ah = comp(it.attrs), oh = comp(it.ops);
    const h = headH + ah + oh;
    const x = it.x, y = it.y;
    const grp = el('g', { class: 'cls' + (it.cls ? ' ' + it.cls : '') }, g);
    el('rect', { x, y, width: w, height: h, class: 'box' }, grp);
    let cy = y + 6;
    if (hasSt) { txt(grp, x + w / 2, cy + 6, '«' + it.stereo + '»', { size: 11 }); cy += 14; }
    txt(grp, x + w / 2, cy + LH / 2 + 1, it.name, { bold: true, italic: it.abstract });
    let yy = y + headH;
    const drawComp = (arr) => {
      if (arr === undefined) return;
      el('line', { x1: x, y1: yy, x2: x + w, y2: yy, class: 'sep' }, grp);
      arr.forEach((a, i) => {
        const und = /^_.*_$/.test(a);
        txt(grp, x + 8, yy + 4 + LH / 2 + i * LH + 1, und ? a.slice(1, -1) : a, { anchor: 'start', size: 11.5, underline: und });
      });
      yy += comp(arr);
    };
    drawComp(it.attrs); drawComp(it.ops);
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2, w, h };
  };

  D.obj = function (g, it) {
    const w = it.w || 140;
    const n = (it.vals || []).length;
    const h = 28 + (n ? n * LH + 8 : 0);
    const grp = el('g', { class: 'obj' }, g);
    el('rect', { x: it.x, y: it.y, width: w, height: h, class: 'box' }, grp);
    txt(grp, it.x + w / 2, it.y + 14, it.name, { underline: true, bold: true });
    if (n) {
      el('line', { x1: it.x, y1: it.y + 28, x2: it.x + w, y2: it.y + 28, class: 'sep' }, grp);
      it.vals.forEach((v, i) => txt(grp, it.x + 8, it.y + 28 + 4 + LH / 2 + i * LH + 1, v, { anchor: 'start', size: 11.5 }));
    }
    return { k: 'rect', cx: it.x + w / 2, cy: it.y + h / 2, w, h };
  };

  D.actor = function (g, it) {
    const x = it.x, y = it.y;
    const grp = el('g', { class: 'actor' }, g);
    el('circle', { cx: x, cy: y + 8, r: 8, class: 'stick' }, grp);
    el('path', { d: `M${x},${y + 16} V${y + 36} M${x - 14},${y + 23} H${x + 14} M${x},${y + 36} L${x - 11},${y + 52} M${x},${y + 36} L${x + 11},${y + 52}`, class: 'stick' }, grp);
    txt(grp, x, y + 66, it.name, { size: 12, bold: true });
    return { k: 'rect', cx: x, cy: it.name ? y + 37 : y + 27, w: 34, h: it.name ? 80 : 58 };
  };

  D.uc = function (g, it) {
    const w = it.w || 140, h = it.h || 50;
    const grp = el('g', { class: 'uc' + (it.cls ? ' ' + it.cls : '') }, g);
    el('ellipse', { cx: it.x, cy: it.y, rx: w / 2, ry: h / 2, class: 'box' }, grp);
    txt(grp, it.x, it.y, it.name, { size: 12 });
    return { k: 'ell', cx: it.x, cy: it.y, w, h };
  };

  D.boundary = function (g, it) {
    const grp = el('g', { class: 'sysbound' }, g);
    el('rect', { x: it.x, y: it.y, width: it.w, height: it.h, class: 'sysbox' }, grp);
    txt(grp, it.x + it.w / 2, it.y + 16, it.name, { bold: true });
    return null;
  };

  D.frame = function (g, it) {
    const grp = el('g', { class: 'frame' }, g);
    el('rect', { x: it.x, y: it.y, width: it.w, height: it.h, class: 'framebox' }, grp);
    const lw = it.lw || it.label.length * 6.6 + 18;
    el('path', { d: `M${it.x},${it.y + 20} H${it.x + lw - 8} L${it.x + lw},${it.y + 12} V${it.y}`, class: 'framebox' }, grp);
    txt(grp, it.x + 6, it.y + 10, it.label, { anchor: 'start', size: 11, bold: true });
    return null;
  };

  D.state = function (g, it) {
    const w = it.w || 130, h = it.h || (it.body ? 32 + it.body.length * 15 : 44);
    const x = it.x - w / 2, y = it.y - h / 2;
    const grp = el('g', { class: 'state' + (it.cls ? ' ' + it.cls : '') }, g);
    el('rect', { x, y, width: w, height: h, rx: 12, class: 'box' }, grp);
    if (it.body) {
      txt(grp, it.x, y + 14, it.name, { bold: true });
      el('line', { x1: x, y1: y + 26, x2: x + w, y2: y + 26, class: 'sep' }, grp);
      it.body.forEach((b, i) => txt(grp, x + 8, y + 26 + 11 + i * 15, b, { anchor: 'start', size: 11 }));
    } else txt(grp, it.x, it.y, it.name, { bold: true });
    return { k: 'rect', cx: it.x, cy: it.y, w, h };
  };

  D.action = function (g, it) {
    const w = it.w || 130, h = it.h || 38;
    const grp = el('g', { class: 'action' }, g);
    el('rect', { x: it.x - w / 2, y: it.y - h / 2, width: w, height: h, rx: h / 2 > 16 ? 16 : h / 2, class: 'box' }, grp);
    txt(grp, it.x, it.y, it.name, { size: 12 });
    return { k: 'rect', cx: it.x, cy: it.y, w, h };
  };

  D.init = function (g, it) {
    el('circle', { cx: it.x, cy: it.y, r: 8, class: 'solid' }, g);
    return { k: 'ell', cx: it.x, cy: it.y, w: 16, h: 16 };
  };
  D.final = function (g, it) {
    el('circle', { cx: it.x, cy: it.y, r: 11, class: 'ring' }, g);
    el('circle', { cx: it.x, cy: it.y, r: 6.5, class: 'solid' }, g);
    return { k: 'ell', cx: it.x, cy: it.y, w: 22, h: 22 };
  };
  D.flowfinal = function (g, it) {
    el('circle', { cx: it.x, cy: it.y, r: 10, class: 'ring' }, g);
    el('path', { d: `M${it.x - 7},${it.y - 7} L${it.x + 7},${it.y + 7} M${it.x + 7},${it.y - 7} L${it.x - 7},${it.y + 7}`, class: 'stroke' }, g);
    return { k: 'ell', cx: it.x, cy: it.y, w: 20, h: 20 };
  };
  D.dec = function (g, it) {
    const s = it.s || 14;
    el('path', { d: `M${it.x},${it.y - s} L${it.x + s},${it.y} L${it.x},${it.y + s} L${it.x - s},${it.y} Z`, class: 'box' }, g);
    if (it.name) txt(g, it.x + s + 4, it.y - s, it.name, { anchor: 'start', size: 11, halo: true });
    return { k: 'dia', cx: it.x, cy: it.y, w: 2 * s, h: 2 * s };
  };
  D.bar = function (g, it) {
    const w = it.w || 120, h = it.h || 6;
    el('rect', { x: it.x - w / 2, y: it.y - h / 2, width: w, height: h, class: 'solid' }, g);
    return { k: 'rect', cx: it.x, cy: it.y, w, h };
  };
  D.lane = function (g, it) {
    const grp = el('g', { class: 'lane' }, g);
    el('rect', { x: it.x, y: it.y, width: it.w, height: it.h, class: 'lanebox' }, grp);
    el('rect', { x: it.x, y: it.y, width: it.w, height: 26, class: 'lanehead' }, grp);
    txt(grp, it.x + it.w / 2, it.y + 13, it.name, { bold: true });
    return null;
  };

  // ícones de classes de análise
  function anaIcon(g, it, kind) {
    const x = it.x, y = it.y, r = 16;
    const grp = el('g', { class: 'ana ' + kind }, g);
    el('circle', { cx: x, cy: y, r, class: 'box' }, grp);
    if (kind === 'bnd') el('path', { d: `M${x - 28},${y - 13} V${y + 13} M${x - 28},${y} H${x - r}`, class: 'stroke' }, grp);
    if (kind === 'ctl') el('path', { d: `M${x + 1},${y - r} l7,-5 M${x + 1},${y - r} l7,5`, class: 'stroke' }, grp);
    if (kind === 'ent') el('path', { d: `M${x - r},${y + r} H${x + r}`, class: 'stroke' }, grp);
    txt(grp, x, y + r + 12, it.name, { size: 11.5, underline: it.underline, halo: true });
    if (kind === 'bnd') return { k: 'rect', cx: x - 6, cy: y, w: 46, h: 34 };
    return { k: 'ell', cx: x, cy: y, w: 2 * r + 2, h: 2 * r + 2 };
  }
  D.bnd = (g, it) => anaIcon(g, it, 'bnd');
  D.ctl = (g, it) => anaIcon(g, it, 'ctl');
  D.ent = (g, it) => anaIcon(g, it, 'ent');

  // caixa com estereótipo (alternativa 2 das classes de análise)
  D.sbox = function (g, it) {
    const w = it.w || 120, h = it.h || 50;
    const grp = el('g', { class: 'cls' }, g);
    el('rect', { x: it.x, y: it.y, width: w, height: h, class: 'box' }, grp);
    txt(grp, it.x + 10, it.y + 14, '«' + it.stereo + '»', { anchor: 'start', size: 10.5 });
    txt(grp, it.x + 10, it.y + 32, it.name, { anchor: 'start', bold: true });
    const sub = el('g', { transform: `translate(${it.x + w - 20},${it.y + h / 2}) scale(0.55)` }, grp);
    anaIcon(sub, { x: 0, y: 0, name: '' }, it.kind);
    return { k: 'rect', cx: it.x + w / 2, cy: it.y + h / 2, w, h };
  };

  // linha de vida (sequência)
  D.life = function (g, it) {
    const w = it.w || 120, x = it.x, y = it.y, len = it.len || 300;
    const grp = el('g', { class: 'life' }, g);
    let bottom;
    if (it.kind === 'actor') {
      D.actor(grp, { x, y, name: it.name });
      bottom = y + 74;
    } else {
      el('rect', { x: x - w / 2, y, width: w, height: 32, class: 'box' }, grp);
      txt(grp, x, y + 16, it.name, { bold: true, size: 11.5, underline: it.underline });
      bottom = y + 32;
    }
    el('line', { x1: x, y1: bottom, x2: x, y2: y + len, class: 'dashed' }, grp);
    if (it.destroy) el('path', { d: `M${x - 9},${y + len - 9} l18,18 M${x + 9},${y + len - 9} l-18,18`, class: 'stroke thick' }, grp);
    return { k: 'rect', cx: x, cy: y + 16, w, h: 32 };
  };
  D.act = function (g, it) {
    el('rect', { x: it.x - 6, y: it.y1, width: 12, height: it.y2 - it.y1, class: 'activation' }, g);
    return null;
  };
  D.msg = function (g, it) {
    const k = it.k || 'sync';
    const grp = el('g', { class: 'msg' }, g);
    if (k === 'self') {
      const x = it.x1, y = it.y, dy = it.dy || 22;
      el('path', { d: `M${x},${y} H${x + 34} V${y + dy} H${x + 2}`, class: 'stroke', 'marker-end': 'url(#m-filled)' }, grp);
      txt(grp, x + 40, y + dy / 2, it.label, { anchor: 'start', size: 11.5, halo: true });
      return null;
    }
    el('line', {
      x1: it.x1, y1: it.y, x2: it.x2, y2: it.y,
      class: k === 'reply' ? 'dashed' : 'stroke',
      'marker-end': k === 'sync' ? 'url(#m-filled)' : 'url(#m-open)'
    }, grp);
    const mid = (it.x1 + it.x2) / 2;
    txt(grp, mid + (it.lx || 0), it.y - 9, it.label, { size: 11.5, halo: true });
    return null;
  };
  D.frag = function (g, it) {
    const grp = el('g', { class: 'frag' }, g);
    el('rect', { x: it.x, y: it.y, width: it.w, height: it.h, class: 'framebox' }, grp);
    const lw = it.op.length * 7 + 22;
    el('path', { d: `M${it.x},${it.y + 18} H${it.x + lw - 7} L${it.x + lw},${it.y + 11} V${it.y}`, class: 'framebox' }, grp);
    txt(grp, it.x + 6, it.y + 9, it.op, { anchor: 'start', size: 11, bold: true });
    if (it.guard) txt(grp, it.x + lw + 8, it.y + 12, it.guard, { anchor: 'start', size: 11, cls: 'guard', halo: true });
    (it.divs || []).forEach((d) => {
      el('line', { x1: it.x, y1: d.y, x2: it.x + it.w, y2: d.y, class: 'dashed' }, grp);
      if (d.guard) txt(grp, it.x + 8, d.y + 12, d.guard, { anchor: 'start', size: 11, cls: 'guard', halo: true });
    });
    return null;
  };

  // mensagem do diagrama de comunicação: seta curta + rótulo
  D.cm = function (g, it) {
    const a = ((it.a || 0) * Math.PI) / 180, L = it.len || 30;
    const x2 = it.x + Math.cos(a) * L, y2 = it.y + Math.sin(a) * L;
    el('line', { x1: it.x, y1: it.y, x2, y2, class: 'stroke', 'marker-end': 'url(#m-filled)' }, g);
    const off = it.lo || [0, -12];
    txt(g, (it.x + x2) / 2 + off[0], (it.y + y2) / 2 + off[1], it.label, { size: 11.5, anchor: it.anchor || 'middle', halo: true });
    return null;
  };

  D.node = function (g, it) {
    const { x, y, w, h } = it, d = 12;
    const grp = el('g', { class: 'node' }, g);
    el('path', { d: `M${x},${y} l${d},-${d} h${w} v${h} l-${d},${d}`, class: 'box side' }, grp);
    el('path', { d: `M${x},${y} l${d},-${d} h${w} l-${d},${d} Z`, class: 'box top' }, grp);
    el('rect', { x, y, width: w, height: h, class: 'box' }, grp);
    txt(grp, x + 8, y + 15, it.name, { anchor: 'start', bold: true, underline: it.instance });
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2, w, h };
  };
  D.comp = function (g, it) {
    const { x, y } = it, w = it.w || 150, h = it.h || 56;
    const grp = el('g', { class: 'comp' }, g);
    el('rect', { x, y, width: w, height: h, class: 'box' }, grp);
    const ix = x + w - 24, iy = y + 8;
    el('rect', { x: ix, y: iy, width: 14, height: 16, class: 'box' }, grp);
    el('rect', { x: ix - 4, y: iy + 3, width: 8, height: 4, class: 'box' }, grp);
    el('rect', { x: ix - 4, y: iy + 9, width: 8, height: 4, class: 'box' }, grp);
    const ny = it.top ? y + 22 : y + h / 2;
    if (it.stereo) txt(grp, x + (w - 20) / 2, ny - 8, '«' + it.stereo + '»', { size: 10.5 });
    txt(grp, x + (w - 20) / 2, ny + (it.stereo ? 7 : 0), it.name, { bold: true, underline: it.instance });
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2, w, h };
  };
  D.artifact = function (g, it) {
    const { x, y } = it, w = it.w || 150, h = it.h || 44;
    const grp = el('g', { class: 'artifact' }, g);
    el('rect', { x, y, width: w, height: h, class: 'box' }, grp);
    const ix = x + w - 20, iy = y + 6;
    el('path', { d: `M${ix},${iy} h8 l5,5 v12 h-13 Z M${ix + 8},${iy} v5 h5`, class: 'boxline' }, grp);
    txt(grp, x + (w - 14) / 2, y + h / 2 - 7, '«artifact»', { size: 10.5 });
    txt(grp, x + (w - 14) / 2, y + h / 2 + 8, it.name, { bold: true, size: 11.5 });
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2, w, h };
  };
  D.pkg = function (g, it) {
    const { x, y, w, h } = it, tw = it.tw || Math.max(60, it.name.length * 7.5 + 16);
    const grp = el('g', { class: 'pkg' }, g);
    el('rect', { x, y: y - 18, width: tw, height: 18, class: 'box' }, grp);
    el('rect', { x, y, width: w, height: h, class: 'box' }, grp);
    if (it.inTab) txt(grp, x + 8, y - 9, it.name, { anchor: 'start', bold: true, size: 11.5 });
    else txt(grp, x + w / 2, y + (it.top ? 16 : h / 2), it.name, { bold: true });
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2 - 9, w, h: h + 18 };
  };
  D.lolli = function (g, it) {
    const a = ((it.a || 0) * Math.PI) / 180, L = it.len || 22;
    const ex = it.x + Math.cos(a) * L, ey = it.y + Math.sin(a) * L;
    el('line', { x1: it.x, y1: it.y, x2: ex, y2: ey, class: 'stroke' }, g);
    if (it.socket) {
      const r = 9, st = a + Math.PI / 2, en = a - Math.PI / 2;
      const cx = ex + Math.cos(a) * r, cy = ey + Math.sin(a) * r;
      el('path', { d: `M${cx + Math.cos(st) * r},${cy + Math.sin(st) * r} A${r},${r} 0 0 1 ${cx + Math.cos(en) * r},${cy + Math.sin(en) * r}`, class: 'stroke' }, g);
    } else {
      const cx = ex + Math.cos(a) * 7, cy = ey + Math.sin(a) * 7;
      el('circle', { cx, cy, r: 7, class: 'box' }, g);
    }
    if (it.label) {
      const lo = it.lo || [0, -16];
      txt(g, ex + lo[0], ey + lo[1], it.label, { size: 11, halo: true });
    }
    return null;
  };
  D.qual = function (g, it) {
    const w = it.w || 110, h = it.h || 22;
    el('rect', { x: it.x, y: it.y, width: w, height: h, class: 'box' }, g);
    txt(g, it.x + w / 2, it.y + h / 2 + 1, it.name, { size: 11.5 });
    return { k: 'rect', cx: it.x + w / 2, cy: it.y + h / 2, w, h };
  };
  D.port = function (g, it) {
    el('rect', { x: it.x - 6, y: it.y - 6, width: 12, height: 12, class: 'box' }, g);
    return { k: 'rect', cx: it.x, cy: it.y, w: 12, h: 12 };
  };
  D.note = function (g, it) {
    const { x, y, w, h } = it;
    const grp = el('g', { class: 'note' }, g);
    el('path', { d: `M${x},${y} H${x + w - 12} L${x + w},${y + 12} V${y + h} H${x} Z M${x + w - 12},${y} V${y + 12} H${x + w}`, class: 'notebox' }, grp);
    txt(grp, x + 8, y + h / 2, it.text, { anchor: 'start', size: 11 });
    return { k: 'rect', cx: x + w / 2, cy: y + h / 2, w, h };
  };
  D.text = function (g, it) {
    txt(g, it.x, it.y, it.s, { anchor: it.anchor || 'middle', size: it.size, bold: it.bold, italic: it.italic, cls: it.cls, halo: it.halo !== false, underline: it.underline });
    return null;
  };
  D.path = function (g, it) {
    el('path', { d: it.d, class: it.cls || 'stroke', 'marker-end': it.end ? `url(#m-${it.end})` : null, 'marker-start': it.start ? `url(#m-${it.start})` : null }, g);
    return null;
  };
  D.rect = function (g, it) {
    el('rect', { x: it.x, y: it.y, width: it.w, height: it.h, rx: it.rx || 0, class: it.cls || 'box' }, g);
    return null;
  };
  D.callout = function (g, it) {
    const grp = el('g', { class: 'callout' }, g);
    el('circle', { cx: it.x, cy: it.y, r: 10 }, grp);
    txt(grp, it.x, it.y + 0.5, String(it.n), { size: 11, bold: true });
    return null;
  };

  // ---------- arestas ----------
  const EDGE = {
    assoc: { cls: 'stroke' },
    link: { cls: 'stroke' },
    nav: { cls: 'stroke', end: 'open' },
    dep: { cls: 'dashed', end: 'open' },
    gen: { cls: 'stroke', end: 'tri' },
    real: { cls: 'dashed', end: 'tri' },
    agg: { cls: 'stroke', start: 'dia-o' },
    comp: { cls: 'stroke', start: 'dia-f' },
    include: { cls: 'dashed', end: 'open', label: '«include»' },
    extend: { cls: 'dashed', end: 'open', label: '«extend»' },
    trans: { cls: 'stroke', end: 'open' },
    flow: { cls: 'stroke', end: 'open' },
    dashed: { cls: 'dashed' },
    manifest: { cls: 'dashed', end: 'open', label: '«manifest»' },
    deleg: { cls: 'stroke', end: 'open', label: '«delegate»' },
    comm: { cls: 'stroke' }
  };

  function drawEdge(g, it, shapes, gLab) {
    const A = shapes[it.from], B = shapes[it.to];
    if (!A || !B) { console.warn('aresta sem extremidade', it); return; }
    const kind = EDGE[it.k || 'assoc'];
    const ca = [A.cx + (it.fo ? it.fo[0] : 0), A.cy + (it.fo ? it.fo[1] : 0)];
    const cb = [B.cx + (it.to_ ? it.to_[0] : 0), B.cy + (it.to_ ? it.to_[1] : 0)];
    const pts = it.pts || [];
    const p0 = clip(A, ca, pts.length ? pts[0] : cb);
    const pn = clip(B, cb, pts.length ? pts[pts.length - 1] : ca);
    const all = [p0, ...pts, pn];
    const d = 'M' + all.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L');
    const grpL = el('g', { class: 'edge' }, g);
    const grp = el('g', { class: 'elabels' }, gLab);
    el('path', {
      d, class: kind.cls + ' edgeline' + (it.thick ? ' thick' : ''), fill: 'none',
      'marker-end': kind.end ? `url(#m-${kind.end})` : null,
      'marker-start': kind.start ? `url(#m-${kind.start})` : null
    }, grpL);

    // rótulo principal
    const label = it.label !== undefined ? it.label : kind.label;
    if (label) {
      let pa, pb;
      const segs = all.length - 1;
      const si = it.seg !== undefined ? it.seg : Math.floor(segs / 2);
      pa = all[si]; pb = all[si + 1];
      let mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2;
      const lo = it.lo || [0, -10];
      txt(grp, mx + lo[0], my + lo[1], label, { size: 11.5, halo: true, cls: it.lcls || (/^\[/.test(label) ? 'guard' : '') , anchor: it.la || 'middle'});
    }
    // multiplicidades e papéis nas pontas
    function endLabel(p, q, s, off, defSide) {
      if (!s) return;
      const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      const along = 12 + Math.abs(ux) * s.length * 3.3 + Math.abs(uy) * 4;
      let x = p[0] + ux * along + (-uy) * 11 * defSide, y = p[1] + uy * along + ux * 11 * defSide;
      if (off) { x = p[0] + off[0]; y = p[1] + off[1]; }
      txt(grp, x, y, s, { size: 11.5, halo: true, cls: 'mult' });
    }
    const n1 = all[1], n2 = all[all.length - 2];
    endLabel(p0, n1, it.m1, it.m1o, 1);
    endLabel(pn, n2, it.m2, it.m2o, -1);
    endLabel(p0, n1, it.r1, it.r1o, -1);
    endLabel(pn, n2, it.r2, it.r2o, 1);
    return { p0, pn, all };
  }

  function ensureDefs() {
    if (document.getElementById('uml-defs')) return;
    const s = el('svg', { id: 'uml-defs', width: 0, height: 0, style: 'position:absolute;width:0;height:0', 'aria-hidden': 'true' });
    const defs = el('defs', {}, s);
    const mk = (id, w, h, rx, ry, inner) => {
      const m = el('marker', { id, markerWidth: w, markerHeight: h, refX: rx, refY: ry, orient: id.startsWith('m-dia') ? 'auto' : 'auto-start-reverse', markerUnits: 'userSpaceOnUse' }, defs);
      m.innerHTML = inner;
    };
    mk('m-open', 14, 14, 12, 7, '<path d="M1,1 L12,7 L1,13" class="mk-open"/>');
    mk('m-filled', 12, 12, 11, 6, '<path d="M0,0 L11,6 L0,12 Z" class="mk-filled"/>');
    mk('m-tri', 18, 18, 16, 9, '<path d="M1,1 L16,9 L1,17 Z" class="mk-tri"/>');
    mk('m-dia-o', 24, 14, 1, 7, '<path d="M1,7 L11,1 L21,7 L11,13 Z" class="mk-dia-o"/>');
    mk('m-dia-f', 24, 14, 1, 7, '<path d="M1,7 L11,1 L21,7 L11,13 Z" class="mk-dia-f"/>');
    document.body.insertBefore(s, document.body.firstChild);
  }

  function draw(id, spec) {
    ensureDefs();
    const svg = typeof id === 'string' ? document.getElementById(id) : id;
    svg.setAttribute('viewBox', `0 0 ${spec.w} ${spec.h}`);
    svg.setAttribute('class', (svg.getAttribute('class') || '') + ' uml');
    svg.setAttribute('role', 'img');
    if (spec.maxw !== false) svg.style.maxWidth = (spec.maxw || spec.w) + 'px';
    const gEdges = el('g', { class: 'edges' }, svg);
    const gNodes = el('g', { class: 'nodes' }, svg);
    const gTop = el('g', { class: 'top' }, svg);
    const shapes = {};
    const edges = [];
    for (const it of spec.items) {
      if (it.t === 'edge') { edges.push(it); continue; }
      const fn = D[it.t];
      if (!fn) { console.warn('tipo desconhecido', it.t); continue; }
      const layer = it.t === 'callout' ? gTop : (it.container || ['boundary', 'frame', 'lane', 'frag'].includes(it.t) ? gEdges : gNodes);
      const sh = fn(layer, it);
      if (it.id && sh) shapes[it.id] = sh;
    }
    // fronteiras/molduras ficam atrás das arestas
    for (const e of edges) drawEdge(gEdges, e, shapes, gTop);
  }

  window.UML = { draw };
})();
