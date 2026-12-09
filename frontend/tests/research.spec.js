import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const account = { username: "Researcher", email: "research@example.com" };
const chatId = "fixture-chat";
const title = "Fixture research";
const plain = { content: "A search-free answer." };
const cited = {
  content: "The sample plan includes 1,000 requests per month. [source](#e-a61d) [source](#e-b62d)",
  citations: [{ index: 1, title: "Sample plan", url: "https://example.com/plans", passages: [
    { id: "a61d", excerpt: "Includes 1,000 requests per month.", retrievedAt: "2026-12-10T09:00:00Z", publishedAt: null },
    { id: "b62d", excerpt: "The included requests reset each month.", retrievedAt: "2026-12-10T09:00:00Z", publishedAt: null },
  ] }],
};

async function installFixture(page, signedIn = true) {
  await page.route("**/api/auth/get-me", (route) => route.fulfill(signedIn ? { json: { user: account } } : { status: 401, json: {} }));
  await page.route("**/api/auth/login", (route) => {
    signedIn = true;
    return route.fulfill({ json: { user: account } });
  });
  await page.route("**/api/chat", async (route) => {
    const created = await page.evaluate(() => localStorage.getItem("fixture-messages") !== null);
    await route.fulfill({ json: { chats: created ? [{ _id: chatId, title }] : [] } });
  });
  await page.route(`**/api/chat/${chatId}/messages`, async (route) => {
    const messages = await page.evaluate(() => JSON.parse(localStorage.getItem("fixture-messages") ?? "[]"));
    await route.fulfill({ json: { messages } });
  });

  await page.addInitScript(({ chatId, title }) => {
    const fetchNormally = window.fetch.bind(window);
    const requests = [];
    const stored = () => JSON.parse(localStorage.getItem("fixture-messages") ?? "[]");
    const save = (message) => localStorage.setItem("fixture-messages", JSON.stringify([...stored(), message]));
    const encoder = new TextEncoder();
    const emit = (event) => window.chatFixture.stream.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
    window.chatFixture = {
      requests,
      failNext: false,
      emit,
      accept() {
        const userMessage = { id: `user-${requests.length}`, role: "user", content: requests.at(-1).message };
        save(userMessage);
        emit({ type: "start", chatId, title, userMessage });
      },
      finish({ content, citations = [] }) {
        const aiMessage = { id: `ai-${requests.length}`, chat: chatId, content, role: "ai", citations, hasCitations: citations.length > 0, parts: [{ type: "text", text: content }] };
        save(aiMessage);
        emit({ type: "done", aiMessage, citations, hasCitations: aiMessage.hasCitations, parts: aiMessage.parts });
        this.stream.close();
      },
    };
    window.fetch = async (url, options) => {
      if (!String(url).endsWith("/api/chat/message")) return fetchNormally(url, options);
      requests.push(JSON.parse(options.body));
      if (window.chatFixture.failNext) {
        window.chatFixture.failNext = false;
        return new Response(JSON.stringify({ message: "Service unavailable" }), { status: 503 });
      }
      return new Response(new ReadableStream({ start(controller) { window.chatFixture.stream = controller; } }));
    };
  }, { chatId, title });
}

const prompt = (page) => page.getByRole("textbox", { name: "Write your research prompt" });
const status = (page) => page.getByRole("form", { name: "Ask a question" }).locator("..", { has: page.getByRole("status") }).getByRole("status");
const checkAxe = async (page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, selectors: nodes.map(({ target }) => target) }))).toEqual([]);
};

test("sign in, edit a suggestion, send a follow-up, and reopen evidence after reload", async ({ page }) => {
  await installFixture(page, false);
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill("test-account-password");
  await page.getByRole("button", { name: "Continue to your workspace" }).click();

  const welcomeSuggestion = page.getByRole("button", { name: /verify a claim about a recent climate record/ });
  await welcomeSuggestion.click();
  await expect(prompt(page)).toBeFocused();
  await expect(prompt(page)).toHaveValue(/recent climate record/);
  await expect.poll(() => page.evaluate(() => window.chatFixture.requests.length)).toBe(0);
  await prompt(page).fill("Edited first question");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(status(page)).toHaveText("Sending question…");
  await page.evaluate(() => window.chatFixture.accept());
  await expect(status(page)).toHaveText("Preparing answer…");
  await expect(page.getByText("Edited first question", { exact: true })).toHaveCount(1);
  await page.evaluate(() => window.chatFixture.emit({ type: "text-delta", delta: "A search-free answer." }));
  await expect(status(page)).toHaveText("Writing answer…");
  await page.evaluate((answer) => window.chatFixture.finish(answer), plain);
  await expect(page.getByText(plain.content)).toBeVisible();

  await prompt(page).fill("Find the documented limit");
  await prompt(page).press("Enter");
  await expect(status(page)).toHaveText("Sending question…");
  await page.evaluate(() => {
    window.chatFixture.accept();
    window.chatFixture.emit({ type: "tool-call-start", toolName: "internetSearch", toolCallId: "search" });
  });
  await expect(status(page)).toHaveText("Searching the web…");
  await expect(page.getByText("Find the documented limit", { exact: true })).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.chatFixture.requests.at(-1).chat)).toBe(chatId);
  await page.evaluate((answer) => window.chatFixture.finish(answer), cited);

  const first = page.getByRole("button", { name: "Evidence 1, passage 1 from Sample plan" });
  const second = page.getByRole("button", { name: "Evidence 1, passage 2 from Sample plan" });
  await expect(first).toBeVisible();
  await expect(second).toBeVisible();
  await first.focus();
  await first.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Sample plan" });
  await expect(dialog.getByText("Includes 1,000 requests per month.")).toBeVisible();
  await checkAxe(page);
  await page.keyboard.press("Escape");
  await expect(first).toBeFocused();

  await page.reload();
  await page.getByText(title, { exact: true }).first().click();
  await expect(page.getByText("Edited first question", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Find the documented limit", { exact: true })).toHaveCount(1);
  await second.click();
  await expect(dialog.getByText("The included requests reset each month.")).toBeVisible();
});

test("preserves editable drafts on failure, and accepts the character boundary without sending during IME composition", async ({ page }) => {
  await installFixture(page);
  await page.goto("/");
  const input = prompt(page);
  await input.fill("Draft to keep");
  await page.getByRole("button", { name: "Prompt suggestions" }).click();
  await page.keyboard.press("Escape");
  await expect(input).toHaveValue("Draft to keep");
  await input.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect.poll(() => page.evaluate(() => window.chatFixture.requests.length)).toBe(0);

  await input.fill("x".repeat(4001));
  await expect(page.getByText("Shorten your question by 1 character before sending.")).toBeVisible();
  await expect(input).toHaveValue("x".repeat(4001));
  await expect(page.getByRole("button", { name: "Send message" })).toBeDisabled();

  await page.evaluate(() => { window.chatFixture.failNext = true; });
  await input.fill("x".repeat(4000));
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(input).toHaveValue("x".repeat(4000));
  await input.fill("🛰️".repeat(4000));
  await expect(page.getByRole("button", { name: "Send message" })).toBeEnabled();
  await expect(page.getByText("0 characters remaining")).toBeVisible();
  await input.press("Enter");
  await expect(status(page)).toHaveText("Sending question…");
  await page.evaluate(() => window.chatFixture.accept());
  await expect(input).toHaveValue("");
  await page.evaluate((answer) => window.chatFixture.finish(answer), plain);
});

test("reports empty search and reloads accepted history after a disconnect", async ({ page }) => {
  await installFixture(page);
  await page.goto("/");
  await prompt(page).fill("Check a source");
  await prompt(page).press("Enter");
  await expect(status(page)).toHaveText("Sending question…");
  await page.evaluate(() => {
    window.chatFixture.accept();
    window.chatFixture.emit({ type: "tool-call-start", toolName: "internetSearch", toolCallId: "search" });
  });
  await expect(status(page)).toHaveText("Searching the web…");
  await page.evaluate(() => window.chatFixture.emit({ type: "tool-call-result", toolName: "internetSearch", toolCallId: "search", result: "[]" }));
  await expect(status(page)).toHaveText("No sources returned.");
  await page.evaluate(() => window.chatFixture.stream.close());
  await expect(page.getByRole("alert")).toContainText("Answer interrupted");
  await expect(page.getByRole("button", { name: "Retry" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reopen conversation" }).click();
  await expect(page.getByText("Check a source", { exact: true })).toHaveCount(1);
});

test("offers a public evidence example and restores focus when it closes", async ({ page }) => {
  await installFixture(page, false);
  await page.goto("/");
  const example = page.getByRole("button", { name: "Inspect an example" });
  await expect(example).toBeVisible();
  await checkAxe(page);
  await example.press("Enter");
  const dialog = page.getByRole("dialog", { name: "NASA Earth facts" });
  await expect(dialog.getByRole("link", { name: "Open original" })).toHaveAttribute("href", "https://science.nasa.gov/earth/facts/");
  await page.keyboard.press("Escape");
  await expect(example).toBeFocused();
  await page.getByRole("button", { name: /^Switch to (light|dark) theme$/ }).click();
  await checkAxe(page);
});

test("lets a new visitor start registration and resend verification", async ({ page }) => {
  await installFixture(page, false);
  let resentTo;
  await page.route("**/api/auth/register", (route) => route.fulfill({ status: 201, json: { success: true, verified: false } }));
  await page.route("**/api/auth/resend-verification", (route) => {
    resentTo = route.request().postDataJSON().email;
    return route.fulfill({ json: { success: true } });
  });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ask a question. Check the evidence." })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("link", { name: "Start researching" }).click();
  await page.getByLabel("Username", { exact: true }).fill("researcher");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill("test-account-password");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByText(account.email)).toBeVisible();
  await page.getByRole("button", { name: "Resend verification email" }).click();
  await expect(page.getByRole("status")).toHaveText("Check your inbox for a new verification link.");
  expect(resentTo).toBe(account.email);
});

test("keeps the composer in view at narrow widths and opens history as a modal", async ({ page }) => {
  await installFixture(page);
  await page.setViewportSize({ width: 390, height: 680 });
  await page.goto("/");
  const history = page.getByRole("button", { name: "History", exact: true });
  await prompt(page).fill("A draft for later");
  await history.click();
  const drawer = page.getByRole("dialog", { name: "Research history" });
  await expect(drawer.getByRole("button", { name: "Close navigation" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(history).toBeFocused();
  await expect(prompt(page)).toHaveValue("A draft for later");
  for (const width of [320, 390, 760, 1440]) {
    await page.setViewportSize({ width, height: 680 });
    await expect(prompt(page)).toBeInViewport();
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(width);
  }
});

test("keeps the reader in place when a long answer finishes", async ({ page }) => {
  await installFixture(page);
  await page.setViewportSize({ width: 1000, height: 650 });
  await page.goto("/");
  await prompt(page).fill("Read a long answer");
  await prompt(page).press("Enter");
  await expect(status(page)).toHaveText("Sending question…");
  const paragraphs = Array.from({ length: 35 }, (_, index) => `Paragraph ${index + 1} about the result.`).join("\n\n");
  await page.evaluate((delta) => {
    window.chatFixture.accept();
    window.chatFixture.emit({ type: "text-delta", delta });
  }, paragraphs);
  await expect(page.getByText("Paragraph 35 about the result.")).toBeVisible();
  const transcript = page.locator(".research-scroll");
  await transcript.evaluate((node) => { node.scrollTop = 80; });
  const jump = page.getByRole("button", { name: "Jump to latest" });
  await expect(jump).toBeVisible();
  const before = await transcript.evaluate((node) => node.scrollTop);
  await page.evaluate((content) => window.chatFixture.finish({ content }), `${paragraphs}\n\nFinished answer.`);
  await expect(page.getByText("Finished answer.")).toBeVisible();
  expect(await transcript.evaluate((node) => node.scrollTop)).toBe(before);
  await jump.click();
  await expect(page.getByText("Finished answer.")).toBeInViewport();
});

test("confirms deletion, keeps a failed deletion visible, and lets the user retry", async ({ page }) => {
  await installFixture(page);
  let attempts = 0;
  await page.route(`**/api/chat/delete/${chatId}`, (route) => {
    attempts += 1;
    return route.fulfill(attempts === 1 ? { status: 503, json: {} } : { json: { success: true } });
  });
  await page.goto("/");
  await prompt(page).fill("A conversation to delete");
  await prompt(page).press("Enter");
  await expect(status(page)).toHaveText("Sending question…");
  await page.evaluate((answer) => {
    window.chatFixture.accept();
    window.chatFixture.finish(answer);
  }, plain);

  const remove = page.getByRole("button", { name: `Delete ${title}` });
  await remove.click();
  const dialog = page.getByRole("dialog", { name: "Delete conversation?" });
  await expect(dialog.getByText(`Delete “${title}” from your research history?`)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(remove).toBeFocused();
  expect(attempts).toBe(0);
  await remove.click();
  await dialog.getByRole("button", { name: "Delete conversation" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Could not delete");
  await checkAxe(page);
  await dialog.getByRole("button", { name: "Delete conversation" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(status(page)).toHaveText("Conversation deleted.");
  await expect(remove).toHaveCount(0);
  expect(attempts).toBe(2);
});
