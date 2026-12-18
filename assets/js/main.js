(function () {
  var root = document.documentElement;

  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  /* Language */
  function setLang(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang === 'sr' ? 'sr-Latn' : 'en');
    var t = document.querySelector('meta[name="x-title-' + lang + '"]');
    if (t) document.title = t.content;
  }
  setLang(root.getAttribute('data-lang') || 'en');
  document.querySelectorAll('[data-toggle="lang"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-lang') === 'en' ? 'sr' : 'en';
      setLang(next);
      store('lang', next);
    });
  });

  /* Theme: Papir (light) and Noc (dark) */
  var darkMq = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() {
    var t = root.getAttribute('data-theme');
    return t ? t === 'dark' : darkMq.matches;
  }
  document.querySelectorAll('[data-toggle="theme"]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      store('theme', next);
    });
  });

  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  /* The title block is dated the day you look at it, as d. m. yyyy. */
  document.querySelectorAll('[data-date]').forEach(function (el) { var d = new Date(); el.textContent = d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear(); });

  /* Nav: the brackets move to the section that is on screen. */
  (function () {
    var links = document.querySelectorAll('.dn-nav ul a[href^="#"]'), secs = [];
    links.forEach(function (a) { var el = document.querySelector(a.getAttribute('href')); if (el) secs.push([el, a]); });
    if (!secs.length) return;
    var ticking = false;
    function mark() {
      ticking = false;
      var line = window.innerHeight * 0.4, cur = secs[0][1];
      secs.forEach(function (p) { if (p[0].getBoundingClientRect().top <= line) cur = p[1]; });
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atEnd) cur = secs[secs.length - 1][1];
      links.forEach(function (a) { if (a === cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      secs.forEach(function (p) { p[0].classList.toggle('here', p[1] === cur); });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  })();

  /* j and k step through the projects, the way they step through lines in vim.
     On a game they scroll to it; on a row of the index they put the focus there, so Enter opens it. */
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'j' && e.key !== 'k')) return;
    if (/^(input|textarea|select)$/i.test(e.target.tagName || '')) return;
    var items = [].slice.call(document.querySelectorAll('.game, details.row')), at = -1;
    var focused = document.activeElement && document.activeElement.closest ? document.activeElement.closest('details.row') : null;
    if (focused) at = items.indexOf(focused);
    else items.forEach(function (c, n) { if (c.getBoundingClientRect().top < 80) at = n; });
    var onTop = focused || (at > -1 && Math.abs(items[at].getBoundingClientRect().top) < 80);
    var next = e.key === 'j' ? items[at + 1] : items[onTop ? at - 1 : at];
    if (!next) return;
    if (next.matches('details')) { next.querySelector('summary').focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' }); }
    else { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); next.scrollIntoView({ block: 'start' }); }
  });

  /* Footer: what time it is in Belgrade right now. */
  document.querySelectorAll('[data-belgrade]').forEach(function (el) {
    function tick() {
      try {
        el.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Belgrade', hour: '2-digit', minute: '2-digit' }).format(new Date());
      } catch (e) {}
    }
    tick();
    setInterval(tick, 20000);
  });

  /* The index: a row opens in place, and its drawing prints line by line the first time. */
  (function () {
    var rows = document.querySelectorAll('details.row');
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rows.forEach(function (r) {
      var pre = r.querySelector('.art pre');
      if (!pre || pre.querySelector('.ink')) return;
      var ink = document.createElement('span');
      ink.className = 'ink';
      while (pre.firstChild) ink.appendChild(pre.firstChild);
      pre.appendChild(ink);
    });
    root.classList.add('js');
    function show(r) {
      if (r.classList.contains('in')) return;
      r.classList.add('in');
      var ink = (r._case || r).querySelector('.art .ink');
      if (!ink || still || !ink.animate) return;
      var n = Math.max(1, ink.textContent.split('\n').length);
      ink.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: Math.min(1100, n * 36), easing: 'steps(' + n + ', end)' });
    }
    rows.forEach(function (r) {
      r.addEventListener('toggle', function () { if (r.open) show(r); });
      if (r.open) show(r);
    });
    /* On a wide screen the index is a register: the list on the left, and the plate on the right shows
       the row you point at or focus, its drawing and what it does. The case itself moves into the
       plate and back, so the live drawings keep running. On a phone every row opens in place. */
    var reg = document.querySelector('.reg'), plate = reg && reg.querySelector('.plate');
    var wide = window.matchMedia('(min-width: 981px)'), cur = null;
    function caseOf(r) { return r._case || (r._case = r.querySelector('.case')); }
    function put(r) {
      if (!plate || r === cur) return;
      if (cur) { cur.classList.remove('on'); cur.appendChild(caseOf(cur)); }
      cur = r; r.classList.add('on');
      plate.querySelector('.plate-body').appendChild(caseOf(r));
      plate.querySelector('.plate-code').textContent = r.querySelector('.row-code').textContent;
      plate.querySelector('.plate-title').innerHTML = r.querySelector('.row-title').innerHTML;
      var t = plate.querySelector('.plate-text'); t.textContent = '';
      r.querySelectorAll('.row-text').forEach(function (x) { t.appendChild(x.cloneNode(true)); });
      show(r);
    }
    function mode() {
      if (!plate) return;
      if (wide.matches) {
        plate.hidden = false;
        rows.forEach(function (r) { r.open = false; });
        put(cur || rows[0]);
      } else if (cur) {
        cur.classList.remove('on'); cur.appendChild(caseOf(cur)); cur = null; plate.hidden = true;
      }
    }
    if (plate) {
      rows.forEach(function (r) {
        var sum = r.querySelector('summary');
        sum.addEventListener('mouseenter', function () { if (wide.matches) put(r); });
        sum.addEventListener('focus', function () { if (wide.matches) put(r); });
        sum.addEventListener('click', function (e) { if (wide.matches) { e.preventDefault(); put(r); } });
      });
      if (wide.addEventListener) wide.addEventListener('change', mode); else wide.addListener(mode);
      mode();
    }
    /* A link to #p03 opens that row, or puts it on the plate. */
    function fromHash() {
      var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
      if (!el || !el.matches('details.row')) return;
      if (plate && wide.matches) { put(el); reg.scrollIntoView({ block: 'start' }); }
      else { el.open = true; el.scrollIntoView({ block: 'start' }); }
    }
    window.addEventListener('hashchange', fromHash);
    fromHash();
  })();

  /* Info: pointing at a job or a school lights up its place on the site plan. */
  (function () {
    var plan = document.querySelector('.site-plan');
    if (!plan) return;
    document.querySelectorAll('.info-cv [data-place]').forEach(function (dd) {
      var spot = plan.querySelector('.place[data-place="' + dd.getAttribute('data-place') + '"]');
      if (!spot) return;
      dd.addEventListener('mouseenter', function () { spot.classList.add('lit'); });
      dd.addEventListener('mouseleave', function () { spot.classList.remove('lit'); });
    });
  })();

  /* Games: every screenshot is first drawn in characters made from that same picture, printed line by
     line, and then the picture itself comes in over it, row by row. Once per game on scroll, and a
     shorter version when you pick another shot from the strip. */
  (function () {
    var RAMP = ' .:-=+*#%@', COLS = 84;
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var cv = document.createElement('canvas');

    function grid(shot) {
      var r = shot.getBoundingClientRect();
      var rows = Math.max(8, Math.round(COLS * 0.6 * r.height / Math.max(1, r.width)));
      shot.style.setProperty('--cols', COLS);
      shot.style.setProperty('--rows', rows);
      return rows;
    }
    function ascii(img, rows) {
      cv.width = COLS; cv.height = rows;
      var cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, COLS, rows);
      var d = cx.getImageData(0, 0, COLS, rows).data, lum = [], lo = 255, hi = 0, i, v;
      for (i = 0; i < d.length; i += 4) {
        v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        lum.push(v); if (v < lo) lo = v; if (v > hi) hi = v;
      }
      /* Rank every cell among the others, then mix that with its plain brightness: a flat, hazy
         picture still uses the whole ramp, but a sky stays lighter than a rock. */
      var sorted = lum.slice().sort(function (p, q) { return p - q; }), n = sorted.length;
      function rank(v) {
        var a = 0, b = n - 1, m;
        while (a < b) { m = (a + b) >> 1; if (sorted[m] < v) a = m + 1; else b = m; }
        return a / Math.max(1, n - 1);
      }
      var span = Math.max(1, hi - lo), dark = isDark(), out = '', x, y, t;
      for (y = 0; y < rows; y++) {
        for (x = 0; x < COLS; x++) {
          v = lum[y * COLS + x];
          t = 0.6 * rank(v) + 0.4 * (v - lo) / span;   /* 0 dark, 1 light */
          if (!dark) t = 1 - t;                         /* on paper the dark parts get the heavy characters */
          out += RAMP.charAt(Math.min(RAMP.length - 1, Math.floor(t * t * RAMP.length)));
        }
        out += '\n';
      }
      return out;
    }
    function ready(img, fn) {
      if (img.complete && img.naturalWidth) fn();
      else img.addEventListener('load', fn, { once: true });
    }
    function play(shot, quick) {
      var img = shot.querySelector('img'), pre = shot.querySelector('.shot-ascii');
      shot.classList.add('seen');
      if (still || !img.animate || !pre) return;
      var rows = grid(shot), txt;
      try { txt = ascii(img, rows); } catch (e) { return; }
      pre.textContent = txt;
      pre.style.visibility = 'visible';
      var t1 = quick ? 0 : Math.min(900, rows * 28), hold = quick ? 160 : 420, t2 = quick ? 420 : 800;
      if (t1) pre.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: t1, easing: 'steps(' + rows + ', end)' });
      var a = img.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        { duration: t2, delay: t1 + hold, easing: 'steps(' + rows + ', end)', fill: 'backwards' });
      a.onfinish = function () { pre.style.visibility = 'hidden'; };
    }

    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var img = e.target.querySelector('img');
        img.loading = 'eager';
        ready(img, function () { play(e.target, false); });
      });
    }, { rootMargin: '0px 0px -22% 0px' }) : null;

    var phone = window.matchMedia('(max-width: 720px)');
    document.querySelectorAll('[data-shots]').forEach(function (box) {
      var shot = box.querySelector('.shot'), img = shot.querySelector('img');
      var cap = box.querySelector('.shot-cap'), btns = [].slice.call(box.querySelectorAll('.strip > button[data-src]'));
      function caption(b) {
        if (!cap || !b) return;
        cap.querySelector('[data-l="en"]').textContent = b.getAttribute('data-en') || '';
        cap.querySelector('[data-l="sr"]').textContent = b.getAttribute('data-sr') || '';
        img.alt = b.getAttribute(root.getAttribute('data-lang') === 'sr' ? 'data-sr' : 'data-en') || '';
      }
      /* A strip item can be a clip: its still frame comes in like any other shot, and the clip
         itself starts only when you press play. No sound, and it loops. */
      var playBtn = shot.querySelector('.shot-play'), video = null, clip = null;
      function kind(b) {
        if (video) { video.pause(); video.parentNode.removeChild(video); video = null; }
        clip = b ? b.getAttribute('data-video') : null;
        shot.classList.remove('playing');
        shot.classList.toggle('has-video', !!clip);
      }
      function toggle() {
        if (!clip) return;
        if (!video) {
          video = document.createElement('video');
          video.className = 'shot-video';
          video.muted = true; video.loop = true; video.playsInline = true;
          video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
          video.src = clip;
          video.addEventListener('click', toggle);
          shot.insertBefore(video, playBtn);
        }
        if (video.paused) { video.play(); shot.classList.add('playing'); }
        else { video.pause(); shot.classList.remove('playing'); }
      }
      if (playBtn) playBtn.addEventListener('click', toggle);
      caption(btns[0]);
      kind(btns[0]);
      /* On a phone the big shot steps aside and the strip becomes one row of pictures you swipe through.
         The picture you stop on gets the caption and the count, and a clip plays inside its own tile. */
      var strip = box.querySelector('.strip'), meta = document.createElement('div');
      meta.className = 'shot-meta'; meta.setAttribute('aria-hidden', 'true');
      if (cap) box.insertBefore(meta, cap);
      function count(b) {
        var n = btns.indexOf(b);
        meta.innerHTML = '<span class="dots">' + btns.map(function (o, i) { return i === n ? '\u25a0' : '\u25a1'; }).join(' ') + '</span><span>' + (n + 1) + ' / ' + btns.length + '</span>';
      }
      count(btns[0]);
      var settle = 0;
      strip.addEventListener('scroll', function () {
        if (!phone.matches) return;
        cancelAnimationFrame(settle);
        settle = requestAnimationFrame(function () {
          var left = strip.getBoundingClientRect().left, b = btns[0], best = Infinity;
          btns.forEach(function (o) { var d = Math.abs(o.getBoundingClientRect().left - left); if (d < best) { best = d; b = o; } });
          if (b.getAttribute('aria-pressed') === 'true') return;
          btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          caption(b); count(b);
          btns.forEach(function (o) { if (o !== b && o._clip && !o._clip.paused) { o._clip.pause(); o.classList.remove('playing'); } });
        });
      }, { passive: true });
      function tileClip(b) {
        if (!b._clip) {
          var v = b._clip = document.createElement('video');
          v.muted = true; v.loop = true; v.playsInline = true;
          v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
          v.src = b.getAttribute('data-video');
          b.appendChild(v);
        }
        if (b._clip.paused) { b._clip.play(); b.classList.add('playing'); }
        else { b._clip.pause(); b.classList.remove('playing'); }
      }
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          if (phone.matches) { if (b.hasAttribute('data-video')) tileClip(b); return; }
          if (b.getAttribute('aria-pressed') === 'true') return;
          btns.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
          caption(b);
          kind(b);
          img.loading = 'eager';
          img.src = b.getAttribute('data-src');
          ready(img, function () { play(shot, true); });
        });
      });
      var game = box.closest('.game');
      if (io) io.observe(shot); else shot.classList.add('seen');
      if (game) {
        if (!io) game.classList.add('in');
        else new IntersectionObserver(function (es, o) {
          es.forEach(function (e) { if (e.isIntersecting) { game.classList.add('in'); o.disconnect(); } });
        }, { rootMargin: '0px 0px -22% 0px' }).observe(game);
      }
    });
  })();

  /* Služba: the trial day is fetched only when somebody opens it, so the page stays light for everyone else. */
  (function () {
    var btn = document.querySelector('[data-sluzba-start]'), box = document.getElementById('sluzba-igra');
    if (!btn || !box) return;
    var host = box.querySelector('[data-sluzba-host]'), asked = false;
    function script(src) {
      return new Promise(function (ok, no) {
        var s = document.createElement('script');
        s.src = src; s.onload = ok; s.onerror = no;
        document.head.appendChild(s);
      });
    }
    function show(on) {
      box.hidden = !on;
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (!on) { btn.focus({ preventScroll: true }); return; }
      if (!asked) {
        asked = true;
        script('assets/sluzba/core.js?v=1')
          .then(function () { return script('assets/sluzba/igra.js?v=1'); })
          .then(function () { return window.SluzbaIgra.mount(host); })
          .catch(function () {
            asked = false;
            host.textContent = root.getAttribute('data-lang') === 'sr'
              ? 'Igra nije mogla da se učita. Osvežite stranu i probajte ponovo.'
              : 'The game could not be loaded. Reload the page and try again.';
          });
      }
      box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    btn.addEventListener('click', function () { show(box.hidden); });
    box.querySelector('[data-sluzba-close]').addEventListener('click', function () { show(false); });
  })();

  /* Nem' kad: an ASCII clock that shows the real time. 21 x 11 characters, redrawn every second. */
  function clockRows(d) {
    var W = 21, H = 11, cx = 10, cy = 5, rx = 9.6, ry = 4.9, g = [], x, y, i, a;
    for (y = 0; y < H; y++) { g.push(new Array(W + 1).join(' ').split('')); }
    function put(px, py, c) {
      px = Math.round(px); py = Math.round(py);
      if (py >= 0 && py < H && px >= 0 && px < W) g[py][px] = c;
    }
    for (i = 0; i < 120; i++) { a = i / 120 * 2 * Math.PI; put(cx + Math.sin(a) * rx, cy - Math.cos(a) * ry, '.'); }
    for (i = 0; i < 12; i++) { a = i / 12 * 2 * Math.PI; put(cx + Math.sin(a) * rx, cy - Math.cos(a) * ry, i % 3 ? "'" : 'o'); }
    function hand(frac, len, c) {
      var t = frac * 2 * Math.PI, s;
      for (s = 0.16; s <= len; s += 0.05) put(cx + Math.sin(t) * rx * s, cy - Math.cos(t) * ry * s, c);
    }
    var h = d.getHours() % 12, m = d.getMinutes(), sec = d.getSeconds();
    hand((m + sec / 60) / 60, 0.8, ':');
    hand((h + m / 60) / 12, 0.5, '#');
    a = sec / 60 * 2 * Math.PI;
    put(cx + Math.sin(a) * rx * 0.86, cy - Math.cos(a) * ry * 0.86, '*');
    put(cx, cy, '+');
    return g.map(function (r) { return r.join(''); });
  }

  /* Redraws a small drawing every `ms`, only while it is on screen and the tab is open. */
  function live(el, ms, draw) {
    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(el);
    }
    draw();
    setInterval(function () { if (visible && !document.hidden) draw(); }, ms);
  }
  function two(n) { return (n < 10 ? '0' : '') + n; }

  document.querySelectorAll('pre[data-clock]').forEach(function (pre) {
    var el = pre.querySelector('.ink') || pre;
    var lines = el.textContent.split('\n'), at = -1;
    for (var i = 0; i < lines.length; i++) { if (lines[i].indexOf("Nem' kad!!!") > -1) { at = i + 1; break; } }
    if (at < 0) return;
    live(pre, 1000, function () {
      var rows = clockRows(new Date());
      for (var r = 0; r < rows.length; r++) {
        var line = lines[at + r] || '';
        while (line.length < 22) line += ' ';
        lines[at + r] = (' ' + rows[r] + line.slice(22)).replace(/\s+$/, '');
      }
      el.textContent = lines.join('\n');
    });
  });

  /* Café portal: the sales chart plays one day, from 07:00 to 22:00, then starts again.
     Last week's columns (:) are read from the drawing in the page; today's (#) grow hour by hour.
     The hours after 14:00 are not in the drawing, so they are made up here, like the rest of the mock data. */
  document.querySelectorAll('pre[data-sales]').forEach(function (pre) {
    var el = pre.querySelector('.ink') || pre;
    var src = el.textContent.split('\n'), axis = -1, top = -1, i, r, h;
    for (i = 0; i < src.length; i++) { if (/^ 07  08/.test(src[i])) axis = i; }
    for (i = 0; i < src.length; i++) { if (/live sales/.test(src[i])) { top = i + 2; break; } }
    if (axis < 0 || top < 0) return;
    var H = 16, R = axis - top, L = [], T = [], later = [1, 0, -1, 1, 0, 1, -1, 0, 0];
    for (h = 0; h < H; h++) {
      var l = 0, t = 0;
      for (r = top; r < axis; r++) {
        if (src[r].charAt(1 + 4 * h) === ':') l++;
        if (src[r].charAt(2 + 4 * h) === '#') t++;
      }
      L.push(l);
      T.push(h < 7 ? t : Math.max(1, Math.min(R - 1, l + later[h - 7])));
    }
    var legend = -1, t0 = Date.now();
    for (i = axis; i < src.length; i++) { if (/now, \d\d:\d\d/.test(src[i])) legend = i; }
    live(pre, 150, function () {
      var s = ((Date.now() - t0) / 1000) % 19, pos = Math.min(15.99, s * 16 / 15), k = Math.floor(pos), f = pos - k;
      var out = src.slice();
      for (r = top; r < axis; r++) {
        var level = axis - r, line = '';
        for (h = 0; h < H; h++) {
          var b = ' ';
          if (h < k) b = T[h] >= level ? '#' : ' ';
          else if (h === k) b = Math.round(T[h] * f) >= level ? '+' : '|';
          line += ' ' + (L[h] >= level ? ':' : ' ') + b + ' ';
        }
        out[r] = line.replace(/\s+$/, '');
      }
      if (legend > -1) out[legend] = src[legend].replace(/now, \d\d:\d\d/, 'now, ' + two(7 + k) + ':' + two(Math.floor(f * 60)));
      el.textContent = out.join('\n');
    });
  });

  /* Runs draw(t) about every `ms` while the element is on screen.
     The animations always move (Danilo's choice); a click or tap on one pauses or resumes it. */
  function animate(el, ms, draw) {
    draw(0);
    var visible = true, paused = false, last = 0, running = false;
    function loop(now) {
      if (!visible || paused || document.hidden) { running = false; return; }
      if (now - last > ms) { draw(now / 1000); last = now; }
      requestAnimationFrame(loop);
    }
    function start() { if (!running) { running = true; requestAnimationFrame(loop); } }
    var box = el.parentElement;
    box.setAttribute('title', 'click to pause / klik za pauzu');
    box.addEventListener('click', function () { paused = !paused; if (!paused) start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { visible = e[0].isIntersecting; if (visible) start(); }).observe(el);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
    start();
  }

  /* Hero: the street cat, in the style of Danilo's drawing. An 18 second loop built from posed
     body parts (body, head, ears, four legs, a spiky tail) that blend from pose to pose:
     sleeps and breathes (z z Z), lifts its head, sits up, eyes go wide (!), licks its paw,
     sits a while looking around, lies down and falls asleep again.
     Each character cell is sampled 2 x 2: edges get shaped glyphs (/ \ ( ) _ ' ,), the inside is
     fur (# % @), the tail is spiky (*), and the face, whiskers and paws are drawn on top. */
  function makeCatLife(COLS, ROWS) {
    var H = ROWS * 2, G = H - 3;                                  // ground (sub-pixel row)
    // A pose: body ellipse, head, ears, eyes, 4 legs (hip x,y / foot x,y), tail.
    function P(o) { return o; }
    var STAND = P({ cx: 27, cy: 33, rx: 11, ry: 6.5, hx: 15, hy: 23, hr: 7.6, ear: 7, eye: 1,
      l: [19, 35, 17, G, 23, 35, 23, G, 31, 35, 31, G, 35, 35, 37, G],
      tx: 36, ty: 30, ta: -1.15, tl: 15, tc: 0.5, tw: 2.4 });
    var SLEEP = P({ cx: 28, cy: G - 6, rx: 13, ry: 6.2, hx: 13, hy: G - 8, hr: 6.8, ear: 5.5, eye: 0,
      l: [19, G - 3, 18, G, 23, G - 3, 23, G, 31, G - 3, 31, G, 35, G - 3, 36, G],
      tx: 38, ty: G - 3, ta: -0.25, tl: 11, tc: 1.6, tw: 2.2 });
    var WAKE = Object.assign({}, SLEEP, { hy: G - 13, hx: 16, ear: 6.5, eye: 1 });
    var SIT = P({ cx: 29, cy: 37, rx: 8, ry: 9.5, hx: 21, hy: 23, hr: 7.6, ear: 7, eye: 1,
      l: [23, 38, 22, G, 26, 38, 26, G, 33, 44, 30, G, 36, 44, 37, G],
      tx: 35, ty: G - 1, ta: -0.15, tl: 12, tc: -1.1, tw: 2.2 });
    var LICK = Object.assign({}, SIT, { hx: 21, hy: 26, eye: 0.35,
      l: [23, 35, 9.5, 30, 26, 38, 26, G, 33, 44, 30, G, 36, 44, 37, G] });

    var SITWIDE = Object.assign({}, SIT, { eye: 1.75, ear: 9, hy: 22 });
    var KEYS = [
      [0, SLEEP], [3.6, SLEEP], [4.3, Object.assign({}, WAKE, { eye: 0 })], [4.9, WAKE],
      [5.9, SIT], [6.2, SITWIDE], [7.0, SITWIDE], [7.4, SIT], [7.9, LICK], [10.6, LICK],
      [11.0, SIT], [12.9, SIT], [13.7, Object.assign({}, WAKE, { eye: 0.4 })], [14.3, SLEEP], [18, SLEEP]
    ];
    var LOOP = 18;

    function ease(u) { return u * u * (3 - 2 * u); }
    function mix(a, b, u) {
      var o = {};
      for (var k in a) {
        if (k === 'l') { o.l = a.l.map(function (v, i) { return v + (b.l[i] - v) * u; }); }
        else o[k] = a[k] + (b[k] - a[k]) * u;
      }
      return o;
    }
    function poseAt(t) {
      for (var i = 0; i < KEYS.length - 1; i++) {
        if (t >= KEYS[i][0] && t <= KEYS[i + 1][0]) {
          var u = (t - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0] || 1);
          return mix(KEYS[i][1], KEYS[i + 1][1], ease(u));
        }
      }
      return KEYS[0][1];
    }

    function inE(x, y, cx, cy, rx, ry) { var a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
    function inTri(x, y, a, b, c) {
      var d1 = (x - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (y - b[1]);
      var d2 = (x - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (y - c[1]);
      var d3 = (x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1]);
      return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
    }
    function seg(x, y, ax, ay, bx, by) {
      var dx = bx - ax, dy = by - ay, u = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1);
      u = Math.max(0, Math.min(1, u));
      var px = ax + u * dx - x, py = ay + u * dy - y; return Math.sqrt(px * px + py * py);
    }

    return function frame(time) {
      var t = time % LOOP;
      var p = poseAt(t);
      var asleep = t < 4.0 || t > 14.1;
      var breath = asleep ? Math.sin(time * 2.2) : 0;
      p.ry += breath * 0.45; p.hy += breath * 0.3;
      var licking = t > 7.9 && t < 10.6;
      var lickPhase = Math.sin(time * 12);
      if (licking) { p.hy += lickPhase * 0.7; p.l[2] += lickPhase * 0.4; p.l[3] -= Math.abs(lickPhase) * 0.6; }
      if (t > 11.0 && t < 12.9) p.hx += Math.sin((t - 11.0) * 2.4) * 0.9;
    var awake = !asleep;
      var eye = p.eye;
      var blinkAt = [5.4, 11.5, 12.4];
      blinkAt.forEach(function (b) { if (t > b && t < b + 0.16) eye = Math.min(eye, 0); });
      var wag = awake && !licking ? Math.sin(time * 3.1) * 0.25 : licking ? Math.sin(time * 1.5) * 0.15 : Math.sin(time * 0.7) * 0.05;

      // tail as a chain of discs, spiky like the drawing
      var tail = [], x = p.tx, y = p.ty, n = 26;
      for (var i = 0; i <= n; i++) {
        var s = i / n, a = p.ta + wag * s + p.tc * s;
        var w = p.tw * (1 - 0.35 * s) + (s > 0.35 ? 0.9 * Math.abs(Math.sin(s * 17 + 0.5)) : 0);
        tail.push([x, y, w]);
        x += Math.cos(a) * p.tl / n; y += Math.sin(a) * p.tl / n;
      }
      var nx = (p.hx + (p.cx - p.rx * 0.55)) / 2, ny = (p.hy + p.cy - p.ry * 0.2) / 2;
      var ex = 2.9, eyeY = p.hy - 0.6;
      var erx = 0.8 + 0.75 * eye, ery = 1.0 + 1.0 * eye;
      var tongue = licking && lickPhase > 0.2;

      // part label at a point: b body, h head, e ear, l leg, f foot, t tail, u tongue, '' empty
      function part(x, y) {
        if (tongue && inE(x, y, p.hx - p.hr - 0.9, p.hy + 3.4, 1.4, 1.0)) return 'u';
        if (inE(x, y, p.hx, p.hy, p.hr, p.hr * 0.88)) return 'h';
        if (inE(x, y, p.hx, p.hy + 2.2, p.hr + 1.1, p.hr * 0.55)) return 'h';
        if (inTri(x, y, [p.hx - p.hr + 0.6, p.hy - 2.5], [p.hx - 1.2, p.hy - p.hr + 0.8], [p.hx - p.hr + 0.2, p.hy - 3 - p.ear])) return 'e';
        if (inTri(x, y, [p.hx + 1.2, p.hy - p.hr + 0.8], [p.hx + p.hr - 0.6, p.hy - 2.5], [p.hx + p.hr - 0.2, p.hy - 3 - p.ear])) return 'e';
        for (var k = 0; k < 4; k++) {
          var L = p.l.slice(k * 4, k * 4 + 4);
          if (inE(x, y, L[2] + (k < 2 ? -0.7 : 0.7), L[3] - 0.4, 2.2, 1.3)) return 'f';
          if (seg(x, y, L[0], L[1], L[2], L[3]) <= 1.7) return 'l';
        }
        if (inE(x, y, p.cx, p.cy, p.rx, p.ry)) return 'b';
        if (inE(x, y, nx, ny, 4.6, 5.2)) return 'b';
        for (var j = 0; j < tail.length; j++) {
          var q = tail[j], dx = x - q[0], dy = y - q[1]; if (dx * dx + dy * dy <= q[2] * q[2]) return 't';
        }
        return '';
      }

      // marching squares on a 2 x 2 sample per character cell: edges get shaped glyphs
      var EDGE = { 1: '.', 2: ',', 3: '_', 4: '`', 5: '(', 6: '/', 7: '/', 8: "'", 9: '\\', 10: ')', 11: '\\', 12: '"', 13: '\\', 14: '/' };
      function hash(a, b) { var h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return h - Math.floor(h); }
      var ox = Math.round(p.cx), oy = Math.round(p.cy / 2);
      var grid = [], cls = [];
      for (var r = 0; r < ROWS - 1; r++) {
        var line = [], cl = [];
        for (var c = 0; c < COLS; c++) {
          var s1 = part(c + 0.25, 2 * r + 0.5), s2 = part(c + 0.75, 2 * r + 0.5),
              s3 = part(c + 0.25, 2 * r + 1.5), s4 = part(c + 0.75, 2 * r + 1.5);
          var bits = (s1 ? 8 : 0) | (s2 ? 4 : 0) | (s3 ? 2 : 0) | (s4 ? 1 : 0);
          var lab = s4 || s3 || s2 || s1, ch = ' ', k2 = '';
          if (bits === 15) {
            var hv = hash(c - ox, r - oy);
            if (lab === 'u') { ch = 'u'; k2 = 'pink'; }
            else if (lab === 't') ch = hv < 0.5 ? '%' : hv < 0.8 ? '#' : '*';
            else if (lab === 'h' || lab === 'e') ch = hv < 0.82 ? '#' : '%';
            else if (lab === 'f') ch = '#';
            else ch = hv < 0.62 ? '#' : hv < 0.88 ? '%' : '@';
          } else if (bits) {
            ch = EDGE[bits] || '%';
            if (lab === 't' && hash(c - ox, r) < 0.45) ch = '*';
            if (lab === 'u') { ch = 'u'; k2 = 'pink'; }
          }
          line.push(ch); cl.push(k2);
        }
        grid.push(line); cls.push(cl);
      }
      function put(x, y, ch, k3, onlyEmpty) {
        var cc = Math.floor(x), rr = Math.floor(y / 2);
        if (rr < 0 || rr >= grid.length || cc < 0 || cc >= COLS) return;
        if (onlyEmpty && grid[rr][cc] !== ' ') return;
        grid[rr][cc] = ch; cls[rr][cc] = k3 || '';
      }
      // face
      // a soft face: light eyes (- asleep, ^ content, o awake, O surprised), a pink w and blush when awake
      var eyeCh = eye < 0.25 ? '-' : eye < 0.7 ? '^' : eye > 1.3 ? 'O' : 'o';
      put(p.hx - ex + 0.5, eyeY + 0.5, eyeCh, 'eye');
      put(p.hx + ex + 0.5, eyeY + 0.5, eyeCh, 'eye');
      put(p.hx + 0.5, p.hy + 2.6, 'w', 'pink');
      if (eye >= 0.25) {
        put(p.hx - ex - 0.9, eyeY + 2.6, '~', 'pink');
        put(p.hx + ex + 1.9, eyeY + 2.6, '~', 'pink');
      }
      var wy = p.hy + 2.8, wl = p.hx - p.hr - 1.1, wr = p.hx + p.hr + 1.1;
      put(wl - 0.6, wy, '=', '', true); put(wl - 1.6, wy, '-', '', true);
      put(wr + 0.6, wy, '=', '', true); put(wr + 1.6, wy, '-', '', true);
      // paws with toes
      for (var k4 = 0; k4 < 4; k4++) {
        var F = p.l.slice(k4 * 4, k4 * 4 + 4);
        if (F[3] > G - 1.5) put(F[2] + (k4 < 2 ? -0.7 : 0.7) + 0.5, F[3] - 0.2, 'm');
      }

      // shadow: shrinks when the cat is in the air
      var lift = Math.max(0, (STAND.cy - p.cy)) / 12, half = Math.round(14 - lift * 6), mid = Math.round(p.cx - 1);
      var sh = [];
      for (var c2 = 0; c2 < COLS; c2++) { var d = Math.abs(c2 - mid); sh.push(d > half ? ' ' : d > half - 3 ? '-' : '='); }
      grid.push(sh); cls.push(sh.map(function () { return ''; }));
      // overlays: z's while asleep, ! when the eyes go wide
      var marks = [];
      if (asleep) {
        for (var z = 0; z < 3; z++) {
          var ph = ((time * 0.45) + z / 3) % 1;
          var zr = Math.round((p.hy - 9) / 2 - ph * 6), zc = Math.round(p.hx - 4 - ph * 5 + z);
          if (zr >= 0 && zc >= 0) marks.push([zr, zc, ph > 0.6 ? 'Z' : 'z']);
        }
      }
      if (t > 6.2 && t < 7.0) marks.push([Math.max(0, Math.round((p.hy - p.hr - p.ear - 6) / 2)), Math.round(p.hx + 7), '!']);
      marks.forEach(function (m) { if (grid[m[0]]) { grid[m[0]][m[1]] = m[2]; cls[m[0]][m[1]] = 'cut'; } });
      var html = grid.map(function (row, ri) {
        var out = '';
        for (var ci = 0; ci < row.length; ci++) {
          var ch = row[ci] === '<' ? '&lt;' : row[ci] === '>' ? '&gt;' : row[ci] === '&' ? '&amp;' : row[ci];
          out += cls[ri][ci] ? '<b class="' + cls[ri][ci] + '">' + ch + '</b>' : ch;
        }
        return out.replace(/\s+$/, '');
      });
      return html.join('\n');
    };
  }

  var catPre = document.querySelector('.cat-ascii');
  if (catPre) {
    var catFrame = makeCatLife(48, 27);
    animate(catPre, 70, function (t) { catPre.innerHTML = catFrame(t); });
  }
})();
