/*
 * Light/dark toggle for the Editorial theme (button in _includes/masthead.html).
 * - Nothing saved: the page follows the OS/browser setting (prefers-color-scheme, handled in _sass/_editorial.scss).
 * - A click switches to the opposite of what is showing now, sets <html data-theme="light|dark">
 *   and remembers it in localStorage. The saved value is applied early by _includes/head/custom.html.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'ksrae-blog:theme';
  var root = document.documentElement;
  var buttons = document.querySelectorAll('.theme-toggle');
  if (!buttons.length) {
    return;
  }

  var systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function currentTheme() {
    var chosen = root.getAttribute('data-theme');
    if (chosen === 'light' || chosen === 'dark') {
      return chosen;
    }
    return systemDark && systemDark.matches ? 'dark' : 'light';
  }

  function updateLabels() {
    var text = currentTheme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-label', text);
      buttons[i].setAttribute('title', text);
    }
  }

  function saveTheme(theme) {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* Storage unavailable: the choice lasts for this page only. */
    }
  }

  function toggle() {
    var next = currentTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    saveTheme(next);
    updateLabels();
  }

  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener('click', toggle);
  }

  /* Keep the label right if the OS theme changes while the reader has not picked one. */
  if (systemDark) {
    if (systemDark.addEventListener) {
      systemDark.addEventListener('change', updateLabels);
    } else if (systemDark.addListener) {
      systemDark.addListener(updateLabels);
    }
  }

  updateLabels();
})();
