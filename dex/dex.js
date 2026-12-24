// the address: the dex wants to own the whole site ("/pokemon/arcanine"); here it is kept behind a # so links can be shared and reloaded
(function () {
  var last = null;
  function wrap(fn) {
    return function (state, title, url) {
      var p = typeof url === 'string' && url.charAt(0) === '/' && url.indexOf('//') !== 0 ? url.slice(1) : null;
      if (p === null) return url === undefined ? fn.call(history, state, title) : fn.call(history, state, title, url);
      last = p; return fn.call(history, state, title, location.pathname + (p && !/^runandbun|^rnb\/|^dex\//.test(p) ? '#' + p : ''));
    };
  }
  history.replaceState = wrap(History.prototype.replaceState); history.pushState = wrap(History.prototype.pushState);
  var here = function () { return decodeURIComponent(location.hash.slice(1)); };
  window.dexStart = here();
  window.dexOpen = function () { var h = here(); if (h === last || !window.pokedex) return; last = h; pokedex.go(h, h ? 1 : 0, false, null, true); };
  window.dexFirst = function () { if (!dexStart) return; last = dexStart; History.prototype.replaceState.call(history, null, '', '#' + dexStart); pokedex.go(dexStart, 1, false, null, true); };
  window.addEventListener('hashchange', function () { dexOpen(); }); window.addEventListener('popstate', function () { setTimeout(dexOpen, 0); });
  // opening one of its links in a new tab
  function own(ev) { var a = ev.target.closest && ev.target.closest('a[href^="/"]'); if (a && a.getAttribute('href').charAt(1) !== '/' && (ev.type === 'contextmenu' || ev.button === 1 || ev.metaKey || ev.ctrlKey)) a.setAttribute('href', location.pathname + '#' + a.getAttribute('href').slice(1)); }
  document.addEventListener('mousedown', own, true); document.addEventListener('contextmenu', own, true);
  // the same light or dark as the sheet and the calculator
  var dark = document.getElementById('dark'), b = document.getElementById('theme'), k = true; try { k = localStorage.getItem('rnbsheet-theme') !== 'light'; } catch (e) {}
  function show() { dark.disabled = !k; document.documentElement.setAttribute('data-theme', k ? 'dark' : 'light'); b.textContent = k ? '\u2600 Light' : '\u263E Dark'; }
  b.addEventListener('click', function () { k = !k; try { localStorage.setItem('rnbsheet-theme', k ? 'dark' : 'light'); } catch (e) {} show(); }); show();
})();
