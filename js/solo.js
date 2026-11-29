// Solo AI: an interactive version of "6: Siege AI Rules v1.1" by HenryTheSecond (BoardGameGeek),
// with the fixes listed under "What this version changes".
(function () {
  const S = window.SIEGE;
  const KEY = 'siege-solo-v1';
  const SOURCE = 'https://boardgamegeek.com/filepage/299185/6-siege-ai-rules-v1-1-with-flowchart';
  const PDF = 'downloads/6-siege-ai-rules-v1-1.pdf';

  // ---------- AI skills ----------
  const SKILLS = {
    ac: { name: 'Area Controller', kind: 'Action', text: 'Throws a Fire or Gas template (roll for which). Targets, in order: deny access to the objective, deny access to the objective room, deny the exit space or the way to it, hit enemy operators.' },
    br: { name: 'Breacher', kind: 'Action', text: 'While moving, may make any number of Destroy actions against barricades and partitions. They all count as one action.' },
    hb: { name: 'Hard Breacher', kind: 'Passive', text: 'At setup, uses a red-strength entrance if its entry room has one. Gains a red Destroy action in round 1.' },
    ig: { name: 'Intel Gatherer', kind: 'Action', text: 'Scans each room it moves through that holds enemy operators (counts as a Throwable gadget, before it is placed). Each enemy in the room is Located and has a 50% chance of taking a yellow die of wounds. Each destructible component in the room has a 50% chance of being destroyed.' },
    is: { name: 'Intel Scrambler', kind: 'Reaction', text: 'When an AI operator out of enemy line of sight would be Located, or an AI hidden operator would be revealed, each Intel Scrambler in the AI squad gives a 20% chance that it stays hidden. Counts as an electronic gadget.' },
    mk: { name: 'Marksman', kind: 'Reaction', text: 'When an enemy enters its line of sight, it may move straight away to long range of that enemy, in the best protection available.' },
    md: { name: 'Medic', kind: 'Reaction', text: 'When an AI operator is defeated for the first time in the Medic\'s room, or is placed back in the Medic\'s room, it comes back at full health instead of half.' },
    rn: { name: 'Runner', kind: 'Passive', text: 'May move as many rooms as it needs to reach an objective room. When planning its route it may use the perimeter, counting each linked run of perimeter spaces as one room.' },
    su: { name: 'Support', kind: 'Reaction', text: 'Gives one die re-roll to any AI operator in an adjacent space.' },
    tk: { name: 'Tank', kind: 'Passive', text: 'AI operators in adjacent spaces have light protection against shots.' },
    tw: { name: 'Time Waster', kind: 'Reaction', text: 'Each Time Waster gives a 20% chance that your activated operator, after its first action, either loses another action or takes an orange die of wounds (your choice).' }
  };
  // From the AI Operator Skills table. Alternates use the same skills. Doc and Finka gain Medic in this version.
  const OP_SKILLS = {
    ace: 'ac hb', amaru: 'rn', ash: 'br rn', blackbeard: 'mk tk', blitz: 'ac tk', brava: 'ig is', buck: 'ac br', capitao: 'ac rn', dokkaebi: 'ig is',
    finka: 'md su', flores: 'br ig', fuze: 'ac tk', glaz: 'br mk', gridlock: 'br tk tw', grim: 'ac rn', hibana: 'hb rn', iana: 'is rn', iq: 'is rn',
    jackal: 'br ig', kali: 'br mk', lion: 'ig', maverick: 'br rn', montagne: 'tk', nokk: 'is', nomad: 'ac br', osa: 'tk tw', sens: 'is rn',
    sledge: 'br', thatcher: 'is', thermite: 'hb', twitch: 'ig is', ying: 'ac', zero: 'ac ig', zofia: 'ac br',
    alibi: 'br ig rn', aruni: 'br tw mk', azami: 'ac tw', bandit: 'ac rn', castle: 'br tw', caveira: 'ig rn', clash: 'tk', doc: 'md su tk',
    echo: 'ig tk', ela: 'tw rn', fenrir: 'tw', frost: 'tw', goyo: 'ac br', jager: 'tw', kaid: 'br tw tk', kapkan: 'tw', lesion: 'ig tw',
    maestro: 'ac ig tk', melusi: 'ac br rn', mira: 'br tk', mozzie: 'ig', mute: 'br is', oryx: 'br rn', pulse: 'ig rn', rook: 'su tk',
    smoke: 'ac br', solis: 'is rn', tachanka: 'ac br tk', thorn: 'br rn tw', thunderbird: 'rn su', valkyrie: 'ig', vigil: 'ig rn',
    wamai: 'tw', warden: 'br ig'
  };
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  const skillsOf = o => o.variant === 'recruit' ? [] : (OP_SKILLS[norm(o.name)] || '').split(' ').filter(Boolean);
  const roomsOf = o => o.run === 5 ? 3 : o.run === 2 ? 2 : 1;
  const AVG = { Y: 1, O: 1.5, R: 2 };
  const PROT = { none: 0, light: 2, heavy: 3 };
  const GADGETS = {
    attacker: '3 drones, 2 frag grenades, 2 flashbangs, 1 smoke grenade and 1 breaching charge',
    defender: '2 impact grenades and 2 nitro cells'
  };
  const MODES = [['bomb', 'Bomb'], ['hostage', 'Hostage'], ['control', 'Control']];
  const DEST = {
    attacker: [
      ['bomb', 'Disarm a bomb.'],
      ['hostage', 'Escort the hostage towards the exit.'],
      ['hostage-search', 'Get line of sight to a hostage token that has not been checked.'],
      ['control', 'Move into the next scoring objective room.'],
      ['bomb', 'Overwatch a disarmed bomb.'],
      ['all', 'Move to the upper floor area, if it is empty.'],
      ['all', 'Overwatch an enemy route to or from the objective.'],
      ['all', 'Move towards the objective room.']
    ],
    defender: [
      ['bomb', 'Re-arm a bomb.'],
      ['control', 'Move into the next scoring objective room.'],
      ['bomb', 'Overwatch a bomb.'],
      ['hostage', 'Overwatch hostage token GUARD.'],
      ['hostage', 'Overwatch the exit route from hostage token GUARD.'],
      ['all', 'Move to the upper floor area, if it is empty.'],
      ['all', 'Overwatch an enemy route to or from the objective.'],
      ['all', 'Move towards the objective room.']
    ]
  };

  let C, st;
  const esc = s => C.esc(s);
  const rnd = n => Math.floor(Math.random() * n);
  const chance = p => Math.random() < p;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function fresh() { return { phase: 'setup', side: 'attacker', mode: 'bomb', diff: 'regular', size: 5, hostageN: 2, picks: [], ai: [], round: 1, hostage: null, placement: '', log: [], act: null }; }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.phase ? Object.assign(fresh(), s) : fresh(); } catch (e) { return fresh(); } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* ignore */ } }
  const aiSide = () => st.side === 'attacker' ? 'defender' : 'attacker';
  const op = id => C.opById[id];
  const health = a => op(a.id).stamina - a.wounds;
  const alive = () => st.ai.filter(a => a.status !== 'out');
  const countSkill = k => alive().filter(a => skillsOf(op(a.id)).includes(k)).length;
  const log = t => { st.log.unshift(`R${st.round}: ${t}`); st.log = st.log.slice(0, 40); };

  // ---------- Setup ----------
  function poolFor(side) { return C.visibleOps().filter(o => o.side === side); }
  function drawSquad() {
    const out = [], names = new Set();
    for (const o of shuffle(poolFor(aiSide()).filter(o => o.variant !== 'recruit'))) {
      if (out.length >= st.size) break;
      if (names.has(C.baseName(o))) continue;
      out.push(o.id); names.add(C.baseName(o));
    }
    st.picks = out;
  }
  function makeTeams(ids) {
    const teams = [[], []], cap = [Math.ceil(ids.length / 2), Math.floor(ids.length / 2)];
    shuffle(ids).forEach(id => {
      const sk = skillsOf(op(id));
      const score = t => teams[t].reduce((n, x) => n + skillsOf(op(x)).filter(k => sk.includes(k)).length, 0);
      const opts = [0, 1].filter(t => teams[t].length < cap[t]).sort((a, b) => score(a) - score(b) || teams[a].length - teams[b].length);
      teams[opts[0]].push(id);
    });
    return teams;
  }
  function startGame() {
    const teams = aiSide() === 'attacker' ? makeTeams(st.picks) : [st.picks, []];
    st.ai = st.picks.map(id => ({ id, team: aiSide() === 'attacker' ? (teams[0].includes(id) ? 'A' : 'B') : '', wounds: 0, lives: st.diff === 'regular' ? 1 : 0, status: 'ready', charges: (op(id).gadget && op(id).gadget.charges) || 0, defeatPending: false }));
    st.placement = chance(0.5) ? 'standard' : 'alternate';
    st.hostage = st.mode === 'hostage' ? { secret: rnd(st.hostageN) + 1, checked: [], found: false } : null;
    st.round = 1; st.log = []; st.act = null; st.phase = 'game';
    log('Game started.');
    save();
  }

  function setupView() {
    const ai = aiSide();
    const pool = poolFor(ai).sort((a, b) => a.name.localeCompare(b.name));
    const seg = (name, cur, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-set="${name}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${esc(l)}</button>`).join('')}</div>`;
    C.app.innerHTML = `
      <h1>Solo AI</h1>
      <p class="lead">Play 6: Siege alone against an AI squad. This page runs the AI for you: it picks who activates, walks each activation through the flowchart, works out whether a shot is worth taking, rolls the skill chances and keeps the hostage secret.</p>
      <p class="small muted">Based on <a href="${SOURCE}" target="_blank" rel="noopener">6: Siege AI Rules v1.1</a> by HenryTheSecond, with fixes listed under the rules below. Prefer paper? <a href="${PDF}" download>Download the original PDF</a>, or see the Hostile Tactical AI chart on <a href="#/resources">Resources</a>.</p>
      <div class="panel solo-setup">
        <h2 class="h-flat">New solo game</h2>
        <div class="solo-q"><span>You play</span>${seg('side', st.side, [['attacker', 'Attackers'], ['defender', 'Defenders']])}</div>
        <div class="solo-q"><span>Mode</span>${seg('mode', st.mode, MODES)}</div>
        <div class="solo-q"><span>AI difficulty</span>${seg('diff', st.diff, [['regular', 'Regular'], ['recruit', 'Recruit']])}</div>
        <p class="small muted">Regular follows the original: each AI operator comes back once after being defeated. Recruit: defeated AI operators stay out.</p>
        <div class="solo-q"><span>Operators per squad</span>${seg('size', st.size, [[3, '3'], [4, '4'], [5, '5']])}</div>
        ${st.mode === 'hostage' ? `<div class="solo-q"><span>Hostage tokens on the map</span>${seg('hostageN', st.hostageN, [[2, '2'], [3, '3'], [4, '4']])}</div>` : ''}
        <h3>AI squad (${ai}s)</h3>
        <div class="solo-picks">${st.picks.map(id => { const o = op(id); return o ? `<span class="solo-pick">${esc(C.opTitle(o))} <button type="button" class="linkbtn" data-unpick="${id}" aria-label="Remove ${esc(o.name)}">&times;</button></span>` : ''; }).join('') || '<span class="muted small">No operators picked yet.</span>'}</div>
        <div class="fm-row">
          <button type="button" class="btn ghost" id="soloDraw">Draw at random</button>
          <select id="soloAdd" class="fm-select" aria-label="Add an operator"><option value="">Add an operator</option>${pool.filter(o => !st.picks.includes(o.id)).map(o => `<option value="${o.id}">${esc(C.opTitle(o))}</option>`).join('')}</select>
        </div>
        <p class="small muted">Draws use the boxes you own (<a href="#/boxes">change</a>).</p>
        <p><button type="button" class="btn" id="soloStart" ${st.picks.length === st.size ? '' : 'disabled'}>Start game</button> <span class="small muted">${st.picks.length} of ${st.size} picked</span></p>
      </div>
      ${rulesHtml()}`;
    C.$$('[data-set]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.set, v = b.dataset.v;
      st[k] = /^\d+$/.test(v) ? +v : v;
      if (k === 'side') st.picks = [];
      if (k === 'size' && st.picks.length > st.size) st.picks = st.picks.slice(0, st.size);
      save(); setupView();
    }));
    C.$$('[data-unpick]').forEach(b => b.addEventListener('click', () => { st.picks = st.picks.filter(x => x !== b.dataset.unpick); save(); setupView(); }));
    C.$('#soloAdd').addEventListener('change', e => { if (e.target.value && st.picks.length < st.size) { st.picks.push(e.target.value); save(); } setupView(); });
    C.$('#soloDraw').addEventListener('click', () => { drawSquad(); save(); setupView(); });
    C.$('#soloStart').addEventListener('click', () => { startGame(); gameView(); });
    bindRules();
  }

  // ---------- Game ----------
  function skillChips(o) {
    const sk = skillsOf(o);
    return sk.length ? sk.map(k => `<span class="tag skill" title="${esc(SKILLS[k].kind + ': ' + SKILLS[k].text)}">${esc(SKILLS[k].name)}</span>`).join(' ') : '<span class="small muted">No AI skills</span>';
  }
  function card(a, i) {
    const o = op(a.id), h = health(a), max = o.stamina;
    const status = a.status === 'out' ? 'Out' : a.defeatPending ? 'Defeated' : a.status === 'activated' ? 'Activated' : 'Ready';
    return `<div class="panel solo-op ${o.side === 'attacker' ? 'att' : 'def'} ${a.status}" id="ai-${i}">
      <div class="solo-op-head"><a href="#/operator/${o.id}"><b>${esc(C.opTitle(o))}</b></a>${a.team ? ` <span class="tag">Team ${a.team}</span>` : ''} <span class="tag st-${a.status}">${status}</span></div>
      <div class="solo-skills">${skillChips(o)}</div>
      <div class="small muted">Moves ${roomsOf(o)} room${roomsOf(o) === 1 ? '' : 's'}. ${a.lives ? 'Comes back once if defeated.' : a.status !== 'out' ? 'Out if defeated.' : ''}</div>
      ${a.status !== 'out' ? `
      <div class="solo-track"><span>Health</span><button type="button" class="btn ghost small" data-hp="${i}" data-d="1" aria-label="Add a wound">&minus;</button><b>${h} / ${max}</b><button type="button" class="btn ghost small" data-hp="${i}" data-d="-1" aria-label="Remove a wound">+</button></div>
      ${(o.gadget && o.gadget.charges) ? `<div class="solo-track"><span>Charges</span><button type="button" class="btn ghost small" data-ch="${i}" data-d="-1" aria-label="Spend a charge">&minus;</button><b>${a.charges} / ${o.gadget.charges}</b><button type="button" class="btn ghost small" data-ch="${i}" data-d="1" aria-label="Add a charge">+</button></div>
      ${a.charges === 0 ? '<div class="small muted">Out of charges: its skill actions and reactions no longer work.</div>' : ''}` : ''}
      ${a.defeatPending ? defeatBox(a, i) : `<p class="fm-actions">${a.status === 'ready' ? `<button type="button" class="btn small" data-act="${i}">Activate</button>` : ''}<button type="button" class="btn ghost small" data-toggle="${i}">${a.status === 'ready' ? 'Mark activated' : 'Mark ready'}</button></p>`}` : ''}
    </div>`;
  }
  function defeatBox(a, i) {
    const o = op(a.id), half = Math.floor(o.stamina / 2);
    const medic = alive().some(x => x !== a && skillsOf(op(x.id)).includes('md'));
    if (!a.lives) return `<div class="fm-note">Defeated. <button type="button" class="btn small" data-out="${i}">Remove from play</button></div>`;
    return `<div class="fm-note"><p><b>Defeated: where did they go?</b> At the end of this activation, place ${esc(o.name)} back on the map, activated and on Overwatch, one room from where it fell (you choose if there are several, but there must be a valid route). If it fell in an attacker setup space or the upper floor, place it in the upper floor area, or any outside space if that is full. Put it out of enemy line of sight, in the best protection. It does not get a Located marker.</p>
      <p class="fm-actions"><button type="button" class="btn small" data-back="${i}" data-hpv="${half}">Back at half health (${half})</button>${medic ? `<button type="button" class="btn ghost small" data-back="${i}" data-hpv="${o.stamina}">Medic in the room: full health</button>` : ''}</p></div>`;
  }

  function gameView() {
    const ai = aiSide();
    const ready = st.ai.filter(a => a.status === 'ready');
    C.app.innerHTML = `
      <div class="op-head"><h1>Solo AI</h1><span class="tag">Round ${st.round}</span></div>
      <p class="small muted">You play the ${st.side}s in ${esc(MODES.find(m => m[0] === st.mode)[1])}. The AI plays the ${ai}s. Saved in this browser, so you can close the page and come back.</p>
      <div class="fm-actions"><button type="button" class="btn" id="soloRound">End round ${st.round}</button><button type="button" class="btn ghost" id="soloNew">New game</button></div>
      <details class="panel" ${st.round === 1 ? 'open' : ''}><summary>Setup checklist</summary>${setupChecklist()}</details>
      ${st.mode === 'hostage' ? hostagePanel() : ''}
      <div class="panel" id="soloAct">${activationHtml()}</div>
      <h2>AI squad</h2>
      <div class="solo-grid">${st.ai.map(card).join('')}</div>
      <h2>Tools</h2>
      <div class="solo-tools">
        <div class="panel" id="soloShot">${shotHtml()}</div>
        <div class="panel">${rollsHtml()}</div>
        <div class="panel">${pickHtml()}</div>
        <div class="panel">${timerHtml()}</div>
      </div>
      ${st.log.length ? `<details class="panel"><summary>Log</summary><ul class="solo-log">${st.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}
      ${rulesHtml()}`;
    bindGame(ready);
    bindRules();
  }

  function setupChecklist() {
    const ai = aiSide();
    const items = [
      `AI tactical gadgets: ${GADGETS[ai]}.`,
      `Objective placement: use the <b>${st.placement}</b> placement in the mission book (rolled for you).`,
      ai === 'attacker'
        ? `AI teams: Team A is ${st.ai.filter(a => a.team === 'A').map(a => esc(op(a.id).name)).join(', ')}; Team B is ${st.ai.filter(a => a.team === 'B').map(a => esc(op(a.id).name)).join(', ')}. Use <b>Random pick</b> below to choose one entry room for each team from the rooms with initial entry points, then the entry point in it. A team with a Hard Breacher uses a red entry point if its room has one.`
        : 'AI defender setup: place the AI so it can score the most objective points in Control, or so the most firepower covers the objective room entrances in Bomb and Hostage.',
      st.side === 'defender' ? 'You do not use Hidden Operator tokens against the AI.' : 'AI hidden operators follow the normal rules, except where these AI rules say otherwise.',
      'Time your own activations (timer below or the Timer page). The AI is not timed.'
    ];
    if (st.mode === 'hostage') items.splice(2, 0, `Place all ${st.hostageN} hostage tokens as normal. The app has secretly picked the real one, so you do not know it either way.`);
    return `<ul class="solo-check">${items.map(t => `<li>${t}</li>`).join('')}</ul>`;
  }

  function hostagePanel() {
    const h = st.hostage;
    return `<div class="panel"><h2 class="h-flat">Hostage</h2>
      ${h.found ? `<p><b>The hostage is at token ${h.secret}.</b></p>` : `<p class="small muted">When an attacker gets line of sight to a hostage token, check it here.</p>`}
      <p class="fm-actions">${Array.from({ length: st.hostageN }, (_, k) => k + 1).map(k => h.checked.includes(k) ? `<span class="tag ${k === h.secret ? 'off' : ''}">Token ${k}: ${k === h.secret ? 'hostage' : 'empty'}</span>` : `<button type="button" class="btn ghost small" data-tok="${k}">Check token ${k}</button>`).join('')}</p></div>`;
  }

  // ---------- Activation walkthrough ----------
  function activationHtml() {
    const a = st.act;
    if (!a) {
      const ready = st.ai.map((x, i) => ({ x, i })).filter(({ x }) => x.status === 'ready');
      if (!ready.length) return `<h2 class="h-flat">AI activation</h2><p>All AI operators have activated this round. Tap <b>End round</b> when the round is over.</p>`;
      return `<h2 class="h-flat">Which AI operator activates?</h2>
        <p class="small muted">Go down the list and pick the first ready operator that fits.</p>
        <ol class="solo-pri">
          <li>It is at risk: an enemy with line of sight could defeat it (use <b>Shoot check</b> with the enemy as shooter).</li>
          <li>It can score, activate, disarm, re-arm, escort, reveal or is carrying an objective.</li>
          <li>It can defeat an enemy that has not activated this round.</li>
          <li>It can defeat an enemy that has activated.</li>
          <li>It can deny the enemy objective.</li>
          ${aiSide() === 'attacker' ? '<li>Its team mate has already activated.</li>' : ''}
          <li>It is on the main floor.</li>
          <li>Otherwise, at random.</li>
        </ol>
        <p class="fm-actions">${ready.map(({ x, i }) => `<button type="button" class="btn small" data-act="${i}">${esc(C.opTitle(op(x.id)))}</button>`).join('')}<button type="button" class="btn ghost small" id="soloRandom">Random</button></p>`;
    }
    const ai = st.ai[a.i], o = op(ai.id), side = aiSide();
    const steps = flowSteps(side);
    const head = `<h2 class="h-flat">Activating ${esc(C.opTitle(o))}</h2>
      <p class="small">Moves up to <b>${roomsOf(o)} room${roomsOf(o) === 1 ? '' : 's'}</b>, then 2 other actions: Shoot, a skill action, Destroy or a tactical gadget (these can also happen during the move). Health ${health(ai)} of ${o.stamina}. ${skillChips(o)}</p>`;
    if (a.step >= steps.length || a.done) {
      return `${head}<div class="solo-step"><p>${a.done || ''}</p><p class="small muted">Then: if it is still in line of sight of an overwatching enemy after a fight, it stays put unless it can move without triggering a Riposte. It ends its activation on <b>Overwatch</b>.</p>
        <p class="fm-actions"><button type="button" class="btn" id="soloEnd">Done: place on Overwatch</button><button type="button" class="btn ghost" id="soloBack">Start again</button><button type="button" class="btn ghost" id="soloCancel">Cancel</button></p></div>`;
    }
    const s = steps[a.step];
    return `${head}<div class="solo-step"><p class="small muted">Step ${a.step + 1}</p><p><b>${s.q}</b></p>${s.help ? `<p class="small muted">${s.help}</p>` : ''}
      <p class="fm-actions">${s.dest ? '' : '<button type="button" class="btn" id="soloYes">Yes</button><button type="button" class="btn ghost" id="soloNo">No</button>'}<button type="button" class="btn ghost" id="soloCancel">Cancel</button></p>
      ${s.dest ? `<ol class="solo-pri">${s.dest.map(t => `<li>${t}</li>`).join('')}</ol><p><button type="button" class="btn" id="soloDestDone">Moved</button></p>` : ''}</div>`;
  }
  function flowSteps(side) {
    const hostageGuard = (st.act && st.act.guard) || 1;
    const steps = [
      { q: 'Is it at risk of being defeated?', help: 'At risk means an enemy with line of sight to it has expected hits equal to or more than its remaining health. Check with Shoot check, the enemy as shooter.', yes: 'Remove the threat: shoot the enemy if Shoot check says it can defeat it; otherwise use a gadget or skill on it; otherwise move out of its line of sight to the best protection.' },
      { q: 'Can it score, activate, disarm, re-arm, escort or reveal an objective this activation?', yes: 'Move by the safest route and do it. Use gadgets or skills to help.' }
    ];
    if (st.mode === 'hostage' && side === 'attacker') steps.push({ q: 'Is it escorting the hostage?', yes: 'Move by the safest route towards the exit to complete the objective. Use gadgets or skills to help.' });
    steps.push(
      { q: 'Can it defeat an enemy operator this activation?', help: 'Use Shoot check with this operator as shooter. If moving there would trigger a Riposte first, run Shoot check the other way too: it only goes ahead if its remaining health is more than the enemy\'s expected hits.', yes: 'Move to the position with the best protection that lets it shoot, and shoot. Use gadgets or skills to help. If several enemies qualify, pick one that has not activated.' },
      { q: 'Can it deny the enemy objective?', yes: 'Move to the position with the best protection that denies the enemy objective.' }
    );
    const found = st.hostage && st.hostage.found;
    const dest = DEST[side].filter(([m]) => m === 'all' || m === st.mode || (m === 'hostage-search' && st.mode === 'hostage' && !found) || (m === 'hostage' && side === 'attacker' && found) || (m === 'hostage' && side === 'defender'))
      .filter(([m]) => !(m === 'hostage' && side === 'attacker' && !found))
      .map(([, t]) => t.replace(/GUARD/g, String(hostageGuard)));
    steps.push({ q: 'Choose its destination: the first task on this list it can do.', help: 'Move room to room towards it, as close as it can get. Avoid enemy Overwatch unless it is attacking that enemy.', dest });
    return steps;
  }

  // ---------- Shoot check ----------
  function opOptions(sel) {
    const mine = st.ai.map(a => op(a.id));
    const theirs = C.visibleOps().filter(o => o.side === st.side).sort((a, b) => a.name.localeCompare(b.name));
    return `<optgroup label="AI squad">${mine.map(o => `<option value="${o.id}" ${o.id === sel ? 'selected' : ''}>${esc(C.opTitle(o))}</option>`).join('')}</optgroup>
      <optgroup label="Your side">${theirs.map(o => `<option value="${o.id}" ${o.id === sel ? 'selected' : ''}>${esc(C.opTitle(o))}</option>`).join('')}</optgroup>`;
  }
  const shot = { shooter: '', target: '', range: 'short', prot: 'none', hp: '' };
  function shotHtml() {
    if (!shot.shooter && st.ai[0]) shot.shooter = st.ai[0].id;
    const seg = (k, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-shot="${k}" data-v="${v}" aria-pressed="${shot[k] === v}">${l}</button>`).join('')}</div>`;
    return `<h2 class="h-flat">Shoot check</h2>
      <p class="small muted">Expected hits against the target's health. Works both ways: AI shooting, or your operator threatening the AI.</p>
      <label class="fm-field"><span>Shooter</span><select class="fm-select" id="shShooter">${opOptions(shot.shooter)}</select></label>
      <label class="fm-field"><span>Target</span><select class="fm-select" id="shTarget"><option value="">Other target</option>${opOptions(shot.target)}</select></label>
      <div class="solo-q"><span>Range</span>${seg('range', [['short', '1-3'], ['medium', '4-6'], ['long', '7+']])}</div>
      <div class="solo-q"><span>Protection</span>${seg('prot', [['none', 'None'], ['light', 'Light'], ['heavy', 'Heavy']])}</div>
      <label class="fm-field num"><span>Target's remaining health</span><input type="number" id="shHp" min="1" max="12" inputmode="numeric" value="${esc(shot.hp)}"></label>
      <div id="shOut">${shotResult()}</div>`;
  }
  function targetHp() {
    if (shot.hp !== '') return +shot.hp;
    const a = st.ai.find(x => x.id === shot.target);
    if (a) return health(a);
    const t = op(shot.target);
    return t ? t.stamina : NaN;
  }
  function shotResult() {
    const s = op(shot.shooter);
    if (!s) return '';
    const t = op(shot.target);
    let level = PROT[shot.prot] ? (shot.prot === 'heavy' ? 2 : 1) : 0;
    const shieldNote = t && t.shield && level < 2;
    if (t && t.shield) level = Math.min(2, level + 1);
    const tankNote = t && st.ai.some(a => a.id === t.id) && countSkill('tk') ? ' If an AI Tank is next to the target, add light protection.' : '';
    const prot = [0, 2, 3][level];
    const dice = (s.weapons && s.weapons[shot.range]) || [];
    const used = dice.filter(d => !(level && d.includes('!')));
    const sum = used.reduce((n, d) => n + AVG[d[0]], 0);
    const exp = Math.max(0, sum - prot);
    const hp = targetHp();
    const verdict = isNaN(hp) ? '' : exp >= hp
      ? `<p class="solo-verdict yes">Expected ${exp} hits against ${hp} health: <b>can defeat</b>.</p>`
      : `<p class="solo-verdict no">Expected ${exp} hits against ${hp} health: <b>cannot defeat</b>.</p>`;
    return `<p class="dice-row">${dice.map(d => `<span class="${level && d.includes('!') ? 'die-off' : ''}">${C.die(d)}</span>`).join('') || '<span class="muted">No weapon at this range</span>'}</p>
      <p class="small">${used.map(d => AVG[d[0]]).join(' + ') || '0'} = ${sum}${prot ? ` &minus; ${prot} for ${level === 2 ? 'heavy' : 'light'} protection` : ''} = <b>${exp}</b> expected hits.${level ? ' Dice with a lightning symbol are not rolled against a protected target.' : ''}${shieldNote ? ' The target\'s shield adds one source of protection.' : ''}${tankNote}</p>
      ${verdict}`;
  }

  // ---------- Skill rolls ----------
  function rollsHtml() {
    const n = k => countSkill(k);
    return `<h2 class="h-flat">Skill rolls</h2>
      <p class="small muted">Skills that cost an action or reaction spend a charge from that operator, if it started with charges.</p>
      <div class="solo-rolls">
        <button type="button" class="btn ghost small" data-roll="tw" ${n('tw') ? '' : 'disabled'}>Time Waster (${n('tw')})</button>
        <button type="button" class="btn ghost small" data-roll="is" ${n('is') ? '' : 'disabled'}>Intel Scrambler (${n('is')})</button>
        <button type="button" class="btn ghost small" data-roll="ac" ${n('ac') ? '' : 'disabled'}>Area Controller: Fire or Gas</button>
      </div>
      <div class="fm-row" style="margin-top:.5rem">
        <label class="fm-field num"><span>Enemies in the room</span><input type="number" id="igE" min="0" max="10" value="1" inputmode="numeric"></label>
        <label class="fm-field num"><span>Destructibles</span><input type="number" id="igD" min="0" max="20" value="0" inputmode="numeric"></label>
      </div>
      <button type="button" class="btn ghost small" data-roll="ig" ${n('ig') ? '' : 'disabled'}>Intel Gatherer: scan the room</button>
      <div id="rollOut" class="solo-out" role="status"></div>`;
  }
  function doRoll(k) {
    let out = '';
    if (k === 'tw') {
      const hits = Array.from({ length: countSkill('tw') }, () => chance(0.2)).filter(Boolean).length;
      out = hits ? '<b>Time wasted.</b> After its first action, your operator either loses another action or takes an orange die of wounds. Your choice.' : 'No effect. Your operator carries on.';
      log('Time Waster: ' + (hits ? 'triggered' : 'no effect'));
    } else if (k === 'is') {
      const hits = Array.from({ length: countSkill('is') }, () => chance(0.2)).filter(Boolean).length;
      out = hits ? '<b>Stays hidden.</b> The AI operator is not Located or revealed.' : 'No luck. It is Located or revealed as normal.';
      log('Intel Scrambler: ' + (hits ? 'stayed hidden' : 'failed'));
    } else if (k === 'ac') {
      out = `Throw <b>${chance(0.5) ? 'Fire' : 'Gas'}</b>.`;
    } else if (k === 'ig') {
      const e = Math.min(10, Math.max(0, parseInt(C.$('#igE').value, 10) || 0)), d = Math.min(20, Math.max(0, parseInt(C.$('#igD').value, 10) || 0));
      const er = Array.from({ length: e }, (_, i) => `Enemy ${i + 1}: Located${chance(0.5) ? ', and roll a yellow die for wounds' : ''}.`);
      const dr = Array.from({ length: d }, (_, i) => `Component ${i + 1}: ${chance(0.5) ? 'destroyed' : 'intact'}.`);
      out = er.concat(dr).join('<br>') || 'Nothing in the room to scan.';
      log('Intel Gatherer scanned a room.');
    }
    C.$('#rollOut').innerHTML = out;
    save();
  }

  // ---------- Random pick ----------
  function pickHtml() {
    return `<h2 class="h-flat">Random pick</h2>
      <p class="small muted">For entry rooms, entry points, hostage tokens and ties. Number the options, then roll.</p>
      <div class="fm-row"><label class="fm-field num"><span>Options</span><input type="number" id="pkN" min="2" max="30" value="2" inputmode="numeric"></label><button type="button" class="btn ghost" id="pkGo">Roll</button></div>
      <div id="pkOut" class="solo-out" role="status"></div>`;
  }

  // ---------- Player timer ----------
  let tm = { left: 0, run: false, iv: 0 };
  function timerHtml() {
    return `<h2 class="h-flat">Your activation timer</h2>
      <p class="small muted">Only you are timed. Pick the time per activation.</p>
      <div class="seg" role="group">${[[120, '2:00'], [90, '1:30'], [60, '1:00'], [45, '0:45']].map(([v, l]) => `<button type="button" data-tsec="${v}" aria-pressed="${(st.tsec || 60) === v}">${l}</button>`).join('')}</div>
      <p class="solo-clock" id="tmClock">${fmt(tm.run || tm.left ? tm.left : (st.tsec || 60))}</p>
      <p class="fm-actions"><button type="button" class="btn" id="tmStart">${tm.run ? 'Pause' : 'Start'}</button><button type="button" class="btn ghost" id="tmReset">Reset</button></p>`;
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
  function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(); o.connect(a.destination); o.frequency.value = 880; o.start(); setTimeout(() => { o.stop(); a.close(); }, 400); } catch (e) { /* no sound */ } if (navigator.vibrate) navigator.vibrate(300); }
  function tick() {
    tm.left -= 1;
    const el = document.getElementById('tmClock');
    if (el) { el.textContent = fmt(tm.left); el.classList.toggle('low', tm.left <= 10); }
    if (tm.left <= 0) { clearInterval(tm.iv); tm.run = false; beep(); const b = document.getElementById('tmStart'); if (b) b.textContent = 'Start'; }
  }

  // ---------- Bindings ----------
  function rerender() { const y = window.scrollY; gameView(); window.scrollTo(0, y); }
  function bindGame() {
    C.$('#soloRound').addEventListener('click', () => {
      st.ai.forEach(a => { if (a.status === 'activated') a.status = 'ready'; });
      log(`Round ${st.round} ended.`); st.round += 1; st.act = null; save(); rerender();
    });
    C.$('#soloNew').addEventListener('click', () => { if (confirm('End this solo game and set up a new one?')) { const keep = { side: st.side, mode: st.mode, diff: st.diff, size: st.size, hostageN: st.hostageN, tsec: st.tsec }; st = Object.assign(fresh(), keep); save(); setupView(); window.scrollTo(0, 0); } });
    C.$$('[data-tok]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.tok; st.hostage.checked.push(k); if (k === st.hostage.secret) st.hostage.found = true; log(`Hostage token ${k} checked: ${k === st.hostage.secret ? 'hostage' : 'empty'}.`); save(); rerender(); }));
    C.$$('[data-act]').forEach(b => b.addEventListener('click', () => { st.act = { i: +b.dataset.act, step: 0, done: '', guard: 1 + rnd(st.hostageN) }; save(); rerender(); C.$('#soloAct').scrollIntoView({ block: 'start' }); }));
    const r = C.$('#soloRandom'); if (r) r.addEventListener('click', () => { const ready = st.ai.map((x, i) => i).filter(i => st.ai[i].status === 'ready'); st.act = { i: ready[rnd(ready.length)], step: 0, done: '', guard: 1 + rnd(st.hostageN) }; save(); rerender(); });
    const yes = C.$('#soloYes'), no = C.$('#soloNo');
    if (yes) yes.addEventListener('click', () => { const s = flowSteps(aiSide())[st.act.step]; st.act.done = s.yes; save(); rerender(); });
    if (no) no.addEventListener('click', () => { st.act.step += 1; save(); rerender(); });
    const dd = C.$('#soloDestDone'); if (dd) dd.addEventListener('click', () => { st.act.done = 'Do any objective action it can, with the best protection, outside enemy Overwatch.'; st.act.step = 99; save(); rerender(); });
    const back = C.$('#soloBack'); if (back) back.addEventListener('click', () => { st.act.step = 0; st.act.done = ''; save(); rerender(); });
    const cancel = C.$('#soloCancel'); if (cancel) cancel.addEventListener('click', () => { st.act = null; save(); rerender(); });
    const end = C.$('#soloEnd'); if (end) end.addEventListener('click', () => { const a = st.ai[st.act.i]; if (a.status === 'ready') a.status = 'activated'; log(`${op(a.id).name} activated.`); st.act = null; save(); rerender(); });
    C.$$('[data-toggle]').forEach(b => b.addEventListener('click', () => { const a = st.ai[+b.dataset.toggle]; a.status = a.status === 'ready' ? 'activated' : 'ready'; save(); rerender(); }));
    C.$$('[data-hp]').forEach(b => b.addEventListener('click', () => {
      const a = st.ai[+b.dataset.hp], max = op(a.id).stamina;
      a.wounds = Math.min(max, Math.max(0, a.wounds + +b.dataset.d));
      if (a.wounds >= max) { a.defeatPending = true; log(`${op(a.id).name} defeated.`); }
      save(); rerender();
    }));
    C.$$('[data-ch]').forEach(b => b.addEventListener('click', () => { const a = st.ai[+b.dataset.ch]; a.charges = Math.min(op(a.id).gadget.charges, Math.max(0, a.charges + +b.dataset.d)); save(); rerender(); }));
    C.$$('[data-back]').forEach(b => b.addEventListener('click', () => { const a = st.ai[+b.dataset.back]; a.lives = 0; a.defeatPending = false; a.wounds = op(a.id).stamina - +b.dataset.hpv; a.status = 'activated'; log(`${op(a.id).name} back with ${b.dataset.hpv} health.`); save(); rerender(); }));
    C.$$('[data-out]').forEach(b => b.addEventListener('click', () => { const a = st.ai[+b.dataset.out]; a.defeatPending = false; a.status = 'out'; log(`${op(a.id).name} out of the game.`); save(); rerender(); }));
    // shoot check
    const redraw = () => { C.$('#shOut').innerHTML = shotResult(); };
    C.$('#shShooter').addEventListener('change', e => { shot.shooter = e.target.value; redraw(); });
    C.$('#shTarget').addEventListener('change', e => { shot.target = e.target.value; shot.hp = ''; C.$('#shHp').value = isNaN(targetHp()) ? '' : targetHp(); redraw(); });
    C.$('#shHp').addEventListener('input', e => { shot.hp = e.target.value; redraw(); });
    C.$$('[data-shot]').forEach(b => b.addEventListener('click', () => { shot[b.dataset.shot] = b.dataset.v; C.$$(`[data-shot="${b.dataset.shot}"]`).forEach(x => x.setAttribute('aria-pressed', x === b)); redraw(); }));
    if (!isNaN(targetHp()) && shot.hp === '') C.$('#shHp').value = targetHp();
    // rolls, pick, timer
    C.$$('[data-roll]').forEach(b => b.addEventListener('click', () => doRoll(b.dataset.roll)));
    C.$('#pkGo').addEventListener('click', () => { const n = Math.min(30, Math.max(2, parseInt(C.$('#pkN').value, 10) || 2)); C.$('#pkOut').innerHTML = `Option <b>${rnd(n) + 1}</b> of ${n}.`; });
    C.$$('[data-tsec]').forEach(b => b.addEventListener('click', () => { st.tsec = +b.dataset.tsec; clearInterval(tm.iv); tm = { left: st.tsec, run: false, iv: 0 }; save(); rerender(); }));
    C.$('#tmStart').addEventListener('click', e => {
      if (tm.run) { clearInterval(tm.iv); tm.run = false; e.currentTarget.textContent = 'Start'; return; }
      if (tm.left <= 0) tm.left = st.tsec || 60;
      tm.run = true; e.currentTarget.textContent = 'Pause'; tm.iv = setInterval(tick, 1000);
    });
    C.$('#tmReset').addEventListener('click', () => { clearInterval(tm.iv); tm = { left: st.tsec || 60, run: false, iv: 0 }; C.$('#tmClock').textContent = fmt(tm.left); C.$('#tmClock').classList.remove('low'); C.$('#tmStart').textContent = 'Start'; });
  }

  // ---------- Rules reference (printable) ----------
  function rulesHtml() {
    const ops = S.operators.filter(o => o.variant === 'standard').sort((a, b) => a.side.localeCompare(b.side) || a.name.localeCompare(b.name));
    const row = o => `<tr><td>${esc(o.name)}</td><td>${skillsOf(o).map(k => SKILLS[k].name).join(', ')}</td><td>${roomsOf(o)}</td></tr>`;
    return `<section id="soloRules" class="solo-rules">
      <div class="op-head"><h2>Solo AI rules</h2><button type="button" class="btn ghost small" id="soloPrint">Print the rules</button></div>
      <details class="panel"><summary>Setup</summary><ul>
        <li>AI tactical gadgets: attackers take ${GADGETS.attacker}; defenders take ${GADGETS.defender}.</li>
        <li>Objective placement: roll for the standard or alternate placement.</li>
        <li>Hostage: nobody knows which token is real, you included. The app picks it and reveals it when an attacker gets line of sight to that token.</li>
        <li>Hidden operators: when you defend, you do not use them. AI hidden operators follow the normal rules.</li>
        <li>AI attackers split into two teams, avoiding repeated skills where possible. Each team rolls its own entry room from the rooms with initial entry points, then the entry point. A team with a Hard Breacher may use a red entry point.</li>
        <li>AI defenders set up to score the most in Control, or to bring the most firepower onto the objective room entrances in Bomb and Hostage.</li>
        <li>You keep your activation timer. The AI is not timed.</li>
      </ul></details>
      <details class="panel"><summary>Which AI operator activates</summary><ol>
        <li>At risk of being defeated.</li><li>Can complete, reveal or is carrying an objective.</li><li>Can defeat an enemy that has not activated.</li><li>Can defeat an enemy that has activated.</li><li>Can deny the enemy objective.</li><li>Its team mate has already activated.</li><li>On the main floor.</li><li>Random.</li>
      </ol><p><b>At risk</b> means an enemy with line of sight has expected hits equal to or more than its remaining health.</p></details>
      <details class="panel"><summary>The activation flowchart</summary><ol>
        <li>At risk? Shoot, use a gadget or move to remove the threat.</li>
        <li>Can it complete an objective action? Move by the safest route and do it.</li>
        <li>Escorting the hostage? Move by the safest route towards the exit.</li>
        <li>Can it defeat an enemy? Move to the best protected position and shoot.</li>
        <li>Can it deny the enemy objective? Move to the best protected position that does.</li>
        <li>Otherwise pick a destination: the first task it can do from the list for its side.</li>
        <li>End on Overwatch.</li>
      </ol>
      <p><b>Attacker destinations:</b> disarm a bomb; escort the hostage; get line of sight to an unchecked hostage token; next scoring objective room; overwatch a disarmed bomb; upper floor area if empty; overwatch an enemy route to or from the objective; towards the objective room.</p>
      <p><b>Defender destinations:</b> re-arm a bomb; next scoring objective room; overwatch a bomb; overwatch a hostage token (the app picks one at random, so guarding does not give the real one away); overwatch a hostage token's exit route; upper floor area if empty; overwatch an enemy route to or from the objective; towards the objective room.</p></details>
      <details class="panel"><summary>Actions and movement</summary><ul>
        <li>AI operators move, then take 2 other actions: Shoot, a skill action, Destroy or a tactical gadget (drone, flash, frag). Shoot, skills, Destroy and gadgets may be used during the move if it helps. They end every activation on Overwatch for free.</li>
        <li>They move room to room instead of using movement points: Run 5 moves 3 rooms, Run 2 moves 2 rooms, no Run moves 1 room. Upper floor areas count as rooms.</li>
        <li>They enter a room by the entrance that links it to the room before, and may set up anywhere in it they could reach without entering an overwatching enemy's line of sight.</li>
        <li>If an enemy token is in the way, they remove it with a Destroy action or gadget, or follow its rules, which may end the move.</li>
        <li>Unless attacking, they route around enemy Overwatch and set up in the best protection, ready to do any objective action. If they must enter an overwatching enemy's line of sight, place them in the first space that would trigger the Riposte, in the best protection (leaning counts). The enemy gets its Riposte after the move and after the shot, as normal.</li>
        <li>A move may be split. Repositioning inside a room after an action counts as another room of movement.</li>
        <li>Tactical gadgets used while moving must be used out of enemy line of sight, to avoid a Riposte.</li>
        <li>After a fight, if still in an overwatching enemy's line of sight, they stay put unless they can move without triggering a Riposte.</li>
        <li>Special gadget actions are ignored. Passive gadget abilities and gadgets placed at setup still apply. AI skills replace the rest.</li>
      </ul></details>
      <details class="panel"><summary>Shoot check</summary><p>Add the average hits of the dice the shooter rolls at that range: yellow 1, orange 1.5, red 2. Against a protected target, leave out dice with a lightning symbol, then subtract 2 for light or 3 for heavy protection. A shield, or an AI Tank next to the target, is a source of light protection; two sources make heavy protection. If the result is equal to or more than the target's remaining health, the AI shoots. If the AI would take a Riposte first, run the check the other way: it only goes ahead if its remaining health is more than the enemy's result.</p></details>
      <details class="panel"><summary>Defeated AI operators</summary><p>The first time an AI operator is defeated, at the end of that activation it comes back with half its health (rounded down), activated and on Overwatch, one room away from where it fell, along a valid route. You choose if there are several rooms. If it fell in an attacker setup space or the upper floor, it goes to the upper floor area, or any outside space if that is full. Place it out of enemy line of sight, in the best protection, without a Located marker. A Medic in the room brings it back at full health. The second time, it is out. On Recruit difficulty, it is out the first time.</p></details>
      <details class="panel"><summary>AI skills</summary><ul>${Object.values(SKILLS).map(k => `<li><b>${esc(k.name)}</b> (${k.kind}): ${esc(k.text)}</li>`).join('')}</ul><p>Skill actions and reactions spend a charge cube from the operator, if it started with charges. When it runs out, it loses that skill. An operator that started with no charges never runs out.</p></details>
      <details class="panel"><summary>Operator skills table</summary><table class="solo-table"><thead><tr><th>Operator</th><th>AI skills</th><th>Rooms</th></tr></thead><tbody>
        <tr><th colspan="3">Attackers</th></tr>${ops.filter(o => o.side === 'attacker').map(row).join('')}
        <tr><th colspan="3">Defenders</th></tr>${ops.filter(o => o.side === 'defender').map(row).join('')}
      </tbody></table><p class="small muted">Alternates use the same skills. Recruits have none.</p></details>
      <details class="panel"><summary>What this version changes</summary><ul>
        <li>Shoot check leaves out lightning dice against protected targets, as the rulebook does. The original only subtracted protection, which overrated shots.</li>
        <li>"At risk" is defined: an enemy with line of sight could defeat it.</li>
        <li>The hostage stays secret from everyone. The app picks the real token, and AI defenders guard a token chosen at random, so following the AI's moves never gives it away.</li>
        <li>Doc and Finka gain the Medic skill. The original described Medic but gave it to no operator.</li>
        <li>The 20% and 50% chances, Fire or Gas, and random picks are rolled for you, so no extra dice are needed.</li>
        <li>You keep your activation timer, and there is a Recruit difficulty where defeated AI operators stay out.</li>
      </ul></details>
      <details class="panel" open><summary>Credits</summary><p>Based on <a href="${SOURCE}" target="_blank" rel="noopener">6: Siege AI Rules v1.1 (with flowchart)</a> by HenryTheSecond on BoardGameGeek. <a href="${PDF}" download>Download the original PDF</a>. This version is a fan adaptation, not official.</p></details>
    </section>`;
  }
  function bindRules() {
    const b = C.$('#soloPrint');
    if (!b) return;
    b.addEventListener('click', () => {
      const ds = C.$$('#soloRules details'), was = ds.map(d => d.open);
      ds.forEach(d => { d.open = true; });
      document.body.classList.add('print-solo');
      const done = () => { document.body.classList.remove('print-solo'); ds.forEach((d, i) => { d.open = was[i]; }); window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      window.print();
      setTimeout(done, 1500);
    });
  }

  function view() {
    st = load();
    if (st.phase === 'game' && st.ai.every(a => op(a.id))) gameView(); else { st.phase = 'setup'; setupView(); }
  }
  S.solo = { install(ctx) { C = ctx; C.views.solo = view; }, skillsOf, SKILLS };
})();
