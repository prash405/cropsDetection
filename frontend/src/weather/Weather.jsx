import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Gauge,
  MapPin,
  Moon,
  Navigation,
  Search,
  Sprout,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { useI18n } from "../i18n/I18n";
import { useLocation } from "./LocationContext";
import { buildAdvice, fetchForecast, searchPlaces, weatherKind } from "./api";

const ICONS = {
  clear: Sun,
  partly: CloudSun,
  overcast: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  showers: CloudRain,
  snow: CloudSnow,
  thunder: CloudLightning,
};

function WeatherIcon({ code, night, size = 24, className = "" }) {
  const kind = weatherKind(code);
  const Icon = kind === "clear" && night ? Moon : ICONS[kind];
  return <Icon size={size} className={className} />;
}

export default function Weather() {
  const { t, lang, wc, locale } = useI18n();
  const { point, place, status, choose, locate } = useLocation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!point) {
      setForecast(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchForecast(point.lat, point.lon)
      .then((f) => !cancelled && setForecast(f))
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [point]);

  async function onSearch(e) {
    e.preventDefault();
    const name = query.trim();
    if (name.length < 2) return;
    setSearching(true);
    try {
      setResults(await searchPlaces(name, lang));
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  function pickPlace(p) {
    choose(p.lat, p.lon, p.name);
    setResults(null);
    setQuery("");
  }

  const statusText = {
    locating: t("locating"),
    denied: t("permDenied"),
    unsupported: t("geoUnsupported"),
    failed: t("geoFailed"),
  }[status];

  return (
    <div className="space-y-5">
      {/* Location bar */}
      <div className="glass rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <MapPin className="shrink-0 text-neon" />
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">
                {place?.title ?? (point ? "..." : t("chooseLocation"))}
              </p>
              {place?.detail && <p className="truncate text-xs text-slate-400">{place.detail}</p>}
            </div>
          </div>
          <button
            onClick={locate}
            disabled={status === "locating"}
            className="flex items-center gap-2 rounded-full bg-neon px-4 py-2 text-sm font-semibold text-black shadow-[0_0_20px_rgba(57,255,156,0.4)] transition hover:brightness-110 disabled:opacity-50"
          >
            <Navigation size={16} />
            {t("useMyLocation")}
          </button>
        </div>

        <form onSubmit={onSearch} className="mt-4 flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="min-w-0 flex-1 rounded-full border border-white/15 bg-[#0b1220] px-4 py-2 text-sm outline-none focus:border-neon"
          />
          <button
            type="submit"
            disabled={searching}
            className="glass flex items-center gap-2 rounded-full px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-50"
          >
            <Search size={16} />
            {t("search")}
          </button>
        </form>

        {results && (
          <ul className="mt-3 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10">
            {results.length === 0 && <li className="px-4 py-3 text-sm text-slate-400">{t("noResults")}</li>}
            {results.map((r) => (
              <li key={`${r.lat},${r.lon}`}>
                <button
                  onClick={() => pickPlace(r)}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-white/10"
                >
                  <span className="font-medium">{r.name}</span>
                  {r.detail && <span className="ml-2 text-xs text-slate-400">{r.detail}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        {statusText && (
          <p
            className={`mt-3 text-sm ${status === "locating" ? "text-slate-400" : "text-amber-300"}`}
          >
            {statusText}
          </p>
        )}
      </div>

      {loading && !forecast && <p className="text-center text-sm text-slate-400">{t("loadingWeather")}</p>}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertTriangle size={16} /> {t("weatherError")}
        </div>
      )}

      {forecast && !error && <Report f={forecast} />}
    </div>
  );
}

function Report({ f }) {
  const { t, wc, locale } = useI18n();
  const c = f.current;
  const adv = buildAdvice(f);
  const nowHour = c.time.slice(0, 13) + ":00";
  const idx = Math.max(0, f.hourly.time.findIndex((x) => x >= nowHour));
  const soil = f.hourly.soil_moisture_3_to_9cm?.[idx];
  const d = f.daily;

  const cards = [
    { tone: adv.spray === "ok" ? "good" : "bad", text: adv.spray === "ok" ? t("sprayOk") : t("sprayBad") },
    {
      tone: adv.irrigation === "skip" ? "good" : adv.irrigation === "needed" ? "warn" : "info",
      text: { skip: t("irrigSkip"), needed: t("irrigNeeded"), check: t("irrigCheck") }[adv.irrigation],
    },
    {
      tone: { low: "good", medium: "warn", high: "bad" }[adv.risk],
      text: `${t("diseaseRisk")}: ${{ low: t("riskLow"), medium: t("riskMedium"), high: t("riskHigh") }[adv.risk]}. ${t("riskHours", adv.humidHours)}`,
    },
  ];
  if (adv.heat !== null) cards.push({ tone: "bad", text: t("heat", adv.heat) });
  if (adv.cold !== null) cards.push({ tone: "bad", text: t("cold", adv.cold) });

  const tone = {
    good: "border-neon/30 bg-neon/10 text-emerald-200",
    warn: "border-amber-400/30 bg-amber-400/10 text-amber-200",
    bad: "border-red-500/30 bg-red-500/10 text-red-300",
    info: "border-cyan-400/30 bg-cyan-400/10 text-cyan-200",
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      {/* Current */}
      <div className="glass rounded-3xl p-6">
        <div className="flex items-center gap-5">
          <WeatherIcon code={c.weather_code} night={c.is_day === 0} size={64} className="text-neon" />
          <div>
            <p className="font-display text-5xl font-bold">{Math.round(c.temperature_2m)}°C</p>
            <p className="text-sm text-slate-300">{wc(weatherKind(c.weather_code))}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <Metric icon={Thermometer} label={t("feelsLike")} value={`${Math.round(c.apparent_temperature)}°C`} />
          <Metric icon={Droplets} label={t("humidity")} value={`${c.relative_humidity_2m}%`} />
          <Metric icon={Wind} label={t("wind")} value={`${Math.round(c.wind_speed_10m)} km/h`} />
          <Metric icon={CloudRain} label={t("rain")} value={`${c.precipitation} mm`} />
          <Metric
            icon={Sprout}
            label={t("soil")}
            value={soil == null ? "-" : `${(soil * 100).toFixed(0)}%`}
          />
          <Metric icon={Gauge} label={t("rainChance")} value={`${d.precipitation_probability_max[0] ?? 0}%`} />
        </div>
      </div>

      {/* Farm advice */}
      <div className="glass rounded-3xl p-6">
        <h3 className="mb-3 font-semibold">{t("farmAdvice")}</h3>
        <div className="space-y-2">
          {cards.map((x, i) => (
            <p key={i} className={`rounded-xl border px-4 py-2.5 text-sm ${tone[x.tone]}`}>
              {x.text}
            </p>
          ))}
        </div>
        <p className="mt-3 text-xs text-slate-500">{t("adviceNote")}</p>
      </div>

      {/* 7-day forecast */}
      <div className="glass rounded-3xl p-6">
        <h3 className="mb-3 font-semibold">{t("forecast7")}</h3>
        <ul className="divide-y divide-white/10">
          {d.time.map((day, i) => (
            <li key={day} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="w-24 shrink-0 text-slate-300">
                {i === 0
                  ? t("today")
                  : new Date(`${day}T12:00`).toLocaleDateString(locale, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
              </span>
              <WeatherIcon code={d.weather_code[i]} size={20} className="shrink-0 text-cyan-glow" />
              <span className="hidden min-w-0 flex-1 truncate text-slate-400 sm:block">
                {wc(weatherKind(d.weather_code[i]))}
              </span>
              <span className="ml-auto flex items-center gap-1 text-xs text-slate-400">
                <Droplets size={13} />
                {d.precipitation_probability_max[i] ?? 0}%
              </span>
              <span className="w-24 shrink-0 text-right">
                <span className="font-medium">{Math.round(d.temperature_2m_max[i])}°</span>
                <span className="text-slate-500"> / {Math.round(d.temperature_2m_min[i])}°</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5">
      <Icon size={18} className="shrink-0 text-neon" />
      <div className="min-w-0">
        <p className="truncate text-xs text-slate-400">{label}</p>
        <p className="font-medium">{value}</p>
      </div>
    </div>
  );
}
