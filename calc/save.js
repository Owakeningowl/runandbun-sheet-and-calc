/* Reads the Pokémon out of a save file of the game (.sav / .srm), entirely on this computer: nothing is uploaded.
   Layout: two slots of 14 sectors, 4096 bytes each. The newer complete slot counts. Sectors 1-4 hold the party, 5-13 the PC boxes. */
var SaveFile = (function () {
  'use strict';
  var ID = CALC_DATA.ids, L = ID.layout, SECTOR = 4096, DATA = 3968, SLOT = 14, SIGN = 0x08012025, BOXES = 14, EACH = 30;
  // how many bytes of each sector the checksum covers
  function used(total, first, i) { return Math.max(0, Math.min(DATA, total - (i - first) * DATA)); }
  var SIZE = []; for (var n = 0; n < SLOT; n++) SIZE.push(n === 0 ? L.block2 : n < 5 ? used(L.block1, 1, n) : used(L.storage, 5, n));
  var NATURES = 'Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful Rash Calm Gentle Sassy Careful Quirky'.split(' ');
  // which of the four 12-byte parts comes where, by personality % 24
  var ORDER = [
    [0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 2, 3, 1, 1, 2, 3, 2, 3, 1, 1, 2, 3, 2, 3], [1, 1, 2, 3, 2, 3, 0, 0, 0, 0, 0, 0, 2, 3, 1, 1, 3, 2, 2, 3, 1, 1, 3, 2],
    [2, 3, 1, 1, 3, 2, 2, 3, 1, 1, 3, 2, 0, 0, 0, 0, 0, 0, 3, 2, 3, 2, 1, 1], [3, 2, 3, 2, 1, 1, 3, 2, 3, 2, 1, 1, 3, 2, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0]];
  // names of boxes that hold fallen Pokémon
  var GRAVE = /dead|death|died|grave|fallen|faint|killed|tomb|trash|cemet|heaven|lost|(^|[^a-z])r[. ]*i[. ]*p([^a-z]|$)/i;

  var CHARS = { 0x00: ' ', 0x1B: 'é', 0x2D: '&', 0x5C: '(', 0x5D: ')', 0xAB: '!', 0xAC: '?', 0xAD: '.', 0xAE: '-', 0xB0: '…', 0xB1: '“', 0xB2: '”', 0xB3: '‘', 0xB4: '’', 0xB5: '♂', 0xB6: '♀', 0xB8: ',', 0xBA: '/', 0xF0: ':' };
  function letters(v, at, n, more) {
    var s = '', all = []; for (var j = 0; j < n; j++) all.push(v.getUint8(at + j)); all = all.concat(more || []);
    for (var i = 0; i < all.length; i++) {
      var c = all[i]; if (c === 0xFF) break;
      s += c >= 0xBB && c <= 0xD4 ? String.fromCharCode(65 + c - 0xBB) : c >= 0xD5 && c <= 0xEE ? String.fromCharCode(97 + c - 0xD5) : c >= 0xA1 && c <= 0xAA ? String.fromCharCode(48 + c - 0xA1) : CHARS[c] || '';
    }
    return s.trim();
  }
  function id(s) { return s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''); }

  function sectors(v) {
    var best = null;
    for (var slot = 0; slot < 2; slot++) {
      var found = {}, n = 0, counter = 0;
      for (var i = 0; i < SLOT; i++) {
        var at = (slot * SLOT + i) * SECTOR; if (at + SECTOR > v.byteLength || v.getUint32(at + 4088, true) !== SIGN) continue;
        var no = v.getUint16(at + 4084, true), sum = 0; if (no >= SLOT) continue;
        for (var j = 0, right = false; j < 4080 && !right; j += 4) { sum = (sum + v.getUint32(at + j, true)) >>> 0; right = j + 4 >= Math.min(SIZE[no], 2000) && (((sum >>> 16) + sum) & 0xFFFF) === v.getUint16(at + 4086, true); }
        if (!right) continue;
        if (found[no] === undefined) n++;
        found[no] = at; counter = v.getUint32(at + 4092, true);
      }
      if (n === SLOT && (!best || ((counter - best.counter) | 0) > 0)) best = { found: found, counter: counter };
    }
    return best && best.found;
  }
  function join(v, found, from, to) {
    var out = new Uint8Array((to - from + 1) * DATA);
    for (var i = from; i <= to; i++) out.set(new Uint8Array(v.buffer, v.byteOffset + found[i], DATA), (i - from) * DATA);
    return new DataView(out.buffer);
  }

  // one stored Pokémon; null for an empty place, an Egg or a broken entry
  function mon(v, at) {
    var pid = v.getUint32(at, true), trainer = v.getUint32(at + 4, true), key = (pid ^ trainer) >>> 0, raw = new DataView(new ArrayBuffer(48)), sum = 0;
    if (!(v.getUint8(at + 19) & 2)) return null;
    for (var i = 0; i < 48; i += 4) { var w = (v.getUint32(at + 32 + i, true) ^ key) >>> 0; raw.setUint32(i, w, true); sum += (w & 0xFFFF) + (w >>> 16); }
    if ((sum & 0xFFFF) !== v.getUint16(at + 28, true)) return null;
    var part = function (n) { return 12 * ORDER[n][pid % 24]; }, a = part(0), b = part(1), d = part(3);
    var sp = ID.species[raw.getUint16(a, true) & 0x7FF], iv = raw.getUint32(d + 4, true); if (!sp || v.getUint8(at + 19) & 4) return null;
    var exp = raw.getUint32(a + 4, true) & 0x1FFFFF, level = 1, table = ID.exp[sp[1]]; while (level < 100 && table[level + 1] <= exp) level++;
    var trained = [raw.getUint16(b + 6, true) >> 14 & 1, raw.getUint16(b + 6, true) >> 15, raw.getUint8(b + 8) >> 7, raw.getUint8(b + 9) >> 7, raw.getUint8(b + 10) >> 7, raw.getUint8(b + 11) >> 7], ivs = {};
    ['hp', 'atk', 'def', 'spe', 'spa', 'spd'].forEach(function (k, j) { ivs[k] = trained[j] ? 31 : iv >>> 5 * j & 31; });
    var slot = raw.getUint32(d + 8, true) >>> 29 & 3, moves = [0, 2, 4, 6].map(function (o) { return ID.moves[raw.getUint16(b + o, true) & 0x7FF] || ''; });
    var m = { species: sp[0], level: level, nature: NATURES[pid % 25 ^ v.getUint8(at + 18) >> 3] || 'Hardy', ability: sp[2][slot] || sp[2][0], item: ID.items[raw.getUint16(a + 2, true) & 0x3FF] || '', moves: moves, ivs: ivs, friend: raw.getUint8(a + 9), id: pid.toString(16) + trainer.toString(16) + (sp[0] === 'Shedinja' ? 's' : '') };  // Shedinja shares its number with Ninjask
  var nick = letters(v, at + 8, 10), own = [sp[0], CALC_DATA.species[sp[0]].k].map(id);
    if (nick && own.indexOf(id(nick)) < 0) m.nick = nick;
    return m;
  }

  // health: the party keeps HP and status openly, the PC what is missing and a short form of the status
  function ofParty(v, at, m) {
    var s = v.getUint32(at + 80, true); m.hp = v.getUint16(at + 86, true); m.dead = m.hp === 0;
    m.status = s & 7 ? 'slp' : s & 8 ? 'psn' : s & 16 ? 'brn' : s & 32 ? 'frz' : s & 64 ? 'par' : s & 128 ? 'tox' : '';
  }
  function ofBox(v, at, m) { var s = v.getUint8(at + 27) >> 4; m.lost = v.getUint16(at + 30, true) & 0x3FFF; m.status = s >= 1 && s <= 5 ? 'slp' : { 6: 'psn', 7: 'brn', 8: 'frz', 9: 'par', 10: 'tox' }[s] || ''; }

  function read(buffer) {
    var v = new DataView(buffer), found = sectors(v);
    if (!found) throw new Error(buffer.byteLength < 0x1C000 ? 'That is not a save file of the game.' : 'No complete save in that file. Save in the game first, then load the .sav file.');
    var game = join(v, found, 1, 4), pc = join(v, found, 5, 13), party = [], boxes = [], m;
    for (var i = 0; i < Math.min(6, game.getUint8(L.count)); i++) { m = mon(game, L.party + i * 100); if (m) { ofParty(game, L.party + i * 100, m); party.push(m); } }
    for (var b = 0; b < BOXES; b++) {
      var dead = GRAVE.test(letters(pc, L.names + b * 9, 9));
      for (var j = 0; j < EACH; j++) { m = mon(pc, L.boxes + (b * EACH + j) * 80); if (m) { ofBox(pc, L.boxes + (b * EACH + j) * 80, m); m.dead = dead; boxes.push(m); } }
    }
    return { party: party, boxes: boxes };
  }
  return { read: read };
})();
