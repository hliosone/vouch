// Shared behaviour of the Vouch docs: mobile menu, "on this page" list, copy buttons, tabs, sequence player.
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // ------------------------------------------------------------ menu and table of contents
  function menu() {
    var btn = document.getElementById('menu');
    if (btn) {
      btn.addEventListener('click', function () {
        document.body.classList.toggle('menu');
      });
    }
    document.addEventListener('click', function (e) {
      if (!document.body.classList.contains('menu')) return;
      var side = document.querySelector('.side');
      if (side && !side.contains(e.target) && e.target !== btn) document.body.classList.remove('menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') document.body.classList.remove('menu');
    });
  }

  function toc() {
    var cur = document.querySelector('.side nav a[aria-current=page]');
    var heads = Array.prototype.slice.call(document.querySelectorAll('.main h2[id]'));
    if (!cur || !heads.length) return;
    var ul = document.createElement('ul');
    ul.className = 'toc';
    heads.forEach(function (h) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.getAttribute('data-toc') || h.textContent;
      a.addEventListener('click', function () {
        document.body.classList.remove('menu');
      });
      li.appendChild(a);
      ul.appendChild(li);
    });
    cur.parentNode.appendChild(ul);
    if (!('IntersectionObserver' in window)) return;
    var links = ul.querySelectorAll('a');
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var i = heads.indexOf(en.target);
          for (var j = 0; j < links.length; j++) links[j].classList.toggle('on', j === i);
        });
      },
      { rootMargin: '0px 0px -70% 0px' }
    );
    heads.forEach(function (h) {
      io.observe(h);
    });
  }

  function copyButtons() {
    var pres = document.querySelectorAll('.main pre');
    Array.prototype.forEach.call(pres, function (pre) {
      if (pre.closest('.seq')) return;
      var b = document.createElement('button');
      b.className = 'copy';
      b.type = 'button';
      b.textContent = 'Copier';
      b.addEventListener('click', function () {
        var text = pre.innerText.replace(/Copier$|Copié$/, '').trim();
        if (navigator.clipboard) navigator.clipboard.writeText(text);
        b.textContent = 'Copié';
        setTimeout(function () {
          b.textContent = 'Copier';
        }, 1200);
      });
      pre.appendChild(b);
    });
  }

  // <div class="tabs" data-tabs="x"><button data-tab="a">..</button></div> + <div class="tabpanel" data-panel="x:a">
  function tabs() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tabs]'), function (bar) {
      var group = bar.getAttribute('data-tabs');
      var buttons = bar.querySelectorAll('button[data-tab]');
      bar.setAttribute('role', 'tablist');
      function show(name) {
        Array.prototype.forEach.call(buttons, function (b) {
          b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === name));
        });
        Array.prototype.forEach.call(document.querySelectorAll('[data-panel^="' + group + ':"]'), function (p) {
          p.hidden = p.getAttribute('data-panel') !== group + ':' + name;
        });
      }
      Array.prototype.forEach.call(buttons, function (b) {
        b.setAttribute('role', 'tab');
        b.addEventListener('click', function () {
          show(b.getAttribute('data-tab'));
        });
      });
      if (buttons.length) show(buttons[0].getAttribute('data-tab'));
    });
  }

  // ------------------------------------------------------------ sequence player
  function el(name, attrs, text) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function Player(root, flows, names) {
    this.root = root;
    this.flows = flows;
    this.names = names;
    this.name = names[0];
    this.i = 0;
    this.timer = 0;
    this.build();
  }

  Player.prototype.build = function () {
    var self = this;
    var root = this.root;
    root.classList.add('seq');
    root.innerHTML = '';
    var left = document.createElement('div');
    if (this.names.length > 1) {
      var seg = document.createElement('div');
      seg.className = 'seg';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Scénario');
      this.names.forEach(function (n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = self.flows[n].title;
        b.setAttribute('aria-pressed', String(n === self.name));
        b.addEventListener('click', function () {
          self.stop();
          self.name = n;
          self.i = 0;
          Array.prototype.forEach.call(seg.children, function (c) {
            c.setAttribute('aria-pressed', String(c === b));
          });
          self.draw();
          self.show();
        });
        seg.appendChild(b);
      });
      left.appendChild(seg);
    }
    var fig = document.createElement('div');
    fig.className = 'fig';
    fig.tabIndex = 0;
    fig.setAttribute('aria-label', 'Diagramme de séquence. Flèches gauche et droite pour changer d’étape.');
    var scroll = document.createElement('div');
    scroll.className = 'scroll';
    fig.appendChild(scroll);
    var ctrl = document.createElement('div');
    ctrl.className = 'ctrl';
    ctrl.innerHTML =
      '<button type="button" data-a="prev">Précédent</button><button type="button" class="pri" data-a="play">Lecture</button>' +
      '<button type="button" data-a="next">Suivant</button><span class="cnt"></span>';
    fig.appendChild(ctrl);
    left.appendChild(fig);
    var panel = document.createElement('div');
    panel.className = 'panel';
    panel.setAttribute('aria-live', 'polite');
    root.appendChild(left);
    root.appendChild(panel);
    this.scroll = scroll;
    this.panel = panel;
    this.cnt = ctrl.querySelector('.cnt');
    this.playBtn = ctrl.querySelector('[data-a=play]');
    ctrl.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-a');
      if (a === 'prev') self.go(self.i - 1);
      if (a === 'next') self.go(self.i + 1);
      if (a === 'play') self.toggle();
    });
    fig.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        self.go(self.i + 1);
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        self.go(self.i - 1);
      }
    });
    this.draw();
    this.show();
  };

  Player.prototype.flow = function () {
    return this.flows[this.name];
  };

  Player.prototype.draw = function () {
    var self = this;
    var f = this.flow();
    var n = f.actors.length;
    var colW = f.colW || 112;
    var W = Math.max(600, n * colW);
    var rowH = 44;
    var top = 92;
    var H = top + f.steps.length * rowH + 14;
    var xs = {};
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': f.title });
    svg.style.minWidth = Math.min(W, 480) + 'px';
    f.actors.forEach(function (a, i) {
      var x = (W / n) * (i + 0.5);
      xs[a.id] = x;
      svg.appendChild(el('line', { class: 'life', x1: x, y1: 58, x2: x, y2: H - 8 }));
      var g = el('g', { class: 'act' + (a.chain ? ' chain' : '') });
      var bw = Math.min(colW - 8, 138);
      g.appendChild(el('rect', { x: x - bw / 2, y: 8, width: bw, height: 48, rx: 11 }));
      g.appendChild(el('text', { x: x, y: a.sub ? 28 : 36, 'text-anchor': 'middle' }, a.label));
      if (a.sub) g.appendChild(el('text', { class: 'sub', x: x, y: 44, 'text-anchor': 'middle' }, a.sub));
      svg.appendChild(g);
    });
    this.msgs = [];
    f.steps.forEach(function (s, i) {
      var y = top + i * rowH;
      var x1 = xs[s.f];
      var x2 = xs[s.t];
      var g = el('g', { class: 'msg ' + (s.k || '') });
      var label = (i + 1) + '. ' + s.l;
      if (s.f === s.t) {
        g.appendChild(el('path', { d: 'M' + x1 + ' ' + (y - 8) + ' h34 v16 h-28' }));
        g.appendChild(el('polygon', { points: x1 + 2 + ',' + (y + 8) + ' ' + (x1 + 10) + ',' + (y + 4) + ' ' + (x1 + 10) + ',' + (y + 12) }));
        g.appendChild(el('text', { x: x1 + 40, y: y + 4 }, label));
      } else {
        var dir = x2 > x1 ? 1 : -1;
        var a = x1 + dir * 4;
        var b = x2 - dir * 4;
        g.appendChild(el('path', { d: 'M' + a + ' ' + y + ' H' + b }));
        g.appendChild(el('polygon', { points: b + ',' + y + ' ' + (b - dir * 9) + ',' + (y - 4.5) + ' ' + (b - dir * 9) + ',' + (y + 4.5) }));
        g.appendChild(el('text', { x: (x1 + x2) / 2, y: y - 7, 'text-anchor': 'middle' }, label));
      }
      g.appendChild(el('rect', { x: 0, y: y - 22, width: W, height: rowH - 4, fill: 'transparent' }));
      g.addEventListener('click', function () {
        self.stop();
        self.go(i);
      });
      svg.appendChild(g);
      self.msgs.push(g);
    });
    this.scroll.innerHTML = '';
    this.scroll.appendChild(svg);
  };

  Player.prototype.show = function () {
    var f = this.flow();
    var i = this.i;
    var s = f.steps[i];
    this.msgs.forEach(function (g, j) {
      g.classList.toggle('done', j < i);
      g.classList.toggle('cur', j === i);
    });
    var actor = function (id) {
      for (var k = 0; k < f.actors.length; k++) if (f.actors[k].id === id) return f.actors[k].label;
      return id;
    };
    var who = s.f === s.t ? actor(s.f) : actor(s.f) + ' → ' + actor(s.t);
    var html = '<div class="who">ÉTAPE ' + (i + 1) + ' · ' + esc(who) + '</div><h3>' + s.title + '</h3>';
    if (s.file) html += '<span class="file">' + esc(s.file) + '</span>';
    html += s.body || '';
    if (s.code) html += '<pre><code>' + s.code + '</code></pre>';
    if (s.state) html += '<div class="state">' + s.state + '</div>';
    this.panel.innerHTML = html;
    this.cnt.textContent = 'Étape ' + (i + 1) + ' / ' + f.steps.length;
  };

  Player.prototype.go = function (i) {
    var max = this.flow().steps.length - 1;
    this.i = Math.max(0, Math.min(max, i));
    this.show();
  };

  Player.prototype.stop = function () {
    clearInterval(this.timer);
    this.timer = 0;
    this.playBtn.textContent = 'Lecture';
  };

  Player.prototype.toggle = function () {
    var self = this;
    if (this.timer) return this.stop();
    if (this.i >= this.flow().steps.length - 1) this.go(0);
    this.playBtn.textContent = 'Pause';
    this.timer = setInterval(function () {
      if (self.i >= self.flow().steps.length - 1) return self.stop();
      self.go(self.i + 1);
    }, reduce ? 4000 : 3200);
  };

  function sequences() {
    var flows = window.VOUCH_FLOWS || {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-seq]'), function (root) {
      var names = root.getAttribute('data-seq').split(',').filter(function (n) {
        return flows[n];
      });
      if (names.length) new Player(root, flows, names);
    });
  }

  window.Vouch = { esc: esc, svgEl: el, reduce: reduce };

  document.addEventListener('DOMContentLoaded', function () {
    menu();
    toc();
    copyButtons();
    tabs();
    sequences();
  });
})();
