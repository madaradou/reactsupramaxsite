// Runs before first paint (blocking script in <head>): applies the saved theme
// to avoid a flash, and on the home page starts downloading the hero image early.
// Kept as an external file so the Content-Security-Policy needs no inline hash.
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  if (location.pathname === '/') {
    // The page opens on the film: a dawn sky instead of an empty screen (DayFilm.css)
    document.documentElement.setAttribute('data-film', 'on');

    // Same choice as pickShot() in src/components/DayFilm.jsx
    var link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.setAttribute('fetchpriority', 'high');
    link.href = '/film/' + (window.innerWidth < window.innerHeight ? 'tall' : 'wide') + '-dawn.webp';
    document.head.appendChild(link);
  }
})();
