import { test, expect } from "@playwright/test";

/** Sceglie un’opzione dai pannelli di selezione dell’app (al posto delle tendine native). */
async function pick(
  page: import("@playwright/test").Page,
  trigger: import("@playwright/test").Locator,
  option: string | RegExp,
) {
  await trigger.click();
  await page.getByRole("dialog").last().getByRole("button", { name: option }).first().click();
}

/** Porta la cottura a tra 3 ore: l’inizio risulta passato e si parte subito spostando la cena. */
/** «Nuova pizza» apre la pizza rapida; i test del pianificatore completo passano ai quattro passaggi. */
async function newPizza(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Nuova pizza", exact: true }).first().click();
  await page.getByRole("button", { name: /Personalizza in 4 passaggi/ }).click();
}

/** I condimenti stanno nel riepilogo della pizza (passaggio 4). */
async function openToppings(page: import("@playwright/test").Page, labels = { steps: /^4 Riepilogo/, title: "Condimenti" }) {
  if (!(await page.locator("#planner-steps").isVisible())) {
    await page.getByRole("button", { name: labels.title === "Condimenti" ? "Nuova pizza" : "New pizza", exact: true }).first().click();
    await page.getByRole("button", { name: /Personalizza in 4 passaggi|Customize in 4 steps/ }).click();
  }
  await page.getByRole("button", { name: labels.steps }).click();
  const box = page.locator(".summary-toppings");
  if ((await box.getAttribute("open")) === null) await box.locator(":scope > summary").click();
}

/** In Dispensa il lievito madre ha la sua scheda solo per chi lo usa; altrimenti si apre dall’invito. */
async function openStarter(page: import("@playwright/test").Page) {
  const tab = page.locator(".segmented").getByRole("button", { name: "Lievito", exact: true });
  if (await tab.count()) await tab.click();
  else await page.getByRole("button", { name: /Hai un lievito madre/ }).click();
}

async function startNowFromSummary(page: import("@playwright/test").Page) {
  const soon = await page.evaluate(() => {
    const d = new Date(Date.now() + 3 * 3600000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByLabel("Giorno e ora della prima infornata").fill(soon);
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByRole("button", { name: "Parti adesso" }).click();
  await page.getByRole("button", { name: /Sposta la cena/ }).click();
}
test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.title.includes("tutorial")) return;
  await page.addInitScript(() =>
    (localStorage.setItem("CapacitorStorage.pizzalab-tutorial-v1", "done"), localStorage.setItem("pizzalab-adjustments-open", "1")),
  );
  // I test più vecchi lavorano sulle fasi a mano: partono da una bozza in pianificazione manuale.
  // Chi apre l’app per la prima volta parte invece dall’automatico (vedi «a fresh install»).
  if (testInfo.title.includes("fresh install")) return;
  await page.addInitScript(() => {
    const key = "CapacitorStorage.pizzalab-state-v1";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ version: 1, config: { planMode: "date" }, recipes: [], activeId: null, customFlours: [] }));
  });
});
test("first launch shows a short tutorial that can be skipped and replayed", async ({ page }) => {
  await page.goto("/#nuova");
  const dialog = page.getByRole("dialog", { name: "Il tuo laboratorio della pizza" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Avanti" }).click();
  await expect(page.getByRole("heading", { name: "Pronto in 3 semplici scelte" })).toBeVisible();
  await page.getByRole("button", { name: "Salta" }).click();
  await expect(page.locator(".onboarding")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Che pizza facciamo/ })).toBeVisible();
  await expect(page.locator(".onboarding")).toHaveCount(0);
  await page.getByRole("button", { name: "Impara", exact: true }).click();
  await page.getByRole("button", { name: "Rivedi il tutorial" }).click();
  await expect(page.getByText("1 di 4")).toBeVisible();
});
test("calculate, save, annotate, persist and delete a recipe", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await expect(
    page.getByRole("heading", { name: /Che pizza facciamo/ }),
  ).toBeVisible();
  await expect(page.getByLabel("Dosi rapide")).toBeVisible();
  await expect(page.getByText("Impasto totale", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "In teglia Da condividere" }).click();
  await page.getByLabel("Larghezza teglia", { exact: true }).fill("30");
  await page.getByLabel("Lunghezza teglia", { exact: true }).fill("40");
  await page.getByRole("button", { name: /Passa a lievitazione/ }).click();
  await expect(page.getByRole("button", { name: /^2 Lievitazione/ })).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: /Passa a cottura/ }).click();
  await page.getByRole("button", { name: /Passaggio 4 di 4/ }).click();
  await expect(page.getByRole("button", { name: /^4 Riepilogo/ })).toHaveAttribute("aria-current", "step");
  await expect(page.getByRole("heading", { name: "Tabella di marcia" })).toBeVisible();
  await expect(page.getByText("Impasto totale", { exact: true })).toBeVisible();
  await page.getByLabel("Nome del piano").fill("Prova teglia");
  await page.getByRole("button", { name: "Salva per dopo" }).click();
  await expect(
    page.getByRole("heading", { name: "Prova teglia", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: /Salvate/ })).toHaveAttribute("aria-selected", "true");
  // Una pizza per un giorno futuro si programma: partirà da sola all’orario impostato.
  await expect(page.getByRole("button", { name: "Inizia ora" })).toHaveCount(0);
  await page.getByRole("button", { name: "Programma" }).click();
  await expect(page.getByRole("status")).toContainText("Programmata");
  await expect(page.getByRole("tab", { name: /In corso/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(/^Programmata · parte/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Pizza sfornata/ })).toHaveCount(0);
  await page.getByRole("button", { name: /Annulla la programmazione/ }).click();
  await expect(page.getByRole("tab", { name: /Salvate/ })).toHaveAttribute("aria-selected", "true");
  // Cambio idea: la faccio subito. L’inizio risulta passato e sposto la cena.
  await page.getByRole("button", { name: "Modifica" }).click();
  await startNowFromSummary(page);
  await expect(page.getByRole("tab", { name: /In corso/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Prova teglia", exact: true })).toBeVisible();
  await page.getByText("Temperature reali e controllo scostamenti").click();
  await pick(page, page.getByLabel("Punto di misura"), /^Frigo/);
  await page.getByLabel("Temperatura misurata").fill("8");
  await page.getByRole("button", { name: "Registra" }).click();
  await expect(page.getByText("Frigo più caldo del piano")).toBeVisible();
  await page.getByRole("button", { name: /Pizza sfornata/ }).click();
  await expect(page.getByRole("tab", { name: /Passate/ })).toHaveAttribute("aria-selected", "true");
  await page
    .getByLabel("Appunti per la prossima volta")
    .fill("Fondo croccante, ripetere.");
  await page.getByRole("button", { name: "4 stelle per Prova teglia" }).click();
  await page.waitForFunction(() =>
    localStorage
      .getItem("CapacitorStorage.pizzalab-state-v1")
      ?.includes("Fondo croccante"),
  );
  await page.reload();
  await page.getByRole("button", { name: /Diario/ }).click();
  await expect(page.getByRole("tab", { name: /Passate/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Appunti per la prossima volta")).toHaveValue(
    "Fondo croccante, ripetere.",
  );
  await page.getByRole("button", { name: "Elimina Prova teglia" }).click();
  await page
    .getByRole("button", { name: "Elimina piano", exact: true })
    .click();
  await expect(page.getByText("La prima pagina è tutta tua.")).toBeVisible();
});
test("flour search, source details, custom flour and no overflow", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await page.getByRole("textbox", { name: "Cerca farina" }).fill("Garofalo");
  await expect(page.locator(".flour-row")).toHaveCount(5);
  await page.getByRole("button", { name: "W 260", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Apri la fonte ufficiale" }),
  ).toHaveAttribute("href", /pasta-garofalo/);
  await page.getByRole("button", { name: "La tua farina" }).click();
  await page
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Farina di prova");
  await page
    .getByRole("textbox", { name: "Marchio", exact: true })
    .fill("Personale");
  await page.getByRole("button", { name: "Aggiungi al catalogo" }).click();
  await page
    .getByRole("textbox", { name: "Cerca farina" })
    .fill("Farina di prova");
  await expect(page.locator(".flour-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Usa", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "La tua farina", exact: true }),
  ).toContainText("Farina di prova");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/planner-${test.info().project.name}.png`,
    fullPage: true,
  });
});
test("invalid fields block saving and hot/weak dough produces warnings", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByLabel("Temperatura ambiente", { exact: true }).fill("30");
  await expect(
    page.getByText("In cucina fa caldo", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByLabel("Peso del panetto", { exact: true }).fill("0");
  await page.getByLabel("Peso del panetto", { exact: true }).blur();
  await expect(page.getByText("Controlla questi valori")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Salva per dopo" }),
  ).toHaveCount(0);
  await page.getByLabel("Peso del panetto", { exact: true }).fill("260");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: "Tutto fuori frigo" }).click();
  await expect(page.getByLabel("Riposo in frigo", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Impara", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Mani in pasta, idee chiare." }),
  ).toBeVisible();
});
test("mixes three flours and shows hydration and yeast charts", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await expect(page.getByRole("button", { name: "Seconda farina", exact: true })).toBeHidden();
  await page.getByText("Miscela di farine", { exact: true }).click();
  await page
    .getByRole("button", { name: "Seconda farina", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Cerca per seconda farina" })
    .fill("tipo 1");
  await page.getByRole("button", { name: /Farina generica Tipo 1/ }).click();
  await page.getByLabel("Quota seconda farina").fill("25");
  await page.getByRole("button", { name: "Terza farina", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Cerca per terza farina" })
    .fill("semola rimacinata");
  await page
    .getByRole("button", { name: /Farina generica Semola rimacinata/ })
    .click();
  await page.getByLabel("Quota terza farina").fill("20");
  await expect(page.locator(".hydration-chart")).toBeVisible();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.locator(".w-average")).toContainText("W medio indicativo");
  await expect(page.locator(".flour-breakdown > div")).toHaveCount(3);
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await expect(page.locator(".yeast-chart")).toBeVisible();
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByText("Miscela di farine", { exact: true }).click();
  await page.getByRole("button", { name: "Salva questa" }).click();
  await expect(page.getByText("Miscele salvate")).toBeVisible();
});
test("preferment, water temperature, manual yeast and oven profile work together", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Contemporanea" }).click();
  await page.getByRole("button", { name: "Poolish" }).click();
  await expect(page.getByText("al picco", { exact: true })).toBeVisible();
  await expect(page.getByText("Acqua consigliata")).toBeVisible();
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: "Percentuale" }).click();
  await page.getByLabel("Lievito fresco sulla farina").fill("0.12");
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  await pick(page, page.getByLabel("Tipo di forno"), /^Forno pizza portatile a gas/);
  await expect(page.getByLabel("Temperatura effettiva")).toHaveValue("500");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: /Manuale/ }).click();
  await expect(page.getByLabel("Giorno e ora della prima infornata")).toBeVisible();
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(page.getByText("Percorso di fermentazione")).toBeVisible();
});
test("temperature editing stays mounted and autolyse and mixer guidance are explicit", async ({
  page,
}) => {
  await page.goto("/#nuova");
  const flourTemp = page.getByLabel("Temperatura farina", { exact: true });
  await flourTemp.fill("");
  await expect(flourTemp).toBeVisible();
  await flourTemp.pressSequentially("18");
  await expect(page.getByText("Acqua consigliata")).toBeVisible();
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  const roomTemp = page.getByLabel("Temperatura ambiente", { exact: true });
  await roomTemp.fill("");
  await expect(roomTemp).toBeVisible();
  await roomTemp.pressSequentially("24");
  await expect(roomTemp).toHaveValue("24");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByRole("button", { name: "Aggiungi autolisi" }).click();
  await expect(page.getByText("ACQUA DI RISERVA")).toBeVisible();
  await expect(
    page.getByText("Autolisi breve", { exact: true }).last(),
  ).toBeVisible();
  await pick(page, page.getByLabel("Lavorazione"), /^Planetaria/);
  await pick(page, page.getByLabel("La tua planetaria"), /^KitchenAid/);
  await expect(page.getByText(/Velocità 2 · max 4–6 min/)).toBeVisible();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText("FARINA TOTALE")).toBeVisible();
});
test("mobile workflow exposes starter, scale, guide, toppings, equipment and rescue tools", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await pick(page, page.getByRole("button", { name: /^Lievito (Di birra|Secco|Pasta|Licoli)/ }), /^Licoli/);
  await expect(page.getByLabel("Licoli sulla farina")).toBeVisible();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(
    page.getByText(/Le quantità di farina e acqua da pesare/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.getByRole("heading", { name: "Condimenti classici" })).toBeVisible();
  await newPizza(page);
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Le tue teglie" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "La tua attrezzatura" })).toHaveCount(0);
  await newPizza(page);
  await startNowFromSummary(page);
  await page.getByRole("button", { name: /^In cucina/ }).click();
  await expect(page.getByText("IN CUCINA", { exact: true })).toBeVisible();
  await expect(page.getByText("Come sta andando?")).toBeVisible();
  await page.getByRole("button", { name: "Chiudi In cucina" }).click();
  await page.getByRole("button", { name: "Impara", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Pronto soccorso impasto" }),
  ).toBeVisible();
});
test("searches generic flours and compensates an integer yeast dose", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page
    .getByRole("button", { name: "La tua farina", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Cerca per la tua farina" })
    .fill("semola rimacinata");
  await page
    .getByRole("button", { name: /Farina generica Semola rimacinata/ })
    .click();
  await expect(
    page.getByRole("button", { name: "La tua farina", exact: true }),
  ).toContainText("Semola rimacinata");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: "Grammi interi" }).click();
  await page.getByLabel("Lievito fresco da pesare").fill("2");
  await expect(page.getByText("STIMA AUTOMATICA")).toBeVisible();
  await expect(page.getByText(/userai 2 g/)).toBeVisible();
  await page.getByRole("button", { name: "Applica tempi compensati" }).click();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(
    page.getByText("Dose realmente pesabile", { exact: true }),
  ).toBeVisible();
});
test("dragging the baking time to the end of the slider does not run away to 60 minutes", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  const slider = page.getByLabel("Tempo di cottura: cursore");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) {
    await page.mouse.move(box.x + box.width - 2, y + (i % 2));
    await page.waitForTimeout(180);
  }
  await page.mouse.up();
  expect(Number(await page.getByLabel("Tempo di cottura", { exact: true }).inputValue())).toBeLessThan(40);
});
test("predicts crust, crumb and base from the baking setup", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  await expect(
    page.getByRole("heading", { name: "Simulatore di cottura" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Risultato previsto" })).toBeVisible();
  // Il cursore si concentra sulla finestra utile invece di arrivare sempre a 10 minuti.
  const sliderMax = Number(await page.getByRole("slider", { name: "Tempo di cottura: cursore" }).getAttribute("max"));
  expect(sliderMax).toBeGreaterThanOrEqual(4);
  expect(sliderMax).toBeLessThan(10);
  // Il forno elettrico per pizza ha la pietra fissa: niente scelta dell’altezza.
  await expect(page.getByRole("group", { name: "Altezza nel forno" })).toHaveCount(0);
  await expect(page.getByText(/la pietra è a un’altezza fissa/)).toBeVisible();
  await pick(page, page.getByLabel("Tipo di forno"), /^Domestico statico/);
  await expect(page.getByRole("group", { name: "Altezza nel forno" })).toBeVisible();
  const initialCrust = await page.locator(".prediction-result.crust small").textContent();
  await page.getByRole("button", { name: "Alto", exact: true }).click();
  await page.getByRole("button", { name: "Acciaio", exact: true }).click();
  await page.getByLabel("Tempo di cottura", { exact: true }).fill("3");
  await expect(page.getByText(/3 min · 250 °C · ripiano alto/)).toBeVisible();
  await expect(page.locator(".prediction-result.crust small")).not.toHaveText(initialCrust ?? "");
  await expect(page.getByText(/Finestra consigliata/)).toBeVisible();
});
test("offers classic toppings and guides a starter to maturity", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.getByLabel("Diametro")).toHaveValue("32");
  await expect(page.locator(".topping-area")).toContainText("3217 cm²");
  await page.getByLabel("Cerca pizza o ingrediente").fill("diavola");
  await page.getByRole("button", { name: /Diavola/ }).click();
  await expect(page.locator(".topping-ingredients").getByText("Salame piccante", { exact: true })).toBeVisible();
  await page.getByLabel("Cerca pizza o ingrediente").fill("formaggi");
  await page.getByRole("button", { name: /4 formaggi/ }).click();
  await expect(page.locator(".topping-ingredients").getByText("Gorgonzola", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();

  await openStarter(page);
  await expect(page.getByRole("heading", { name: "Coltiva il tuo lievito madre." })).toBeVisible();
  const liquidCard = page.locator(".starter-kind-card").filter({ hasText: "Li.Co.Li." });
  await liquidCard.getByRole("button", { name: "Ne ho già uno" }).click();
  await expect(page.getByText("Consolidamento", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Ora preferita").fill("09:30");
  // Nel browser i rinfreschi vanno nel Calendario del telefono.
  const feeds = page.waitForEvent("download");
  await page.getByRole("button", { name: /Aggiungi i rinfreschi al calendario/ }).click();
  expect((await feeds).suggestedFilename()).toMatch(/^pizzalab-lievito-.*\.ics$/);
  await expect(page.getByRole("status")).toContainText("rinfreschi pronti");
  for (let index = 0; index < 3; index += 1)
    await page.getByRole("button", { name: /Rinfresco fatto/ }).click();
  await expect(page.getByText("Lievito maturo", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("3/3", { exact: true })).toBeVisible();
  await expect(page.getByText("Dove lo conservi?")).toBeVisible();
});
test("scales toppings from round and tray dimensions", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  const tomato = page.locator(".topping-ingredients > div").filter({ hasText: "Pomodoro" });
  await expect(tomato).toContainText("300 g");
  await page.getByLabel("Diametro").fill("40");
  await expect(tomato).toContainText("469 g");

  await newPizza(page);
  await page.getByRole("button", { name: "In teglia Da condividere" }).click();
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.getByLabel("Larghezza")).toHaveValue("30");
  await expect(page.getByLabel("Lunghezza")).toHaveValue("40");
  await page.getByRole("button", { name: "Riduci numero di teglie" }).click();
  await page.getByRole("button", { name: "Riduci numero di teglie" }).click();
  await expect(page.locator(".topping-area")).toContainText("2400 cm²");
  await expect(page.locator(".topping-ingredients > div").filter({ hasText: "Pomodoro" })).toContainText("225 g");
});
test("selects gluten-free mixes and manages multiple named starters", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await page.getByLabel("Senza glutine", { exact: true }).check();
  await expect(page.getByText("Mix universale per pizza", { exact: true })).toBeVisible();
  await expect(page.getByText("Farina di riso", { exact: true })).toBeVisible();

  await newPizza(page);
  await page.getByRole("button", { name: "La tua farina", exact: true }).click();
  await page.getByRole("textbox", { name: "Cerca per la tua farina" }).fill("mix universale");
  await page.getByRole("button", { name: /Mix universale per pizza/ }).click();
  await expect(page.getByText("Impasto senza glutine: usa la confezione come riferimento")).toBeVisible();

  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();

  await openStarter(page);
  await page.getByLabel("Come vuoi chiamarlo?").fill("Gino");
  await page.locator(".starter-kind-card").filter({ hasText: "Pasta madre solida" }).getByRole("button", { name: "Ne ho già uno" }).click();
  await expect(page.getByRole("heading", { name: "Gino" })).toBeVisible();
  await page.getByRole("button", { name: /Nuovo lievito/ }).click();
  await page.getByLabel("Come vuoi chiamarlo?").fill("Luna");
  await page.locator(".starter-kind-card").filter({ hasText: "Li.Co.Li." }).getByRole("button", { name: "Inizia da zero" }).click();
  await expect(page.getByRole("heading", { name: "Luna" })).toBeVisible();
  await page.getByRole("button", { name: /Gino Pasta madre solida/ }).click();
  await page.getByRole("button", { name: "Elimina questo lievito" }).click();
  await page.getByRole("button", { name: "Elimina definitivamente" }).click();
  await expect(page.getByRole("heading", { name: "Luna" })).toBeVisible();
  await expect(page.getByText("1 coltura", { exact: true })).toBeVisible();
});
test("reserves enough room-temperature time for every fold and keeps toppings separate", async ({
  page,
}) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByLabel("Puntata fuori frigo", { exact: true }).fill("1");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByLabel("Numero di pieghe").fill("3");
  await expect(page.getByText("Puntata minima: 1 h 30 min")).toBeVisible();
  await expect(page.getByText(/minuti 30, 60, 90/)).toBeVisible();
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  const bulk = page.getByLabel("Puntata fuori frigo", { exact: true });
  await expect(bulk).toHaveValue("1.5");
  await bulk.fill("1");
  await bulk.blur();
  await expect(bulk).toHaveValue("1.5");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText("Piega 3 di 3", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.getByRole("heading", { name: "Condimenti classici" })).toBeVisible();
});

test("automatic planning derives phases and yeast from start and meal time", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: /Automatica/ }).click();
  await page.getByLabel("Voglio iniziare").fill("2026-11-13T19:40");
  await page.getByLabel("Voglio mangiare").fill("2026-11-14T20:00");
  await expect(page.getByText("LIEVITO CALCOLATO", { exact: true })).toBeVisible();
  await expect(page.getByText("Dose sincronizzata con gli orari", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Puntata fuori frigo: cursore")).toHaveCount(0);
  await expect(page.locator(".automatic-phase-grid .cold strong")).not.toHaveText("0 h");
  await page.screenshot({ path: `test-results/automatic-plan-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: /Manuale/ }).click();
  await expect(page.getByLabel("Puntata fuori frigo: cursore")).toBeVisible();
});

test("opening sourdough care does not focus the name field", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openStarter(page);
  await expect(page.getByLabel("Come vuoi chiamarlo?")).not.toBeFocused();
});

test("stays responsive across small phones, large phones and tablets", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "One viewport matrix is sufficient");
  test.slow(); // sette dimensioni di schermo per sette sezioni: da solo impiega quasi 30 secondi
  const viewports = [
    { width: 320, height: 700 },
    { width: 344, height: 882 },
    { width: 360, height: 780 },
    { width: 430, height: 900 },
    { width: 640, height: 900 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
  ];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto("/#nuova");
    for (const section of ["Oggi", "Dispensa", "Condimenti", "Lievito", "Diario", "Impara", "Profilo"]) {
      if (section === "Condimenti") await openToppings(page);
      else if (section === "Lievito") {
        await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
        await openStarter(page);
      }
      else await page.getByRole("button", { name: section, exact: true }).first().click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (section === "Condimenti" && [320, 768].includes(viewport.width))
        await page.screenshot({ path: `test-results/responsive-condimenti-${viewport.width}.png`, fullPage: true });
      if (viewport.width === 344 && ["Farine", "Diario", "Impara"].includes(section))
        await page.screenshot({ path: `test-results/fold-cover-${section.toLowerCase()}.png` });
    }
    if (viewport.width === 344) {
      await newPizza(page);
      await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
      const sliderBox = await page.getByLabel("Puntata fuori frigo: cursore").boundingBox();
      expect(sliderBox).not.toBeNull();
      expect(sliderBox!.width).toBeGreaterThan(230);
      expect(sliderBox!.height).toBeGreaterThanOrEqual(66);
      await page.screenshot({ path: "test-results/fold-cover-lievitazione.png", fullPage: true });
    }
    const navBox = await page.locator(".app-nav").boundingBox();
    expect(navBox).not.toBeNull();
    expect(navBox!.x).toBeGreaterThanOrEqual(0);
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(viewport.width + 1);
  }
});

test("links a named starter, toppings, shopping, live checks and oven calibration", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openStarter(page);
  await page.getByLabel("Come vuoi chiamarlo?").fill("Levain sabato");
  await page.locator(".starter-kind-card").filter({ hasText: "Li.Co.Li." }).getByRole("button", { name: "Ne ho già uno" }).click();

  await newPizza(page);
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await pick(page, page.getByRole("button", { name: /^Lievito (Di birra|Secco|Pasta|Licoli)/ }), /^Licoli/);
  await page.locator(".starter-link-options").getByRole("button", { name: /Levain sabato/ }).click();
  await expect(page.getByText("Rinfresco preparatorio", { exact: true })).toBeVisible();
  await expect(page.getByText("Rinfresca indicativamente", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();

  await openToppings(page);
  await page.getByRole("button", { name: /Bufala/ }).click();
  await page.getByText("Lista della spesa completa", { exact: true }).click();
  await expect(page.getByText("Impasto + Bufala", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copia lista" })).toBeVisible();

  await newPizza(page);
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  await expect(page.locator(".bake-topping-impact")).toContainText("82% umidità");
  await page.getByRole("button", { name: /Passaggio 4 di 4/ }).click();
  await page.getByLabel("Nome del piano").fill("Impasto controllato");
  await startNowFromSummary(page);
  await expect(page.getByText("IMPASTO IN CORSO", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Controlli impasto attivo")).toBeVisible();
  await page.locator(".fermentation-check-drawer > summary").click();
  await page.getByLabel("Crescita osservata", { exact: true }).fill("2.4");
  await expect(page.getByText("Sta correndo", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Applica la correzione ai tempi" }).click();
  await expect(page.getByRole("status")).toContainText("Tempi dell’impasto attivo aggiornati");

  await page.getByRole("button", { name: /^In cucina/ }).click();
  await expect(page.getByText("IN CUCINA", { exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/kitchen-${test.info().project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "Chiudi In cucina" }).click();

  await page.getByRole("button", { name: /Pizza sfornata/ }).click();
  const calibration = page.locator(".oven-calibration");
  await calibration.getByLabel("Tempo realmente usato").fill("3");
  await calibration.getByRole("button", { name: "Umida", exact: true }).click();
  await calibration.getByRole("button", { name: "Salva risultato reale" }).click();
  await expect(page.getByRole("status")).toContainText("Taratura salvata");
  await newPizza(page);
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  await expect(page.locator(".bake-calibration").getByText("Correzione personale", { exact: false })).toBeVisible();
  await page.screenshot({ path: `test-results/active-diary-${test.info().project.name}.png`, fullPage: true });
});

test("profile keeps the name, saved ovens and settings in one place", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await page.getByLabel("Come ti chiami?").fill("Paolo");
  await expect(page.getByRole("heading", { name: "Ciao, Paolo." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Le tue statistiche" })).toBeVisible();
  await page.getByRole("button", { name: "Aggiungi un forno" }).click();
  await pick(page, page.getByLabel("Modello o tipo di forno"), /^Ariete 909/);
  await expect(page.getByLabel("Temperatura massima reale")).toHaveValue("400");
  const ovens = page.locator(".user-ovens");
  await ovens.getByLabel("Nome", { exact: true }).fill("Fornetto di casa");
  await ovens.getByRole("button", { name: "Salva il forno" }).click();
  await ovens.getByRole("button", { name: "Usa", exact: true }).click();
  await expect(ovens.getByText("In uso")).toBeVisible();
  await newPizza(page);
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  await expect(page.getByLabel("Tipo di forno")).toContainText("Ariete 909");
  await expect(page.getByRole("button", { name: "Fornetto di casa" })).toBeVisible();
  await expect(page.getByText(/la pietra è a un’altezza fissa/)).toBeVisible();
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await expect(page.getByRole("button", { name: /Esporta il diario/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rivedi il tutorial" })).toBeVisible();
});

test("profile stores several pans and the kneading tool without repeating the oven", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "La tua attrezzatura" })).toHaveCount(0);
  const pans = page.locator(".user-pans");
  await pans.getByRole("button", { name: "Aggiungi una teglia" }).click();
  await pans.getByLabel("Nome").fill("Teglia romana");
  await pans.getByLabel("Larghezza interna").fill("30");
  await pans.getByLabel("Lunghezza interna").fill("40");
  await pans.getByRole("button", { name: "Salva la teglia" }).click();
  await pans.getByRole("button", { name: "Aggiungi un’altra teglia" }).click();
  await pans.getByLabel("Nome").fill("Teglia Detroit");
  await pans.getByLabel("Larghezza interna").fill("25");
  await pans.getByLabel("Lunghezza interna").fill("35");
  await pick(page, pans.getByLabel("Materiale"), /^Ghisa/);
  await pans.getByRole("button", { name: "Salva la teglia" }).click();
  await expect(pans.locator(".oven-list article")).toHaveCount(2);
  await pick(page, page.locator(".kneading-panel").getByLabel("Lavorazione"), /^Planetaria/);
  await pick(page, page.locator(".kneading-panel").getByLabel("La tua planetaria"), /^KitchenAid/);

  await newPizza(page);
  await expect(page.getByLabel("Lavorazione")).toContainText("Planetaria");
  await page.getByRole("button", { name: "In teglia Da condividere" }).click();
  await page.getByRole("button", { name: /Teglia Detroit · 25×35/ }).click();
  await expect(page.getByLabel("Larghezza teglia", { exact: true })).toHaveValue("25");
  await expect(page.getByLabel("Lunghezza teglia", { exact: true })).toHaveValue("35");
  await page.getByRole("button", { name: /Teglia romana · 30×40/ }).click();
  await expect(page.getByLabel("Larghezza teglia", { exact: true })).toHaveValue("30");
  // Le teglie salvate si scelgono anche come supporto di cottura.
  await page.getByRole("button", { name: /^3 Cottura/ }).click();
  const support = page.getByRole("group", { name: "Le tue teglie" });
  await support.getByRole("button", { name: /Teglia Detroit/ }).click();
  await expect(support.getByRole("button", { name: /Teglia Detroit/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Ghisa", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(page.getByLabel("Larghezza teglia", { exact: true })).toHaveValue("25");
});

test("a late start can keep dinner time by recalculating yeast and rise", async ({ page }) => {
  await page.goto("/#nuova");
  const soon = await page.evaluate(() => {
    const d = new Date(Date.now() + 5 * 3600000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByLabel("Giorno e ora della prima infornata").fill(soon);
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText(/L’orario di inizio è già passato/)).toBeVisible();
  await page.getByRole("button", { name: "Parti adesso" }).click();
  const dialog = page.getByRole("dialog", { name: "Parti in ritardo?" });
  await expect(dialog.getByText(/Lievitazione da 24 h a/)).toBeVisible();
  await dialog.getByRole("button", { name: /Mangio comunque/ }).click();
  await expect(page.getByText("IMPASTO IN CORSO", { exact: true })).toBeVisible();
  await expect(page.locator(".journal-card .eyebrow").first()).toHaveText("In corso");
  await expect(page.getByRole("button", { name: /Pizza sfornata/ })).toBeVisible();
});

test("pan styles work with round pans and focaccia barese starts in a round pan", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "In teglia Da condividere" }).click();
  await page.getByRole("button", { name: "Tonda", exact: true }).click();
  await expect(page.getByLabel("Larghezza teglia", { exact: true })).toHaveCount(0);
  await page.getByLabel("Diametro teglia").fill("28");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.getByRole("heading", { name: "Quanto misura ogni teglia?" })).toBeVisible();
  await expect(page.getByLabel("Diametro teglia")).toHaveValue("28");
  await expect(page.locator(".topping-area")).toContainText("2463 cm²");

  await newPizza(page);
  await page.getByRole("button", { name: /Focaccia barese/ }).click();
  await expect(page.getByRole("button", { name: "Tonda", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Diametro teglia")).toHaveValue("28");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await openToppings(page);
  await expect(page.locator(".selected-topping-heading")).toContainText("Focaccia barese");
  await expect(page.locator(".topping-ingredients")).toContainText("Pomodorini");

  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  const pans = page.locator(".user-pans");
  await pans.getByRole("button", { name: "Aggiungi una teglia" }).click();
  await pans.getByRole("button", { name: "Tonda", exact: true }).click();
  await pans.getByLabel("Diametro interno").fill("32");
  await pans.getByRole("button", { name: "Salva la teglia" }).click();
  await expect(pans.getByText("Tonda · Ø 32 cm")).toBeVisible();
  await newPizza(page);
  await page.getByRole("button", { name: /Teglia tonda Ø 32 · Ø 32 cm/ }).click();
  await expect(page.getByLabel("Diametro teglia")).toHaveValue("32");
});

test("in the browser the phases go to the phone calendar with an alarm", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByLabel("Nome del piano").fill("Pizza del venerdì");
  await page.getByRole("button", { name: "Programma" }).click();
  await expect(page.getByText("Avvisi a ogni fase")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Aggiungi al calendario/ }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("pizzalab-pizza-del-venerdi.ics");
  const ics = await (await import("node:fs/promises")).readFile(await file.path(), "utf8");
  expect(ics).toContain("BEGIN:VEVENT");
  expect(ics).toContain("SUMMARY:PizzaLab · Impasta e sviluppa la struttura");
  expect(ics).toContain("BEGIN:VALARM");
  await expect(page.getByRole("status")).toContainText("Aggiungi tutti");
});

test("on iPhone the web app explains how to add it to the home screen", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    hasTouch: true,
    isMobile: true,
  });
  await context.addInitScript(() => (localStorage.setItem("CapacitorStorage.pizzalab-tutorial-v1", "done"), localStorage.setItem("pizzalab-adjustments-open", "1")));
  const page = await context.newPage();
  await page.goto("/");
  const prompt = page.getByRole("region", { name: "Installa PizzaLab sul telefono" });
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText("Aggiungi alla schermata Home");
  await prompt.getByRole("button", { name: /più tardi/ }).click();
  await expect(prompt).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: /Che pizza facciamo/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Installa PizzaLab sul telefono" })).toHaveCount(0);
  await page.getByRole("button", { name: "Profilo", exact: true }).first().click();
  await expect(page.getByRole("region", { name: "Installa PizzaLab sul telefono" })).toBeVisible();
  await context.close();
});

test("units can be switched to ounces and Fahrenheit without changing the saved recipe", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  const ball = page.getByLabel("Peso del panetto", { exact: true });
  await ball.fill("300");
  await expect(page.getByLabel("Peso del panetto", { exact: true })).toHaveValue("300");

  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await page.getByRole("radio", { name: "Once (oz)" }).click();
  await page.getByRole("radio", { name: "Fahrenheit (°F)" }).click();
  await expect(page.getByRole("radio", { name: "Once (oz)" })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radio", { name: "Fahrenheit (°F)" })).toHaveAttribute("aria-checked", "true");

  // Il campo mostra 300 g come once e accetta once: 9 oz = 255,15 g.
  await newPizza(page);
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(ball).toHaveValue("10.58");
  await ball.fill("9");
  await expect(ball).toHaveValue("9");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText(/da 9 oz/).first()).toBeVisible();
  // Acqua e sale in once; il lievito, sotto i 5 g, resta in grammi perché in once sarebbe illeggibile.
  await expect(page.locator(".ingredients").first()).toContainText(/Acqua totale[\d,]+ oz/);
  await expect(page.locator(".ingredients").first()).toContainText(/Lievito fresco[\d,]+ g/);

  // Temperatura: 77 °F sono esattamente 25 °C, e il piano lo scrive in °F.
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  const room = page.getByLabel("Temperatura ambiente", { exact: true });
  await room.fill("77");
  await expect(room).toHaveValue("77");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText(/a 77 °F/).first()).toBeVisible();
  await expect(page.getByText(/°C/)).toHaveCount(0);

  // Le unità restano dopo aver riaperto l’app, e i dati salvati sono ancora in g e °C.
  await page.reload();
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(page.getByLabel("Peso del panetto", { exact: true })).toHaveValue("9");
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await page.getByRole("radio", { name: "Grammi (g)" }).click();
  await page.getByRole("radio", { name: "Celsius (°C)" }).click();
  await newPizza(page);
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(page.getByLabel("Peso del panetto", { exact: true })).toHaveValue("255.15");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await expect(page.getByLabel("Temperatura ambiente", { exact: true })).toHaveValue("25");
});

test("the language follows the device by default and can be changed from the profile", async ({ page }) => {
  await page.goto("/#nuova");
  await expect(page.getByRole("heading", { name: /Che pizza facciamo/ })).toBeVisible();
  await page.getByRole("button", { name: "Profilo", exact: true }).click();
  await page.getByRole("radio", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Your profile." })).toBeVisible();
  await expect(page.getByRole("radio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // La scelta resta dopo aver riaperto l’app e vale anche per date e numeri.
  await page.reload();
  await page.getByRole("button", { name: "New pizza", exact: true }).click();
  await expect(page.getByRole("heading", { name: /What pizza shall we make/ })).toBeVisible();
  await expect(page.locator(".quick-doses-card")).toContainText(/1\.\d\d g|\d+\.\d g/);
  await page.getByRole("button", { name: /Customize in 4 steps/ }).click();
  await page.getByRole("button", { name: /^4 Summary/ }).click();
  await expect(page.getByText(/1\.\d\d g|\d+\.\d g/).first()).toBeVisible();

  await page.getByRole("button", { name: "Profile", exact: true }).first().click();
  await page.getByRole("radio", { name: "Italiano" }).click();
  await expect(page.getByRole("heading", { name: "Il tuo profilo." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "it");
});

test("a flour without a declared W shows an estimated range and the advice says so", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Dispensa", exact: true }).first().click();
  await page.getByRole("textbox", { name: "Cerca farina" }).fill("King Arthur");
  const card = page.locator(".flour-card, article").filter({ hasText: "Bread Flour" }).first();
  await expect(card).toContainText("W STIMATO");
  await expect(card).toContainText("≈");
  await card.getByRole("button", { name: "Usa" }).click();

  await newPizza(page);
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await expect(page.locator(".flour-selected-meta")).toContainText("W stimato");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.getByText("W stimato, non dichiarato")).toBeVisible();
  await expect(page.getByText(/valore teorico, può essere impreciso/i).first()).toBeVisible();
});

test("the planner suggests flours, a start time, people, a hydration fix and keeps templates", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();

  // Per quante persone: 6 persone sono 6 pizze; scegliendone 4 tornano 4.
  await page.getByRole("button", { name: "6", exact: true }).click();
  await expect(page.locator(".stepper").first()).toContainText("6");
  await page.getByRole("button", { name: "4", exact: true }).click();
  await expect(page.locator(".stepper").first()).toContainText("4");

  // Farine consigliate: si apre il riquadro e una farina si sceglie con un tocco.
  const suggestions = page.locator(".flour-suggestions");
  await suggestions.locator("summary").click();
  await expect(suggestions.getByText(/Un suggerimento, non una regola/)).toBeVisible();
  const first = suggestions.locator("article").first();
  const suggested = (await first.locator("strong").innerText()).split(" · ")[1];
  await first.getByRole("button", { name: "Usa" }).click();
  await expect(page.locator(".flour-picker-trigger").first()).toContainText(suggested);

  // Correzione dell’idratazione con un tocco.
  await page.getByLabel("Idratazione", { exact: true }).first().fill("80");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByRole("button", { name: /^Imposta \d+%$/ }).first().click();
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  const hydration = Number(await page.getByLabel("Idratazione", { exact: true }).first().inputValue());
  expect(hydration).toBeLessThan(80);

  // Orario di inizio consigliato.
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: "Automatica", exact: true }).click();
  const before = await page.getByLabel("Voglio iniziare").inputValue();
  await page.getByLabel("Voglio mangiare").fill("2031-05-10T20:00");
  await page.getByRole("button", { name: "Suggerisci quando iniziare" }).click();
  const start = await page.getByLabel("Voglio iniziare").inputValue();
  expect(start).not.toBe(before);
  expect(new Date(start).getTime()).toBeLessThan(new Date("2031-05-10T20:00").getTime());

  // Modello: si salva dal riepilogo e ricompare in cima, anche dopo aver riaperto l’app.
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByLabel("Nome del piano").fill("Il mio sabato");
  await page.getByRole("button", { name: "Salva come modello" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Oggi", exact: true }).first().click();
  await expect(page.locator("#templates-title")).toBeVisible();
  await page.getByRole("button", { name: "Usa il modello Il mio sabato" }).click();
  await expect(page.getByText("Modello «Il mio sabato» caricato")).toBeVisible();
  await expect(page.getByLabel("Voglio mangiare")).toBeVisible();
});

test("narrow phones never scroll sideways, even with a dough in progress", async ({ browser }) => {
  for (const [locale, plan, schedule, tabs] of [
    ["it-IT", /^4 Riepilogo/, "Programma", ["Oggi", "Nuova pizza", "Dispensa", "Profilo"]],
    ["en-US", /^4 Summary/, "Schedule", ["Today", "New pizza", "Pantry", "Profile"]],
  ] as const) {
    for (const width of [320, 360]) {
      const context = await browser.newContext({ viewport: { width, height: 760 }, locale });
      await context.addInitScript(() => (localStorage.setItem("CapacitorStorage.pizzalab-tutorial-v1", "done"), localStorage.setItem("pizzalab-adjustments-open", "1")));
      const page = await context.newPage();
      await page.goto("/#nuova");
      await page.getByRole("button", { name: plan }).click();
      await page.getByRole("button", { name: schedule, exact: true }).click();
      for (const tab of tabs) {
        await page.getByRole("button", { name: tab, exact: true }).first().click();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${locale} ${width}px ${tab}`).toBeLessThanOrEqual(1);
      }
      await context.close();
    }
  }
});

test("the home shows what to do now and lets a phase be ticked off", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Che pizza facciamo?" })).toBeVisible();
  await page.locator(".today-hero").getByRole("button", { name: "Nuova pizza" }).click();
  await page.getByRole("button", { name: /Personalizza in 4 passaggi/ }).click();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByLabel("Nome del piano").fill("Sabato sera");
  await page.getByRole("button", { name: "Programma", exact: true }).click();
  await page.getByRole("button", { name: "Oggi", exact: true }).first().click();

  const hero = page.locator(".today-hero");
  await expect(hero).toContainText("Sabato sera");
  await expect(hero.getByRole("heading")).toContainText("Impasta e sviluppa la struttura");
  await expect(page.getByRole("heading", { name: "Dopo" })).toBeVisible();
  await hero.getByRole("button", { name: "Fatto" }).click();
  await expect(hero.getByRole("heading")).toContainText("Riposo in massa");
  await hero.getByRole("button", { name: "In cucina" }).click();
  const kitchen = page.getByRole("dialog", { name: "In cucina" });
  await expect(kitchen.getByRole("heading")).toContainText("Riposo in massa");
  await kitchen.getByRole("button", { name: "Fatto", exact: true }).click();
  await expect(kitchen.getByRole("heading")).not.toContainText("Riposo in massa");
  await kitchen.getByRole("button", { name: "Chiudi In cucina" }).click();
  await page.getByRole("button", { name: "Tutto il piano" }).click();
  await expect(page.getByText("IMPASTO IN CORSO", { exact: true })).toBeVisible();
});

test("dough first aid is one tap away on every screen and problems can be reported by email", async ({ page }) => {
  await page.goto("/");
  for (const open of [
    async () => {},
    async () => page.getByRole("button", { name: "Nuova pizza", exact: true }).first().click(),
    async () => page.getByRole("button", { name: "Dispensa", exact: true }).first().click(),
  ]) {
    await open();
    await page.getByRole("button", { name: "Pronto soccorso impasto" }).first().click();
    const sheet = page.getByRole("dialog", { name: "Pronto soccorso impasto" });
    await expect(sheet).toBeVisible();
    await sheet.getByRole("radio", { name: "Non sta crescendo" }).click();
    await expect(sheet.getByText(/Porta l’impasto in un punto più tiepido/)).toBeVisible();
    await expect(sheet.getByRole("link")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Profilo", exact: true }).first().click();
  const report = page.getByRole("link", { name: /Segnala un problema/ });
  await expect(report).toHaveAttribute("href", /^mailto:paolo\.deluca\.1995@gmail\.com\?subject=PizzaLab%20.*&body=.*Schermata%3A%20profilo/);
});

test("the home is a single still screen on foldables, with the signature inside the photo", async ({ page }) => {
  for (const size of [
    { width: 344, height: 882 },
    { width: 373, height: 838 },
    { width: 690, height: 829 },
    { width: 882, height: 344 },
    { width: 1104, height: 884 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Che pizza facciamo/ })).toBeVisible();
    const layout = await page.evaluate(() => {
      const hero = document.querySelector(".today-hero")!.getBoundingClientRect();
      const footer = document.querySelector(".today-footer")!.getBoundingClientRect();
      return {
        scroll: document.documentElement.scrollHeight - innerHeight,
        side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        inside: footer.top >= hero.top && footer.bottom <= hero.bottom,
      };
    });
    expect(layout, `${size.width}×${size.height}`).toEqual({ scroll: 0, side: 0, inside: true });
    await expect(page.locator(".page-footer")).toHaveCount(0);
  }
});

test("the automatic plan can round the yeast to whole grams and keeps the plan inside the window", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("button", { name: "Automatica" }).click();
  const yeastBefore = await page.locator(".automatic-yeast-lock > span").textContent();
  expect(yeastBefore).toMatch(/\d,\d\d g/);
  await page.getByRole("radiogroup", { name: "Dose del lievito" }).getByRole("radio", { name: "Grammi interi" }).click();
  await expect(page.locator(".automatic-yeast-lock > span")).toHaveText(/^\d+ g$/);
  await expect(page.locator(".automatic-yeast-lock")).toContainText("Grammi interi, tempi ricalcolati");
  const fits = await page.evaluate(() => {
    const [start, bake] = [...document.querySelectorAll<HTMLInputElement>(".automatic-dates input")].map((input) => new Date(input.value).getTime());
    return { start, bake };
  });
  expect(fits.bake).toBeGreaterThan(fits.start);
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.locator(".ingredients").first()).toContainText(/Lievito fresco\s*\d+ g/);
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await page.getByRole("radiogroup", { name: "Dose del lievito" }).getByRole("radio", { name: "Dose calcolata" }).click();
  await expect(page.locator(".automatic-yeast-lock > span")).toHaveText(/\d,\d\d g/);
});

test("a flour too weak for the style says to change flour right in the hydration chart", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "La tua farina", exact: true }).click();
  await page.getByRole("textbox", { name: "Cerca per la tua farina" }).fill("Garofalo W 170");
  await page.getByRole("button", { name: /Garofalo W 170/ }).first().click();
  const chart = page.locator(".hydration-chart");
  await expect(chart.locator(".hydration-zone")).toHaveCount(0);
  await expect(chart.getByText("Farina troppo debole per questo stile")).toBeVisible();
  await expect(chart.locator(".chart-heading")).toContainText("Cambia farina");
  await chart.getByRole("button", { name: /Cambia farina/ }).click();
  await expect(page.locator(".flour-suggestions")).toHaveAttribute("open", "");
});

test("a new pizza does not carry over the times and settings of the one just saved", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  const fridge = page.getByLabel("Frigorifero", { exact: true });
  if (await fridge.count()) await fridge.fill("40");
  await page.getByRole("button", { name: /^1 Impasto/ }).click();
  await page.getByLabel("Idratazione", { exact: true }).fill("70");
  await page.getByLabel("Idratazione", { exact: true }).blur();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByRole("button", { name: /Salva per dopo/ }).click();
  await newPizza(page);
  await expect(page.getByLabel("Idratazione", { exact: true })).toHaveValue("63");
  // In «Impasto» non compaiono avvisi su frigo o forno: hanno il loro passaggio.
  const advice = page.locator(".advice-section .advice");
  for (const text of await advice.allTextContents()) expect(text).not.toMatch(/frigo|forno/i);
});

test("in the kitchen the first stage lists what to weigh, with the scale precision, and «Fatto» ticks the stage", async ({ page }) => {
  await page.goto("/#nuova");
  await startNowFromSummary(page);
  await page.getByRole("button", { name: /^In cucina/ }).click();
  const kitchen = page.getByRole("dialog", { name: "In cucina" });
  const weigh = kitchen.getByRole("region", { name: "Ingredienti da pesare" });
  await expect(weigh).toBeVisible();
  await weigh.getByRole("button", { name: "0,01 g" }).click();
  await expect(weigh.getByRole("button", { name: "0,01 g" })).toHaveAttribute("aria-pressed", "true");
  await expect(weigh.locator("li").filter({ hasText: "Sale" })).toContainText(/\d,\d\d/);
  await weigh.getByRole("button", { name: "Sale: pesato" }).click();
  await expect(weigh.getByRole("button", { name: "Sale: pesato" })).toHaveAttribute("aria-pressed", "true");
  const first = await kitchen.getByRole("heading").textContent();
  await kitchen.getByRole("button", { name: "Fatto", exact: true }).click();
  await expect(kitchen.getByRole("heading")).not.toHaveText(first ?? "");
  await kitchen.getByRole("button", { name: "Indietro" }).click();
  await expect(kitchen.getByText(/· fatto/)).toBeVisible();
});

test("a fresh install plans automatically, with the fridge, and new pizzas start in automatic", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await expect(page.getByRole("button", { name: "Automatica" })).toHaveAttribute("aria-pressed", "true");
  const day = (offset: number, hour: number) => page.evaluate(([o, h]) => {
    const d = new Date(); d.setDate(d.getDate() + o); d.setHours(h, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }, [offset, hour]);
  await page.getByLabel("Voglio iniziare").fill(await day(1, 19));
  await page.getByLabel("Voglio mangiare").fill(await day(2, 20));
  await expect(page.locator(".automatic-phase-grid .cold strong")).not.toHaveText("—");
  await page.getByRole("button", { name: "Manuale" }).click();
  await page.getByRole("button", { name: /Tutto fuori frigo/ }).click();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByRole("button", { name: /Salva per dopo/ }).click();
  await newPizza(page);
  await page.getByRole("button", { name: /^2 Lievitazione/ }).click();
  await expect(page.getByRole("button", { name: "Automatica" })).toHaveAttribute("aria-pressed", "true");
});

test("fresh install: a quick pizza needs only people and meal time, and a past pizza can be made again", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "CapacitorStorage.pizzalab-state-v1";
    if (localStorage.getItem(key)) return;
    const config = { count: 6 };
    const past = { id: "old", name: "Sabato scorso", createdAt: "2026-01-09T10:00:00.000Z", config, notes: "", rating: 4, completedStages: [], finishedAt: "2026-01-10T22:00:00.000Z" };
    localStorage.setItem(key, JSON.stringify({ version: 1, config: { planMode: "automatic" }, recipes: [past], activeId: null, customFlours: [] }));
  });
  await page.goto("/");
  await page.locator(".today-hero").getByRole("button", { name: "Nuova pizza" }).click();
  const quick = page.locator(".quick-plan");
  await expect(quick).toBeVisible();
  await expect(page.locator("#planner-steps")).toHaveCount(0);
  await quick.getByRole("button", { name: "6", exact: true }).click();
  await expect(quick.getByRole("button", { name: "6", exact: true })).toHaveAttribute("aria-pressed", "true");
  const eat = await page.evaluate(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    d.setHours(20, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  await quick.getByLabel("Quando vuoi mangiare?").fill(eat);
  await expect(quick.getByLabel("Quando vuoi mangiare?")).toHaveValue(eat);
  await expect(quick.getByText("Si comincia")).toBeVisible();
  await expect(quick.locator(".phase-cold")).toContainText("in frigo");
  await quick.getByRole("button", { name: /Personalizza in 4 passaggi/ }).click();
  await expect(page.locator("#planner-steps")).toBeVisible();

  await page.getByRole("button", { name: "Oggi", exact: true }).first().click();
  await page.getByRole("button", { name: /Rifai «Sabato scorso»/ }).click();
  await expect(page.getByText("Stessa pizza, nuove date: scegli quando vuoi mangiare.")).toBeVisible();
  await expect(quick).toBeVisible();
  const bakeAt = await quick.getByLabel("Quando vuoi mangiare?").inputValue();
  expect(new Date(bakeAt).getTime()).toBeGreaterThan(Date.now());
});

test("a recipe is shared with a QR code and a link that opens it in the quick plan", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  await page.goto("/#nuova");
  await page.getByLabel("Idratazione", { exact: true }).fill("68");
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await page.getByLabel("Nome del piano").fill("Pizza di Gino");
  await page.getByRole("button", { name: /Salva per dopo/ }).click();
  await page.getByRole("button", { name: "Condividi" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Pizza di Gino" });
  await expect(sheet.getByRole("img", { name: "Codice QR della ricetta" })).toBeVisible();
  const link = (await sheet.locator(".share-link").textContent())!;
  expect(link).toMatch(/^https:\/\/paolodelu95\.github\.io\/PizzaLab\/app\/#ricetta=/);
  await sheet.getByRole("button", { name: "Chiudi" }).click();

  await page.goto("/" + link.slice(link.indexOf("#")));
  await expect(page.getByText("Ricetta «Pizza di Gino» ricevuta: scegli quando vuoi mangiare.")).toBeVisible();
  await expect(page.locator(".quick-plan")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  await page.getByRole("button", { name: /Personalizza in 4 passaggi/ }).click();
  await expect(page.getByLabel("Idratazione", { exact: true })).toHaveValue("68");

  await page.goto("/#ricetta=rotto");
  await expect(page.getByText("Questo link non contiene una ricetta valida.")).toBeVisible();
});

test("a finished pizza keeps a photo taken with the phone, stored locally", async ({ page }) => {
  await page.addInitScript(() => {
    const key = "CapacitorStorage.pizzalab-state-v1";
    if (localStorage.getItem("photo-test-seeded")) return;
    localStorage.setItem("photo-test-seeded", "1");
    const past = { id: "old", name: "Margherita di ieri", createdAt: "2026-01-09T10:00:00.000Z", config: {}, notes: "", rating: 5, completedStages: [], finishedAt: "2026-01-10T22:00:00.000Z" };
    localStorage.setItem(key, JSON.stringify({ version: 1, config: { planMode: "date" }, recipes: [past], activeId: null, customFlours: [] }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Diario", exact: true }).first().click();
  await page.getByRole("tab", { name: /Passate/ }).click();
  // Un PNG 2×2 generato al momento: la foto viene ridotta e salvata come JPEG.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
  await page.locator(".recipe-photo input[type=file]").setInputFiles({ name: "pizza.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("img", { name: "Foto di Margherita di ieri" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Diario", exact: true }).first().click();
  await page.getByRole("tab", { name: /Passate/ }).click();
  await expect(page.getByRole("img", { name: "Foto di Margherita di ieri" })).toHaveAttribute("src", /^data:image\/jpeg/);
  await page.getByRole("button", { name: "Togli la foto di Margherita di ieri" }).click();
  await expect(page.getByRole("img", { name: "Foto di Margherita di ieri" })).toHaveCount(0);
});

test("crispy pan style loads the original 40x30 blue-steel recipe with full step-by-step guidance", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Teglia croccante Croccante in ferro blu" }).click();
  const card = page.locator(".preset-recipe-card");
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: /Usa ricetta originale/ }).click();
  await expect(card.getByRole("button", { name: /Ricetta caricata/ })).toBeVisible();
  await card.getByText("Procedimento completo passo passo").click();
  await expect(card.getByText(/Impasto con Kenwood Chef XL/)).toBeVisible();
  await expect(card.getByText(/Riposo su gratella e cura del ferro blu/)).toBeVisible();

  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.locator(".flour-total")).toContainText("350");
  await expect(page.locator(".flour-breakdown")).toContainText("Caputo · Nuvola");
  await expect(page.locator(".flour-breakdown")).toContainText("Caputo · Manitoba Oro");
  await expect(page.locator(".ingredients").first()).toContainText("Miele");
  await expect(page.locator(".timeline")).toContainText("Usa la frusta k (foglia)");
  await expect(page.locator(".timeline")).toContainText("gratella");
});

test("house recipes drawer loads curated recipes and new styles work with zero warnings", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: /Ricette di casa/ }).click();
  const sheet = page.getByRole("dialog", { name: "Ricette di casa" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("Teglia croccante · Ferro blu 40×30")).toBeVisible();
  await expect(sheet.getByText("Focaccia genovese · Salamoia croccante")).toBeVisible();
  await expect(sheet.getByText("Napoletana 24 h · Classica da 260 g")).toBeVisible();

  await sheet.getByRole("button", { name: /Focaccia genovese/ }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText(/Ricetta «Focaccia genovese · Salamoia croccante» caricata/)).toBeVisible();
  await expect(page.locator(".preset-recipe-card")).toContainText("Salamoia 1:1");

  await page.getByRole("button", { name: "Pizza in giornata 8 ore, zero frigo" }).click();
  await page.getByRole("button", { name: /^4 Riepilogo/ }).click();
  await expect(page.locator(".flour-total")).toContainText("g");
  await expect(page.locator(".ingredients").first()).toContainText("Acqua totale");
  await expect(page.locator(".timeline")).not.toContainText("Metti in frigorifero");
});

test("live reschedule recalculates remaining stages when a step runs late or early", async ({ page }) => {
  await page.goto("/#nuova");
  await page.getByRole("button", { name: "Teglia croccante Croccante in ferro blu" }).click();
  await page.locator(".preset-recipe-card").getByRole("button", { name: /Usa ricetta originale/ }).click();
  await startNowFromSummary(page);

  const card = page.locator(".live-reschedule");
  await expect(card).toBeVisible();
  await card.locator("> summary").click();
  await expect(card.locator(".live-reschedule-body")).toBeVisible();

  // Simula 1 ora di ritardo sul passaggio in frigo
  await card.getByRole("radiogroup", { name: "Quale fase hai anticipato o ritardato?" }).getByRole("radio", { name: /Metti in frigorifero/ }).click();
  await card.getByRole("group", { name: "Scostamento rapido" }).getByRole("button", { name: "+1 h" }).click();
  await expect(card.locator(".reschedule-delta")).toContainText("Ritardo di");

  const options = card.locator(".reschedule-option");
  await expect(options).toHaveCount(2);
  await expect(options.first()).toContainText("Mantieni l’ora della cena");

  await options.first().getByRole("button", { name: "Applica questo piano" }).click();
  await expect(page.getByText(/Piano ricalcolato da/)).toBeVisible();
});

test("guided 3-step pizza creator filters styles, picks quick meal slots and previews the timeline", async ({ page }) => {
  await page.goto("/");
  await page.locator(".today-hero").getByRole("button", { name: "Nuova pizza" }).click();
  await expect(page.locator(".quick-plan")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guidata", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Passo 1: filtro categoria e selezione stile
  await page.getByRole("group", { name: "Filtra gli stili di pizza" }).getByRole("button", { name: "Focacce" }).click();
  await expect(page.getByRole("button", { name: /Focaccia genovese/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Napoletana / })).toHaveCount(0);
  await page.getByRole("button", { name: /Focaccia genovese/ }).click();

  // Passo 2: chip rapido pasto e badge quantità live
  await expect(page.locator(".quick-quantity-pill")).toContainText("teglia");
  await page.getByRole("group", { name: "Scelta rapida orario pasto" }).getByRole("button", { name: /Domani cena/ }).click();

  // Passo 3: anteprima fasi visibile prima di avviare
  await expect(page.locator(".quick-mini-timeline li").first()).toBeVisible();

  // Passaggio andata e ritorno tra Guidata e Completa
  await page.getByRole("button", { name: "Completa", exact: true }).click();
  await expect(page.locator("#planner-steps")).toBeVisible();
  await page.getByRole("button", { name: "Guidata", exact: true }).click();
  await expect(page.locator(".quick-plan")).toBeVisible();
});
