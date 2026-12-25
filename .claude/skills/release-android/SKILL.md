---
name: release-android
description: Prepara, verifica e pubblica una nuova versione Android di PizzaLab sulla Play Console.
disable-model-invocation: true
argument-hint: "[versione, es. 0.31.0]"
---

# Release Android di PizzaLab

Versione richiesta: $ARGUMENTS (se è vuota, vedi il passo 1).

Lavora dalla cartella principale del progetto. I passi sono in ordine: **la Play Console si apre solo quando i passi 1-4 sono tutti verdi**. Con la «Pubblicazione gestita» disattivata, «Salva come bozza» può mandare la release in revisione e poi online senza altre conferme: con la 0.30.1 è successo prima che i test finissero.

## 1. Versione

Guarda `git status`, `git log` e la versione attuale. Se l'utente ha già alzato il numero e quel `versionCode` non è mai stato caricato, tienilo. Altrimenti usa la versione richiesta o, se manca, proponine una e chiedi conferma.

Il numero sta in quattro file, da tenere uguali:

- `package.json`
- `package-lock.json` (due volte, nelle prime righe)
- `android/app/build.gradle`: `versionName`, più `versionCode` aumentato di 1
- `src/App.tsx`: `APP_VERSION`

## 2. Test

```sh
npx tsc --noEmit -p . && npm test
npx playwright test --fully-parallel --workers=2
```

La suite dura circa 5 minuti: lanciala in background. Più di 2 processi sovraccaricano il Mac e fanno scadere i test. Se un test fallisce, rilancialo da solo con `--workers=1`. Un timeout che poi passa è lentezza del Mac, e va detto all'utente. Un errore che si ripete va capito: se è il test a essere rimasto indietro, aggiornalo; se è l'app, fermati e avvisa.

## 3. Bundle

```sh
.claude/skills/release-android/scripts/build.sh
.claude/skills/release-android/scripts/check-bundle.sh
```

Il secondo script deve uscire con 0. Controlla versioni, permessi, chiave di firma e che il contenuto web sia quello appena compilato. Se segnala un permesso nuovo, fermati e chiedi all'utente: può richiedere una dichiarazione a Google. `USE_EXACT_ALARM` non si aggiunge mai.

Poi copia il bundle in `~/Desktop/PizzaLab-X.Y.Z.aab`.

## 4. Commit, note e conferma

- Se ci sono modifiche, mostrale e fai il commit (`chore: X.Y.Z` o un messaggio più descrittivo). Il push su `main` ripubblica anche la web app: fallo solo se l'utente lo ha chiesto.
- Scrivi le note partendo dai commit successivi all'ultima versione pubblicata. Descrivi ciò che vede l'utente, non il codice. Massimo 500 caratteri per lingua. In inglese usa i nomi dei pulsanti presenti in `src/i18n/en.ts`.

```
<it-IT>
• …
</it-IT>
<en-US>
• …
</en-US>
```

Mostra all'utente versione, esito dei test e note. Se non ha già dato l'ok a pubblicare questa versione, chiedilo e aspetta la risposta.

## 5. Play Console

Usa Claude in Chrome. Se non è collegato, `open -a "Microsoft Edge"` e riprova.

1. Apri https://play.google.com/console/u/0/developers/7314834774468080629/app/4975503600847065279/tracks/production. L'account giusto è **Paolodelu95**. Se la pagina mostra un altro account o chiede di accettare termini, non accettare nulla: prova `/u/1/` al posto di `/u/0/`.
2. «Crea nuova release». La pagina impiega circa 10 secondi.
3. Con `find` cerca il `file-input` nascosto di «Carica app bundle» e usa `file_upload`. Non cliccare «Carica»: apre una finestra di sistema.
4. Dopo circa 20 secondi controlla che compaia `codice (X.Y.Z)` senza errori.
5. Scrivi le note nell'unica `textarea` via JavaScript, con il setter nativo di `value` e gli eventi `input` e `change`.
6. Rileggi versione e note, poi «Salva come bozza». **Da qui la release può partire.**
7. Apri la «Panoramica della pubblicazione» e guarda lo stato vero prima di cliccare altro. Se è già «In revisione» o pubblicata, hai finito. Se è ancora una bozza, «Avanti», leggi gli avvisi, controlla che la distribuzione sia al 100%, salva e invia per la revisione.

## 6. Chiusura

- Verifica lo stato sulla pagina «Produzione» e chiudi la scheda del browser.
- Riferisci all'utente: versione, stato visto sulla Console, esito dei test, note pubblicate e tutto ciò che non è andato come previsto.
