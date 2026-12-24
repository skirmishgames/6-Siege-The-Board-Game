// 6: Siege field guide. Hash routes, no framework.
(function () {
  const S = SIEGE;
  const app = document.getElementById('app');
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const boxById = Object.fromEntries(S.boxes.map(b => [b.id, b]));
  const opById = Object.fromEntries(S.operators.map(o => [o.id, o]));
  const mapById = Object.fromEntries(S.maps.map(m => [m.id, m]));
  const modeById = Object.fromEntries(S.modes.map(m => [m.id, m]));
  const sideTag = o => `<span class="tag ${o.side === 'attacker' ? 'att' : 'def'}">${o.side}</span>`;
  const baseName = o => o.id.replace(/-alt$/, '');
  const variantLabel = o => o.variant === 'alternate' ? 'Alternate' : o.variant === 'recruit' ? 'Recruit' : '';
  const opTitle = o => o.variant === 'alternate' ? `${o.name} (alternate)` : o.variant === 'recruit' ? `Recruit ${o.id.slice(-1)}` : o.name;
  const vOrder = o => ['standard', 'alternate', 'recruit'].indexOf(o.variant);
  const DICE = { Y: 'var(--yellow)', O: 'var(--orange)', R: 'var(--red)' };
  const DESTROY = { yellow: 'var(--yellow)', orange: 'var(--orange)', red: 'var(--red)' };

  function die(code) {
    const col = DICE[code[0]] || '#999';
    const bolt = code.includes('!') ? '<path d="M13 4 7 13h4l-1 7 6-9h-4z" fill="#111"/>' : '';
    return `<svg class="die" viewBox="0 0 24 24" aria-label="${code[0] === 'Y' ? 'yellow' : code[0] === 'O' ? 'orange' : 'red'} die${bolt ? ' with lightning' : ''}"><path d="M12 1.5 21.5 7v10L12 22.5 2.5 17V7z" fill="${col}" stroke="rgba(0,0,0,.35)"/>${bolt}</svg>`;
  }
  const diceRow = arr => arr && arr.length ? arr.map(die).join('') : '<span class="muted">none</span>';
  const destroyChip = c => c ? `<span class="destroy-chip" style="background:${DESTROY[c]}"></span>${c}` : '<span class="muted">none</span>';

  // ---------- Theme and menu ----------
  $('#themeBtn').addEventListener('click', () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('siege-theme', next); } catch (e) { /* ignore */ }
  });
  const nav = $('#nav'), menuBtn = $('#menuBtn');
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });

  // ---------- Lightbox ----------
  const lb = $('#lightbox'), lbBody = $('.lb-body', lb), lbImg = $('img', lb);
  function openLightbox(src, alt) {
    lbImg.src = src; lbImg.alt = alt || '';
    lbBody.classList.add('fit');
    lb.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() { lb.hidden = true; lbImg.src = ''; document.body.style.overflow = ''; }
  $('.lb-close', lb).addEventListener('click', closeLightbox);
  lbImg.addEventListener('click', () => lbBody.classList.toggle('fit'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lb.hidden) closeLightbox(); });
  app.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]');
    if (z) openLightbox(z.dataset.zoom, z.alt);
  });

  // ---------- Owned boxes ----------
  function ownedChips(kinds) {
    return S.boxes.filter(b => kinds.some(k => b.kind.includes(k))).map(b =>
      `<button type="button" class="chip" data-own="${b.id}" aria-pressed="${S.store.owns(b.id)}" title="${esc(b.name)}">${esc(b.short)}</button>`).join('');
  }
  function bindOwned(root, rerender) {
    $$('[data-own]', root).forEach(btn => btn.addEventListener('click', () => {
      S.store.toggleOwned(btn.dataset.own);
      rerender();
    }));
  }
  function visibleOps() {
    return S.operators.filter(o => S.store.owns(o.box)
      && (o.variant !== 'alternate' || S.store.get('includeAlternates'))
      && (o.variant !== 'recruit' || S.store.get('includeRecruits')));
  }

  // ---------- Folding sections ----------
  const openFolds = new Set();
  const fold = (key, head, body, open) => `<details class="panel fold" data-fold="${esc(key)}"${open || openFolds.has(key) ? ' open' : ''}><summary>${head}</summary><div class="fold-body">${body}</div></details>`;
  const foldTools = '<div class="fold-tools"><button type="button" class="btn ghost small" data-folds="1">Open all</button> <button type="button" class="btn ghost small" data-folds="0">Close all</button></div>';
  app.addEventListener('click', e => {
    const all = e.target.closest('[data-folds]');
    if (all) { $$('details.fold', app).forEach(d => { d.open = all.dataset.folds === '1'; d.open ? openFolds.add(d.dataset.fold) : openFolds.delete(d.dataset.fold); }); return; }
    const sum = e.target.closest('details.fold > summary');
    if (sum) { const d = sum.parentElement; d.open ? openFolds.delete(d.dataset.fold) : openFolds.add(d.dataset.fold); }
  });

  // ---------- Views ----------
  const views = {};

  views.home = () => {
    const nOps = S.operators.filter(o => o.variant === 'standard').length;
    const nMaps = S.maps.length, nMissions = S.missions.length;
    app.innerHTML = `
      <section class="hero">
        <div>
          <h1>6: Siege field guide</h1>
          <p class="lead">A community guide to 6: Siege - The Board Game. Every operator board in one place, every map with its room names and missions, a mission designer, a solo AI, a game timer, the official and community FAQ, a match randomiser and printable draw cards.</p>
          <p><a class="btn" href="#/operators">Browse operators</a> <a class="btn ghost" href="#/randomiser">Random match</a></p>
        </div>
        <a href="#/boxes" class="hero-art"><img src="assets/box-art.webp" alt="6: Siege - The Board Game box" width="925" height="1000"></a>
      </section>
      <div class="tiles">
        <a class="tile" href="#/boxes">${S.icon('boxes')}<b>Boxes</b><span>What's in each box and expansion, with links to its operators and maps.</span></a>
        <a class="tile" href="#/operators">${S.icon('operators')}<b>Operators</b><span>${nOps} operators plus alternates and recruits. Filter by side, role, box and stats.</span></a>
        <a class="tile" href="#/maps">${S.icon('maps')}<b>Maps</b><span>${nMaps} boards, official and fan-made. Official boards have room names.</span></a>
        <a class="tile" href="#/missions">${S.icon('missions')}<b>Missions</b><span>${nMissions} Bomb, Hostage and Control setups, split out of the mission books.</span></a>
        <a class="tile" href="#/fan-missions">${S.icon('fan')}<b>Fan missions</b><span>Missions made by players, plus a designer to make and share your own.</span></a>
        <a class="tile" href="#/solo">${S.icon('solo')}<b>Solo AI</b><span>Play alone: the page runs the AI squad, its activations, shots and skill rolls.</span></a>
        <a class="tile" href="#/timer">${S.icon('timer')}<b>Timer</b><span>Phone game clock for deployment, activation phases, reactions and challenges. No app needed.</span></a>
        <a class="tile" href="#/faq">${S.icon('faq')}<b>FAQ</b><span>The official FAQ and community rulings in one searchable page.</span></a>
        <a class="tile" href="#/randomiser">${S.icon('randomiser')}<b>Randomiser</b><span>Draw a map, mode and two squads from the boxes you own.</span></a>
        <a class="tile" href="#/cards">${S.icon('cards')}<b>Print cards</b><span>Fan-made draw cards as A4 sheets with crop marks.</span></a>
        <a class="tile" href="#/tips">${S.icon('tips')}<b>Tips</b><span>Advice for new and returning players.</span></a>
        <a class="tile" href="#/resources">${S.icon('resources')}<b>Resources</b><span>Solo AI chart, storage guide, decals and links.</span></a>
      </div>
      <h2>My boxes</h2>
      <p class="muted small">Pick what you own. Operators, maps, the randomiser and print sheets only show these. Saved in this browser.</p>
      <div class="chips" id="own">${ownedChips(['operators', 'maps'])}</div>`;
    bindOwned(app, views.home);
  };

  // Operators list
  const opFilter = { side: 'all', q: '', roles: new Set(), sort: 'name' };
  views.operators = () => {
    const roles = Object.keys(S.roles);
    app.innerHTML = `
      <h1>Operators</h1>
      <div class="toolbar">
        <input class="search" type="search" id="q" placeholder="Search name or gadget" value="${esc(opFilter.q)}" aria-label="Search operators">
        <div class="chips" role="group" aria-label="Side">
          <button type="button" class="chip" data-side="all" aria-pressed="${opFilter.side === 'all'}">All</button>
          <button type="button" class="chip att" data-side="attacker" aria-pressed="${opFilter.side === 'attacker'}">Attackers</button>
          <button type="button" class="chip def" data-side="defender" aria-pressed="${opFilter.side === 'defender'}">Defenders</button>
        </div>
        <select id="sort" class="chip" aria-label="Sort">
          ${[['name', 'Name'], ['box', 'Box'], ['stamina', 'Stamina'], ['run', 'Run']].map(([v, l]) => `<option value="${v}" ${opFilter.sort === v ? 'selected' : ''}>Sort: ${l}</option>`).join('')}
        </select>
      </div>
      <details class="filters panel" ${opFilter.roles.size ? 'open' : ''}>
        <summary>Filters</summary>
        <div class="filter-group"><div class="label">Boxes</div><div class="chips">${ownedChips(['operators'])}</div></div>
        <div class="filter-group"><div class="label">Roles</div><div class="chips">${roles.map(r => `<button type="button" class="chip" data-role="${esc(r)}" aria-pressed="${opFilter.roles.has(r)}" title="${esc(S.roles[r])}">${esc(r)}</button>`).join('')}</div></div>
        <div class="filter-group"><div class="label">Include</div><div class="chips">
          <button type="button" class="chip" data-inc="includeAlternates" aria-pressed="${S.store.get('includeAlternates')}">Alternates</button>
          <button type="button" class="chip" data-inc="includeRecruits" aria-pressed="${S.store.get('includeRecruits')}">Recruits</button>
        </div></div>
      </details>
      <p class="count" id="count"></p>
      <div class="grid" id="list"></div>`;
    const draw = () => {
      const q = opFilter.q.trim().toLowerCase();
      let list = visibleOps().filter(o =>
        (opFilter.side === 'all' || o.side === opFilter.side)
        && (!opFilter.roles.size || [...opFilter.roles].every(r => o.roles.includes(r)))
        && (!q || [o.name, o.gadget.name, o.gadget.summary, ...(o.roles || [])].join(' ').toLowerCase().includes(q)));
      const order = S.boxes.map(b => b.id);
      const by = {
        name: (a, b) => a.name.localeCompare(b.name) || vOrder(a) - vOrder(b),
        box: (a, b) => order.indexOf(a.box) - order.indexOf(b.box) || a.name.localeCompare(b.name),
        stamina: (a, b) => b.stamina - a.stamina || a.name.localeCompare(b.name),
        run: (a, b) => (b.run || 0) - (a.run || 0) || a.name.localeCompare(b.name)
      };
      list.sort(by[opFilter.sort]);
      $('#count').textContent = `${list.length} operator${list.length === 1 ? '' : 's'}`;
      $('#list').innerHTML = list.length ? list.map(o => `
        <a class="card ${o.side === 'attacker' ? 'att' : 'def'}" href="#/operator/${o.id}">
          <img class="thumb" loading="lazy" src="assets/operators/thumbs/${o.file}.jpg" alt="">
          <div class="body">
            <div class="title"><span>${esc(opTitle(o))}</span><span class="tag">${esc(boxById[o.box].short)}</span></div>
            <div class="mini-stats"><span>Run ${o.run == null ? '-' : o.run}</span><span>Stamina ${o.stamina}</span>${o.shield ? '<span>Shield</span>' : ''}</div>
            <div class="muted small">${esc(o.gadget.name || 'No special gadget')}</div>
          </div>
        </a>`).join('') : '<div class="empty">No operators match. Check your boxes and filters.</div>';
    };
    $('#q').addEventListener('input', e => { opFilter.q = e.target.value; draw(); });
    $('#sort').addEventListener('change', e => { opFilter.sort = e.target.value; draw(); });
    $$('[data-side]').forEach(b => b.addEventListener('click', () => { opFilter.side = b.dataset.side; $$('[data-side]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    $$('[data-role]').forEach(b => b.addEventListener('click', () => {
      const r = b.dataset.role; opFilter.roles.has(r) ? opFilter.roles.delete(r) : opFilter.roles.add(r);
      b.setAttribute('aria-pressed', opFilter.roles.has(r)); draw();
    }));
    $$('[data-inc]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.inc; S.store.set(k, !S.store.get(k)); b.setAttribute('aria-pressed', S.store.get(k)); draw();
    }));
    $$('[data-own]').forEach(b => b.addEventListener('click', () => { S.store.toggleOwned(b.dataset.own); b.setAttribute('aria-pressed', S.store.owns(b.dataset.own)); draw(); }));
    draw();
  };

  // Operator detail
  views.operator = id => {
    const o = opById[id];
    if (!o) return notFound();
    const same = S.operators.filter(x => x.side === o.side).sort((a, b) => a.name.localeCompare(b.name) || vOrder(a) - vOrder(b));
    const i = same.indexOf(o), prev = same[(i - 1 + same.length) % same.length], next = same[(i + 1) % same.length];
    const related = S.operators.filter(x => x !== o && baseName(x) === baseName(o) && x.variant !== 'recruit');
    const tip = (S.tips.operatorNotes || []).find(n => n.operator.toLowerCase() === o.name.toLowerCase() && o.variant === 'standard');
    const g = o.gadget;
    app.innerHTML = `
      <p class="small"><a href="#/operators">&larr; All operators</a></p>
      <div class="op-head"><h1>${esc(opTitle(o))}</h1>${sideTag(o)}<span class="tag">${esc(boxById[o.box].name)}</span>${variantLabel(o) ? `<span class="tag">${variantLabel(o)}</span>` : ''}</div>
      <div class="detail">
        <div>
          <img class="board-img" src="assets/operators/${o.file}.jpg" data-zoom="assets/operators/${o.file}.jpg" alt="${esc(o.name)} operator board">
          <p class="muted small">Tap the board to zoom. Board art and wording are from the published game.</p>
        </div>
        <div>
          <div class="stat-row">
            <div class="stat"><b>${o.run == null ? '-' : o.run}</b><span>Run</span></div>
            <div class="stat"><b>${o.stamina}</b><span>Stamina</span></div>
            <div class="stat"><b style="font-size:1rem;padding:.3rem 0">${destroyChip(o.destroy)}</b><span>Destroy</span></div>
          </div>
          <table class="dice">
            <tr><th>Range 1-3</th><td>${diceRow(o.weapons.short)}</td></tr>
            <tr><th>Range 4-6</th><td>${diceRow(o.weapons.medium)}</td></tr>
            <tr><th>Range 7+</th><td>${diceRow(o.weapons.long)}</td></tr>
          </table>
          <dl class="dl">
            <dt>Special gadget</dt><dd>${g.name ? `<b>${esc(g.name)}</b>` : 'None'}</dd>
            ${g.summary ? `<dt>In short</dt><dd>${esc(g.summary)}</dd>` : ''}
            ${g.effects && g.effects.length ? `<dt>Effects</dt><dd>${[...new Set(g.effects)].map(esc).join(', ')}</dd>` : ''}
            ${g.keywords && g.keywords.length ? `<dt>Keywords</dt><dd>${g.keywords.map(esc).join(', ')}</dd>` : ''}
            ${g.charges ? `<dt>Charges</dt><dd>${g.charges}</dd>` : ''}
            ${o.shield ? '<dt>Shield</dt><dd>Permanent light protection</dd>' : ''}
            <dt>Roles</dt><dd>${o.roles.length ? o.roles.map(r => `<a href="#/operators" data-jump-role="${esc(r)}" title="${esc(S.roles[r] || '')}">${esc(r)}</a>`).join(', ') : '<span class="muted">Not on the official reference sheet</span>'}</dd>
            ${o.range ? `<dt>Best range</dt><dd>${esc(o.range)}</dd>` : ''}
          </dl>
          ${o.variant === 'recruit' ? '<div class="note" style="margin-bottom:.6rem">Recruit boards show two plain and two boxed dice per range. All four are listed here. Check the board for how the boxed dice work.</div>' : ''}
          ${tip ? `<div class="note"><b>From the publisher:</b> ${esc(tip.text)}</div>` : ''}
          ${playTips(o)}
          ${faqFor(o)}
          ${related.length ? `<h3 style="margin-top:1rem">Other versions</h3><p>${related.map(r => `<a href="#/operator/${r.id}">${esc(opTitle(r))}</a>`).join(' · ')}</p>` : ''}
          ${o.card ? `<h3 style="margin-top:1rem">Fan draw card</h3><img src="assets/cards/${o.card}.jpg" data-zoom="assets/cards/${o.card}.jpg" alt="Fan-made draw card for ${esc(o.name)}" style="width:140px;border-radius:6px;cursor:zoom-in">` : ''}
        </div>
      </div>
      <div class="prevnext"><a class="btn ghost small" href="#/operator/${prev.id}">&larr; ${esc(opTitle(prev))}</a><a class="btn ghost small" href="#/operator/${next.id}">${esc(opTitle(next))} &rarr;</a></div>`;
    $$('[data-jump-role]').forEach(a => a.addEventListener('click', () => { opFilter.roles = new Set([a.dataset.jumpRole]); opFilter.side = o.side; }));
  };

  function playTips(o) {
    const t = (S.opTips || {})[o.id];
    if (!t) return '';
    const link = id => opById[id] ? `<a href="#/operator/${id}">${esc(opTitle(opById[id]))}</a>` : '';
    return `<div class="optips"><h3 style="margin-top:1rem">How to play ${esc(o.name)}</h3>
      <ul>${t.play.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
      ${t.against && t.against.length ? `<h3>Playing against ${esc(o.name)}</h3><ul>${t.against.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${t.pairs && t.pairs.filter(id => opById[id]).length ? `<p class="small"><b>Works well with:</b> ${t.pairs.map(link).filter(Boolean).join(', ')}</p>` : ''}
      <p class="muted small">Community tips based on the operator board. Not official.</p></div>`;
  }
  const faqSections = () => [
    ...S.ofaq.sections.map(s => ({ ...s, src: 'official' })),
    ...S.faq.sections.map(s => ({ ...s, src: 'community' }))
  ];
  const srcTag = src => `<span class="tag ${src === 'official' ? 'off' : 'com'}">${src === 'official' ? 'Official' : 'Community'}</span>`;
  function faqFor(o) {
    const id = baseName(o);
    const items = faqSections().flatMap(s => s.items.map(i => ({ ...i, src: s.src }))).filter(i => (i.ops || []).includes(id));
    if (!items.length) return '';
    return `<h3 style="margin-top:1rem">Rulings from the FAQs</h3><ul class="linklist">${items.map(i => `<li><span>${srcTag(i.src)} <b>${i.topic ? esc(i.topic) + ': ' : ''}${esc(i.q)}</b><br><span class="small faq-a">${esc(i.a)}</span></span></li>`).join('')}</ul>`;
  }

  // FAQ: official (publisher) and community (Living FAQ) together
  const faqFilter = { q: '', src: 'all', section: 'all', onlyNew: false };
  views.faq = () => {
    const F = S.faq, O = S.ofaq;
    const all = faqSections();
    const count = src => all.filter(s => src === 'all' || s.src === src).reduce((n, s) => n + s.items.length, 0);
    app.innerHTML = `
      <h1>FAQ</h1>
      <p class="lead">Two sources in one place. <b>Official</b> is the publisher's FAQ dated ${esc(O.date)}: errata, rulebook questions and operator clarifications. <b>Community</b> is the Living FAQ from Discord, version ${esc(F.version)}, last reviewed ${esc(F.reviewed)}. Community rulings are not official, so the official FAQ and the rulebook come first.</p>
      <p><a class="btn ghost small" href="downloads/official-faq-2024-04-20.pdf" download>Download the Official FAQ (PDF, 20 April 2024)</a></p>
      <div class="toolbar">
        <input class="search" type="search" id="fq" placeholder="Search questions and answers" value="${esc(faqFilter.q)}" aria-label="Search the FAQ">
      </div>
      <div class="chips" id="fsrc" role="group" aria-label="Source">
        ${[['all', 'All sources'], ['official', 'Official'], ['community', 'Community']].map(([k, n]) => `<button type="button" class="chip" data-src="${k}" aria-pressed="${faqFilter.src === k}">${n} (${count(k)})</button>`).join('')}
      </div>
      <div class="chips" id="fsec" role="group" aria-label="Topic" style="margin-top:.4rem"></div>
      <p class="count" id="fcount"></p>
      ${foldTools}
      <div id="flist"></div>`;
    const opLinks = ids => (ids || []).filter(id => opById[id]).map(id => `<a href="#/operator/${id}">${esc(opById[id].name)}</a>`).join(', ');
    const drawChips = () => {
      const secs = all.filter(s => faqFilter.src === 'all' || s.src === faqFilter.src);
      if (faqFilter.section !== 'all' && !secs.some(s => s.title === faqFilter.section)) faqFilter.section = 'all';
      $('#fsec').innerHTML = `<button type="button" class="chip" data-sec="all" aria-pressed="${faqFilter.section === 'all'}">All topics</button>`
        + secs.map(s => `<button type="button" class="chip" data-sec="${esc(s.title)}" aria-pressed="${faqFilter.section === s.title}">${esc(s.title)}</button>`).join('')
        + (faqFilter.src !== 'official' ? `<button type="button" class="chip" id="fnew" aria-pressed="${faqFilter.onlyNew}">New in ${esc(F.version)}</button>` : '');
      $$('[data-sec]').forEach(b => b.addEventListener('click', () => { faqFilter.section = b.dataset.sec; drawChips(); draw(); }));
      const fn = $('#fnew');
      if (fn) fn.addEventListener('click', () => { faqFilter.onlyNew = !faqFilter.onlyNew; drawChips(); draw(); });
    };
    const draw = () => {
      const q = faqFilter.q.trim().toLowerCase();
      const showNew = faqFilter.onlyNew && faqFilter.src !== 'official';
      let n = 0;
      const html = all.filter(s => (faqFilter.src === 'all' || s.src === faqFilter.src) && (faqFilter.section === 'all' || s.title === faqFilter.section)).map(s => {
        const items = s.items.filter(i => (!showNew || (s.src === 'community' && i.new)) && (!q || ((i.topic || '') + ' ' + (i.kind || '') + ' ' + i.q + ' ' + i.a).toLowerCase().includes(q)));
        n += items.length;
        return items.length ? fold(`faq-${s.src}-${s.title}`, `<h2>${esc(s.title)}${faqFilter.src === 'all' ? ' ' + srcTag(s.src) : ''}</h2><span class="fold-count">${items.length}</span>`, items.map(i => `
          <div class="faq-item" id="${i.id}">
            ${i.topic ? `<div class="small muted">${esc(i.topic)}</div>` : ''}
            <div class="faq-q">${faqFilter.src === 'all' ? srcTag(s.src) + ' ' : ''}${i.new ? '<span class="tag new">New</span> ' : ''}${i.kind ? `<span class="tag kind">${esc(i.kind)}</span> ` : ''}${esc(i.q)}</div>
            <div class="faq-a">${esc(i.a)}</div>
            ${i.image ? `<img src="${i.image}" data-zoom="${i.image}" alt="Image for this entry" loading="lazy">` : ''}
            ${i.ops && i.ops.length ? `<div class="small muted">Operators: ${opLinks(i.ops)}</div>` : ''}
          </div>`).join(''), q || showNew || faqFilter.section !== 'all') : '';
      }).join('');
      $('#fcount').textContent = `${n} entr${n === 1 ? 'y' : 'ies'}`;
      $('#flist').innerHTML = html || '<div class="empty">Nothing matches.</div>';
    };
    $('#fq').addEventListener('input', e => { faqFilter.q = e.target.value; draw(); });
    $$('[data-src]').forEach(b => b.addEventListener('click', () => { faqFilter.src = b.dataset.src; $$('[data-src]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawChips(); draw(); }));
    drawChips();
    draw();
  };

  // Timer
  views.timer = () => { S.timer.mount(app); };

  // Box index
  const boxOps = id => S.operators.filter(o => o.box === id).sort((a, b) => a.side.localeCompare(b.side) || a.name.localeCompare(b.name) || vOrder(a) - vOrder(b));
  const boxMaps = id => S.maps.filter(m => m.pack === id);
  function boxCounts(b) {
    const ops = boxOps(b.id), maps = boxMaps(b.id);
    const parts = [];
    const std = ops.filter(o => o.variant === 'standard').length, alt = ops.filter(o => o.variant === 'alternate').length, rec = ops.filter(o => o.variant === 'recruit').length;
    if (std) parts.push(`${std} operators`);
    if (alt) parts.push(`${alt} alternate${alt === 1 ? '' : 's'}`);
    if (rec) parts.push(`${rec} recruits`);
    if (maps.length) parts.push(`${maps.length} map${maps.length === 1 ? '' : 's'}`);
    return parts.join(' · ');
  }
  function boxThumb(b) {
    if (b.image) return `assets/boxes/${b.image}-thumb.jpg`;
    const m = boxMaps(b.id)[0];
    return m ? `assets/maps/preview/${m.image}.jpg` : 'assets/icon.svg';
  }
  views.boxes = () => {
    const group = (title, ids) => `<h2>${esc(title)}</h2><div class="grid wide">${S.boxes.filter(b => ids.includes(b.id)).map(b => `
      <a class="card" href="#/box/${b.id}">
        <img class="thumb" style="aspect-ratio:4/3;object-position:center top" loading="lazy" src="${boxThumb(b)}" alt="">
        <div class="body">
          <div class="title"><span>${esc(b.name)}</span><span class="tag">${esc(b.short)}</span></div>
          <div class="small muted">${esc(boxCounts(b) || 'No boards on the site yet')}</div>
          ${b.family ? `<div class="small">Part of ${esc(b.family)}</div>` : ''}
        </div>
      </a>`).join('')}</div>`;
    app.innerHTML = `
      <h1>What's in each box</h1>
      <p class="lead">Every box and expansion, with its contents sheet and links to the operators and maps inside.</p>
      ${group('Core and operator expansions', ['core', 'y1', 'y2', 'y3', 'y4', 'y5', 'ss', 'zero'])}
      ${group('Map packs', ['mp1', 'mp2', 'mp3', 'td', 'fan'])}`;
  };
  views.box = id => {
    const b = boxById[id];
    if (!b) return notFound();
    const ops = boxOps(id), maps = boxMaps(id);
    const opCard = o => `<a class="card ${o.side === 'attacker' ? 'att' : 'def'}" href="#/operator/${o.id}">
        <img class="thumb" loading="lazy" src="assets/operators/thumbs/${o.file}.jpg" alt="">
        <div class="body"><div class="title"><span>${esc(opTitle(o))}</span></div><div class="small muted">${esc(o.side)}</div></div></a>`;
    const att = ops.filter(o => o.side === 'attacker'), def = ops.filter(o => o.side === 'defender');
    const others = S.boxes.filter(x => x.family && x.family === b.family && x.id !== b.id);
    app.innerHTML = `
      <p class="small"><a href="#/boxes">&larr; All boxes</a></p>
      <div class="op-head"><h1>${esc(b.name)}</h1>${b.family ? `<span class="tag">${esc(b.family)}</span>` : ''}</div>
      <p class="lead">${esc(b.text || '')}</p>
      ${others.length ? `<p class="small">Also part of ${esc(b.family)}: ${others.map(x => `<a href="#/box/${x.id}">${esc(x.name)}</a>`).join(', ')}</p>` : ''}
      <div class="detail">
        <div>
          ${b.image ? `<img class="box-sheet" src="assets/boxes/${b.image}.jpg" data-zoom="assets/boxes/${b.image}.jpg" alt="Contents of ${esc(b.name)}"><p class="muted small">Contents sheet from the publisher. Tap to open full size.</p>` : ''}
          ${!b.image && maps.length ? maps.map(m => `<a href="#/map/${m.id}"><img class="board-img" style="margin-bottom:.6rem" src="assets/maps/preview/${m.image}.jpg" alt="${esc(m.name)}"></a>`).join('') : ''}
        </div>
        <div>
          ${att.length ? `<h2 style="margin-top:0;color:var(--att)">Attackers</h2><div class="grid">${att.map(opCard).join('')}</div>` : ''}
          ${def.length ? `<h2 style="color:var(--def)">Defenders</h2><div class="grid">${def.map(opCard).join('')}</div>` : ''}
          ${maps.length ? `<h2 ${att.length ? '' : 'style="margin-top:0"'}>Maps</h2><ul class="linklist">${maps.map(m => `<li><a href="#/map/${m.id}"><b>${esc(m.name)}</b></a><span class="small muted">${S.missions.filter(x => x.map === m.id).length} missions</span></li>`).join('')}</ul>` : ''}
          ${!ops.length && !maps.length ? '<p class="note">No operator board scans for this box on the site yet.</p>' : ''}
          ${(b.kind.includes('operators') || b.kind.includes('maps')) ? `<p style="margin-top:1rem"><button type="button" class="chip" data-own="${b.id}" aria-pressed="${S.store.owns(b.id)}">${S.store.owns(b.id) ? 'In my boxes' : 'Add to my boxes'}</button></p>` : ''}
        </div>
      </div>`;
    bindOwned(app, () => views.box(id));
  };

  // Maps
  views.maps = () => {
    const own = S.maps.filter(m => S.store.owns(m.pack));
    app.innerHTML = `
      <h1>Maps</h1>
      <div class="toolbar"><div class="chips">${ownedChips(['maps'])}</div></div>
      <div class="grid wide">${own.map(m => `
        <a class="card" href="#/map/${m.id}">
          <img class="thumb" style="aspect-ratio:1.5;object-position:center" loading="lazy" src="assets/maps/preview/${m.image}.jpg" alt="">
          <div class="body">
            <div class="title"><span>${esc(m.name)}</span><span class="tag">${esc(boxById[m.pack].short)}</span></div>
            <div class="muted small">${esc([m.city, m.country].filter(Boolean).join(', '))}</div>
            <div class="small">${S.missions.filter(x => x.map === m.id).length} missions${m.fan ? ' · fan-made' : ''}</div>
          </div>
        </a>`).join('') || '<div class="empty">No maps for the boxes you picked.</div>'}</div>`;
    bindOwned(app, views.maps);
  };

  views.map = id => {
    const m = mapById[id];
    if (!m) return notFound();
    const missions = S.missions.filter(x => x.map === m.id);
    const hasRooms = !!m.roomsImage;
    app.innerHTML = `
      <p class="small"><a href="#/maps">&larr; All maps</a></p>
      <div class="op-head"><h1>${esc(m.name)}</h1><span class="tag">${esc(boxById[m.pack].name)}</span>${m.fan ? '<span class="tag">Fan-made</span>' : ''}</div>
      ${m.city || m.country ? `<p class="muted">${esc([m.city, m.country].filter(Boolean).join(', '))}</p>` : ''}
      ${m.blurb ? `<p>${esc(m.blurb)}</p>` : ''}
      ${hasRooms ? `<div class="seg" role="group" aria-label="Map view" style="margin-bottom:.6rem"><button type="button" data-view="board" aria-pressed="true">Board</button><button type="button" data-view="rooms" aria-pressed="false">Room names</button></div>` : ''}
      <figure class="map-figure" style="margin:0">
        <img id="mapImg" src="assets/maps/${m.image}.jpg" data-zoom="assets/maps/${m.image}.jpg" alt="${esc(m.name)} board">
      </figure>
      <p class="muted small">Tap to open full size, then tap again to zoom in.${m.lowRes ? ' Only a low-resolution scan is available for this board.' : ''}${m.credit ? ' ' + esc(m.credit) : ''}</p>
      ${m.download ? `<p><a class="btn ghost small" href="${m.download}" download>Download ${esc(m.downloadLabel || 'file')}</a></p>` : ''}
      ${m.rooms && m.rooms.length ? `<h2>Rooms</h2><ul class="cols">${m.rooms.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${missions.length ? `<h2>Missions</h2>${missions.map(missionPanel).join('')}` : ''}
      <h2>Fan missions</h2>
      ${S.fan.published().filter(f => f.m.map === m.id).map(S.fan.panel).join('') || '<p class="muted">No fan missions for this map yet.</p>'}
      <p><a class="btn ghost small" href="#/newmission/${m.id}">Design a mission for ${esc(m.name)}</a></p>`;
    if (hasRooms) {
      $$('[data-view]').forEach(b => b.addEventListener('click', () => {
        const rooms = b.dataset.view === 'rooms';
        const src = rooms ? `assets/rooms/${m.roomsImage}.jpg` : `assets/maps/${m.image}.jpg`;
        $('#mapImg').src = src; $('#mapImg').dataset.zoom = src;
        $$('[data-view]').forEach(x => x.setAttribute('aria-pressed', x === b));
      }));
    }
  };

  function squadLinks(names) {
    return (names || []).map(n => {
      const o = S.operators.find(x => x.variant === 'standard' && x.name.toLowerCase() === n.toLowerCase());
      return o ? `<a href="#/operator/${o.id}">${esc(o.name)}</a>` : esc(n);
    }).join(', ');
  }
  function missionPanel(x) {
    const m = mapById[x.map], mode = modeById[x.mode];
    const comps = Object.entries(x.components || {});
    const ref = x.book ? `${esc(S.books[x.book] || x.book)}${x.page ? ', p. ' + x.page : ''}` : '';
    return `<div class="panel mission ${x.mode}" id="m-${x.id}">
      <h3>${S.icon(x.mode)}${esc(m ? m.name : x.map)}: ${esc(mode ? mode.name : x.mode)}${x.starter ? ' <span class="tag">Starter</span>' : ''}${x.fan ? ' <span class="tag">Fan-made</span>' : ''}</h3>
      ${x.summary ? `<p>${esc(x.summary)}</p>` : ''}
      ${comps.length ? `<div class="label small muted">Components set up in the environment</div><div class="components">${comps.map(([k, v]) => `<span>${v} &times; ${esc(k)}</span>`).join('')}</div>` : ''}
      ${x.squads ? `<p class="small"><b>Suggested squads:</b> attackers ${squadLinks(x.squads.attackers)}; defenders ${squadLinks(x.squads.defenders)}.</p>` : ''}
      ${x.suggested ? `<p class="small">The mission book also gives a suggested defender deployment (p. ${x.suggested.page})${x.suggested.squads ? ` for attackers ${squadLinks(x.suggested.squads.attackers)} against defenders ${squadLinks(x.suggested.squads.defenders)}` : ''}.</p>` : ''}
      ${x.modules && x.modules.length ? `<p class="small">Optional module: ${x.modules.map(esc).join(', ')}</p>` : ''}
      ${ref ? `<p class="small muted">Full setup and board diagram: ${ref}.</p>` : ''}
    </div>`;
  }

  // Missions
  const misFilter = { mode: 'all', src: 'all' };
  views.missions = () => {
    const modes = S.modes;
    app.innerHTML = `
      <h1>Missions</h1>
      <p class="lead">Each environment has a Bomb, Hostage and Control setup. These pages summarise each one. The mission book has the exact board placement. Fan missions are made by players with the <a href="#/designer">mission designer</a>.</p>
      <details class="panel mode-note" style="margin-bottom:.6rem"><summary><b>How the modes work</b></summary>${modes.map(md => `<p style="margin:.6rem 0 0">${S.icon(md.id)}<b>${esc(md.name)}.</b> ${esc(md.summary)}</p>`).join('')}</details>
      <div class="toolbar">
        <div class="chips" role="group" aria-label="Source">
          ${[['all', 'All missions'], ['official', 'Official'], ['fan', 'Fan']].map(([k, n]) => `<button type="button" class="chip" data-src="${k}" aria-pressed="${misFilter.src === k}">${n}</button>`).join('')}
        </div>
        <div class="chips">
          <button type="button" class="chip" data-mode="all" aria-pressed="${misFilter.mode === 'all'}">All modes</button>
          ${modes.map(md => `<button type="button" class="chip" data-mode="${md.id}" aria-pressed="${misFilter.mode === md.id}">${esc(md.name)}</button>`).join('')}
        </div>
        <div class="chips">${ownedChips(['maps'])}</div>
      </div>
      ${foldTools}
      <div id="mlist"></div>`;
    const draw = () => {
      const okMap = id => mapById[id] && S.store.owns(mapById[id].pack);
      const tag = '<span class="tag off">Official</span> ';
      const fits = (map, mode) => okMap(map) && (misFilter.mode === 'all' || mode === misFilter.mode);
      const off = misFilter.src === 'fan' ? [] : S.missions.filter(x => fits(x.map, x.mode));
      const fan = misFilter.src === 'official' ? [] : S.fan.published().filter(f => fits(f.m.map, f.m.mode));
      const officialPanel = x => missionPanel(x).replace('<h3>', `<h3>${misFilter.src === 'all' ? tag : ''}`);
      const html = S.maps.map(m => {
        const o = off.filter(x => x.map === m.id), f = fan.filter(x => x.m.map === m.id);
        if (!o.length && !f.length) return '';
        const n = o.length + f.length;
        const head = `<img class="fold-thumb" loading="lazy" src="assets/maps/preview/${m.image}.jpg" alt=""><span class="fold-title"><h2>${esc(m.name)}</h2><span class="small muted">${n} mission${n === 1 ? '' : 's'}${f.length ? `, ${f.length} fan-made` : ''}</span></span>`;
        const body = o.map(officialPanel).concat(f.map(S.fan.panel)).join('') + `<p class="small"><a href="#/map/${m.id}">${esc(m.name)} map and rooms</a></p>`;
        return fold('map-' + m.id, head, body);
      }).join('');
      $('#mlist').innerHTML = html || (misFilter.src === 'fan' ? '<div class="empty">No fan missions for this selection yet. <a href="#/fan-missions">See fan missions</a>.</div>' : '<div class="empty">No missions for this selection.</div>');
    };
    $$('[data-src]').forEach(b => b.addEventListener('click', () => { misFilter.src = b.dataset.src; $$('[data-src]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    $$('[data-mode]').forEach(b => b.addEventListener('click', () => { misFilter.mode = b.dataset.mode; $$('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    bindOwned(app, views.missions);
    draw();
  };

  // Randomiser
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function drawSquad(side, keep = []) {
    const pool = shuffle(visibleOps().filter(o => o.side === side));
    const out = keep.slice(), names = new Set(keep.map(baseName));
    for (const o of pool) {
      if (out.length >= 5) break;
      if (names.has(baseName(o))) continue;
      out.push(o); names.add(baseName(o));
    }
    return out;
  }
  let draw = null;
  views.randomiser = () => {
    const maps = S.maps.filter(m => S.store.owns(m.pack));
    const roll = () => {
      const map = shuffle(maps)[0];
      const ms = map ? S.missions.filter(x => x.map === map.id) : [];
      const mission = shuffle(ms)[0] || null;
      draw = { map, mission, att: drawSquad('attacker'), def: drawSquad('defender') };
    };
    if (!draw) roll();
    const slot = (o, side, i) => `<div class="slot">
        <img src="assets/operators/thumbs/${o.file}.jpg" alt="">
        <div class="grow"><a href="#/operator/${o.id}">${esc(opTitle(o))}</a><div class="muted small">${esc(o.roles.join(', ') || o.gadget.name || '')}</div></div>
        <button class="btn ghost small" type="button" data-reroll="${side}" data-i="${i}" aria-label="Redraw ${esc(o.name)}">Redraw</button>
      </div>`;
    const d = draw;
    const mode = d.mission ? modeById[d.mission.mode] : null;
    app.innerHTML = `
      <h1>Match randomiser</h1>
      <p class="muted">Draws from the boxes you own. Never puts an operator and their alternate in the same squad.</p>
      <div class="toolbar">
        <button class="btn" type="button" id="rollAll">Draw everything</button>
        <button class="btn ghost" type="button" id="rollMap">New map</button>
        <button class="btn ghost" type="button" id="rollSquads">New squads</button>
      </div>
      <details class="filters panel" style="margin-bottom:.9rem"><summary>Boxes and options</summary>
        <div class="filter-group"><div class="label">Boxes</div><div class="chips">${ownedChips(['operators', 'maps'])}</div></div>
        <div class="filter-group"><div class="label">Include</div><div class="chips">
          <button type="button" class="chip" data-inc="includeAlternates" aria-pressed="${S.store.get('includeAlternates')}">Alternates</button>
          <button type="button" class="chip" data-inc="includeRecruits" aria-pressed="${S.store.get('includeRecruits')}">Recruits</button>
        </div></div>
      </details>
      <div class="draw-head">
        <div class="panel">${d.map ? `<img src="assets/maps/preview/${d.map.image}.jpg" alt=""><div><div class="muted small">Map</div><a class="big" href="#/map/${d.map.id}">${esc(d.map.name)}</a></div>` : '<div>No maps in your boxes</div>'}</div>
        <div class="panel"><div><div class="muted small">Mode</div><div class="big">${mode ? esc(mode.name) : '-'}</div>${d.mission ? `<a class="small" href="#/map/${d.map.id}">Mission setup</a>` : ''}</div></div>
      </div>
      <div class="squads">
        <div class="panel"><h2 style="margin-top:0;color:var(--att)">Attackers</h2>${d.att.map((o, i) => slot(o, 'attacker', i)).join('') || '<p class="muted">No attackers available.</p>'}${d.att.length && d.att.length < 5 ? '<p class="small muted">Not enough attackers in your boxes for a full squad.</p>' : ''}</div>
        <div class="panel"><h2 style="margin-top:0;color:var(--def)">Defenders</h2>${d.def.map((o, i) => slot(o, 'defender', i)).join('') || '<p class="muted">No defenders available.</p>'}${d.def.length && d.def.length < 5 ? '<p class="small muted">Not enough defenders in your boxes for a full squad.</p>' : ''}</div>
      </div>`;
    $('#rollAll').addEventListener('click', () => { roll(); views.randomiser(); });
    $('#rollMap').addEventListener('click', () => { const keep = draw; roll(); draw.att = keep.att; draw.def = keep.def; views.randomiser(); });
    $('#rollSquads').addEventListener('click', () => { draw.att = drawSquad('attacker'); draw.def = drawSquad('defender'); views.randomiser(); });
    $$('[data-reroll]').forEach(b => b.addEventListener('click', () => {
      const side = b.dataset.reroll, key = side === 'attacker' ? 'att' : 'def', i = +b.dataset.i;
      const old = draw[key][i];
      const others = draw[key].filter((_, j) => j !== i);
      const names = new Set([...others.map(baseName), baseName(old)]);
      const pick = shuffle(visibleOps().filter(o => o.side === side && !names.has(baseName(o))))[0];
      if (pick) { draw[key][i] = pick; views.randomiser(); }
      else b.textContent = 'None left';
    }));
    $$('[data-inc]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.inc; S.store.set(k, !S.store.get(k)); roll(); views.randomiser(); }));
    bindOwned(app, () => { roll(); views.randomiser(); });
  };

  // Printable fan cards
  let jspdfLoading = null;
  function loadJsPdf() {
    if (window.jspdf) return Promise.resolve();
    return jspdfLoading = jspdfLoading || new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/jspdf.umd.min.js'; s.onload = res; s.onerror = () => rej(new Error('Could not load the PDF library'));
      document.head.appendChild(s);
    });
  }
  const cardSel = { picked: null, backs: false };
  views.cards = () => {
    const opCards = S.operators.filter(o => o.card && S.store.owns(o.box));
    const extraAlts = S.cards.filter(c => c.kind === 'operator' && c.id.includes('-alt-') && !S.operators.some(o => o.card === c.id));
    const mapCards = S.cards.filter(c => c.kind === 'map');
    const other = S.cards.filter(c => c.kind === 'mode' || c.kind === 'role');
    const groups = [
      ['Attackers', opCards.filter(o => o.side === 'attacker').map(o => o.card)],
      ['Defenders', opCards.filter(o => o.side === 'defender').map(o => o.card)],
      ['Alternates without a board on this site', extraAlts.map(c => c.id)],
      ['Maps', mapCards.map(c => c.id)],
      ['Modes and roles', other.map(c => c.id)]
    ].filter(g => g[1].length);
    if (!cardSel.picked) cardSel.picked = new Set(groups.flatMap(g => g[1]));
    app.innerHTML = `
      <h1>Print draw cards</h1>
      <p class="lead">Fan-made cards for drawing operators, maps and modes at random. Print the A4 sheets at 100% (actual size) and cut along the crop marks. One cut separates two cards.</p>
      <div class="panel">
        <div class="toolbar" style="margin-top:0">
          <button class="btn" type="button" id="makePdf">Make PDF</button>
          <label class="chip" style="display:inline-flex;align-items:center;gap:.4rem"><input type="checkbox" id="backs" ${cardSel.backs ? 'checked' : ''}> Add backs for double-sided printing</label>
          <span class="count" id="pcount"></span>
        </div>
        <p class="muted small" id="pstatus">Cards are 63 x 85 mm, nine to a page. Operator cards follow your boxes on the home page. Backs are mirrored for long-edge flipping.</p>
      </div>
      ${groups.map(([title, ids], gi) => `
        <h2>${esc(title)} <button class="btn ghost small" type="button" data-all="${gi}">All</button> <button class="btn ghost small" type="button" data-none="${gi}">None</button></h2>
        <div class="card-pick" data-group="${gi}">${ids.map(id => `<label title="${esc(id)}"><input type="checkbox" value="${id}" ${cardSel.picked.has(id) ? 'checked' : ''}><img loading="lazy" src="assets/cards/${id}.jpg" alt="${esc(id)}"></label>`).join('')}</div>`).join('')}`;
    const visible = () => $$('.card-pick input').map(i => i.value);
    const count = () => {
      const n = visible().filter(id => cardSel.picked.has(id)).length;
      $('#pcount').textContent = `${n} cards, ${Math.ceil(n / 9)} page${Math.ceil(n / 9) === 1 ? '' : 's'}${cardSel.backs ? ' plus backs' : ''}`;
    };
    app.addEventListener('change', e => {
      if (e.target.matches('.card-pick input')) { e.target.checked ? cardSel.picked.add(e.target.value) : cardSel.picked.delete(e.target.value); count(); }
    });
    $('#backs').addEventListener('change', e => { cardSel.backs = e.target.checked; count(); });
    $$('[data-all],[data-none]').forEach(b => b.addEventListener('click', () => {
      const on = b.hasAttribute('data-all');
      const gi = b.dataset.all || b.dataset.none;
      $$(`[data-group="${gi}"] input`).forEach(i => { i.checked = on; on ? cardSel.picked.add(i.value) : cardSel.picked.delete(i.value); });
      count();
    }));
    $('#makePdf').addEventListener('click', async () => {
      const ids = visible().filter(id => cardSel.picked.has(id));
      if (!ids.length) { $('#pstatus').textContent = 'Pick at least one card.'; return; }
      const btn = $('#makePdf'); btn.disabled = true;
      try {
        $('#pstatus').textContent = 'Loading the PDF library...';
        await loadJsPdf();
        const doc = await S.print.buildPdf(ids, { backs: cardSel.backs, onProgress: (d, t) => { $('#pstatus').textContent = `Building: ${d} of ${t} cards`; } });
        doc.save('6siege-draw-cards.pdf');
        $('#pstatus').textContent = 'Done. Print at 100% (actual size), not "fit to page".';
      } catch (err) {
        $('#pstatus').textContent = 'Something went wrong: ' + err.message;
      } finally { btn.disabled = false; }
    });
    count();
  };

  // Tips
  views.tips = () => {
    const t = S.tips;
    const src = Object.fromEntries((t.sources || []).map(s => [s.id, s]));
    app.innerHTML = `
      <h1>Tips and strategy</h1>
      <p class="lead">Practical advice rewritten from Steamforged Games' crowdfunding updates. Follow the source links for the full articles.</p>
      ${foldTools}
      ${t.sections.map(s => fold('tips-' + s.id, `<h2>${esc(s.title)}</h2><span class="fold-count">${s.tips.length}</span>`, s.tips.map(tp => `<div class="tip"><h3>${esc(tp.title)}</h3><p>${esc(tp.text)}</p></div>`).join(''))).join('')}
      ${t.operatorNotes && t.operatorNotes.length ? fold('tips-operators', `<h2>Operator notes</h2><span class="fold-count">${t.operatorNotes.length}</span>`, `<ul class="linklist">${t.operatorNotes.map(n => {
        const o = S.operators.find(x => x.name.toLowerCase() === n.operator.toLowerCase() && x.variant === 'standard');
        return `<li><span>${o ? `<a href="#/operator/${o.id}"><b>${esc(n.operator)}</b></a>` : `<b>${esc(n.operator)}</b>`}: ${esc(n.text)}</span></li>`;
      }).join('')}</ul>`) : ''}
      <h2>Sources</h2>
      <ul class="linklist">${(t.sources || []).map(s => `<li><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.title)}</a><span class="muted small">${esc(s.publisher || '')}</span></li>`).join('')}</ul>`;
  };

  // Resources
  views.resources = () => {
    const r = S.resources;
    const item = x => `<li><span><b>${esc(x.title)}</b>${x.by ? ` <span class="muted small">by ${esc(x.by)}</span>` : ''}<br><span class="small muted">${esc(x.text)}</span>${x.source ? `<br><a class="small" href="${esc(x.source)}" target="_blank" rel="noopener">Original on BoardGameGeek</a>` : ''}</span>${x.file ? `<a class="btn ghost small" href="${x.file}" download>Download PDF</a>` : `<a class="btn ghost small" href="${esc(x.url)}" target="_blank" rel="noopener">Open</a>`}</li>`;
    app.innerHTML = `
      <h1>Resources</h1>
      <h2>Community files</h2>
      <p class="muted small">Made by players and shared on Discord, BoardGameGeek and elsewhere. Hosted here so they are easy to find.</p>
      <div class="panel"><ul class="linklist">${r.fan.map(item).join('')}</ul></div>
      <h2>Official books</h2>
      <p class="muted small">Not hosted here. They come in the boxes, and the publisher handles digital copies. Page references on this site point to these books.</p>
      <div class="panel"><ul class="linklist">${r.books.map(b => `<li><span><b>${esc(b.title)}</b><br><span class="small muted">${esc(b.text)}</span></span><span class="tag">${esc(b.code)}</span></li>`).join('')}</ul></div>
      <h2>Links</h2>
      <div class="panel"><ul class="linklist">${r.links.map(item).join('')}</ul></div>`;
  };

  views.about = () => {
    app.innerHTML = `
      <h1>About</h1>
      <div class="panel">
        <p>This is a fan project. It gathers what the 6: Siege community has scattered across BoardGameGeek, Discord and crowdfunding pages into one place that works on a phone at the table.</p>
        <p>6: Siege - The Board Game was designed by Carlos Gomez Quintana, first published by Mythic Games and now published by Steamforged Games under licence from Ubisoft. Tom Clancy's Rainbow Six Siege is a trademark of Ubisoft. This site is not affiliated with or endorsed by any of them. Operator board art and map art belong to their owners.</p>
        <p>Community files are credited on the Resources page. The fan-made draw cards and fan maps belong to their creators.</p>
        <p>Your box selection and settings are saved in your browser only.</p>
        <p>Spotted a mistake or want your work credited differently? Email <a href="mailto:skirmishgames.app@gmail.com">skirmishgames.app@gmail.com</a>.</p>
        <p class="muted small">Part of <a href="https://skirmishgames.app">skirmishgames.app</a>.</p>
      </div>
      <h2>Support this site</h2>
      <div class="panel">
        <p>Everything here is free, with no ads and no accounts. If it saves you time at the table and you want to chip in toward hosting and the hours that go into it, you can buy me a coffee. It is optional, and it does not unlock anything.</p>
        <p><a class="btn" href="https://buymeacoffee.com/skirmishgames" target="_blank" rel="noopener">Buy me a coffee</a></p>
      </div>`;
  };

  function notFound() {
    app.innerHTML = '<div class="empty"><h1>Not found</h1><p><a href="#/">Back to the start</a></p></div>';
  }

  S.solo.install({ views, app, esc, $, $$, opById, baseName, opTitle, die, visibleOps });
  S.fan.install({ views, app, esc, $, $$, mapById, modeById, boxById, opById, squadLinks, loadJsPdf, notFound });

  // ---------- Router ----------
  function route() {
    const [, name = '', arg] = (location.hash || '#/').split('/');
    const key = name || 'home';
    $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === key || (key === 'operator' && a.dataset.nav === 'operators') || (key === 'map' && a.dataset.nav === 'maps') || (key === 'box' && a.dataset.nav === 'boxes') || (['fan', 'shared', 'designer', 'newmission', 'preview', 'submit'].includes(key) && a.dataset.nav === 'fan-missions')));
    nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false');
    if (key !== 'timer' && S.timer) S.timer.unmount();
    (views[key] || notFound)(arg && decodeURIComponent(arg));
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
