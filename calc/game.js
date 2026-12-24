/* Hands our game's Pokémon, moves, items and abilities to the Pokémon Showdown damage engine.
   The engine (engine/, files unchanged, https://github.com/smogon/damage-calc) reads its data through a "generation" object.
   This file builds that object from CALC_DATA (data.js), runs the engine, covers the few moves the engine leaves out,
   and hands the engine our game's own rules (permanent Magma Storm and Swamp, item modifiers in Wonder Room).
   Works in a page and in a plain JS shell. */
var Game = (function () {
  'use strict';
  var D = CALC_DATA, toID = calc.toID, SV = calc.Generations.get(9);
  var STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'], floor = Math.floor;
  // our spelling -> the engine's, where they differ
  var ENGINE = {
    'Nidoran♀': 'Nidoran-F', 'Nidoran♂': 'Nidoran-M', 'Oricorio-Pau': "Oricorio-Pa'u", 'Aegislash': 'Aegislash-Shield', 'Meowstic-Mega': 'Meowstic-M-Mega', 'Tatsugiri-Mega': 'Tatsugiri-Curly-Mega',
    'Darmanitan-Galar-Standard': 'Darmanitan-Galar', 'Greninja-Battle-Bond': 'Greninja-Bond', 'Light Of Ruin': 'Light of Ruin', 'Power Of Alchemy': 'Power of Alchemy'
  };
  function engineName(n) { return ENGINE[n] || n; }
  // power the move table leaves at 1: full friendship, the usual roll, one Stockpile, an average party
  var POWER = { RETURN: 102, FRUSTRATION: 102, NATURAL_GIFT: 1, MAGNITUDE: 70, PRESENT: 80, SPIT_UP: 100, BEAT_UP: 13 };
  var species = {}, moves = {}, items = {}, abilities = {}, stones = {};

  Object.keys(D.species).forEach(function (n) {
    var s = D.species[n], name = engineName(n), id = toID(name), sv = SV.species.get(id), stats = {};
    STATS.forEach(function (k, i) { stats[k] = s.s[i]; });
    var x = { kind: 'Species', id: id, name: name, types: s.t, baseStats: stats, weightkg: s.w, abilities: { 0: s.a[0] } };
    if (s.e) x.nfe = true;
    if (sv && sv.gender) x.gender = sv.gender;
    species[id] = x;
    if (s.m && s.m !== 1) (stones[s.m] = stones[s.m] || {})[engineName(s.k)] = name;
    s.a.forEach(function (a) { a = engineName(a); abilities[toID(a)] = { kind: 'Ability', id: toID(a), name: a }; });
  });

  var FLAG = { contact: 'contact', punch: 'punch', bite: 'bite', ball: 'bullet', sound: 'sound', pulse: 'pulse', slice: 'slicing', wind: 'wind' };
  Object.keys(D.moves).forEach(function (n) {
    var m = D.moves[n], name = engineName(n), id = toID(name), sv = SV.moves.get(id) || {}, f = m.f || [], e = m.e;
    var x = { kind: 'Move', id: id, name: name, type: m.t, category: m.c === 'P' ? 'Physical' : m.c === 'S' ? 'Special' : 'Status', basePower: m.c === '-' ? 0 : m.bp, flags: {} };
    f.forEach(function (k) { if (FLAG[k]) x.flags[FLAG[k]] = 1; });
    if (m.pri) x.priority = m.pri;
    if (m.spread) x.target = sv.target === 'allAdjacent' ? 'allAdjacent' : 'allAdjacentFoes';
    if (m.sf) x.secondaries = true;
    if (f.indexOf('multi') >= 0) x.multihit = [2, 5]; else if (m.n) x.multihit = m.n;
    if (sv.multiaccuracy) x.multiaccuracy = true;
    if (m.drain) x.drain = [m.drain, 100];
    if (m.recoil) x.recoil = [m.recoil, 100];
    if (e === 'RECOIL_IF_MISS') x.hasCrashDamage = true;
    if (e === 'MAX_HP_50_RECOIL' || e === 'CHLOROBLAST') x.mindBlownRecoil = true;
    if (e === 'STRUGGLE') x.struggleRecoil = true;
    if (POWER[e]) x.basePower = POWER[e];
    if (e === 'REFLECT_DAMAGE' || e === 'BIDE') x.basePower = 0;  // they return the damage taken
    if (f.indexOf('crit') >= 0) x.willCrit = true;
    if (f.indexOf('ignoreDef') >= 0) x.ignoreDefensive = true;
    ['overrideOffensiveStat', 'overrideDefensiveStat', 'overrideOffensivePokemon', 'overrideDefensivePokemon', 'breaksProtect', 'self'].forEach(function (k) { if (sv[k]) x[k] = sv[k]; });
    if (f.indexOf('through') >= 0) x.breaksProtect = true;
    moves[id] = x;
  });

  Object.keys(D.items).forEach(function (n) {
    var id = toID(n), sv = SV.items.get(id), x = { kind: 'Item', id: id, name: n };
    if (sv && sv.isBerry) { x.isBerry = true; x.naturalGift = sv.naturalGift; }
    if (stones[n]) x.megaStone = stones[n];
    items[id] = x;
  });

  // The same move under another name gets past the engine's own rule for it, so the power can be given: Fling (our items' powers), Poltergeist on an item
  // that Klutz or Magic Room has stopped, and the moves that look at Speed (the engine does not know priority, Trick Room or the Swamp).
  function twin(name) { var id = toID(name) + 's'; moves[id] = moves[id] || Object.assign({}, moves[toID(name)], { id: id, name: name + 's' }); return name + 's'; }

  function table(t, fallback) { return { get: function (id) { return t[id] || fallback && fallback.get(id); } }; }
  var GEN = { num: 9, species: table(species), moves: table(moves), items: table(items, SV.items), abilities: table(abilities, SV.abilities), types: SV.types, natures: SV.natures };
  var WEATHER = { Sandstorm: 'Sand' }, PARADOX = { Protosynthesis: 1, 'Quark Drive': 1 };
  // on when a battle starts; the rest have to be switched on
  var STARTS_ON = { Intimidate: 1, 'Slow Start': 1, 'Teraform Zero': 1, 'Intrepid Sword': 1, 'Dauntless Shield': 1 };
  species.morpekohangry = Object.assign({}, species.morpeko, { id: 'morpekohangry', name: 'Morpeko-Hangry' });

  function ability(m) {
    var a = engineName(m.ability || '');
    return a === 'As One' ? (/Shadow/.test(m.species) ? 'As One (Spectrier)' : 'As One (Glastrier)') : a;
  }
  // ---- formes: a Pokémon fights in the one our game puts it in
  var KEY = {}; Object.keys(D.species).forEach(function (n) { KEY[toID(engineName(n))] = n; });
  var GASPROOF = /^(As One.*|Battle Bond|Comatose|Disguise|Gulp Missile|Ice Face|Multitype|Neutralizing Gas|Power Construct|RKS System|Schooling|Shields Down|Stance Change|Tera Shift|Zen Mode|Zero to Hero)$/;
  var TERRAIN_TYPE = { Electric: 'Electric', Grassy: 'Grass', Misty: 'Fairy', Psychic: 'Psychic' };
  function gassed(m, foe) { return !!foe && foe.ability === 'Neutralizing Gas' && !GASPROOF.test(m.ability || '') && m.item !== 'Ability Shield'; }
  // the weather that has an effect while these two are out
  function sky(f, a, b) { return [[a, b], [b, a]].some(function (x) { return x[0] && /^(Cloud Nine|Air Lock)$/.test(x[0].ability || '') && !gassed(x[0], x[1]); }) ? '' : f.weather || ''; }
  // max HP times percent, for the formes that depend on it
  function above(m, pct) { return m.hp == null || m.hp * 100 > stats(m).hp * pct; }
  // as it comes in: a Wishiwashi in a school, a Minior in its shell, Terapagos in its Terastal Form
  function enter(m) {
    var n = m.species, to = m.ability === 'Schooling' && n === 'Wishiwashi' && m.level >= 20 ? 'Wishiwashi-School' : m.ability === 'Shields Down' && n === 'Minior-Core-Red' ? 'Minior' : m.ability === 'Tera Shift' && n === 'Terapagos' ? 'Terapagos-Terastal' : n;
    if (to === n) return m;
    var lost = m.hp == null ? 0 : stats(m).hp - m.hp, o = Object.assign({}, m, { species: to }); if (to === 'Terapagos-Terastal') o.ability = 'Tera Shell';
    if (lost) o.hp = Math.max(1, stats(o).hp - lost);
    return o;
  }
  function fit(m, foe, f, attack) {
    var n = KEY[toID(engineName(m.species))] || m.species, ab = m.ability, to = n, gas = gassed(m, foe), w = gas ? '' : sky(f, m, foe), mine = D.species[n], as;
    if (m.item === 'Utility Umbrella' && !f.magicRoom && /Sun|Rain/.test(w)) w = '';
    if (attack && ab === 'Stance Change' && n === 'Aegislash') to = 'Aegislash-Blade';
    else if (ab === 'Schooling' && /^Wishiwashi/.test(n)) to = m.level >= 20 && above(m, 25) ? 'Wishiwashi-School' : 'Wishiwashi';
    else if (ab === 'Shields Down' && n === 'Minior' && !above(m, 50)) to = 'Minior-Core-Red';
    else if (ab === 'Tera Shift' && n === 'Terapagos') return fit(enter(m), foe, f, attack);
    else if (/^Castform/.test(n) && (ab === 'Forecast' || ab === mine.a[0])) { to = /Sun/.test(w) ? 'Castform-Sunny' : /Rain/.test(w) ? 'Castform-Rainy' : /Snow|Hail/.test(w) ? 'Castform-Snowy' : 'Castform'; ab = D.species[to].a[0]; }
    else if (/^Cherrim/.test(n) && ab === 'Flower Gift') { to = /Sun/.test(w) ? 'Cherrim-Sunshine' : 'Cherrim'; as = 'Cherrim'; }  // the engine knows Flower Gift by this name
    var o = Object.assign({}, m), types = ab === 'Mimicry' && !gas && !m.types && TERRAIN_TYPE[f.terrain];
    if (types) o.types = [types];
    if (to === n && !(as && as !== to)) return o;
    o.species = to; o.ability = ab;
    if (as && as !== to) { o.species = as; o.shown = to; o.base = {}; STATS.forEach(function (k, i) { o.base[k] = m.base && m.base[k] != null ? m.base[k] : D.species[to].s[i]; }); }
    return o;
  }

  // other types than its own; the engine would keep the old second type beside a single new one, in every copy it makes
  function retype(p, types) {
    p.types = p.species.types = types[1] ? types.slice(0, 2) : [types[0]];
    p.clone = function () { return retype(Object.getPrototypeOf(p).clone.call(p), types); }; return p;
  }
  // what the page (or a test) knows about a Pokémon -> the engine's Pokémon
  function pokemon(m) {
    var name = engineName(m.species), ab = ability(m), o = {
      level: m.level, ability: ab, abilityOn: m.on == null ? !!STARTS_ON[ab] : !!m.on, item: m.item || '', nature: m.nature, ivs: Object.assign({}, m.ivs), evs: {}, boosts: Object.assign({}, m.boosts),
      status: m.status || '', toxicCounter: m.status === 'tox' ? m.toxic || 1 : 0, alliesFainted: m.fainted || 0, moves: [], gender: m.gender || (species[toID(name)] || {}).gender || 'N'
    };
    if (name === 'Morpeko' && m.on) name = 'Morpeko-Hangry';
    if (PARADOX[ab] && o.item === 'Booster Energy' && !m.on) o.item = '';  // used up, then switched out
    if (name === 'Castform' && ab === 'Forecast') o.ability = 'Run Away';  // fit() has seen to the weather; the engine would change the type once more
    if (m.base) o.overrides = {}, o.overrides.baseStats = Object.assign({}, species[toID(name)].baseStats, m.base);
    if (PARADOX[ab]) o.boostedStat = 'auto';  // start() picks the stat
    var p = new calc.Pokemon(GEN, name, o); if (m.types) retype(p, m.types);
    if (m.hp != null) p.originalCurHP = Math.max(1, Math.min(p.rawStats.hp, m.hp));
    return p;
  }
  function staged(v, n) { n = Math.max(-6, Math.min(6, n || 0)); return n >= 0 ? floor(v * (2 + n) / 2) : floor(v * 2 / (2 - n)); }
  function bestStat(p) { var best = 'atk'; ['def', 'spa', 'spd', 'spe'].forEach(function (k) { if (p.rawStats[k] > p.rawStats[best]) best = k; }); return best; }
  // Magma Storm that never ends takes 1/8 a turn, the same as Leech Seed: the engine counts it as that (or as 1/4 with both), words() names it
  function side(s, m, target) {
    var trap = target && s.trapped;
    return {
      spikes: s.spikes || 0, isSR: s.sr, isReflect: s.reflect, isLightScreen: s.lightScreen, isAuroraVeil: s.auroraVeil, isProtected: s.protect, isSeeded: trap && !s.nightmare ? !s.leechSeed : s.leechSeed || trap, isNightmared: !!(s.nightmare || trap && s.leechSeed), isSaltCured: s.saltCure, isForesight: s.foresight,
      isTailwind: s.tailwind, isHelpingHand: s.helpingHand, isFlowerGift: s.flowerGift, isPowerTrick: s.powerTrick, isFriendGuard: s.friendGuard, isBattery: s.battery, isPowerSpot: s.powerSpot, isSteelySpirit: s.steelySpirit,
      isSwitching: s.switching ? 'out' : undefined, isCharge: !!(m && m.charge)
    };
  }
  // only a partner gives these
  var ALONE = { helpingHand: false, flowerGift: false, friendGuard: false, battery: false, powerSpot: false, steelySpirit: false };
  function fieldFor(f, me, you, i) {
    var sides = f.sides || [{}, {}];
    if (!f.doubles) { sides = sides.map(function (s) { return Object.assign({}, s, ALONE); }); f = Object.assign({}, f, { darkAura: false, fairyAura: false, auraBreak: false, sword: false, beads: false, tablets: false, vessel: false }); }
    return new calc.Field({
      gameType: f.doubles ? 'Doubles' : 'Singles', weather: WEATHER[f.weather] || f.weather || undefined, terrain: f.terrain || undefined, isGravity: f.gravity, isWonderRoom: f.wonderRoom, isMagicRoom: f.magicRoom,
      isDarkAura: f.darkAura, isFairyAura: f.fairyAura, isAuraBreak: f.auraBreak, isSwordOfRuin: f.sword, isBeadsOfRuin: f.beads, isTabletsOfRuin: f.tablets, isVesselOfRuin: f.vessel,
      attackerSide: new calc.Side(side(sides[i], me)), defenderSide: new calc.Side(side(sides[1 - i], you, true))
    });
  }
  // crit chance: 1 in 16, 1 in 8, 1 in 2, then always
  function critStage(m, a, field) {
    var n = (m.cs || 0) + (a.ability === 'Super Luck' ? 1 : 0) + (a.focus ? 2 : 0), item = works(a, field) ? a.item : '';
    if (item === 'Scope Lens' || item === 'Razor Claw') n++;
    if (item === 'Lucky Punch' && a.name === 'Chansey' || (item === 'Leek' || item === 'Stick') && /^(Farfetch|Sirfetch)/.test(a.name)) n += 2;
    return Math.min(3, n);
  }
  // does the held item do anything? (Klutz and Magic Room stop it; Klutz not the training items)
  function works(p, field) { return !field.isMagicRoom && !(p.ability === 'Klutz' && !/^(Macho Brace|Power (Anklet|Band|Belt|Bracer|Lens|Weight))$/.test(p.item)); }
  // moves with a set amount of damage that the engine leaves out; null for every other move
  function setDamage(m, a, d) {
    var hp = d.curHP();
    switch (m.e) {
      case 'FIXED_PERCENT_DAMAGE': return Math.max(1, floor(hp * m.pct / 100));
      case 'ENDEAVOR': return Math.max(0, hp - a.curHP());
      case 'OHKO': return m.t === 'Ice' && d.hasType('Ice') || d.level > a.level || d.hasAbility('Sturdy') && !a.hasAbility('Mold Breaker', 'Teravolt', 'Turboblaze') ? 0 : hp;
      case 'PSYWAVE': var out = []; for (var i = 0; i < 16; i++) out.push(Math.max(1, floor(a.level * (50 + floor(100 * i / 15)) / 100))); return out;
    }
    return null;
  }
  // In Wonder Room our game keeps each boost on its own stat: an Assault Vest then helps against physical hits, Fur Coat against special ones.
  // The engine keeps them on the kind of hit, so the stat it reads is corrected first.
  function wonderRoom(p, a, f, phys) {
    var up = 1, was = works(p, f) ? p.item : '', rock = f.weather === 'Sand' && p.hasType('Rock'), ice = f.weather === 'Snow' && p.hasType('Ice');
    var sword = (a.hasAbility('Sword of Ruin') || f.isSwordOfRuin) && !p.hasAbility('Sword of Ruin'), beads = (a.hasAbility('Beads of Ruin') || f.isBeadsOfRuin) && !p.hasAbility('Beads of Ruin');
    var own = p.hasAbility('Fur Coat') ? 2 : p.hasAbility('Marvel Scale') && p.status || p.hasAbility('Grass Pelt') && f.terrain === 'Grassy' ? 1.5 : 1, vest = was === 'Assault Vest' ? 1.5 : 1;
    if (phys) up = vest * (rock ? 1.5 : 1) * (beads ? 0.75 : 1) / own / (ice ? 1.5 : 1) / (sword ? 0.75 : 1);
    else up = own * (ice ? 1.5 : 1) * (sword ? 0.75 : 1) / vest / (rock ? 1.5 : 1) / (beads ? 0.75 : 1);
    if (up === 1) return;
    var k = phys ? 'spd' : 'def', v = Math.max(1, Math.round(p.rawStats[k] * up - 0.01));
    p.clone = function () { var q = calc.Pokemon.prototype.clone.call(this); q.rawStats[k] = v; return q; };
  }
  var HP_TYPES = ['Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark'];
  function hiddenPower(v) { var n = 0; ['hp', 'atk', 'def', 'spe', 'spa', 'spd'].forEach(function (k, i) { n += ((v[k] == null ? 31 : v[k]) & 1) << i; }); return HP_TYPES[floor(n * 15 / 63)]; }
  // before anything else: Neutralizing Gas and Cloud Nine
  function settle(a, d, f, field) {
    if (!sky(f, a, d)) field.weather = undefined;
    var x = gassed(a, d), y = d && gassed(d, a); if (x) a.ability = ''; if (y) d.ability = '';
  }
  // Speed of one of the engine's Pokémon as our game counts it: the other's Neutralizing Gas, Cloud Nine and Air Lock, items without effect, the Swamp
  function pace(p, other, f, field, i) {
    var q = p.clone(), at = field.clone(), s = (f.sides || [{}, {}])[i] || {};
    if (!sky({ weather: 'x' }, p, other)) at.weather = undefined;
    if (gassed(p, other)) q.ability = '';
    if (!works(q, at)) q.item = '';
    var v = calc.getFinalSpeed(GEN, q, at, i === field.whose ? field.attackerSide : field.defenderSide);
    return s.swamp ? floor(v / 4) : v;
  }
  // Moves and an ability that look at the Speed of both: powers worked out here, with priority, Trick Room and the Swamp
  var ORDER = { 'Bolt Beak': true, 'Fishious Rend': true, 'Payback': false }, QUICK = { 'Gyro Ball': 1, 'Electro Ball': 1 };
  function goesFirst(sa, sd, f, pri) { return pri ? pri > 0 : f.trickRoom ? sa < sd : sa > sd; }
  function bySpeed(a, d, name, m, f, field, i, over, opt, pri) {
    var sa = pace(a, d, f, field, i), sd = pace(d, a, f, field, 1 - i), first = goesFirst(sa, sd, f, pri);
    if (ORDER[name] !== undefined) over.basePower = opt.bp >= 2 * m.bp ? opt.bp : (opt.bp || m.bp) * (ORDER[name] === first ? 2 : 1);  // chosen by hand: it counts as it is
    if (name === 'Gyro Ball' && !opt.bp) over.basePower = sa ? Math.min(150, floor(25 * sd / sa) + 1) : 1;
    if (name === 'Electro Ball' && !opt.bp) over.basePower = sd ? [40, 60, 80, 120, 150][Math.min(4, floor(sa / sd))] : 40;
    if (a.ability === 'Analytic') { if (first) a.ability = ''; else a.abilityOn = true; }
  }
  // an item its holder cannot lose
  function own(p) { var stone = (items[toID(p.item)] || {}).megaStone; return !!stone && Object.keys(stone).some(function (k) { return k === p.name || stone[k] === p.name; }) || PARADOX[p.ability] && p.item === 'Booster Energy'; }
  // priority with everything that changes it
  function priority(a, m, name, type, field) {
    var n = m.pri || 0;
    if (name === 'Grassy Glide' && field.terrain === 'Grassy' && calc.isGrounded(a, field)) n++;
    if (a.ability === 'Prankster' && m.c === '-') n++;
    if (a.ability === 'Gale Wings' && type === 'Flying' && a.curHP() === a.maxHP()) n++;
    if (a.ability === 'Triage' && (m.f || []).indexOf('heal') >= 0) n += 3;
    return n;
  }
  // a Seed is used up as its holder comes in on that terrain
  function seeded(p, field) { return !!field.terrain && p.item === field.terrain + ' Seed' && works(p, field); }
  // What the engine leaves out of the first moments of a battle: White Herb and Mirror Armor against Intimidate, a Booster Energy that worked before Magic Room,
  // and that Protosynthesis and Quark Drive pick their stat on entering, before any stat stages.
  function start(p, foe, m, field) {
    var scared = foe.ability === 'Intimidate' && foe.abilityOn;
    if (scared && p.ability === 'Mirror Armor') { foe.abilityOn = false; foe.boosts.atk = Math.max(-6, foe.boosts.atk - 1); }
    else if (scared && p.item === 'White Herb' && !field.isMagicRoom && !p.hasAbility('Klutz', 'Clear Body', 'White Smoke', 'Hyper Cutter', 'Full Metal Body', 'Inner Focus', 'Own Tempo', 'Oblivious', 'Scrappy', 'Contrary', 'Defiant', 'Guard Dog')) { foe.abilityOn = false; p.item = ''; if (p.ability === 'Unburden') p.abilityOn = true; }
    if (p.ability === 'Unburden' && seeded(p, field)) p.abilityOn = true;
    if (!PARADOX[p.ability]) return;
    if (m.boost === '') p.boostedStat = '';  // switched off by hand
    else if (m.on || (p.ability === 'Protosynthesis' ? /Sun/.test(field.weather || '') : field.terrain === 'Electric')) {
      p.boostedStat = m.boost && m.boost !== 'auto' ? m.boost : bestStat(p);
      if (field.isMagicRoom && p.item === 'Booster Energy') p.item = '';
    }
  }
  // one Pokémon's move into the other. opt: side (0 or 1: whose side of the field attacks), crit, hits, bp, type, cat ('Physical'/'Special')
  function run(me, you, name, f, opt) {
    opt = opt || {}; f = f || {};
    var i = opt.side || 0, m = D.moves[name], mine = fit(me, you, f, m.c !== '-'), its = fit(you, me, f), a = pokemon(mine), d = pokemon(its), field = fieldFor(f, me, you, i), over = {}, flags = m.f || [], multi = flags.indexOf('multi') >= 0;
    a.focus = me.focus; field.whose = i; settle(a, d, f, field);
    start(a, d, me, field); start(d, a, you, field);
    var stage = critStage(m, a, field), set = setDamage(m, a, d), hits = opt.hits;
    if (set !== null) over.basePower = 1;
    else if (opt.bp) over.basePower = opt.bp;
    else if (m.e === 'LAST_RESPECTS') over.basePower = 50 + 50 * (me.fainted || 0);
    else if (m.e === 'RETURN' && me.friend != null) over.basePower = Math.max(1, floor(10 * me.friend / 25));
    else if (m.e === 'FRUSTRATION' && me.friend != null) over.basePower = Math.max(1, floor(10 * (255 - me.friend) / 25));
    else if (m.e === 'RAGE_FIST') over.basePower = Math.min(350, 50 + 50 * (me.hits || 0));
    if (m.e === 'MAGNITUDE' && field.terrain === 'Grassy') over.basePower = (over.basePower || POWER.MAGNITUDE) / 2;
    if (opt.type) over.type = opt.type; else if (m.e === 'HIDDEN_POWER') over.type = hiddenPower(me.ivs || {});
    if (opt.cat) over.category = opt.cat;
    var pri = over.priority = priority(a, m, name, over.type || m.t, field);
    if (ORDER[name] !== undefined || QUICK[name] || a.ability === 'Analytic') bySpeed(a, d, name, m, f, field, i, over, opt, pri);
    if (name === 'Dragon Darts') over.multihit = hits || (f.doubles ? 1 : 2);  // one dart at each foe
    if (name === 'Beat Up') over.multihit = hits || 6;  // every healthy Pokémon of the party hits once
    if (multi && !hits && a.item === 'Loaded Dice' && a.ability !== 'Skill Link') hits = 4;
    if (name === 'Acrobatics' && a.item && !works(a, field)) over.basePower = (opt.bp || m.bp) / 2;  // an item without effect is still being held
    if (name === 'Acrobatics' && seeded(a, field)) over.basePower = (opt.bp || m.bp) * 2;
    if (/ Pledge$/.test(name) && / Gem$/.test(a.item)) a.item = '';  // Gems leave these alone
    // partners: Good as Gold also stops Helping Hand, and what ignores abilities ignores Friend Guard
    if (a.ability === 'Good as Gold') field.attackerSide.isHelpingHand = false;
    if (a.hasAbility('Mold Breaker', 'Teravolt', 'Turboblaze') || flags.indexOf('mold') >= 0) field.defenderSide.isFriendGuard = false;
    if (name === 'Fling' && a.item && works(a, field) && !own(a)) over.basePower = (D.items[a.item] || {}).fl || 0;
    if (name === 'Struggle') { if (d.hasAbility('Wonder Guard', 'Tera Shell')) d.ability = 'Run Away'; if (a.ability === 'Parental Bond') a.ability = 'Run Away'; }  // it has no type here, and one hit
    if (field.defenderSide.isProtected && a.hasAbility('Unseen Fist', 'Piercing Drill') && !gassed(a, d) && flags.indexOf('contact') >= 0 && !(works(a, field) && (a.item === 'Protective Pads' || a.item === 'Punching Glove' && flags.indexOf('punch') >= 0))) field.defenderSide.isProtected = false;  // full damage
    var weather = field.weather, ownSun = a.ability === 'Mega Sol' && !gassed(a, d) && /^(Rain|Sand|Snow|Hail)$/.test(weather || ''); if (ownSun) field.weather = undefined;
    // a partner's Steely Spirit raises the move's power, as Helping Hand does; the engine raises Attack, which rounds differently
    var steely = field.attackerSide.isSteelySpirit && !field.attackerSide.isHelpingHand && (over.type || m.t) === 'Steel';
    if (steely) { field.attackerSide.isSteelySpirit = false; field.attackerSide.isHelpingHand = true; }
    // these work after the last hit; the engine uses them after the first
    if ((multi || m.n || a.ability === 'Parental Bond') && name !== 'Knock Off' && name !== 'Poltergeist' && /^(Kee Berry|Maranga Berry|White Herb)$/.test(d.item)) d.item = '';
    var plain = name === 'Fling' && over.basePower || name === 'Poltergeist' && d.item && !works(d, field) || ORDER[name] !== undefined || QUICK[name], alias = plain ? twin(name) : engineName(name);
    var move = new calc.Move(GEN, alias, { ability: a.ability, item: a.item, isCrit: !!opt.crit || stage === 3, hits: hits, timesUsed: opt.times || 1, timesUsedWithMetronome: opt.metronome, overrides: over });
    if (f.wonderRoom && move.category !== 'Status') wonderRoom(d, a, field, move.category === 'Physical' || move.overrideDefensiveStat === 'def');
    var r = calc.calculate(GEN, a, d, move, field), w = r.rawDesc;
    if (move.timesUsed === 1) r.move.timesUsedWithMetronome = 1;  // only the damage needs it; with another number the engine stops counting hits to a KO
    if (set !== null && r.range()[1] > 0) r.damage = set;
    if (steely) { w.isHelpingHand = undefined; w.isSteelySpiritAttacker = r.range()[1] > 0; }
    if (ownSun && r.field) r.field.weather = weather;
    if (plain) w.moveName = name;
    if (ORDER[name] !== undefined || QUICK[name] || m.e === 'RETURN' || m.e === 'FRUSTRATION') w.moveBP = r.move.bp;
    if (name === 'Natural Gift') { var gift = a.item && works(a, field) && (items[toID(a.item)] || {}).naturalGift; if (gift) w.moveBP = gift.basePower; else r.damage = 0; }  // no Berry, no move
    if (name === "Nature's Madness" && d.curHP() === 1 && !w.isProtected && !w.defenderAbility) r.damage = 1;
    if (name === 'Fling') { w.moveName = name; w.moveBP = over.basePower; w.attackerItem = over.basePower ? a.item : undefined; }
    if (m.e === 'HIDDEN_POWER') w.moveName = 'Hidden Power ' + (r.move.type || over.type);
    if (flags.indexOf('damp') >= 0 && !a.hasAbility('Mold Breaker', 'Teravolt', 'Turboblaze') && (a.hasAbility('Damp') || d.hasAbility('Damp'))) { r.damage = 0; w[a.hasAbility('Damp') ? 'attackerAbility' : 'defenderAbility'] = 'Damp'; }
    if (field.isGravity && flags.indexOf('gravity') >= 0) r.damage = 0;  // cannot be used in Gravity
    if (m.e === 'FAIL_IF_NOT_ARG_TYPE' && !a.hasType(m.t)) r.damage = 0;  // Burn Up and Double Shock need the type
    // Mega Kangaskhan: the second hit
    if (a.ability === 'Parental Bond' && !multi && !m.n && move.timesUsed === 1 && r.damage.length === 2) {
      if (flags.indexOf('single') >= 0) { r.damage = r.damage[0]; w.attackerAbility = undefined; }
      else {  // worked out from the start: the engine would count what happens on entering (Intimidate, Download, a Seed) twice
        var child = a.clone(), left = d.clone(), used = w.defenderItem && D.items[w.defenderItem];
        child.ability = 'Parental Bond (Child)'; if (d.hasOwnProperty('clone')) left.clone = d.clone;
        if (used && used.h === 'RESIST_BERRY') left.item = '';  // the first hit used the Berry up
        if (left.ability === 'Weak Armor' && move.category !== 'Physical') left.ability = '';
        calc.checkMultihitBoost(GEN, child, left, move, field, {});
        if (name === 'Assurance') move = new calc.Move(GEN, alias, { ability: child.ability, item: a.item, isCrit: move.isCrit, overrides: Object.assign({}, over, { basePower: 2 * (over.basePower || m.bp) }) });  // the foe was just hit
        r.damage = [r.damage[0], calc.calculate(GEN, child, left, move, field).damage];
      }
    }
    if (m.e === 'FALSE_SWIPE') {  // leaves 1 HP
      var cap = d.curHP() - 1, less = function (x) { return Array.isArray(x) ? x.map(less) : Math.min(x, cap); };
      if (r.damage.length === 2 && move.timesUsed === 1) r.damage = r.damage[0].map(function (x) { return Math.min(cap, x + r.damage[1][0]); }); else r.damage = less(r.damage);
    }
    if (set !== null) w.attackEVs = w.defenseEVs = w.attackerItem = w.attackerAbility = w.defenderItem = w.moveBP = undefined;
    if (f.wonderRoom && d.item === 'Assault Vest' && works(d, field)) w.defenderItem = move.category === 'Physical' || move.overrideDefensiveStat === 'def' ? 'Assault Vest' : undefined;
    var late = m.pri || a.item !== 'Zoom Lens' ? false : order(me, you, f, i) < 0;
    return { last: late, attacker: mine.shown || mine.species, defender: its.shown || its.species, result: r, m: m, name: name, stage: stage, me: me, you: you, f: f, side: i, status: move.category === 'Status', crit: !!w.isCritical, priority: pri };
  }
  // chance to hit in percent before accuracy and evasion stages, step by step as our game does it; 0: never misses
  function accuracy(x) {
    var a = x.result.attacker, d = x.result.defender, f = x.result.field, m = x.m, fl = m.f || [], n = m.acc, has = function (k) { return fl.indexOf(k) >= 0; };
    if (x.status) {  // the engine stops before it takes abilities away
      var A = a, D2 = d; a = Object.assign(Object.create(A), { ability: gassed(A, D2) ? '' : A.ability }); a.hasType = function (t) { return A.hasType(t); };
      d = Object.assign(Object.create(D2), { ability: abilityHolds(x) ? D2.ability : '' });
    }
    if (!n || a.ability === 'No Guard' || d.ability === 'No Guard' || has('ownType') && a.hasType(x.result.move.type)) return 0;
    var off = has('offType') && !a.hasType(x.result.move.type);
    if (m.e === 'OHKO') return n + a.level - d.level - (off ? 10 : 0);
    var w = a.ability === 'Mega Sol' ? 'Sun' : a.item === 'Utility Umbrella' && /Sun|Rain/.test(f.weather || '') ? '' : f.weather || '', sun = /Sun/.test(w), rain = /Rain/.test(w), snow = /Snow|Hail/.test(w);
    if (has('rainHit') && rain || has('snowHit') && snow) return 0;
    if (has('sunMiss') && sun) n = 50;
    if (d.ability === 'Wonder Skin' && x.status && n > 50) n = 50;
    var by = function (p) { n = floor(n * p / 100); }, item = a.item, held = d.item;  // the engine has already taken away items without effect
    if (a.ability === 'Compound Eyes') by(130); else if (a.ability === 'Victory Star') by(110); else if (a.ability === 'Hustle' && x.result.move.category === 'Physical') by(80);
    if (d.ability === 'Sand Veil' && w === 'Sand' || d.ability === 'Snow Cloak' && snow) by(80);
    if (off) by(90);
    if (item === 'Wide Lens') by(110);
    if (item === 'Zoom Lens' && x.last) by(120);
    if (/^(Bright Powder|Lax Incense)$/.test(held)) by(90);
    if (f.isGravity) n = floor(n * 5 / 3);
    if (x.f.sides && x.f.sides[x.side].fog) by(60);
    return Math.min(100, n);
  }
  // does the defender's ability count against this attack?
  function abilityHolds(x) {
    var a = x.me, d = x.you, sure = d.item === 'Ability Shield' && !(x.f && x.f.magicRoom), mold = /^(Mold Breaker|Teravolt|Turboblaze)$/.test(a.ability || '') || a.ability === 'Mycelium Might' && x.status || (x.m.f || []).indexOf('mold') >= 0;
    return !d.ability || sure || !gassed(d, a) && !(mold && !gassed(a, d) && D.breakable.indexOf(d.ability) >= 0);
  }
  // Speed on the field, against the Pokémon that stands there
  function speed(m, f, i, foe) {
    var p = pokemon(fit(m, foe, f)), q = foe ? pokemon(fit(foe, m, f)) : null, field = fieldFor(f, m, foe || m, i); field.whose = i;
    settle(p, q, f, field); start(p, q || { ability: '', boosts: {} }, m, field);
    return pace(p, q, f, field, i);
  }
  // Stall, Lagging Tail and Full Incense: last within the priority, whatever the Speed
  function last(m, f, foe) { return m.ability === 'Stall' && !gassed(m, foe) || /^(Lagging Tail|Full Incense)$/.test(m.item || '') && !f.magicRoom && !(m.ability === 'Klutz' && !gassed(m, foe)); }
  // 1: `a` moves before `b` with moves of the same priority, -1: after, 0: a tie. i: the side of `a`
  function order(a, b, f, i) {
    var la = last(a, f, b), lb = last(b, f, a), x = speed(a, f, i, b), y = speed(b, f, 1 - i, a);
    return la !== lb ? la ? -1 : 1 : x === y ? 0 : (x > y) !== !!f.trickRoom ? 1 : -1;
  }
  // a double battle's Tatsugiri jumps into its Dondozo at the start: which of the team gets +2 in every stat (-1: none)
  function commander(t) {
    var a = t.d ? t.m.slice(0, 2) : [], who = function (re) { for (var i = 0; i < a.length; i++) if (re.test(a[i][0])) return i; return -1; }, boss = who(/^Dondozo/), fish = who(/^Tatsugiri/);
    return boss >= 0 && fish >= 0 && a[fish][3] === 'Commander' ? boss : -1;
  }
  // stats before stages
  function stats(m) { return pokemon(m).rawStats; }

  // ---- the result in words. No EVs here, so the numbers are IVs: "31+ SpA"
  function ivs(t, lv) {
    if (!t) return t;
    var x = t.match(/^\d+([+-]?) (.*?)(?: (\d+) IVs)?$/);
    return (lv ? 'Lvl ' + lv + ' ' : '') + (x ? (x[3] || 31) + x[1] + ' ' + x[2] : t);
  }
  function words(x, unit) {
    var r = x.result, w = Object.assign({}, r.rawDesc), old = r.rawDesc, me = x.me, you = x.you, same = me.level === you.level && [100, 50, 5].indexOf(me.level) < 0 ? 0 : 1, text;
    // the engine writes the levels only when they differ; the box always wants them
    var la = same && (me.level === you.level || me.level === 100) ? me.level : 0, ld = same && (me.level === you.level || you.level === 100) ? you.level : 0;
    w.attackEVs = ivs(w.attackEVs, la); w.defenseEVs = ivs(w.defenseEVs); w.HPEVs = ivs(w.HPEVs, ld);
    if (!w.attackEVs && la) w.attackEVs = 'Lvl ' + la;
    if (!w.HPEVs && ld) w.HPEVs = 'Lvl ' + ld;
    w.attackerName = x.attacker || me.species; w.defenderName = x.defender || you.species;
    if (toID(w.moveName) === toID(engineName(x.name))) w.moveName = x.name;
    var none = r.range()[1] === 0, dmg = r.damage;
    r.rawDesc = w;
    if (none) r.damage = 1;  // the engine's text needs a number to work with
    unit = unit || '%'; text = calc.Result.prototype.fullDesc.call(r, unit, false);
    if (none) text = text.slice(0, text.lastIndexOf(': ')) + ': 0-0 (0 - 0' + unit + ')';
    r.rawDesc = old; r.damage = dmg;
    var foe = (x.f.sides || [{}, {}])[1 - x.side];
    if (foe.trapped) text = !foe.leechSeed ? text.replace('Leech Seed damage', 'Magma Storm damage') : foe.nightmare ? text : text.replace('Nightmare damage', 'Leech Seed and Magma Storm damage');
    if (!x.status && text.indexOf(' -- ') < 0) text += ' -- possibly the worst move ever';
    return text;
  }
  // the field a trainer's battle starts with (and keeps)
  function fight(t) {
    var f = t.f || '', o = { doubles: !!t.d, weather: /harsh/i.test(f) ? 'Harsh Sunshine' : /sun\b/i.test(f) ? 'Sun' : /\brain/i.test(f) ? 'Rain' : /sandstorm/i.test(f) ? 'Sandstorm' : /snow/i.test(f) ? 'Snow' : '', terrain: (f.match(/(Electric|Grassy|Misty|Psychic) Terrain/) || [0, ''])[1], sides: [{}, {}] };
    if (/Gravity/.test(f)) o.gravity = true;
    if (/Trick Room/.test(f)) o.trickRoom = true;
    if (/Wonder Room/.test(f)) o.wonderRoom = true;
    if (/Tailwind/.test(f)) o.sides[1].tailwind = true;
    if (/Aurora Veil/.test(f)) o.sides[1].auroraVeil = true;
    if (/Magma Storm/.test(f)) o.sides[0].trapped = true;
    if (/Swamp/.test(f)) o.sides[0].swamp = true;
    if (/Fog/.test(f)) o.sides[0].fog = true;
    return o;
  }
  // moves whose power changes during the fight: [[power, when]]
  function steps(list) { return list.map(function (x) { return { bp: x[0], t: x[1] }; }); }
  function count(from, by, n, what) { var o = []; for (var i = 0; i <= n; i++) o.push([from + by * i, i + ' ' + what]); return o; }
  var ROLL = [[30, 'turn 1'], [60, 'turn 2, or turn 1 after Defense Curl'], [120, 'turn 3, or turn 2 after Defense Curl'], [240, 'turn 4, or turn 3 after Defense Curl'], [480, 'turn 5, or turn 4 after Defense Curl'], [960, 'turn 5 after Defense Curl']];
  var VARIES = {
    'Rage Fist': steps(count(50, 50, 6, 'hits taken')), 'Last Respects': steps(count(50, 50, 5, 'fainted')), 'Fury Cutter': steps([[40, '1st use'], [80, '2nd use'], [160, '3rd use']]),
    'Rollout': steps(ROLL), 'Ice Ball': steps(ROLL),
    'Echoed Voice': steps([[40, '1st use'], [80, '2nd use'], [120, '3rd use'], [160, '4th use'], [200, '5th use']]), 'Spit Up': steps([[100, '1 Stockpile'], [200, '2 Stockpiles'], [300, '3 Stockpiles']]),
    'Magnitude': steps([[10, 'Magnitude 4'], [30, 'Magnitude 5'], [50, 'Magnitude 6'], [70, 'Magnitude 7'], [90, 'Magnitude 8'], [110, 'Magnitude 9'], [150, 'Magnitude 10']]), 'Present': steps([[40, '40 power'], [80, '80 power'], [120, '120 power']])
  };
  [['Revenge', 'was hit'], ['Avalanche', 'was hit'], ['Stomping Tantrum', 'last move failed'], ['Temper Flare', 'last move failed'], ['Retaliate', 'ally just fainted'], ['Assurance', 'foe already hit'], ['Fickle Beam', 'full power'], ['Round', 'after a partner'], ['Fusion Flare', 'after Fusion Bolt'], ['Fusion Bolt', 'after Fusion Flare'], ['Lash Out', 'its stats were lowered this turn']].forEach(function (x) {
    var m = D.moves[x[0]]; if (m) VARIES[x[0]] = steps([[m.bp, 'usual power'], [m.bp * 2, x[1]]]);
  });
  ['Bolt Beak', 'Fishious Rend'].forEach(function (n) { VARIES[n] = steps([[D.moves[n].bp, 'by Speed'], [D.moves[n].bp * 2, 'foe just switched in']]); });
  // the power in that list that counts when nothing was chosen
  function usual(name) { var m = D.moves[name]; return POWER[m.e] || m.bp; }
  // how many times a move can hit, for the hits picker (null: always the same)
  function hitChoices(name) {
    var m = D.moves[name]; if (!m) return null;
    if (m.f && m.f.indexOf('multi') >= 0) return [2, 3, 4, 5];
    if (name === 'Dragon Darts') return [1, 2];
    if (name === 'Beat Up') return [1, 2, 3, 4, 5, 6];
    var x = moves[toID(engineName(name))]; if (!x || !x.multiaccuracy) return null;
    var o = []; for (var i = 1; i <= m.n; i++) o.push(i); return o;
  }
  // the damage of each hit, 16 rolls each (or one number when it never varies)
  function perHit(damage) {
    if (typeof damage === 'number') return [[damage]];
    if (typeof damage[0] === 'number') return damage.length === 16 ? [damage] : damage.map(function (x) { return [x]; });
    return damage;
  }

  return { gen: GEN, engineName: engineName, pokemon: pokemon, field: fieldFor, fight: fight, run: run, words: words, speed: speed, accuracy: accuracy, stats: stats, perHit: perHit, staged: staged, enter: enter, order: order, commander: commander, abilityHolds: abilityHolds, works: function (m, f) { return works(m, { isMagicRoom: f.magicRoom }); }, usual: usual, varies: VARIES, hitChoices: hitChoices, startsOn: STARTS_ON, critChance: [1 / 16, 1 / 8, 1 / 2, 1] };
})();
