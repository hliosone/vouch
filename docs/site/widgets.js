// Small interactive pieces: facilitator gates, net budget simulator, Merkle proof.
(function () {
  'use strict';
  var V = window.Vouch || { esc: String, reduce: false };

  // ---------------------------------------------------------------- facilitator gates
  var GATES = [
    { t: 'vouchInput', s: 'Permit2 refusé, EIP-3009 obligatoire, to = payTo, value = prix' },
    { t: 'isFactoryAccount(payer)', s: 'Adresse CREATE d’une factory Vouch (V1 ou V2)' },
    { t: 'account.check(to, value, validBefore)', s: 'Policy lue dans le compte: 0 sinon la raison' },
    { t: 'checkIdentity', s: 'agentId, ownerOf, getMetadata("vouch.account"), account.agentId()' },
    { t: 'attestationOf(owner)', s: 'Racine non nulle, non révoquée, non expirée' },
    { t: 'Attributs requis', s: 'Disclosure présente, preuve vers la racine, feuille delegated' },
    { t: 'Schéma exact x402', s: 'isValidSignature en lecture, destinataire, délais, montant, simulation' },
    { t: 'USDC on-chain', s: 'transferWithAuthorization appelle isValidSignature au moment du transfert', chain: 1 },
  ];
  var SCEN = {
    ok: { l: 'Paiement 5 USDC', fail: -1, msg: 'Payé: transaction sur Arc, ligne paid dans /activity' },
    cap: { l: '20 USDC', fail: 2, r: 'vouch:OVER_PER_TX_CAP', msg: 'value > perTxCap (10 USDC)' },
    budget: { l: 'Budget épuisé', fail: 2, r: 'vouch:OVER_BUDGET', msg: 'spent() + value > budget' },
    payee: { l: 'Marchand inconnu', fail: 2, r: 'vouch:PAYEE_NOT_ALLOWED', msg: 'to absent de policy.payees (liste vide = personne)' },
    revoked: { l: 'Agent révoqué', fail: 2, r: 'vouch:REVOKED', msg: 'revoked == true, premier test de check()' },
    expired: { l: 'Policy expirée', fail: 2, r: 'vouch:EXPIRED', msg: 'block.timestamp > expiresAt ou validBefore > expiresAt' },
    fake: { l: 'Faux compte', fail: 1, r: 'vouch:IDENTITY_MISMATCH', msg: 'payer is not a Vouch AgentAccount' },
    nft: { l: 'NFT d’un autre', fail: 3, r: 'vouch:IDENTITY_MISMATCH', msg: 'agent NFT not owned by account owner' },
    notatt: { l: 'Humain non attesté', fail: 4, r: 'vouch:NOT_ATTESTED', msg: 'owner has no attestation (ou revoked, ou expired)' },
    missing: { l: 'over18 non délégué', fail: 5, r: 'vouch:MISSING_ATTRIBUTE', msg: 'no disclosure for over18=true' },
    permit2: { l: 'Permit2', fail: 0, r: 'vouch:UNKNOWN', msg: 'Vouch accepts EIP-3009 only, not Permit2' },
    badsig: { l: 'Mauvaise clé', fail: 6, r: 'invalid_exact_evm_signature', msg: 'isValidSignature renvoie 0xffffffff: recovered != signer' },
  };

  function gates() {
    var box = document.getElementById('gates');
    var seg = document.getElementById('gateseg');
    var verdict = document.getElementById('gateverdict');
    if (!box || !seg) return;
    box.innerHTML = GATES.map(function (g, i) {
      return '<div class="gate' + (g.chain ? ' chain' : '') + '"><span class="dot">' + (i + 1) + '</span><div><div class="g-t mono">' +
        V.esc(g.t) + '</div><div class="g-s">' + V.esc(g.s) + '</div></div><span class="g-r"></span></div>';
    }).join('');
    var rows = box.querySelectorAll('.gate');
    var timer = 0;
    function run(key) {
      var sc = SCEN[key];
      clearTimeout(timer);
      Array.prototype.forEach.call(seg.children, function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === key));
      });
      Array.prototype.forEach.call(rows, function (r) {
        r.className = r.className.replace(/ (pass|fail|skip|run)/g, '');
        r.querySelector('.g-r').textContent = '';
      });
      verdict.className = 'verdict';
      verdict.textContent = '';
      var i = 0;
      var last = sc.fail < 0 ? rows.length - 1 : sc.fail;
      function stepOnce() {
        var r = rows[i];
        if (i === sc.fail) {
          r.className += ' fail';
          r.querySelector('.g-r').textContent = sc.r;
          for (var j = i + 1; j < rows.length; j++) rows[j].className += ' skip';
          verdict.className = 'verdict ko';
          verdict.textContent = 'Refusé ' + sc.r + ': ' + sc.msg + '. Aucune transaction.';
          return;
        }
        r.className += ' pass';
        r.querySelector('.g-r').textContent = 'ok';
        if (i >= last) {
          verdict.className = 'verdict ok';
          verdict.textContent = sc.msg;
          return;
        }
        i++;
        timer = setTimeout(stepOnce, V.reduce ? 0 : 380);
      }
      stepOnce();
    }
    Object.keys(SCEN).forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = SCEN[k].l;
      b.setAttribute('data-k', k);
      b.addEventListener('click', function () {
        run(k);
      });
      seg.appendChild(b);
    });
    run('ok');
  }

  // ---------------------------------------------------------------- net budget
  function budget() {
    var root = document.getElementById('budget');
    if (!root) return;
    var BUDGET = 30;
    var CAP = 10;
    var s = { funded: 0, balance: 0 };
    var log = root.querySelector('.simlog');
    var out = {
      funded: root.querySelector('[data-v=funded]'),
      balance: root.querySelector('[data-v=balance]'),
      spent: root.querySelector('[data-v=spent]'),
      left: root.querySelector('[data-v=left]'),
    };
    var bar = root.querySelector('.bar i');
    function spent() {
      return s.funded > s.balance ? s.funded - s.balance : 0;
    }
    function render(msg) {
      var sp = spent();
      out.funded.textContent = s.funded;
      out.balance.textContent = s.balance;
      out.spent.textContent = sp;
      out.left.textContent = Math.max(0, BUDGET - sp);
      bar.style.width = Math.min(100, (sp / BUDGET) * 100) + '%';
      if (msg) log.innerHTML = msg;
    }
    var acts = {
      fund: function () {
        s.funded += 10;
        s.balance += 10;
        return 'fund(10): funded += 10, solde += 10. spent ne bouge pas.';
      },
      pay: function () {
        var v = 5;
        if (v > CAP) return 'OVER_PER_TX_CAP';
        if (v > BUDGET || spent() > BUDGET - v) return '<span class="reason">OVER_BUDGET</span> spent() + 5 &gt; 30. Refusé, rien ne bouge.';
        if (s.balance < v) return 'Solde insuffisant: la simulation USDC échoue (invalid_exact_evm_insufficient_balance).';
        s.balance -= v;
        return 'Paiement de 5: le solde baisse, funded ne bouge pas, donc spent monte de 5.';
      },
      withdraw: function () {
        var a = 3;
        if (s.balance < a) return 'withdraw(3) revert: le compte n’a pas 3 USDC.';
        s.funded -= a < s.funded ? a : s.funded;
        s.balance -= a;
        return 'withdraw(3): funded -= min(3, funded), solde -= 3. spent ne bouge pas.';
      },
      gift: function () {
        s.balance += 5;
        return 'Quelqu’un envoie 5 USDC hors fund(): le solde monte, spent baisse. C’est la limite connue: cet argent n’est pas celui du propriétaire.';
      },
      reset: function () {
        s.funded = 0;
        s.balance = 0;
        return 'Compte neuf.';
      },
    };
    Array.prototype.forEach.call(root.querySelectorAll('button[data-a]'), function (b) {
      b.addEventListener('click', function () {
        render(acts[b.getAttribute('data-a')]());
      });
    });
    render('Budget 30 USDC, plafond 10 par paiement. Cliquez sur une action.');
  }

  // ---------------------------------------------------------------- merkle proof
  function merkle() {
    var root = document.getElementById('merkle');
    if (!root) return;
    var txt = document.getElementById('merkletxt');
    var nodes = {
      a: root.querySelector('[data-m=a]'),
      b: root.querySelector('[data-m=b]'),
      r: root.querySelector('[data-m=r]'),
    };
    var lines = { a: root.querySelector('[data-l=a]'), b: root.querySelector('[data-l=b]') };
    var TEXT = {
      a: 'Prouver <code>over18 = "true"</code>: l’agent donne <code>{ key, value, salt, proof: [feuille region] }</code>. Le facilitator recalcule la feuille over18, la combine avec la feuille region de la preuve, et compare à la racine lue dans VouchRegistry. Il ne voit pas la valeur de region: seulement un hash.',
      b: 'Prouver <code>region = "EU"</code>: la preuve est la feuille over18, un hash opaque. Le marchand apprend "EU", jamais l’âge ni le pays exact.',
    };
    function show(k) {
      var o = k === 'a' ? 'b' : 'a';
      nodes[k].setAttribute('class', 'mk hl');
      nodes[o].setAttribute('class', 'mk pf');
      nodes.r.setAttribute('class', 'mk root hl');
      lines[k].setAttribute('class', 'mline hl');
      lines[o].setAttribute('class', 'mline');
      txt.innerHTML = TEXT[k];
      Array.prototype.forEach.call(document.querySelectorAll('[data-mk]'), function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-mk') === k));
      });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-mk]'), function (b) {
      b.addEventListener('click', function () {
        show(b.getAttribute('data-mk'));
      });
    });
    show('a');
  }

  document.addEventListener('DOMContentLoaded', function () {
    gates();
    budget();
    merkle();
  });
})();
