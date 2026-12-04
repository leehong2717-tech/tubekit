/* TubeKit — Shorts studio (9:16 canvas, Ken Burns, subtitles, BGM, MediaRecorder export) */
(function () {
  'use strict';
  var TK = window.TK;

  var canvas, ctx, shell;
  var W = 1080, H = 1920;
  var state = {
    cuts: [],
    selCut: null,
    style: { font: 'Noto Sans KR', size: 68, stroke: 7, boxOpacity: 55, box: true, strokeOn: true, shadow: true, pos: 'bottom' },
    bgm: { buffer: null, name: '', volume: 55 },
    safe: true
  };
  var playing = false, t = 0, rafId = null, lastTs = 0;
  var exporting = false, exportRaf = null;
  var audioCtx = null, previewSrc = null, previewGain = null;
  var lastCurrent = -1;

  /* ---------- helpers ---------- */
  function totalDuration() {
    return state.cuts.reduce(function (a, c) { return a + c.duration; }, 0);
  }
  function cutIndexAt(time) {
    var acc = 0;
    for (var i = 0; i < state.cuts.length; i++) {
      if (time < acc + state.cuts[i].duration || i === state.cuts.length - 1) {
        return { index: i, local: Math.max(0, Math.min(state.cuts[i].duration, time - acc)) };
      }
      acc += state.cuts[i].duration;
    }
    return null;
  }
  function getAC() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  /* ---------- drawing ---------- */
  function drawCover(img, zoom, panX, panY) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.max(W / iw, H / ih) * zoom;
    var dw = iw * s, dh = ih * s;
    ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
  }

  function drawCutImage(cut, local) {
    if (!cut || !cut.img) return;
    var u = cut.duration > 0 ? TK.ease(TK.clamp(local / cut.duration, 0, 1)) : 0;
    var zoom = 1, px = 0, py = 0;
    var m = cut.motion || 'in';
    if (m === 'in') { zoom = 1 + 0.14 * u; }
    else if (m === 'out') { zoom = 1.14 - 0.14 * u; }
    else if (m === 'right') { zoom = 1.1; px = (-0.03 + 0.06 * u) * W; }
    else if (m === 'left') { zoom = 1.1; px = (0.03 - 0.06 * u) * W; }
    else if (m === 'up') { zoom = 1.1; py = (0.03 - 0.06 * u) * H; }
    else { zoom = 1.02; }
    ctx.save();
    drawCover(cut.img, zoom, px, py);
    ctx.restore();
  }

  function wrapLines(text, maxW) {
    var out = [];
    String(text || '').split('\n').forEach(function (p) {
      if (!p) { out.push(''); return; }
      var words = p.split(' ');
      var cur = '';
      for (var i = 0; i < words.length; i++) {
        var test = cur ? cur + ' ' + words[i] : words[i];
        if (ctx.measureText(test).width > maxW && cur) { out.push(cur); cur = words[i]; }
        else cur = test;
      }
      out.push(cur);
    });
    return out;
  }

  function drawSubtitle(cut, alpha) {
    var st = state.style;
    var text = (cut.subtitle || '').trim();
    if (!text) return;
    alpha = alpha == null ? 1 : alpha;
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.font = '900 ' + st.size + 'px "' + st.font + '", "Noto Sans KR", sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '-1px';
    var lines = wrapLines(text, 900);
    var lineH = st.size * 1.30;
    var blockH = lineH * (lines.length - 1) + st.size;
    var topY = st.pos === 'top' ? 280 : st.pos === 'middle' ? (H / 2 - blockH / 2) : 1430;
    if (topY + blockH > 1720) topY = 1720 - blockH;
    if (topY < 160) topY = 160;

    lines.forEach(function (line, i) {
      if (!line) return;
      var w = ctx.measureText(line).width;
      var x = (W - w) / 2;
      var y = topY + i * lineH;
      if (st.box) {
        ctx.globalAlpha = alpha * (st.boxOpacity / 100);
        ctx.fillStyle = '#000000';
        TK.roundRect(ctx, x - 28, y - 12, w + 56, st.size * 1.14 + 24, 16);
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      if (st.strokeOn && st.stroke > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = st.stroke * 2;
        ctx.lineJoin = 'round';
        ctx.strokeText(line, x, y);
      }
      if (st.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,.55)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 7;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(line, x, y);
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    });
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.restore();
  }

  function drawSafeZone() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // right action rail
    ctx.fillStyle = 'rgba(0,0,0,.26)';
    TK.roundRect(ctx, 918, 1120, 142, 520, 26); ctx.fill();
    ctx.setLineDash([12, 9]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,212,255,.8)';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(170,240,255,.95)';
    ctx.font = '700 26px "Noto Sans KR", sans-serif';
    ctx.save(); ctx.translate(989, 1380); ctx.rotate(-Math.PI / 2);
    ctx.fillText('좋아요 · 댓글 · 공유', 0, 0);
    ctx.restore();

    // bottom title area
    var g = ctx.createLinearGradient(0, 1500, 0, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 1500, W, H - 1500);
    ctx.setLineDash([12, 9]);
    ctx.strokeStyle = 'rgba(0,212,255,.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 1560); ctx.lineTo(W, 1560); ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(170,240,255,.92)';
    ctx.font = '700 26px "Noto Sans KR", sans-serif';
    ctx.fillText('제목 · 채널명 영역', 54, 1600);

    // top bar
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fillRect(0, 0, W, 130);
    ctx.fillStyle = 'rgba(170,240,255,.7)';
    ctx.textAlign = 'left';
    ctx.font = '600 24px "Noto Sans KR", sans-serif';
    ctx.fillText('상단 UI 영역', 40, 40);

    // note
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(140,230,255,.62)';
    ctx.font = '600 22px "Noto Sans KR", sans-serif';
    ctx.fillText('세이프존 가이드 · 영상에 저장되지 않음', W - 40, H - 46);
    ctx.restore();
  }

  function renderFrame(time, isExport) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070A';
    ctx.fillRect(0, 0, W, H);
    var pos = cutIndexAt(time);
    if (pos) {
      var cut = state.cuts[pos.index];
      var next = pos.index < state.cuts.length - 1 ? state.cuts[pos.index + 1] : null;
      var tr = 0.38;
      var p = 0;
      drawCutImage(cut, pos.local);
      if (next && pos.local > cut.duration - tr) {
        p = TK.ease(TK.clamp((pos.local - (cut.duration - tr)) / tr, 0, 1));
        ctx.save();
        ctx.globalAlpha = p;
        drawCutImage(next, 0);
        ctx.restore();
      }
      if (p > 0) {
        drawSubtitle(cut, 1 - p);
        drawSubtitle(next, p);
      } else {
        drawSubtitle(cut, 1);
      }
    }
    if (state.safe && !isExport && state.cuts.length) drawSafeZone();
  }

  /* ---------- playback ---------- */
  function startPreviewAudio(offset) {
    var bgm = state.bgm;
    if (!bgm.buffer) return;
    var ac = getAC();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    stopPreviewAudio();
    previewSrc = ac.createBufferSource();
    previewSrc.buffer = bgm.buffer;
    previewGain = ac.createGain();
    previewGain.gain.value = bgm.volume / 100;
    previewSrc.connect(previewGain);
    previewGain.connect(ac.destination);
    try { previewSrc.start(0, Math.min(offset, bgm.buffer.duration - 0.01)); } catch (e) { }
  }
  function stopPreviewAudio() {
    if (previewSrc) {
      try { previewSrc.stop(); } catch (e) { }
      try { previewSrc.disconnect(); } catch (e) { }
      previewSrc = null;
    }
  }

  function play() {
    if (!state.cuts.length) { TK.toast('먼저 이미지를 올리거나 샘플 3컷을 불러오세요'); return; }
    if (t >= totalDuration() - 0.02) t = 0;
    playing = true;
    lastTs = 0;
    var btn = document.getElementById('btnPlay');
    if (btn) { btn.textContent = '❚❚'; btn.classList.add('is-playing'); btn.setAttribute('aria-label', '일시정지'); }
    startPreviewAudio(t);
    rafId = requestAnimationFrame(loop);
  }
  function pause() {
    playing = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
    stopPreviewAudio();
    var btn = document.getElementById('btnPlay');
    if (btn) { btn.textContent = '▶'; btn.classList.remove('is-playing'); btn.setAttribute('aria-label', '재생'); }
  }
  function togglePlay() { if (playing) pause(); else play(); }

  function loop(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    var dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (dt > 0.5) dt = 0.5;
    t += dt;
    var total = totalDuration();
    if (t >= total) {
      t = total;
      renderFrame(total - 0.001, false);
      updateTimeline();
      pause();
      return;
    }
    renderFrame(t, false);
    updateTimeline();
    rafId = requestAnimationFrame(loop);
  }

  function seek(ratio) {
    if (!state.cuts.length) return;
    t = TK.clamp(ratio, 0, 1) * totalDuration();
    renderFrame(Math.min(t, totalDuration() - 0.001), false);
    updateTimeline();
    if (playing) startPreviewAudio(t);
  }

  /* ---------- timeline ---------- */
  function buildTimeline() {
    var box = document.getElementById('tlCuts');
    if (!box) return;
    box.innerHTML = '';
    var total = totalDuration() || 1;
    state.cuts.forEach(function (c, i) {
      var seg = document.createElement('i');
      seg.style.flex = (c.duration / total) + ' 1 0';
      seg.setAttribute('data-i', i);
      box.appendChild(seg);
    });
  }

  function updateTimeline() {
    var total = totalDuration();
    var ratio = total > 0 ? TK.clamp(t / total, 0, 1) : 0;
    var fill = document.getElementById('tlFill');
    var head = document.getElementById('tlHead');
    if (fill) fill.style.width = (ratio * 100) + '%';
    if (head) head.style.left = (ratio * 100) + '%';
    var label = document.getElementById('timeLabel');
    if (label) label.textContent = TK.fmtTime(t) + ' / ' + TK.fmtTime(total);
    var range = document.getElementById('tlRange');
    if (range && document.activeElement !== range) range.value = Math.round(ratio * 1000);
    var pos = cutIndexAt(t);
    var idx = pos ? pos.index : -1;
    if (idx !== lastCurrent) {
      lastCurrent = idx;
      var segs = document.querySelectorAll('#tlCuts i');
      for (var i = 0; i < segs.length; i++) segs[i].classList.toggle('is-current', i === idx);
    }
    var tag = document.getElementById('shortsDurTag');
    if (tag) tag.textContent = total.toFixed(1) + '초';
  }

  /* ---------- cuts UI ---------- */
  var MOTIONS = [
    ['in', '줌인'], ['out', '줌아웃'], ['right', '오른쪽 팬'], ['left', '왼쪽 팬'], ['up', '위로 팬'], ['freeze', '정지']
  ];

  function renderCuts() {
    var list = document.getElementById('cutList');
    var empty = document.getElementById('cutEmpty');
    if (!list) return;
    list.innerHTML = '';
    if (!state.cuts.length) {
      if (empty) empty.hidden = false;
      var c0 = document.getElementById('cutCount'); if (c0) c0.textContent = '0컷';
      var ph = document.getElementById('shortsPlaceholder'); if (ph) ph.hidden = false;
      buildTimeline(); updateTimeline();
      return;
    }
    if (empty) empty.hidden = true;
    var ph2 = document.getElementById('shortsPlaceholder'); if (ph2) ph2.hidden = true;

    state.cuts.forEach(function (cut, i) {
      var el = document.createElement('div');
      el.className = 'cut' + (state.selCut === cut.id ? ' is-active' : '');
      el.setAttribute('data-id', cut.id);
      var opts = MOTIONS.map(function (m) {
        return '<option value="' + m[0] + '"' + ((cut.motion || 'in') === m[0] ? ' selected' : '') + '>' + m[1] + '</option>';
      }).join('');
      el.innerHTML =
        '<div class="cut-top" data-act="select">' +
        '<div class="cut-thumb"><img src="' + (cut.thumb || cut.img.src) + '" alt=""><span class="cut-no">' + (i + 1) + '</span></div>' +
        '<div class="cut-meta"><b>컷 ' + (i + 1) + '</b><span>' + cut.duration.toFixed(1) + '초 · ' + motionLabel(cut.motion) + '</span></div>' +
        '<div class="cut-mini">' +
        '<button type="button" data-act="up" title="위로" aria-label="위로">↑</button>' +
        '<button type="button" data-act="down" title="아래로" aria-label="아래로">↓</button>' +
        '<button type="button" class="del" data-act="del" title="삭제" aria-label="삭제">✕</button>' +
        '</div></div>' +
        '<div class="cut-body">' +
        '<label class="range-row"><span>시간</span><input type="range" data-prop="duration" min="2" max="10" step="0.5" value="' + cut.duration + '"><output data-out="duration">' + cut.duration.toFixed(1) + 's</output></label>' +
        '<select data-prop="motion" aria-label="모션">' + opts + '</select>' +
        '<input class="cut-sub" type="text" data-prop="subtitle" maxlength="80" placeholder="이 컷에 표시할 자막" value="' + escapeAttr(cut.subtitle || '') + '">' +
        '</div>';
      list.appendChild(el);
    });
    var cc = document.getElementById('cutCount');
    if (cc) cc.textContent = state.cuts.length + '컷';
    buildTimeline();
    updateTimeline();
  }

  function motionLabel(m) {
    for (var i = 0; i < MOTIONS.length; i++) if (MOTIONS[i][0] === (m || 'in')) return MOTIONS[i][1];
    return '줌인';
  }
  function escapeAttr(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function findCut(id) {
    for (var i = 0; i < state.cuts.length; i++) if (state.cuts[i].id === id) return state.cuts[i];
    return null;
  }

  function onCutListClick(e) {
    var btn = e.target.closest('[data-act]');
    var card = e.target.closest('.cut');
    if (!card) return;
    var id = card.getAttribute('data-id');
    var cut = findCut(id);
    if (!cut) return;
    var act = btn ? btn.getAttribute('data-act') : 'select';
    if (act === 'del') {
      state.cuts = state.cuts.filter(function (c) { return c.id !== id; });
      if (state.selCut === id) state.selCut = state.cuts[0] ? state.cuts[0].id : null;
      afterCutsChange('컷을 삭제했습니다');
      return;
    }
    if (act === 'up' || act === 'down') {
      var i = state.cuts.indexOf(cut);
      var j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= state.cuts.length) return;
      state.cuts[i] = state.cuts[j];
      state.cuts[j] = cut;
      state.selCut = id;
      afterCutsChange();
      return;
    }
    state.selCut = id;
    renderCuts();
    renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
  }

  function onCutListInput(e) {
    var input = e.target.closest('[data-prop]');
    if (!input) return;
    var card = e.target.closest('.cut');
    if (!card) return;
    var cut = findCut(card.getAttribute('data-id'));
    if (!cut) return;
    var prop = input.getAttribute('data-prop');
    if (prop === 'duration') {
      cut.duration = TK.clamp(parseFloat(input.value), 2, 10);
      var out = card.querySelector('[data-out="duration"]');
      if (out) out.textContent = cut.duration.toFixed(1) + 's';
      var meta = card.querySelector('.cut-meta span');
      if (meta) meta.textContent = cut.duration.toFixed(1) + '초 · ' + motionLabel(cut.motion);
      buildTimeline();
      if (t > totalDuration()) { t = totalDuration(); }
      updateTimeline();
      renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    } else if (prop === 'motion') {
      cut.motion = input.value;
      var meta2 = card.querySelector('.cut-meta span');
      if (meta2) meta2.textContent = cut.duration.toFixed(1) + '초 · ' + motionLabel(cut.motion);
      renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    } else if (prop === 'subtitle') {
      cut.subtitle = input.value;
      renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    }
  }

  function afterCutsChange(msg) {
    if (!state.selCut && state.cuts[0]) state.selCut = state.cuts[0].id;
    renderCuts();
    if (t > totalDuration()) t = 0;
    renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    if (msg) TK.toast(msg);
  }

  /* ---------- images ---------- */
  function addFiles(files) {
    var arr = Array.prototype.slice.call(files).filter(function (f) { return f.type.indexOf('image/') === 0; });
    if (!arr.length) { TK.toast('이미지 파일만 올릴 수 있습니다'); return; }
    var jobs = arr.map(function (f) { return TK.loadImageFile(f); });
    Promise.all(jobs).then(function (imgs) {
      imgs.forEach(function (img, i) {
        state.cuts.push({
          id: TK.uid('cut'),
          img: img,
          thumb: makeThumb(img),
          name: arr[i].name,
          duration: 3,
          motion: ['in', 'out', 'right', 'left'][state.cuts.length % 4],
          subtitle: ''
        });
      });
      if (!state.selCut) state.selCut = state.cuts[0].id;
      afterCutsChange(arr.length + '컷을 추가했습니다');
      if (!playing) { t = 0; }
    }).catch(function (err) { TK.toast(err.message); });
  }

  function makeThumb(img) {
    try {
      var c = document.createElement('canvas');
      c.width = 96; c.height = 170;
      var x = c.getContext('2d');
      var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      var s = Math.max(c.width / iw, c.height / ih);
      x.drawImage(img, (c.width - iw * s) / 2, (c.height - ih * s) / 2, iw * s, ih * s);
      return c.toDataURL('image/jpeg', 0.72);
    } catch (e) { return img.src; }
  }

  function makeSample(title, sub, c1, c2, idx) {
    return new Promise(function (resolve) {
      var c = document.createElement('canvas');
      c.width = 1080; c.height = 1920;
      var x = c.getContext('2d');
      var g = x.createLinearGradient(0, 0, 1080, 1920);
      g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
      // soft decorative circles
      var rg = x.createRadialGradient(820, 380, 20, 820, 380, 620);
      rg.addColorStop(0, 'rgba(255,255,255,.24)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = rg; x.fillRect(0, 0, 1080, 1920);
      var rg2 = x.createRadialGradient(200, 1560, 20, 200, 1560, 560);
      rg2.addColorStop(0, 'rgba(0,0,0,.35)');
      rg2.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = rg2; x.fillRect(0, 0, 1080, 1920);
      x.strokeStyle = 'rgba(255,255,255,.12)';
      x.lineWidth = 2;
      for (var i = 0; i < 6; i++) { x.beginPath(); x.arc(540, 780, 220 + i * 70, 0, Math.PI * 2); x.stroke(); }
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = 'rgba(255,255,255,.75)';
      x.font = '700 34px "Noto Sans KR", sans-serif';
      x.fillText('SAMPLE CUT ' + (idx + 1), 540, 560);
      x.fillStyle = '#fff';
      x.font = '900 108px "Noto Sans KR", sans-serif';
      var lines = title.split('\n');
      lines.forEach(function (line, i) {
        var y = 860 + i * 132 - (lines.length - 1) * 66;
        x.save();
        x.shadowColor = 'rgba(0,0,0,.45)';
        x.shadowBlur = 30;
        x.shadowOffsetY = 10;
        x.fillText(line, 540, y);
        x.restore();
      });
      x.font = '700 44px "Noto Sans KR", sans-serif';
      x.fillStyle = 'rgba(255,255,255,.9)';
      x.fillText(sub, 540, 1240);
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.src = c.toDataURL('image/jpeg', 0.92);
    });
  }

  function loadSample() {
    var defs = [
      ['오늘의 꿀팁', '3초면 끝나는 정리법', '#1B1035', '#7B2D8E'],
      ['이거 모르면\n손해예요', '2026년에 달라지는 것', '#0A1A2A', '#0E6B7A'],
      ['저장하고\n바로 써먹기', '구독과 좋아요는 사랑입니다', '#2A0A12', '#B3122F']
    ];
    Promise.all(defs.map(function (d, i) { return makeSample(d[0], d[1], d[2], d[3], i); })).then(function (imgs) {
      state.cuts = imgs.map(function (img, i) {
        return {
          id: TK.uid('cut'),
          img: img,
          thumb: img.src,
          name: 'sample-' + (i + 1) + '.jpg',
          duration: 3,
          motion: ['in', 'out', 'right'][i],
          subtitle: ['3초면 끝!', '이건 꼭 알아두세요', '저장 필수 📌'][i]
        };
      });
      state.selCut = state.cuts[0].id;
      t = 0;
      afterCutsChange('샘플 3컷을 불러왔습니다');
      renderFrame(0.01, false);
    });
  }

  /* ---------- BGM ---------- */
  function setBgm(file) {
    var ac = getAC();
    if (!ac) { TK.toast('이 브라우저에서는 오디오를 사용할 수 없습니다'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      ac.decodeAudioData(reader.result).then(function (buf) {
        state.bgm.buffer = buf;
        state.bgm.name = file.name;
        var el = document.getElementById('bgmName');
        if (el) el.textContent = file.name + ' · ' + TK.fmtTime(buf.duration);
        var rm = document.getElementById('bgmRemove');
        if (rm) rm.hidden = false;
        TK.toast('BGM을 올렸습니다 (' + TK.fmtTime(buf.duration) + ')');
      }).catch(function () {
        TK.toast('이 오디오 형식을 읽을 수 없습니다. MP3로 변환해 보세요');
      });
    };
    reader.readAsArrayBuffer(file);
  }

  /* ---------- export ---------- */
  function pickMime() {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    var cands = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm'
    ];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) { }
    }
    return '';
  }

  function setExportHint() {
    var el = document.getElementById('exportFormatHint');
    if (!el) return;
    if (!canvas || !canvas.captureStream) {
      el.textContent = '이 브라우저는 영상 녹화(captureStream)를 지원하지 않습니다. Chrome 최신 버전을 사용해 주세요.';
      return;
    }
    if (!window.MediaRecorder) {
      el.textContent = '이 브라우저는 MediaRecorder를 지원하지 않습니다. Chrome 최신 버전을 사용해 주세요.';
      return;
    }
    var m = pickMime();
    if (m) el.textContent = '내보내면 브라우저에 맞춰 MP4 또는 WebM으로 저장됩니다. (Chrome은 MP4 우선)';
    else el.textContent = '지원되는 영상 형식을 찾지 못했습니다.';
  }

  function startExport() {
    if (exporting) return;
    if (!state.cuts.length) { TK.toast('먼저 컷을 추가하세요'); return; }
    if (!canvas.captureStream || !window.MediaRecorder) { TK.toast('이 브라우저는 영상 내보내기를 지원하지 않습니다'); return; }
    var mime = pickMime();
    if (!mime) { TK.toast('지원되는 영상 형식이 없습니다'); return; }

    pause();
    exporting = true;
    t = 0;
    var fps = parseInt((document.getElementById('exportFps') || {}).value || '30', 10);
    var progress = document.getElementById('exportProgress');
    var done = document.getElementById('exportDone');
    if (progress) progress.hidden = false;
    if (done) done.hidden = true;
    var btns = [document.getElementById('btnExport'), document.getElementById('btnExport2')];
    btns.forEach(function (b) { if (b) b.disabled = true; });

    var stream;
    try { stream = canvas.captureStream(fps); } catch (e) { exporting = false; TK.toast('화면 캡처를 시작하지 못했습니다'); return; }

    var src = null, ac = null, dest = null, gain = null;
    if (state.bgm.buffer) {
      ac = getAC();
      if (ac) {
        if (ac.state === 'suspended') ac.resume();
        dest = ac.createMediaStreamDestination();
        src = ac.createBufferSource();
        src.buffer = state.bgm.buffer;
        gain = ac.createGain();
        gain.gain.value = state.bgm.volume / 100;
        src.connect(gain);
        gain.connect(dest);
        dest.stream.getAudioTracks().forEach(function (tr) { stream.addTrack(tr); });
      }
    }

    var chunks = [];
    var rec;
    try {
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12000000 });
    } catch (e) {
      try { rec = new MediaRecorder(stream); } catch (e2) {
        exporting = false; TK.toast('녹화기를 시작하지 못했습니다'); return;
      }
    }
    var usedMime = rec.mimeType || mime;

    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: usedMime.split(';')[0] });
      var fr = new FileReader();
      var done = function (ext) {
        var name = 'tubekit-short-' + TK.stamp() + '.' + ext;
        TK.saveBlob(blob, name);
        var sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
        var info = document.getElementById('exportInfo');
        if (info) info.textContent = name + ' · ' + sizeMb + 'MB · ' + totalDuration().toFixed(1) + '초 · ' + ext.toUpperCase();
        var again = document.getElementById('exportAgain');
        if (again) { again.href = URL.createObjectURL(blob); again.download = name; }
        if (done2) done2.hidden = false;
        if (progress) progress.hidden = true;
        exporting = false;
        btns.forEach(function (b) { if (b) b.disabled = false; });
        var pct = document.getElementById('xpPct');
        if (pct) pct.textContent = '100%';
        var hint = document.getElementById('exportFormatHint');
        if (hint) hint.textContent = '이 브라우저에서는 ' + ext.toUpperCase() + '로 저장됩니다.';
        TK.toast(ext.toUpperCase() + ' 저장 완료 (' + sizeMb + 'MB)');
        t = 0;
        renderFrame(0, false);
        updateTimeline();
      };
      var done2 = document.getElementById('exportDone');
      try {
        fr.onload = function () {
          var u8 = new Uint8Array(fr.result);
          var brand = String.fromCharCode(u8[4], u8[5], u8[6], u8[7]);
          done(brand === 'ftyp' ? 'mp4' : 'webm');
        };
        fr.readAsArrayBuffer(blob.slice(0, 16));
      } catch (e) {
        done(usedMime.indexOf('mp4') === 0 ? 'mp4' : 'webm');
      }
    };

    try {
      rec.start(250);
    } catch (e) {
      exporting = false; TK.toast('녹화를 시작하지 못했습니다'); return;
    }
    if (src) { try { src.start(); } catch (e) { } }

    var total = totalDuration();
    var startAt = performance.now();
    var xpBar = document.getElementById('xpBar');
    var xpPct = document.getElementById('xpPct');
    var xpLabel = document.getElementById('xpLabel');

    function tick(now) {
      var el = (now - startAt) / 1000;
      if (el >= total) {
        t = total;
        renderFrame(Math.max(0, total - 0.001), true);
        if (xpBar) xpBar.style.width = '100%';
        if (xpPct) xpPct.textContent = '100%';
        if (xpLabel) xpLabel.textContent = '마무리 중…';
        setTimeout(function () {
          try { rec.stop(); } catch (e) { }
          if (src) { try { src.stop(); } catch (e) { } }
        }, 260);
        return;
      }
      t = el;
      renderFrame(el, true);
      var p = Math.min(100, Math.round((el / total) * 100));
      if (xpBar) xpBar.style.width = p + '%';
      if (xpPct) xpPct.textContent = p + '%';
      if (xpLabel) xpLabel.textContent = '영상 녹화 중… ' + TK.fmtTime(el) + ' / ' + TK.fmtTime(total);
      exportRaf = requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- style controls ---------- */
  function syncStyleUi() {
    var st = state.style;
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = v; };
    var out = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
    set('subFont', st.font); set('subSize', st.size); out('subSizeOut', st.size);
    set('subStroke', st.stroke); out('subStrokeOut', st.stroke);
    set('subBoxOpacity', st.boxOpacity); out('subBoxOpacityOut', st.boxOpacity);
    var box = document.getElementById('subBox'); if (box) box.checked = st.box;
    var so = document.getElementById('subStrokeOn'); if (so) so.checked = st.strokeOn;
    var sh = document.getElementById('subShadow'); if (sh) sh.checked = st.shadow;
    var sp = document.getElementById('subPos');
    if (sp) sp.querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-pos') === st.pos); });
    var sz = document.getElementById('safeZone'); if (sz) sz.checked = state.safe;
    var bt = document.getElementById('btnSafeToggle');
    if (bt) { bt.classList.toggle('is-on', state.safe); bt.setAttribute('aria-pressed', state.safe ? 'true' : 'false'); }
    var vol = document.getElementById('bgmVolume'); if (vol) vol.value = state.bgm.volume;
    out('bgmVolumeOut', state.bgm.volume);
  }

  function bindStyleControls() {
    var map = [['subFont', 'font'], ['subSize', 'size'], ['subStroke', 'stroke'], ['subBoxOpacity', 'boxOpacity']];
    map.forEach(function (p) {
      var el = document.getElementById(p[0]);
      if (!el) return;
      el.addEventListener('input', function () {
        state.style[p[1]] = p[0] === 'subFont' ? el.value : parseFloat(el.value);
        var o = document.getElementById(p[0] + 'Out');
        if (o) o.textContent = el.value;
        renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
      });
    });
    [['subBox', 'box'], ['subStrokeOn', 'strokeOn'], ['subShadow', 'shadow']].forEach(function (p) {
      var el = document.getElementById(p[0]);
      if (!el) return;
      el.addEventListener('change', function () {
        state.style[p[1]] = el.checked;
        renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
      });
    });
    var sp = document.getElementById('subPos');
    if (sp) sp.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.style.pos = b.getAttribute('data-pos');
        syncStyleUi();
        renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
      });
    });
    var vol = document.getElementById('bgmVolume');
    if (vol) vol.addEventListener('input', function () {
      state.bgm.volume = parseFloat(vol.value);
      var o = document.getElementById('bgmVolumeOut');
      if (o) o.textContent = vol.value;
      if (previewGain) previewGain.gain.value = state.bgm.volume / 100;
    });
    var safe = document.getElementById('safeZone');
    if (safe) safe.addEventListener('change', function () {
      state.safe = safe.checked; syncStyleUi();
      renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    });
    var bt = document.getElementById('btnSafeToggle');
    if (bt) bt.addEventListener('click', function () {
      state.safe = !state.safe; syncStyleUi();
      renderFrame(Math.min(t, Math.max(0, totalDuration() - 0.001)), false);
    });
  }

  /* ---------- layout ---------- */
  function fitCanvas() {
    if (!canvas || !shell) return;
    var rect = shell.getBoundingClientRect();
    var availW = rect.width - 40;
    var availH;
    if (window.innerWidth <= 1040) {
      availH = Math.min(window.innerHeight * 0.56, 620);
    } else {
      availH = window.innerHeight - rect.top - 200;
    }
    availH = Math.max(availH, 300);
    availW = Math.max(availW, 150);
    var h = Math.min(availH, availW * 16 / 9, 900);
    var w = h * 9 / 16;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
  }

  /* ---------- init ---------- */
  function init() {
    canvas = document.getElementById('shortsCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    shell = document.getElementById('shortsShell');

    bindStyleControls();
    syncStyleUi();
    setExportHint();
    renderCuts();
    renderFrame(0, false);
    fitCanvas();

    var file = document.getElementById('shortsFile');
    var drop = document.getElementById('shortsDrop');
    if (drop) {
      drop.addEventListener('click', function () { file.click(); });
      drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
      ['dragenter', 'dragover'].forEach(function (evt) {
        drop.addEventListener(evt, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
      });
      ['dragleave', 'drop'].forEach(function (evt) {
        drop.addEventListener(evt, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
      });
      drop.addEventListener('drop', function (e) {
        if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
      });
    }
    if (file) file.addEventListener('change', function () {
      if (file.files && file.files.length) addFiles(file.files);
      file.value = '';
    });

    var s1 = document.getElementById('btnShortsSample');
    var s2 = document.getElementById('btnShortsSample2');
    if (s1) s1.addEventListener('click', loadSample);
    if (s2) s2.addEventListener('click', loadSample);
    var cl = document.getElementById('btnShortsClear');
    if (cl) cl.addEventListener('click', function () {
      if (!state.cuts.length) return;
      state.cuts = []; state.selCut = null; t = 0; pause();
      afterCutsChange('모든 컷을 지웠습니다');
    });

    var list = document.getElementById('cutList');
    if (list) {
      list.addEventListener('click', onCutListClick);
      list.addEventListener('input', onCutListInput);
      list.addEventListener('change', onCutListInput);
    }

    var playBtn = document.getElementById('btnPlay');
    if (playBtn) playBtn.addEventListener('click', togglePlay);

    var range = document.getElementById('tlRange');
    if (range) {
      range.addEventListener('input', function () {
        pause();
        seek(parseFloat(range.value) / 1000);
      });
    }

    var bgmFile = document.getElementById('bgmFile');
    var bgmDrop = document.getElementById('bgmDrop');
    if (bgmDrop) {
      bgmDrop.addEventListener('click', function () { bgmFile.click(); });
      bgmDrop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bgmFile.click(); } });
      ['dragenter', 'dragover'].forEach(function (evt) {
        bgmDrop.addEventListener(evt, function (e) { e.preventDefault(); bgmDrop.classList.add('is-drag'); });
      });
      ['dragleave', 'drop'].forEach(function (evt) {
        bgmDrop.addEventListener(evt, function (e) { e.preventDefault(); bgmDrop.classList.remove('is-drag'); });
      });
      bgmDrop.addEventListener('drop', function (e) {
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) setBgm(e.dataTransfer.files[0]);
      });
    }
    if (bgmFile) bgmFile.addEventListener('change', function () {
      if (bgmFile.files && bgmFile.files[0]) setBgm(bgmFile.files[0]);
      bgmFile.value = '';
    });
    var bgmRm = document.getElementById('bgmRemove');
    if (bgmRm) bgmRm.addEventListener('click', function () {
      state.bgm.buffer = null; state.bgm.name = '';
      document.getElementById('bgmName').textContent = '선택된 음악 없음';
      bgmRm.hidden = true;
      TK.toast('BGM을 제거했습니다');
    });

    var ex1 = document.getElementById('btnExport');
    var ex2 = document.getElementById('btnExport2');
    if (ex1) ex1.addEventListener('click', startExport);
    if (ex2) ex2.addEventListener('click', startExport);

    window.addEventListener('resize', function () { fitCanvas(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden && playing) pause(); });
  }

  TK.shorts = {
    init: init,
    resize: fitCanvas,
    render: function (time) { renderFrame(time == null ? t : time, false); },
    getState: function () { return state; },
    loadSample: loadSample
  };
})();
