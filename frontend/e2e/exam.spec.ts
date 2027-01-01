import { expect, test } from "@playwright/test";

const PASSWORD = "Password123!";

/** Forces English so text selectors are deterministic regardless of the default (Bangla). */
async function useEnglish(page: import("@playwright/test").Page) {
  await page.context().addInitScript(() => {
    try {
      window.localStorage.setItem("dhrubik.lang", "en");
    } catch {
      // storage blocked — default language is used
    }
  });
}

test.describe("exam lifecycle", () => {
  test("registers, sits a Quick Run, answers, reloads, submits and sees results", async ({ page }) => {
    await useEnglish(page);
    const email = `e2e-${Date.now()}@e2e.test`;

    // 1. Register through the UI — lands on the dashboard.
    await page.goto("/register");
    await page.getByLabel("Full name").fill("E2E Student");
    await page.getByLabel("Email").fill(email);
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Start a Quick Run (the Free plan's allowed mode).
    const startButton = page.getByRole("button", { name: "Start", exact: true });
    await expect(startButton).toBeVisible();
    await startButton.click();
    await expect(page).toHaveURL(/\/exam\/[^/]+$/);

    // 3. Instructions screen → start the clock.
    await page.getByRole("button", { name: /Start exam/i }).click();
    const options = page.getByRole("radiogroup", { name: "Answer options" });
    await expect(options).toBeVisible();

    // 4. Answer the first question and mark it for review; each tap auto-saves.
    const firstOption = options.getByRole("radio").first();
    await firstOption.click();
    await expect(firstOption).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("Saved ✓")).toBeVisible();

    const markButton = page.getByRole("button", { name: "Mark for review" });
    await markButton.click();
    await expect(page.getByRole("button", { name: "Marked", exact: true })).toHaveAttribute("aria-pressed", "true");

    // 5. A full page refresh keeps the answer, the mark and a running timer
    //    (all state comes back from the server, not the browser).
    await page.reload();
    await expect(options).toBeVisible();
    await expect(options.getByRole("radio").first()).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: "Marked", exact: true })).toHaveAttribute("aria-pressed", "true");
    const timerText = await page.getByText(/^\d{2}:\d{2}$/).first().textContent();
    expect(timerText).toMatch(/^(29|30):\d{2}$/); // 30-minute Quick Run, still running

    // 6. Jump to the last question via the status palette and submit manually.
    await page.getByRole("button", { name: "Question status palette" }).click();
    await page.getByRole("button", { name: /^Question 50(,|$)/ }).click();
    await page.getByRole("button", { name: "Submit", exact: true }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Submit", exact: true }).click();

    // 7. Results page shows the scorecard.
    await expect(page).toHaveURL(/\/results\/[^/]+$/);
    await expect(page.getByText(/Passed|Not passed yet/).first()).toBeVisible();
  });

  test("admin can sign in and open the admin dashboard", async ({ page }) => {
    await useEnglish(page);
    await page.goto("/login");
    await page.getByLabel("Email").fill("admin@dhrubik.test");
    await page.locator('input[type="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: /Log in/i }).click();
    await expect(page).toHaveURL(/\/(dashboard|admin)/);

    await page.goto("/admin");
    await expect(page.getByText("Overview").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Questions/i }).first()).toBeVisible();
  });
});
