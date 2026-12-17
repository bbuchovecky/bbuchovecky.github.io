// Theme handling shared by every page.
// Loaded synchronously in <head> so the theme is applied before first paint
// (no flash of the light theme for dark-mode visitors).
//
// Modes cycle auto -> light -> dark -> auto. "auto" follows the OS setting.
// The resolved theme is written to <html data-bs-theme="..."> so Bootstrap's
// built-in color modes do the rest.
(function () {
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  const getMode = () => localStorage.getItem('theme') || 'auto';
  const resolve = (mode) =>
    mode === 'auto' ? (systemDark.matches ? 'dark' : 'light') : mode;

  function apply() {
    const mode = getMode();
    const theme = resolve(mode);
    root.setAttribute('data-bs-theme', theme);
    updateToggleIcon(mode);
    updateSocialIcons(theme);
  }

  // Toggle button icon: what the current mode is.
  const toggleIcons = { auto: 'sun-moon', light: 'moon', dark: 'sun' };
  const fallback = { auto: '🌗', light: '🌙', dark: '☀️' };
  const svgCache = {};

  async function updateToggleIcon(mode) {
    const el = document.getElementById('theme-icon');
    if (!el) return;
    const name = toggleIcons[mode];
    try {
      if (!svgCache[name]) {
        const res = await fetch(`/assets/${name}.svg`);
        svgCache[name] = await res.text();
      }
      el.innerHTML = svgCache[name];
    } catch (err) {
      el.textContent = fallback[mode];
    }
  }

  // Social icons (home page): dark theme uses the light-colored icons.
  function updateSocialIcons(theme) {
    const variant = theme === 'dark' ? 'light' : 'dark';
    ['mail', 'linkedin', 'github', 'googlescholar'].forEach((name) => {
      const img = document.getElementById(`${name}-icon`);
      if (img) img.src = `/assets/${name}_${variant}.svg`;
    });
  }

  // Set the theme attribute immediately, before the body renders.
  root.setAttribute('data-bs-theme', resolve(getMode()));

  document.addEventListener('DOMContentLoaded', () => {
    apply();

    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();

    const toggle = document.getElementById('theme-toggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        const next = { auto: 'light', light: 'dark', dark: 'auto' }[getMode()];
        if (next === 'auto') localStorage.removeItem('theme');
        else localStorage.setItem('theme', next);
        apply();
      });
    }
  });

  // Small API for other scripts (e.g. the terminal's `theme` command).
  window.siteTheme = {
    get: getMode,
    set(mode) {
      if (mode === 'auto') localStorage.removeItem('theme');
      else localStorage.setItem('theme', mode);
      apply();
    },
  };

  // Follow OS changes while in auto mode.
  systemDark.addEventListener('change', () => {
    if (getMode() === 'auto') apply();
  });
})();
