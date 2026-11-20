import type { Settings } from "./model";
export const wallpapers = [
  ["crimson", "Crimson Nocturne"],
  ["rain", "Neon Rain"],
  ["wisteria", "Wisteria Dusk"],
  ["coast", "Coral Coast"],
  ["thorn", "Yor · Thorn Princess"],
  ["noir", "Yor · Scarlet Noir"],
] as const;
export function wallpaperImage(settings: Settings) {
  if (settings.wallpaper === "upload") return settings.uploadedArt;
  return wallpapers.some(([id]) => id === settings.wallpaper)
    ? "/wallpapers/" + settings.wallpaper + ".webp"
    : undefined;
}
function ink(color: string) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722 >
    0.179
    ? "#101012"
    : "#ffffff";
}
export function applyAppearance(settings: Settings) {
  const root = document.documentElement,
    image = wallpaperImage(settings);
  root.dataset.wallpaper = image ? "art" : "default";
  if (image) root.style.setProperty("--desk-wallpaper", 'url("' + image + '")');
  else root.style.removeProperty("--desk-wallpaper");
  const p = settings.customPalette;
  if (p) {
    root.style.setProperty("--custom-bg", p.background);
    root.style.setProperty("--custom-accent", p.accent);
    root.style.setProperty("--custom-ink", ink(p.background));
    root.style.setProperty("--custom-button-ink", ink(p.accent));
    root.style.setProperty(
      "--custom-scheme",
      ink(p.background) === "#ffffff" ? "dark" : "light",
    );
  }
}
