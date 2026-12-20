import { ArrowRight, Bell, BookmarkSimple, CalendarCheck, Clock, Fire, SlidersHorizontal, Snowflake, Warning } from "@phosphor-icons/react";
import { stylePhoto } from "../data/photos";
import { durationLabel } from "../domain/duration";
import { countForPeople, type StartTiming } from "../domain/recipes";
import type { calculate } from "../domain/calculator";
import { localDateTime, styles } from "../domain/styles";
import type { DoughConfig, Stage } from "../domain/types";
import { locale, t, tn } from "../i18n";
import { formatTemp, formatWeight } from "../services/units";
import { WeightValue } from "./WeightValue";

type Result = Extract<ReturnType<typeof calculate>, { ok: true }>;

const when = (iso: string) =>
  new Date(iso).toLocaleString(locale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const shortClock = (iso: string) =>
  new Date(iso).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });

const shortDay = (iso: string, now: number) => {
  const date = new Date(iso);
  const today = new Date(now);
  const diff = Math.round(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
      new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) /
      86400000,
  );
  if (diff === 0) return t("oggi");
  if (diff === 1) return t("domani");
  return date.toLocaleDateString(locale(), { weekday: "short" });
};

function quickMealSlots(now: number) {
  const base = new Date(now);
  const make = (daysOffset: number, hour: number) => {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysOffset, hour, 0, 0, 0);
    return { ms: d.getTime(), iso: localDateTime(d), date: d };
  };
  const slots: { id: string; label: string; sub: string; iso: string; ms: number }[] = [];

  const tonight = make(0, 20);
  if (tonight.ms - now >= 8.5 * 3600000) {
    slots.push({ id: "tonight", label: t("Stasera"), sub: "20:00", iso: tonight.iso, ms: tonight.ms });
  }

  const tomorrowLunch = make(1, 13);
  if (tomorrowLunch.ms - now >= 8.5 * 3600000) {
    slots.push({ id: "tomorrow-lunch", label: t("Domani pranzo"), sub: "13:00", iso: tomorrowLunch.iso, ms: tomorrowLunch.ms });
  }

  const tomorrowDinner = make(1, 20);
  slots.push({ id: "tomorrow-dinner", label: t("Domani cena"), sub: "20:00", iso: tomorrowDinner.iso, ms: tomorrowDinner.ms });

  const inTwoDays = make(2, 20);
  const twoDaysName = inTwoDays.date.toLocaleDateString(locale(), { weekday: "short" });
  slots.push({
    id: "in-2-days",
    label: t("{day} cena", { day: twoDaysName.charAt(0).toUpperCase() + twoDaysName.slice(1) }),
    sub: "20:00",
    iso: inTwoDays.iso,
    ms: inTwoDays.ms,
  });

  const daysToSat = (6 - base.getDay() + 7) % 7;
  if (daysToSat >= 3) {
    const sat = make(daysToSat, 20);
    slots.push({ id: "saturday", label: t("Sabato cena"), sub: "20:00", iso: sat.iso, ms: sat.ms });
  }

  return slots.slice(0, 4);
}

/** Riduce le pieghe multiple nella mini-anteprima così la tabella resta leggibile a colpo d’occhio. */
function previewStages(timeline: Stage[]): Stage[] {
  if (timeline.length <= 5) return timeline;
  const keep = timeline.filter((s) => !s.id.startsWith("fold-") && s.id !== "bulk" && s.id !== "preheat");
  return keep.length >= 3 ? keep : timeline.slice(0, 5);
}

/**
 * La pizza guidata in 3 scelte chiare: stile (passo 1 sopra), persone e orario (passo 2),
 * anteprima completa con tabella di marcia e avvio immediato (passo 3).
 * Chi vuole regolare ogni dettaglio passa ai 4 passaggi completi con un tocco.
 */
export function QuickPlan({
  config: c,
  result,
  timeline,
  timing,
  isPan,
  busy,
  now,
  activeName,
  onPeople,
  onEat,
  onStart,
  onSave,
  onCustomize,
}: {
  config: DoughConfig;
  result: ReturnType<typeof calculate>;
  timeline: Stage[];
  timing: StartTiming;
  isPan: boolean;
  busy: boolean;
  now: number;
  activeName?: string;
  onPeople: (count: number) => void;
  onEat: (bakeAt: string) => void;
  onStart: () => void;
  onSave: () => void;
  onCustomize: () => void;
}) {
  const ok = result.ok ? (result as Result) : null;
  const warnings = ok ? ok.advice.filter((item) => item.level !== "info") : [];
  const natural = ["sourdough", "licoli"].includes(c.yeast);
  const mealSlots = quickMealSlots(now);
  const bakeMs = new Date(c.bakeAt).getTime();
  const compactSteps = previewStages(timeline);
  const styleName = styles.find((s) => s.id === c.styleId)?.name ?? "Pizza";

  const quantitySummary = isPan
    ? `${tn(c.count, "{count} teglia", "{count} teglie")} · ${c.panShape === "round" ? `Ø ${c.panDiameter} cm` : `${c.panWidth}×${c.panLength} cm`}`
    : `${tn(c.count, "{count} pizza", "{count} pizze")} · ${formatWeight(c.ballWeight)}`;

  return (
    <section className="quick-plan" aria-labelledby="quick-title">
      <h2 id="quick-title" className="visually-hidden">{t("Pizza rapida")}</h2>

      {/* PASSO 2: Per quanti e quando mangiate */}
      <div id="quick-step-2" className="panel quick-step-card">
        <div className="quick-step-head">
          <span className="quick-step-num" aria-hidden="true">2</span>
          <div>
            <h3>{t("Per quanti e quando mangiate?")}</h3>
            <p>{t("Dosi e orari di impasto si ricalcolano automaticamente.")}</p>
          </div>
        </div>

        <div className="quick-people-block">
          <div className="quick-people-top">
            <span>{t("Per quante persone?")}</span>
            <em className="quick-quantity-pill">{quantitySummary}</em>
          </div>
          <div className="lead-options quick-people-group" role="group" aria-label={t("Per quante persone?")}>
            <div>
              {[2, 4, 6, 8, 10].map((people, index, all) => {
                const chosen =
                  c.count === countForPeople(people, isPan) &&
                  !all.slice(index + 1).some((other) => countForPeople(other, isPan) === c.count);
                return (
                  <button
                    key={people}
                    className={chosen ? "selected" : ""}
                    aria-pressed={chosen}
                    onClick={() => onPeople(countForPeople(people, isPan))}
                  >
                    {people}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="quick-meal-block">
          <div className="quick-meal-chips" role="group" aria-label={t("Scelta rapida orario pasto")}>
            {mealSlots.map((slot) => {
              const active = Number.isFinite(bakeMs) && Math.abs(bakeMs - slot.ms) < 45 * 60000;
              return (
                <button
                  key={slot.id}
                  type="button"
                  className={active ? "selected" : ""}
                  aria-pressed={active}
                  onClick={() => onEat(slot.iso)}
                >
                  <strong>{slot.label}</strong>
                  <small>{slot.sub}</small>
                </button>
              );
            })}
          </div>
          <label className="field quick-eat">
            {t("Quando vuoi mangiare?")}
            <input
              type="datetime-local"
              value={c.bakeAt}
              onChange={(event) => event.target.value && onEat(event.target.value)}
            />
          </label>
        </div>
      </div>

      {/* PASSO 3: Card protagonista con foto della pizza scelta, pesi gerarchici e progressione */}
      <div id="quick-step-3" className="panel quick-step-card quick-step-launch">
        <div className="quick-step-head">
          <span className="quick-step-num is-final" aria-hidden="true">3</span>
          <div>
            <h3>{t("Il tuo piano è pronto")}</h3>
            <p>
              {ok
                ? t("{hours} di lievitazione · controlla tempi e ingredienti prima di partire.", {
                    hours: durationLabel(ok.hours),
                  })
                : t("Controlla i valori per completare il piano.")}
            </p>
          </div>
        </div>

        {ok ? (
          <>
            <div className="quick-result">
              <div className="quick-hero-style">
                <img src={stylePhoto(c.styleId)} alt="" />
                <div>
                  <strong>{t(styleName)}</strong>
                  <span>
                    {quantitySummary} · {c.hydration.toLocaleString(locale(), { maximumFractionDigits: 1 })}% · {formatTemp(c.ovenTemp)}
                  </span>
                </div>
              </div>

              <div className="quick-window-pair">
                <div className="quick-start">
                  <Clock weight="duotone" />
                  <div>
                    <span>{t("Si comincia")}</span>
                    <strong>{timeline[0] ? when(timeline[0].at) : "—"}</strong>
                  </div>
                </div>
                <div className="quick-start is-bake">
                  <Fire weight="duotone" />
                  <div>
                    <span>{t("Inforni")}</span>
                    <strong>{when(c.bakeAt)}</strong>
                  </div>
                </div>
              </div>

              {compactSteps.length > 0 && (
                <ol className="quick-mini-timeline" aria-label={t("Anteprima delle fasi")}>
                  {compactSteps.map((stage) => (
                    <li key={stage.id} className={stage.id === "cold" ? "is-cold" : stage.id === "bake" ? "is-bake" : ""}>
                      <i className="timeline-node" aria-hidden="true" />
                      <time>
                        {shortClock(stage.at)}
                        <small>{shortDay(stage.at, now)}</small>
                      </time>
                      <span>{stage.title}</span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="quick-phases">
                <span className="phase-warm"><b>{durationLabel(c.bulkHours)}</b> {t("fuori frigo")}</span>
                {c.coldHours > 0 && <span className="phase-cold"><Snowflake weight="duotone" /> <b>{durationLabel(c.coldHours)}</b> {t("in frigo")}</span>}
                <span className="phase-proof"><b>{durationLabel(c.proofHours)}</b> {t("di appretto")}</span>
              </div>

              <div className="quick-doses-card">
                <dl className="quick-doses quick-doses-primary">
                  <div><dt>{t("Farina")}</dt><dd><WeightValue grams={ok.flour} /></dd></div>
                  <div><dt>{t("Acqua")}</dt><dd><WeightValue grams={ok.water} /></dd></div>
                </dl>
                <dl className="quick-doses-micro">
                  <div><dt>{t("Sale")}</dt><dd><WeightValue grams={ok.salt} digits={1} /></dd></div>
                  <div><dt>{natural ? t("Madre") : t("Lievito")}</dt><dd><WeightValue grams={ok.yeast} digits={natural ? 0 : 2} /></dd></div>
                  {ok.oil > 0 && <div><dt>{t("Olio")}</dt><dd><WeightValue grams={ok.oil} digits={1} /></dd></div>}
                  {ok.sugar > 0 && <div><dt>{c.styleId === "teglia-croccante" ? t("Miele") : t("Zucchero")}</dt><dd><WeightValue grams={ok.sugar} digits={1} /></dd></div>}
                </dl>
                <small className="quick-flour">{ok.flourBreakdown.map((item) => t(item.name)).join(" + ")}</small>
              </div>
            </div>

            {warnings.length > 0 && (
              <div className="quick-warnings">
                <Warning weight="fill" />
                <div>
                  <strong>{warnings.map((item) => item.title).join(" · ")}</strong>
                  <button className="text-button" onClick={onCustomize}>{t("Personalizza per sistemare")}</button>
                </div>
              </div>
            )}

            <div className="quick-launch-box">
              <div className="quick-actions">
                <button className="button primary" disabled={busy || timing === "expired"} onClick={onStart}>
                  {timing === "future" ? <><CalendarCheck /> {t("Programma")}</> : timing === "late" ? <><Clock /> {t("Parti adesso")}</> : <><Bell /> {t("Inizia ora")}</>}
                </button>
                <button className="button secondary" disabled={busy} onClick={onSave}>
                  <BookmarkSimple /> {t("Salva per dopo")}
                </button>
              </div>
              <p className="quick-launch-hint">
                {timing === "future"
                  ? t("Attiva la guida passo passo nel Diario, la bilancia «In cucina» e i promemoria per ogni fase.")
                  : timing === "late"
                    ? t("L’orario ideale è già passato: ti aiutiamo a partire adesso spostando la cena o ricalcolando i tempi.")
                    : t("È il momento giusto per impastare: avvii subito la guida passo passo e i timer.")}
              </p>
            </div>
            {activeName && <p className="small-muted">{t("Hai già «{name}» in corso: avviando questa, l’altra tornerà tra le salvate.", { name: activeName })}</p>}
          </>
        ) : (
          <div className="quick-warnings">
            <Warning weight="fill" />
            <div>
              <strong>{(result as { errors: string[] }).errors[0]}</strong>
              <button className="text-button" onClick={onCustomize}>{t("Personalizza per sistemare")}</button>
            </div>
          </div>
        )}

        <button className="quick-customize" onClick={onCustomize}>
          <SlidersHorizontal />
          <span><strong>{t("Personalizza in 4 passaggi")}</strong><small>{t("Farina, miscele, lievitazione manuale, forno e condimenti")}</small></span>
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
