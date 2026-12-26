/* حل مكعب روبيك — منطق الواجهة */
(function () {
  'use strict';

  var SOLVER = window.RubikSolver;

  var FACES = [
    { key: 'U', label: 'فوق', color: 'var(--u)', name: 'أبيض' },
    { key: 'R', label: 'يمين', color: 'var(--r)', name: 'أحمر' },
    { key: 'F', label: 'قدام', color: 'var(--f)', name: 'أخضر' },
    { key: 'D', label: 'تحت', color: 'var(--d)', name: 'أصفر' },
    { key: 'L', label: 'شمال', color: 'var(--l)', name: 'برتقالي' },
    { key: 'B', label: 'ورا', color: 'var(--b)', name: 'أزرق' }
  ];
  var FACE_INDEX = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };
  var COLOR_OF = ['var(--u)', 'var(--r)', 'var(--f)', 'var(--d)', 'var(--l)', 'var(--b)'];

  // شبكة مفرودة: فوق / (شمال قدام يمين ورا) / تحت
  var NET_POS = [
    { key: 'U', col: 2, row: 1 },
    { key: 'L', col: 1, row: 2 },
    { key: 'F', col: 2, row: 2 },
    { key: 'R', col: 3, row: 2 },
    { key: 'B', col: 4, row: 2 },
    { key: 'D', col: 2, row: 3 }
  ];

  var MOVE_NAMES = {
    U: 'فوق', D: 'تحت', R: 'يمين', L: 'شمال', F: 'قدام', B: 'ورا'
  };
  var MOVE_FACE_HINT = {
    U: 'الوش العلوي', D: 'الوش السفلي', R: 'الوش اليمين',
    L: 'الوش الشمال', F: 'الوش اللي قدامك', B: 'الوش اللي ورا'
  };

  var state = solvedState();
  var active = 0; // لون البالِت المختار
  var solution = null; // {moves, groups, states}

  var el = {
    net: document.getElementById('net'),
    palette: document.getElementById('palette'),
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
    moveName: document.getElementById('move-name'),
    moveFace: document.getElementById('move-face'),
    preview: document.getElementById('preview'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    showAllBtn: document.getElementById('show-all-btn'),
    allList: document.getElementById('all-list'),
    backBtn: document.getElementById('back-btn')
  };

  function solvedState() {
    var s = [];
    for (var f = 0; f < 6; f++) for (var i = 0; i < 9; i++) s.push(FACES[f].key);
    return s;
  }

  /* ---------- بناء شبكة الألوان ---------- */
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
          st.setAttribute('aria-label', 'استيكر ' + FACES[faceIdx].label + ' ' + (i + 1));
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

      var lab = document.createElement('div');
      lab.className = 'face-label';
      lab.textContent = FACES[faceIdx].label;
      cell.appendChild(lab);

      container.appendChild(cell);
    });
  }

  function paint(idx) {
    if (active < 0) { state[idx] = ''; } else { state[idx] = FACES[active].key; }
    renderStickers(el.net);
    hideError();
    save();
  }

  function renderStickers(container) {
    var stickers = container.querySelectorAll('.sticker');
    for (var i = 0; i < stickers.length; i++) {
      var idx = parseInt(stickers[i].getAttribute('data-idx'), 10);
      var key = state[idx];
      var f = key ? FACE_INDEX[key] : -1;
      stickers[i].style.background = f >= 0 ? COLOR_OF[f] : 'var(--empty)';
      stickers[i].classList.toggle('filled', f >= 0);
    }
  }

  function renderStatic(container, arr) {
    var stickers = container.querySelectorAll('.sticker');
    for (var i = 0; i < stickers.length; i++) {
      var idx = parseInt(stickers[i].getAttribute('data-idx'), 10);
      var key = arr[idx];
      var f = key ? FACE_INDEX[key] : -1;
      stickers[i].style.background = f >= 0 ? COLOR_OF[f] : 'var(--empty)';
    }
  }

  /* ---------- البالِت ---------- */
  function buildPalette() {
    el.palette.innerHTML = '';
    FACES.forEach(function (face, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (i === active ? ' active' : '');
      b.style.background = COLOR_OF[i];
      b.setAttribute('aria-label', face.name);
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
  }

  /* ---------- الحفظ ---------- */
  function save() {
    try { localStorage.setItem('rubik-state', state.join('')); } catch (e) {}
  }
  function load() {
    try {
      var s = localStorage.getItem('rubik-state');
      if (s && s.length === 54) state = s.split('');
    } catch (e) {}
  }

  /* ---------- الأخطاء ---------- */
  function showError(msg) {
    el.error.textContent = msg;
    el.error.hidden = false;
    el.error.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function hideError() { el.error.hidden = true; }

  /* ---------- حل ---------- */
  function doSolve() {
    var missing = 0;
    for (var i = 0; i < 54; i++) if (!state[i]) missing++;
    if (missing > 0) {
      showError('لسه فيه ' + missing + ' استيكر من غير لون. لوّن كل الاستيكرات الأول وبعدين دوس «حلّ المكعب».');
      return;
    }
    el.solveBtn.disabled = true;
    el.solveBtn.textContent = 'بستنى شوية…';

    setTimeout(function () {
      var str = state.join('');
      var res;
      try {
        res = SOLVER.solve(str);
      } catch (e) {
        res = { ok: false, message: 'حصلت مشكلة وأنا بحسب. جرب تاني.' };
      }
      el.solveBtn.disabled = false;
      el.solveBtn.textContent = 'حلّ المكعب';

      if (!res.ok) { showError(res.message || 'مش عارف أحل الحالة دي.'); return; }
      if (res.solved) { showError('المكعب ده محلول خلاص — مفيش حركات مطلوبة.'); return; }

      solution = buildSolution(str, res.moves);
      showSolveScreen();
    }, 30);
  }

  function buildSolution(startStr, moves) {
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
    var layer1Shown = false;
    if (layer1Last > cur && layer1Last < n) {
      groups.push({ title: 'الطبقة الأولى (الوش السفلي)', from: cur, to: layer1Last });
      cur = layer1Last;
      layer1Shown = true;
    }
    var f2lShown = false;
    if (f2lLast > cur && f2lLast < n) {
      groups.push({
        title: layer1Shown ? 'الطبقة التانية' : 'الطبقة الأولى والتانية',
        from: cur, to: f2lLast
      });
      cur = f2lLast;
      f2lShown = true;
    }
    var lastTitle;
    if (cur === 0) lastTitle = 'الحل كله';
    else if (layer1Shown || f2lShown) lastTitle = 'الطبقة الأخيرة';
    else lastTitle = 'المرحلة التانية: ترتيب القطع في مكانها';
    groups.push({ title: lastTitle, from: cur, to: n });
    return { moves: moves, states: states, groups: groups };
  }

  function groupOf(i) {
    var gs = solution.groups;
    for (var k = 0; k < gs.length; k++) {
      if (i >= gs[k].from && i < gs[k].to) return gs[k];
    }
    return gs[gs.length - 1];
  }

  var step = 0;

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
    var n = solution.moves.length;
    if (step >= n) {
      el.groupTitle.textContent = 'خلصت! المكعب محلول 🎉';
      el.moveSym.textContent = '✓';
      el.moveName.textContent = 'تمام';
      el.moveFace.textContent = 'اضغط «رجوع» لو عايز تحل مكعب تاني';
      el.bar.style.width = '100%';
      el.counter.textContent = n + ' من ' + n + ' حركة';
      el.nextBtn.disabled = true;
      el.prevBtn.disabled = false;
      renderStatic(el.preview, solution.states[n]);
      return;
    }
    var mv = solution.moves[step];
    var g = groupOf(step);
    el.groupTitle.textContent = g.title;
    el.moveSym.textContent = mv;
    el.moveName.textContent = moveName(mv);
    el.moveFace.textContent = MOVE_FACE_HINT[mv[0]] || '';
    el.counter.textContent = 'خطوة ' + (step + 1) + ' من ' + n;
    el.bar.style.width = Math.round(((step + 1) / n) * 100) + '%';
    el.nextBtn.disabled = false;
    el.prevBtn.disabled = step === 0;
    el.nextBtn.textContent = step === n - 1 ? 'آخر خطوة' : 'الخطوة اللي بعدها';
    renderStatic(el.preview, solution.states[step + 1]);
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
    state = str.split('');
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
