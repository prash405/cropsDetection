import { Cpu } from "lucide-react";
import { useI18n } from "../i18n/I18n";

/**
 * Dropdown to choose which engine analyses the photo.
 * Engines that are unavailable (e.g. missing API key) or do not support
 * the current task are shown but disabled.
 */
export default function EngineSelect({ engines, task, value, onChange, disabled }) {
  const { t } = useI18n();
  return (
    <label className="mb-4 flex items-center justify-center gap-2 text-sm text-slate-400">
      <Cpu size={16} className="text-neon" />
      <span>{t("model")}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-full border border-white/15 bg-[var(--surface)] px-3 py-1.5 text-slate-200 outline-none focus:border-neon"
      >
        {engines.map((e) => {
          const supported = e.tasks.includes(task);
          const usable = e.available && supported;
          const note = !supported ? ` ${t("notForTask")}` : !e.available ? ` (${e.reason})` : "";
          return (
            <option key={e.id} value={e.id} disabled={!usable}>
              {e.label}
              {e.offline ? "" : ` · ${t("online")}`}
              {note}
            </option>
          );
        })}
      </select>
    </label>
  );
}
