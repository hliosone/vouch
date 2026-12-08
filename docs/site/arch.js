// Overview architecture diagram: off-chain components on top, Arc contracts below, one button per flow.
(function () {
  'use strict';
  var svg = document.getElementById('arch');
  if (!svg) return;
  var V = window.Vouch;
  var el = V.svgEl;
  var NW = 196;
  var NH = 66;

  var NODES = [
    { id: 'wallet', x: 20, y: 54, t: 'Wallet EUDI', s: 'PID SD-JWT de l’humain', page: 'identite.html',
      d: 'Le wallet d’identité européen de la personne (testé avec Paradym). Il présente le PID en divulgation sélective: date de naissance et nationalités seulement. Il parle au verifier de l’UE, jamais à la chaîne.' },
    { id: 'verifier', x: 250, y: 54, t: 'Verifier UE', s: 'verifier-backend.eudiw.dev', page: 'identite.html',
      d: 'Le verifier de référence public de l’UE. Il vérifie la signature du PID, le holder binding et le nonce. Vouch ne réimplémente pas cette crypto: il lit le résultat.' },
    { id: 'issuer', x: 480, y: 54, t: 'Issuer Vouch', s: 'apps/issuer :4022', page: 'identite.html',
      d: 'Crée la requête OpenID4VP, lit le résultat, en tire deux prédicats (over18, region), construit l’arbre de Merkle salé et écrit sa racine avec VouchRegistry.attest. Seule clé qui peut écrire une attestation.' },
    { id: 'shopify', x: 880, y: 54, t: 'Shopify Admin', s: 'boutique de démo', page: 'shopify.html',
      d: 'La boutique. Chaque produit porte un metafield vouch.attributes. Après paiement, une commande est créée et marquée payée, avec le hash Arc en note et en metafield vouch.tx_hash.' },
    { id: 'dash', x: 20, y: 236, t: 'Humain + Dashboard', s: 'apps/web, MetaMask', page: 'dashboard.html',
      d: 'L’humain vérifie son identité, crée et finance le compte de l’agent, choisit les attributs délégués, révoque, retire des fonds et suit l’activité. Toutes les écritures partent de son MetaMask.' },
    { id: 'agent', x: 300, y: 236, t: 'Agent IA', s: 'apps/agent, clé qui signe', page: 'paiement.html',
      d: 'Un client x402. Il a une clé qui signe seulement, sans gas, et un bundle (account, agentId, signer, disclosures). Il paie depuis son AgentAccount et ne montre que les attributs demandés.' },
    { id: 'merchant', x: 590, y: 236, t: 'Marchand', s: 'apps/merchant, apps/shopify', page: 'paiement.html',
      d: 'Serveur de ressources x402. Il répond 402 avec ses conditions, dont accepts[].extra.vouch, puis appelle /verify et /settle du facilitator.' },
    { id: 'fac', x: 880, y: 236, t: 'Facilitator', s: 'apps/facilitator :4020', page: 'facilitator.html',
      d: 'Fork du facilitator x402 de référence. Hooks onBeforeVerify et onBeforeSettle: compte de la factory, policy, identité ERC-8004, attestation, attributs. Puis règlement standard. Paie le gas.' },
    { id: 'registry', x: 20, y: 470, t: 'VouchRegistry', s: '0xa513...7dac', chain: 1, page: 'contrats.html#registry',
      d: 'Une racine de Merkle opaque par humain, avec expiration et révocation. Écrite seulement par l’issuer.' },
    { id: 'factory', x: 240, y: 470, t: 'Factories V1 / V2', s: '0x6a0c...944a / 0x002a...b5d9', chain: 1, page: 'contrats.html#factory',
      d: 'Déploient les AgentAccount. V1: create(). V2: setup() fait tout en une transaction avec un permit.' },
    { id: 'account', x: 460, y: 470, t: 'AgentAccount', s: 'un par agent', chain: 1, page: 'contrats.html#account',
      d: 'Le compte de l’agent. Détient les USDC. owner = humain, signer = clé de l’agent. isValidSignature (ERC-1271) n’accepte une autorisation USDC que dans la policy.' },
    { id: 'usdc', x: 680, y: 470, t: 'USDC', s: '0x3600...0000, aussi le gas', chain: 1, page: 'contrats.html#usdc',
      d: 'FiatToken v2.2 natif de Arc. transferWithAuthorization (EIP-3009), variante bytes pour les contrats: appelle isValidSignature du compte.' },
    { id: 'erc', x: 900, y: 470, t: 'ERC-8004', s: 'IdentityRegistry 0x8004...BD9e', chain: 1, page: 'contrats.html#erc8004',
      d: 'Registre d’identité d’agents déjà déployé sur Arc. Le NFT de l’agent appartient à l’humain; la metadata "vouch.account" pointe vers le compte.' },
  ];
  var byId = {};
  NODES.forEach(function (n) {
    byId[n.id] = n;
  });

  // [from, to, label, vertical shift of the label (down is positive), kind, horizontal shift]
  var FLOWS = {
    identity: { name: 'Vérifier l\u2019identité', page: 'identite.html', edges: [
      ['dash', 'issuer', 'POST /sessions, puis GET /sessions/:id', 30],
      ['issuer', 'verifier', 'requête OpenID4VP, puis lecture du résultat', 63],
      ['dash', 'wallet', 'QR eudi-openid4vp://', 30],
      ['wallet', 'verifier', 'vp_token (SD-JWT)', 63],
      ['issuer', 'registry', 'attest(human, root, expiresAt)', 90, 'chainc'],
    ] },
    setup: { name: 'Créer l\u2019agent', page: 'dashboard.html#create', edges: [
      ['dash', 'factory', 'setup(signer, p, leaves, uri, permit)', 0, 'chainc'],
      ['factory', 'erc', 'register, setMetadata, transferFrom', 100, 'chainc'],
      ['factory', 'account', 'new AgentAccountV2(...)', 60, 'chainc'],
      ['factory', 'usdc', 'permit + transferFrom', -80, 'chainc'],
      ['dash', 'agent', 'Copy agent bundle (hors chaîne)', -64],
    ] },
    pay: { name: 'Payer en x402', page: 'paiement.html', edges: [
      ['agent', 'merchant', 'GET, puis PAYMENT-SIGNATURE', -64],
      ['merchant', 'agent', '402 PAYMENT-REQUIRED', 75],
      ['merchant', 'fac', 'POST /verify, puis /settle', -64],
      ['fac', 'account', 'check, owner, agentId, delegated', 28, 'chainc'],
      ['fac', 'erc', 'ownerOf, getMetadata', 0, 'chainc'],
      ['fac', 'registry', 'attestationOf(owner)', 22, 'chainc'],
      ['fac', 'usdc', 'transferWithAuthorization(bytes)', -40, 'chainc'],
      ['usdc', 'account', 'isValidSignature \u2192 0x1626ba7e', 60, 'ok'],
      ['merchant', 'shopify', 'commande marquée payée', -28, 'ok'],
    ] },
    refuse: { name: 'Refus (policy)', page: 'facilitator.html#ordre', edges: [
      ['agent', 'merchant', 'PAYMENT-SIGNATURE (20 USDC)', -64],
      ['merchant', 'fac', 'POST /verify', -64],
      ['fac', 'account', 'check(...) \u2192 4 OVER_PER_TX_CAP', 28, 'ko'],
      ['merchant', 'agent', '402 vouch:OVER_PER_TX_CAP', 75, 'ko'],
    ] },
    revoke: { name: 'Révoquer', page: 'dashboard.html#revoke', edges: [
      ['dash', 'account', 'setRevoked(true)', 0, 'chainc'],
      ['agent', 'merchant', 'PAYMENT-SIGNATURE', -64],
      ['merchant', 'fac', 'POST /verify', -64],
      ['fac', 'account', 'check(...) \u2192 1 REVOKED', 28, 'ko'],
    ] },
    bypass: { name: 'Contourner le facilitator', page: 'facilitator.html#bypass', edges: [
      ['agent', 'usdc', 'transferWithAuthorization en direct', 0],
      ['usdc', 'account', 'isValidSignature \u2192 0xffffffff', 60, 'ko'],
      ['usdc', 'agent', 'revert: invalid signature', -40, 'ko'],
    ] },
  };

  var W = 1116;
  var H = 680;
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

  function center(n) {
    return { x: n.x + NW / 2, y: n.y + NH / 2 };
  }
  // Point on the border of node n in the direction of point p.
  function anchor(n, p) {
    var c = center(n);
    var dx = p.x - c.x;
    var dy = p.y - c.y;
    if (!dx && !dy) return c;
    var sx = NW / 2 / Math.abs(dx || 1e-9);
    var sy = NH / 2 / Math.abs(dy || 1e-9);
    var s = Math.min(sx, sy);
    return { x: c.x + dx * s, y: c.y + dy * s };
  }

  var nodeEls = {};
  var edgeLayer;
  var labelLayer;
  var panel = document.getElementById('archpanel');
  var steps = document.getElementById('archsteps');

  function draw() {
    svg.innerHTML = '';
    svg.appendChild(el('rect', { class: 'zone-off', x: 6, y: 8, width: W - 12, height: 322, rx: 18 }));
    svg.appendChild(el('text', { class: 'zlab', x: 24, y: 34 }, 'HORS CHAÎNE: SERVICES, WALLETS, NAVIGATEUR'));
    svg.appendChild(el('rect', { class: 'zone-on', x: 6, y: 410, width: W - 12, height: 262, rx: 18 }));
    svg.appendChild(el('text', { class: 'zlab on', x: 24, y: 442 }, 'ARC TESTNET (CHAIN 5042002): CONTRATS'));
    edgeLayer = el('g', {});
    svg.appendChild(edgeLayer);
    NODES.forEach(function (n) {
      var g = el('g', { class: 'node' + (n.chain ? ' chain' : ''), tabindex: 0, role: 'button', 'aria-label': n.t });
      g.appendChild(el('rect', { x: n.x, y: n.y, width: NW, height: NH, rx: 14 }));
      g.appendChild(el('circle', { class: 'ic', cx: n.x + 18, cy: n.y + 24, r: 4.5 }));
      g.appendChild(el('text', { class: 't', x: n.x + 30, y: n.y + 29 }, n.t));
      g.appendChild(el('text', { class: 's', x: n.x + 18, y: n.y + 50 }, n.s));
      g.addEventListener('click', function () {
        pick(n.id);
      });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          pick(n.id);
        }
      });
      svg.appendChild(g);
      nodeEls[n.id] = g;
    });
    labelLayer = el('g', {});
    svg.appendChild(labelLayer);
  }

  function edges(flow) {
    edgeLayer.innerHTML = '';
    labelLayer.innerHTML = '';
    var list = flow ? FLOWS[flow].edges : [];
    var all = [];
    // Faint background mesh of every link used by any flow.
    Object.keys(FLOWS).forEach(function (k) {
      FLOWS[k].edges.forEach(function (e) {
        all.push(e);
      });
    });
    var drawn = {};
    all.forEach(function (e) {
      var key = [e[0], e[1]].sort().join('-');
      if (drawn[key]) return;
      drawn[key] = 1;
      edgeLayer.appendChild(path(e, false, 0));
    });
    list.forEach(function (e, i) {
      var g = path(e, true, i + 1);
      edgeLayer.appendChild(g);
      labelLayer.appendChild(g.lab);
    });
    var involved = {};
    list.forEach(function (e) {
      involved[e[0]] = involved[e[1]] = 1;
    });
    Object.keys(nodeEls).forEach(function (id) {
      nodeEls[id].classList.toggle('dim', !!flow && !involved[id]);
    });
  }

  function path(e, on, num) {
    var a = byId[e[0]];
    var b = byId[e[1]];
    var ca = center(a);
    var cb = center(b);
    var vs = e[3] || 0;
    var hs = e[5] || 0;
    // Control point from the centres, then each end leaves its box towards it.
    var cx = (ca.x + cb.x) / 2 + 2 * hs;
    var cy = (ca.y + cb.y) / 2 + 2 * vs;
    var p1 = anchor(a, { x: cx, y: cy });
    var p2 = anchor(b, { x: cx, y: cy });
    var g = el('g', { class: 'edge' + (on ? ' on ' + (e[4] || '') : '') });
    g.appendChild(el('path', { d: 'M' + p1.x + ' ' + p1.y + ' Q' + cx + ' ' + cy + ' ' + p2.x + ' ' + p2.y }));
    if (on) {
      // Arrow head at p2, along the tangent of the curve at its end.
      var tx = p2.x - cx;
      var ty = p2.y - cy;
      var tl = Math.sqrt(tx * tx + ty * ty) || 1;
      tx /= tl;
      ty /= tl;
      var hx = p2.x - tx * 10;
      var hy = p2.y - ty * 10;
      var head = el('polygon', {
        class: 'head',
        points: p2.x + ',' + p2.y + ' ' + (hx - ty * 5) + ',' + (hy + tx * 5) + ' ' + (hx + ty * 5) + ',' + (hy - tx * 5),
      });
      g.appendChild(head);
      var lx = 0.25 * p1.x + 0.5 * cx + 0.25 * p2.x;
      var ly = 0.25 * p1.y + 0.5 * cy + 0.25 * p2.y;
      var text = e[2];
      var w = text.length * 6.3 + 34;
      var lab = el('g', { class: 'lab' });
      lab.appendChild(el('rect', { x: lx - w / 2, y: ly - 12, width: w, height: 24, rx: 12 }));
      lab.appendChild(el('circle', { cx: lx - w / 2 + 12, cy: ly, r: 8 }));
      lab.appendChild(el('text', { class: 'num', x: lx - w / 2 + 12, y: ly + 4, 'text-anchor': 'middle' }, String(num)));
      lab.appendChild(el('text', { x: lx - w / 2 + 25, y: ly + 4 }, text));
      var wrap = el('g', { class: 'edge on ' + (e[4] || '') });
      wrap.appendChild(lab);
      g.lab = wrap;
    }
    return g;
  }

  function pick(id) {
    Object.keys(nodeEls).forEach(function (k) {
      nodeEls[k].classList.toggle('sel', k === id);
    });
    var n = byId[id];
    panel.innerHTML =
      '<div class="who">' + (n.chain ? 'CONTRAT SUR ARC' : 'HORS CHAÎNE') + '</div><h3 style="margin-top:4px">' + V.esc(n.t) + '</h3>' +
      '<p class="small muted mono">' + V.esc(n.s) + '</p><p>' + V.esc(n.d) + '</p><p><a href="' + n.page + '">Aller à la page détaillée</a></p>';
  }

  var seg = document.getElementById('archseg');
  var current = '';
  function choose(k) {
    current = current === k ? '' : k;
    Array.prototype.forEach.call(seg.children, function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === current));
    });
    edges(current);
    if (!current) {
      steps.innerHTML = '<p class="muted">Choisissez un flow au-dessus du schéma. Les flèches numérotées s’allument dans l’ordre.</p>';
      return;
    }
    var f = FLOWS[current];
    steps.innerHTML =
      '<div class="who">FLOW</div><h3 style="margin-top:4px">' + V.esc(f.name) + '</h3><ol>' +
      f.edges.map(function (e) {
        return '<li><b>' + V.esc(byId[e[0]].t) + ' → ' + V.esc(byId[e[1]].t) + '</b>: <code>' + V.esc(e[2]) + '</code></li>';
      }).join('') + '</ol><p><a href="' + f.page + '">Le détail pas à pas</a></p>';
  }
  Object.keys(FLOWS).forEach(function (k) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = FLOWS[k].name;
    b.setAttribute('data-k', k);
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      choose(k);
    });
    seg.appendChild(b);
  });

  draw();
  var q = /[?&]flow=(\w+)/.exec(location.search);
  choose(q && FLOWS[q[1]] ? q[1] : 'pay');
  pick('account');
})();
