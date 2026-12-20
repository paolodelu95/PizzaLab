import { useEffect, useMemo, useState } from "react";
import { ArrowClockwise, Check, Clock, Sparkle, Thermometer, Warning } from "@phosphor-icons/react";
import { durationLabel } from "../domain/duration";
import { recalculateFromStage, type RescheduleOption } from "../domain/liveReschedule";
import { localDateTime } from "../domain/styles";
import type { DoughConfig, Flour, Stage } from "../domain/types";
import { locale, t } from "../i18n";

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });

const OFFSETS = [
  [-120, "-2 h"],
  [-60, "-1 h"],
  [-30, "-30 min"],
  [0, "Adesso"],
  [30, "+30 min"],
  [60, "+1 h"],
  [120, "+2 h"],
] as const;

/**
 * Ricalcolo in corsa per un impasto attivo: se una procedura è stata eseguita
 * prima o dopo l’orario previsto, propone subito i nuovi tempi (mantenendo la cena
 * oppure spostando l’infornata) e aggiorna anche i promemoria.
 */
export function LiveRescheduleCard({
  config,
  stages,
  completed,
  flours,
  now,
  onApply,
}: {
  config: DoughConfig;
  stages: Stage[];
  completed: string[];
  flours: Flour[];
  now: number;
  onApply: (nextConfig: DoughConfig, option: RescheduleOption, stage: Stage) => void;
}) {
  const selectableStages = useMemo(
    () => stages.filter((s) => s.id !== "bake"),
    [stages],
  );
  const defaultStageId = useMemo(() => {
    const nextPending = selectableStages.find((s) => !completed.includes(s.id));
    return nextPending?.id ?? selectableStages[selectableStages.length - 1]?.id ?? "";
  }, [selectableStages, completed]);

  const [stageId, setStageId] = useState(defaultStageId);
  useEffect(() => {
    if (!selectableStages.some((s) => s.id === stageId)) setStageId(defaultStageId);
  }, [selectableStages, stageId, defaultStageId]);

  const currentStage = selectableStages.find((s) => s.id === stageId) ?? selectableStages[0];
  const plannedAt = currentStage ? new Date(currentStage.at).getTime() : now;
  const overdueMinutes = currentStage ? Math.round((now - plannedAt) / 60000) : 0;

  // Di default propone «Adesso» se siamo già vicini/oltre l’orario previsto, altrimenti +1 h per far vedere subito il ricalcolo.
  const [actualLocal, setActualLocal] = useState(() =>
    localDateTime(new Date(Math.abs(overdueMinutes) >= 15 ? now : plannedAt + 60 * 60000)),
  );
  const currentStageAt = currentStage?.at ?? "";
  useEffect(() => {
    if (!currentStageAt) return;
    const p = new Date(currentStageAt).getTime();
    const diffMin = Math.round((now - p) / 60000);
    setActualLocal(localDateTime(new Date(Math.abs(diffMin) >= 15 ? now : p + 60 * 60000)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageId, currentStageAt]);

  const actualMs = new Date(actualLocal).getTime();
  const plan = useMemo(
    () =>
      currentStage && Number.isFinite(actualMs)
        ? recalculateFromStage(config, currentStage.id, actualMs, flours)
        : null,
    [config, currentStage, actualMs, flours],
  );

  const isOverdue = Boolean(currentStage) && overdueMinutes >= 20 && !completed.includes(currentStage!.id);
  const [open, setOpen] = useState(isOverdue);
  useEffect(() => {
    if (isOverdue) setOpen(true);
  }, [isOverdue]);

  if (!currentStage) return null;

  const setOffsetFromPlanned = (minutes: number) => {
    if (minutes === 0) setActualLocal(localDateTime(new Date(now)));
    else setActualLocal(localDateTime(new Date(plannedAt + minutes * 60000)));
  };

  const absDelta = plan ? Math.abs(plan.deltaHours) : 0;

  return (
    <details
      className={`live-reschedule ${isOverdue ? "is-overdue" : ""}`}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>
        <span className="live-reschedule-icon">
          <ArrowClockwise weight="bold" />
        </span>
        <span className="live-reschedule-head">
          <strong>{t("Hai anticipato o ritardato una fase?")}</strong>
          <small>
            {isOverdue
              ? t("«{title}» è in ritardo di {time}: ricalcola come finire la pizza.", {
                  title: currentStage.title,
                  time: durationLabel(overdueMinutes / 60),
                })
              : t("Scegli la fase e l’orario reale: ricalcoliamo come portare a termine la pizza.")}
          </small>
        </span>
      </summary>

      <div className="live-reschedule-body">
        <div className="reschedule-stage-pills" role="radiogroup" aria-label={t("Quale fase hai anticipato o ritardato?")}>
          <span>{t("Quale fase?")}</span>
          <div>
            {selectableStages.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={s.id === currentStage.id}
                className={s.id === currentStage.id ? "selected" : ""}
                onClick={() => setStageId(s.id)}
              >
                {s.title}
                <small>{clock(new Date(s.at).getTime())}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="reschedule-when">
          <span>{t("Quando l’hai fatta (o la farai)?")}</span>
          <div className="reschedule-offsets" role="group" aria-label={t("Scostamento rapido")}>
            {OFFSETS.map(([min, label]) => {
              const target = min === 0 ? now : plannedAt + min * 60000;
              const active = Number.isFinite(actualMs) && Math.abs(actualMs - target) < 5 * 60000;
              return (
                <button
                  key={label}
                  type="button"
                  className={active ? "selected" : ""}
                  aria-pressed={active}
                  onClick={() => setOffsetFromPlanned(min)}
                >
                  {min === 0 ? t("Adesso") : label}
                </button>
              );
            })}
          </div>
          <label className="field">
            {t("Orario reale della fase")}
            <input
              type="datetime-local"
              value={actualLocal}
              onChange={(event) => event.target.value && setActualLocal(event.target.value)}
            />
          </label>
        </div>

        {plan && plan.status === "on-time" && (
          <div className="reschedule-ontime">
            <Check weight="bold" />
            <span>{t("Sei perfettamente in orario (scostamento sotto 10 minuti): nessuna modifica necessaria.")}</span>
          </div>
        )}

        {plan && plan.status !== "on-time" && (
          <div className="reschedule-results">
            <div className={`reschedule-delta ${plan.status}`}>
              <Clock weight="bold" />
              <span>
                {plan.status === "late"
                  ? t("Ritardo di {time} su «{title}»", { time: durationLabel(absDelta), title: currentStage.title })
                  : t("Anticipo di {time} su «{title}»", { time: durationLabel(absDelta), title: currentStage.title })}
              </span>
            </div>

            {plan.options.length > 0 ? (
              <div className="reschedule-options">
                {plan.options.map((option) => (
                  <article key={option.id} className={`reschedule-option ${option.recommended ? "is-recommended" : ""}`}>
                    <div className="reschedule-option-head">
                      <strong>{option.title}</strong>
                      <span className="reschedule-badge">
                        {option.recommended && <Sparkle weight="fill" aria-hidden="true" />}
                        {option.badge}
                      </span>
                    </div>
                    <p>{option.summary}</p>
                    {option.changes.length > 0 && (
                      <ul className="reschedule-changes">
                        {option.changes.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    )}
                    {option.tempHint && (
                      <div className="reschedule-temp-tip">
                        <Thermometer weight="bold" />
                        <span>{option.tempHint}</span>
                      </div>
                    )}
                    {option.warning && (
                      <div className="reschedule-warning">
                        <Warning weight="fill" />
                        <span>{option.warning}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      className={`button small ${option.recommended ? "primary" : "secondary"}`}
                      onClick={() => {
                        onApply(option.config, option, currentStage);
                        setOpen(false);
                      }}
                    >
                      <Check weight="bold" /> {t("Applica questo piano")}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="reschedule-warning">
                <Warning weight="fill" />
                <span>{t("Scostamento troppo ampio per ricalcolare automaticamente: modifica le date dal pianificatore.")}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
