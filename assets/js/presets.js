/* TubeKit — shared data & helpers (no modules, global TK) */
(function () {
  'use strict';

  var TK = window.TK || {};
  window.TK = TK;

  var uidN = 0;
  TK.uid = function (p) { return (p || 'id') + '-' + (++uidN) + '-' + Math.random().toString(36).slice(2, 7); };
  TK.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  TK.lerp = function (a, b, t) { return a + (b - a) * t; };
  TK.ease = function (t) { return t * t * (3 - 2 * t); };

  TK.W = 1280; TK.H = 720;
  TK.SW = 1080; TK.SH = 1920;

  TK.FONTS = [
    { id: 'Black Han Sans', label: '블랙 한 산스 (초강조)' },
    { id: 'Do Hyeon', label: '도현 (굵은 고딕)' },
    { id: 'Jua', label: '주아 (말랑한 고딕)' },
    { id: 'Noto Sans KR', label: '노토 산스 (본문)' },
    { id: 'Bebas Neue', label: '베바스 (영문 캡션)' },
    { id: 'Anton', label: '안톤 (영문 임팩트)' },
    { id: 'Pretendard', label: '프리텐다드 (모던)' }
  ];

  TK.GRADIENTS = [
    { name: '크림슨', colors: ['#160307', '#7C0A20', '#FF2E4C'] },
    { name: '딥 네이비', colors: ['#04060F', '#101A3A', '#24408C'] },
    { name: '미드나잇 퍼플', colors: ['#0B0418', '#3A125F', '#8B4DE0'] },
    { name: '선셋', colors: ['#1A0A05', '#B23A0F', '#FF8A3D'] },
    { name: '포레스트', colors: ['#04120C', '#0F3A26', '#2E8B57'] },
    { name: '시안 테크', colors: ['#020A10', '#063A4A', '#00D4FF'] },
    { name: '모노', colors: ['#08090C', '#15181F', '#2B3040'] },
    { name: '핑크', colors: ['#160611', '#5E1246', '#FF7A9C'] }
  ];

  TK.STICKER_DEFS = [
    { kind: 'badge', label: '속보', color: '#FF2E4C', icon: '속보', sub: '배지' },
    { kind: 'badge', label: '충격', color: '#FF2E8A', icon: '충격', sub: '배지' },
    { kind: 'badge', label: '100%', color: '#FFC53D', icon: '100%', sub: '배지' },
    { kind: 'badge', label: '실화', color: '#00D4FF', icon: '실화', sub: '배지' },
    { kind: 'arrow', label: '화살표', color: '#FFD400', icon: '➜', sub: '강조' },
    { kind: 'circle', label: '강조 원', color: '#FF2E4C', icon: '⭕', sub: '빨간 원' },
    { kind: 'box', label: '테두리', color: '#00D4FF', icon: '▢', sub: '테두리' }
  ];

  /* ---------- layers ---------- */
  TK.textLayer = function (over) {
    var base = {
      id: TK.uid('layer'),
      type: 'text',
      role: 'main',
      text: '제목을 입력하세요',
      font: 'Black Han Sans',
      weight: 400,
      size: 100,
      color1: '#FFFFFF',
      color2: '#FFD9DE',
      gradient: false,
      strokeWidth: 9,
      strokeColor: '#000000',
      shadow: true,
      shadowBlur: 26,
      shadowY: 10,
      shadowColor: 'rgba(0,0,0,0.62)',
      glow: false,
      glowColor: '#00D4FF',
      glowBlur: 38,
      highlight: false,
      highlightColor: '#FFE94A',
      box: false,
      boxColor: '#FF2E4C',
      boxRadius: 14,
      boxPadX: 26,
      boxPadY: 12,
      align: 'center',
      x: 640,
      y: 300,
      maxWidth: 1120,
      lineHeight: 1.16,
      letterSpacing: -2,
      rotate: 0,
      opacity: 1,
      visible: true
    };
    for (var k in over) { if (Object.prototype.hasOwnProperty.call(over, k)) base[k] = over[k]; }
    return base;
  };

  TK.sticker = function (over) {
    var base = {
      id: TK.uid('stk'),
      kind: 'badge',
      label: '속보',
      color: '#FF2E4C',
      x: 1040,
      y: 180,
      scale: 1,
      rotate: -4,
      visible: true
    };
    for (var k in over) { if (Object.prototype.hasOwnProperty.call(over, k)) base[k] = over[k]; }
    return base;
  };

  /* ---------- presets ---------- */
  TK.PRESETS = [
    {
      id: 'cider',
      name: '사이다 · 뉴스 속보',
      short: '속보형',
      sample: '빌린 돈 3억\n결국엔 이렇게 됩니다',
      badge: '속보',
      badgeColor: '#FF2E4C',
      colors: ['#2A0410', '#8E0C24', '#FF3B52'],
      angle: 120,
      decor: 'rays',
      dim: 14,
      vignette: 36,
      layers: [
        { role: 'badge', text: '속보', x: 640, y: 78, size: 44, font: 'Noto Sans KR', weight: 900, box: true, boxColor: '#FF2E4C', boxPadX: 24, boxPadY: 10, boxRadius: 10, letterSpacing: 2, strokeWidth: 0, shadow: true },
        { role: 'main', text: '빌린 돈 3억\n결국엔 이렇게 됩니다', x: 640, y: 236, size: 104, font: 'Black Han Sans', size2: 104, strokeWidth: 10, strokeColor: '#0A0203', letterSpacing: -3, lineHeight: 1.14, color1: '#FFFFFF', color2: '#FFFFFF' },
        { role: 'sub', text: '전문가가 경고한 진짜 결말', x: 640, y: 552, size: 44, font: 'Noto Sans KR', weight: 700, box: true, boxColor: 'rgba(0,0,0,0.52)', color1: '#FFF1F3', color2: '#FFF1F3', letterSpacing: -1 }
      ],
      stickers: [
        { kind: 'arrow', x: 1112, y: 470, scale: 1, rotate: 4, color: '#FFD400' }
      ]
    },
    {
      id: 'mystery',
      name: '미스터리 · 다큐',
      short: '다큐형',
      sample: '새벽 3시\n그 집에선 무슨 일이',
      badge: '실화',
      badgeColor: '#00D4FF',
      colors: ['#04060F', '#101A3A', '#1B2B5E'],
      angle: 160,
      decor: 'glow',
      dim: 10,
      vignette: 58,
      layers: [
        { role: 'badge', text: '실화 · 미스터리', x: 640, y: 80, size: 30, font: 'Noto Sans KR', weight: 700, box: true, boxColor: 'rgba(0,212,255,0.14)', color1: '#7BE7FF', color2: '#7BE7FF', letterSpacing: 6, strokeWidth: 0, shadow: false, boxRadius: 8, boxPadX: 20, boxPadY: 8 },
        { role: 'main', text: '새벽 3시\n그 집에선 무슨 일이', x: 640, y: 252, size: 88, font: 'Do Hyeon', gradient: true, color1: '#FFFFFF', color2: '#9FC2FF', strokeWidth: 7, strokeColor: '#02040A', glow: true, glowColor: '#2E7BFF', glowBlur: 44, letterSpacing: -1, lineHeight: 1.22 },
        { role: 'sub', text: '아무도 말하지 않은 진실', x: 640, y: 566, size: 38, font: 'Noto Sans KR', weight: 500, color1: '#A9BCD9', color2: '#A9BCD9', strokeWidth: 0, shadow: true, letterSpacing: 1 }
      ],
      stickers: [
        { kind: 'box', x: 1060, y: 190, scale: 0.9, rotate: 3, color: '#00D4FF' }
      ]
    },
    {
      id: 'money',
      name: '재테크 · 경고',
      short: '경고형',
      sample: '지금 안 팔면\n10년 뒤 후회합니다',
      badge: '경고',
      badgeColor: '#FFC53D',
      colors: ['#0B0C07', '#3A2E05', '#8A6A00'],
      angle: 140,
      decor: 'grid',
      dim: 16,
      vignette: 44,
      layers: [
        { role: 'badge', text: '경고', x: 640, y: 76, size: 38, font: 'Noto Sans KR', weight: 900, box: true, boxColor: '#FFC53D', boxPadX: 22, boxPadY: 9, letterSpacing: 2, strokeWidth: 0, color1: '#1A1200', color2: '#1A1200', shadow: false },
        { role: 'main', text: '지금 안 팔면\n10년 뒤 후회합니다', x: 640, y: 232, size: 96, font: 'Black Han Sans', gradient: true, color1: '#FFFFFF', color2: '#FFDF80', strokeWidth: 9, strokeColor: '#080600', letterSpacing: -3, lineHeight: 1.14 },
        { role: 'sub', text: '월 30만원으로 시작하는 법', x: 640, y: 556, size: 40, font: 'Noto Sans KR', weight: 700, box: true, boxColor: 'rgba(0,0,0,0.55)', color1: '#FFEFC2', color2: '#FFEFC2', letterSpacing: -1 }
      ],
      stickers: [
        { kind: 'badge', label: '100%', x: 1152, y: 302, scale: 0.92, rotate: 9, color: '#FF2E4C' }
      ]
    },
    {
      id: 'vlog',
      name: '브이로그 · 감성',
      short: '감성형',
      sample: '오늘도\n나답게 살았습니다',
      badge: '#브이로그',
      badgeColor: '#FFB3C7',
      colors: ['#2A1030', '#7A2B5E', '#FF9A8B'],
      angle: 115,
      decor: 'glow',
      dim: 8,
      vignette: 26,
      layers: [
        { role: 'badge', text: '#브이로그   DAY 07', x: 130, y: 150, size: 28, font: 'Noto Sans KR', weight: 700, align: 'left', box: false, color1: '#FFE3EC', color2: '#FFE3EC', letterSpacing: 3, strokeWidth: 0, shadow: true, maxWidth: 900 },
        { role: 'main', text: '오늘도\n나답게 살았습니다', x: 128, y: 268, size: 82, font: 'Jua', align: 'left', color1: '#FFFFFF', color2: '#FFFFFF', strokeWidth: 0, shadow: true, shadowBlur: 30, shadowY: 8, letterSpacing: -2, lineHeight: 1.28, maxWidth: 1000 },
        { role: 'sub', text: '퇴사 후 첫 번째 기록 · 브이로그', x: 132, y: 556, size: 34, font: 'Jua', align: 'left', color1: '#FFD3E0', color2: '#FFD3E0', strokeWidth: 0, shadow: true, letterSpacing: 0 }
      ],
      stickers: []
    },
    {
      id: 'game',
      name: '게임 · 하이라이트',
      short: '게임형',
      sample: '역대급\n1위 매치',
      badge: 'EP.07',
      badgeColor: '#00D4FF',
      colors: ['#0A0418', '#3A0B6B', '#00A6D6'],
      angle: 130,
      decor: 'streaks',
      dim: 12,
      vignette: 40,
      layers: [
        { role: 'badge', text: 'EP.07  HIGHLIGHT', x: 640, y: 82, size: 34, font: 'Bebas Neue', weight: 400, box: false, color1: '#7BEAFF', color2: '#00D4FF', letterSpacing: 8, strokeWidth: 0, shadow: true },
        { role: 'main', text: '역대급\n1위 매치', x: 640, y: 238, size: 124, font: 'Black Han Sans', gradient: true, color1: '#FFFFFF', color2: '#7BEAFF', strokeWidth: 10, strokeColor: '#05020E', glow: true, glowColor: '#00D4FF', glowBlur: 48, letterSpacing: -2, lineHeight: 1.1 },
        { role: 'sub', text: '이 판은 무조건 봐야 함', x: 640, y: 562, size: 38, font: 'Noto Sans KR', weight: 700, box: true, boxColor: 'rgba(6,2,18,0.62)', color1: '#DFF8FF', color2: '#DFF8FF', letterSpacing: 0 }
      ],
      stickers: [
        { kind: 'badge', label: '충격', x: 1088, y: 500, scale: 0.88, rotate: -8, color: '#FF2E8A' }
      ]
    }
  ];

  TK.getPreset = function (id) {
    for (var i = 0; i < TK.PRESETS.length; i++) { if (TK.PRESETS[i].id === id) return TK.PRESETS[i]; }
    return TK.PRESETS[0];
  };

  TK.buildPreset = function (preset) {
    var layers = preset.layers.map(function (l) {
      var o = {};
      for (var k in l) { if (Object.prototype.hasOwnProperty.call(l, k)) o[k] = l[k]; }
      delete o.size2;
      return TK.textLayer(o);
    });
    var stickers = (preset.stickers || []).map(function (s) {
      var o = {};
      for (var k in s) { if (Object.prototype.hasOwnProperty.call(s, k)) o[k] = s[k]; }
      return TK.sticker(o);
    });
    return { id: preset.id, name: preset.name, colors: preset.colors.slice(), angle: preset.angle, decor: preset.decor, dim: preset.dim, vignette: preset.vignette, layers: layers, stickers: stickers };
  };

  /* ---------- color helpers ---------- */
  TK.hexA = function (hex, a) {
    if (!hex) return 'rgba(0,0,0,' + a + ')';
    if (hex.charAt(0) !== '#') return hex;
    var h = hex.slice(1);
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  };

  TK.isDark = function (hex) {
    if (!hex || hex.charAt(0) !== '#' || hex.length < 7) return true;
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return (r * 0.299 + g * 0.587 + b * 0.114) < 150;
  };

  /* ---------- canvas helpers ---------- */
  TK.roundRect = function (ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
  TK.roundRectPath = TK.roundRect;

  TK.linearGradient = function (ctx, x0, y0, x1, y1, colors) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < colors.length; i++) {
      g.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), colors[i]);
    }
    return g;
  };

  TK.angleGradient = function (ctx, w, h, angleDeg, colors) {
    var rad = (angleDeg - 90) * Math.PI / 180;
    var cx = w / 2, cy = h / 2;
    var len = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
    var dx = Math.cos(rad) * len / 2, dy = Math.sin(rad) * len / 2;
    return TK.linearGradient(ctx, cx - dx, cy - dy, cx + dx, cy + dy, colors);
  };

  TK.fmtTime = function (s) {
    s = Math.max(0, s);
    var m = Math.floor(s / 60);
    var sec = Math.floor(s % 60);
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  };

  TK.stamp = function () {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  };

  TK.saveBlob = function (blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
  };

  TK.loadImageFile = function (file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이미지를 읽을 수 없습니다: ' + file.name)); };
      img.src = url;
    });
  };

  TK.ensureFonts = function () {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var jobs = [];
    TK.FONTS.forEach(function (f) {
      var w = (f.id === 'Noto Sans KR' || f.id === 'Pretendard') ? '700' : '400';
      try { jobs.push(document.fonts.load(w + ' 64px "' + f.id + '"', '가나다ABC123')); } catch (e) { /* ignore */ }
    });
    try {
      jobs.push(document.fonts.load('900 64px "Noto Sans KR"', '가나다ABC'));
      jobs.push(document.fonts.load('500 64px "Noto Sans KR"', '가나다ABC'));
    } catch (e) { /* ignore */ }
    return Promise.all(jobs).catch(function () { });
  };

  TK.toastEl = null;
  TK.toast = function (msg, ms) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add('show'); });
    clearTimeout(TK._toastT);
    TK.toastT = setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { el.hidden = true; }, 300);
    }, ms || 2600);
  };
})();
