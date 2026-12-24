(function () {
  var b = document.querySelector('.theme-toggle'), d = document.documentElement;
  function show() { var k = d.classList.contains('dark-mode'); b.textContent = k ? '☀ Light' : '☾ Dark'; b.setAttribute('aria-label', 'Switch to ' + (k ? 'light' : 'dark') + ' mode'); }
  b.addEventListener('click', function () { d.classList.toggle('dark-mode'); try { localStorage.setItem('rnbsheet-theme', d.classList.contains('dark-mode') ? 'dark' : 'light'); } catch (e) {} show(); }); show();
})();
