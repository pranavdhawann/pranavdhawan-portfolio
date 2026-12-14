const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const fs = require('node:fs');
const path = require('node:path');
const { readConfiguredHeaders, startStaticServer } = require('./helpers/static-server.cjs');

const rootDir = path.join(__dirname, '..', 'public');
if (!fs.existsSync(path.join(rootDir, 'index.html'))) {
  throw new Error('public/index.html missing — run `npm run build` before testing.');
}
let server;
let pageUrl;

test.beforeAll(async () => {
  ({ server, url: pageUrl } = await startStaticServer(rootDir, readConfiguredHeaders(rootDir)));
});

test.afterAll(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function openChat(page) {
  await page.goto(pageUrl);
  await page.locator('#chatInput').focus();
  await expect(page.locator('#chatPanel')).toBeVisible();
}

test('focusing the pill opens the panel and Escape closes it', async ({ page }) => {
  await page.goto(pageUrl);
  const pill = page.locator('#chatForm');
  const input = page.locator('#chatInput');
  const panel = page.locator('#chatPanel');
  await expect(pill).toBeVisible();
  await expect(panel).toBeHidden();

  await input.focus();
  await expect(panel).toBeVisible();
  await expect(input).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Send question' })).toBeFocused();
  await page.keyboard.press('Tab');
  if (await panel.evaluate((el) => el === document.activeElement)) {
    await page.keyboard.press('Tab');
  }
  await expect(page.getByRole('button', { name: 'Close chat' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(input).toBeFocused();

  await input.click();
  await expect(panel).toBeVisible();
});

test('clicking outside the panel closes it', async ({ page }) => {
  await openChat(page);
  await page.mouse.click(40, 200);
  await expect(page.locator('#chatPanel')).toBeHidden();
});

test('close button closes the panel and it stays closed', async ({ page }) => {
  await openChat(page);
  await page.locator('#chatClose').click();
  await page.waitForTimeout(300);
  await expect(page.locator('#chatPanel')).toBeHidden();
});

test('clicking into the pill right after an outside-click close reopens the panel', async ({ page }) => {
  await openChat(page);
  await page.mouse.click(40, 200);
  await expect(page.locator('#chatPanel')).toBeHidden();
  await page.locator('#chatForm').click();
  await expect(page.locator('#chatPanel')).toBeVisible();
});

test('typing a question and pressing Enter renders the stubbed answer', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', async (route) => {
    expect(route.request().postDataJSON().question).toBe('Who are you?');
    await route.fulfill({ json: { answer: 'I am Pranav.' } });
  });

  await openChat(page);
  await page.locator('#chatInput').fill('Who are you?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.chat-message--user')).toHaveText('Who are you?');
  await expect(page.locator('.chat-message--bot').last()).toHaveText('I am Pranav.');
});

test('a follow-up sends only the current question and previous topic', async ({ page }) => {
  const requests = [];
  await page.route('**/.netlify/functions/ask', (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { answer: 'My ACS internship.', sources: [{ id: 'role-acs', label: 'ACS internship' }] } });
  });
  await openChat(page);
  for (const question of ['Tell me about ACS', 'What did you build there?']) {
    await page.locator('#chatInput').fill(question);
    await page.keyboard.press('Enter');
    await expect(page.locator('.chat-send')).toBeEnabled();
  }
  expect(requests).toEqual([
    { question: 'Tell me about ACS' },
    { question: 'What did you build there?', previousTopic: 'role-acs' }
  ]);
});

test('dark-mode bot and typing messages use white text', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ json: { answer: 'I am Pranav.' } });
  });

  await page.goto(pageUrl);
  await page.locator('#themeToggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('#chatInput').focus();
  await page.locator('#chatInput').fill('Who are you?');
  await page.keyboard.press('Enter');

  const textColors = await page.locator('.chat-message--bot, .chat-message--typing').evaluateAll((messages) =>
    messages.map((message) => getComputedStyle(message).color)
  );
  expect(textColors).toEqual(['rgb(255, 255, 255)', 'rgb(255, 255, 255)']);
  await expect(page.locator('.chat-message--user')).toHaveCSS('color', 'rgb(26, 26, 26)');
});

test('suggestion chip sends its question', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) =>
    route.fulfill({ json: { answer: 'I build AI agents at ACS.' } })
  );

  await openChat(page);
  await page.getByRole('button', { name: 'What did you build at ACS?' }).click();
  await expect(page.locator('.chat-message--bot').last()).toHaveText('I build AI agents at ACS.');
});

test('failed requests show the friendly error message', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) => route.abort());

  await openChat(page);
  await page.locator('#chatInput').fill('Hello?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.chat-message--bot').last()).toContainText('Something went wrong');
});

test('server-provided error messages are shown to the visitor', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) =>
    route.fulfill({ status: 502, json: { error: "I'm getting a lot of questions right now — give it a few seconds and ask again." } })
  );

  await openChat(page);
  await page.locator('#chatInput').fill('Busy?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.chat-message--bot').last()).toContainText('a lot of questions');
});

test('page with pill and open panel has no axe violations', async ({ page }) => {
  await openChat(page);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('mobile chat controls leave room for the back-to-top button', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  // Scrolling down tucks the floating buttons on phones; a small scroll up brings them back.
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    for (const top of [700, 600]) {
      window.scrollTo(0, top);
      window.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  });
  await expect(page.locator('#backToTop')).toBeVisible();

  await page.locator('#chatForm').click();
  await expect(page.locator('#chatPanel')).toBeVisible();
  await page.evaluate(() => Promise.all(
    ['#backToTop', '#chatForm', '#chatPanel']
      .flatMap((s) => document.querySelector(s).getAnimations())
      .map((a) => a.finished.catch(() => {}))
  ));

  const layout = await page.evaluate(() => {
    const rect = (selector) => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return {
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom
      };
    };
    const overlaps = (a, b) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

    const pill = rect('#chatForm');
    const panel = rect('#chatPanel');
    const backToTop = rect('#backToTop');

    return {
      pill,
      panel,
      backToTop,
      pillOverlapsBackToTop: overlaps(pill, backToTop),
      panelOverlapsPill: overlaps(panel, pill)
    };
  });

  expect(layout.pillOverlapsBackToTop).toBe(false);
  expect(layout.panelOverlapsPill).toBe(false);
  expect(layout.pill.bottom).toBeLessThanOrEqual(layout.backToTop.top - 8);
  expect(Math.abs(layout.backToTop.right - layout.pill.right)).toBeLessThanOrEqual(1);
});

test('chat suggestions remain reachable in a short landscape viewport', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 300 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openChat(page);
  const panel = page.locator('#chatPanel');
  await expect(panel.getByRole('link', { name: 'Privacy details' })).toHaveAttribute('href', 'privacy.html#ai-chat');

  const lastSuggestion = panel.getByRole('button', { name: "What's your tech stack?" });
  await lastSuggestion.focus();
  await expect(lastSuggestion).toBeInViewport();
  const boxes = await panel.evaluate((el) => ({
    panelTop: el.getBoundingClientRect().top,
    panelBottom: el.getBoundingClientRect().bottom,
    focusedBottom: document.activeElement.getBoundingClientRect().bottom,
  }));
  expect(boxes.panelTop).toBeGreaterThanOrEqual(0);
  expect(boxes.focusedBottom).toBeLessThanOrEqual(boxes.panelBottom);
});

test('floating chat controls stop above the footer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(pageUrl);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.scrollTop = document.documentElement.scrollHeight;
    document.body.scrollTop = document.body.scrollHeight;
  });
  await page.waitForFunction(() => window.scrollY > 0);
  await page.locator('#chatInput').focus();
  await expect(page.locator('#chatPanel')).toBeVisible();

  const layout = await page.evaluate(() => {
    const rect = (selector) => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return {
        top: box.top,
        bottom: box.bottom
      };
    };

    return {
      footer: rect('.footer'),
      pill: rect('#chatForm'),
      panel: rect('#chatPanel')
    };
  });

  expect(layout.pill.bottom).toBeLessThanOrEqual(layout.footer.top - 12);
  expect(layout.panel.bottom).toBeLessThanOrEqual(layout.pill.top - 12);
});

test('the send button reports the in-flight state and recovers', async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/.netlify/functions/ask', async (route) => {
    await held;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ answer: 'Done.' }),
    });
  });

  await openChat(page);
  const send = page.locator('.chat-send');
  await expect(send).toBeEnabled();

  await page.locator('#chatInput').fill('what do you do?');
  await page.locator('#chatInput').press('Enter');
  await expect(send).toBeDisabled();

  release();
  await expect(page.locator('.chat-message--bot').nth(1)).toHaveText('Done.');
  await expect(send).toBeEnabled();
});

test('cited page sections render as links that scroll to and mark the section', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) =>
    route.fulfill({ json: {
      answer: 'I built a PII detector.',
      sources: [
        { id: 'work-pii', label: 'PII detection project' },
        { id: 'not-on-page', label: 'Ghost' },
      ],
    } })
  );

  await openChat(page);
  await page.locator('#chatInput').fill('What did you build?');
  await page.keyboard.press('Enter');

  const bot = page.locator('.chat-message--bot').last();
  await expect(bot).toContainText('I built a PII detector.');
  const links = bot.locator('.chat-source');
  await expect(links).toHaveCount(1);
  await expect(links.first()).toHaveText('PII detection project');
  await expect(links.first()).toHaveAttribute('href', '#work-pii');

  await links.first().click();
  await expect(page.locator('#chatPanel')).not.toBeVisible();
  await expect(page.locator('#work-pii')).toHaveClass(/is-cited/);
  await expect(page.locator('#work-pii')).toBeFocused();
  await expect(page.locator('#work-pii')).toBeInViewport();
});

test('answers without sources render no source list', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) =>
    route.fulfill({ json: { answer: 'I am Pranav.', sources: [] } })
  );

  await openChat(page);
  await page.locator('#chatInput').fill('Who are you?');
  await page.keyboard.press('Enter');
  await expect(page.locator('.chat-message--bot').last()).toHaveText('I am Pranav.');
  await expect(page.locator('.chat-sources')).toHaveCount(0);
});

test('on phones the floating chat button tucks away on scroll down and returns on scroll up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl);
  const root = page.locator('html');
  const scroll = (y) => page.evaluate((top) => {
    document.documentElement.style.scrollBehavior = 'auto';
    window.scrollTo(0, top);
    window.dispatchEvent(new Event('scroll'));
  }, y);

  await scroll(1200);
  await expect(root).toHaveClass(/chat-tucked/);
  await expect(page.locator('#chatForm')).toBeHidden();
  await scroll(1000);
  await expect(root).not.toHaveClass(/chat-tucked/);
  await expect(page.locator('#chatForm')).toBeVisible();
});
