// Token Launch Radar — the board, its filters, its detail view and its compare view.
// Runs on window.RADAR (data.js), no network, no framework.
// State lives in the URL hash, so a view can be linked: #tab=board,
// #slug=<slug> opens a detail view, #cat=, #chain=, #q= and #watch=1 filter,
// #tab=compare&a=<slug>&b=<slug> compares two protocols.

(function () {
  'use strict';
  var D = window.RADAR;
  if (!D || !D.rows) {
    document.getElementById('rows').innerHTML = '<tr><td colspan="7">No radar data loaded.</td></tr>';
    return;
  }
  var watchSet = {};
  (D.watchlist || []).forEach(function (s) { watchSet[s] = true; });

  var $ = function (id) { return document.getElementById(id); };
  var state = { tab: 'board', q: '', cat: '', chain: '', watch: false, sort: 'rank', dir: 1, slug: null, cmpA: null, cmpB: null };

  function money(n) {
    if (n === null || n === undefined) return '—';
    if (n >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n === null || n === undefined) return '—';
    var s = (n > 0 ? '+' : '') + n.toFixed(1) + '%';
    return s;
  }
  function pctClass(n) {
    if (n === null || n === undefined) return '';
    return n > 0 ? 'up' : n < 0 ? 'down' : '';
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function rowBySlug(slug) {
    for (var i = 0; i < D.rows.length; i++) if (D.rows[i].slug === slug) return D.rows[i];
    return null;
  }

  // ---- farm plan, generated in the page from the row's own record ----
  function capitalFor(r) {
    if (r.tvl_usd >= 5e9) return 250;
    if (r.tvl_usd >= 1e9) return 150;
    if (r.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function farmGas(capital, hold) {
    return (capital >= 150 ? 8 : 4) + 2 * Math.ceil(hold / 7);
  }
  function chainOf(r) { return r.chains.length > 0 ? r.chains[0] : 'its main chain'; }
  function actionFor(r, capital, chain) {
    var c = (r.category || '').toLowerCase();
    var name = r.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Lend $' + capital + ' of USDC on ' + name + ' (' + chain + ') and leave the deposit earning.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Add $' + capital + ' of liquidity to ' + name + '\'s deepest pool on ' + chain + ' and leave it in range.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Post $' + capital + ' of USDC as margin on ' + name + ' and open one small hedged trade.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' on ' + name + ' and take one small position in an open market.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('onchain capital') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and hold the vault shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or hold $' + capital + ' of the stable asset ' + name + ' issues on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + ' of ' + name + '\'s yield-bearing asset on ' + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('basis') >= 0) return 'Deposit $' + capital + ' into ' + name + '\'s basis vault on ' + chain + ' and hold the position.';
    if (c.indexOf('options') >= 0) return 'Deposit $' + capital + ' as collateral on ' + name + ' and write or buy one small option.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function farmSteps(r) {
    var chain = chainOf(r);
    var capital = capitalFor(r);
    var hold = holdDaysFor(r.age_days);
    var steps = [
      { text: 'Set up a fresh wallet holding only the funds you plan to farm, and store its seed phrase offline, never in a screenshot or a chat.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(r, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: 'Do one real action on the protocol each week, such as a deposit, a borrow, a swap or a vote, so the wallet shows steady use.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Keep the position open for at least ' + hold + ' days, so the activity spans more than one of the protocol\'s snapshots.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Before you withdraw, open the protocol\'s own rewards page from its official site and claim only through the link it publishes.', cost: 'free to check, and never pay a fee to claim', time: '10 minutes' },
      { text: 'Log the wallet, the dates and every transaction hash, so you can repeat the position, prove the activity or unwind it cleanly.', cost: 'nothing but the log', time: '5 minutes' },
    ];
    return steps.map(function (s) { return s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.'; });
  }
  function farmCostLine(r) {
    var capital = capitalFor(r);
    var hold = holdDaysFor(r.age_days);
    return 'To farm: $' + capital + ' of capital that stays in the position, plus about $' + farmGas(capital, hold) + ' of gas over ' + hold + ' days.';
  }

  // ---- filtering and sorting ----
  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.watch && !watchSet[r.slug]) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var key = state.sort;
    var dir = state.dir;
    rows.sort(function (a, b) {
      var va = a[key];
      var vb = b[key];
      if (key === 'chains') { va = a.chains[0] || ''; vb = b.chains[0] || ''; }
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      if (typeof va === 'string') return dir * (va < vb ? -1 : va > vb ? 1 : 0);
      return dir * (va - vb);
    });
    return rows;
  }

  function renderSpotlight() {
    var top = D.rows.slice(0, 5);
    $('spotlight').innerHTML = top.map(function (r) {
      return '<button type="button" class="spot" data-slug="' + esc(r.slug) + '">' +
        '<span class="spot-rank">#' + r.rank + '</span>' +
        '<span class="spot-name">' + esc(r.name) + '</span>' +
        '<span class="spot-val">' + money(r.implied_value_usd) + '</span>' +
        '<span class="spot-range">range ' + money(r.implied_low_usd) + ' – ' + money(r.implied_high_usd) + '</span>' +
        '</button>';
    }).join('');
    document.querySelectorAll('#spotlight .spot').forEach(function (el) {
      el.addEventListener('click', function () { openDetail(el.getAttribute('data-slug')); });
    });
  }

  function renderBoard() {
    var rows = filtered();
    $('count').textContent = rows.length + ' of ' + D.rows.length + ' protocols shown' +
      (state.watch ? ' · watchlist only' : '') + (state.cat ? ' · ' + state.cat : '') + (state.chain ? ' · ' + state.chain : '');
    var html = rows.map(function (r) {
      var sel = state.slug === r.slug ? ' class="selected"' : '';
      return '<tr data-slug="' + esc(r.slug) + '"' + sel + '>' +
        '<td>' + r.rank + (watchSet[r.slug] ? ' <span class="pill">watch</span>' : '') + '</td>' +
        '<td><strong>' + esc(r.name) + '</strong><span class="sub">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ')) + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + pct(r.change_7d) + '</td>' +
        '<td class="num"><strong>' + money(r.implied_value_usd) + '</strong><span class="sub">' + money(r.implied_low_usd) + ' – ' + money(r.implied_high_usd) + '</span></td></tr>';
    }).join('');
    $('rows').innerHTML = html || '<tr><td colspan="7">Nothing matches these filters.</td></tr>';
    document.querySelectorAll('#board thead th[data-sort]').forEach(function (th) {
      th.classList.toggle('sorted', th.getAttribute('data-sort') === state.sort);
    });
    document.querySelectorAll('#rows tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { openDetail(tr.getAttribute('data-slug')); });
    });
  }

  function renderLive() {
    $('live-rows').innerHTML = D.live.map(function (r) {
      return '<tr><td><strong>' + esc(r.name) + '</strong><span class="sub">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + (r.mcap_usd === null ? '—' : money(r.mcap_usd)) + '</td>' +
        '<td class="num">' + (r.mcap_to_tvl === null ? '—' : r.mcap_to_tvl.toFixed(2) + '×') + '</td>' +
        '<td class="num ' + pctClass(r.change_7d) + '">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
  }

  function renderModel() {
    var cats = (D.category_table || []).slice().sort(function (a, b) { return b.samples - a.samples || (a.category < b.category ? -1 : 1); });
    $('mult-rows').innerHTML = cats.map(function (c) {
      return '<tr><td>' + esc(c.category) + '</td><td class="num">' + c.samples + '</td>' +
        '<td class="num">' + c.median.toFixed(2) + '×</td><td class="num">' + c.p25.toFixed(2) + '×</td><td class="num">' + c.p75.toFixed(2) + '×</td>' +
        '<td class="num"><strong>' + c.multiple.toFixed(2) + '×</strong></td></tr>';
    }).join('') + '<tr><td>All live tokens (fallback)</td><td class="num">—</td><td class="num">' + D.global_multiple.toFixed(2) + '×</td>' +
      '<td class="num">' + D.global_p25.toFixed(2) + '×</td><td class="num">' + D.global_p75.toFixed(2) + '×</td>' +
      '<td class="num"><strong>' + D.global_multiple.toFixed(2) + '×</strong></td></tr>';
  }

  function rangeBar(r) {
    var lo = r.implied_low_usd, hi = r.implied_high_usd, pt = r.implied_value_usd;
    if (!(hi > lo)) return '<p class="note">Plausible range ' + money(lo) + ' – ' + money(hi) + '.</p>';
    var pos = (Math.log(pt) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    var pctPos = Math.max(2, Math.min(98, pos * 100));
    return '<div class="rangebar" role="img" aria-label="Plausible range ' + money(lo) + ' to ' + money(hi) + ', point estimate ' + money(pt) + '">' +
      '<div class="range-fill" style="left:0%;width:100%"></div>' +
      '<div class="range-mark" style="left:' + pctPos.toFixed(1) + '%"></div></div>' +
      '<p class="range-labels"><span>' + money(lo) + '</span><span><strong>' + money(pt) + '</strong></span><span>' + money(hi) + '</span></p>';
  }

  function openDetail(slug) {
    var r = rowBySlug(slug);
    var box = $('detail');
    if (!r) { box.hidden = true; state.slug = null; syncHash(); return; }
    state.slug = slug;
    var base = r.tvl_usd * r.multiple;
    var steps = farmSteps(r);
    var why = (r.why || []).map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('');
    box.innerHTML =
      '<h2>#' + r.rank + ' · ' + esc(r.name) + (watchSet[r.slug] ? ' <span class="pill">watchlist</span>' : '') + '</h2>' +
      '<p class="note">This protocol records no token in the snapshot dated ' + esc(D.as_of) + '. The implied value below is this radar\'s own estimate from the snapshot\'s figures — not a prediction that a token will launch, or when.</p>' +
      '<div class="facts">' +
      '<div><b>TVL</b><span>' + money(r.tvl_usd) + '</span></div>' +
      '<div><b>7-day change</b><span class="' + pctClass(r.change_7d) + '">' + pct(r.change_7d) + '</span></div>' +
      '<div><b>Category</b><span>' + esc(r.category || '—') + '</span></div>' +
      '<div><b>Chains</b><span>' + esc(r.chains.join(', ') || '—') + '</span></div>' +
      '<div><b>Listed</b><span>' + esc(r.listed_at || 'unknown') + (r.age_days !== null ? ' (' + r.age_days + ' days)' : '') + '</span></div>' +
      '<div><b>Implied value</b><span><strong>' + money(r.implied_value_usd) + '</strong></span></div>' +
      '</div>' +
      '<h3>Plausible range</h3>' + rangeBar(r) +
      '<p class="note">The range comes from the spread of live-token multiples in its category: the 25th–75th percentile, applied to the shrunk multiple. A wide range means the market disagrees about what protocols like this one are worth.</p>' +
      '<h3>Why it ranks #' + r.rank + '</h3>' +
      '<ul class="why">' + why + '</ul>' +
      '<h3>How the value is built</h3>' +
      '<p>Base ' + money(base) + ' = TVL ' + money(r.tvl_usd) + ' × multiple ' + r.multiple.toFixed(2) + '× (' + esc(r.multiple_source) + '). ' +
      'Growth ×' + r.growth_multiplier.toFixed(2) + ', seasoning ×' + r.seasoning_multiplier.toFixed(2) + ', chain breadth ×' + r.breadth_multiplier.toFixed(2) + '.</p>' +
      '<h3>Farm plan — six steps</h3>' +
      '<p class="costline">' + esc(farmCostLine(r)) + '</p>' +
      '<ol>' + steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
      '<p class="note">Farming is positioning, not a promise: no step guarantees a token, an airdrop or a payout.</p>' +
      '<p><button type="button" class="btn" id="detail-compare">Compare with #' + (r.rank === 1 ? 2 : 1) + '</button></p>';
    box.hidden = false;
    renderBoard();
    syncHash();
    $('detail-compare').addEventListener('click', function () {
      var other = D.rows[r.rank === 1 ? 1 : 0];
      setCompare(r.slug, other.slug);
      showTab('compare');
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---- compare view ----
  function fillCompareSelects() {
    var opts = D.rows.map(function (r) { return new Option('#' + r.rank + ' · ' + r.name, r.slug); });
    opts.forEach(function (o) { $('cmp-a').appendChild(o.cloneNode(true)); $('cmp-b').appendChild(o.cloneNode(true)); });
    if (!state.cmpA) state.cmpA = D.rows[0].slug;
    if (!state.cmpB) state.cmpB = D.rows[1].slug;
    $('cmp-a').value = state.cmpA;
    $('cmp-b').value = state.cmpB;
  }
  function setCompare(a, b) {
    state.cmpA = a; state.cmpB = b;
    $('cmp-a').value = a; $('cmp-b').value = b;
    renderCompare(); syncHash();
  }
  function renderCompare() {
    var a = rowBySlug(state.cmpA) || D.rows[0];
    var b = rowBySlug(state.cmpB) || D.rows[1];
    $('cmp-a-head').innerHTML = '#' + a.rank + ' · ' + esc(a.name);
    $('cmp-b-head').innerHTML = '#' + b.rank + ' · ' + esc(b.name);
    function row(label, va, vb) {
      return '<tr><td>' + label + '</td><td>' + va + '</td><td>' + vb + '</td></tr>';
    }
    function moneyCell(r, key) { return money(r[key]); }
    $('compare-rows').innerHTML =
      row('Rank', '#' + a.rank, '#' + b.rank) +
      row('Category', esc(a.category || '—'), esc(b.category || '—')) +
      row('Chains', esc(a.chains.join(', ') || '—'), esc(b.chains.join(', ') || '—')) +
      row('TVL', moneyCell(a, 'tvl_usd'), moneyCell(b, 'tvl_usd')) +
      row('7-day change', '<span class="' + pctClass(a.change_7d) + '">' + pct(a.change_7d) + '</span>', '<span class="' + pctClass(b.change_7d) + '">' + pct(b.change_7d) + '</span>') +
      row('Listed', esc(a.listed_at || 'unknown') + (a.age_days !== null ? ' (' + a.age_days + ' days)' : ''), esc(b.listed_at || 'unknown') + (b.age_days !== null ? ' (' + b.age_days + ' days)' : '')) +
      row('Multiple', a.multiple.toFixed(2) + '×<span class="sub">' + esc(a.multiple_source) + '</span>', b.multiple.toFixed(2) + '×<span class="sub">' + esc(b.multiple_source) + '</span>') +
      row('Implied value', '<strong>' + money(a.implied_value_usd) + '</strong>', '<strong>' + money(b.implied_value_usd) + '</strong>') +
      row('Plausible range', money(a.implied_low_usd) + ' – ' + money(a.implied_high_usd), money(b.implied_low_usd) + ' – ' + money(b.implied_high_usd)) +
      row('Growth ×', a.growth_multiplier.toFixed(2), b.growth_multiplier.toFixed(2)) +
      row('Seasoning ×', a.seasoning_multiplier.toFixed(2), b.seasoning_multiplier.toFixed(2)) +
      row('Breadth ×', a.breadth_multiplier.toFixed(2), b.breadth_multiplier.toFixed(2)) +
      row('Farm cost', esc(farmCostLine(a)), esc(farmCostLine(b)));
  }

  // ---- tabs, controls, hash ----
  function showTab(tab) {
    state.tab = tab;
    ['board', 'compare', 'live', 'model'].forEach(function (t) {
      $('tab-' + t).classList.toggle('active', t === tab);
      $('view-' + t).hidden = t !== tab;
    });
    if (tab === 'live') renderLive();
    if (tab === 'model') renderModel();
    if (tab === 'compare') renderCompare();
    syncHash();
  }
  $('tab-board').addEventListener('click', function () { showTab('board'); });
  $('tab-compare').addEventListener('click', function () { showTab('compare'); });
  $('tab-live').addEventListener('click', function () { showTab('live'); });
  $('tab-model').addEventListener('click', function () { showTab('model'); });

  var cats = [];
  var chains = [];
  D.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort().forEach(function (c) { $('cat').appendChild(new Option(c, c)); });
  chains.sort().forEach(function (c) { $('chain').appendChild(new Option(c, c)); });
  fillCompareSelects();

  function readControls() {
    state.q = $('q').value;
    state.cat = $('cat').value;
    state.chain = $('chain').value;
    state.watch = $('watch').checked;
  }
  $('q').addEventListener('input', function () { readControls(); renderBoard(); syncHash(); });
  $('cat').addEventListener('change', function () { readControls(); renderBoard(); syncHash(); });
  $('chain').addEventListener('change', function () { readControls(); renderBoard(); syncHash(); });
  $('watch').addEventListener('change', function () { readControls(); renderBoard(); syncHash(); });
  $('reset').addEventListener('click', function () {
    state.q = ''; state.cat = ''; state.chain = ''; state.watch = false; state.slug = null;
    $('q').value = ''; $('cat').value = ''; $('chain').value = ''; $('watch').checked = false;
    $('detail').hidden = true;
    renderBoard(); syncHash();
  });
  $('cmp-a').addEventListener('change', function () { state.cmpA = $('cmp-a').value; renderCompare(); syncHash(); });
  $('cmp-b').addEventListener('change', function () { state.cmpB = $('cmp-b').value; renderCompare(); syncHash(); });
  $('cmp-swap').addEventListener('click', function () {
    var t = state.cmpA; state.cmpA = state.cmpB; state.cmpB = t;
    $('cmp-a').value = state.cmpA; $('cmp-b').value = state.cmpB;
    renderCompare(); syncHash();
  });
  document.querySelectorAll('#board thead th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var key = th.getAttribute('data-sort');
      if (state.sort === key) state.dir = -state.dir;
      else { state.sort = key; state.dir = key === 'rank' || key === 'implied_value_usd' || key === 'tvl_usd' ? -1 : 1; if (key === 'rank') state.dir = 1; }
      renderBoard(); syncHash();
    });
  });

  function syncHash() {
    var parts = [];
    if (state.tab !== 'board') parts.push('tab=' + state.tab);
    if (state.q) parts.push('q=' + encodeURIComponent(state.q));
    if (state.cat) parts.push('cat=' + encodeURIComponent(state.cat));
    if (state.chain) parts.push('chain=' + encodeURIComponent(state.chain));
    if (state.watch) parts.push('watch=1');
    if (state.slug) parts.push('slug=' + encodeURIComponent(state.slug));
    if (state.tab === 'compare') {
      if (state.cmpA) parts.push('a=' + encodeURIComponent(state.cmpA));
      if (state.cmpB) parts.push('b=' + encodeURIComponent(state.cmpB));
    }
    var h = parts.join('&');
    if (('' + location.hash).slice(1) !== h) history.replaceState(null, '', h ? '#' + h : '#');
  }
  function readHash() {
    var p = new URLSearchParams(('' + location.hash).slice(1));
    if (p.get('tab')) state.tab = p.get('tab');
    if (p.get('q')) { state.q = p.get('q'); $('q').value = state.q; }
    if (p.get('cat')) { state.cat = p.get('cat'); $('cat').value = state.cat; }
    if (p.get('chain')) { state.chain = p.get('chain'); $('chain').value = state.chain; }
    if (p.get('watch') === '1') { state.watch = true; $('watch').checked = true; }
    if (p.get('slug')) state.slug = p.get('slug');
    if (p.get('a') && rowBySlug(p.get('a'))) state.cmpA = p.get('a');
    if (p.get('b') && rowBySlug(p.get('b'))) state.cmpB = p.get('b');
    if (state.cmpA) $('cmp-a').value = state.cmpA;
    if (state.cmpB) $('cmp-b').value = state.cmpB;
  }

  // ---- header, footer, first render ----
  $('meta').innerHTML = 'Snapshot <b>' + esc(D.as_of) + '</b> · ' + D.rows.length + ' protocols ranked · ' +
    '<b>' + D.watchlist_size + '</b> on the watchlist · <b>' + D.early_size + '</b> below the floor · ' +
    'global multiple <b>' + D.global_multiple.toFixed(2) + '×</b> · model <b>' + esc(D.model_version) + '</b>';
  $('count').textContent = '';
  $('foot').textContent = 'Source: ' + D.source + '. Implied values are this entry\'s own estimates from the snapshot; they are not predictions that any token will launch. Farm plans are positioning guides, never a promise of a payout.';
  readHash();
  renderSpotlight();
  if (state.tab !== 'board') showTab(state.tab);
  renderBoard();
  if (state.slug) openDetail(state.slug);
})();
