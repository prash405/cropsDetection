import { useEffect, useState } from "react";
import { CloudRain } from "lucide-react";
import { useI18n } from "../i18n/I18n";
import { useLocation } from "./LocationContext";
import { buildAdvice, fetchForecast } from "./api";

/** Short weather note shown under a disease result (rain and fungal risk for 3 days). */
export default function WeatherHint() {
  const { t } = useI18n();
  const { point } = useLocation();
  const [adv, setAdv] = useState(null);

  useEffect(() => {
    if (!point) {
      setAdv(null);
      return;
    }
    let cancelled = false;
    fetchForecast(point.lat, point.lon)
      .then((f) => !cancelled && setAdv(buildAdvice(f)))
      .catch(() => !cancelled && setAdv(null));
    return () => {
      cancelled = true;
    };
  }, [point]);

  if (!point) {
    return <p className="mt-5 text-center text-xs text-slate-500">{t("hintNoLocation")}</p>;
  }
  if (!adv) return null;

  const level = { low: t("riskLow"), medium: t("riskMedium"), high: t("riskHigh") }[adv.risk];
  return (
    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
      <CloudRain size={18} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">{t("hintTitle")}</p>
        <p className="text-cyan-200/90">{t("hintText", adv.maxPop3, level)}</p>
      </div>
    </div>
  );
}
