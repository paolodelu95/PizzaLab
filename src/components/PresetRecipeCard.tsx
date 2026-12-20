import { useEffect } from "react";
import { ArrowRight, BookOpen, CaretDown, Check, Sparkle, X } from "@phosphor-icons/react";
import { presetRecipes, type PresetRecipe } from "../data/presetRecipes";
import { stylePhoto } from "../data/photos";
import type { DoughConfig } from "../domain/types";
import { t } from "../i18n";
import { useCloseOnBack } from "../services/backNavigation";

/**
 * Scheda ricetta completa abbinata a uno stile (es. «Teglia croccante · Ferro blu 40×30»):
 * carica in un tocco farine, dosi, tempi, planetaria e forno originali, e permette
 * di leggere tutto il procedimento passo passo direttamente dal pianificatore.
 */
export function PresetRecipeCard({
  preset,
  config,
  onApply,
}: {
  preset: PresetRecipe;
  config: DoughConfig;
  onApply: (preset: PresetRecipe) => void;
}) {
  const p = preset.configPatch;
  const loaded =
    config.styleId === preset.styleId &&
    config.flourId === p.flourId &&
    config.secondFlourId === (p.secondFlourId ?? "") &&
    Math.abs(config.hydration - (p.hydration ?? config.hydration)) < 0.2 &&
    (p.mixerProfileId ? config.mixerProfileId === p.mixerProfileId : true);

  return (
    <section className={`preset-recipe-card ${loaded ? "is-loaded" : ""}`} aria-label={t(preset.name)}>
      <div className="preset-recipe-head">
        <div className="preset-recipe-title">
          <span className="preset-recipe-badge">
            <Sparkle weight="fill" aria-hidden="true" />
            {t(preset.badge)}
          </span>
          <h3>{t(preset.name)}</h3>
          <p>{t(preset.subtitle)}</p>
        </div>
        <button
          type="button"
          className={`button small ${loaded ? "selected is-applied" : "primary"}`}
          onClick={() => onApply(preset)}
        >
          {loaded ? (
            <>
              <Check weight="bold" /> {t("Ricetta caricata")}
            </>
          ) : (
            <>
              <Sparkle weight="bold" /> {t("Usa ricetta originale")}
            </>
          )}
        </button>
      </div>
      <div className="preset-recipe-chips" aria-hidden="true">
        {preset.highlights.map((item) => (
          <span key={item}>{t(item)}</span>
        ))}
      </div>
      <p className="preset-recipe-summary">{t(preset.summary)}</p>
      <details className="preset-recipe-guide">
        <summary>
          <BookOpen weight="duotone" aria-hidden="true" />
          <span>{t("Procedimento completo passo passo")}</span>
          <CaretDown className="preset-caret" aria-hidden="true" />
        </summary>
        <div className="preset-recipe-sections">
          {preset.sections.map((section) => (
            <div key={section.heading} className="preset-section">
              <h4>{t(section.heading)}</h4>
              <ol>
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <strong>{t(step.title)}</strong>
                    <p>{t(step.text)}</p>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

/** Pannello con tutte le ricette collaudate pronte da caricare in un tocco. */
export function PresetRecipesSheet({
  open,
  onSelect,
  onClose,
}: {
  open: boolean;
  onSelect: (preset: PresetRecipe) => void;
  onClose: () => void;
}) {
  useCloseOnBack(open, onClose);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="flour-picker-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="flour-picker-sheet presets-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="presets-sheet-title"
      >
        <header>
          <div>
            <span className="eyebrow">{t("RICETTE PRONTE")}</span>
            <h2 id="presets-sheet-title">{t("Ricette di casa")}</h2>
          </div>
          <button aria-label={t("Chiudi ricette pronte")} onClick={onClose} autoFocus>
            <X />
          </button>
        </header>
        <div className="presets-sheet-list">
          {presetRecipes.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-sheet-item"
              onClick={() => {
                onSelect(preset);
                onClose();
              }}
            >
              <img src={stylePhoto(preset.styleId)} alt="" loading="lazy" />
              <span>
                <strong>{t(preset.name)}</strong>
                <small>{t(preset.subtitle)}</small>
                <em>{preset.highlights.map((h) => t(h)).join(" · ")}</em>
              </span>
              <ArrowRight aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
