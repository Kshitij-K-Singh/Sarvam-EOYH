import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
for (const width of [1440, 390, 320]) {
  test("three rounds, review and replay at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    await page.route("**/api/rounds", (route) => {
      if (route.request().method() !== "POST") return route.continue();
      return route.continue({
        postData: JSON.stringify({
          ...route.request().postDataJSON(),
          samples: true,
        }),
      });
    });
    await page.goto("/");
    const play = page.getByRole("button", { name: "Play audio", exact: true });
    await expect(play).toBeEnabled({ timeout: 15000 });
    await page.screenshot({
      path: "test-results/game-" + width + ".png",
      fullPage: true,
    });
    await expect(page.getByText("₹12,450")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.getByRole("button", { name: "How to play" }).click();
    await page.getByText("Got it").click();
    await page.getByText("₹12,450").click();
    await expect(
      page.getByText("Play this clip before answering"),
    ).toBeVisible();
    for (let i = 0; i < 3; i++) {
      await expect(play).toBeEnabled();
      await play.click();
      await expect(page.getByLabel("Pause audio")).toBeVisible();
      if (!i) {
        await expect(page.locator(".timer")).toContainText("0:01");
        await page.getByLabel("Replay from start").click();
      }
      if (!i) await page.keyboard.press("C");
      else await page.getByText(i === 1 ? "Seat 17" : "45 min").click();
      await expect(page.locator(".result")).toBeVisible();
      await expect(page.locator(".answers button").first()).toBeDisabled();
      if (!i) {
        await page.screenshot({
          path: "test-results/result-" + width + ".png",
          fullPage: true,
        });
        await page.getByText("Inspect clip").click();
        await expect(
          page.getByText(/^1 replay before answering/),
        ).toBeVisible();
        await expect(play).toBeEnabled();
        await page.getByLabel("Toggle slow playback").click();
        await play.click();
        await expect(page.getByLabel("Pause audio")).toBeVisible();
        await page.screenshot({
          path: "test-results/inspect-" + width + ".png",
          fullPage: true,
        });
        const downloaded = page.waitForEvent("download");
        await page.getByText("WAV", { exact: true }).click();
        expect((await downloaded).suggestedFilename()).toBe(
          "kaansen-payment-quiet.wav",
        );
        await page.getByText("Back to game").click();
      }
      await page.getByText(i === 2 ? "See score" : "Next round").click();
    }
    await expect(
      page.locator(".scores > div").first().getByText("2 / 3", { exact: true }),
    ).toBeVisible();
    await page.getByText("Play again").click();
    await expect(play).toBeEnabled();
    expect(errors).toEqual([]);
  });
}
test("comparison UI using controlled API responses", async ({ page }) => {
  const clip = {
    id: "payment",
    source: "api",
    speaker: "Test speaker",
    model: "Test model",
    ms: 100,
  };
  const result = {
    chosen: 2,
    answer: 2,
    replays: 0,
    scene: "quiet",
    level: 0,
    code: "hi",
    script: "आपको ₹1,111 प्राप्त हुए हैं।",
    alternative: "आपको एक हज़ार एक सौ ग्यारह रुपये प्राप्त हुए हैं।",
  };
  await page.route("**/api/rounds", (r) => {
    if (r.request().method() === "GET")
      return r.fulfill({ json: { live: true } });
    return r.fulfill({
      json: {
        id: "controlled",
        clip,
        kind: "payment",
        title: "Payment alert",
        language: "Hindi",
        question: "How much did you hear?",
        choices: ["₹1,011", "₹1,101", "₹1,111", "₹11,111"],
      },
    });
  });
  await page.route("**/api/rounds/controlled/answer", (r) =>
    r.fulfill({ json: result }),
  );
  await page.route("**/api/rounds/controlled/compare", (r) =>
    r.fulfill({ json: { comparison: { ...clip, id: "rail" }, result } }),
  );
  await page.goto("/");
  await page.getByLabel("Play audio").click();
  await expect(page.getByLabel("Pause audio")).toBeVisible();
  await page.keyboard.press("c");
  await page.getByText("Inspect clip").click();
  await page.getByText("Compare with words").click();
  await expect(page.getByText("B · Words")).toBeVisible();
  await expect(page.getByText("A · Digits")).toBeVisible();
  const players = page.locator(".play");
  await players.first().click();
  await expect(players.first()).toHaveAttribute("aria-label", "Pause audio");
  await players.last().click();
  await expect(players.last()).toHaveAttribute("aria-label", "Pause audio");
  await expect(players.first()).toHaveAttribute("aria-label", "Play audio");
  await page.getByRole("textbox").fill("Test observation");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const data = JSON.parse(await readFile(await (await file).path(), "utf8"));
  expect(data.notes).toBe("Test observation");
  expect(data.verified).toBe(false);
  expect(data.comparison.id).toBe("rail");
});
