import { locale, t } from "../i18n";
import { buildTimeline, MIN_COLD_HOURS, validateConfig } from "./calculator";
import { durationLabel } from "./duration";
import { localDateTime } from "./styles";
import { formatTemp } from "../services/units";
import type { DoughConfig, Flour, Stage } from "./types";

const HOUR = 3600000;
const roundQuarter = (hours: number) => Math.round(hours * 4) / 4;
const roundHalf = (hours: number) => Math.round(hours * 2) / 2;
const roundToMinute = (ms: number) => Math.round(ms / 60000) * 60000;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const clock = (iso: string) =>
  new Date(iso).toLocaleString(locale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export interface RescheduleOption {
  id: "keep" | "shift";
  title: string;
  badge: string;
  summary: string;
  changes: string[];
  tempHint?: string;
  warning?: string;
  recommended: boolean;
  config: DoughConfig;
}

export interface LiveReschedulePlan {
  stage: Stage;
  plannedAt: number;
  actualAt: number;
  /** Ore di scostamento: positivo = in ritardo, negativo = in anticipo. */
  deltaHours: number;
  status: "on-time" | "late" | "early";
  options: RescheduleOption[];
}

/**
 * Calcola la temperatura ambiente necessaria perché l’impasto compia `targetEqHours`
 * ore equivalenti di fermentazione dentro `availableHours` ore reali (legge Q10 = 2 ogni 10 °C).
 */
export function recommendedTempForWindow(
  targetEqHours: number,
  availableHours: number,
): number | null {
  if (!(targetEqHours > 0) || !(availableHours > 0.25)) return null;
  const neededRate = targetEqHours / availableHours;
  const temp = 22 + 10 * Math.log2(neededRate);
  if (!Number.isFinite(temp)) return null;
  return Math.round(temp * 2) / 2;
}

function describeTempHint(
  targetTemp: number | null,
  currentRoomTemp: number,
  late: boolean,
): { hint?: string; warning?: string } {
  if (targetTemp === null) return {};
  if (Math.abs(targetTemp - currentRoomTemp) < 1.2) return {};
  if (targetTemp >= 15 && targetTemp <= 28) {
    if (targetTemp > currentRoomTemp) {
      return {
        hint:
          targetTemp >= 25
            ? t("Per compensare il ritardo tieni l’impasto a circa {temp} (es. forno spento con la sola lucina accesa).", { temp: formatTemp(targetTemp, 1) })
            : t("Per recuperare il ritardo sposta l’impasto in un punto più tiepido, intorno a {temp}.", { temp: formatTemp(targetTemp, 1) }),
      };
    }
    return {
      hint: t("Per rallentare l’anticipo tieni l’impasto in un punto più fresco, intorno a {temp}.", { temp: formatTemp(targetTemp, 1) }),
    };
  }
  return {
    warning: late
      ? t("Resta pochissimo tempo a temperatura ambiente: l’impasto potrebbe arrivare ancora un po’ indietro o tenace.")
      : t("C’è molto tempo extra prima di infornare: valuta di rimettere l’impasto al fresco per evitare che ceda."),
  };
}

function phaseChanges(before: DoughConfig, after: DoughConfig): string[] {
  const list: string[] = [];
  if (Math.abs(before.bulkHours - after.bulkHours) >= 0.2)
    list.push(t("Puntata: {from} → {to}", { from: durationLabel(before.bulkHours), to: durationLabel(after.bulkHours) }));
  if (Math.abs(before.coldHours - after.coldHours) >= 0.2)
    list.push(t("Frigo: {from} → {to}", { from: durationLabel(before.coldHours), to: durationLabel(after.coldHours) }));
  if (Math.abs(before.proofHours - after.proofHours) >= 0.2)
    list.push(t("Appretto: {from} → {to}", { from: durationLabel(before.proofHours), to: durationLabel(after.proofHours) }));
  if (before.bakeAt !== after.bakeAt)
    list.push(t("Infornata: {when}", { when: clock(after.bakeAt) }));
  return list;
}

/**
 * Ricalcola le fasi rimanenti di un impasto già avviato quando una procedura viene
 * svolta in anticipo o in ritardo rispetto al piano originale.
 *
 * Principio fisico: una volta impastato il lievito è fisso, quindi per mantenere
 * l’impasto al picco giusto si conservano le ore equivalenti di fermentazione
 * `E = (puntata + appretto) * roomRate + frigo * coldRate`, ribilanciando frigo/ambiente
 * oppure spostando l’orario dell’infornata.
 */
export function recalculateFromStage(
  config: DoughConfig,
  stageId: string,
  actualAtMs: number,
  flours?: Flour[],
): LiveReschedulePlan | null {
  const stages = buildTimeline(config, flours);
  const stage = stages.find((item) => item.id === stageId);
  if (!stage) return null;

  const plannedAt = new Date(stage.at).getTime();
  const actualAt = roundToMinute(actualAtMs);
  const deltaHours = (actualAt - plannedAt) / HOUR;
  const absMinutes = Math.abs(Math.round(deltaHours * 60));
  const status: LiveReschedulePlan["status"] =
    absMinutes < 10 ? "on-time" : deltaHours > 0 ? "late" : "early";

  const roomRate = 2 ** ((config.roomTemp - 22) / 10);
  const coldRate = 0.08 * 2 ** ((config.fridgeTemp - 4) / 5);
  const targetEq =
    (config.bulkHours + config.proofHours) * roomRate + config.coldHours * coldRate;
  const minBulk = Math.max(0.25, (config.foldCount * config.foldIntervalMinutes) / 60);
  const bakeMs = new Date(config.bakeAt).getTime();
  const startMs = new Date(config.startAt).getTime();
  const baseManual = (patch: Partial<DoughConfig>): DoughConfig => ({
    ...config,
    planMode: "date",
    ...patch,
  });
  const shiftTime = (ms: number, hours: number) =>
    localDateTime(new Date(roundToMinute(ms + hours * HOUR)));

  const options: RescheduleOption[] = [];

  // 1. Fase di avvio / impasto / preimpasto / autolisi: la fermentazione vera parte da qui.
  if (["preferment", "autolyse", "mix", "bulk"].includes(stageId) || stageId.startsWith("fold-")) {
    // Strategia A: sposta tutto dello scostamento → impasto e maturazione identici al 100%.
    const shifted = baseManual({
      bakeAt: shiftTime(bakeMs, deltaHours),
      startAt: Number.isFinite(startMs) ? shiftTime(startMs, deltaHours) : config.startAt,
    });
    if (!validateConfig(shifted).length) {
      options.push({
        id: "shift",
        title: deltaHours >= 0 ? t("Sposta l’infornata in avanti") : t("Anticipa l’infornata"),
        badge: t("Equilibrio perfetto"),
        summary: t("Mantieni identiche tutte le durate di riposo e inforni {when}.", { when: clock(shifted.bakeAt) }),
        changes: phaseChanges(config, shifted),
        recommended: Math.abs(deltaHours) >= 3 || config.coldHours === 0,
        config: shifted,
      });
    }

    // Strategia B: mantieni l'orario della cena ribilanciando frigo e ambiente a parità di ore equivalenti.
    const totalWindow = config.bulkHours + config.coldHours + config.proofHours - deltaHours;
    if (totalWindow >= Math.max(2, minBulk + 0.5)) {
      if (config.coldHours > 0) {
        const idealWarm = (targetEq - totalWindow * coldRate) / (roomRate - coldRate);
        const minWarm = Math.max(minBulk + 1.5, 2.5);
        const warmNew = clamp(roundQuarter(idealWarm), minWarm, Math.min(24, totalWindow));
        let coldNew = roundQuarter(totalWindow - warmNew);
        let kept: DoughConfig | null = null;
        let tempInfo: { hint?: string; warning?: string } = {};

        if (coldNew >= MIN_COLD_HOURS && coldNew <= 96) {
          const oldWarm = Math.max(0.5, config.bulkHours + config.proofHours);
          const bulkShare = config.bulkHours / oldWarm;
          const bulkNew = clamp(roundQuarter(warmNew * bulkShare), minBulk, Math.min(24, warmNew - 1.5));
          const proofNew = clamp(roundQuarter(warmNew - bulkNew), 1.5, 24);
          coldNew = clamp(roundQuarter(totalWindow - bulkNew - proofNew), MIN_COLD_HOURS, 96);
          kept = baseManual({ bulkHours: bulkNew, coldHours: coldNew, proofHours: proofNew });
        } else if (totalWindow >= minBulk + 1) {
          // Finestra troppo corta per il frigo: passa tutto a temperatura ambiente.
          const bulkNew = clamp(roundQuarter(totalWindow * 0.45), minBulk, Math.max(minBulk, totalWindow - 1));
          const proofNew = clamp(roundQuarter(totalWindow - bulkNew), 0.5, 24);
          kept = baseManual({ bulkHours: bulkNew, coldHours: 0, proofHours: proofNew });
          const neededTemp = recommendedTempForWindow(targetEq, bulkNew + proofNew);
          tempInfo = describeTempHint(neededTemp, config.roomTemp, deltaHours > 0);
        }

        if (kept && !validateConfig(kept).length) {
          const actualEq = (kept.bulkHours + kept.proofHours) * roomRate + kept.coldHours * coldRate;
          if (!tempInfo.hint && !tempInfo.warning && Math.abs(actualEq - targetEq) / targetEq > 0.14) {
            const neededWarmEq = Math.max(0.4, targetEq - kept.coldHours * coldRate);
            tempInfo = describeTempHint(
              recommendedTempForWindow(neededWarmEq, kept.bulkHours + kept.proofHours),
              config.roomTemp,
              deltaHours > 0,
            );
          }
          options.unshift({
            id: "keep",
            title: t("Mantieni l’ora della cena"),
            badge: t("Stesso orario"),
            summary:
              kept.coldHours > 0
                ? t("Ribilancia frigo e tempi fuori frigo per arrivare pronto comunque {when}.", { when: clock(config.bakeAt) })
                : t("Elimina il passaggio in frigo e completa la lievitazione a temperatura ambiente per infornare {when}.", { when: clock(config.bakeAt) }),
            changes: phaseChanges(config, kept),
            tempHint: tempInfo.hint,
            warning: tempInfo.warning,
            recommended: !tempInfo.warning && kept.coldHours >= MIN_COLD_HOURS,
            config: kept,
          });
        }
      } else {
        // Tutto fuori frigo: mantieni la cena adattando le fasi e indicando la temperatura ideale.
        const bulkShare = config.bulkHours / Math.max(0.5, config.bulkHours + config.proofHours);
        const bulkNew = clamp(roundQuarter(totalWindow * bulkShare), minBulk, Math.max(minBulk, totalWindow - 0.5));
        const proofNew = clamp(roundQuarter(totalWindow - bulkNew), 0.5, 24);
        const kept = baseManual({ bulkHours: bulkNew, coldHours: 0, proofHours: proofNew });
        if (!validateConfig(kept).length) {
          const tempInfo = describeTempHint(
            recommendedTempForWindow(targetEq, bulkNew + proofNew),
            config.roomTemp,
            deltaHours > 0,
          );
          options.unshift({
            id: "keep",
            title: t("Mantieni l’ora della cena"),
            badge: t("Stesso orario"),
            summary: t("Adatta puntata e appretto per infornare comunque {when}.", { when: clock(config.bakeAt) }),
            changes: phaseChanges(config, kept),
            tempHint: tempInfo.hint,
            warning: tempInfo.warning,
            recommended: !tempInfo.warning,
            config: kept,
          });
        }
      }
    }
  } else if (stageId === "cold") {
    // 2. Ingresso in frigo in anticipo o in ritardo: la puntata reale è cambiata!
    const bulkActual = clamp(roundQuarter(config.bulkHours + deltaHours), Math.max(0.25, minBulk), 24);
    const remainingEq = Math.max(0.5, targetEq - bulkActual * roomRate);
    const remainingWindow = config.coldHours + config.proofHours - deltaHours;

    // Strategia A: mantieni la cena, compensando la durata del frigo e dell’appretto.
    if (remainingWindow >= MIN_COLD_HOURS + 1.5) {
      const idealProof = (remainingEq - remainingWindow * coldRate) / (roomRate - coldRate);
      const proofNew = clamp(roundQuarter(idealProof), 1.5, Math.min(12, remainingWindow - MIN_COLD_HOURS));
      const coldNew = clamp(roundQuarter(remainingWindow - proofNew), MIN_COLD_HOURS, 96);
      const kept = baseManual({
        bulkHours: bulkActual,
        coldHours: coldNew,
        proofHours: proofNew,
      });
      if (!validateConfig(kept).length) {
        const eqLeft = Math.max(0.4, remainingEq - coldNew * coldRate);
        const tempInfo = describeTempHint(
          recommendedTempForWindow(eqLeft, proofNew),
          config.roomTemp,
          deltaHours > 0,
        );
        options.push({
          id: "keep",
          title: t("Mantieni l’ora della cena"),
          badge: t("Consigliato"),
          summary:
            deltaHours > 0
              ? t("La puntata è durata di più: teniamo l’impasto più a lungo in frigo e accorciamo l’appretto finale per infornare {when}.", { when: clock(config.bakeAt) })
              : t("Sei andato in frigo prima: tiriamo fuori l’impasto in anticipo così recupera in appretto e inforni {when}.", { when: clock(config.bakeAt) }),
          changes: phaseChanges(config, kept),
          tempHint: tempInfo.hint,
          warning: tempInfo.warning,
          recommended: !tempInfo.warning,
          config: kept,
        });
      }
    }

    // Strategia B: mantieni il frigo previsto e ricalcola l’appretto spostando la cena.
    const coldKept = clamp(roundHalf(config.coldHours), MIN_COLD_HOURS, 96);
    const proofIdeal = clamp(roundQuarter((remainingEq - coldKept * coldRate) / roomRate), 2, 12);
    const shiftHours = bulkActual + coldKept + proofIdeal - (config.bulkHours + config.coldHours + config.proofHours);
    const shifted = baseManual({
      bulkHours: bulkActual,
      coldHours: coldKept,
      proofHours: proofIdeal,
      bakeAt: shiftTime(bakeMs, shiftHours),
    });
    if (!validateConfig(shifted).length) {
      options.push({
        id: "shift",
        title: shiftHours >= 0 ? t("Sposta l’infornata") : t("Anticipa l’infornata"),
        badge: t("Frigo invariato"),
        summary: t("Lasci il frigo invariato ({cold}) e inforni {when} con {proof} di appretto.", {
          cold: durationLabel(coldKept),
          when: clock(shifted.bakeAt),
          proof: durationLabel(proofIdeal),
        }),
        changes: phaseChanges(config, shifted),
        recommended: options.length === 0 || Boolean(options[0].warning),
        config: shifted,
      });
    }
  } else if (stageId === "proof") {
    // 3. Uscita dal frigo / staglio in anticipo o in ritardo!
    const coldActual = config.coldHours > 0 ? clamp(roundQuarter(config.coldHours + deltaHours), 0, 96) : 0;
    const eqRemaining = Math.max(0.4, targetEq - config.bulkHours * roomRate - coldActual * coldRate);
    const idealProof = clamp(roundQuarter(eqRemaining / roomRate), config.coldHours > 0 ? 2 : 0.75, 16);

    // Strategia A: mantieni la cena (adatta l’appretto al tempo rimasto + temperatura target).
    const proofLeft = roundQuarter((bakeMs - actualAt) / HOUR);
    if (proofLeft >= 0.75 && proofLeft <= 24) {
      const kept = baseManual({
        coldHours: coldActual,
        proofHours: proofLeft,
      });
      if (!validateConfig(kept).length) {
        const tempInfo = describeTempHint(
          recommendedTempForWindow(eqRemaining, proofLeft),
          config.roomTemp,
          deltaHours > 0,
        );
        options.push({
          id: "keep",
          title: t("Mantieni l’ora della cena"),
          badge: t("Stesso orario"),
          summary:
            deltaHours > 0
              ? t("Restano {proof} prima del forno ({when}): segui l’indicazione di temperatura per arrivare pronto.", {
                  proof: durationLabel(proofLeft),
                  when: clock(config.bakeAt),
                })
              : t("Hai {proof} prima del forno ({when}): rallenta leggermente i panetti per non farli cedere.", {
                  proof: durationLabel(proofLeft),
                  when: clock(config.bakeAt),
                }),
          changes: phaseChanges(config, kept),
          tempHint: tempInfo.hint,
          warning: tempInfo.warning,
          recommended: !tempInfo.warning && proofLeft >= 2,
          config: kept,
        });
      }
    }

    // Strategia B: rispetta l’appretto necessario e sposta l’infornata.
    const newBake = roundToMinute(actualAt + idealProof * HOUR);
    const shifted = baseManual({
      coldHours: coldActual,
      proofHours: idealProof,
      bakeAt: localDateTime(new Date(newBake)),
    });
    if (!validateConfig(shifted).length) {
      options.push({
        id: "shift",
        title: newBake >= bakeMs ? t("Sposta l’infornata") : t("Anticipa l’infornata"),
        badge: t("Appretto ottimale"),
        summary: t("Concedi {proof} di appretto a {temp} e inforni {when}.", {
          proof: durationLabel(idealProof),
          temp: formatTemp(config.roomTemp, 1),
          when: clock(shifted.bakeAt),
        }),
        changes: phaseChanges(config, shifted),
        recommended: options.length === 0 || !options[0].recommended,
        config: shifted,
      });
    }
  } else if (stageId === "preheat") {
    const preheatMinutes = Math.max(10, Math.round((bakeMs - plannedAt) / 60000));
    const shiftedBake = localDateTime(new Date(roundToMinute(actualAt + preheatMinutes * 60000)));
    const shifted = baseManual({ bakeAt: shiftedBake });
    if (!validateConfig(shifted).length) {
      options.push({
        id: "shift",
        title: t("Aggiorna l’ora di infornata"),
        badge: t("Forno pronto"),
        summary: t("Con {minutes} minuti di preriscaldamento da adesso, inforni {when}.", {
          minutes: preheatMinutes,
          when: clock(shiftedBake),
        }),
        changes: phaseChanges(config, shifted),
        recommended: true,
        config: shifted,
      });
    }
  }

  // Assicura che ci sia sempre esattamente una opzione marcata consigliata se ne esistono.
  if (options.length > 0 && !options.some((o) => o.recommended)) options[0].recommended = true;

  return {
    stage,
    plannedAt,
    actualAt,
    deltaHours,
    status,
    options,
  };
}
