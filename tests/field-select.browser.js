// Playwright CLI run-code. Start in an authenticated, isolated Northbank demo.
/* eslint-disable @typescript-eslint/no-unused-expressions -- The CLI calls the function expression. */
// prettier-ignore
async (page) => {
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const url = new URL(page.url());
  check(["localhost", "127.0.0.1"].includes(url.hostname), "Local demo required");
  const session = await (await page.request.get(url.origin + "/api/auth/session")).json();
  check(session.mode === "demo", "Synthetic demo required");
  await page.goto(url.origin + "/overview?projectId=p-demo-rich");
  const area = page.getByRole("combobox", { name: "Schedule activity area" });
  await area.press("ArrowDown");
  await page.getByRole("option", { name: "Data hall B", exact: true }).waitFor();
  await page.keyboard.type("Data hall B");
  check(await area.getAttribute("aria-expanded") === "true", "Spaces inside a search must keep the menu open");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('[aria-label="Schedule activity area"]')?.textContent === "Data hall B");
  await area.focus();
  await page.keyboard.type("Energy centre");
  await page.waitForFunction(() => document.querySelector('[aria-label="Schedule activity area"]')?.textContent === "Energy centre");
  check(await area.getAttribute("aria-expanded") === "false", "Closed-menu typeahead must accept multiple words");
  await page.goto(url.origin + "/create-task?projectId=p-demo-rich");

  const discipline = page.getByRole("combobox", { name: "Discipline", exact: true });
  const form = page.locator("form").filter({ has: discipline });
  const value = (name) => form.evaluate((node, key) => new FormData(node).get(key), name);
  await discipline.waitFor();
  check(await value("discipline") === "Commissioning", "Missing default must select the first option");

  await discipline.press("ArrowDown");
  await page.getByRole("listbox").waitFor();
  await page.keyboard.type("Me");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => new FormData(document.getElementById("discipline").form).get("discipline") === "Mechanical");
  await form.evaluate((node) => node.reset());
  await page.waitForFunction(() => new FormData(document.getElementById("discipline").form).get("discipline") === "Commissioning");
  check((await discipline.textContent()).includes("Commissioning"), "Form reset must restore the displayed option");

  const field = (name) => form.locator("label").filter({ has: page.locator(`[name="${name}"]`) }).getByRole("combobox");
  await field("cx-kind").click();
  await page.getByRole("option", { name: "tag", exact: true }).click();
  const asset = field("cx-assetId");
  const raw = form.locator('[name="cx-assetId"]');
  check(await value("cx-assetId") === "", "Empty values must be successful form controls");
  check(!await raw.evaluate((node) => node.checkValidity()), "A required asset must reject an empty value");
  check(await asset.evaluate((node) => node === document.activeElement), "Validation should focus the visible control");
  await field("cx-kind").click();
  await page.getByRole("option", { name: "task", exact: true }).click();
  check(await raw.evaluate((node) => node.checkValidity()), "An optional asset should pass validity");
  check(await asset.getAttribute("aria-invalid") !== "true", "A field made optional must clear its validation message");
  await field("cx-kind").click();
  await page.getByRole("option", { name: "tag", exact: true }).click();
  check(await asset.getAttribute("aria-invalid") !== "true", "A new validation cycle must start clean");
  await asset.click();
  await page.getByRole("option").nth(1).click();
  check((await value("cx-assetId")).startsWith("DEMO-"), "FormData must contain the original asset ID");
  check(await raw.evaluate((node) => node.checkValidity()), "A selected asset should pass validation");

  await raw.evaluate((node) => { node.closest("fieldset").disabled = true; });
  try {
    check(await asset.isDisabled(), "Disabled fieldset must disable the trigger");
    check(await value("cx-assetId") === null, "Disabled fieldset must omit its field from FormData");
  } finally {
    await raw.evaluate((node) => { node.closest("fieldset").disabled = false; });
  }
}
