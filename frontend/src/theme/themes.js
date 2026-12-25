// Colour themes. Each one sets the accent colour, a second glow colour,
// the page background and the surface colour of inputs.
// The same values are applied through CSS variables in src/index.css.

export const THEMES = [
  {
    id: "neon",
    name: { en: "Neon Green", mr: "निऑन हिरवा", hi: "नियॉन हरा" },
    accent: "#39ff9c",
    glow: "#22d3ee",
    bg: "#05080f",
    surface: "#0b1220",
  },
  {
    id: "ocean",
    name: { en: "Ocean Blue", mr: "सागरी निळा", hi: "सागर नीला" },
    accent: "#38bdf8",
    glow: "#818cf8",
    bg: "#040b14",
    surface: "#08141f",
  },
  {
    id: "violet",
    name: { en: "Royal Purple", mr: "शाही जांभळा", hi: "शाही बैंगनी" },
    accent: "#a78bfa",
    glow: "#f472b6",
    bg: "#080612",
    surface: "#110c1f",
  },
  {
    id: "sunset",
    name: { en: "Sunset Orange", mr: "सूर्यास्त केशरी", hi: "सूर्यास्त नारंगी" },
    accent: "#fb923c",
    glow: "#f43f5e",
    bg: "#100804",
    surface: "#1a0f09",
  },
  {
    id: "rose",
    name: { en: "Rose Pink", mr: "गुलाबी", hi: "गुलाबी" },
    accent: "#fb7185",
    glow: "#fbbf24",
    bg: "#12060a",
    surface: "#1c0b11",
  },
  {
    id: "gold",
    name: { en: "Golden Field", mr: "सोनेरी शेत", hi: "सुनहरा खेत" },
    accent: "#facc15",
    glow: "#86efac",
    bg: "#0e0c04",
    surface: "#17140a",
  },
  {
    id: "teal",
    name: { en: "Deep Teal", mr: "गडद हिरवट निळा", hi: "गहरा टील" },
    accent: "#2dd4bf",
    glow: "#a3e635",
    bg: "#03100e",
    surface: "#071a17",
  },
];

export const DEFAULT_THEME = "neon";
export const THEME_KEY = "agroscan.theme";
