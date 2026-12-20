import { locale, t } from "../i18n";
import { Check, CheckCircle, Clock, Gauge, ListChecks } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { durationLabel } from "../domain/duration";
import type { DoughConfig, Flour, Recipe, Stage } from "../domain/types";
import { FermentationCheck } from "./FermentationCheck";
import { LiveRescheduleCard } from "./LiveRescheduleCard";
import { TemperatureLog } from "./TemperatureLog";

const dateLabel = (date: string) =>
  new Date(date).toLocaleString(locale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function ActiveDoughJournal({
  recipe,
  stages,
  flours,
  now,
  onEdit,
  onMessage,
  tools,
}: {
  recipe: Recipe;
  stages: Stage[];
  flours: Flour[];
  now: number;
  onEdit: (patch: Partial<Recipe>) => void;
  onMessage: (message: string) => void;
  tools?: ReactNode;
}) {
  const completed = new Set(recipe.completedStages);
  const nextStage = stages.find((stage) => !completed.has(stage.id));
  const completedCount = stages.filter((stage) => completed.has(stage.id)).length;
  const overdueHours = nextStage ? (now - new Date(nextStage.at).getTime()) / 3600000 : 0;
  const isLate = overdueHours > 20 / 60;

  const updateConfig = (patch: Partial<DoughConfig>) => {
    onEdit({ config: { ...recipe.config, ...patch } });
  };

  return (
    <section className="active-dough-journal" aria-label={t("Controlli impasto attivo")}>
      <div className={`active-focus-card ${nextStage ? "" : "complete"}`}>
        <header className="active-focus-top">
          <span className="active-focus-eyebrow">
            <i className="live-dot" aria-hidden="true" />
            {t("IMPASTO IN CORSO")}
          </span>
          <b className="active-focus-count">{completedCount}/{stages.length}</b>
        </header>

        <div
          className="active-stage-track"
          role="img"
          aria-label={t("{completedCount} fasi completate su {length}", { completedCount, length: stages.length })}
        >
          {stages.map((stage) => (
            <i
              key={stage.id}
              className={
                completed.has(stage.id)
                  ? "done"
                  : stage.id === nextStage?.id
                    ? isLate
                      ? "current is-late"
                      : "current"
                    : ""
              }
            />
          ))}
        </div>

        {nextStage ? (
          <div className="active-focus-body">
            <span className={`active-focus-time ${isLate ? "is-late" : ""}`}>
              <Clock weight="bold" aria-hidden="true" />
              {isLate
                ? t("In ritardo di {time}", { time: durationLabel(overdueHours) })
                : dateLabel(nextStage.at)}
            </span>
            <strong>{nextStage.title}</strong>
            <p>{nextStage.detail}</p>
            <div className="active-focus-actions">
              {tools}
              <button
                type="button"
                className="button secondary active-done-btn"
                onClick={() =>
                  onEdit({
                    completedStages: [...new Set([...recipe.completedStages, nextStage.id])],
                  })
                }
              >
                <Check weight="bold" /> {t("Fatto")}
              </button>
            </div>
          </div>
        ) : (
          <div className="active-focus-body">
            <span className="active-focus-time is-done">
              <CheckCircle weight="fill" aria-hidden="true" />
              {t("PIANO COMPLETATO")}
            </span>
            <strong>{t("È il momento di annotare il risultato")}</strong>
            {tools && <div className="active-focus-actions">{tools}</div>}
          </div>
        )}
      </div>

      <details className="active-stage-list">
        <summary>
          <ListChecks weight="duotone" />
          <span>
            {t("Segna le fasi fatte ·")} {completedCount}/{stages.length}
          </span>
        </summary>
        <div className="checklist">
          {stages.map((stage) => (
            <label key={stage.id}>
              <input
                type="checkbox"
                checked={completed.has(stage.id)}
                onChange={(event) =>
                  onEdit({
                    completedStages: event.target.checked
                      ? [...recipe.completedStages, stage.id]
                      : recipe.completedStages.filter((id) => id !== stage.id),
                  })
                }
              />
              <span>
                <strong>{stage.title}</strong>
                <small>{dateLabel(stage.at)}</small>
                <p>{stage.detail}</p>
              </span>
            </label>
          ))}
        </div>
      </details>

      <LiveRescheduleCard
        config={recipe.config}
        stages={stages}
        completed={recipe.completedStages}
        flours={flours}
        now={now}
        onApply={(nextConfig, option, stage) => {
          onEdit({ config: nextConfig });
          onMessage(
            t("Piano ricalcolato da «{stage}» ({choice}): orari e promemoria aggiornati.", {
              stage: stage.title,
              choice: option.title.toLowerCase(),
            }),
          );
        }}
      />

      <div className="live-check-zone is-compact">
        <span className="live-check-label">{t("CONTROLLO DURANTE LA LAVORAZIONE")}</span>
        <details className="fermentation-check-drawer">
          <summary>
            <Gauge weight="duotone" />
            <span>
              <strong>{t("Check di fermentazione")}</strong>
              <small>{t("Confronta crescita reale e consistenza con il piano")}</small>
            </span>
          </summary>
          <div className="fermentation-check-drawer-body">
            <FermentationCheck
              config={recipe.config}
              onUpdate={updateConfig}
              onApplied={() => onMessage(t("Tempi dell’impasto attivo aggiornati nel diario."))}
            />
          </div>
        </details>
        <TemperatureLog
          recipe={recipe}
          onChange={(temperatureReadings) => onEdit({ temperatureReadings })}
        />
      </div>
    </section>
  );
}
