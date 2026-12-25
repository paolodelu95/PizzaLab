import { locale, t, tn } from "../i18n";
/**
 * Durate leggibili in cucina: «1,33 h» non dice niente, «1 h 20 min» sì.
 * Sotto l’ora si leggono solo i minuti, fino a sei ore si usano ore e minuti,
 * oltre restano le ore con un decimale perché i minuti non servono più.
 */
export function durationLabel(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return "0 min";
  const minutes = Math.round(hours * 60);
  if (minutes < 60) return `${minutes} min`;
  if (hours < 6) {
    const whole = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest === 0 ? `${whole} h` : `${whole} h ${rest} min`;
  }
  return `${hours.toLocaleString(locale(), { maximumFractionDigits: 1 })} h`;
}

/** Attese e scostamenti: oltre le sei ore i decimali non aiutano («tra 25 h»), oltre due giorni si contano i giorni. */
export function waitLabel(hours: number) {
  if (!(hours >= 6)) return durationLabel(hours);
  if (hours < 48) return `${Math.round(hours)} h`;
  return tn(Math.round(hours / 24), "{count} giorno", "{count} giorni");
}

/** «oggi», «domani» o il giorno della settimana. */
export function relativeDay(iso: string, now: number) {
  const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const date = new Date(iso);
  const days = Math.round((midnight(date) - midnight(new Date(now))) / 86400000);
  return days === 0 ? t("oggi") : days === 1 ? t("domani") : date.toLocaleDateString(locale(), { weekday: "long" });
}
