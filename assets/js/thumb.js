/* TubeKit — Thumbnail studio */
(function () {
  'use strict';
  var TK = window.TK;

  var canvas, ctx, shell;
  var state = {
    presetId: 'cider',
    colors: ['#2A0410', '#8E0C24', '#FF3B52'],
    angle: 120,
    decor: 'rays',
    dim: 14,
    vignette: 36,
    bg: { img: null, x: 0, y: 0, scale: 1, brightness: 100, contrast: 100, saturate: 100, blur: 0 },
    layers: [],
    stickers: [],
    selId: null
  };
  var lastBounds = {};
  var undoStack = [];
  var drag = null;
  var feed = { device: 'pc', theme: 'dark' };
  var feedTitleDirty = false;
  var W = 1280, H = 720;

  /* ================= background ================= */
  function drawDecor(decor) {
    ctx.save();
    if (decor === 'rays') {
      ctx.translate(W, 0);
      ctx.rotate(-0.42);
      for (var i = 0; i < 6; i++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.035 + i * 0.006) + ')';
        ctx.fillRect(-260 + i * 150, -400, 46 + i * 12, 1400);
      }
    } else if (decor === 'grid') {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (var x = 0; x <= W; x += 80) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, H); ctx.stroke(); }
      for (var y = 0; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }
      var g = ctx.createLinearGradient(0, H, W, 0);
      g.addColorStop(0, 'rgba(255,197,61,0)');
      g.addColorStop(.5, 'rgba(255,197,61,.12)');
      g.addColorStop(1, 'rgba(255,197,61,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else if (decor === 'glow') {
      var g1 = ctx.createRadialGradient(W * 0.16, H * 0.1, 0, W * 0.16, H * 0.1, W * 0.55);
      g1.addColorStop(0, 'rgba(0,212,255,0.20)'); g1.addColorStop(1, 'rgba(0,212,255,0)');
      ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
      var g2 = ctx.createRadialGradient(W * 0.88, H * 0.95, 0, W * 0.88, H * 0.95, W * 0.5);
      g2.addColorStop(0, 'rgba(255,90,120,0.22)'); g2.addColorStop(1, 'rgba(255,90,120,0)');
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    } else if (decor === 'streaks') {
      for (var j = 0; j < 12; j++) {
        var w = 200 + Math.random() * 420;
        ctx.fillStyle = 'rgba(0,212,255,' + (0.03 + Math.random() * 0.05) + ')';
        ctx.fillRect(W - w - Math.random() * 120, j * 62 + Math.random() * 20, w, 2 + Math.random() * 3);
      }
      var g3 = ctx.createLinearGradient(W, 0, W * 0.35, H);
      g3.addColorStop(0, 'rgba(0,212,255,.16)'); g3.addColorStop(1, 'rgba(0,212,255,0)');
      ctx.fillStyle = g3; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  function drawBackground() {
    var bg = state.bg;
    if (bg.img) {
      var iw = bg.img.naturalWidth || bg.img.width;
      var ih = bg.img.naturalHeight || bg.img.height;
      var cover = Math.max(W / iw, H / ih);
      var overscan = bg.blur > 0 ? 1 + Math.min(0.14, bg.blur / 140) : 1;
      var s = cover * bg.scale * overscan;
      var dw = iw * s, dh = ih * s;
      var cx = W / 2 + bg.x, cy = H / 2 + bg.y;
      ctx.save();
      var f = 'brightness(' + bg.brightness + '%) contrast(' + bg.contrast + '%) saturate(' + bg.saturate + '%)';
      if (bg.blur > 0) f += ' blur(' + bg.blur + 'px)';
      ctx.filter = f;
      ctx.drawImage(bg.img, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      ctx.filter = 'none';
    } else {
      var col = state.colors;
      if (col && col.length) {
        ctx.fillStyle = TK.angleGradient(ctx, W, H, state.angle, col);
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#12151C'; ctx.fillRect(0, 0, W, H);
      }
      drawDecor(state.decor);
    }

    if (state.dim > 0) {
      ctx.fillStyle = 'rgba(0,0,0,' + (state.dim / 100) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (state.vignette > 0) {
      var v = state.vignette / 100 * 0.92;
      var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, W * 0.72);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.62, 'rgba(0,0,0,' + (v * 0.35) + ')');
      vg.addColorStop(1, 'rgba(0,0,0,' + v + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
  }

  /* ================= text layout & draw ================= */
  function setFont(layer) {
    ctx.font = layer.weight + ' ' + layer.size + 'px "' + layer.font + '", "Noto Sans KR", sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (layer.letterSpacing || 0) + 'px';
  }
  function resetSpacing() {
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  function measureLines(layer) {
    setFont(layer);
    var maxW = layer.maxWidth || 1100;
    var paras = String(layer.text == null ? '' : layer.text).split('\n');
    var lines = [];
    for (var i = 0; i < paras.length; i++) {
      var para = paras[i];
      if (para === '') { lines.push(''); continue; }
      var words = para.split(' ');
      var cur = '';
      for (var w = 0; w < words.length; w++) {
        var test = cur ? cur + ' ' + words[w] : words[w];
        if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = words[w]; }
        else { cur = test; }
        // hard-break a single very long word
        while (ctx.measureText(cur).width > maxW && cur.length > 1) {
          var cut = cur.length - 1;
          while (cut > 1 && ctx.measureText(cur.slice(0, cut)).width > maxW) cut--;
          lines.push(cur.slice(0, cut));
          cur = cur.slice(cut);
        }
      }
      lines.push(cur);
    }
    var widths = lines.map(function (l) { return ctx.measureText(l).width; });
    var lineH = layer.size * (layer.lineHeight || 1.16);
    var maxLineW = 0;
    for (var k = 0; k < widths.length; k++) maxLineW = Math.max(maxLineW, widths[k]);
    return { lines: lines, widths: widths, lineH: lineH, w: maxLineW, h: lineH * lines.length };
  }

  function drawTextLayer(layer) {
    if (!layer.visible || !String(layer.text || '').trim()) { lastBounds[layer.id] = null; return; }
    var m = measureLines(layer);
    var blockW = Math.max(m.w, 1);
    var blockH = Math.max(m.h, layer.size);
    var anchorX = layer.align === 'left' ? layer.x : layer.align === 'right' ? layer.x - blockW : layer.x - blockW / 2;
    var top = layer.y;
    var cx = anchorX + blockW / 2, cy = top + blockH / 2;

    ctx.save();
    ctx.globalAlpha = layer.opacity == null ? 1 : layer.opacity;
    if (layer.rotate) {
      ctx.translate(cx, cy);
      ctx.rotate(layer.rotate * Math.PI / 180);
      ctx.translate(-cx, -cy);
    }
    setFont(layer);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    var padX = layer.box ? (layer.boxPadX || 24) : 0;
    var padY = layer.box ? (layer.boxPadY || 12) : 0;

    // background box (whole block)
    if (layer.box) {
      TK.roundRect(ctx, anchorX - padX, top - padY, blockW + padX * 2, blockH + padY * 2 - (m.lineH - layer.size), layer.boxRadius || 12);
      ctx.fillStyle = layer.boxColor || '#FF2E4C';
      ctx.fill();
    }

    for (var i = 0; i < m.lines.length; i++) {
      var line = m.lines[i];
      if (!line) continue;
      var lw = m.widths[i];
      var lx = layer.align === 'left' ? anchorX : layer.align === 'right' ? anchorX + blockW - lw : anchorX + (blockW - lw) / 2;
      var lineTop = top + i * m.lineH;
      var drawY = lineTop + (m.lineH - layer.size) / 2;

      // marker highlight per line
      if (layer.highlight) {
        var hy = lineTop + (m.lineH - layer.size) / 2 - layer.size * 0.06;
        var hh = layer.size * 1.1;
        ctx.save();
        ctx.globalAlpha = (layer.opacity == null ? 1 : layer.opacity) * 0.92;
        ctx.fillStyle = layer.highlightColor || '#FFE94A';
        TK.roundRect(ctx, lx - layer.size * 0.14, hy, lw + layer.size * 0.28, hh, layer.size * 0.12);
        ctx.fill();
        ctx.restore();
      }

      // glow pass
      if (layer.glow) {
        ctx.save();
        ctx.shadowColor = layer.glowColor || '#00D4FF';
        ctx.shadowBlur = layer.glowBlur || 36;
        ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = layer.color1 || '#fff';
        ctx.fillText(line, lx, drawY);
        ctx.restore();
      }

      // stroke
      if (layer.strokeWidth > 0) {
        ctx.save();
        if (layer.shadow) {
          ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,.6)';
          ctx.shadowBlur = layer.shadowBlur || 24;
          ctx.shadowOffsetY = layer.shadowY || 8;
        }
        ctx.strokeStyle = layer.strokeColor || '#000';
        ctx.lineWidth = layer.strokeWidth * 2;
        ctx.strokeText(line, lx, drawY);
        ctx.restore();
      }

      // fill
      ctx.save();
      if (layer.shadow) {
        ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,.6)';
        ctx.shadowBlur = layer.shadowBlur || 24;
        ctx.shadowOffsetY = layer.shadowY || 8;
      }
      if (layer.gradient) {
        var g = ctx.createLinearGradient(lx, drawY, lx + Math.max(lw, 1), drawY + layer.size);
        g.addColorStop(0, layer.color1 || '#fff');
        g.addColorStop(1, layer.color2 || '#fff');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = layer.color1 || '#fff';
      }
      ctx.fillText(line, lx, drawY);
      ctx.restore();
    }
    resetSpacing();
    ctx.restore();

    lastBounds[layer.id] = {
      x: anchorX - padX - layer.size * 0.08,
      y: top - padY,
      w: blockW + padX * 2 + layer.size * 0.16,
      h: blockH + padY * 2 - (m.lineH - layer.size)
    };
  }

  /* ================= stickers ================= */
  function drawBadge(st, s) {
    var fs = 44 * s;
    ctx.save();
    ctx.font = '900 ' + fs + 'px "Noto Sans KR", sans-serif';
    var tw = ctx.measureText(st.label || '속보').width;
    var padX = 24 * s, padY = 12 * s;
    var w = tw + padX * 2, h = fs + padY * 2;
    ctx.translate(st.x, st.y);
    ctx.rotate((st.rotate || 0) * Math.PI / 180);
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    TK.roundRect(ctx, -w / 2, -h / 2, w, h, 12 * s);
    ctx.fillStyle = st.color || '#FF2E4C';
    ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = TK.isDark(st.color) ? '#FFFFFF' : '#101214';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(st.label || '속보', 0, fs * 0.04);
    ctx.restore();
    lastBounds[st.id] = { x: st.x - w / 2, y: st.y - h / 2, w: w, h: h };
  }

  function drawArrowShape(st, s) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate((st.rotate || 0) * Math.PI / 180);
    ctx.scale(s, s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = st.color || '#FFD400';
    ctx.shadowColor = 'rgba(0,0,0,.5)';
    ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(-100, 66);
    ctx.bezierCurveTo(-20, 92, 54, 44, 76, -44);
    ctx.stroke();
    // arrow head
    var ang = Math.atan2(-88, 22);
    var hx = 76, hy = -44, len = 44;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(ang - 0.55) * len, hy - Math.sin(ang - 0.55) * len);
    ctx.lineTo(hx, hy);
    ctx.lineTo(hx - Math.cos(ang + 0.55) * len, hy - Math.sin(ang + 0.55) * len);
    ctx.stroke();
    ctx.restore();
    lastBounds[st.id] = { x: st.x - 120 * s, y: st.y - 90 * s, w: 240 * s, h: 190 * s };
  }

  function drawCircleShape(st, s) {
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate((st.rotate || 0) * Math.PI / 180);
    ctx.strokeStyle = st.color || '#FF2E4C';
    ctx.lineWidth = 12 * s;
    ctx.globalAlpha = .95;
    ctx.beginPath();
    ctx.ellipse(0, 0, 205 * s, 132 * s, 0, -0.15, Math.PI * 2 - 0.25);
    ctx.stroke();
    ctx.globalAlpha = .5;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.ellipse(4 * s, 3 * s, 212 * s, 137 * s, 0.04, -0.4, Math.PI * 2 - 0.05);
    ctx.stroke();
    ctx.restore();
    lastBounds[st.id] = { x: st.x - 225 * s, y: st.y - 150 * s, w: 450 * s, h: 300 * s };
  }

  function drawBoxShape(st, s) {
    var w = 400 * s, h = 210 * s;
    ctx.save();
    ctx.translate(st.x, st.y);
    ctx.rotate((st.rotate || 0) * Math.PI / 180);
    ctx.strokeStyle = st.color || '#00D4FF';
    ctx.lineWidth = 8 * s;
    ctx.shadowColor = TK.hexA(st.color || '#00D4FF', .5);
    ctx.shadowBlur = 22;
    TK.roundRect(ctx, -w / 2, -h / 2, w, h, 18 * s);
    ctx.stroke();
    ctx.restore();
    lastBounds[st.id] = { x: st.x - w / 2, y: st.y - h / 2, w: w, h: h };
  }

  function drawStickers() {
    for (var i = 0; i < state.stickers.length; i++) {
      var st = state.stickers[i];
      if (!st.visible) { lastBounds[st.id] = null; continue; }
      if (st.kind === 'badge') drawBadge(st, st.scale || 1);
      else if (st.kind === 'arrow') drawArrowShape(st, st.scale || 1);
      else if (st.kind === 'circle') drawCircleShape(st, st.scale || 1);
      else if (st.kind === 'box') drawBoxShape(st, st.scale || 1);
    }
  }

  /* ================= selection overlay ================= */
  function drawSelection() {
    var item = getSelected();
    if (!item) return;
    var b = lastBounds[item.id];
    if (!b) return;
    ctx.save();
    ctx.setLineDash([9, 7]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,212,255,.95)';
    ctx.shadowColor = 'rgba(0,212,255,.6)';
    ctx.shadowBlur = 10;
    ctx.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10);
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    var pts = [[b.x - 5, b.y - 5], [b.x + b.w + 5, b.y - 5], [b.x - 5, b.y + b.h + 5], [b.x + b.w + 5, b.y + b.h + 5]];
    ctx.fillStyle = '#0B0D12';
    ctx.strokeStyle = '#00D4FF';
    ctx.lineWidth = 2;
    for (var i = 0; i < pts.length; i++) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 5.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    if (item.kind) {
      // sticker resize handle
      ctx.beginPath();
      ctx.arc(b.x + b.w + 5, b.y + b.h + 5, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#00D4FF'; ctx.fill();
      ctx.strokeStyle = '#041219'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.x + b.w + 1, b.y + b.h + 9);
      ctx.lineTo(b.x + b.w + 9, b.y + b.h + 1);
      ctx.strokeStyle = '#041219'; ctx.stroke();
    }
    ctx.restore();
  }

  /* ================= render ================= */
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    for (var i = 0; i < state.layers.length; i++) drawTextLayer(state.layers[i]);
    drawStickers();
    drawSelection();
  }

  function drawScene(showSelection) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    for (var i = 0; i < state.layers.length; i++) drawTextLayer(state.layers[i]);
    drawStickers();
    if (showSelection) drawSelection();
  }

  var rafPending = false;
  function schedule() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(function () { rafPending = false; render(); });
  }

  /* ================= selection / dragging ================= */
  function getSelected() {
    if (!state.selId) return null;
    for (var i = 0; i < state.layers.length; i++) if (state.layers[i].id === state.selId) return state.layers[i];
    for (var j = 0; j < state.stickers.length; j++) if (state.stickers[j].id === state.selId) return state.stickers[j];
    return null;
  }
  function select(id) {
    state.selId = id;
    renderLayerList();
    renderProps();
    schedule();
  }

  function canvasPoint(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) };
  }

  function hitTest(p) {
    var i, b;
    for (i = state.stickers.length - 1; i >= 0; i--) {
      b = lastBounds[state.stickers[i].id];
      if (b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return state.stickers[i];
    }
    for (i = state.layers.length - 1; i >= 0; i--) {
      b = lastBounds[state.layers[i].id];
      if (b && p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return state.layers[i];
    }
    return null;
  }

  function nearHandle(item, p) {
    var b = lastBounds[item.id];
    if (!b || !item.kind) return false;
    var hx = b.x + b.w + 5, hy = b.y + b.h + 5;
    return Math.hypot(p.x - hx, p.y - hy) < 26;
  }

  function onPointerDown(ev) {
    if (ev.button !== undefined && ev.button !== 0) return;
    var p = canvasPoint(ev);
    var item = hitTest(p);
    hideCanvasHint();
    if (item) {
      select(item.id);
      var b = lastBounds[item.id];
      if (item.kind && nearHandle(item, p)) {
        drag = { mode: 'resize', id: item.id, cx: b.x + b.w / 2, cy: b.y + b.h / 2, startDist: Math.max(10, Math.hypot(p.x - (b.x + b.w / 2), p.y - (b.y + b.h / 2))), startScale: item.scale || 1 };
      } else {
        drag = { mode: 'move', id: item.id, sx: p.x, sy: p.y, ox: item.x, oy: item.y, isSticker: !!item.kind };
      }
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { }
      ev.preventDefault();
      return;
    }
    if (state.bg.img) {
      drag = { mode: 'bgmove', sx: p.x, sy: p.y, ox: state.bg.x, oy: state.bg.y };
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) { }
      ev.preventDefault();
      return;
    }
    select(null);
  }

  function onPointerMove(ev) {
    var p = canvasPoint(ev);
    if (!drag) {
      var it = hitTest(p);
      if (it && it.kind && nearHandle(it, p)) canvas.style.cursor = 'nwse-resize';
      else if (it) canvas.style.cursor = 'grab';
      else if (state.bg.img) canvas.style.cursor = 'move';
      else canvas.style.cursor = 'default';
      return;
    }
    if (drag.mode === 'move') {
      var item = getById(drag.id);
      if (!item) return;
      item.x = TK.clamp(drag.ox + (p.x - drag.sx), -260, W + 260);
      item.y = TK.clamp(drag.oy + (p.y - drag.sy), -200, H + 200);
      schedule();
    } else if (drag.mode === 'bgmove') {
      state.bg.x = drag.ox + (p.x - drag.sx);
      state.bg.y = drag.oy + (p.y - drag.sy);
      schedule();
    } else if (drag.mode === 'resize') {
      var st = getById(drag.id);
      if (!st) return;
      var d = Math.hypot(p.x - drag.cx, p.y - drag.cy);
      st.scale = TK.clamp(drag.startScale * (d / drag.startDist), 0.25, 4);
      renderPropsValues();
      schedule();
    }
    ev.preventDefault();
  }

  function onPointerUp() {
    if (drag) {
      if (drag.mode !== 'move' || true) pushUndo();
      drag = null;
      canvas.style.cursor = 'default';
      schedule();
    }
  }

  function getById(id) {
    for (var i = 0; i < state.layers.length; i++) if (state.layers[i].id === id) return state.layers[i];
    for (var j = 0; j < state.stickers.length; j++) if (state.stickers[j].id === id) return state.stickers[j];
    return null;
  }

  function onWheel(ev) {
    if (!state.bg.img) return;
    ev.preventDefault();
    var f = ev.deltaY > 0 ? 0.94 : 1.06;
    state.bg.scale = TK.clamp(state.bg.scale * f, 0.5, 3.5);
    schedule();
  }

  function hideCanvasHint() {
    var h = document.getElementById('thumbCanvasHint');
    if (h) h.classList.add('gone');
  }

  /* ================= undo ================= */
  function snapshot() {
    return JSON.stringify({
      presetId: state.presetId, colors: state.colors, angle: state.angle, decor: state.decor,
      dim: state.dim, vignette: state.vignette,
      bg: { x: state.bg.x, y: state.bg.y, scale: state.bg.scale, brightness: state.bg.brightness, contrast: state.bg.contrast, saturate: state.bg.saturate, blur: state.bg.blur },
      layers: state.layers, stickers: state.stickers
    });
  }
  function pushUndo() {
    try {
      var s = snapshot();
      if (undoStack[undoStack.length - 1] === s) return;
      undoStack.push(s);
      if (undoStack.length > 40) undoStack.shift();
    } catch (e) { }
  }
  function undo() {
    if (undoStack.length < 2) { TK.toast('되돌릴 작업이 없습니다'); return; }
    undoStack.pop();
    var prev = JSON.parse(undoStack[undoStack.length - 1]);
    state.presetId = prev.presetId; state.colors = prev.colors; state.angle = prev.angle;
    state.decor = prev.decor; state.dim = prev.dim; state.vignette = prev.vignette;
    state.bg.x = prev.bg.x; state.bg.y = prev.bg.y; state.bg.scale = prev.bg.scale;
    state.bg.brightness = prev.bg.brightness; state.bg.contrast = prev.bg.contrast;
    state.bg.saturate = prev.bg.saturate; state.bg.blur = prev.bg.blur;
    state.layers = prev.layers; state.stickers = prev.stickers;
    if (state.selId && !getById(state.selId)) state.selId = null;
    syncBgInputs();
    renderPresetGrid();
    renderLayerList();
    renderProps();
    render();
    TK.toast('되돌렸습니다');
  }

  /* ================= UI: presets ================= */
  function renderPresetGrid() {
    var grid = document.getElementById('presetGrid');
    if (!grid) return;
    grid.innerHTML = '';
    TK.PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'preset-card' + (state.presetId === p.id ? ' is-active' : '');
      b.type = 'button';
      b.setAttribute('aria-label', p.name + ' 프리셋 적용');
      var grad = 'linear-gradient(' + (p.angle - 90) + 'deg,' + p.colors.join(',') + ')';
      b.innerHTML =
        '<span class="pc-bg" style="background:' + grad + '"></span>' +
        '<span class="pc-body">' +
        (p.badge ? '<span class="pc-badge" style="background:' + p.badgeColor + '">' + p.badge + '</span>' : '') +
        '<span class="pc-title" style="' + (p.id === 'vlog' ? 'text-align:left;font-family:Jua,sans-serif;-webkit-text-stroke-width:0' : '') + '">' + (p.id === 'game' ? p.sample.replace(/\n/g, ' ') : p.sample.replace(/\n/g, '<br>')) + '</span>' +
        '</span>';
      b.addEventListener('click', function () { applyPreset(p.id); });
      grid.appendChild(b);
    });
  }

  function applyPreset(id, silent) {
    pushUndo();
    var p = TK.getPreset(id);
    var built = TK.buildPreset(p);
    state.presetId = id;
    state.colors = built.colors;
    state.angle = built.angle;
    state.decor = built.decor;
    state.dim = built.dim;
    state.vignette = built.vignette;
    state.layers = built.layers;
    state.stickers = built.stickers;
    state.selId = null;
    syncBgInputs();
    renderPresetGrid();
    renderLayerList();
    renderProps();
    renderFeedTitleFromLayer();
    render();
    var tag = document.getElementById('thumbPresetTag');
    if (tag) tag.textContent = p.name;
    if (!silent) TK.toast('프리셋 적용: ' + p.name);
  }

  function renderFeedTitleFromLayer() {
    var main = state.layers.filter(function (l) { return l.role === 'main'; })[0] || state.layers[0];
    var input = document.getElementById('feedTitle');
    if (input && main) {
      input.value = String(main.text || '').replace(/\n/g, ' ').trim();
      feedTitleDirty = false;
    }
  }

  /* ================= UI: gradient swatches ================= */
  function renderSwatches() {
    var box = document.getElementById('gradSwatches');
    if (!box) return;
    box.innerHTML = '';
    TK.GRADIENTS.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.title = g.name;
      b.setAttribute('aria-label', g.name + ' 그라데이션');
      b.style.background = 'linear-gradient(135deg,' + g.colors.join(',') + ')';
      var same = g.colors.join() === state.colors.join();
      if (same) b.classList.add('is-active');
      b.addEventListener('click', function () {
        pushUndo();
        state.colors = g.colors.slice();
        state.bg.img = null;
        var fn = document.getElementById('thumbFileName');
        if (fn) fn.textContent = '그라데이션 배경 사용 중';
        var rm = document.getElementById('thumbImgRemove');
        if (rm) rm.hidden = true;
        renderSwatches();
        render();
      });
      box.appendChild(b);
    });
  }

  /* ================= UI: layer list ================= */
  function renderLayerList() {
    var list = document.getElementById('layerList');
    if (!list) return;
    list.innerHTML = '';
    var count = 0;
    state.layers.forEach(function (l) {
      count++;
      var row = document.createElement('div');
      row.className = 'layer-row' + (state.selId === l.id ? ' is-active' : '');
      row.innerHTML =
        '<button class="ly-eye" type="button" aria-label="표시 전환">' + (l.visible ? '👁' : '🚫') + '</button>' +
        '<span class="ly-name">' + escapeHtml(String(l.text || '(빈 텍스트)').replace(/\n/g, ' ').slice(0, 22)) + '</span>' +
        '<span class="ly-type">' + (l.role === 'main' ? 'MAIN' : l.role === 'sub' ? 'SUB' : 'BADGE') + '</span>';
      row.addEventListener('click', function (e) {
        if (e.target.closest('.ly-eye')) {
          l.visible = !l.visible;
          pushUndo();
          renderLayerList(); render(); return;
        }
        select(l.id);
      });
      list.appendChild(row);
    });
    state.stickers.forEach(function (s) {
      count++;
      var row = document.createElement('div');
      row.className = 'layer-row' + (state.selId === s.id ? ' is-active' : '');
      var name = s.kind === 'badge' ? '배지 · ' + s.label : s.kind === 'arrow' ? '화살표' : s.kind === 'circle' ? '강조 원' : '테두리 박스';
      row.innerHTML =
        '<button class="ly-eye" type="button" aria-label="표시 전환">' + (s.visible ? '👁' : '🚫') + '</button>' +
        '<span class="ly-name">' + name + '</span>' +
        '<span class="ly-type">STICKER</span>';
      row.addEventListener('click', function (e) {
        if (e.target.closest('.ly-eye')) {
          s.visible = !s.visible; pushUndo(); renderLayerList(); render(); return;
        }
        select(s.id);
      });
      list.appendChild(row);
    });
    var c = document.getElementById('layerCount');
    if (c) c.textContent = count + '개';
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ================= UI: property panel ================= */
  function rangeRow(label, prop, min, max, step, val, suffix) {
    return '<label class="prop-row"><span>' + label + '</span>' +
      '<input type="range" data-prop="' + prop + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + val + '">' +
      '<output data-out="' + prop + '">' + val + (suffix || '') + '</output></label>';
  }

  function renderProps() {
    var el = document.getElementById('propPanel');
    var title = document.getElementById('propTitle');
    if (!el) return;
    var item = getSelected();
    if (!item) {
      if (title) title.textContent = '속성';
      el.innerHTML =
        '<div class="prop-empty">' +
        '<b>편집할 요소를 선택하세요</b>' +
        '<span>캔버스에서 글자나 스티커를 클릭하면 여기에서 색·외곽선·그림자 등을 세밀하게 조정할 수 있습니다.</span>' +
        '<ul>' +
        '<li>글자·스티커를 <b>끌어서 이동</b></li>' +
        '<li>스티커 오른쪽 아래 <b>파란 핸들</b>을 끌어 크기 조절</li>' +
        '<li>배경 이미지는 <b>휠</b>로 확대·축소</li>' +
        '<li>선택 후 <b>방향키</b>로 1px씩 미세 조정</li>' +
        '</ul>' +
        '</div>';
      return;
    }
    if (title) title.textContent = item.kind ? '스티커 속성' : '텍스트 속성';

    if (item.kind) {
      el.innerHTML =
        (item.kind === 'badge' ?
          '<div class="prop-group"><h3>배지</h3>' +
          '<label class="field"><span>배지 문구</span><input type="text" data-prop="label" value="' + escapeAttr(item.label) + '" maxlength="12"></label>' +
          '<div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="color" value="' + toHex(item.color) + '">' +
          '<input class="prop-input" type="text" data-prop="color" value="' + escapeAttr(item.color) + '" style="height:28px"></div></div>' +
          '</div>' : '<div class="prop-group"><h3>모양</h3><div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="color" value="' + toHex(item.color) + '">' +
          '<input class="prop-input" type="text" data-prop="color" value="' + escapeAttr(item.color) + '" style="height:28px"></div></div></div>') +
        '<div class="prop-group"><h3>변형</h3>' +
        rangeRow('크기', 'scale', 0.25, 4, 0.02, round2(item.scale || 1), '×') +
        rangeRow('회전', 'rotate', -45, 45, 1, Math.round(item.rotate || 0), '°') +
        '<div class="prop-note">캔버스에서 오른쪽 아래 핸들을 끌어도 크기를 바꿀 수 있습니다.</div>' +
        '</div>' +
        '<div class="prop-group"><h3>관리</h3><div class="btn-row">' +
        '<button class="btn btn-soft btn-sm" data-act="dup">복제</button>' +
        '<button class="btn btn-soft btn-sm" data-act="front">맨 앞으로</button>' +
        '<button class="btn btn-soft btn-sm" data-act="del">삭제</button>' +
        '</div></div>';
      bindProps(item, el);
      return;
    }

    var fontOpts = TK.FONTS.map(function (f) {
      return '<option value="' + f.id + '"' + (item.font === f.id ? ' selected' : '') + '>' + f.label + '</option>';
    }).join('');

    el.innerHTML =
      '<div class="prop-group"><h3>내용</h3>' +
      '<textarea class="prop-textarea" data-prop="text" rows="3" maxlength="180">' + escapeHtml(item.text || '') + '</textarea>' +
      '<div class="prop-note">줄바꿈으로 여러 줄을 만들 수 있습니다.</div></div>' +

      '<div class="prop-group"><h3>글꼴</h3>' +
      '<select class="prop-select" data-prop="font">' + fontOpts + '</select>' +
      '<div class="prop-row mt8"><span>두께</span><select class="prop-select" data-prop="weight">' +
      [400, 500, 700, 900].map(function (w) { return '<option value="' + w + '"' + (+item.weight === w ? ' selected' : '') + '>' + w + '</option>'; }).join('') +
      '</select></div>' +
      rangeRow('크기', 'size', 24, 190, 1, Math.round(item.size)) +
      rangeRow('자간', 'letterSpacing', -12, 24, 1, Math.round(item.letterSpacing || 0)) +
      rangeRow('줄간격', 'lineHeight', 0.85, 2, 0.02, round2(item.lineHeight || 1.16)) +
      '</div>' +

      '<div class="prop-group"><h3>정렬 · 위치</h3>' +
      '<div class="seg seg-full" data-align="' + item.align + '">' +
      '<button data-align-btn="left"' + (item.align === 'left' ? ' class="is-active"' : '') + '>좌</button>' +
      '<button data-align-btn="center"' + (item.align === 'center' ? ' class="is-active"' : '') + '>중앙</button>' +
      '<button data-align-btn="right"' + (item.align === 'right' ? ' class="is-active"' : '') + '>우</button></div>' +
      rangeRow('회전', 'rotate', -20, 20, 1, Math.round(item.rotate || 0), '°') +
      rangeRow('투명도', 'opacity', 20, 100, 1, Math.round((item.opacity == null ? 1 : item.opacity) * 100), '%') +
      '<div class="prop-note">캔버스에서 직접 끌어 위치를 옮길 수 있습니다.</div></div>' +

      '<div class="prop-group"><h3>채우기</h3>' +
      '<label class="check-row"><input type="checkbox" data-prop="gradient"' + (item.gradient ? ' checked' : '') + '><span>그라데이션 색상</span></label>' +
      '<div class="prop-row"><span>색상</span><div class="color-pair">' +
      '<input type="color" data-prop="color1" value="' + toHex(item.color1) + '">' +
      (item.gradient ? '<input type="color" data-prop="color2" value="' + toHex(item.color2) + '">' : '') +
      '</div></div></div>' +

      '<div class="prop-group"><h3>외곽선</h3>' +
      rangeRow('두께', 'strokeWidth', 0, 26, 1, Math.round(item.strokeWidth)) +
      '<div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="strokeColor" value="' + toHex(item.strokeColor) + '"></div></div>' +
      '</div>' +

      '<div class="prop-group"><h3>그림자 · 글로우</h3>' +
      '<label class="check-row"><input type="checkbox" data-prop="shadow"' + (item.shadow ? ' checked' : '') + '><span>그림자</span></label>' +
      (item.shadow ? rangeRow('번짐', 'shadowBlur', 0, 60, 1, Math.round(item.shadowBlur)) : '') +
      '<label class="check-row"><input type="checkbox" data-prop="glow"' + (item.glow ? ' checked' : '') + '><span>네온 글로우</span></label>' +
      (item.glow ? '<div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="glowColor" value="' + toHex(item.glowColor) + '"></div></div>' + rangeRow('강도', 'glowBlur', 0, 80, 1, Math.round(item.glowBlur)) : '') +
      '</div>' +

      '<div class="prop-group"><h3>형광 · 박스</h3>' +
      '<label class="check-row"><input type="checkbox" data-prop="highlight"' + (item.highlight ? ' checked' : '') + '><span>형광 하이라이트</span></label>' +
      (item.highlight ? '<div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="highlightColor" value="' + toHex(item.highlightColor) + '"></div></div>' : '') +
      '<label class="check-row"><input type="checkbox" data-prop="box"' + (item.box ? ' checked' : '') + '><span>배경 박스</span></label>' +
      (item.box ? '<div class="prop-row"><span>색상</span><div class="color-pair"><input type="color" data-prop="boxColor" value="' + toHex(item.boxColor) + '"><input class="prop-input" type="text" data-prop="boxColor" value="' + escapeAttr(item.boxColor) + '" style="height:28px"></div></div>' + rangeRow('여백', 'boxPadX', 0, 60, 1, Math.round(item.boxPadX)) : '') +
      '</div>' +

      '<div class="prop-group"><h3>관리</h3><div class="btn-row">' +
      '<button class="btn btn-soft btn-sm" data-act="dup">복제</button>' +
      '<button class="btn btn-soft btn-sm" data-act="front">맨 앞으로</button>' +
      '<button class="btn btn-soft btn-sm" data-act="del">삭제</button>' +
      '</div></div>';

    bindProps(item, el);
  }

  function escapeAttr(s) { return String(s == null ? '' : s).replace(/"/g, '&quot;'); }
  function round2(n) { return Math.round(n * 100) / 100; }
  function toHex(c) {
    if (!c) return '#ffffff';
    if (c.charAt(0) === '#' && (c.length === 7 || c.length === 4)) return c.length === 7 ? c : '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    var m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(c);
    if (m) {
      return '#' + [1, 2, 3].map(function (i) {
        var h = (+m[i]).toString(16); return h.length === 1 ? '0' + h : h;
      }).join('');
    }
    return '#ffffff';
  }

  function bindProps(item, el) {
    el.querySelectorAll('[data-prop]').forEach(function (input) {
      var prop = input.getAttribute('data-prop');
      var handler = function () {
        var v;
        if (input.type === 'checkbox') v = input.checked;
        else if (input.type === 'range') v = parseFloat(input.value);
        else if (prop === 'weight' || prop === 'size') v = parseFloat(input.value);
        else if (prop === 'opacity') v = parseFloat(input.value) / 100;
        else v = input.value;

        if (prop === 'align') return;
        if (input.type === 'range' && prop === 'opacity') v = parseFloat(input.value) / 100;

        if (prop === 'label' || prop === 'text') item[prop] = v;
        else if (prop === 'weight') item.weight = v;
        else item[prop] = v;

        if (input.type === 'range') {
          var out = el.querySelector('[data-out="' + prop + '"]');
          if (out) out.textContent = Math.round(v * 100) / 100 + (prop === 'opacity' ? '%' : prop === 'scale' ? '×' : (prop === 'rotate' || prop === 'letterSpacing' ? (prop === 'rotate' ? '°' : '') : ''));
        }
        if (prop === 'text' && !feedTitleDirty) renderFeedTitleFromLayer();
        if (prop === 'gradient' || prop === 'shadow' || prop === 'glow' || prop === 'highlight' || prop === 'box') renderProps();
        renderLayerList();
        schedule();
      };
      input.addEventListener('input', handler);
      input.addEventListener('change', function () { handler(); pushUndo(); });
    });

    el.querySelectorAll('[data-align-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pushUndo();
        var next = btn.getAttribute('data-align-btn');
        var b = lastBounds[item.id];
        if (b) {
          var oldF = item.align === 'left' ? 0 : item.align === 'right' ? 1 : 0.5;
          var newF = next === 'left' ? 0 : next === 'right' ? 1 : 0.5;
          item.x = item.x + (newF - oldF) * b.w;
        }
        item.align = next;
        el.querySelectorAll('[data-align-btn]').forEach(function (b2) { b2.classList.toggle('is-active', b2 === btn); });
        renderProps();
        render();
      });
    });

    el.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var act = btn.getAttribute('data-act');
        if (act === 'del') { removeItem(item); }
        else if (act === 'dup') { duplicateItem(item); }
        else if (act === 'front') {
          if (item.kind) {
            state.stickers = state.stickers.filter(function (s) { return s.id !== item.id; }).concat([item]);
          } else {
            state.layers = state.layers.filter(function (l) { return l.id !== item.id; }).concat([item]);
          }
          renderLayerList(); render(); pushUndo();
        }
      });
    });
  }

  function removeItem(item) {
    pushUndo();
    if (item.kind) state.stickers = state.stickers.filter(function (s) { return s.id !== item.id; });
    else state.layers = state.layers.filter(function (l) { return l.id !== item.id; });
    state.selId = null;
    renderLayerList(); renderProps(); render();
    TK.toast('삭제했습니다');
  }

  function duplicateItem(item) {
    pushUndo();
    var copy = JSON.parse(JSON.stringify(item));
    copy.id = TK.uid(item.kind ? 'stk' : 'layer');
    copy.x += 24; copy.y += 24;
    if (item.kind) state.stickers.push(copy); else state.layers.push(copy);
    select(copy.id);
  }

  function renderPropsValues() {
    var el = document.getElementById('propPanel');
    if (!el) return;
    var item = getSelected();
    if (!item) return;
    el.querySelectorAll('[data-prop="scale"]').forEach(function (r) { r.value = round2(item.scale || 1); });
    var out = el.querySelector('[data-out="scale"]');
    if (out) out.textContent = round2(item.scale || 1) + '×';
  }

  function addLayer(role) {
    pushUndo();
    var preset = { main: { text: '새 메인 제목', size: 96, y: 300, font: 'Black Han Sans', strokeWidth: 9 }, sub: { text: '새 서브 제목', size: 42, y: 520, font: 'Noto Sans KR', weight: 700, strokeWidth: 0, box: true, boxColor: 'rgba(0,0,0,.5)' }, badge: { text: 'NEW', size: 40, y: 96, box: true, boxColor: '#FF2E4C', strokeWidth: 0, font: 'Noto Sans KR', weight: 900 } }[role] || {};
    var l = TK.textLayer(preset);
    l.role = role;
    state.layers.push(l);
    select(l.id);
    renderLayerList();
    render();
  }

  function addSticker(def) {
    pushUndo();
    var n = state.stickers.length;
    var s = TK.sticker({ kind: def.kind, label: def.label, color: def.color, x: 1010 + (n % 3) * 26, y: 520 + (n % 2) * 34 });
    state.stickers.push(s);
    select(s.id);
    renderLayerList();
    render();
  }

  /* ================= background UI ================= */
  function syncBgInputs() {
    var map = { bgBrightness: 'brightness', bgContrast: 'contrast', bgSaturate: 'saturate', bgBlur: 'blur' };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.value = state.bg[map[id]]; var o = document.getElementById(id + 'Out'); if (o) o.textContent = state.bg[map[id]]; }
    });
    var d = document.getElementById('bgDim'); if (d) { d.value = state.dim; }
    var dOut = document.getElementById('bgDimOut'); if (dOut) dOut.textContent = state.dim;
    var v = document.getElementById('bgVignette'); if (v) { v.value = state.vignette; }
    var vOut = document.getElementById('bgVignetteOut'); if (vOut) vOut.textContent = state.vignette;
    var a = document.getElementById('gradAngle'); if (a) { a.value = state.angle; }
    var aOut = document.getElementById('gradAngleOut'); if (aOut) aOut.textContent = state.angle + '°';
  }

  function setImage(file) {
    TK.loadImageFile(file).then(function (img) {
      pushUndo();
      state.bg.img = img;
      state.bg.scale = 1; state.bg.x = 0; state.bg.y = 0;
      var fn = document.getElementById('thumbFileName');
      if (fn) fn.textContent = file.name + ' · ' + img.naturalWidth + '×' + img.naturalHeight;
      var rm = document.getElementById('thumbImgRemove');
      if (rm) rm.hidden = false;
      if (state.dim < 22) state.dim = 22;
      syncBgInputs();
      render();
      TK.toast('배경 이미지를 올렸습니다. 휠로 확대해 보세요');
    }).catch(function (err) { TK.toast(err.message); });
  }

  /* ================= feed preview ================= */
  function feedImageUrl() {
    var url = '';
    try {
      drawScene(false);
      url = canvas.toDataURL('image/jpeg', 0.9);
    } catch (e) { url = ''; }
    drawScene(true);
    return url;
  }

  function feedData() {
    var t = document.getElementById('feedTitle');
    var c = document.getElementById('feedChannel');
    return {
      title: (t && t.value.trim()) || '영상 제목을 입력하세요',
      channel: (c && c.value.trim()) || '@내채널',
      img: feedImageUrl()
    };
  }

  function ytCard(img, title, channel, mine, phClass) {
    return '<article class="yt-card">' +
      '<div class="yt-thumb-wrap">' +
      (img ? '<img src="' + img + '" alt="썸네일 미리보기">' : '<div class="yt-ph" style="width:100%;height:100%"></div>') +
      (mine ? '<span class="yt-mine-tag">내 썸네일</span>' : '') +
      '<span class="yt-dur">' + (mine ? '12:04' : '8:21') + '</span>' +
      '</div>' +
      '<div class="yt-avatar-row"><span class="yt-av"></span><div style="min-width:0">' +
      '<h3 class="yt-t">' + escapeHtml(title) + '</h3>' +
      '<p class="yt-c">' + escapeHtml(channel) + '<br>조회수 ' + (mine ? '1.2천회 · 3시간 전' : '4.8만회 · 2일 전') + '</p>' +
      '</div></div></article>';
  }

  var phTitles = [
    ['하루 10분으로 끝내는 정리 루틴', '살림하는 남자'],
    ['이 영상 하나로 끝내는 기초 정리', '초보 가이드'],
    ['주말에 다녀온 조용한 카페', '일상 기록'],
    ['모르면 손해인 2026년 변화', '생활 정보'],
    ['처음 시작하는 사람을 위한 안내', '스타트 노트'],
    ['3분 만에 보는 오늘의 요약', '데일리'],
    ['다시 봐도 웃긴 순간 모음', '하이라이트'],
    ['천천히 걷는 밤의 기록', '밤의 산책']
  ];

  function buildFeedHtml(device, theme) {
    var d = feedData();
    var cls = 'yt' + (device === 'mobile' ? ' yt-mobile' : '') + (theme === 'light' ? ' yt-light' : '');
    if (device === 'mobile') {
      var rows = '';
      for (var i = 0; i < 3; i++) {
        rows += '<div class="yt-mrow">' +
          '<div class="yt-thumb-wrap"><div class="yt-ph" style="width:100%;height:100%"></div><span class="yt-dur">' + (6 + i) + ':12</span></div>' +
          '<div style="min-width:0"><h3 class="yt-t">' + escapeHtml(phTitles[i][0]) + '</h3><p class="yt-c">' + escapeHtml(phTitles[i][1]) + '<br>조회수 ' + (12 + i * 7) + '만회</p></div>' +
          '</div>';
      }
      return '<div class="' + cls + '">' +
        '<div class="yt-mtop"><span class="yt-logo"><i>▶</i>YouTube</span><span class="yt-micons"><span>🔔</span><span>🔍</span><span>👤</span></span></div>' +
        '<div class="yt-mfeed"><div class="yt-mcard">' +
        '<div class="yt-thumb-wrap">' + (d.img ? '<img src="' + d.img + '" alt="썸네일 미리보기">' : '') + '<span class="yt-mine-tag">내 썸네일</span><span class="yt-dur">12:04</span></div>' +
        '<div class="yt-mmeta"><span class="yt-av"></span><div style="min-width:0"><h3 class="yt-t">' + escapeHtml(d.title) + '</h3>' +
        '<p class="yt-c">' + escapeHtml(d.channel) + ' · 조회수 1.2천회 · 3시간 전</p></div></div></div>' +
        '<div class="yt-mlist">' + rows + '</div></div></div>';
    }
    var cards = ytCard(d.img, d.title, d.channel, true);
    for (var j = 0; j < 7; j++) {
      cards += ytCard('', phTitles[j][0], phTitles[j][1], false);
    }
    return '<div class="' + cls + '">' +
      '<div class="yt-top"><span class="yt-logo"><i>▶</i>YouTube</span><div class="yt-search">검색</div><span class="yt-avatar"></span></div>' +
      '<div class="yt-grid">' + cards + '</div></div>';
  }

  function renderFeedStage() {
    var stage = document.getElementById('feedStage');
    if (!stage) return;
    stage.innerHTML = buildFeedHtml(feed.device, feed.theme);
  }

  function openFeed() {
    var v = document.getElementById('feedView');
    if (!v) return;
    v.hidden = false;
    renderFeedStage();
    document.body.style.overflow = 'hidden';
  }
  function closeFeed() {
    var v = document.getElementById('feedView');
    if (v) v.hidden = true;
    document.body.style.overflow = '';
  }

  function setFeed(device, theme) {
    if (device) feed.device = device;
    if (theme) feed.theme = theme;
    var map = [['feedDevice', 'device'], ['feedDevice2', 'device'], ['feedTheme', 'theme'], ['feedTheme2', 'theme']];
    map.forEach(function (m) {
      var box = document.getElementById(m[0]);
      if (!box) return;
      box.querySelectorAll('button').forEach(function (b) {
        var key = m[1] === 'device' ? b.getAttribute('data-device') : b.getAttribute('data-theme');
        b.classList.toggle('is-active', key === feed[m[1]]);
      });
    });
    if (!document.getElementById('feedView').hidden) renderFeedStage();
  }

  /* ================= download ================= */
  function downloadPng() {
    drawScene(false);
    canvas.toBlob(function (blob) {
      drawScene(true);
      if (!blob) { TK.toast('이미지를 만들지 못했습니다'); return; }
      TK.saveBlob(blob, 'tubekit-thumbnail-' + TK.stamp() + '.png');
      TK.toast('1280×720 PNG 저장 완료 (' + Math.round(blob.size / 1024) + 'KB)');
    }, 'image/png');
  }

  /* ================= init ================= */
  function init() {
    canvas = document.getElementById('thumbCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    shell = document.getElementById('thumbShell');

    state.colors = TK.PRESETS[0].colors.slice();
    applyPreset('cider', true);
    undoStack = [];
    pushUndo();

    // canvas interactions
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.setAttribute('tabindex', '0');
    canvas.addEventListener('keydown', function (e) {
      var item = getSelected();
      if (!item) return;
      var step = e.shiftKey ? 10 : 1, moved = false;
      if (e.key === 'ArrowLeft') { item.x -= step; moved = true; }
      else if (e.key === 'ArrowRight') { item.x += step; moved = true; }
      else if (e.key === 'ArrowUp') { item.y -= step; moved = true; }
      else if (e.key === 'ArrowDown') { item.y += step; moved = true; }
      else if (e.key === 'Delete' || e.key === 'Backspace') { removeItem(item); e.preventDefault(); return; }
      if (moved) { e.preventDefault(); schedule(); }
    });

    // presets / swatches / layers / stickers
    renderPresetGrid();
    renderSwatches();

    document.querySelectorAll('[data-add-layer]').forEach(function (b) {
      b.addEventListener('click', function () { addLayer(b.getAttribute('data-add-layer')); });
    });

    var sg = document.getElementById('stickerGrid');
    if (sg) {
      TK.STICKER_DEFS.forEach(function (def) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sticker-btn';
        b.innerHTML = '<b class="b-' + def.kind + '">' + def.icon + '</b><span>' + def.sub + '</span>';
        b.addEventListener('click', function () { addSticker(def); });
        sg.appendChild(b);
      });
    }

    // background controls
    var fileInput = document.getElementById('thumbFile');
    var drop = document.getElementById('thumbDrop');
    if (drop) {
      drop.addEventListener('click', function () { fileInput.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
      ['dragenter', 'dragover'].forEach(function (evt) {
        drop.addEventListener(evt, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
      });
      ['dragleave', 'drop'].forEach(function (evt) {
        drop.addEventListener(evt, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
      });
      drop.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) setImage(f);
      });
    }
    if (fileInput) fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files[0]) setImage(fileInput.files[0]);
      fileInput.value = '';
    });
    if (shell) {
      ['dragover'].forEach(function (evt) { shell.addEventListener(evt, function (e) { e.preventDefault(); }); });
      shell.addEventListener('drop', function (e) {
        e.preventDefault();
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f && f.type.indexOf('image/') === 0) setImage(f);
      });
    }
    var rm = document.getElementById('thumbImgRemove');
    if (rm) rm.addEventListener('click', function () {
      pushUndo();
      state.bg.img = null;
      document.getElementById('thumbFileName').textContent = '그라데이션 배경 사용 중';
      rm.hidden = true;
      render();
    });

    var bgMap = { bgBrightness: 'brightness', bgContrast: 'contrast', bgSaturate: 'saturate', bgBlur: 'blur' };
    Object.keys(bgMap).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        state.bg[bgMap[id]] = parseFloat(el.value);
        var o = document.getElementById(id + 'Out');
        if (o) o.textContent = el.value;
        schedule();
      });
      el.addEventListener('change', pushUndo);
    });
    var dimEl = document.getElementById('bgDim');
    if (dimEl) {
      dimEl.addEventListener('input', function () {
        state.dim = parseFloat(dimEl.value);
        document.getElementById('bgDimOut').textContent = dimEl.value;
        schedule();
      });
      dimEl.addEventListener('change', pushUndo);
    }
    var vigEl = document.getElementById('bgVignette');
    if (vigEl) {
      vigEl.addEventListener('input', function () {
        state.vignette = parseFloat(vigEl.value);
        document.getElementById('bgVignetteOut').textContent = vigEl.value;
        schedule();
      });
      vigEl.addEventListener('change', pushUndo);
    }
    var angleEl = document.getElementById('gradAngle');
    if (angleEl) {
      angleEl.addEventListener('input', function () {
        state.angle = parseFloat(angleEl.value);
        document.getElementById('gradAngleOut').textContent = angleEl.value + '°';
        schedule();
      });
      angleEl.addEventListener('change', pushUndo);
    }

    // feed controls
    var ft = document.getElementById('feedTitle');
    if (ft) ft.addEventListener('input', function () { feedTitleDirty = true; });
    [['feedDevice', 'device'], ['feedDevice2', 'device'], ['feedTheme', 'theme'], ['feedTheme2', 'theme']].forEach(function (pair) {
      var box = document.getElementById(pair[0]);
      if (!box) return;
      box.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          var v = pair[1] === 'device' ? b.getAttribute('data-device') : b.getAttribute('data-theme');
          setFeed(pair[1] === 'device' ? v : null, pair[1] === 'theme' ? v : null);
          if (!document.getElementById('feedView').hidden) renderFeedStage();
        });
      });
    });
    var fo = document.getElementById('btnFeedOpen');
    if (fo) fo.addEventListener('click', openFeed);
    var ff = document.getElementById('btnThumbFeed');
    if (ff) ff.addEventListener('click', openFeed);
    var fc = document.getElementById('feedClose');
    if (fc) fc.addEventListener('click', closeFeed);
    var fv = document.getElementById('feedView');
    if (fv) fv.addEventListener('click', function (e) { if (e.target === fv) closeFeed(); });

    // stage buttons
    var dl = document.getElementById('btnThumbDownload');
    if (dl) dl.addEventListener('click', downloadPng);
    var un = document.getElementById('btnThumbUndo');
    if (un) un.addEventListener('click', undo);
    var ct = document.getElementById('btnThumbCenter');
    if (ct) ct.addEventListener('click', function () {
      var item = getSelected();
      pushUndo();
      if (item) { item.x = W / 2; item.align = 'center'; }
      else {
        state.layers.forEach(function (l) { l.x = W / 2; l.align = 'center'; });
        state.stickers.forEach(function (s) { s.x = W / 2; });
      }
      renderLayerList(); renderProps(); render();
      TK.toast('가운데로 정렬했습니다');
    });
    var ds = document.getElementById('btnDeselect');
    if (ds) ds.addEventListener('click', function () { select(null); });

    if (canvas) canvas.addEventListener('pointerdown', hideCanvasHint, { once: true });
    setTimeout(hideCanvasHint, 6500);

    TK.ensureFonts().then(function () { render(); });
    render();
  }

  TK.thumb = {
    init: init,
    render: render,
    applyPreset: applyPreset,
    getCanvas: function () { return canvas; },
    getState: function () { return state; },
    openFeed: openFeed
  };
})();
