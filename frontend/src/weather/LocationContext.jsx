import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getBrowserPosition, reversePlace } from "./api";
import { useI18n } from "../i18n/I18n";

const LocationContext = createContext(null);
const STORAGE_KEY = "agroscan.location";

function loadSaved() {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (v && Number.isFinite(v.lat) && Number.isFinite(v.lon)) return v;
  } catch {
    /* ignore */
  }
  return null;
}

/** Holds the chosen location (kept in the browser only) and its place name. */
export function LocationProvider({ children }) {
  const { lang } = useI18n();
  const [point, setPoint] = useState(loadSaved); // { lat, lon, fallback }
  const [place, setPlace] = useState(null); // { title, detail }
  const [status, setStatus] = useState("idle"); // idle | locating | denied | unsupported | failed

  const choose = useCallback((lat, lon, fallback = "") => {
    const p = { lat, lon, fallback };
    setPoint(p);
    setStatus("idle");
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* ignore */
    }
  }, []);

  const locate = useCallback(async () => {
    setStatus("locating");
    try {
      const { lat, lon } = await getBrowserPosition();
      choose(lat, lon, "");
    } catch (e) {
      setStatus(e.code === "denied" ? "denied" : e.code === "unsupported" ? "unsupported" : "failed");
    }
  }, [choose]);

  // Look up the place name again whenever the point or the language changes.
  useEffect(() => {
    if (!point) {
      setPlace(null);
      return;
    }
    let cancelled = false;
    reversePlace(point.lat, point.lon, lang)
      .then((p) => {
        if (!cancelled) setPlace(p ?? (point.fallback ? { title: point.fallback, detail: "" } : null));
      })
      .catch(() => {
        if (!cancelled) setPlace(point.fallback ? { title: point.fallback, detail: "" } : null);
      });
    return () => {
      cancelled = true;
    };
  }, [point, lang]);

  const value = useMemo(() => ({ point, place, status, choose, locate }), [point, place, status, choose, locate]);
  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error("useLocation must be used inside <LocationProvider>");
  return ctx;
}
