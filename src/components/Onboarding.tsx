import { t, msg } from "../i18n";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BellRinging,
  BookOpen,
  Jar,
  ListChecks,
  Notebook,
  Pizza,
  Scales as Scale,
  Sparkle,
} from "@phosphor-icons/react";
import { useCloseOnBack } from "../services/backNavigation";
import pizzaLabLogo from "../assets/pizzalab-logo.png";

const slides = [
  {
    icon: null,
    eyebrow: msg("Benvenuto"),
    title: msg("Il tuo laboratorio della pizza"),
    text: msg("PizzaLab calcola dosi, tempi di lievitazione e cottura per la pizza fatta in casa. Niente account: i dati restano sul telefono e funziona anche offline."),
    points: [] as { icon: typeof Pizza; text: string }[],
  },
  {
    icon: Pizza,
    eyebrow: msg("Passo per passo"),
    title: msg("Pronto in 3 semplici scelte"),
    text: msg("Iniziare una pizza è immediato: scegli stile, persone e orario, al resto pensa PizzaLab."),
    points: [
      { icon: Sparkle, text: msg("1 · Scegli lo stile o una ricetta di casa pronta") },
      { icon: Sparkle, text: msg("2 · Indica per quanti e quando vuoi mangiare") },
      { icon: ListChecks, text: msg("3 · Premi Programma e segui «In cucina» passo passo") },
      { icon: Sparkle, text: msg("Vuoi il controllo totale? Apri «Completa» quando vuoi") },
    ],
  },
  {
    icon: BellRinging,
    eyebrow: msg("Parti quando vuoi"),
    title: msg("Programma o salva per dopo"),
    text: msg("Dal riepilogo premi «Programma»: la pizza parte da sola all’orario impostato e ricevi una notifica a ogni fase. Oppure «Salva per dopo» e la programmi un altro giorno."),
    points: [
      { icon: Notebook, text: msg("Nel Diario trovi le pizze in corso, salvate e passate") },
      { icon: Scale, text: msg("Mentre impasti: bilancia e guida passo passo") },
    ],
  },
  {
    icon: BookOpen,
    eyebrow: msg("Tutto il resto"),
    title: msg("Farine, lievito madre e tanto altro"),
    text: msg("Cerca la tua farina nel catalogo, dosa i condimenti e segui il tuo lievito madre con i rinfreschi. Se una parola non ti è chiara, apri «Impara»."),
    points: [
      { icon: Jar, text: msg("Lievito: rinfreschi e promemoria della tua coltura") },
      { icon: BookOpen, text: msg("Impara: glossario e pronto soccorso dell’impasto") },
    ],
  },
];

export function Onboarding({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0);
  useCloseOnBack(true, onClose);
  const slide = slides[index];
  const last = index === slides.length - 1;
  return (
    <div className="focus-overlay onboarding" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <header>
        <div>
          <span className="onboarding-step">{index + 1} {t("di")} {slides.length}</span>
        </div>
        <button className="onboarding-skip" onClick={onClose}>{t("Salta")}</button>
      </header>
      <main>
        <div className="onboarding-art" aria-hidden="true">
          {slide.icon ? <slide.icon weight="duotone" /> : <img src={pizzaLabLogo} alt="" />}
        </div>
        <span className="eyebrow">{t(slide.eyebrow)}</span>
        <h2 id="onboarding-title">{t(slide.title)}</h2>
        <p>{t(slide.text)}</p>
        {slide.points.length > 0 && (
          <ul className="onboarding-points">
            {slide.points.map((point) => (
              <li key={point.text}>
                <point.icon weight="fill" />
                <span>{t(point.text)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="onboarding-dots" aria-hidden="true">
          {slides.map((item, i) => (
            <i key={item.title} className={i === index ? "active" : ""} />
          ))}
        </div>
        <div className="focus-actions">
          <button className="button secondary" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            <ArrowLeft /> {t("Indietro")}
          </button>
          {last ? (
            <button className="button primary" onClick={onClose}>
              {t("Iniziamo")} <ArrowRight />
            </button>
          ) : (
            <button className="button primary" onClick={() => setIndex((i) => i + 1)}>
              {t("Avanti")} <ArrowRight />
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
