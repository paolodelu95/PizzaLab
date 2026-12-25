# PizzaLab

App per impasti da pizza: React 19, TypeScript, Vite, Capacitor Android. Nessun backend: dati e catalogo sono nel pacchetto. L'utente scrive in italiano, rispondi in italiano.

- Android: `it.pizzalab.app`, in produzione su Google Play, solo Italia.
- Web app: https://paolodelu95.github.io/PizzaLab/app/. Ogni push su `main` la ripubblica (`.github/workflows/pages.yml`).

## Comandi

```sh
npm run dev                  # http://127.0.0.1:5173
npx tsc --noEmit -p .        # tipi
npm test                     # Vitest: calcoli, traduzioni, servizi
npx playwright test --fully-parallel --workers=2   # interfaccia, porta 5187, Microsoft Edge
npm run catalog:validate     # dopo ogni modifica al catalogo farine
```

- La porta 5173 può essere occupata da un altro progetto: non fermare quel processo.
- La CI esegue solo Vitest, non Playwright: i test dell'interfaccia vanno lanciati in locale.
- Per compilare o pubblicare la versione Android c'è la skill `/release-android`, che l'utente avvia a mano. Per una sola compilazione: `.claude/skills/release-android/scripts/build.sh`.
- SDK Android: `/opt/homebrew/share/android-commandlinetools` (non `~/Library/Android/sdk`), con JDK 21.

## Regole

- **Non inventare dati.** Farine, forni e ricette vogliono una fonte; se non si trova, la voce non si aggiunge. Un W stimato è sempre mostrato come stima.
- **Mai `USE_EXACT_ALARM`.** Play lo riserva a sveglie e calendari, e dichiararlo sarebbe falso. Le notifiche usano `SCHEDULE_EXACT_ALARM`, concesso dall'utente.
- **Si pubblica su Google Play solo con l'ok esplicito dell'utente** per quella versione.
- **Chiavi di firma:** non modificare né mostrare `android/keystore.properties` e il file `.jks`.

## Codice

- `src/domain/`: calcoli puri, senza React. Il modello è descritto in `docs/MODELLO.md`: se cambia una formula, aggiorna anche quello e i test.
- `src/components/`: interfaccia. `src/services/`: notifiche, archivio, calendario, unità. `src/data/`: catalogo.
- `src/App.tsx` è molto grande: metti le funzioni nuove in componenti separati.
- I CSS si caricano in quest'ordine: `styles`, `workflow`, `pages`, `theme`, `redesign`. A parità di specificità vince l'ultimo.

## Traduzioni

Il testo italiano è la chiave: `t("Farina")` nel codice, `"Farina": "Flour"` in `src/i18n/en.ts`. Se cambi un testo italiano, cambia anche la chiave. `npm test` fallisce se manca una traduzione, se ne resta una orfana o se i `{segnaposto}` non coincidono.

## Hook attivi

Definiti in `.claude/settings.json`:

- dopo una modifica a un `.ts` o `.tsx` parte il controllo dei tipi;
- le modifiche ai file di firma sono bloccate.
