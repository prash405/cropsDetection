import { useEffect, useState } from "react";
import { Palette } from "lucide-react";
import { useI18n } from "../i18n/I18n";
import { DEFAULT_THEME, THEMES, THEME_KEY } from "./themes";

function initialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    /* localStorage can be blocked */
  }
  return DEFAULT_THEME;
}

/** Row of colour dots. The choice is saved in the browser and applied as data-theme on <html>. */
export default function ThemeSwitch() {
  const { lang, t } = useI18n();
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  return (
    <div className="glass flex w-fit items-center gap-2 rounded-full px-3 py-1.5" role="group" aria-label={t("theme")}>
      <Palette size={14} className="text-neon" aria-hidden="true" />
      {THEMES.map((th) => {
        const name = th.name[lang] ?? th.name.en;
        const active = th.id === theme;
        return (
          <button
            key={th.id}
            onClick={() => setTheme(th.id)}
            title={name}
            aria-label={name}
            aria-pressed={active}
            className={`h-5 w-5 rounded-full border transition hover:scale-110 ${
              active ? "scale-110 border-white ring-2 ring-white/60" : "border-white/30"
            }`}
            style={{ background: `linear-gradient(135deg, ${th.accent}, ${th.glow})` }}
          />
        );
      })}
    </div>
  );
}
