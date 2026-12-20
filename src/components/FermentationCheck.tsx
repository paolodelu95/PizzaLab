import { t } from "../i18n";
import { CheckCircle, Gauge, Thermometer } from "@phosphor-icons/react";
import { useState } from "react";
import { MIN_COLD_HOURS } from "../domain/calculator";
import type { DoughConfig } from "../domain/types";
import { SliderField } from "./Fields";
import { HelpTip } from "./HelpTip";

type Structure = "tight" | "elastic" | "weak";
export function FermentationCheck({ config, onUpdate, onApplied }: { config: DoughConfig; onUpdate: (patch: Partial<DoughConfig>) => void; onApplied?: () => void }) {
  const [rise, setRise] = useState(1.5);
  const [temperature, setTemperature] = useState(config.roomTemp);
  const [structure, setStructure] = useState<Structure>("elastic");
  const fast = rise >= 2 || structure === "weak" || temperature >= config.roomTemp + 2;
  const slow = !fast && (rise < 1.35 || structure === "tight" || temperature <= config.roomTemp - 3);
  const status = fast ? [t("Sta correndo"), t("Riduci il prossimo tratto caldo o anticipa il frigo.")] : slow ? [t("Serve più tempo"), t("Allunga l’appretto e tieni l’impasto coperto in un ambiente leggermente più tiepido.")] : [t("Sviluppo regolare"), t("Mantieni il piano e ricontrolla prima del passaggio successivo.")];
  const minBulk = Math.max(0.5, (config.foldCount * config.foldIntervalMinutes) / 60);
  const apply = () => {
    if (fast) {
      const step = rise >= 2.6 || structure === "weak" ? 1 : 0.5;
      if (config.coldHours >= MIN_COLD_HOURS) {
        const bulkDelta = Math.min(step, Math.max(0, config.bulkHours - minBulk));
        if (bulkDelta >= 0.25) {
          onUpdate({
            planMode: "date",
            bulkHours: Math.round((config.bulkHours - bulkDelta) * 4) / 4,
            coldHours: Math.min(96, Math.round((config.coldHours + bulkDelta) * 4) / 4),
          });
        } else {
          const proofDelta = Math.min(step, Math.max(0, config.proofHours - 1.5));
          onUpdate({
            planMode: "date",
            proofHours: Math.max(1, Math.round((config.proofHours - proofDelta) * 4) / 4),
            coldHours: Math.min(96, Math.round((config.coldHours + proofDelta) * 4) / 4),
          });
        }
      } else {
        onUpdate({ planMode: "date", proofHours: Math.max(0.5, Math.round((config.proofHours - step) * 4) / 4) });
      }
    } else if (slow) {
      const extra = rise < 1.15 || temperature <= config.roomTemp - 5 ? 1.5 : 1;
      onUpdate({ planMode: "date", proofHours: Math.min(24, Math.round((config.proofHours + extra) * 4) / 4) });
    }
    onApplied?.();
  };
  return <section className="fermentation-check">
    <div className="panel-title"><span className="section-icon"><Gauge /></span><div><h2>{t("Check di fermentazione")} <HelpTip topic="controllo" /></h2><p>{t("Confronta ciò che vedi con il piano attivo.")}</p></div></div>
    <div className="fermentation-check-fields live-slider-fields"><SliderField label={t("Crescita osservata")} value={rise} onChange={setRise} min={1} max={4} step={0.1} unit="×" /><SliderField label={t("Temperatura reale")} value={temperature} onChange={setTemperature} min={5} max={40} step={0.5} quantity="temp" /></div>
    <div className="structure-options"><span>{t("Come lo senti?")}</span>{(["tight", "elastic", "weak"] as const).map((item) => <button key={item} className={structure === item ? "selected" : ""} onClick={() => setStructure(item)}>{item === "tight" ? t("Tenace") : item === "elastic" ? t("Elastico") : t("Debole / cedevole")}</button>)}</div>
    <article className={fast ? "fast" : slow ? "slow" : "ok"}><Thermometer /><div><strong>{status[0]}</strong><p>{status[1]}</p></div></article>
    {(fast || slow) && <button className="button secondary full" onClick={apply}><CheckCircle /> {t("Applica la correzione ai tempi")}</button>}
  </section>;
}
