/* The calculator page. Damage and speed come from game.js, which runs the Pokémon Showdown engine on our game's data.
   Layout and features after the Pokémon Null calculator. */
(function () {
  'use strict';
  const D = CALC_DATA, $ = id => document.getElementById(id);
  const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const LABEL = { hp: 'HP', atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def', spe: 'Speed' };
  const SHORT = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
  const STATUS = [['', 'Healthy'], ['psn', 'Poisoned'], ['tox', 'Badly Poisoned'], ['brn', 'Burned'], ['par', 'Paralyzed'], ['slp', 'Asleep'], ['frz', 'Frozen']];
  const CATS = ['Physical', 'Special', 'Status'], CAT = { P: 'Physical', S: 'Special', '-': 'Status' };
  const ZONES = [['team', 'Team'], ['box', 'Box'], ['box2', 'Box 2'], ['trash', 'Trash']];
  // abilities with something to switch on or off
  const SWITCH = {
    'Flash Fire': 'Flash Fire is lit', 'Intimidate': 'Lowers the foe’s Attack', 'Slow Start': 'First five turns', 'Stakeout': 'Foe just switched in', 'Unburden': 'Item is used up', 'Analytic': 'Moves last',
    'Protosynthesis': 'Boosted by Booster Energy', 'Quark Drive': 'Boosted by Booster Energy', 'Plus': 'Partner has Plus or Minus', 'Minus': 'Partner has Plus or Minus', 'Intrepid Sword': 'Attack boost', 'Dauntless Shield': 'Defense boost',
    'Hunger Switch': 'Hangry form'
  };
  const KINDS = [['counter', 'Hard counter'], ['wall', 'Walls it'], ['ohko', 'Always OHKOs'], ['mohko', 'Might OHKO'], ['gets', 'Always gets OHKO’d'], ['mgets', 'Might get OHKO’d'], ['both', 'Both always OHKO'], ['mboth', 'Both might OHKO']];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toID = s => String(s || '').toLowerCase().replace(/♀/g, 'f').replace(/♂/g, 'm').normalize('NFD').replace(/[^a-z0-9]/g, '');
  const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9♀♂]+/g, ' ').trim();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const copy = x => JSON.parse(JSON.stringify(x));
  const option = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;
  function index(table) { const o = {}; Object.keys(table).forEach(k => { o[toID(k)] = k; }); return o; }
  const BY = { species: index(D.species), items: index(D.items), moves: index(D.moves) };
  Object.keys(D.species).forEach(k => { const id = toID(Game.engineName(k)); if (!BY.species[id]) BY.species[id] = k; });
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  // ------------------------------------------------------------------ Pokémon
  function blank(sp, lv) { return { species: sp, level: lv || 50, nature: 'Hardy', ability: D.species[sp].a[0], item: '', moves: ['', '', '', ''], ivs: {}, boosts: {}, status: '' }; }
  const BOSS = { atk: 2, def: 2, spa: 2, spd: 2, spe: 2 };  // what Tatsugiri's Commander gives Dondozo
  function fromSet(s) {
    const m = blank(s[0], s[1]);
    Object.assign(m, { item: s[2], ability: s[3], nature: s[4], moves: [0, 1, 2, 3].map(q => s[5][q] || '') });
    if (s[2] === 'Booster Energy') m.on = true;
    return m;
  }
  // what was saved or read from a file, made safe to use; null when it is no Pokémon of ours
  function clean(x) {
    if (!x || !D.species[x.species]) return null;
    const m = blank(x.species, clamp(parseInt(x.level, 10) || 1, 1, 100));
    if (D.natures[x.nature]) m.nature = x.nature;
    if (typeof x.ability === 'string' && x.ability) m.ability = x.ability;
    if (D.items[x.item]) m.item = x.item;
    m.moves = [0, 1, 2, 3].map(q => x.moves && D.moves[x.moves[q]] ? x.moves[q] : '');
    STATS.forEach(k => {
      if (x.ivs && x.ivs[k] != null) m.ivs[k] = clamp(parseInt(x.ivs[k], 10) || 0, 0, 31);
      if (x.boosts && x.boosts[k] && k !== 'hp') m.boosts[k] = clamp(parseInt(x.boosts[k], 10) || 0, -6, 6);
    });
    if (STATUS.some(s => s[0] === x.status)) m.status = x.status;
    ['hp', 'toxic', 'friend'].forEach(k => { if (x[k] != null && !isNaN(x[k])) m[k] = +x[k]; });
    ['on', 'charge', 'focus'].forEach(k => { if (typeof x[k] === 'boolean') m[k] = x[k]; });
    ['nick', 'gender', 'id'].forEach(k => { if (typeof x[k] === 'string' && x[k]) m[k] = x[k].slice(0, 40); });
    if (x.grave) m.grave = true;
    if (x.was && D.species[x.was.s] && typeof x.was.a === 'string') m.was = { s: x.was.s, a: x.was.a };
    return m;
  }

  const old = store('rnb-calc') || {}, kept = store('rnb-calc2');
  const S = kept || { boxes: { team: [], box: (old.box || []).filter(m => !m.dead), box2: [], trash: (old.box || []).filter(m => m.dead) }, t: old.t };
  const boxes = {}; ZONES.forEach(z => { boxes[z[0]] = ((S.boxes || {})[z[0]] || []).map(clean).filter(Boolean); });
  const notes = S.notes || {}, view = Object.assign({ theme: 'dark', hide: {}, cc: false }, store('rnb-calc-view'));
  const all = () => boxes.team.concat(boxes.box, boxes.box2);
  function where(m) { for (const z of ZONES) { const j = boxes[z[0]].indexOf(m); if (j >= 0) return { z: z[0], j: j, name: z[1] }; } return null; }

  let tr = D.trainers[S.t] ? S.t : 0, at = 0, foes = [], field = null, mons = [null, null], opt = [[{}, {}, {}, {}], [{}, {}, {}, {}]], origin = ['', ''], pick = [0, 0], locked = false, R = [[], []];
  mons[0] = S.at && boxes[S.at[0]] && boxes[S.at[0]][S.at[1]] || boxes.team[0] || boxes.box[0] || Object.assign(blank('Turtwig', 5), { ability: 'Shell Armor', moves: ['Tackle', '', '', ''] });
  let saving = 0, known = '';  // known: this tab's state as last written, or as read from another tab
  function state() { const w = where(mons[0]); return { boxes: boxes, t: tr, notes: notes, at: w ? [w.z, w.j] : null }; }
  function write() { const s = state(), j = JSON.stringify(s); if (j !== known) { known = j; store('rnb-calc2', s); } }
  function save() { clearTimeout(saving); saving = setTimeout(write, 150); }
  window.addEventListener('pagehide', write);
  // another tab changed the boxes or the notes: take them over
  window.addEventListener('storage', ev => {
    if (ev.key !== 'rnb-calc2' || !ev.newValue) return;
    let x; try { x = JSON.parse(ev.newValue); } catch (e) { return; }
    if (JSON.stringify(x.boxes) === JSON.stringify(boxes) && JSON.stringify(x.notes) === JSON.stringify(notes)) return;
    clearTimeout(saving); const w = where(mons[0]), m = mons[0];
    ZONES.forEach(z => { boxes[z[0]].splice(0, Infinity, ...((x.boxes || {})[z[0]] || []).map(clean).filter(Boolean)); });
    Object.keys(notes).forEach(k => delete notes[k]); Object.assign(notes, x.notes); if ($('notetext') !== document.activeElement) $('notetext').value = notes[noteKey()] || '';
    const same = w && (m.id ? ZONES.flatMap(z => boxes[z[0]]).find(y => y.id === m.id) : (boxes[w.z][w.j] || {}).species === m.species ? boxes[w.z][w.j] : null);
    if (same) { ['boosts', 'on', 'charge', 'focus', 'types', 'fainted'].forEach(k => { if (m[k] !== undefined) same[k] = m[k]; }); mons[0] = same; }
    update(true); clearTimeout(saving); known = JSON.stringify(state());
  });

  let sprites = typeof SPRITES === 'undefined' ? null : SPRITES;
  const NONE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const sprite = sp => `<img src="${sprites && sprites[toID(sp)] || NONE}" alt="">`;

  // ------------------------------------------------------------------ searchable lists
  let pop = null;
  function closeList(back) { if (!pop) return; const b = pop.btn; pop.box.remove(); b.setAttribute('aria-expanded', 'false'); pop = null; if (back) b.focus(); }
  function openList(btn, label, list, choose) {
    if (pop && pop.btn === btn) { closeList(true); return; }
    closeList();
    const box = document.createElement('div'); box.className = 'pop';
    box.innerHTML = `<input type="text" role="combobox" aria-expanded="true" aria-controls="poplist" aria-autocomplete="list" aria-label="${esc(label)}" placeholder="Type to search" autocomplete="off" autocapitalize="off" spellcheck="false"><ul id="poplist" role="listbox" aria-label="${esc(label)}"></ul>`;
    btn.parentNode.appendChild(box); btn.setAttribute('aria-expanded', 'true');
    const input = box.firstChild, ul = box.lastChild; let shown = [], cur = 0;
    pop = { box: box, btn: btn };
    function mark(n) {
      cur = clamp(n, 0, Math.max(0, shown.length - 1));
      [...ul.children].forEach((li, j) => { li.classList.toggle('at', j === cur && !!shown.length); li.setAttribute('aria-selected', j === cur && !!shown.length ? 'true' : 'false'); });
      const li = ul.children[cur]; if (li && shown.length) { li.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li.id); }
    }
    function draw() {
      const words = plain(input.value).split(' ').filter(Boolean);
      let hits = list;
      if (words.length) {
        const rank = [[], [], []];
        list.forEach(x => { if (words.every(w => x.s.indexOf(w) >= 0)) rank[x.s.indexOf(words[0]) === 0 ? 0 : x.s.indexOf(' ' + words[0]) >= 0 ? 1 : 2].push(x); });
        hits = rank[0].concat(rank[1], rank[2]);
      }
      shown = hits.slice(0, 80);
      ul.innerHTML = shown.map((x, j) => `<li id="pop${j}" role="option" data-j="${j}"><span>${esc(x.t)}</span><span>${esc(x.sub || '')}</span></li>`).join('') + (hits.length > 80 ? `<li class="none"><span>${hits.length - 80} more, keep typing</span></li>` : hits.length ? '' : '<li class="none"><span>Nothing found</span></li>');
      mark(0); ul.scrollTop = 0;
    }
    function take(j) { const x = shown[j]; closeList(true); if (x) choose(x.v); }
    input.addEventListener('input', draw);
    input.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') mark(cur + 1); else if (ev.key === 'ArrowUp') mark(cur - 1); else if (ev.key === 'Enter') take(cur); else if (ev.key === 'Escape') closeList(true); else if (ev.key === 'Tab') { closeList(); return; } else return;
      ev.preventDefault(); ev.stopPropagation();
    });
    ul.addEventListener('mousedown', ev => ev.preventDefault());
    ul.addEventListener('click', ev => { const li = ev.target.closest('li[data-j]'); if (li) take(+li.dataset.j); });
    draw(); input.focus();
    const r = box.getBoundingClientRect(); if (r.right > document.documentElement.clientWidth - 8) { box.style.left = 'auto'; box.style.right = '0'; }
  }
  document.addEventListener('mousedown', ev => { if (pop && !pop.box.contains(ev.target) && !pop.btn.contains(ev.target)) closeList(); });

  const trainerName = t => t.n + (t.d ? ' [Double]' : ''), shortName = t => t.n.replace(/ \((.*)\)$/, ', $1');
  const SETS = [];
  (function () {
    const by = {};
    D.trainers.forEach((t, i) => t.m.forEach((m, j) => (by[m[0]] = by[m[0]] || []).push({ v: { t: i, m: j }, t: `${m[0]} (${shortName(t)})`, sub: `${D.splits[t.s][0]}, Lv ${m[1]}`, s: plain(`${m[0]} ${t.n} ${t.a} split ${t.s}`) })));
    Object.keys(D.species).sort((a, b) => a.localeCompare(b)).forEach(sp => { (by[sp] || []).forEach(x => SETS.push(x)); SETS.push({ v: { sp: sp }, t: `${sp} (Blank Set)`, sub: '', s: plain(`${sp} blank set`) }); });
  })();
  const MOVES = [{ v: '', t: '(No Move)', s: 'no move none' }].concat(Object.keys(D.moves).sort().map(n => ({ v: n, t: n, sub: `${D.moves[n].t}, ${CAT[D.moves[n].c]}${D.moves[n].bp > 1 ? ', ' + D.moves[n].bp : ''}`, s: plain(n) })));
  const setList = i => (i ? [] : ZONES.slice(0, 3).flatMap(z => boxes[z[0]].map(m => ({ v: { mon: m }, t: `${m.nick || m.species} (${z[1]})`, sub: (m.nick ? m.species + ', ' : '') + 'Lv ' + m.level, s: plain(`${m.species} ${m.nick || ''} ${z[1]}`) })))).concat(SETS);

  // ------------------------------------------------------------------ the two Pokémon panels
  const el = [{}, {}];
  const ALL_ABILITIES = [...new Set(Object.keys(D.species).flatMap(n => D.species[n].a).concat(D.trainers.flatMap(t => t.m.map(m => m[3]))))].filter(Boolean).sort();
  const USED = {}; D.trainers.forEach(t => t.m.forEach(m => (USED[m[0]] = USED[m[0]] || new Set()).add(m[3])));
  // the abilities it can have in our game: the player's, and those a trainer gives it
  const own = n => { const s = D.species[n]; return s.a.filter((a, j) => s.n == null || j < s.n || USED[n] && USED[n].has(a)); };
  const formes = {}; Object.keys(D.species).forEach(n => (formes[D.species[n].k] = formes[D.species[n].k] || []).push(n));
  function build(i) {
    const n = 'p' + i, stages = [6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6].map(v => option(v, v > 0 ? '+' + v : v ? '−' + -v : '--', !v)).join('');
    const natures = Object.keys(D.natures).sort().map(x => { const y = D.natures[x]; return option(x, x + (y[0] ? ` (+${SHORT[y[0]]}, −${SHORT[y[1]]})` : '')); }).join('');
    $(n).innerHTML = `<legend>Pokémon ${i + 1} <span data-r="sprite"></span></legend>
      <div class="tabs">${[['type', 'Type'], ['stats', 'Stats'], ['hp', 'HP'], ['moves', 'Moves']].map(x => `<button type="button" data-hide="${x[0]}" aria-expanded="true">${x[1]}</button>`).join('')}</div>
      <div class="combo"><button type="button" data-r="set" data-open="set" aria-haspopup="listbox" aria-expanded="false"></button></div>
      <div class="grp" data-g="type">
        <div class="row"><label for="${n}t0">Type</label><select id="${n}t0" data-r="t0" data-k="type">${D.types.map(t => option(t, t)).join('')}</select><select data-r="t1" data-k="type" aria-label="Second type">${option('', '(none)') + D.types.map(t => option(t, t)).join('')}</select><a class="right" data-r="dex" target="_blank" rel="noopener">Pokédex entry</a></div>
        <div class="row" data-r="formrow"><label for="${n}f">Forme</label><select id="${n}f" class="wide" data-r="form" data-k="form"></select></div>
        <div class="row"><label for="${n}g">Gender</label><select id="${n}g" data-r="gender" data-k="gender">${option('', '--') + option('M', 'Male') + option('F', 'Female') + option('N', 'Genderless')}</select></div>
        <div class="row"><label for="${n}l">Level</label><input id="${n}l" type="number" inputmode="numeric" min="1" max="100" data-r="level" data-k="level"></div>
      </div>
      <div class="grp" data-g="stats"><table class="stats"><thead><tr><td></td><th scope="col">Base</th><th scope="col">IVs</th><td></td><td></td><td></td></tr></thead><tbody>${STATS.map(k => `<tr>
        <th scope="row"><span data-r="lab-${k}">${LABEL[k]}</span></th><td><input type="number" inputmode="numeric" min="1" max="255" data-r="base-${k}" data-k="base" data-s="${k}" aria-label="${LABEL[k]} base stat"></td>
        <td><input type="number" inputmode="numeric" min="0" max="31" data-r="iv-${k}" data-k="iv" data-s="${k}" aria-label="${LABEL[k]} IV"></td><td class="tot" data-r="st-${k}"></td>
        <td>${k === 'hp' ? '' : `<select data-r="b-${k}" data-k="stage" data-s="${k}" aria-label="${LABEL[k]} stage">${stages}</select>`}</td><td data-r="now-${k}"></td></tr>`).join('')}</tbody></table></div>
      <div class="grp" data-g="more">
        <div class="row"><label for="${n}n">Nature</label><select id="${n}n" class="wide" data-r="nature" data-k="nature">${natures}</select></div>
        <div class="row"><label for="${n}a">Ability</label><select id="${n}a" class="wide" data-r="ability" data-k="ability"></select></div>
        <div class="extra" data-r="extra"></div>
        <div class="row"><label for="${n}i">Item</label><select id="${n}i" class="wide" data-r="item" data-k="item">${option('', '(none)') + Object.keys(D.items).sort().map(x => option(x, x)).join('')}</select></div>
        <div class="row"><label for="${n}s">Status</label><select id="${n}s" class="wide" data-r="status" data-k="status">${STATUS.map(x => option(x[0], x[1])).join('')}</select><select data-r="toxic" data-k="toxic" aria-label="Turns badly poisoned">${[1, 2, 3, 4, 5, 6, 7].map(x => option(x, x + '/16')).join('')}</select></div>
        <div class="row"><button type="button" class="btn" data-r="salt" data-side="saltCure" aria-pressed="false">Salt Cure</button></div>
      </div>
      <div class="grp" data-g="hp">
        <div class="row"><label for="${n}h">Current HP</label><input id="${n}h" type="number" inputmode="numeric" min="1" data-r="hp" data-k="hp"><span>/<span data-r="maxhp"></span></span> ( <input type="number" inputmode="numeric" min="1" max="100" data-r="pc" data-k="pc" aria-label="HP in percent">%)</div>
        <div class="bar" data-r="bar" aria-hidden="true"><i></i></div>
      </div>
      <div class="grp" data-g="moves">${[0, 1, 2, 3].map(q => `<div class="mv" data-q="${q}"><div class="combo"><button type="button" data-r="m${q}" data-open="move" aria-haspopup="listbox" aria-expanded="false" aria-label="Move ${q + 1}"></button></div>
        <input type="number" inputmode="numeric" min="0" max="999" data-r="bp${q}" data-k="bp" aria-label="Power of move ${q + 1}"><select data-r="mt${q}" data-k="mtype" aria-label="Type of move ${q + 1}">${D.types.map(t => option(t, t)).join('')}</select>
        <select data-r="mc${q}" data-k="mcat" aria-label="Category of move ${q + 1}">${CATS.map(c => option(c, c)).join('')}</select><button type="button" class="pill" data-r="cr${q}" data-crit="1" aria-pressed="false">Crit</button><div class="more" data-r="x${q}" hidden></div></div>`).join('')}</div>`;
    $(n).querySelectorAll('[data-r]').forEach(e => { el[i][e.dataset.r] = e; });
    Object.keys(view.hide).forEach(k => { if (k[0] === String(i) && view.hide[k]) fold(i, k.slice(1), true); });
  }
  function fold(i, g, hide) {
    const root = $('p' + i); root.querySelector(`[data-g="${g}"]`).hidden = hide;
    root.querySelector(`[data-hide="${g}"]`).setAttribute('aria-expanded', String(!hide)); view.hide[i + g] = hide;
  }
  // numbers being typed are left alone
  function put(e, v) { if (e !== document.activeElement && e.value !== String(v)) e.value = v; }
  function setText(i) {
    const m = mons[i], w = !i && where(m);
    return w ? `${m.nick ? m.nick + ', ' : ''}${m.species} (${w.name})` : origin[i] ? `${m.species} (${origin[i]})` : `${m.species} (Blank Set)`;
  }
  function sync(i) {
    const m = mons[i], E = el[i], sp = D.species[m.species], ty = m.types || sp.t, st = Game.stats(m), nat = D.natures[m.nature] || [];
    if (E.shown !== m.species) {
      E.shown = m.species; E.sprite.innerHTML = sprite(m.species); E.dex.href = '../dex/index.html#pokemon/' + ((D.dex || {})[m.species] || toID(m.species));
      const f = formes[sp.k]; E.formrow.hidden = f.length < 2; E.form.innerHTML = f.map(x => option(x, x)).join(''); E.form.value = m.species;
      const mine = own(m.species); E.ability.innerHTML = `<optgroup label="${esc(m.species)}">${mine.map(a => option(a, a)).join('')}</optgroup><optgroup label="Every other ability">${ALL_ABILITIES.filter(a => mine.indexOf(a) < 0).map(a => option(a, a)).join('')}</optgroup>`;
    }
    E.set.textContent = setText(i);
    put(E.t0, ty[0]); put(E.t1, ty[1] || ''); put(E.gender, m.gender || ''); put(E.level, m.level); put(E.nature, m.nature); put(E.ability, m.ability); put(E.item, m.item || ''); put(E.status, m.status || '');
    E.toxic.hidden = m.status !== 'tox'; put(E.toxic, m.toxic || 1);
    STATS.forEach((k, j) => {
      put(E['base-' + k], m.base && m.base[k] != null ? m.base[k] : sp.s[j]); put(E['iv-' + k], m.ivs[k] == null ? 31 : m.ivs[k]); E['st-' + k].textContent = st[k];
      E['lab-' + k].className = nat[0] === k ? 'up' : nat[1] === k ? 'down' : '';
      if (k === 'hp') return;
      put(E['b-' + k], m.boosts[k] || 0); if (k !== 'spe') E['now-' + k].textContent = m.boosts[k] ? Game.staged(st[k], m.boosts[k]) : '';
    });
    const hp = m.hp == null ? st.hp : Math.min(m.hp, st.hp), pc = Math.round(100 * hp / st.hp);
    put(E.hp, hp); E.hp.max = st.hp; E.maxhp.textContent = st.hp; put(E.pc, clamp(pc, 1, 100)); E.bar.firstChild.style.width = 100 * hp / st.hp + '%'; E.bar.className = 'bar' + (pc <= 20 ? ' low' : pc <= 50 ? ' mid' : '');
    E.salt.setAttribute('aria-pressed', String(!!field.sides[i].saltCure));
    extras(i); [0, 1, 2, 3].forEach(q => syncMove(i, q));
  }
  function extras(i) {
    const m = mons[i], on = m.on == null ? !!Game.startsOn[m.ability] : m.on, has = n => m.moves.indexOf(n) >= 0; let h = '';
    if (SWITCH[m.ability]) h += `<label><input type="checkbox" data-c="on"${on ? ' checked' : ''}>${SWITCH[m.ability]}</label>`;
    if (m.ability === 'Supreme Overlord' || has('Last Respects')) h += `<label>Fainted allies <select data-c="fainted">${[0, 1, 2, 3, 4, 5].map(n => option(n, n, n === (m.fainted || 0))).join('')}</select></label>`;
    if (has('Charge') || /^(Electromorphosis|Wind Power)$/.test(m.ability)) h += `<label><input type="checkbox" data-c="charge"${m.charge ? ' checked' : ''}>Charged</label>`;
    if (has('Focus Energy') || m.focus || m.item === 'Lansat Berry') h += `<label><input type="checkbox" data-c="focus"${m.focus ? ' checked' : ''}>Focus Energy</label>`;
    if (el[i].extra.innerHTML !== h && !el[i].extra.contains(document.activeElement) || !h) el[i].extra.innerHTML = h;
  }
  function syncMove(i, q) {
    const E = el[i], n = mons[i].moves[q], d = D.moves[n], o = opt[i][q], x = R[i] && R[i][q];
    E['m' + q].textContent = n || '(No Move)';
    ['bp', 'mt', 'mc', 'cr'].forEach(k => { E[k + q].disabled = !d; });
    E['cr' + q].setAttribute('aria-pressed', String(!!o.crit)); E['cr' + q].disabled = !d || d.c === '-';
    put(E['bp' + q], !d ? 0 : o.bp || (d.c === '-' ? 0 : d.bp > 1 ? d.bp : x && x.result.rawDesc.moveBP || 0)); put(E['mt' + q], o.type || (d ? d.t : 'Normal')); put(E['mc' + q], o.cat || (d ? CAT[d.c] : 'Status'));
    const hits = d && Game.hitChoices(n), power = d && Game.varies[n]; let h = '';
    if (hits) h += `<select data-x="hits" aria-label="How many hits">${option('', 'Usual hits') + hits.map(v => option(v, v === 1 ? '1 hit' : v + ' hits', v === o.hits)).join('')}</select>`;
    if (power && n !== 'Last Respects') h += `<select data-x="bp" aria-label="Power">${power.map((v, j) => option(j, v.t, v.bp === (o.bp || Game.usual(n)))).join('')}</select>`;
    const box = E['x' + q]; if (!box.contains(document.activeElement)) { if (box.innerHTML !== h) box.innerHTML = h; box.hidden = !h; }
  }
  function become(i, sp) {  // another forme: same Pokémon, its own stats, types and ability
    const m = mons[i], from = m.species; m.species = sp; delete m.types; delete m.base;
    if (m.was && m.was.s === sp) { m.ability = m.was.a; delete m.was; delete m.on; }  // back to the forme it came from
    else if (D.species[sp].a.indexOf(m.ability) < 0) { if (!m.was) m.was = { s: from, a: m.ability }; m.ability = D.species[sp].a[0]; delete m.on; }
  }
  // Stat stages and the like end when a Pokémon leaves the field. HP and status stay.
  function fresh(m) { m.boosts = m.boss ? Object.assign({}, BOSS) : {}; ['on', 'charge', 'focus', 'types'].forEach(k => delete m[k]); if (m.item === 'Booster Energy') m.on = true; return m; }
  function load(i, m, from) {
    if (m !== mons[i]) { if (mons[i]) fresh(mons[i]); fresh(m); if (field) ['saltCure', 'leechSeed', 'foresight', 'powerTrick'].forEach(k => delete field.sides[i][k]); }
    mons[i] = m; origin[i] = from || ''; opt[i] = [{}, {}, {}, {}]; locked = false;
  }
  const capHP = m => { if (m.hp != null && m.hp >= Game.stats(m).hp) m.hp = null; };

  function onEdit(i, ev) {
    const t = ev.target, k = t.dataset.k, m = mons[i], done = ev.type === 'change', num = (lo, hi, or) => { let v = parseInt(t.value, 10); if (isNaN(v)) { if (!done) return null; v = or; } v = clamp(v, lo, hi); if (done) t.value = v; return v; };
    const q = t.closest('.mv') ? +t.closest('.mv').dataset.q : -1; let v;
    if (t.dataset.c) { m[t.dataset.c] = t.type === 'checkbox' ? t.checked : +t.value; }
    else if (t.dataset.x === 'hits') opt[i][q].hits = +t.value || undefined;
    else if (t.dataset.x === 'bp') { const x = Game.varies[m.moves[q]][+t.value]; opt[i][q].bp = x.bp === Game.usual(m.moves[q]) ? undefined : x.bp; }
    else if (!k || t.tagName === 'INPUT' && t.type === 'text') return;
    else if (k === 'type') { const a = el[i].t0.value, b = el[i].t1.value, own = D.species[m.species].t; m.types = b && b !== a ? [a, b] : [a]; if (m.types.join() === own.join()) delete m.types; }
    else if (k === 'form') become(i, t.value);
    else if (k === 'gender') { if (t.value) m.gender = t.value; else delete m.gender; }
    else if (k === 'level') { if ((v = num(1, 100, m.level)) === null) return; m.level = v; if (done) capHP(m); }
    else if (k === 'base') { const s = t.dataset.s, own = D.species[m.species].s[STATS.indexOf(s)]; if ((v = num(1, 255, own)) === null) return; m.base = m.base || {}; if (v === own) delete m.base[s]; else m.base[s] = v; if (!Object.keys(m.base).length) delete m.base; if (done) capHP(m); }
    else if (k === 'iv') { if ((v = num(0, 31, 31)) === null) return; if (v === 31) delete m.ivs[t.dataset.s]; else m.ivs[t.dataset.s] = v; if (done) capHP(m); }
    else if (k === 'stage') { v = +t.value; if (v) m.boosts[t.dataset.s] = v; else delete m.boosts[t.dataset.s]; }
    else if (k === 'nature') m.nature = t.value;
    else if (k === 'ability') { m.ability = t.value; delete m.on; if (m.item === 'Booster Energy') m.on = true; }
    else if (k === 'item') { m.item = t.value; if (/^(Protosynthesis|Quark Drive)$/.test(m.ability)) m.on = m.item === 'Booster Energy'; }
    else if (k === 'status') { m.status = t.value; if (m.status !== 'tox') delete m.toxic; }
    else if (k === 'toxic') m.toxic = +t.value;
    else if (k === 'hp') { const full = Game.stats(m).hp; if ((v = num(1, full, full)) === null) return; m.hp = v === full ? null : v; }
    else if (k === 'pc') { const full = Game.stats(m).hp; if ((v = num(1, 100, 100)) === null) return; m.hp = v === 100 ? null : Math.max(1, Math.floor(full * v / 100)); }
    else if (k === 'bp') { if ((v = num(0, 999, 0)) === null) return; const d = D.moves[m.moves[q]]; opt[i][q].bp = v && v !== d.bp ? v : undefined; }
    else if (k === 'mtype') opt[i][q].type = t.value === D.moves[m.moves[q]].t ? undefined : t.value;
    else if (k === 'mcat') opt[i][q].cat = t.value === CAT[D.moves[m.moves[q]].c] ? undefined : t.value;
    else return;
    if (k === 'ability' || k === 'form') bring(i);
    update();
  }
  [0, 1].forEach(i => {
    const P = $('p' + i);
    P.addEventListener('input', ev => { if (ev.target.type === 'number') onEdit(i, ev); });
    P.addEventListener('change', ev => onEdit(i, ev));
    P.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.open === 'set') openList(b, 'Pokémon', setList(i), v => chooseSet(i, v));
      else if (b.dataset.open === 'move') { const q = +b.closest('.mv').dataset.q; openList(b, 'Move ' + (q + 1), MOVES, v => { mons[i].moves[q] = v; opt[i][q] = {}; if (pick[0] === i && pick[1] === q) locked = false; update(); }); }
      else if (b.dataset.crit) { const o = opt[i][+b.closest('.mv').dataset.q]; o.crit = !o.crit; update(); }
      else if (b.dataset.side) { field.sides[i][b.dataset.side] = !field.sides[i][b.dataset.side]; update(); }
      else if (b.dataset.hide) { fold(i, b.dataset.hide, b.getAttribute('aria-expanded') === 'true'); store('rnb-calc-view', view); }
    });
  });
  function chooseSet(i, v) {
    if (v.mon) load(0, v.mon);
    else if (v.sp) load(i, blank(v.sp, i ? mons[1].level : mons[0].level));
    else if (i) { openTrainer(v.t, v.m); return; }
    else load(0, fromSet(D.trainers[v.t].m[v.m]), shortName(D.trainers[v.t]));
    if (i && v.sp) at = -1;
    bring(i); update(true);
  }

  // ------------------------------------------------------------------ field
  const WEATHER = [['', 'None'], ['Sun', 'Sun'], ['Rain', 'Rain'], ['Sandstorm', 'Sand'], ['Hail', 'Hail']], HARD = [['Harsh Sunshine', 'Harsh Sunshine'], ['Heavy Rain', 'Heavy Rain'], ['Strong Winds', 'Strong Winds']];
  const TERRAIN = [['Electric', 'Electric Terrain'], ['Grassy', 'Grassy Terrain'], ['Misty', 'Misty Terrain'], ['Psychic', 'Psychic Terrain']];
  const ROOMS = [['trickRoom', 'Trick Room'], ['magicRoom', 'Magic Room'], ['wonderRoom', 'Wonder Room']], AURAS = [['darkAura', 'Dark Aura'], ['fairyAura', 'Fairy Aura'], ['auraBreak', 'Aura Break']];
  const RUIN = [['sword', 'Sword'], ['tablets', 'Tablets'], ['vessel', 'Vessel'], ['beads', 'Beads of Ruin']];
  const SIDE = [['protect', 'Protect'], ['leechSeed', 'Leech Seed'], ['trapped', 'Magma Storm'], ['swamp', 'Swamp'], ['foresight', 'Foresight'], ['tailwind', 'Tailwind'], ['powerTrick', 'Power Trick'], ['auroraVeil', 'Aurora Veil'], ['switching', 'Switching Out']];
  const PARTNER = [['helpingHand', 'Helping Hand'], ['friendGuard', 'Friend Guard'], ['flowerGift', 'Flower Gift'], ['battery', 'Battery'], ['powerSpot', 'Power Spot'], ['steelySpirit', 'Steely Spirit']];
  const press = (on, attrs, text) => `<button type="button" ${attrs} aria-pressed="${on ? 'true' : 'false'}">${text}</button>`;
  function drawField() {
    const choice = (key, list, cls) => `<div class="seg${cls ? ' ' + cls : ''}">${list.map(x => press((field[key] || '') === x[0], `data-one="${key}" data-v="${x[0]}"`, x[1])).join('')}</div>`;
    const toggles = list => `<div class="seg">${list.map(x => press(field[x[0]], `data-any="${x[0]}"`, x[1])).join('')}</div>`;
    const side = i => {
      const s = field.sides[i], b = x => press(s[x[0]], `data-side="${i}" data-v="${x[0]}"`, x[1]), sp = [0, 1, 2, 3].map(n => press((s.spikes || 0) === n, `data-side="${i}" data-spikes="${n}"`, n === 3 ? '3 Spikes' : n)), sc = [b(['reflect', 'Reflect']), b(['lightScreen', 'Light Screen'])];
      return `<div class="pills" role="group" aria-label="Side of Pokémon ${i + 1}">${b(['sr', 'Stealth Rock'])}<div class="seg">${(i ? sp.reverse() : sp).join('')}</div><div class="seg">${(i ? sc.reverse() : sc).join('')}</div>${SIDE.concat(field.doubles ? PARTNER : [], s.fog === undefined ? [] : [['fog', 'Fog']]).map(b).join('')}<button type="button" class="gray" data-export="${i}">Export</button></div>`;
    };
    $('field').innerHTML = `<legend>Field</legend><div class="seg">${press(!field.doubles, 'data-doubles="0"', 'Singles')}${press(field.doubles, 'data-doubles="1"', 'Doubles')}</div>${choice('terrain', TERRAIN, 'two')}<hr>${choice('weather', WEATHER)}${choice('weather', HARD)}${toggles(ROOMS)}<div class="seg">${press(field.gravity, 'data-any="gravity"', 'Gravity')}</div>${field.doubles ? toggles(AURAS) + toggles(RUIN) : ''}<hr><div class="sides">${side(0)}${side(1)}</div>`;
  }
  $('field').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const d = b.dataset, key = [...b.attributes].filter(a => /^data-/.test(a.name)).map(a => `[${a.name}="${a.value}"]`).join('');
    if (d.export) { exportText([mons[d.export]]); return; }
    if (d.doubles) field.doubles = d.doubles === '1';
    else if (d.one) { rules[d.one] = field[d.one] = field[d.one] === d.v ? '' : d.v; brought = [null, null]; held = {}; if (d.one === 'weather') perma = false; }
    else if (d.any) field[d.any] = !field[d.any];
    else if (d.spikes) field.sides[d.side].spikes = +d.spikes;
    else field.sides[d.side][d.v] = !field.sides[d.side][d.v];
    drawField(); const again = $('field').querySelector('button' + key); if (again) again.focus(); update();
  });
  // what an ability brings when its Pokémon comes in
  const BRINGS = { 'Drizzle': ['weather', 'Rain'], 'Drought': ['weather', 'Sun'], 'Orichalcum Pulse': ['weather', 'Sun'], 'Sand Stream': ['weather', 'Sandstorm'], 'Snow Warning': ['weather', 'Hail'], 'Primordial Sea': ['weather', 'Heavy Rain'], 'Desolate Land': ['weather', 'Harsh Sunshine'], 'Delta Stream': ['weather', 'Strong Winds'], 'Electric Surge': ['terrain', 'Electric'], 'Hadron Engine': ['terrain', 'Electric'], 'Grassy Surge': ['terrain', 'Grassy'], 'Misty Surge': ['terrain', 'Misty'], 'Psychic Surge': ['terrain', 'Psychic'] };
  const STRONG = /Harsh|Heavy|Strong/;  // ordinary weather cannot replace these
  // rules: the fight's own field, or what was clicked. perma: that weather is the fight's own. held: what a foe that stands beside Pokémon 2 brought in a double.
  let rules = { weather: '', terrain: '' }, brought = [null, null], held = {}, perma = false;
  // Weather that belongs to the fight stays: only a trainer's Primal covers it, and then another Primal's may follow.
  const takes = (b, i, now) => b[0] === 'terrain' || (perma ? STRONG.test(b[1]) && (i === 1 || STRONG.test(now) && now !== rules.weather) : !STRONG.test(now) || STRONG.test(b[1]));
  // the field once `m` has come in on side i: [field, what it brought]
  function arrive(i, m) {
    const f = Object.assign({}, field), was = brought[i], other = brought[1 - i], b = BRINGS[m.ability];
    if (was && f[was[0]] === was[1]) f[was[0]] = other && other[0] === was[0] ? other[1] : held[was[0]] || rules[was[0]];
    const on = b && takes(b, i, f[b[0]]); if (on) f[b[0]] = b[1];
    return [f, on ? b : null];
  }
  function bring(i) { [field, brought[i]] = arrive(i, mons[i]); drawField(); }
  // all come in at once: the slowest one's weather stays
  function bringBoth() {
    brought = [null, null]; held = {};
    const l = [[0, mons[0]], [1, mons[1]]]; if (field.doubles && foes[1] && at === 0) l.push([2, foes[1]]);
    l.map(x => [Game.speed(x[1], field, x[0] ? 1 : 0, mons[x[0] ? 0 : 1]), x]).sort((a, b) => b[0] - a[0]).forEach(y => {
      const [i, m] = y[1], b = BRINGS[m.ability];
      if (i < 2) bring(i); else if (b && takes(b, 1, field[b[0]])) { field[b[0]] = b[1]; held[b[0]] = b[1]; }
    });
    drawField();
  }
  function trainerField() { field = Game.fight(D.trainers[tr]); perma = !!field.weather; rules = { weather: field.weather, terrain: field.terrain }; held = {}; brought = [null, null]; }

  // ------------------------------------------------------------------ opposing team
  const noteKey = () => { const t = D.trainers[tr]; return [t.s, t.a, t.n].join('|'); };
  function openTrainer(i, j) {
    tr = clamp(i, 0, D.trainers.length - 1); at = j || 0; foes = D.trainers[tr].m.map(fromSet); all().concat(mons[0]).forEach(m => { fresh(m); delete m.fainted; });
    const boss = Game.commander(D.trainers[tr]); if (boss >= 0) { foes[boss].boss = true; fresh(foes[boss]); }
    trainerField(); load(1, foes[at], shortName(D.trainers[tr])); bringBoth(); $('notetext').value = notes[noteKey()] || ''; update(true);
  }
  function openFoe(j) { at = j; if (field.doubles && brought[1]) { held[brought[1][0]] = brought[1][1]; brought[1] = null; } load(1, foes[j], shortName(D.trainers[tr])); bring(1); update(true); }
  function hurt(m) { if (m.hp == null) return ''; const full = Game.stats(m).hp; return `<span class="hurt"><i style="width:${100 * m.hp / full}%"></i></span>`; }
  function drawFoe() {
    const t = D.trainers[tr], cap = t.c; let area = null, list = '';
    D.trainers.forEach((x, i) => { if (x.s !== t.s) return; if (x.a !== area) { list += (area === null ? '' : '</optgroup>') + `<optgroup label="${esc(x.a)}">`; area = x.a; } list += option(i, (x.b ? '★ ' : '') + trainerName(x), i === tr); });
    $('foe').innerHTML = `<legend>OPPOSING TEAM</legend>
      <div class="line"><select id="split" aria-label="Split">${Object.keys(D.splits).map(n => option(n, `${D.splits[n][0]} (level cap ${D.splits[n][1]})`, +n === t.s)).join('')}</select></div>
      <div class="line"><select id="trainer" aria-label="Trainer">${list}</optgroup></select></div>
      <div class="zone">${foes.map((m, j) => `<button type="button" class="mon${j === at ? ' on' : ''}" data-foe="${j}" title="${esc(m.species)}, Lv ${m.level}" aria-label="${esc(m.species)}"${j === at ? ' aria-current="true"' : ''}>${sprite(m.species)}${hurt(m)}</button>`).join('')}</div>
      ${t.f ? `<p class="hint">Permanent ${esc(t.f)}</p>` : ''}<hr>
      <div class="line"><button type="button" class="gray" id="prev"${tr ? '' : ' disabled'}>Previous Trainer</button><button type="button" class="gray" id="next"${tr < D.trainers.length - 1 ? '' : ' disabled'}>Next Trainer</button><button type="button" class="gray" id="reset" style="margin-left:auto">Reset</button></div><p class="hint"><a href="../${D.pages[t.s]}_split.html#t${tr}">Show on the trainer sheet</a></p>`;
  }
  $('foe').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const id = b.id || '';
    if (b.dataset.foe) { openFoe(+b.dataset.foe); const x = $('foe').querySelector(`[data-foe="${at}"]`); if (x) x.focus(); }
    else if (id) { openTrainer(id === 'reset' ? tr : tr + (id === 'next' ? 1 : -1), 0); const x = $(id); if (x) x.focus(); }
  });
  $('foe').addEventListener('change', ev => { const id = ev.target.id; if (id === 'split') openTrainer(D.trainers.findIndex(t => t.s === +ev.target.value)); else if (id === 'trainer') openTrainer(+ev.target.value); const x = $(id); if (x) x.focus(); });
  $('notetext').addEventListener('input', ev => { if (ev.target.value) notes[noteKey()] = ev.target.value; else delete notes[noteKey()]; save(); });

  // ------------------------------------------------------------------ team, boxes, trash
  let sure = null, saveNote = '';
  function drawBoxes() {
    const w = where(mons[0]), cap = D.trainers[tr].c, cc = view.cc ? relations() : null;
    const zone = z => `<div class="zone ${z[0]}" data-zone="${z[0]}" role="group" aria-label="${z[1]}">${boxes[z[0]].map((m, j) => {
      const c = cc && z[0] !== 'trash' ? cc.get(m) : null, name = (m.nick ? m.nick + ', ' : '') + m.species;
      return `<button type="button" class="mon${m === mons[0] ? ' on' : ''}${c ? ` s-${c.speed}${c.kind ? ' k-' + c.kind : ''}` : ''}" draggable="true" data-j="${j}" title="${esc(name)}, Lv ${m.level}${c ? '. ' + esc(c.text) : ''}" aria-label="${esc(name)}"${m === mons[0] ? ' aria-current="true"' : ''}>${sprite(m.species)}${hurt(m)}</button>`;
    }).join('') || (z[0] === 'box' && !all().length ? '<span class="hint">Load your save file, import Showdown sets, or set up Pokémon 1 and press Add to box. Save boxes with a name like Dead, Grave or RIP go to the Trash.</span>' : '')}</div>`;
    $('boxes').innerHTML = `<legend>Team/Box</legend>
      <div class="line"><button type="button" class="btn solid" id="loadsave">Load save file</button><button type="button" class="btn" id="syncsave"${Saves.linked() ? '' : ' hidden'}>Sync now</button><input type="file" id="savefile" accept=".sav,.srm,.sa1,.sa2" hidden><button type="button" class="gray" id="tocap"${all().length ? '' : ' disabled'}>Level all to ${cap}</button><button type="button" class="gray" id="heal"${all().length ? '' : ' disabled'}>Heal all</button></div>
      <p class="hint" role="status">${esc(saveNote)}</p>
      <div class="line">${w ? `<span>Move ${esc(mons[0].nick || mons[0].species)} to</span>${ZONES.filter(z => z[0] !== w.z).map(z => `<button type="button" class="gray" data-to="${z[0]}">${z[1]}</button>`).join('')}` : `<button type="button" class="gray" data-to="box">Add ${esc(mons[0].species)} to box</button>`}</div>
      <h3>Team</h3>${zone(ZONES[0])}<hr><h3>Box</h3>${zone(ZONES[1])}<h3>Box 2</h3>${zone(ZONES[2])}<hr><h3>Trash</h3>${zone(ZONES[3])}
      <div class="line"><button type="button" class="gray" id="emptytrash"${boxes.trash.length ? '' : ' disabled'}>${sure === 'emptytrash' ? 'Press again to remove them' : 'Remove Pokémon from the trash'}</button><button type="button" class="gray" id="emptyall"${all().length || boxes.trash.length ? '' : ' disabled'}>${sure === 'emptyall' ? 'Press again to remove them all' : 'Remove Pokémon from all boxes'}</button></div>
      <hr><h3>Color Coding</h3><div class="center"><button type="button" class="gray" id="cc" aria-pressed="${view.cc}">${view.cc ? 'Hide' : 'Show'}</button></div>
      ${view.cc ? `<div class="legend">${KINDS.map(k => `<span><i class="k-${k[0]}"></i>${k[1]}</span>`).join('')}<span><i style="border:3px solid #5b9bff"></i>Outspeeds it</span><span><i style="border:3px solid #b56cff"></i>Speed tie</span><span><i style="border:3px solid #000"></i>Slower</span></div><p class="hint">Against ${esc(mons[1].species)}, with every move at its usual power and no critical hits. A hard counter always OHKOs it before it can be OHKO’d. A wall takes less than a third from its best hit.</p>` : ''}`;
  }
  function moveTo(m, z, j) {
    const w = where(m); if (w) boxes[w.z].splice(w.j, 1);
    if (z === 'team' && boxes.team.length >= 6) boxes.box.push(boxes.team.pop());
    boxes[z].splice(j == null ? boxes[z].length : j, 0, m);
  }
  $('boxes').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; const id = b.id, z = b.closest('[data-zone]'); let next = null;
    if (id !== sure) sure = null;
    if (z) { load(0, boxes[z.dataset.zone][+b.dataset.j]); bring(0); update(true); next = `[data-zone="${z.dataset.zone}"] [data-j="${b.dataset.j}"]`; }
    else if (b.dataset.to) { moveTo(mons[0], b.dataset.to); origin[0] = ''; update(true); const n = where(mons[0]); next = `[data-zone="${n.z}"] [data-j="${n.j}"]`; }
    else if (id === 'tocap') { const cap = D.trainers[tr].c; all().forEach(m => { m.level = cap; capHP(m); }); update(true); next = '#tocap'; }
    else if (id === 'heal') { all().concat(mons[0]).forEach(m => { fresh(m); m.hp = null; m.status = ''; delete m.toxic; delete m.fainted; }); field.sides[0].saltCure = false; update(true); next = '#heal'; }
    else if (id === 'emptytrash' || id === 'emptyall') {
      next = '#' + id;
      if (sure !== id) sure = id;
      else { sure = null; const mine = where(mons[0]); if (mine && (id === 'emptyall' || mine.z === 'trash')) mons[0] = copy(mons[0]); (id === 'emptyall' ? ZONES : [ZONES[3]]).forEach(x => { boxes[x[0]].length = 0; }); }
      update(true);
    }
    else if (id === 'cc') { view.cc = !view.cc; store('rnb-calc-view', view); drawBoxes(); next = '#cc'; }
    else if (id === 'loadsave') Saves.open($('savefile'));
    else if (id === 'syncsave') Saves.sync();
    if (next) { let x = $('boxes').querySelector(next); if (!x || x.disabled) x = $('loadsave'); x.focus(); }
  });
  $('boxes').addEventListener('change', ev => { if (ev.target.id === 'savefile' && ev.target.files[0]) { Saves.read(ev.target.files[0]); ev.target.value = ''; } });
  let drag = null;
  $('boxes').addEventListener('dragstart', ev => { const b = ev.target.closest('.mon'); if (!b) return; drag = boxes[b.closest('[data-zone]').dataset.zone][+b.dataset.j]; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', drag.species); });
  $('boxes').addEventListener('dragover', ev => { const z = ev.target.closest('[data-zone]'); if (!z || !drag) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; $('boxes').querySelectorAll('.over').forEach(x => { if (x !== z) x.classList.remove('over'); }); z.classList.add('over'); });
  $('boxes').addEventListener('dragleave', ev => { const z = ev.target.closest('[data-zone]'); if (z && !z.contains(ev.relatedTarget)) z.classList.remove('over'); });
  $('boxes').addEventListener('drop', ev => { const z = ev.target.closest('[data-zone]'); if (!z || !drag) return; ev.preventDefault(); const b = ev.target.closest('.mon'); moveTo(drag, z.dataset.zone, b ? +b.dataset.j : null); drag = null; update(true); });
  $('boxes').addEventListener('dragend', () => { drag = null; $('boxes').querySelectorAll('.over').forEach(x => x.classList.remove('over')); });

  // ------------------------------------------------------------------ save file
  const Saves = (function () {
    let handle = null;
    const say = t => { saveNote = t; drawBoxes(); };
    function got(buffer, name) {
      let r; try { r = SaveFile.read(buffer); } catch (e) { say(e.message); return; }
      // Pokémon already here keep their place: only new ones are sorted by the save
      const had = {}, place = {}, grave = {}, chosen = where(mons[0]) && !mons[0].id ? mons[0] : null; ZONES.forEach(z => boxes[z[0]].forEach((m, j) => { if (m.id) { had[m.id] = z[0]; place[m.id] = j; grave[m.id] = !!m.grave; } }));
      const mine = mons[0].id, loose = {}; ZONES.forEach(z => { loose[z[0]] = boxes[z[0]].filter(m => !m.id); boxes[z[0]].length = 0; });
      const take = x => {  // as it stands in the save: HP, status, and the forme it fights in
        let m = clean(x); if (!m) return null;
        const full = Game.stats(m).hp, hp = x.lost != null ? full - x.lost : x.hp; m.hp = hp >= full ? null : Math.max(1, hp); if (hp <= 0) x.dead = true; if (x.dead) m.grave = true;
        return Game.enter(m);
      };
      // a Pokémon follows the save when it died there or came back; otherwise it stays where it was put here
      const spot = (x, m) => { const z = had[m.id]; return x.dead && !grave[m.id] ? 'trash' : !x.dead && grave[m.id] && z === 'trash' ? 'box' : z && z !== 'team' ? z : x.dead ? 'trash' : 'box'; };
      let gone = 0;
      r.party.forEach(x => { const m = take(x); if (!m) return; if (x.dead) gone++; boxes[x.dead ? spot(x, m) : 'team'].push(m); });
      r.boxes.forEach(x => { const m = take(x); if (!m) return; if (x.dead) gone++; boxes[spot(x, m)].push(m); });
      ZONES.slice(1).forEach(z => boxes[z[0]].sort((a, b) => (place[a.id] == null ? 1e6 : place[a.id]) - (place[b.id] == null ? 1e6 : place[b.id])));
      ZONES.forEach(z => loose[z[0]].forEach(m => boxes[z[0] === 'team' && boxes.team.length >= 6 ? 'box' : z[0]].push(m)));
      const again = mine && ZONES.flatMap(z => boxes[z[0]]).find(m => m.id === mine);
      load(0, again || chosen || boxes.team[0] || mons[0]); bring(0); saveNote = `${name}: ${r.party.length} in the party, ${r.boxes.length} in the PC${gone ? `, ${gone} of them fallen` : ''}.`; update(true);
    }
    const read = f => f.arrayBuffer().then(b => got(b, f.name)).catch(() => say('That file could not be read.'));
    return {
      linked: () => !!handle,
      read: f => { handle = null; read(f); },
      open: input => {
        if (!window.showOpenFilePicker) { input.click(); return; }
        window.showOpenFilePicker({ types: [{ description: 'Save file', accept: { 'application/octet-stream': ['.sav', '.srm', '.sa1', '.sa2'] } }] }).then(h => { handle = h[0]; return handle.getFile(); }).then(read).catch(e => { if (e && e.name !== 'AbortError') input.click(); });
      },
      sync: () => { if (handle) handle.getFile().then(read).catch(() => { handle = null; say('The save file is no longer reachable. Load it again.'); }); }
    };
  })();

  // ------------------------------------------------------------------ Showdown sets
  function parse(text) {
    const out = [], odd = []; let bad = 0;
    // a name with a forme we have no entry for counts as the Pokémon itself
    const find = s => { let n = s.trim(); while (n && !BY.species[toID(n)] && n.indexOf('-') > 0) n = n.slice(0, n.lastIndexOf('-')); return BY.species[toID(n)]; };
    text.replace(/\r/g, '').split(/\n\s*\n/).forEach(b => {
      const L = b.split('\n').map(x => x.trim()).filter(x => x && !/^===/.test(x)); if (!L.length) return;
      const first = L[0].split(' @ '), g = first[0].match(/\((M|F)\)\s*$/); let name = first[0].replace(/\s*\((M|F)\)\s*$/, ''), nick = ''; const x = name.match(/^(.*)\(([^()]+)\)\s*$/);
      if (x && find(x[2])) { nick = x[1].trim(); name = x[2]; }
      const sp = find(name); if (!sp) { bad++; return; }
      const m = blank(sp, 100), mv = []; if (nick) m.nick = nick; if (g) m.gender = g[1];
      if (first[1]) { m.item = BY.items[toID(first[1])] || ''; if (!m.item) odd.push(first[1].trim()); }
      L.slice(1).forEach(l => {
        let y;
        if ((y = l.match(/^Ability: (.+)/))) { const a = ALL_ABILITIES.find(a => toID(a) === toID(y[1])); if (a) m.ability = a; else odd.push(y[1]); }
        else if ((y = l.match(/^Level: (\d+)/))) m.level = clamp(+y[1], 1, 100);
        else if ((y = l.match(/^(\w+) nature/i))) { const n = Object.keys(D.natures).find(k => toID(k) === toID(y[1])); if (n) m.nature = n; else odd.push(l); }
        else if ((y = l.match(/^IVs: (.+)/))) y[1].split('/').forEach(p => { const z = p.trim().match(/^(\d+) (\w+)/); if (z && STATS.indexOf(z[2].toLowerCase()) >= 0) m.ivs[z[2].toLowerCase()] = clamp(+z[1], 0, 31); });
        else if ((y = l.match(/^[-–~] ?(.+)/))) { const n = /^hidden power\b/i.test(y[1]) ? 'Hidden Power' : BY.moves[toID(y[1].replace(/\[.*?\]/, ''))]; if (!n) odd.push(y[1]); else if (mv.length < 4) mv.push(n); }
      });
      if (m.item === 'Booster Energy') m.on = true;
      m.moves = [0, 1, 2, 3].map(q => mv[q] || ''); out.push(Game.enter(m));
    });
    return { mons: out, bad: bad, odd: [...new Set(odd)] };
  }
  function text(m) {
    const iv = STATS.filter(k => m.ivs[k] != null && m.ivs[k] !== 31).map(k => m.ivs[k] + ' ' + SHORT[k]);
    return (m.nick ? `${m.nick} (${m.species})` : m.species) + (m.gender === 'M' || m.gender === 'F' ? ` (${m.gender})` : '') + (m.item ? ' @ ' + m.item : '') + `\nAbility: ${m.ability}\nLevel: ${m.level}\n${m.nature} Nature` + (iv.length ? '\nIVs: ' + iv.join(' / ') : '') + m.moves.filter(Boolean).map(x => '\n- ' + x).join('');
  }
  function exportText(list) { $('iotext').value = list.map(text).join('\n\n'); $('iomsg').textContent = ''; $('iotext').focus(); $('iotext').select(); $('io').scrollIntoView({ block: 'nearest' }); }
  $('import').addEventListener('click', () => {
    const r = parse($('iotext').value), n = r.mons.length;
    r.mons.forEach(m => boxes.box.push(m));
    $('iomsg').textContent = n ? `${n} Pokémon added to the box.${r.bad ? ` ${r.bad} could not be read.` : ''}${r.odd.length ? ` Not in this game: ${r.odd.join(', ')}.` : ''}` : 'No Pokémon of this game in that text.';
    if (n) { $('iotext').value = ''; load(0, r.mons[0]); bring(0); update(true); }
  });
  $('exbox').addEventListener('click', () => { const l = all(); if (l.length) exportText(l); else $('iomsg').textContent = 'Your boxes are empty.'; });
  $('exfoe').addEventListener('click', () => exportText(foes));

  // ------------------------------------------------------------------ results
  function attack(i, n, o, me, you, f) { return D.moves[n] ? Game.run(me || mons[i], you || mons[1 - i], n, f || field, Object.assign({ side: i }, o)) : null; }
  [0, 1].forEach(i => {
    $('res' + i).innerHTML = '<h2></h2>' + [0, 1, 2, 3].map(q => `<div class="rrow"><button type="button" class="mbtn" data-i="${i}" data-q="${q}" aria-pressed="false"></button><span class="pct"></span></div>`).join('');
    $('res' + i).addEventListener('click', ev => { const b = ev.target.closest('.mbtn'); if (!b) return; const same = locked && pick[0] === i && pick[1] === +b.dataset.q; locked = !same; if (!same) pick = [i, +b.dataset.q]; results(); });
  });
  const fullHP = m => m.hp == null || m.hp >= Game.stats(m).hp;
  // Stealth Rock or Spikes on its side: it does not come in at full health
  function pricked(x) {
    const d = x.you, s = field.sides[1 - x.side] || {}, t = x.result.defender.types, worn = d.item && Game.works(d, field) ? d.item : '';
    if (d.ability === 'Magic Guard' || worn === 'Heavy-Duty Boots') return false;
    return !!s.sr || !!s.spikes && (field.gravity || worn === 'Iron Ball' || !(t.indexOf('Flying') >= 0 || /^(Levitate|Eelevate)$/.test(d.ability) || worn === 'Air Balloon'));
  }
  // stays at 1 HP whatever the roll (one-hit moves from full health)
  function hangsOn(x) {
    const d = x.you, one = Game.perHit(x.result.damage).length === 1; if (!fullHP(d) || !one || pricked(x)) return '';
    if (d.item === 'Focus Sash' && Game.works(d, field)) return 'Focus Sash';
    if (d.ability === 'Sturdy' && Game.abilityHolds(x)) return 'Sturdy';
    return '';
  }
  // the first hit does nothing
  function shrugs(x) {
    const d = x.you; if (!Game.abilityHolds(x)) return '';
    return d.species === 'Mimikyu' && d.ability === 'Disguise' ? 'Its Disguise takes the first hit' : d.species === 'Eiscue' && d.ability === 'Ice Face' && x.result.move.category === 'Physical' ? 'Its Ice Face takes the first physical hit' : '';
  }
  function hints(x) {
    const pri = x.priority, first = pri ? [`${pri > 0 ? '+' : '−'}${Math.abs(pri)} priority`] : [], acc = Game.accuracy(x), hit = acc && acc < 100 ? [`Accuracy: ${acc}%${x.last && x.me.item === 'Zoom Lens' ? ' (Zoom Lens, moving second)' : ''}`] : [];
    if (x.status && x.me.ability === 'Mycelium Might') first.push('Moves last among moves of that priority');
    if (x.status) return hit.concat(first);
    const r = x.result, max = r.range()[1], d = x.you, out = [], hp = r.defender.curHP(); if (!max) return [];
    const never = /^(Battle Armor|Shell Armor)$/.test(d.ability) && Game.abilityHolds(x);
    if (x.crit) out.push(x.stage === 3 || (x.m.f || []).indexOf('crit') >= 0 ? 'Always a critical hit' : 'Shown as a critical hit'); else if (never) out.push('Cannot be a critical hit'); else if (!/PERCENT|OHKO|LEVEL|FIXED|ENDEAVOR|PSYWAVE|FINAL_GAMBIT/.test(x.m.e)) out.push(`Critical hit chance: ${Math.round(1000 * Game.critChance[x.stage]) / 10}%`);
    out.push(...hit, ...first);
    if (max >= hp) { const h = hangsOn(x); if (h) out.push(`${h} keeps it at 1 HP`); else if (d.item === 'Focus Band') out.push('Focus Band can keep it at 1 HP'); }
    else if (/^(Sitrus Berry|Oran Berry|Figy Berry|Wiki Berry|Mago Berry|Aguav Berry|Iapapa Berry|Berry Juice)$/.test(d.item)) out.push(`The KO chance does not count its ${d.item}`);
    const off = shrugs(x); if (off) out.push(off);
    if (x.attacker === 'Aegislash-Blade' && x.me.species === 'Aegislash') out.push('Stays in Blade Forme after this until King’s Shield');
    if (d.ability === 'Power Construct' && /^Zygarde(-10.*)?$/.test(d.species)) out.push('Becomes Zygarde-Complete at half HP');
    if (d.ability === 'Shields Down' && x.defender === 'Minior') out.push('Its shell breaks below half HP');
    if (x.me.boss || d.boss) out.push('Dondozo has Commander’s +2 in every stat');
    return out;
  }
  function rolls(x) {
    const h = Game.perHit(x.result.damage), n = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];
    if (h.length === 1) return `(${h[0].join(', ')})`;
    if (h.every(y => y.join() === h[0].join())) return `(${h[0].join(', ')}) for each of the ${h.length} hits`;
    return h.map((y, j) => `${n[j]} hit: (${y.join(', ')})`).join('; ');
  }
  function results() {
    R = [0, 1].map(i => mons[i].moves.map((n, q) => attack(i, n, opt[i][q])));
    if (!locked || !R[pick[0]][pick[1]]) {
      let top = -1; locked = false;
      for (let q = 0; q < 4; q++) for (let i = 0; i < 2; i++) { const x = R[i][q]; if (!x) continue; const p = x.result.range()[1] / x.result.defender.maxHP(); if (p > top) { top = p; pick = [i, q]; } }
    }
    [0, 1].forEach(i => {
      const box = $('res' + i), rows = box.querySelectorAll('.rrow'); box.firstChild.textContent = `${mons[i].species}'s Moves (select one to show detailed results)`;
      rows.forEach((row, q) => {
        const x = R[i][q], b = row.firstChild; b.textContent = mons[i].moves[q] || '(No Move)'; b.disabled = !x; b.setAttribute('aria-pressed', String(!!x && pick[0] === i && pick[1] === q)); row.lastChild.textContent = x ? x.result.moveDesc('%') : '';
      });
    });
    const x = R[pick[0]][pick[1]];
    $('big').textContent = x ? Game.words(x) : 'Give one of the two Pokémon a move to see its damage.';
    $('rolls').textContent = x ? `Possible damage amounts: ${rolls(x)}` : ''; $('hints').textContent = x ? hints(x).join(' · ') : '';
    const go = Game.order(mons[0], mons[1], field, 0);
    [0, 1].forEach(i => { const o = i ? -go : go, c = o > 0 ? 'first' : o < 0 ? 'second' : 'tie'; el[i]['now-spe'].innerHTML = `${Game.speed(mons[i], field, i, mons[1 - i])}<span class="order ${c}">${c === 'tie' ? 'Speed tie' : c === 'first' ? 'Moves first' : 'Moves second'}</span>`; });
    [0, 1].forEach(i => [0, 1, 2, 3].forEach(q => syncMove(i, q)));
  }

  // ------------------------------------------------------------------ everyone in the boxes against Pokémon 2
  // An attack that does not simply hit this turn: it charges, comes later, fails when struck, or costs the user. 2: does not count as a knock-out, 1: only for the player
  function doubtful(x, f) {
    const e = x.m.e, w = x.result.field.weather || '';
    if (e === 'FOCUS_PUNCH' || e === 'FUTURE_SIGHT' || e === 'SKY_DROP' || e === 'DREAM_EATER' && x.you.status !== 'slp' && x.you.ability !== 'Comatose') return 2;
    if (e === 'SOLAR_BEAM' && !/Sun/.test(w) && x.me.ability !== 'Mega Sol' || e === 'SEMI_INVULNERABLE' || e === 'TWO_TURNS_ATTACK' && !(x.name === 'Electro Shot' && /Rain/.test(w))) return x.me.item === 'Power Herb' && Game.works(x.me, f) ? 0 : 2;
    return e === 'OHKO' || e === 'FINAL_GAMBIT' || (x.m.f || []).indexOf('boom') >= 0 ? 1 : 0;
  }
  // every attack of side i: damage range (two to five hits for moves that vary), and 2: always knocks out from here, 1: can, 0: cannot
  function rate(i, me, you, f) {
    return me.moves.filter(n => D.moves[n] && D.moves[n].c !== '-').map(n => {
      const x = attack(i, n, {}, me, you, f), many = (x.m.f || []).indexOf('multi') >= 0 && x.result.range()[1] > 0, hp = x.result.defender.curHP(), r = x.result.range().slice(); let hits = null;
      if (many) { const l = me.ability === 'Skill Link' ? 5 : me.item === 'Loaded Dice' && Game.works(me, f) ? 4 : 2; r[0] = attack(i, n, { hits: l }, me, you, f).result.range()[0]; r[1] = attack(i, n, { hits: 5 }, me, you, f).result.range()[1]; hits = l === 5 ? '5' : l + '–5'; }
      const doubt = doubtful(x, f), out = doubt === 2 || doubt === 1 && i === 0 || r[1] < hp || hangsOn(x) || shrugs(x);
      return { x: x, r: r, hits: hits, hp: hp, full: x.result.defender.maxHP(), doubt: doubt, pri: x.priority || 0, ko: out ? 0 : r[0] >= hp && !(x.m.e === 'OHKO') ? 2 : 1 };
    });
  }
  // the one to show: the surest knock-out, then the most damage among attacks that simply hit
  const best = l => l.slice().sort((a, b) => b.ko - a.ko || (a.doubt === 2) - (b.doubt === 2) || b.r[1] - a.r[1])[0] || null;
  function versus(m) {
    const foe = mons[1], f = m === mons[0] ? field : arrive(0, m)[0], A = rate(0, m, foe, f), B = rate(1, foe, m, f), a = best(A), b = best(B), go = Game.order(m, foe, f, 0), speed = !go ? 'tie' : go > 0 ? 'fast' : 'slow';
    const x = a ? a.ko : 0, y = b ? b.ko : 0, safe = A.some(p => p.ko === 2 && B.every(q => !q.ko || p.pri > q.pri || p.pri === q.pri && go > 0));
    const most = B.length ? Math.max(...B.map(q => q.r[1] / q.full)) : 0;
    const kind = safe ? 'counter' : x === 2 && y === 2 ? 'both' : x && y ? 'mboth' : x === 2 ? 'ohko' : x ? 'mohko' : y === 2 ? 'gets' : y ? 'mgets' : most * 3 < 1 ? 'wall' : '';
    return { a: a, b: b, s: Game.speed(m, f, 0, foe), speed: speed, kind: kind, text: (KINDS.find(k => k[0] === kind) || [0, ''])[1] };
  }
  function relations() { const o = new Map(); all().forEach(m => o.set(m, versus(m))); return o; }
  function drawTable() {
    const T = $('table'), l = all(); T.hidden = !l.length; T.firstChild.textContent = `Your Pokémon against ${mons[1].species}`; if (!T.open || !l.length) return;
    const pct = (v, full) => Math.floor(1000 * v / full) / 10;
    const cell = (b, mine) => {
      if (!b) return '<td class="soft">no attack</td>';
      const k = b.r[1] ? b.x.result.kochance(false) : null, says = !b.r[1] ? 'no effect' : b.ko === 2 ? 'guaranteed OHKO' : b.hits ? b.ko ? 'can OHKO' : k && !/OHKO/.test(k.text) && k.text || 'no OHKO' : shrugs(b.x) ? shrugs(b.x).replace(/^Its/, 'its') : hangsOn(b.x) && b.r[1] >= b.hp ? hangsOn(b.x) + ' keeps it at 1 HP' : k && k.text || 'no KO in 9 hits';
      return `<td>${esc(b.x.name)} ${pct(b.r[0], b.full)} - ${pct(b.r[1], b.full)}%${b.hits ? ` (${b.hits} hits)` : ''} <span class="${b.ko ? mine ? 'good' : 'bad' : 'soft'}">${esc(says)}</span></td>`;
    };
    T.lastChild.innerHTML = `<table class="vs"><thead><tr><th scope="col" colspan="2">Pokémon</th><th scope="col">Speed</th><th scope="col">Its best hit on ${esc(mons[1].species)}</th><th scope="col">${esc(mons[1].species)}’s best hit on it</th></tr></thead><tbody>${l.map((m, j) => { const v = versus(m); return `<tr data-j="${j}" tabindex="0"${m === mons[0] ? ' class="on"' : ''}><td style="width:44px">${sprite(m.species)}</td><td><b>${esc(m.nick || m.species)}</b> Lv ${m.level}</td><td class="${{ fast: 'good', tie: 'tie', slow: 'bad' }[v.speed]}">${v.s} ${{ fast: 'first', tie: 'tie', slow: 'second' }[v.speed]}</td>${cell(v.a, true)}${cell(v.b, false)}</tr>`; }).join('')}</tbody></table>`;
  }
  $('table').addEventListener('toggle', drawTable);
  const pickRow = ev => { const r = ev.target.closest('tr[data-j]'); if (!r) return; ev.preventDefault(); load(0, all()[+r.dataset.j]); bring(0); update(true); const x = $('table').querySelector(`tr[data-j="${r.dataset.j}"]`); if (x) x.focus(); };
  $('table').addEventListener('click', pickRow); $('table').addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') pickRow(ev); });

  // ------------------------------------------------------------------ everything together
  let later = 0, down = false;
  document.addEventListener('pointerdown', () => { down = true; }, true); ['pointerup', 'pointercancel', 'dragend'].forEach(k => document.addEventListener(k, () => { down = false; }, true));
  // not while a list is open or a button is being pressed: redrawing would close or miss it
  const busy = () => down || document.activeElement && document.activeElement.tagName === 'SELECT' && $('foe').contains(document.activeElement);
  function update(now) {
    results(); sync(0); sync(1); save(); clearTimeout(later);
    const rest = () => { drawFoe(); drawBoxes(); drawTable(); };
    const soon = () => { if (busy()) later = setTimeout(soon, 200); else rest(); };
    if (now) rest(); else later = setTimeout(soon, 120);
  }
  function theme() { document.documentElement.setAttribute('data-theme', view.theme); $('theme').textContent = view.theme === 'dark' ? '☀ Light' : '☾ Dark'; }
  $('theme').addEventListener('click', () => { view.theme = view.theme === 'dark' ? 'light' : 'dark'; store('rnb-calc-view', view); try { localStorage.setItem('rnbsheet-theme', view.theme); } catch (e) {} theme(); });
  try { view.theme = localStorage.getItem('rnbsheet-theme') || view.theme; } catch (e) {}
  theme(); build(0); build(1); const asked = () => { const x = location.hash.match(/^#trainer=(\d+)$/); return x && D.trainers[+x[1]] ? +x[1] : null; }; openTrainer(asked() === null ? tr : asked(), 0);
  window.addEventListener('hashchange', () => { if (asked() !== null) openTrainer(asked(), 0); });
  if (!sprites) {
    const s = document.createElement('script'); s.src = 'sprites.js';
    s.onload = () => { sprites = typeof SPRITES === 'undefined' ? null : SPRITES; el[0].shown = el[1].shown = null; update(true); };
    document.body.appendChild(s);
  }
})();
