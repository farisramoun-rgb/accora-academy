export const THEMES = [
  {
    id: "light",
    name: "Light",
    icon: "sun",
    class: "light",
  },
  {
    id: "dark",
    name: "Dark",
    icon: "moon",
    class: "dark",
  },
  {
    id: "ocean",
    name: "Ocean",
    icon: "waves",
    class: "ocean",
  },
  {
    id: "forest",
    name: "Forest",
    icon: "trees",
    class: "forest",
  },
  {
    id: "sunset",
    name: "Sunset",
    icon: "sunset",
    class: "sunset",
  },
  {
    id: "midnight",
    name: "Midnight",
    icon: "star",
    class: "midnight",
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export const getThemeName = (id: ThemeId): string => {
  return THEMES.find((t) => t.id === id)?.name || "Light";
};

export const getThemeIcon = (id: ThemeId): string => {
  return THEMES.find((t) => t.id === id)?.icon || "sun";
};
