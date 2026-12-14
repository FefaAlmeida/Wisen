const storageKey = "wisen-theme";
const paletteStorageKey = "wisen-accent"; // Keep the palette IDs saved by the previous selector.
const systemQuery = "(prefers-color-scheme: dark)";
const themeChange = "wisen-theme-change";
const brandAppearanceSections = [
  "",
  "como-funciona",
  "auth",
  "conta",
  "demo",
  "paginaCadastro",
  "paginaDemonstracao",
  "paginaLogin",
];

export const defaultPalette = "wisen";
export const palettes = [
  { value: defaultPalette, label: "Azul-marinho e dourado", name: "Wisen" },
  { value: "blue", label: "Azul-petróleo e coral" },
  { value: "violet", label: "Ameixa e lavanda" },
  { value: "green", label: "Verde-floresta e areia" },
];

export function getTheme() {
  const theme = document.documentElement.dataset.theme;
  return theme === "light" || theme === "dark" ? theme : "system";
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}

export function setTheme(theme) {
  savePreference(storageKey, theme);
  refreshAppearance({ theme });
}

export function getPalette() {
  return document.documentElement.dataset.palette ?? defaultPalette;
}

export function setPalette(palette) {
  savePreference(paletteStorageKey, palette);
  refreshAppearance({ palette });
}

export function refreshAppearance(preferences) {
  window.dispatchEvent(new CustomEvent(themeChange, { detail: preferences }));
}

export function subscribeToTheme(onChange) {
  window.addEventListener(themeChange, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(themeChange, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export const initializeTheme = `
  (() => {
    const root = document.documentElement;
    const system = window.matchMedia(${JSON.stringify(systemQuery)});
    const key = ${JSON.stringify(storageKey)};
    const paletteKey = ${JSON.stringify(paletteStorageKey)};
    const palettes = ${JSON.stringify(palettes.map(({ value }) => value))};
    const brandSections = ${JSON.stringify(brandAppearanceSections)};
    let savedTheme = readPreference(key);
    let savedPalette = readPreference(paletteKey);

    function readPreference(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    }

    function apply() {
      const section = window.location.pathname.split('/')[1];
      const useBrand = brandSections.includes(section);
      const theme = section === '' || section === 'como-funciona' ? 'dark' : useBrand ? 'system' : savedTheme;
      const preference = theme === 'light' || theme === 'dark' ? theme : 'system';
      root.dataset.theme = preference;
      root.classList.toggle('dark', preference === 'dark' || (preference === 'system' && system.matches));
      root.dataset.palette = !useBrand && palettes.includes(savedPalette) ? savedPalette : ${JSON.stringify(defaultPalette)};
    }

    apply();
    system.addEventListener('change', apply);
    window.addEventListener(${JSON.stringify(themeChange)}, ({ detail }) => {
      if (detail?.theme) savedTheme = detail.theme;
      if (detail?.palette) savedPalette = detail.palette;
      apply();
    });
    window.addEventListener('storage', (event) => {
      if (event.storageArea !== localStorage) return;
      if (event.key === key || event.key === null) savedTheme = event.newValue;
      if (event.key === paletteKey || event.key === null) savedPalette = event.newValue;
      apply();
    });
  })();
`;
