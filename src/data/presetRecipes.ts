import { msg } from "../i18n";
import { localDateTime } from "../domain/styles";
import type { DoughConfig } from "../domain/types";

export interface PresetRecipeStep {
  title: string;
  text: string;
}

export interface PresetRecipeSection {
  heading: string;
  steps: PresetRecipeStep[];
}

export interface PresetRecipe {
  id: string;
  styleId: string;
  featuredInline?: boolean;
  name: string;
  badge: string;
  subtitle: string;
  summary: string;
  highlights: string[];
  configPatch: Partial<DoughConfig>;
  sections: PresetRecipeSection[];
}

/**
 * Ricette complete collaudate da caricare con un tocco nel calcolatore.
 * Le dosi restano scalabili (numero di teglie o dimensioni diverse) perché
 * usano le percentuali esatte sul peso della farina.
 */
export const presetRecipes: PresetRecipe[] = [
  {
    id: "teglia-croccante-ferro-blu",
    styleId: "teglia-croccante",
    featuredInline: true,
    name: msg("Teglia croccante · Ferro blu 40×30"),
    badge: msg("Ricetta di casa"),
    subtitle: msg("Caputo Nuvola + Manitoba Oro · 20 h · Frusta K · Doppia cottura"),
    summary: msg(
      "Per 1 teglia 40×30 cm: 250 g Caputo Nuvola, 100 g Manitoba Oro, 260 ml acqua fredda di frigo (210 + 50), 2,5 g lievito fresco (3 g a 19–20 °C), 2 g miele, 7 g sale e 10 ml olio EVO.",
    ),
    highlights: [
      msg("350 g farina"),
      msg("74% acqua fredda"),
      msg("20 h totali"),
      msg("250 °C ferro blu"),
    ],
    configPatch: {
      styleId: "teglia-croccante",
      count: 1,
      panShape: "rect",
      panWidth: 30,
      panLength: 40,
      panDensity: 0.5263,
      flourId: "caputo-nuvola",
      secondFlourId: "caputo-manitoba-oro",
      secondFlourPercent: 28.57,
      thirdFlourId: "",
      thirdFlourPercent: 0,
      fourthFlourId: "",
      fourthFlourPercent: 0,
      hydration: 74.3,
      salt: 2,
      oil: 2.86,
      sugar: 0.57,
      malt: 0,
      yeast: "fresh",
      yeastMode: "manual",
      manualYeastPercent: 0.714,
      preferment: "none",
      autolyse: false,
      foldCount: 1,
      foldIntervalMinutes: 30,
      bulkHours: 0.5,
      coldHours: 15.5,
      proofHours: 4,
      roomTemp: 21,
      fridgeTemp: 4,
      flourTemp: 20,
      desiredDoughTemp: 23,
      mixer: "stand",
      mixerProfileId: "kenwood-chef-xl-k",
      ovenType: "home-static",
      ovenTemp: 250,
      bakeMinutes: 10,
      ovenRack: "bottom",
      bakeSurface: "dark-pan",
      planMode: "date",
      toppingPresetId: "margherita",
      toppingCount: 1,
      toppingWidth: 30,
      toppingLength: 40,
    },
    sections: [
      {
        heading: msg("Impasto con Kenwood Chef XL (Frusta K)"),
        steps: [
          {
            title: msg("Miscelazione farine"),
            text: msg(
              "Versa le due farine nella ciotola, monta la Frusta K (con 350 g di farina nella ciotola da 6,7 L lavora molto meglio del gancio) e fai girare a velocità Min per 20 secondi.",
            ),
          },
          {
            title: msg("Prima idratazione"),
            text: msg(
              "Sbriciola il lievito fresco sulle farine (oppure scioglilo nell’acqua), aggiungi il miele e versa circa l’80% dell’acqua fredda di frigo (210 ml per teglia).",
            ),
          },
          {
            title: msg("Formazione della massa"),
            text: msg(
              "Avvia a velocità 1 finché non sparisce tutta la farina asciutta, poi sali a velocità 1,5–2 per 5–7 minuti, finché l’impasto non prende consistenza e si compatta.",
            ),
          },
          {
            title: msg("Sale e acqua restante"),
            text: msg(
              "Aggiungi il sale e fallo assorbire per 1–2 minuti. Tenendo velocità 1,5–2, versa il restante 20% di acqua (50 ml per teglia) a piccoli sorsi, aspettando che ogni sorso venga assorbito. Se l’impasto si scalda o fatica a staccarsi, metti la ciotola in frigo 10–15 minuti e riparti a velocità 2.",
            ),
          },
          {
            title: msg("Chiusura con l’olio EVO"),
            text: msg(
              "A impasto liscio, elastico e ben aggrappato alla frusta, abbassa a velocità 1–1,5 e versa l’olio EVO a filo. Appena l’olio è assorbito e le pareti sono pulite, spegni subito per non scaldare l’impasto.",
            ),
          },
        ],
      },
      {
        heading: msg("Lievitazione (circa 20 ore)"),
        steps: [
          {
            title: msg("Riposo e pieghe (30 min)"),
            text: msg(
              "Rovescia l’impasto sul piano leggermente unto d’olio, coprilo a campana con la ciotola per 20–30 minuti a temperatura ambiente, poi fai un giro di pieghe di rinforzo a mani leggermente unte o umide per formare una palla liscia e tesa.",
            ),
          },
          {
            title: msg("Maturazione in frigo (15–16 ore)"),
            text: msg(
              "Riponi la palla in un contenitore ermetico leggermente unto sul fondo e mettila nella parte più fredda del frigo (circa 4 °C).",
            ),
          },
          {
            title: msg("Staglio e lievitazione finale (3,5–4 ore)"),
            text: msg(
              "Tira fuori l’impasto 3,5–4 ore prima di infornare, fai un giro di pieghe leggero (staglio) e rimettilo coperto a temperatura ambiente fino al raddoppio. Se in casa fa freddo, mettilo in forno spento con la sola lucina accesa (pronto in circa 3 ore).",
            ),
          },
        ],
      },
      {
        heading: msg("Stesura e cottura in teglia di ferro blu"),
        steps: [
          {
            title: msg("Preriscaldamento e teglia"),
            text: msg(
              "25–30 minuti prima accendi il forno statico al massimo (250–260 °C). Ungi la teglia in ferro blu (già bruciata/stagionata) con un velo sottilissimo d’olio steso con carta assorbente anche negli angoli, senza ristagni.",
            ),
          },
          {
            title: msg("Stesura sulla semola"),
            text: msg(
              "Spolvera il piano con semola rimacinata, capovolgi il contenitore lasciando scendere l’impasto da solo e spolvera leggermente sopra. Sigilla i bordi coi polpastrelli, poi allarga delicatamente con le dita piatte (mai il mattarello) fino a un rettangolo.",
            ),
          },
          {
            title: msg("Trasferimento in teglia"),
            text: msg(
              "Solleva l’impasto sugli avambracci scuotendo via la semola in eccesso (sul ferro blu tende a bruciare) e adagialo in teglia accompagnandolo negli angoli. Se ritira, aspetta 2 minuti e finisci di stendere.",
            ),
          },
          {
            title: msg("Doppia cottura (7–9 min + 2–3 min)"),
            text: msg(
              "Stendi la passata condita e inforna sul ripiano più basso o sul fondo per 7–9 minuti finché la base è dorata e croccante. Sforna, aggiungi mozzarella ben scolata e condimenti e rimetti nella parte medio-alta per 2–3 minuti finché si scioglie.",
            ),
          },
          {
            title: msg("Riposo su gratella e cura del ferro blu"),
            text: msg(
              "Appena sfornata, sposta subito la pizza su una gratella per 1–2 minuti per far uscire il vapore e mantenere il fondo croccante. A teglia fredda pulisci il ferro blu solo con carta assorbente e un velo d’olio, senza acqua né detersivo.",
            ),
          },
        ],
      },
    ],
  },
  {
    id: "focaccia-genovese-salamoia",
    styleId: "focaccia-genovese",
    featuredInline: true,
    name: msg("Focaccia genovese · Salamoia croccante"),
    badge: msg("Ricetta di casa"),
    subtitle: msg("60% acqua · 5% olio EVO · Buchi profondi ed emulsione in superficie"),
    summary: msg(
      "Per 1 teglia 40×30 cm: circa 375 g farina W 240–270, 225 g acqua, 19 g olio EVO nell’impasto, 8 g sale, 3 g miele o zucchero; a parte emulsione di 45 g acqua + 35 g olio EVO + 5 g sale fino.",
    ),
    highlights: [
      msg("60% acqua"),
      msg("5% olio EVO"),
      msg("Salamoia 1:1"),
      msg("230 °C · 18 min"),
    ],
    configPatch: {
      styleId: "focaccia-genovese",
      count: 1,
      panShape: "rect",
      panWidth: 30,
      panLength: 40,
      panDensity: 0.52,
      flourId: "caputo-pizzeria",
      secondFlourId: "",
      secondFlourPercent: 0,
      thirdFlourId: "",
      thirdFlourPercent: 0,
      fourthFlourId: "",
      fourthFlourPercent: 0,
      hydration: 60,
      salt: 2.2,
      oil: 5,
      sugar: 0.8,
      malt: 0,
      yeast: "fresh",
      yeastMode: "auto",
      preferment: "none",
      autolyse: false,
      foldCount: 0,
      bulkHours: 2,
      coldHours: 12,
      proofHours: 3,
      roomTemp: 22,
      fridgeTemp: 4,
      ovenType: "home-static",
      ovenTemp: 230,
      bakeMinutes: 18,
      ovenRack: "lower-middle",
      bakeSurface: "dark-pan",
      planMode: "date",
      toppingCount: 1,
      toppingWidth: 30,
      toppingLength: 40,
    },
    sections: [
      {
        heading: msg("Impasto e prima stesura"),
        steps: [
          {
            title: msg("Impasto liscio ed elastico"),
            text: msg(
              "Unisci farina, acqua, lievito e un pizzico di zucchero o miele; aggiungi il sale e chiudi con l’olio EVO a filo fino a ottenere una massa compatta e setosa.",
            ),
          },
          {
            title: msg("Stesura in teglia unta"),
            text: msg(
              "Dopo il riposo, stendi l’impasto nella teglia 40×30 cm ben unta, arrivando fino agli angoli (se ritira lascia rilassare 10 minuti) e fallo lievitare coperto per 60–90 minuti.",
            ),
          },
        ],
      },
      {
        heading: msg("Buchi, salamoia e cottura"),
        steps: [
          {
            title: msg("Buchi profondi"),
            text: msg(
              "Spolvera leggermente la superficie e affonda i polpastrelli inclinati fino al fondo della teglia senza strappare la pasta, creando file regolari di alveoli.",
            ),
          },
          {
            title: msg("Emulsione salamoia e ultimo riposo"),
            text: msg(
              "Sbatti energicamente 45 ml d’acqua, 35 ml di olio EVO e 5 g di sale fino, versa nei buchi e lascia riposare scoperto 30–40 minuti prima di infornare.",
            ),
          },
          {
            title: msg("Cottura dorata"),
            text: msg(
              "Cuoci a 230 °C statico per 16–20 minuti fino a doratura intensa, poi sposta su gratella per 2 minuti così il fondo resta asciutto e croccante.",
            ),
          },
        ],
      },
    ],
  },
  {
    id: "napoletana-classica-24h",
    styleId: "napoletana",
    featuredInline: false,
    name: msg("Napoletana 24 h · Classica da 260 g"),
    badge: msg("Ricetta di casa"),
    subtitle: msg("Caputo Pizzeria 100% · 63% acqua · 18 h frigo · 450 °C biscotto"),
    summary: msg(
      "Per 4 pizze da 260 g: 627 g Caputo Pizzeria, 395 g acqua, 17,5 g sale (2,8%), lievito calibrato su 24 h (2 h puntata + 18 h frigo 4 °C + 4 h appretto).",
    ),
    highlights: [
      msg("4 panetti · 260 g"),
      msg("63% acqua"),
      msg("24 h totali"),
      msg("450 °C · 90 sec"),
    ],
    configPatch: {
      styleId: "napoletana",
      count: 4,
      ballWeight: 260,
      flourId: "caputo-pizzeria",
      secondFlourId: "",
      secondFlourPercent: 0,
      thirdFlourId: "",
      thirdFlourPercent: 0,
      fourthFlourId: "",
      fourthFlourPercent: 0,
      hydration: 63,
      salt: 2.8,
      oil: 0,
      sugar: 0,
      malt: 0,
      yeast: "fresh",
      yeastMode: "auto",
      preferment: "none",
      autolyse: false,
      foldCount: 0,
      bulkHours: 2,
      coldHours: 18,
      proofHours: 4,
      roomTemp: 22,
      fridgeTemp: 4,
      ovenType: "high-temp-electric",
      ovenTemp: 450,
      bakeMinutes: 2,
      ovenRack: "middle",
      bakeSurface: "biscotto",
      planMode: "date",
      toppingPresetId: "margherita",
      toppingCount: 4,
      pizzaDiameter: 32,
    },
    sections: [
      {
        heading: msg("Impasto, frigo e staglio"),
        steps: [
          {
            title: msg("Impasto diretto"),
            text: msg(
              "Sciogli il lievito nell’acqua, aggiungi gradualmente la farina e inserisci il sale a metà lavorazione. Chiudi a circa 23–24 °C con una massa liscia e asciutta.",
            ),
          },
          {
            title: msg("Puntata e maturazione a 4 °C"),
            text: msg(
              "Lascia riposare 2 ore a temperatura ambiente, poi sposta in contenitore chiuso in frigo a 4 °C per 18 ore.",
            ),
          },
          {
            title: msg("Staglio e appretto (4 ore)"),
            text: msg(
              "Forma 4 panetti tesi da 260 g e lasciali rilassare in cassetta chiusa a temperatura ambiente per circa 4 ore prima di stendere.",
            ),
          },
        ],
      },
      {
        heading: msg("Stesura e cottura ad alta temperatura"),
        steps: [
          {
            title: msg("Stesura dal centro al cornicione"),
            text: msg(
              "Spingi l’aria dal centro verso il bordo con i polpastrelli senza schiacciare il cornicione, poi allarga a circa 30–32 cm eliminando la farina in eccesso.",
            ),
          },
          {
            title: msg("Cottura lampo"),
            text: msg(
              "Condisci con pomodoro schiacciato, fior di latte ben scolato, basilico e un filo d’olio EVO. Cuoci 60–120 secondi a 450 °C ruotando se serve.",
            ),
          },
        ],
      },
    ],
  },
];

export const presetForStyle = (styleId: string) =>
  presetRecipes.find((item) => item.styleId === styleId && item.featuredInline);

/**
 * Applica una ricetta completa scegliendo automaticamente una data futura pulita
 * (alle 20:00 del primo giorno che consente di completare tutte le fasi).
 */
export function applyPresetRecipe(
  preset: PresetRecipe,
  current: DoughConfig,
  now = Date.now(),
): DoughConfig {
  const next: DoughConfig = { ...current, ...preset.configPatch };
  const leadHours = next.bulkHours + next.coldHours + next.proofHours + 0.5;
  const currentBake = new Date(current.bakeAt).getTime();
  if (!Number.isFinite(currentBake) || currentBake - leadHours * 3600000 < now + 15 * 60000) {
    const candidate = new Date(now + (leadHours + 1) * 3600000);
    candidate.setHours(20, 0, 0, 0);
    if (candidate.getTime() - leadHours * 3600000 < now + 15 * 60000) {
      candidate.setDate(candidate.getDate() + 1);
    }
    next.bakeAt = localDateTime(candidate);
  }
  const start = new Date(new Date(next.bakeAt).getTime() - (next.bulkHours + next.coldHours + next.proofHours) * 3600000 - 20 * 60000);
  next.startAt = localDateTime(start);
  return next;
}
