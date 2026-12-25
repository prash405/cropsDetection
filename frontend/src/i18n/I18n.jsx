import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CROPS, DISEASES, LANGS, PESTS, STRINGS } from "./translations";

const I18nContext = createContext(null);
const STORAGE_KEY = "agroscan.lang";

function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.some((l) => l.id === saved)) return saved;
  } catch {
    /* localStorage can be blocked */
  }
  return "en";
}

const plain = (s) => s.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
// "Esca_(Black_Measles)" -> "esca black measles"
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Translate a model label (disease, crop, pest or weed) into the chosen language. */
export function translateLabel(label, lang) {
  const english = plain(label);
  if (lang === "en" || !label) return english;

  const key = norm(label);
  if (PESTS[key]) return PESTS[key][lang] ?? english;

  // Disease labels: "Tomato___Late_blight", "Sugarcane_Bacterial_Blight", "Rice___Healthy"
  let cropPart = label;
  let diseasePart = null;
  if (label.includes("___")) {
    [cropPart, diseasePart] = label.split("___");
  } else {
    const first = norm(label).split(" ")[0];
    if (CROPS[first] && label.includes("_")) {
      cropPart = label.slice(0, label.indexOf("_"));
      diseasePart = label.slice(label.indexOf("_") + 1);
    }
  }

  const cropKey = norm(cropPart).split(" ")[0];
  const crop = CROPS[cropKey]?.[lang];
  if (!crop) return english;
  if (diseasePart === null || diseasePart === undefined) return crop;

  const dKey = norm(diseasePart);
  const disease = DISEASES[dKey]?.[lang] ?? plain(diseasePart);
  return `${crop} – ${disease}`;
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);

  const setLang = useCallback((l) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
    document.documentElement.lang = l;
  }, []);

  const value = useMemo(() => {
    const dict = STRINGS[lang];
    const t = (key, ...args) => {
      const v = dict[key] ?? STRINGS.en[key];
      return typeof v === "function" ? v(...args) : v;
    };
    return {
      lang,
      setLang,
      t,
      wc: (k) => dict.wc[k],
      tl: (label) => translateLabel(label, lang),
      locale: LANGS.find((l) => l.id === lang).locale,
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
