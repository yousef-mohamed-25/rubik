/* حل مكعب روبيك — منطق الواجهة */
window.RUBIK_BUILD = '6';
(function () {
  'use strict';

  var SOLVER = window.RubikSolver;

  // ألوان الاستيكرات (مش ألوان الأوجه — كل مكعب بيلف ألوانه زي ما هو)
  var COLORS = [
    { id: 'W', name: 'أبيض', css: '#f4f4f5' },
    { id: 'R', name: 'أحمر', css: '#e0332f' },
    { id: 'G', name: 'أخضر', css: '#16a34a' },
    { id: 'Y', name: 'أصفر', css: '#f5c211' },
    { id: 'O', name: 'برتقالي', css: '#f07c1e' },
    { id: 'B', name: 'أزرق', css: '#2f6fed' }
  ];
  var COLOR_BY_ID = {};
  COLORS.forEach(function (c) { COLOR_BY_ID[c.id] = c; });

  // أوجه المكعب بترتيب الـfacelets: U R F D L B
  var FACES = [
    { key: 'U', label: 'اللي فوق', start: 'W' },
    { key: 'R', label: 'على يمينك', start: 'R' },
    { key: 'F', label: 'اللي قدامك', start: 'G' },
    { key: 'D', label: 'اللي تحت', start: 'Y' },
    { key: 'L', label: 'على شمالك', start: 'O' },
    { key: 'B', label: 'اللي ورا', start: 'B' }
  ];
  var FACE_INDEX = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

  var NET_POS = [
    { key: 'U', col: 2, row: 1 },
    { key: 'L', col: 1, row: 2 },
    { key: 'F', col: 2, row: 2 },
    { key: 'R', col: 3, row: 2 },
    { key: 'B', col: 4, row: 2 },
    { key: 'D', col: 2, row: 3 }
  ];

  var MOVE_NAMES = { U: 'فوق', D: 'تحت', R: 'يمين', L: 'شمال', F: 'قدام', B: 'ورا' };

  // وصف كل حركة بالبلدي: الوش + إيه اللي بيتحرك فين
  var MOVE_INFO = {
    U: { face: 'الوش اللي فوق', base: 'الجزء اللي على يمينك ييجي ناحية قدامك', inv: 'الجزء اللي على شمالك ييجي ناحية قدامك' },
    D: { face: 'الوش اللي تحت', base: 'الجزء اللي قدامك يروح ناحية يمينك', inv: 'الجزء اللي قدامك يروح ناحية شمالك' },
    R: { face: 'الوش اللي على يمينك', base: 'الجزء اللي قدامك يطلع لفوق', inv: 'الجزء اللي قدامك ينزل لتحت' },
    L: { face: 'الوش اللي على شمالك', base: 'الجزء اللي قدامك ينزل لتحت', inv: 'الجزء اللي قدامك يطلع لفوق' },
    F: { face: 'الوش اللي قدامك', base: 'الجزء اللي فوق يروح ناحية يمينك', inv: 'الجزء اللي فوق يروح ناحية شمالك' },
    B: { face: 'الوش اللي ورا', base: 'الجزء اللي فوق يروح ناحية شمالك', inv: 'الجزء اللي فوق يروح ناحية يمينك' }
  };

  function arrowSvg(cw) {
    var cx = 28, cy = 28, r = 14;
    function pt(deg) {
      var rad = deg * Math.PI / 180;
      return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    }
    var angles = [];
    var a;
    // السهم بيخلص عند أعلى الدايرة: في اتجاه عقارب الساعة راسه بتشاور يمين، والعكس بتشاور شمال
    if (cw) { for (a = 0; a <= 270; a += 5) angles.push(a); }
    else { for (a = 180; a >= -90; a -= 5) angles.push(a); }
    var d = 'M ' + angles.map(function (deg) {
      var p = pt(deg);
      return p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    }).join(' L ');
    var p1 = pt(angles[angles.length - 1]);
    var p0 = pt(angles[angles.length - 2]);
    var dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= len; dy /= len;
    var nx = -dy, ny = dx;
    var tip = [p1[0] + dx * 9, p1[1] + dy * 9];
    var b1 = [p1[0] + nx * 5, p1[1] + ny * 5];
    var b2 = [p1[0] - nx * 5, p1[1] - ny * 5];
    var head = '<polygon points="' + [tip, b1, b2].map(function (p) {
      return p[0].toFixed(1) + ',' + p[1].toFixed(1);
    }).join(' ') + '" fill="#22c55e"/>';
    return '<svg viewBox="0 0 56 56" width="56" height="56">' +
      '<rect x="9" y="9" width="38" height="38" rx="9" fill="#232833" stroke="#39404d"/>' +
      '<path d="' + d + '" fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round"/>' +
      head + '</svg><div class="diagram-cap">بص للوش<br>من قدامه</div>';
  }

  var state = solvedState();
  var active = 0;
  var solution = null;
  var step = 0;

  var el = {
    net: document.getElementById('net'),
    palette: document.getElementById('palette'),
    paletteLabel: document.getElementById('palette-label'),
    error: document.getElementById('error'),
    solveBtn: document.getElementById('solve-btn'),
    solvedBtn: document.getElementById('solved-btn'),
    randomBtn: document.getElementById('random-btn'),
    clearBtn: document.getElementById('clear-btn'),
    inputScreen: document.getElementById('input-screen'),
    solveScreen: document.getElementById('solve-screen'),
    groupTitle: document.getElementById('group-title'),
    bar: document.getElementById('bar'),
    counter: document.getElementById('counter'),
    moveSym: document.getElementById('move-sym'),
    moveFaceName: document.getElementById('move-face-name'),
    moveEffect: document.getElementById('move-effect'),
    moveTurns: document.getElementById('move-turns'),
    moveDiagram: document.getElementById('move-diagram'),
    preview: document.getElementById('preview'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    showAllBtn: document.getElementById('show-all-btn'),
    allList: document.getElementById('all-list'),
    backBtn: document.getElementById('back-btn')
  };

  function solvedState() {
    var s = [];
    FACES.forEach(function (f) {
      for (var i = 0; i < 9; i++) s.push(f.start);
    });
    return s;
  }

  function colorCss(id) {
    return id && COLOR_BY_ID[id] ? COLOR_BY_ID[id].css : 'var(--empty)';
  }

  /* ---------- شبكة الألوان ---------- */
  function buildNet(container, interactive) {
    container.innerHTML = '';
    NET_POS.forEach(function (pos) {
      var faceIdx = FACE_INDEX[pos.key];
      var cell = document.createElement('div');
      cell.className = 'face-cell';
      cell.style.gridColumn = pos.col;
      cell.style.gridRow = pos.row;

      var face = document.createElement('div');
      face.className = 'face';
      face.setAttribute('data-face', pos.key);
      for (var i = 0; i < 9; i++) {
        var idx = faceIdx * 9 + i;
        var st;
        if (interactive) {
          st = document.createElement('button');
          st.type = 'button';
          st.setAttribute('aria-label', 'استيكر وش ' + FACES[faceIdx].label + ' رقم ' + (i + 1));
          st.addEventListener('click', (function (k) {
            return function () { paint(k); };
          })(idx));
        } else {
          st = document.createElement('div');
        }
        st.className = 'sticker';
        st.setAttribute('data-idx', String(idx));
        face.appendChild(st);
      }
      cell.appendChild(face);

      var bar = document.createElement('div');
      bar.className = 'face-bar';
      var lab = document.createElement('div');
      lab.className = 'face-label';
      lab.textContent = FACES[faceIdx].label;
      bar.appendChild(lab);
      if (interactive) {
        var rot = document.createElement('button');
        rot.type = 'button';
        rot.className = 'rot';
        rot.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3.2-6.9"/><path d="M21 4v5h-5"/></svg>';
        rot.title = 'لف وش ' + FACES[faceIdx].label + ' ٩٠ درجة';
        rot.setAttribute('aria-label', 'تدوير وش ' + FACES[faceIdx].label);
        rot.addEventListener('click', function () {
          rotateFace(faceIdx);
        });
        bar.appendChild(rot);
      }
      cell.appendChild(bar);
      container.appendChild(cell);
    });
  }

  function rotateFace(faceIdx) {
    var base = faceIdx * 9;
    var old = state.slice(base, base + 9);
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        state[base + 3 * r + c] = old[3 * (2 - c) + r];
      }
    }
    renderStickers(el.net);
    hideError();
    save();
  }

  function paint(idx) {
    state[idx] = active < 0 ? '' : COLORS[active].id;
    renderStickers(el.net);
    hideError();
    save();
  }

  function renderStickers(container) {
    var stickers = container.querySelectorAll('.sticker');
    for (var i = 0; i < stickers.length; i++) {
      var idx = parseInt(stickers[i].getAttribute('data-idx'), 10);
      var id = state[idx];
      stickers[i].style.background = colorCss(id);
      stickers[i].classList.toggle('filled', !!id);
    }
  }

  function renderStatic(container, arr) {
    var stickers = container.querySelectorAll('.sticker');
    for (var i = 0; i < stickers.length; i++) {
      var idx = parseInt(stickers[i].getAttribute('data-idx'), 10);
      var id = arr[idx];
      stickers[i].style.background = colorCss(id);
    }
  }

  /* ---------- البالِت ---------- */
  function buildPalette() {
    el.palette.innerHTML = '';
    COLORS.forEach(function (color, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (i === active ? ' active' : '');
      b.style.background = color.css;
      b.setAttribute('aria-label', color.name);
      b.addEventListener('click', function () {
        active = i;
        buildPalette();
      });
      el.palette.appendChild(b);
    });
    var eraser = document.createElement('button');
    eraser.type = 'button';
    eraser.className = 'swatch' + (active < 0 ? ' active' : '');
    eraser.style.background = 'var(--empty)';
    eraser.setAttribute('aria-label', 'مسح');
    eraser.innerHTML = '<span class="dot">مسح</span>';
    eraser.addEventListener('click', function () { active = -1; buildPalette(); });
    el.palette.appendChild(eraser);
    if (el.paletteLabel) {
      el.paletteLabel.textContent = active < 0
        ? 'دوس على أي استيكر عايز تمسحه'
        : 'اللون الحالي: ' + COLORS[active].name + ' — دوس على الاستيكرات اللي باللون ده';
    }
  }

  /* ---------- الحفظ ---------- */
  function save() {
    try { localStorage.setItem('rubik-state', state.join(',')); } catch (e) {}
  }
  function load() {
    try {
      var s = localStorage.getItem('rubik-state');
      if (!s) return;
      if (s.indexOf(',') > -1) {
        var parts = s.split(',');
        if (parts.length === 54) state = parts;
      } else if (s.length === 54) {
        // نسخة قديمة كانت بتخزن حروف الأوجه
        var map = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' };
        state = s.split('').map(function (ch) { return map[ch] || ''; });
      }
    } catch (e) {}
  }

  /* ---------- رسائل ---------- */
  function showError(msg) {
    el.error.textContent = msg;
    el.error.hidden = false;
    el.error.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function hideError() { el.error.hidden = true; }

  /* ---------- اشتقاق السكيم من السناتر ---------- */
  function canonical() {
    var missingByFace = [];
    FACES.forEach(function (f) {
      var base = FACE_INDEX[f.key] * 9;
      var n = 0;
      for (var i = 0; i < 9; i++) if (!state[base + i]) n++;
      if (n) missingByFace.push({ face: f, count: n, base: base });
    });
    if (missingByFace.length) {
      var total = missingByFace.reduce(function (a, b) { return a + b.count; }, 0);
      var where = missingByFace.map(function (m) {
        var spots = [];
        for (var i = 0; i < 9; i++) {
          if (!state[m.base + i]) spots.push('صف ' + (Math.floor(i / 3) + 1) + ' عمود ' + (i % 3 + 1));
        }
        var list = spots.length <= 4 ? ' (' + spots.join('، ') + ')' : '';
        return m.count + ' في وش ' + m.face.label + list;
      }).join('، ');
      return {
        ok: false,
        message: 'لسه ناقص ' + total + ' استيكر من غير لون: ' + where + '. كمّل الألوان الأول وبعدين دوس «حلّ المكعب».'
      };
    }

    var centers = {};
    var centerFace = {};
    for (var i = 0; i < FACES.length; i++) {
      var f = FACES[i];
      var c = state[FACE_INDEX[f.key] * 9 + 4];
      if (centers[c]) {
        return {
          ok: false,
          message: 'لون سنتر وش ' + f.label + ' هو نفسه لون سنتر وش ' + centers[c].label +
            ' (' + COLOR_BY_ID[c].name + '). كل وش لازم يكون سنتره لون مختلف — راجع السناتر الستة.'
        };
      }
      centers[c] = f;
      centerFace[f.key] = c;
    }

    var colorToFace = {};
    Object.keys(centerFace).forEach(function (fk) { colorToFace[centerFace[fk]] = fk; });

    var out = [];
    for (var k = 0; k < 54; k++) {
      var id = state[k];
      if (!colorToFace[id]) {
        var faceKey = FACES[Math.floor(k / 9)].key;
        var p = k % 9;
        return {
          ok: false,
          message: 'في استيكر لونه ' + (COLOR_BY_ID[id] ? COLOR_BY_ID[id].name : 'غير معروف') +
            ' في وش ' + FACES[Math.floor(k / 9)].label + ' (صف ' + (Math.floor(p / 3) + 1) + ' عمود ' + (p % 3 + 1) +
            ') — واللون ده مش موجود في أي سنتر. يا إما السنتر غلط، يا إما الاستيكر ده غلط.'
        };
      }
      out.push(colorToFace[id]);
    }

    var colorName = {};
    FACES.forEach(function (f) {
      colorName[f.key] = COLOR_BY_ID[centerFace[f.key]].name;
    });

    return { ok: true, str: out.join(''), colorName: colorName, scheme: centerFace };
  }

  /* ---------- حل ---------- */
  function doSolve() {
    var canon = canonical();
    if (!canon.ok) { showError(canon.message); return; }

    el.solveBtn.disabled = true;
    el.solveBtn.textContent = 'بستنى شوية…';

    setTimeout(function () {
      var res;
      try {
        res = SOLVER.solve(canon.str, 22, canon.colorName);
      } catch (e) {
        res = { ok: false, message: 'حصلت مشكلة وأنا بحسب. جرب تاني.' };
      }
      el.solveBtn.disabled = false;
      el.solveBtn.textContent = 'حلّ المكعب';

      if (!res.ok) { showError(res.message || 'مش عارف أحل الحالة دي.'); return; }
      if (res.solved) { showError('المكعب ده محلول خلاص — مفيش حركات مطلوبة.'); return; }

      solution = buildSolution(canon.str, res.moves, canon.colorName, canon.scheme);
      showSolveScreen();
    }, 30);
  }

  function buildSolution(startStr, moves, colorName, scheme) {
    var states = [startStr];
    for (var i = 0; i < moves.length; i++) {
      states.push(SOLVER.stateAfter(states[i], [moves[i]]));
    }
    var n = moves.length;
    var prog = states.map(function (s) { return SOLVER.progress(s); });

    var p1End = -1;
    for (var i = 0; i <= n; i++) {
      if (prog[i].g1) { p1End = i; break; }
    }
    if (p1End <= 0 || p1End >= n) p1End = -1;

    var layer1Last = -1, f2lLast = -1;
    for (var j = 0; j < n; j++) {
      if (prog[j].layer1 && j > p1End) layer1Last = j;
    }
    for (var k = 0; k < n; k++) {
      if (prog[k].f2l && k > (layer1Last > 0 ? layer1Last : p1End)) f2lLast = k;
    }

    var groups = [];
    var cur = 0;
    if (p1End > 0) {
      groups.push({ title: 'المرحلة الأولى: تظبيط اتجاهات القطع', from: 0, to: p1End });
      cur = p1End;
    }
    var layer1Shown = false, f2lShown = false;
    if (layer1Last > cur && layer1Last < n) {
      groups.push({ title: 'الطبقة الأولى (الوش السفلي)', from: cur, to: layer1Last });
      cur = layer1Last;
      layer1Shown = true;
    }
    if (f2lLast > cur && f2lLast < n) {
      groups.push({ title: layer1Shown ? 'الطبقة التانية' : 'الطبقة الأولى والتانية', from: cur, to: f2lLast });
      cur = f2lLast;
      f2lShown = true;
    }
    var lastTitle;
    if (cur === 0) lastTitle = 'الحل كله';
    else if (layer1Shown || f2lShown) lastTitle = 'الطبقة الأخيرة';
    else lastTitle = 'المرحلة التانية: ترتيب القطع في مكانها';
    groups.push({ title: lastTitle, from: cur, to: n });

    var display = states.map(function (st) {
      return st.split('').map(function (ch) { return scheme[ch] || ''; });
    });
    return { moves: moves, states: states, groups: groups, colorName: colorName, start: startStr, display: display };
  }

  function groupOf(i) {
    var gs = solution.groups;
    for (var k = 0; k < gs.length; k++) {
      if (i >= gs[k].from && i < gs[k].to) return gs[k];
    }
    return gs[gs.length - 1];
  }

  function showSolveScreen() {
    step = 0;
    el.inputScreen.hidden = true;
    el.solveScreen.hidden = false;
    el.allList.hidden = true;
    el.showAllBtn.textContent = 'اعرض الحل كله مرة واحدة';
    el.preview.className = 'net preview';
    buildNet(el.preview, false);
    renderStep();
    window.scrollTo(0, 0);
  }

  function moveName(mv) {
    var face = mv[0];
    var suffix = mv.length > 1 ? mv[1] : '';
    var base = MOVE_NAMES[face] || face;
    if (suffix === "'") return base + ' عكس';
    if (suffix === '2') return base + ' مرتين';
    return base;
  }

  function renderStep() {
    if (!el.moveFaceName || !el.moveEffect || !el.moveTurns || !el.moveDiagram) {
      el.groupTitle.textContent = 'النسخة اللي على الجهاز قديمة — اقفل الأيقونة وافتحها تاني';
      return;
    }
    var n = solution.moves.length;
    if (step >= n) {
      el.groupTitle.textContent = 'خلصت! المكعب اتحل';
      el.moveDiagram.innerHTML = '';
      el.moveFaceName.textContent = 'تمام';
      el.moveEffect.textContent = 'المكعب بقى محلول';
      el.moveTurns.textContent = 'اضغط «رجوع» لو عايز تحل مكعب تاني';
      el.moveSym.textContent = '✓';
      el.bar.style.width = '100%';
      el.counter.textContent = n + ' من ' + n + ' حركة';
      el.nextBtn.disabled = true;
      el.prevBtn.disabled = false;
      renderStatic(el.preview, solution.display[n]);
      return;
    }
    var mv = solution.moves[step];
    var g = groupOf(step);
    var face = mv[0];
    var suffix = mv.length > 1 ? mv[1] : '';
    var info = MOVE_INFO[face] || { face: face, base: '', inv: '' };
    el.groupTitle.textContent = g.title;
    el.moveDiagram.innerHTML = arrowSvg(suffix !== "'");
    el.moveFaceName.textContent = info.face;
    el.moveEffect.textContent = suffix === "'" ? info.inv : info.base;
    el.moveTurns.textContent = suffix === "'" ? 'لفّة واحدة عكس عقارب الساعة'
      : suffix === '2' ? 'مرتين ورا بعض' : 'لفّة واحدة مع عقارب الساعة';
    el.moveSym.textContent = mv;
    el.counter.textContent = 'خطوة ' + (step + 1) + ' من ' + n;
    el.bar.style.width = Math.round(((step + 1) / n) * 100) + '%';
    el.nextBtn.disabled = false;
    el.prevBtn.disabled = step === 0;
    el.nextBtn.textContent = step === n - 1 ? 'آخر خطوة' : 'الخطوة اللي بعدها';
    renderStatic(el.preview, solution.display[step + 1]);
  }

  function showAll() {
    if (!el.allList.hidden) {
      el.allList.hidden = true;
      el.showAllBtn.textContent = 'اعرض الحل كله مرة واحدة';
      return;
    }
    var html = '';
    solution.groups.forEach(function (g) {
      html += '<div class="all-group"><h3>' + g.title + ' (' + (g.to - g.from) + ' حركة)</h3><div class="all-moves">';
      for (var i = g.from; i < g.to; i++) {
        html += '<div class="chip">' + moveName(solution.moves[i]) + '<b>' + solution.moves[i] + '</b></div>';
      }
      html += '</div></div>';
    });
    el.allList.innerHTML = html;
    el.allList.hidden = false;
    el.showAllBtn.textContent = 'اخفِ الحل';
  }

  /* ---------- الأحداث ---------- */
  el.solveBtn.addEventListener('click', doSolve);
  el.solvedBtn.addEventListener('click', function () {
    state = solvedState();
    renderStickers(el.net);
    hideError();
    save();
  });
  el.clearBtn.addEventListener('click', function () {
    state = [];
    for (var i = 0; i < 54; i++) state.push('');
    renderStickers(el.net);
    hideError();
    save();
  });
  el.randomBtn.addEventListener('click', function () {
    var faces = ['U', 'R', 'F', 'D', 'L', 'B'];
    var sfx = ['', "'", '2'];
    var moves = [];
    for (var i = 0; i < 22; i++) {
      moves.push(faces[Math.floor(Math.random() * 6)] + sfx[Math.floor(Math.random() * 3)]);
    }
    var str = SOLVER.stateAfter(solvedState().join(''), moves);
    var map = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' };
    state = str.split('').map(function (ch) { return map[ch] || ''; });
    renderStickers(el.net);
    hideError();
    save();
  });
  el.nextBtn.addEventListener('click', function () {
    if (step < solution.moves.length) { step++; renderStep(); }
  });
  el.prevBtn.addEventListener('click', function () {
    if (step > 0) { step--; renderStep(); }
  });
  el.showAllBtn.addEventListener('click', showAll);
  el.backBtn.addEventListener('click', function () {
    el.solveScreen.hidden = true;
    el.inputScreen.hidden = false;
    window.scrollTo(0, 0);
  });

  /* ---------- بدء التشغيل ---------- */
  load();
  buildNet(el.net, true);
  renderStickers(el.net);
  buildPalette();
  try { SOLVER.init(); } catch (e) {}

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
