// Fan missions: mission designer, missions saved in the browser, share links,
// the reviewed fan missions list, the submit page and the playtest feedback email.
(function () {
  const S = window.SIEGE;
  const EMAIL = 'skirmishgames.app@gmail.com';
  const SITE = 'https://6siege.skirmishgames.app/';
  const KEY = 'siege-missions-v1';
  const AUTHOR_KEY = 'siege-author-v1';
  const PLAYTESTS_NEEDED = 3;
  // Fixed words in every email so they can be filtered in a mail app. Do not change them.
  const SUBJECT_SUBMIT = '6Siege fan mission submission';
  const SUBJECT_PLAYTEST = '6Siege fan mission playtest';
  const KEY_SUBMIT = 'Filter key: 6siege-fan-mission-submission';
  const KEY_PLAYTEST = 'Filter key: 6siege-fan-mission-playtest';

  const MODES = S.modes.map(m => ({ id: m.id, name: m.name })).concat([{ id: 'custom', name: 'Custom' }]);
  const modeName = id => (MODES.find(m => m.id === id) || { name: id }).name;
  const STATUS = {
    untested: { label: 'Needs playtest', note: `Fewer than ${PLAYTESTS_NEEDED} playtests so far. Rules may change after feedback.` },
    playtested: { label: 'Playtested', note: `Played at least ${PLAYTESTS_NEEDED} times and adjusted after feedback.` }
  };
  const TYPES = {
    bomb: { name: 'Bomb', glyph: 'B', color: '#d8302f' },
    hostage: { name: 'Possible hostage room', glyph: 'H', color: '#c99a06' },
    control: { name: 'Control token', glyph: '1', color: '#15803d' },
    entry: { name: 'Attacker entry point', glyph: 'E', color: '#2a74c9' },
    defend: { name: 'Defender setup room', glyph: 'D', color: '#d9681f' },
    camera: { name: 'Camera', glyph: 'C', color: '#475569' },
    wire: { name: 'Barbed wire', glyph: 'W', color: '#78716c' },
    fort: { name: 'Fortified entryway', glyph: 'F', color: '#7c3aed' },
    note: { name: 'Note', glyph: '1', color: '#111827' }
  };
  const TYPE_ORDER = ['bomb', 'hostage', 'control', 'entry', 'defend', 'camera', 'wire', 'fort', 'note'];
  // Component names in the order the official missions use them.
  const COMPONENTS = [];
  S.missions.forEach(x => Object.keys(x.components || {}).forEach(k => { if (!COMPONENTS.includes(k)) COMPONENTS.push(k); }));
  const MODULES = ['Forward Planning'];
  const LIMITS = { title: 80, author: 60, briefing: 1200, objective: 600, winAtt: 400, winDef: 400, rules: 2000, testFocus: 1000 };

  let C; // helpers from app.js
  const esc = s => C.esc(s);

  // ---------- Storage ----------
  function loadAll() { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function saveAll(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  function getMine(id) { return loadAll().find(m => m.id === id); }
  function putMine(m) { const l = loadAll(); const i = l.findIndex(x => x.id === m.id); m.updated = Date.now(); if (i < 0) l.unshift(m); else l[i] = m; return saveAll(l); }
  function delMine(id) { saveAll(loadAll().filter(m => m.id !== id)); }
  function lastAuthor() { try { return localStorage.getItem(AUTHOR_KEY) || ''; } catch (e) { return ''; } }
  function setAuthor(a) { try { localStorage.setItem(AUTHOR_KEY, a); } catch (e) { /* ignore */ } }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function blank(mapId) {
    return { id: uid(), v: 1, title: '', author: lastAuthor(), map: mapId, mode: 'bomb', rounds: 5, squad: 5, briefing: '', objective: '', winAtt: '', winDef: '', rules: '', squads: { attackers: '', defenders: '' }, modules: [], components: {}, markers: [], testFocus: '', created: Date.now(), updated: Date.now() };
  }

  // Imported and shared missions are untrusted: keep only known fields, within limits.
  function clean(r, keepId) {
    if (!r || typeof r !== 'object') throw new Error('This is not a 6: Siege mission.');
    if (!C.mapById[r.map]) throw new Error('The mission uses a map this site does not have.');
    const str = (v, n) => String(v == null ? '' : v).replace(/\r/g, '').slice(0, n);
    const int = (v, lo, hi, d) => { const n = parseInt(v, 10); return isNaN(n) ? d : Math.min(hi, Math.max(lo, n)); };
    const m = blank(r.map);
    if (keepId && typeof r.id === 'string' && /^[a-z0-9-]{4,40}$/.test(r.id)) m.id = r.id;
    Object.keys(LIMITS).forEach(k => { m[k] = str(r[k], LIMITS[k]); });
    m.mode = MODES.some(x => x.id === r.mode) ? r.mode : 'custom';
    m.rounds = int(r.rounds, 3, 8, 5);
    m.squad = int(r.squad, 3, 5, 5);
    const sq = r.squads || {};
    m.squads = { attackers: str(sq.attackers, 200), defenders: str(sq.defenders, 200) };
    m.modules = (Array.isArray(r.modules) ? r.modules : []).filter(x => MODULES.includes(x));
    m.components = {};
    Object.entries(r.components || {}).forEach(([k, v]) => { if (COMPONENTS.includes(k)) { const n = int(v, 0, 30, 0); if (n) m.components[k] = n; } });
    m.markers = (Array.isArray(r.markers) ? r.markers : []).filter(k => k && TYPES[k.t]).slice(0, 80).map(k => {
      const o = { t: k.t, x: int(k.x, 0, 1000, 500), y: int(k.y, 0, 1000, 500) };
      if (k.t === 'control') o.v = int(k.v, 1, 5, 1);
      const room = str(k.room, 60); if (room) o.room = room;
      const txt = str(k.txt, 200); if (txt) o.txt = txt;
      return o;
    });
    return m;
  }
  const packable = m => { const o = Object.assign({}, m); ['id', 'created', 'updated', 'testFocus'].forEach(k => delete o[k]); return o; };

  // ---------- Share links ----------
  const b64u = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = str => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(s, c => c.charCodeAt(0)); };
  async function encode(m) {
    const bytes = new TextEncoder().encode(JSON.stringify(packable(m)));
    if (window.CompressionStream) {
      const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
      return 'z' + b64u(new Uint8Array(buf));
    }
    return 'j' + b64u(bytes);
  }
  async function decode(code) {
    code = String(code || '').trim();
    const at = code.indexOf('#/shared/');
    if (at >= 0) code = code.slice(at + 9);
    code = code.replace(/[^A-Za-z0-9_-]/g, '');
    if (!/^[zj]/.test(code)) throw new Error('That does not look like a mission link.');
    let bytes = unb64u(code.slice(1));
    if (code[0] === 'z') {
      if (!window.DecompressionStream) throw new Error('This browser cannot open compressed mission links. Try a current Chrome, Edge, Firefox or Safari.');
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    }
    return clean(JSON.parse(new TextDecoder().decode(bytes)));
  }
  const pageBase = () => location.href.split('#')[0];
  async function shareUrl(m) { return pageBase() + '#/shared/' + await encode(m); }
  const slug = s => (String(s || 'mission').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mission').slice(0, 50);
  function downloadJson(m) {
    const blob = new Blob([JSON.stringify(Object.assign({ format: '6siege-mission', version: 1 }, packable(m)), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = slug(m.title) + '.6siege.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function copyText(text, btn) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { /* fall back below */ }
    if (btn) { const t = btn.textContent; btn.textContent = ok ? 'Copied' : 'Copy failed: select the text instead'; setTimeout(() => { btn.textContent = t; }, 1800); }
    return ok;
  }

  // ---------- Published fan missions ----------
  let published = null;
  function publishedList() {
    if (published) return published;
    published = (S.fanMissions || []).map(f => {
      try {
        const logged = (Array.isArray(f.playtests) ? f.playtests : []).filter(p => p && typeof p === 'object');
        return { id: f.id, version: String(f.version || '1'), playtests: logged, status: logged.length >= PLAYTESTS_NEEDED ? 'playtested' : 'untested', added: f.added || '', designNote: String(f.designNote || ''),
          testNotes: (f.testNotes || []).map(String), changes: (f.changes || []).map(String), m: clean(f.mission) };
      } catch (e) { return null; }
    }).filter(Boolean);
    return published;
  }
  const byId = id => publishedList().find(f => f.id === id);

  // ---------- Markers and board ----------
  function glyphs(m) {
    let bomb = 0, note = 0;
    return m.markers.map(k => k.t === 'bomb' ? String.fromCharCode(65 + bomb++) : k.t === 'note' ? String(++note) : k.t === 'control' ? String(k.v || 1) : TYPES[k.t].glyph);
  }
  function markerLabel(k, g) {
    const t = TYPES[k.t];
    const name = k.t === 'bomb' ? `Bomb ${g}` : k.t === 'control' ? `Control token worth ${g}` : k.t === 'note' ? `Note ${g}` : t.name;
    return name + (k.room ? `, ${k.room}` : '');
  }
  const boardImg = m => `assets/maps/${C.mapById[m.map].image}.jpg`;
  function boardHtml(m, sel) {
    const g = glyphs(m);
    return `<div class="fm-tools-zoom seg" role="group" aria-label="Zoom">${[1, 2, 3].map(z => `<button type="button" data-zoom-level="${z}" aria-pressed="${z === 1}">${z}x</button>`).join('')}</div>
      <div class="fm-scroll"><div class="fm-board" style="width:100%">
        <img src="${boardImg(m)}" alt="${esc(C.mapById[m.map].name)} board" draggable="false">
        <div class="fm-layer">${m.markers.map((k, i) => `<button type="button" class="fm-mk${i === sel ? ' sel' : ''}" data-mk="${i}" style="left:${k.x / 10}%;top:${k.y / 10}%;background:${TYPES[k.t].color}" aria-label="${esc(markerLabel(k, g[i]))}" title="${esc(markerLabel(k, g[i]) + (k.txt ? ': ' + k.txt : ''))}">${esc(g[i])}</button>`).join('')}</div>
      </div></div>`;
  }
  function bindZoom(root) {
    C.$$('[data-zoom-level]', root).forEach(b => b.addEventListener('click', () => {
      C.$('.fm-board', root).style.width = (b.dataset.zoomLevel * 100) + '%';
      C.$$('[data-zoom-level]', root).forEach(x => x.setAttribute('aria-pressed', x === b));
    }));
  }
  function legendHtml(m) {
    if (!m.markers.length) return '';
    const g = glyphs(m);
    const rows = TYPE_ORDER.flatMap(t => m.markers.map((k, i) => ({ k, i })).filter(x => x.k.t === t));
    return `<ul class="fm-legend">${rows.map(({ k, i }) => `<li><span class="fm-dot" style="background:${TYPES[k.t].color}">${esc(g[i])}</span><span>${esc(markerLabel(k, g[i]))}${k.txt ? `<br><span class="small muted">${esc(k.txt)}</span>` : ''}</span></li>`).join('')}</ul>`;
  }

  // ---------- Mission sheet (shared, published, preview) ----------
  const para = t => esc(t).replace(/\n/g, '<br>');
  function sheetHtml(m, extra) {
    const map = C.mapById[m.map], mode = C.modeById[m.mode];
    const comps = Object.entries(m.components);
    return `<div class="op-head"><h1>${esc(m.title || 'Untitled mission')}</h1></div>
      <p class="fm-tags"><span class="tag fan">Fan</span> ${extra && extra.tags || ''}<span class="tag">${esc(modeName(m.mode))}</span></p>
      <p class="muted">${m.author ? `By ${esc(m.author)}. ` : ''}Map: <a href="#/map/${map.id}">${esc(map.name)}</a> (${esc(C.boxById[map.pack].short)}). ${m.squad} against ${m.squad}, ${m.rounds} rounds.</p>
      ${extra && extra.banner || ''}
      ${m.briefing ? `<div class="panel"><h2 class="h-flat">Briefing</h2><p>${para(m.briefing)}</p></div>` : ''}
      <div class="panel mission ${m.mode === 'custom' ? 'training' : m.mode}">
        <h2 class="h-flat">Objective</h2>
        ${m.mode === 'custom' ? `${m.objective ? `<p>${para(m.objective)}</p>` : ''}${m.winAtt ? `<p><b>Attackers win</b> ${para(m.winAtt)}</p>` : ''}${m.winDef ? `<p><b>Defenders win</b> ${para(m.winDef)}</p>` : ''}`
          : `<p>Standard ${esc(mode.name)} rules from the mission guide (${esc(S.books[mode.book] || mode.book)}, p. ${mode.page}).</p><p class="small muted">${esc(mode.summary)}</p>`}
        ${m.rounds !== 5 ? `<p class="small"><b>Rounds:</b> ${m.rounds} instead of 5.</p>` : ''}
        ${m.squad !== 5 ? `<p class="small"><b>Squads:</b> ${m.squad} operators each instead of 5.</p>` : ''}
        ${m.modules.length ? `<p class="small">Module: ${m.modules.map(esc).join(', ')}</p>` : ''}
      </div>
      <div class="panel fm-sheet-board">${boardHtml(m, -1)}${legendHtml(m)}</div>
      ${comps.length ? `<div class="panel"><h2 class="h-flat">Components set up in the environment</h2><div class="components">${comps.map(([k, v]) => `<span>${v} &times; ${esc(k)}</span>`).join('')}</div></div>` : ''}
      ${m.rules ? `<div class="panel"><h2 class="h-flat">Special rules</h2><p>${para(m.rules)}</p></div>` : ''}
      ${m.squads.attackers || m.squads.defenders ? `<div class="panel"><h2 class="h-flat">Suggested squads</h2>${m.squads.attackers ? `<p><b>Attackers:</b> ${C.squadLinks(m.squads.attackers.split(',').map(s => s.trim()).filter(Boolean))}</p>` : ''}${m.squads.defenders ? `<p><b>Defenders:</b> ${C.squadLinks(m.squads.defenders.split(',').map(s => s.trim()).filter(Boolean))}</p>` : ''}</div>` : ''}`;
  }

  // ---------- PDF mission sheet ----------
  function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not load the map image.')); i.src = src; }); }
  async function boardCanvas(m) {
    const img = await loadImage(boardImg(m));
    const W = 1800, H = Math.round(W * img.naturalHeight / img.naturalWidth);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, W, H);
    const g = glyphs(m), r = Math.round(W * 0.016);
    m.markers.forEach((k, i) => {
      const px = k.x / 1000 * W, py = k.y / 1000 * H;
      x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fillStyle = TYPES[k.t].color; x.fill();
      x.lineWidth = r * 0.22; x.strokeStyle = '#fff'; x.stroke();
      x.fillStyle = '#fff'; x.font = `bold ${Math.round(r * 1.15)}px Helvetica, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(g[i], px, py + r * 0.06);
    });
    return c;
  }
  async function pdf(m, meta, tests) {
    await C.loadJsPdf();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const M = 12, PW = 210, PH = 297, TW = PW - 2 * M;
    let y = M;
    const need = h => { if (y + h > PH - M - 6) { doc.addPage(); y = M; } };
    const text = (t, size, style) => {
      doc.setFont('helvetica', style || 'normal'); doc.setFontSize(size);
      doc.splitTextToSize(String(t), TW).forEach(line => { need(size * 0.45); doc.text(line, M, y + size * 0.35); y += size * 0.45; });
    };
    const head = t => { y += 2; need(12); text(t, 11, 'bold'); y += 0.5; };
    const map = C.mapById[m.map];
    text(m.title || 'Untitled mission', 18, 'bold');
    text(`Fan mission${m.author ? ' by ' + m.author : ''}. ${map.name}, ${modeName(m.mode)}. ${m.squad} against ${m.squad}, ${m.rounds} rounds.${meta ? ' ' + meta : ''}`, 9.5);
    y += 2;
    const c = await boardCanvas(m);
    let w = TW, h = TW * c.height / c.width;
    if (h > 165) { h = 165; w = h * c.width / c.height; }
    need(h);
    doc.addImage(c.toDataURL('image/jpeg', 0.82), 'JPEG', M + (TW - w) / 2, y, w, h);
    y += h + 3;
    if (m.markers.length) {
      head('Board key');
      const g = glyphs(m);
      TYPE_ORDER.forEach(t => m.markers.forEach((k, i) => { if (k.t === t) text(`${g[i]}  ${markerLabel(k, g[i])}${k.txt ? ': ' + k.txt : ''}`, 9.5); }));
    }
    if (m.briefing) { head('Briefing'); text(m.briefing, 9.5); }
    head('Objective');
    if (m.mode === 'custom') {
      if (m.objective) text(m.objective, 9.5);
      if (m.winAtt) text('Attackers win ' + m.winAtt, 9.5);
      if (m.winDef) text('Defenders win ' + m.winDef, 9.5);
    } else {
      const md = C.modeById[m.mode];
      text(`Standard ${md.name} rules from the mission guide (${S.books[md.book] || md.book}, p. ${md.page}).`, 9.5);
    }
    if (m.modules.length) text('Module: ' + m.modules.join(', '), 9.5);
    const comps = Object.entries(m.components);
    if (comps.length) { head('Components set up in the environment'); text(comps.map(([k, v]) => `${v} x ${k}`).join(', '), 9.5); }
    if (m.rules) { head('Special rules'); text(m.rules, 9.5); }
    if (m.squads.attackers || m.squads.defenders) { head('Suggested squads'); if (m.squads.attackers) text('Attackers: ' + m.squads.attackers, 9.5); if (m.squads.defenders) text('Defenders: ' + m.squads.defenders, 9.5); }
    if (tests && tests.length) { head('What to test'); tests.forEach((t, i) => text(`${i + 1}. ${t}`, 9.5)); }
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(110);
      doc.text('Fan-made mission from 6siege.skirmishgames.app. Not official.', M, PH - 7);
      doc.text(`${p} / ${pages}`, PW - M, PH - 7, { align: 'right' });
      doc.setTextColor(0);
    }
    doc.save(slug(m.title) + '.pdf');
  }
  function bindPdf(btn, m, meta, tests) {
    btn.addEventListener('click', async () => {
      const t = btn.textContent; btn.disabled = true; btn.textContent = 'Making PDF';
      try { await pdf(m, meta, tests); } catch (e) { alert(e.message); }
      btn.disabled = false; btn.textContent = t;
    });
  }

  // ---------- Checks ----------
  function checks(m) {
    const n = t => m.markers.filter(k => k.t === t).length;
    const out = [];
    if (!m.title.trim()) out.push('Give the mission a title.');
    if (!m.briefing.trim()) out.push('Add a short briefing so players know what the mission is about.');
    if (m.mode === 'bomb' && n('bomb') !== 2) out.push(`Bomb missions use 2 bombs. The board has ${n('bomb')}.`);
    if (m.mode === 'hostage' && n('hostage') < 1) out.push('Mark at least one possible hostage room.');
    if (m.mode === 'control' && n('control') < 1) out.push('Place at least one control token.');
    if (m.mode === 'custom') {
      if (!m.objective.trim()) out.push('Describe the objective for the custom mode.');
      if (!m.winAtt.trim() || !m.winDef.trim()) out.push('Say how each side wins.');
    }
    if (!m.author.trim()) out.push('Add your name so the mission can be credited.');
    return out;
  }

  // ---------- Feedback email ----------
  function feedbackHref(f) {
    const m = f.m;
    const body = [
      KEY_PLAYTEST, '',
      `Mission: ${m.title} v${f.version} (id ${f.id})`,
      `Map and mode: ${C.mapById[m.map].name}, ${modeName(m.mode)}`,
      '',
      'Squad size played:',
      'Attacker squad:',
      'Defender squad:',
      'Rounds played:',
      'Winner and how:',
      'Playing time:',
      'Was the setup clear? What was missing:',
      'Balance (favoured attackers, favoured defenders or even):',
      '',
      ...f.testNotes.map((t, k) => `${k + 1}. ${t}\nAnswer:\n`),
      'Anything else:',
      ''
    ].join('\n');
    return `mailto:${EMAIL}?subject=${encodeURIComponent(`${SUBJECT_PLAYTEST}: ${m.title} v${f.version}`)}&body=${encodeURIComponent(body)}`;
  }

  // ---------- Playtest blocks, as on the Under Our Sun Stories page ----------
  function testBlocks(f, openTests) {
    const n = f.playtests.length;
    return `${f.status === 'untested' && f.testNotes.length ? `<details class="focus"${openTests ? ' open' : ''}><summary>What to test (${f.testNotes.length})</summary><ol>${f.testNotes.map(t => `<li>${esc(t)}</li>`).join('')}</ol></details>` : ''}
      ${f.changes.length ? `<details class="focus"><summary>Changes (${f.changes.length})</summary><ul>${f.changes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}
      <p class="small muted">${n >= PLAYTESTS_NEEDED ? `Playtested ${n} times.` : `Playtests: ${n} of ${PLAYTESTS_NEEDED}. It counts as playtested after ${PLAYTESTS_NEEDED}.`}</p>`;
  }

  // ---------- Panel used on lists, map pages and the Missions page ----------
  function panel(f) {
    const m = f.m, st = STATUS[f.status], map = C.mapById[m.map];
    return `<div class="panel mission ${m.mode === 'custom' ? 'training' : m.mode}" id="fan-${esc(f.id)}">
      <h3><a href="#/fan/${esc(f.id)}" style="color:inherit">${esc(m.title)}</a></h3>
      <p class="fm-tags"><span class="tag fan">Fan</span> <span class="tag st-${f.status}" title="${esc(st.note)}">${esc(st.label)}</span> <span class="tag">${esc(modeName(m.mode))}</span></p>
      <p class="small muted">${esc(map.name)}. By ${esc(m.author || 'unknown')}. Version ${esc(f.version)}.</p>
      ${m.briefing ? `<p>${esc(m.briefing.length > 220 ? m.briefing.slice(0, 217).replace(/\s+\S*$/, '') + '...' : m.briefing)}</p>` : ''}
      ${testBlocks(f)}
      <p><a class="btn small" href="#/fan/${esc(f.id)}">Open mission</a> <a class="btn ghost small" href="${feedbackHref(f)}">Send playtest feedback</a></p>
    </div>`;
  }

  // ---------- Views ----------
  const fmFilter = { q: '', map: 'all', mode: 'all', status: 'all' };
  function vFanMissions() {
    const list = publishedList();
    const mine = loadAll().length;
    const usedMaps = S.maps.filter(mp => list.some(f => f.m.map === mp.id));
    C.app.innerHTML = `
      <h1>Fan missions</h1>
      <p class="lead">Missions made by players with the mission designer on this site, on the official and fan maps. Each one is reviewed before it goes up. A mission is marked <b>Playtested</b> after ${PLAYTESTS_NEEDED} playtests. Until then it shows <b>Needs playtest</b> with a list of what to test: play it, then send feedback so it can be tuned.</p>
      <p><a class="btn" href="#/designer">Mission designer</a> <a class="btn ghost" href="#/submit">Submit a mission</a>${mine ? ` <span class="small muted">You have ${mine} mission${mine === 1 ? '' : 's'} saved in this browser.</span>` : ''}</p>
      <div class="toolbar">
        <input class="search" type="search" id="fmq" placeholder="Search fan missions" value="${esc(fmFilter.q)}" aria-label="Search fan missions">
        <select id="fmmap" class="fm-select" aria-label="Map"><option value="all">All maps</option>${usedMaps.map(mp => `<option value="${mp.id}" ${fmFilter.map === mp.id ? 'selected' : ''}>${esc(mp.name)}</option>`).join('')}</select>
      </div>
      <div class="chips" role="group" aria-label="Mode">${[{ id: 'all', name: 'All modes' }].concat(MODES).map(md => `<button type="button" class="chip" data-fmmode="${md.id}" aria-pressed="${fmFilter.mode === md.id}">${esc(md.name)}</button>`).join('')}</div>
      <div class="chips" role="group" aria-label="Status" style="margin-top:.4rem">${[['all', 'Any status']].concat(Object.entries(STATUS).map(([k, v]) => [k, v.label])).map(([k, n]) => `<button type="button" class="chip" data-fmst="${k}" aria-pressed="${fmFilter.status === k}">${esc(n)}</button>`).join('')}</div>
      <p class="count" id="fmcount"></p>
      <div id="fmlist"></div>`;
    const draw = () => {
      const q = fmFilter.q.trim().toLowerCase();
      const l = list.filter(f => (fmFilter.map === 'all' || f.m.map === fmFilter.map) && (fmFilter.mode === 'all' || f.m.mode === fmFilter.mode) && (fmFilter.status === 'all' || f.status === fmFilter.status)
        && (!q || [f.m.title, f.m.author, f.m.briefing, f.m.objective, C.mapById[f.m.map].name].join(' ').toLowerCase().includes(q)));
      C.$('#fmcount').textContent = `${l.length} of ${list.length} fan mission${list.length === 1 ? '' : 's'}`;
      C.$('#fmlist').innerHTML = l.length ? l.map(panel).join('') : list.length ? '<div class="empty">No fan missions match.</div>'
        : '<div class="empty"><p>No fan missions yet.</p><p>Design one in the <a href="#/designer">mission designer</a> and <a href="#/submit">submit it</a> to be the first.</p></div>';
    };
    C.$('#fmq').addEventListener('input', e => { fmFilter.q = e.target.value; draw(); });
    C.$('#fmmap').addEventListener('change', e => { fmFilter.map = e.target.value; draw(); });
    C.$$('[data-fmmode]').forEach(b => b.addEventListener('click', () => { fmFilter.mode = b.dataset.fmmode; C.$$('[data-fmmode]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    C.$$('[data-fmst]').forEach(b => b.addEventListener('click', () => { fmFilter.status = b.dataset.fmst; C.$$('[data-fmst]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); }));
    draw();
  }

  function saveCopy(m, from) {
    const copy = clean(m); copy.id = uid(); copy.created = copy.updated = Date.now();
    if (from) copy.testFocus = '';
    putMine(copy);
    return copy;
  }

  function vFan(id) {
    const f = byId(id);
    if (!f) return C.notFound();
    const st = STATUS[f.status];
    C.app.innerHTML = `<p class="small"><a href="#/fan-missions">&larr; Fan missions</a></p>
      ${sheetHtml(f.m, { tags: `<span class="tag st-${f.status}" title="${esc(st.note)}">${esc(st.label)}</span> ` })}
      <p class="small muted">Version ${esc(f.version)}${f.added ? `, added ${esc(f.added)}` : ''}.</p>
      ${f.designNote ? `<div class="panel"><h2 class="h-flat">Design note</h2><p>${para(f.designNote)}</p></div>` : ''}
      <div class="panel"><h2 class="h-flat">Playtesting</h2>
        <p class="fm-tags"><span class="tag st-${f.status}" title="${esc(st.note)}">${esc(st.label)}</span></p>
        ${testBlocks(f, true)}
        ${f.playtests.length ? `<h3>Playtest log</h3><ul class="fm-log">${f.playtests.map(p => `<li><b>${esc(p.date || '')}${p.version ? ', v' + esc(p.version) : ''}</b>: ${esc([p.players, p.result].filter(Boolean).join('. '))}${p.notes ? `<br><span class="small muted">${esc(p.notes)}</span>` : ''}</li>`).join('')}</ul>` : ''}
        <p><a class="btn small" href="${feedbackHref(f)}">Send playtest feedback</a></p>
      </div>
      <div class="fm-actions">
        <button type="button" class="btn" id="fmPdf">Mission sheet (PDF)</button>
        <a class="btn ghost" href="${feedbackHref(f)}">Send playtest feedback</a>
        <button type="button" class="btn ghost" id="fmCopyLink">Copy link</button>
        <button type="button" class="btn ghost" id="fmEdit">Copy to my missions</button>
      </div>`;
    bindZoom(C.app);
    bindPdf(C.$('#fmPdf'), f.m, `Version ${f.version}, ${st.label.toLowerCase()}.`, f.status === 'untested' ? f.testNotes : null);
    C.$('#fmCopyLink').addEventListener('click', e => copyText(pageBase() + '#/fan/' + f.id, e.currentTarget));
    C.$('#fmEdit').addEventListener('click', () => { const c = saveCopy(f.m, true); location.hash = '#/designer/' + c.id; });
  }

  async function vShared(code) {
    C.app.innerHTML = '<div class="empty">Opening the mission</div>';
    let m;
    try { m = await decode(code); } catch (e) {
      C.app.innerHTML = `<div class="empty"><h1>Could not open this mission</h1><p>${esc(e.message)}</p><p>The link may have been cut short when it was copied. Ask for the mission file instead and import it in the <a href="#/designer">mission designer</a>.</p></div>`;
      return;
    }
    C.app.innerHTML = `<p class="small"><a href="#/fan-missions">&larr; Fan missions</a></p>
      ${sheetHtml(m, { tags: '<span class="tag">Shared link</span> ', banner: '<p class="fm-note">This mission was opened from a share link. It has not been reviewed for the Fan missions page.</p>' })}
      <div class="fm-actions">
        <button type="button" class="btn" id="fmSave">Save to my missions</button>
        <button type="button" class="btn ghost" id="fmPdf">Mission sheet (PDF)</button>
      </div>`;
    bindZoom(C.app);
    bindPdf(C.$('#fmPdf'), m);
    C.$('#fmSave').addEventListener('click', () => { const c = saveCopy(m); location.hash = '#/designer/' + c.id; });
  }

  function vNewMission(mapId) {
    const m = blank(C.mapById[mapId] ? mapId : S.maps[0].id);
    putMine(m);
    location.replace('#/designer/' + m.id);
  }

  function vDesigner(id) {
    if (id) return editor(id);
    const mine = loadAll();
    const mapOpts = S.maps.map(mp => `<option value="${mp.id}">${esc(mp.name)} (${esc(C.boxById[mp.pack].short)})</option>`).join('');
    C.app.innerHTML = `
      <h1>Mission designer</h1>
      <p class="lead">Make your own Bomb, Hostage, Control or custom mission on any map. Missions are saved in this browser only, so download a file or copy the link to keep a backup.</p>
      <div class="panel">
        <h2 class="h-flat">New mission</h2>
        <div class="fm-row"><select id="fmNewMap" class="fm-select" aria-label="Map">${mapOpts}</select><button type="button" class="btn" id="fmNew">Start designing</button></div>
      </div>
      <div class="panel">
        <h2 class="h-flat">Import a mission</h2>
        <p class="small muted">Paste a mission link, or open a .6siege.json file.</p>
        <div class="fm-row"><input class="search" id="fmImportLink" placeholder="Paste a mission link" aria-label="Mission link"><button type="button" class="btn ghost" id="fmImportGo">Import link</button></div>
        <div class="fm-row" style="margin-top:.5rem"><label class="btn ghost small" for="fmImportFile">Open a file</label><input type="file" id="fmImportFile" accept=".json,application/json" hidden></div>
        <p class="small" id="fmImportMsg" role="status"></p>
      </div>
      <h2>Your missions</h2>
      <div id="fmMine">${mine.length ? mine.map(m => {
        const mp = C.mapById[m.map];
        return `<div class="panel mission ${m.mode === 'custom' ? 'training' : m.mode} fm-mine">
          <h3><a href="#/designer/${esc(m.id)}" style="color:inherit">${esc(m.title || 'Untitled mission')}</a></h3>
          <p class="small muted">${esc(mp ? mp.name : m.map)}, ${esc(modeName(m.mode))}. ${m.markers.length} marker${m.markers.length === 1 ? '' : 's'}. Last edited ${new Date(m.updated).toLocaleDateString('en-CA')}.</p>
          <p class="fm-actions"><a class="btn small" href="#/designer/${esc(m.id)}">Edit</a> <a class="btn ghost small" href="#/submit/${esc(m.id)}">Submit</a> <button type="button" class="btn ghost small" data-dup="${esc(m.id)}">Duplicate</button> <button type="button" class="btn ghost small" data-del="${esc(m.id)}">Delete</button></p>
        </div>`;
      }).join('') : '<div class="empty">No missions saved in this browser yet.</div>'}</div>`;
    C.$('#fmNew').addEventListener('click', () => { location.hash = '#/newmission/' + C.$('#fmNewMap').value; });
    const msg = t => { C.$('#fmImportMsg').textContent = t; };
    C.$('#fmImportGo').addEventListener('click', async () => {
      try { const m = await decode(C.$('#fmImportLink').value); putMine(m); location.hash = '#/designer/' + m.id; } catch (e) { msg(e.message); }
    });
    C.$('#fmImportFile').addEventListener('change', async e => {
      const file = e.target.files[0]; if (!file) return;
      try { const m = clean(JSON.parse(await file.text())); putMine(m); location.hash = '#/designer/' + m.id; } catch (err) { msg(err instanceof SyntaxError ? 'That file is not a mission file.' : err.message); }
    });
    C.$$('[data-dup]').forEach(b => b.addEventListener('click', () => { const m = getMine(b.dataset.dup); if (!m) return; const c = saveCopy(m); c.title = (m.title || 'Untitled mission') + ' (copy)'; c.testFocus = m.testFocus; putMine(c); vDesigner(); }));
    C.$$('[data-del]').forEach(b => b.addEventListener('click', () => {
      const m = getMine(b.dataset.del);
      if (m && confirm(`Delete "${m.title || 'Untitled mission'}" from this browser? This cannot be undone.`)) { delMine(m.id); vDesigner(); }
    }));
  }

  function editor(id) {
    const m = getMine(id);
    if (!m) return C.notFound();
    const map = () => C.mapById[m.map];
    let tool = 'select', sel = -1, saveT = 0;
    const field = (f, label, type, attrs) => type === 'area'
      ? `<label class="fm-field"><span>${label}</span><textarea data-f="${f}" maxlength="${LIMITS[f]}" rows="${attrs || 3}">${esc(m[f])}</textarea></label>`
      : `<label class="fm-field"><span>${label}</span><input data-f="${f}" maxlength="${LIMITS[f]}" value="${esc(m[f])}"></label>`;
    C.app.innerHTML = `
      <p class="small"><a href="#/designer">&larr; Your missions</a></p>
      <div class="op-head"><h1 id="fmH">${esc(m.title || 'Untitled mission')}</h1><span class="small muted" id="fmSaved" role="status">Saved in this browser</span></div>
      <div class="fm-grid">
        <div class="fm-col">
          <div class="panel">
            ${field('title', 'Mission title')}
            ${field('author', 'Your name (for credit)')}
            <div class="fm-row">
              <label class="fm-field"><span>Map</span><select id="fmMap" class="fm-select">${S.maps.map(mp => `<option value="${mp.id}" ${mp.id === m.map ? 'selected' : ''}>${esc(mp.name)}</option>`).join('')}</select></label>
              <label class="fm-field"><span>Mode</span><select id="fmMode" class="fm-select">${MODES.map(md => `<option value="${md.id}" ${md.id === m.mode ? 'selected' : ''}>${esc(md.name)}</option>`).join('')}</select></label>
            </div>
            <div class="fm-row">
              <label class="fm-field"><span>Rounds</span><select id="fmRounds" class="fm-select">${[3, 4, 5, 6, 7, 8].map(n => `<option ${n === m.rounds ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
              <label class="fm-field"><span>Operators per squad</span><select id="fmSquad" class="fm-select">${[3, 4, 5].map(n => `<option ${n === m.squad ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
            </div>
            <p class="small muted" id="fmModeNote"></p>
            <div id="fmCustom">
              ${field('objective', 'Objective', 'area')}
              ${field('winAtt', 'Attackers win if', 'area', 2)}
              ${field('winDef', 'Defenders win if', 'area', 2)}
            </div>
            ${field('briefing', 'Briefing (the story, one short paragraph)', 'area', 4)}
          </div>
        </div>
        <div class="fm-col">
          <div class="panel">
            <h2 class="h-flat">Board</h2>
            <p class="small muted">Pick a marker, then tap the board to place it. Tap a marker to edit it, or drag it to move it.</p>
            <div class="chips fm-toolbar" role="group" aria-label="Marker to place">
              <button type="button" class="chip" data-tool="select" aria-pressed="true">Select</button>
              ${TYPE_ORDER.map(t => `<button type="button" class="chip" data-tool="${t}" aria-pressed="false"><span class="fm-dot sm" style="background:${TYPES[t].color}">${t === 'bomb' ? 'A' : TYPES[t].glyph}</span>${esc(TYPES[t].name)}</button>`).join('')}
            </div>
            <div id="fmBoard"></div>
            <div id="fmSel"></div>
          </div>
        </div>
      </div>
      <div class="panel">
        <h2 class="h-flat">Setup</h2>
        <details><summary>Components set up in the environment</summary>
          <div class="fm-comps">${COMPONENTS.map(k => `<label class="fm-field num"><span>${esc(k)}</span><input type="number" min="0" max="30" inputmode="numeric" data-c="${esc(k)}" value="${m.components[k] || ''}"></label>`).join('')}</div>
        </details>
        ${MODULES.map(md => `<label class="check"><input type="checkbox" data-mod="${esc(md)}" ${m.modules.includes(md) ? 'checked' : ''}> Use the ${esc(md)} module</label>`).join('')}
        ${field('rules', 'Special rules (anything that differs from the rulebook)', 'area', 4)}
        <div class="fm-row">
          <label class="fm-field"><span>Suggested attackers (names, comma separated)</span><input data-sq="attackers" maxlength="200" value="${esc(m.squads.attackers)}"></label>
          <label class="fm-field"><span>Suggested defenders</span><input data-sq="defenders" maxlength="200" value="${esc(m.squads.defenders)}"></label>
        </div>
        ${field('testFocus', 'Notes for the reviewer: what should playtesters watch for? (not shown on the mission)', 'area', 3)}
      </div>
      <div class="panel">
        <h2 class="h-flat">Before you share it</h2>
        <ul id="fmChecks" class="fm-checks"></ul>
        <div class="fm-actions">
          <a class="btn ghost" href="#/preview/${esc(m.id)}">Preview</a>
          <button type="button" class="btn ghost" id="fmPdf">Mission sheet (PDF)</button>
          <button type="button" class="btn ghost" id="fmShare">Copy share link</button>
          <button type="button" class="btn ghost" id="fmFile">Download file</button>
          <a class="btn" href="#/submit/${esc(m.id)}">Submit for Fan missions</a>
        </div>
        <input class="search fm-linkbox" id="fmLinkBox" readonly hidden aria-label="Share link">
      </div>`;

    const save = () => {
      clearTimeout(saveT);
      C.$('#fmSaved').textContent = 'Saving';
      saveT = setTimeout(() => { C.$('#fmSaved').textContent = putMine(m) ? 'Saved in this browser' : 'Could not save: browser storage is full or blocked'; }, 300);
      drawChecks();
    };
    const drawChecks = () => {
      const c = checks(m);
      C.$('#fmChecks').innerHTML = c.length ? c.map(t => `<li>${esc(t)}</li>`).join('') : '<li class="ok">Looks complete.</li>';
    };
    const drawMode = () => {
      C.$('#fmCustom').hidden = m.mode !== 'custom';
      const md = C.modeById[m.mode];
      C.$('#fmModeNote').textContent = md ? `${md.summary} Place the markers this mode needs on the board.` : 'Write the objective and how each side wins. Use note markers on the board for anything special.';
    };
    const drawSel = () => {
      const box = C.$('#fmSel');
      if (sel < 0 || !m.markers[sel]) { box.innerHTML = ''; return; }
      const k = m.markers[sel], g = glyphs(m)[sel], rooms = map().rooms || [];
      box.innerHTML = `<div class="fm-selbox">
        <p><span class="fm-dot" style="background:${TYPES[k.t].color}">${esc(g)}</span> <b>${esc(markerLabel(k, g))}</b></p>
        ${k.t === 'control' ? `<label class="fm-field"><span>Token value</span><select id="fmSelV" class="fm-select">${[1, 2, 3, 4, 5].map(n => `<option ${n === k.v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
        ${rooms.length ? `<label class="fm-field"><span>Room</span><select id="fmSelRoom" class="fm-select"><option value="">Not set</option>${rooms.map(r => `<option ${r === k.room ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></label>` : ''}
        <label class="fm-field"><span>${k.t === 'note' ? 'Note text' : 'Note (optional)'}</span><input id="fmSelTxt" maxlength="200" value="${esc(k.txt || '')}"></label>
        <p><button type="button" class="btn ghost small" id="fmSelDel">Remove marker</button> <button type="button" class="btn small" id="fmSelDone">Done</button></p>
      </div>`;
      const v = C.$('#fmSelV'); if (v) v.addEventListener('change', () => { k.v = +v.value; drawLayer(); save(); });
      const r = C.$('#fmSelRoom'); if (r) r.addEventListener('change', () => { if (r.value) k.room = r.value; else delete k.room; drawLayer(); save(); });
      C.$('#fmSelTxt').addEventListener('input', e => { const t = e.target.value.trim(); if (t) k.txt = e.target.value; else delete k.txt; save(); });
      C.$('#fmSelDel').addEventListener('click', () => { m.markers.splice(sel, 1); sel = -1; drawLayer(); drawSel(); save(); });
      C.$('#fmSelDone').addEventListener('click', () => { sel = -1; drawLayer(); drawSel(); });
    };
    const drawBoard = () => { C.$('#fmBoard').innerHTML = boardHtml(m, sel); bindZoom(C.$('#fmBoard')); bindLayer(); };
    const drawLayer = () => {
      const g = glyphs(m);
      C.$('.fm-layer').innerHTML = m.markers.map((k, i) => `<button type="button" class="fm-mk${i === sel ? ' sel' : ''}" data-mk="${i}" style="left:${k.x / 10}%;top:${k.y / 10}%;background:${TYPES[k.t].color}" aria-label="${esc(markerLabel(k, g[i]))}">${esc(g[i])}</button>`).join('');
    };
    const bindLayer = () => {
      const layer = C.$('.fm-layer');
      const pos = e => { const r = layer.getBoundingClientRect(); return { x: Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 1000), y: Math.round(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) * 1000) }; };
      let drag = null;
      layer.addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-mk]'); if (!b) return;
        e.preventDefault();
        drag = { i: +b.dataset.mk, sx: e.clientX, sy: e.clientY, moved: false, el: b };
        b.setPointerCapture(e.pointerId);
      });
      layer.addEventListener('pointermove', e => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
        drag.moved = true;
        const p = pos(e), k = m.markers[drag.i];
        k.x = p.x; k.y = p.y;
        drag.el.style.left = k.x / 10 + '%'; drag.el.style.top = k.y / 10 + '%';
      });
      const end = () => {
        if (!drag) return;
        const d = drag; drag = null;
        if (d.moved) save();
        sel = d.i; drawLayer(); drawSel();
      };
      layer.addEventListener('pointerup', end);
      layer.addEventListener('pointercancel', end);
      layer.addEventListener('click', e => {
        if (e.target.closest('[data-mk]') || tool === 'select') return;
        if (m.markers.length >= 80) { alert('A mission can have up to 80 markers.'); return; }
        const p = pos(e), k = { t: tool, x: p.x, y: p.y };
        if (tool === 'control') { const used = m.markers.filter(x => x.t === 'control').map(x => x.v); k.v = [1, 2, 3, 4, 5].find(n => !used.includes(n)) || 1; }
        m.markers.push(k); sel = m.markers.length - 1;
        drawLayer(); drawSel(); save();
      });
    };

    C.$$('[data-f]').forEach(el => el.addEventListener('input', () => {
      m[el.dataset.f] = el.value;
      if (el.dataset.f === 'title') C.$('#fmH').textContent = el.value || 'Untitled mission';
      if (el.dataset.f === 'author') setAuthor(el.value.trim());
      save();
    }));
    C.$$('[data-sq]').forEach(el => el.addEventListener('input', () => { m.squads[el.dataset.sq] = el.value; save(); }));
    C.$$('[data-c]').forEach(el => el.addEventListener('input', () => { const n = Math.min(30, Math.max(0, parseInt(el.value, 10) || 0)); if (n) m.components[el.dataset.c] = n; else delete m.components[el.dataset.c]; save(); }));
    C.$$('[data-mod]').forEach(el => el.addEventListener('change', () => { m.modules = MODULES.filter(md => md === el.dataset.mod ? el.checked : m.modules.includes(md)); save(); }));
    C.$('#fmMode').addEventListener('change', e => { m.mode = e.target.value; drawMode(); save(); });
    C.$('#fmRounds').addEventListener('change', e => { m.rounds = +e.target.value; save(); });
    C.$('#fmSquad').addEventListener('change', e => { m.squad = +e.target.value; save(); });
    C.$('#fmMap').addEventListener('change', e => {
      if (m.markers.length && !confirm('Changing the map removes the markers you placed, because they will not line up with the new board. Change the map?')) { e.target.value = m.map; return; }
      m.map = e.target.value; m.markers = []; sel = -1; drawBoard(); drawSel(); save();
    });
    C.$$('[data-tool]').forEach(b => b.addEventListener('click', () => {
      tool = b.dataset.tool;
      C.$$('[data-tool]').forEach(x => x.setAttribute('aria-pressed', x === b));
      C.$('#fmBoard').classList.toggle('placing', tool !== 'select');
    }));
    bindPdf(C.$('#fmPdf'), m);
    C.$('#fmShare').addEventListener('click', async e => {
      const url = await shareUrl(m), box = C.$('#fmLinkBox');
      box.hidden = false; box.value = url; box.select();
      copyText(url, e.currentTarget);
    });
    C.$('#fmFile').addEventListener('click', () => downloadJson(m));
    drawMode(); drawBoard(); drawChecks();
  }

  function vPreview(id) {
    const m = getMine(id);
    if (!m) return C.notFound();
    C.app.innerHTML = `<p class="small"><a href="#/designer/${esc(m.id)}">&larr; Back to editing</a></p>
      ${sheetHtml(m, { tags: '<span class="tag">Preview</span> ' })}
      <div class="fm-actions"><a class="btn" href="#/designer/${esc(m.id)}">Edit</a> <a class="btn ghost" href="#/submit/${esc(m.id)}">Submit</a></div>`;
    bindZoom(C.app);
  }

  // ---------- Submit ----------
  function vSubmit(id) {
    const mine = loadAll();
    let m = id ? getMine(id) : null;
    let link = '';
    C.app.innerHTML = `
      <h1>Submit a mission</h1>
      <p class="lead">Send a mission you made in the designer to be reviewed for the Fan missions page. Your email app opens with everything filled in, including a link that holds the whole mission.</p>
      <div class="panel">
        <ol class="fm-steps">
          <li>Make the mission in the <a href="#/designer">mission designer</a> and play it at least once.</li>
          <li>Pick it below and fill in the form.</li>
          <li>Press "Email my mission" and send the email. If your email app does not open, use "Copy email text" and send it from your usual email to <a href="mailto:${EMAIL}">${EMAIL}</a>.</li>
          <li>Ivan reviews it. If it goes up, it is listed as "Needs playtest" with your name until players report back.</li>
        </ol>
      </div>
      <div class="panel">
        <label class="fm-field"><span>Mission</span><select id="subMission" class="fm-select">${mine.length ? '<option value="">Choose a saved mission</option>' + mine.map(x => `<option value="${esc(x.id)}" ${m && x.id === m.id ? 'selected' : ''}>${esc(x.title || 'Untitled mission')}</option>`).join('') : '<option value="">No missions saved in this browser yet</option>'}</select></label>
        <div id="subSummary"></div>
        <label class="fm-field"><span>Credit me as</span><input id="subCredit" maxlength="60"></label>
        <label class="fm-field"><span>BoardGameGeek or Discord name (optional)</span><input id="subHandle" maxlength="60"></label>
        <label class="fm-field"><span>Times played so far</span><input id="subPlayed" type="number" min="0" max="99" inputmode="numeric"></label>
        <label class="fm-field"><span>What should playtesters watch for?</span><textarea id="subFocus" rows="3" maxlength="1000"></textarea></label>
        <label class="fm-field"><span>Anything else</span><textarea id="subNotes" rows="2" maxlength="1000"></textarea></label>
        <label class="check"><input type="checkbox" id="subConsent"> I designed this mission myself and I am happy for it to be published on 6siege.skirmishgames.app with credit.</label>
        <div class="fm-actions">
          <a class="btn disabled" id="subEmail" href="#/submit" aria-disabled="true">Email my mission</a>
          <button type="button" class="btn ghost" id="subCopy" disabled>Copy email text</button>
          <button type="button" class="btn ghost" id="subFile" disabled>Download mission file</button>
        </div>
        <p class="small muted" id="subHint" role="status"></p>
        <details><summary>See the email</summary><pre class="fm-email" id="subPreview"></pre></details>
      </div>`;
    const val = s => (C.$(s).value || '').trim();
    const subject = () => `${SUBJECT_SUBMIT}: ${m ? m.title || 'Untitled mission' : ''}`;
    const body = () => {
      const mp = C.mapById[m.map];
      return [
        KEY_SUBMIT, '',
        'Hi Ivan,', '',
        'I would like to submit my mission for the Fan missions page on 6siege.skirmishgames.app.', '',
        `Mission title: ${m.title || 'Untitled mission'}`,
        `Map: ${mp.name}`,
        `Mode: ${modeName(m.mode)}`,
        `Squads and rounds: ${m.squad} against ${m.squad}, ${m.rounds} rounds`,
        `Credit me as: ${val('#subCredit') || '-'}`,
        `BGG or Discord name: ${val('#subHandle') || '-'}`,
        `Times played so far: ${val('#subPlayed') || '0'}`, '',
        'Mission link (opens the whole mission on the site):',
        link, '',
        'Briefing:',
        m.briefing || '-', '',
        'What should playtesters watch for:',
        val('#subFocus') || '-', '',
        'Anything else:',
        val('#subNotes') || '-', '',
        'I designed this mission myself and I am happy for it to be published on 6siege.skirmishgames.app with credit.', '',
        `If the link above is cut off, the mission file (${slug(m.title)}.6siege.json) is attached.`
      ].join('\n');
    };
    const refresh = () => {
      const ok = !!m && C.$('#subConsent').checked && !!m.title.trim() && !!val('#subCredit');
      const e = C.$('#subEmail');
      e.classList.toggle('disabled', !ok); e.setAttribute('aria-disabled', String(!ok));
      e.href = ok ? `mailto:${EMAIL}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(body())}` : '#/submit';
      C.$('#subCopy').disabled = !ok;
      C.$('#subFile').disabled = !m;
      C.$('#subPreview').textContent = m ? `To: ${EMAIL}\nSubject: ${subject()}\n\n${body()}` : 'Pick a mission first.';
      C.$('#subHint').textContent = !m ? 'Pick a mission to start.' : !m.title.trim() ? 'The mission needs a title. Add one in the designer.' : ok ? 'Ready to send.' : 'Fill in how to credit you and tick the box to enable the email button.';
    };
    const pick = async mid => {
      m = mid ? getMine(mid) : null;
      link = m ? await shareUrl(m) : '';
      if (m) {
        if (!val('#subCredit')) C.$('#subCredit').value = m.author || lastAuthor();
        if (!val('#subFocus')) C.$('#subFocus').value = m.testFocus || '';
        const c = checks(m);
        C.$('#subSummary').innerHTML = `<p class="small muted">${esc(C.mapById[m.map].name)}, ${esc(modeName(m.mode))}, ${m.markers.length} markers. <a href="#/preview/${esc(m.id)}">Preview</a> or <a href="#/designer/${esc(m.id)}">edit</a>.</p>${c.length ? `<ul class="fm-checks">${c.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
      } else C.$('#subSummary').innerHTML = '';
      refresh();
    };
    C.$('#subMission').addEventListener('change', e => pick(e.target.value));
    const form = C.$('#subMission').closest('.panel');
    form.addEventListener('input', refresh);
    form.addEventListener('change', e => { if (e.target.id === 'subConsent') refresh(); });
    C.$('#subEmail').addEventListener('click', e => { if (C.$('#subEmail').getAttribute('aria-disabled') === 'true') { e.preventDefault(); refresh(); } });
    C.$('#subCopy').addEventListener('click', e => copyText(`To: ${EMAIL}\nSubject: ${subject()}\n\n${body()}`, e.currentTarget));
    C.$('#subFile').addEventListener('click', () => { if (m) downloadJson(m); });
    pick(m ? m.id : '');
  }

  function install(ctx) {
    C = ctx;
    Object.assign(C.views, { 'fan-missions': vFanMissions, fan: vFan, shared: vShared, designer: vDesigner, newmission: vNewMission, preview: vPreview, submit: vSubmit });
  }
  S.fan = { install, panel, published: publishedList, statuses: STATUS, decode, keys: { SUBJECT_SUBMIT, SUBJECT_PLAYTEST, KEY_SUBMIT, KEY_PLAYTEST, EMAIL } };
})();
