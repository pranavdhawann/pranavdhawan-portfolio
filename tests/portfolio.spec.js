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

async function openPortfolio(page) {
  await page.goto(pageUrl);
}

async function settleReveals(page) {
  await page.waitForFunction(() => !document.getAnimations().some((animation) => {
    const target = animation.effect?.target;
    return animation.playState === 'running'
      && target instanceof Element
      && target.closest('.fade-up');
  }));
}

async function expandTimeline(page) {
  await page.locator('#timelineToggle').click();
  await expect(page.locator('#timelineExtra')).toBeVisible();
}

test('distribution excludes obsolete content, screenshots and document links', () => {
  const files = fs.readdirSync(rootDir, { recursive: true })
    .filter(name => fs.statSync(path.join(rootDir, name)).isFile())
    .map(name => name.replaceAll(path.sep, '/'));
  const resume = 'Pranav_Dhawan_Resume.pdf';
  expect(files.filter(name => /\.(pdf|docx?|pptx?|zip)$/i.test(name))).toEqual([resume]);
  expect(fs.readFileSync(path.join(rootDir, resume)).equals(fs.readFileSync(path.join(rootDir, '..', resume)))).toBe(true);
  const excluded = /sidequest|stock[ -]?screen|autoreel|singularity|local-first-memory|98\.1%|sub-100\s*ms|published paper|pranavdhawan99/i;
  for (const name of files) {
    expect(name).not.toMatch(excluded);
    if (name.startsWith('images/')) {
      expect(name).toMatch(/^images\/(?:(?:portrait|photo|eye)\.(?:png|avif|webp)|og-card\.png)$/);
    }
    if (!/\.(html|xml|txt|js|css|svg)$/.test(name)) continue;
    const content = fs.readFileSync(path.join(rootDir, name), 'utf8');
    expect(content, name).not.toMatch(excluded);
    expect(content.replaceAll(resume, ''), name).not.toMatch(/\.(?:pdf|docx?|pptx?)\b/i);
    if (name.endsWith('.html')) {
      for (const [, raw] of content.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        expect(JSON.parse(raw)['@context']).toBe('https://schema.org');
      }
      if (name !== '404.html') expect(content).toMatch(/og-card\.png\?v=[a-f0-9]{12}/);
    }
  }
});

test('desktop page loads nav and renders skills graph', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openPortfolio(page);

  await expect(page).toHaveTitle(/Pranav Dhawan/);
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page.getByRole('link', { name: 'HOME' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'SKILLS' })).toBeVisible();
  await expect(page.locator('#skillsGraph .node')).toHaveCount(0);
  await page.locator('#skills').scrollIntoViewIfNeeded();
  await expect(page.locator('#skillsGraph')).toBeVisible();
  await expect(page.locator('#skillsGraph .node')).toHaveCount(20);
  await expect(page.locator('#skillsGraph .link')).not.toHaveCount(0);
});

test('test harness serves the page over HTTP with configured security headers', async ({ page }) => {
  expect(new URL(pageUrl).protocol).toBe('http:');

  const response = await page.goto(pageUrl);
  expect(response.headers()['content-security-policy']).toContain("script-src 'self'");
  expect(response.headers()['x-content-type-options']).toBe('nosniff');
});

test('every project card links to public code or a published write-up', async ({ page, request }) => {
  await openPortfolio(page);

  const expected = [
    ['Multimodal Techniques for Equity Forecasting', 'Forecasting code', 'https://github.com/pranavdhawann/spring-2026-group4'],
    ['Multimodal Techniques for Equity Forecasting', 'Forecasting write-up', 'blog/multimodal-finding.html'],
    ['PII Detection and Redaction', 'PII detection code', 'https://github.com/pranavdhawann/Final-Project-Group4'],
    ['PII Detection and Redaction', 'PII detection write-up', 'blog/pii-detection.html'],
    ['Legal Document Search with Extractive QA', 'Legal RAG write-up', 'blog/rag-hallucinations.html'],
  ];

  await expect(page.locator('.project-card')).toHaveCount(3);
  await expect(page.locator('#projects')).not.toContainText('Singularity');

  for (const [projectName, name, href] of expected) {
    const card = page.locator('.project-card').filter({ hasText: projectName });
    await expect(card.getByRole('link', { name })).toHaveAttribute('href', href);
    if (href.startsWith('blog/')) expect((await request.get(new URL(href, pageUrl).href)).ok()).toBe(true);
  }
});

test('featured results are backed by visible project descriptions', async ({ page }) => {
  await openPortfolio(page);
  const cards = page.locator('.project-card');
  await expect(cards.locator('.project-stat-to')).toHaveText(['96.98%', '<5s', '11']);
  await expect(cards.nth(0).locator('.project-content')).toContainText('9,571');
  await expect(cards.nth(1).locator('.project-content')).toContainText('under 5 seconds');
  await expect(cards.nth(2).locator('.project-content')).toContainText('11-model');
});

test('professional experience reflects updated role history', async ({ page }) => {
  await openPortfolio(page);

  const experience = page.locator('#experience');
  const firstTimelineItem = experience.locator('.timeline-item').first();

  await expect(firstTimelineItem.getByText('December 2026 - Present')).toBeVisible();
  await expect(firstTimelineItem.locator('time')).toHaveAttribute('datetime', '2026-12-07');
  await expect(firstTimelineItem.getByRole('heading', { name: 'AI Solutions Engineer' })).toBeVisible();
  await expect(firstTimelineItem.getByRole('heading', { name: 'Etnyre International, Ltd. | Naperville, IL' })).toBeVisible();
  await expect(firstTimelineItem.locator('.current-badge')).toBeVisible();
  await expect(experience.getByText(/SideQuest/)).toHaveCount(0);

  const siva = experience.locator('.timeline-item').nth(1);
  await expect(siva.getByRole('heading', { name: 'Independent Contractor - AI' })).toBeVisible();
  await expect(siva.getByText('Siva Info LLC | New York, NY')).toBeVisible();
  await expect(siva.getByText(/document change-detection tooling/)).toBeVisible();

  const acs = experience.locator('.timeline-item').nth(2);
  await expect(acs.getByText('May 2026 - December 2026')).toBeVisible();
  await expect(acs.locator('time')).toHaveAttribute('datetime', '2026-12-04');
  await expect(acs.locator('.current-badge')).toHaveCount(0);
  await expect(acs.getByRole('heading', { name: 'AI Workplace Engineer Intern' })).toBeVisible();
  await expect(acs.getByText('American Chemical Society | Washington, DC')).toBeVisible();
  await expect(acs.getByText(/245 of 350 monthly tickets/)).toBeVisible();
  await expect(acs.getByText(/onboarding and offboarding agent/)).toBeVisible();
  await expect(acs.getByText(/when my internship ended/)).toBeVisible();

  await expect(experience.locator('.timeline-item:visible')).toHaveCount(3);
  await expect(experience.locator('#role-lumina')).toBeHidden();
  await expect(page.locator('#timelineExtra')).toBeHidden();
  await expect(experience.getByText(/32% to 99%/)).toBeVisible();
  await expect(experience.locator('.tech-tag', { hasText: 'Pipeline Automation' })).toBeVisible();

  await expandTimeline(page);

  await expect(experience.getByRole('heading', { name: 'Machine Learning Engineer' })).toBeVisible();
  await expect(experience.getByText(/YOLOv8 document intelligence pipeline/)).toBeVisible();
  await expect(experience.getByText(/hybrid RAG system/)).toBeVisible();
  await expect(experience.getByText(/reducing inference latency by approximately 0\.3 seconds per page/)).toBeVisible();
  await expect(experience.getByText(/AWS SageMaker deployment/)).toBeVisible();

  await expect(experience.getByText('HCLTech | Noida, India')).toBeVisible();
  await expect(experience.getByText(/500\+ employees/)).toBeVisible();

  await expect(experience.getByText('EY | Gurugram, India')).toBeVisible();
  await expect(experience.getByText(/Automated ETL workflows across five data sources/)).toBeVisible();
  await expect(experience.locator('#role-hcl')).toContainText('12+ behavioral and productivity KPIs');
  await expect(acs).toContainText('Copilot Studio pilot');
  await expect(siva).toContainText('Recorded runtimes');

  await expect(experience.getByText(/Learnovate/i)).toHaveCount(0);
  await expect(experience.getByText(/Education 4/i)).toHaveCount(0);
});

test('portfolio copy uses workplace engineer consistently', async ({ page }) => {
  await openPortfolio(page);

  const metaDescription = page.locator('meta[name="description"]');
  await expect(metaDescription).toHaveAttribute('content', /AI Solutions Engineer at Etnyre/);
  await expect(page.getByText('AI Workplace Engineer Intern')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('AI Workforce Engineer');
});

test('hero and about copy reflect current positioning', async ({ page }) => {
  await openPortfolio(page);

  await expect(page.locator('.hero-title')).toHaveText(/Hi, I'm\s+Pranav Dhawan/);
  await expect(page.locator('.hero-description')).toHaveText(/AI Solutions Engineer at Etnyre International\.\s*MS Data Science from George Washington University\./);
  await expect(page.locator('.hero-description')).not.toContainText('SideQuest');
  await expect(page.locator('.hero-buttons a')).toHaveText(['View My Work', 'Get In Touch', 'Resume']);
  await expect(page.locator('.hero-buttons a').nth(2)).toHaveAttribute('href', 'Pranav_Dhawan_Resume.pdf');
  await expect(page.locator('#about .about-text p')).toHaveText([
    /AI Engineer focused on building reliable, production-grade AI systems/,
    /Experienced in designing, developing, and deploying end-to-end AI solutions/,
    /Always open to connecting.*Feel free to reach out\./,
  ]);
  await expect(page.locator('#writing h2')).toHaveText('BLOG');
  await expect(page.locator('.skills-graph-wrapper + .skills-list summary')).toHaveText('Browse skills by category');
  await expect(page.locator('body')).not.toContainText(/SideQuest|Stock Screen|AutoReel|Singularity/i);
  const contact = page.locator('#contact');
  await expect(contact.getByRole('link', { name: 'Email Me' })).toHaveAttribute('href', 'mailto:dhawanpranav02@gmail.com');
  await expect(contact).not.toContainText('dhawanpranav02@gmail.com');
  await expect(contact.getByRole('button', { name: 'Copy' })).toHaveCount(0);
});

test('project evidence distinguishes individual evaluation and team results', async ({ page }) => {
  await openPortfolio(page);
  const projects = page.locator('#projects');
  await expect(projects).toContainText('96.98%');
  await expect(projects).toContainText('97.32%');
  await expect(projects).not.toContainText(/98\.1%|54 entity|sub-100|published paper/i);
  await expect(projects.locator('a[href*=".pdf"]')).toHaveCount(0);
});

test('education sections include academic project and paper highlights', async ({ page }) => {
  await openPortfolio(page);
  await expandTimeline(page);

  await expect(page.getByText(/Co-authored a team capstone/)).toBeVisible();
  await expect(page.getByText('GPA: 8.51/10.0')).toBeVisible();
  await expect(page.getByText(/U\.S\. government health, CBP\.gov, and WMATA datasets/)).toBeVisible();
  await expect(page.getByText(/comparative analysis paper on transformer models versus LSTM/)).toBeVisible();
  await expect(page.getByText(/sentiment classification across the X platform/)).toBeVisible();
});

test('coursework sections use the same top spacing as technology sections', async ({ page }) => {
  await openPortfolio(page);

  const spacing = await page.evaluate(() => {
    const coursework = document.querySelector('.coursework');
    const techStack = document.querySelector('.tech-stack');

    return {
      coursework: window.getComputedStyle(coursework).marginTop,
      techStack: window.getComputedStyle(techStack).marginTop
    };
  });

  expect(spacing.coursework).toBe(spacing.techStack);
});

test('coursework tags follow the same visual style as technology tags', async ({ page }) => {
  await openPortfolio(page);

  const tagStyles = await page.evaluate(() => {
    const coursework = document.querySelector('.course-tag');
    const tech = document.querySelector('.tech-tag');
    const properties = ['backgroundColor', 'color', 'fontSize', 'fontWeight', 'paddingTop', 'paddingRight', 'borderTopWidth'];

    return Object.fromEntries(
      properties.map((property) => [
        property,
        {
          coursework: window.getComputedStyle(coursework)[property],
          tech: window.getComputedStyle(tech)[property]
        }
      ])
    );
  });

  for (const { coursework, tech } of Object.values(tagStyles)) {
    expect(coursework).toBe(tech);
  }
});

test('contact actions sit a balanced distance beneath the get in touch heading', async ({ page }) => {
  await openPortfolio(page);

  const gap = await page.evaluate(() => {
    const title = document.querySelector('#contact .section-title').getBoundingClientRect();
    const action = document.querySelector('#contact .resume-btn').getBoundingClientRect();
    return action.top - title.bottom;
  });

  expect(gap).toBeGreaterThanOrEqual(45);
  expect(gap).toBeLessThanOrEqual(130);
});

test('mobile hamburger menu toggles expanded state', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPortfolio(page);

  const toggle = page.getByRole('button', { name: 'Toggle navigation menu' });
  const menu = page.locator('#navMenu');

  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).not.toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(menu).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).not.toBeVisible();

  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(menu.getByRole('link', { name: 'Home' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link', { name: 'About' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(menu).toBeHidden();
});

for (const [width, height] of [[320, 812], [375, 812], [390, 812], [568, 320], [667, 300], [1025, 768]]) {
  test(`hero and nav fit at ${width} × ${height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height });
    await openPortfolio(page);

    for (const selector of ['.hero-container', '.hero-content', '.hero-title', '.hero-image', '.avatar-wrapper', '#themeToggle']) {
      const { left, right } = await page.locator(selector).evaluate((el) => el.getBoundingClientRect().toJSON());
      expect(left, `${selector} clips at the left edge`).toBeGreaterThanOrEqual(0);
      expect(right, `${selector} clips at the right edge`).toBeLessThanOrEqual(width);
    }
  });
}

test('the mobile drawer scrolls to its last item in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 300 });
  await openPortfolio(page);
  await page.getByRole('button', { name: 'Toggle navigation menu' }).click();
  const menu = page.locator('#navMenu');
  await expect(menu).toBeVisible();
  const bottom = await menu.evaluate((el) => el.getBoundingClientRect().bottom);
  expect(bottom).toBeLessThanOrEqual(300);
  await menu.getByRole('link', { name: 'Blog' }).focus();
  await expect(menu.getByRole('link', { name: 'Blog' })).toBeInViewport();
});

test('project links reflow inside their cards at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await openPortfolio(page);
  const linksFit = await page.locator('.project-links .project-link').evaluateAll((links) =>
    links.every((link) => {
      const row = link.parentElement.getBoundingClientRect();
      const box = link.getBoundingClientRect();
      return box.left >= row.left && box.right <= row.right + 1;
    })
  );
  expect(linksFit).toBe(true);
});

test('portfolio presents the verified career and education facts', async ({ page }) => {
  await openPortfolio(page);

  const experience = page.locator('#experience');
  await expect(experience.getByRole('heading', { name: 'Independent Contractor - AI' })).toBeVisible();
  await expect(experience.getByText('AI Workplace Engineer Intern')).toBeVisible();

  await expandTimeline(page);

  await expect(experience.getByText('Lumina Datamatics | Chennai, India')).toBeVisible();
  await expect(experience.getByText('May 2020 - May 2024')).toBeVisible();
  await expect(experience.getByText('GPA: 8.51/10.0')).toBeVisible();
  await expect(experience.getByText(/co-authored a team capstone/i)).toBeVisible();
});

test('timeline toggle keeps the same label after a full open-close cycle', async ({ page }) => {
  await openPortfolio(page);
  const toggle = page.locator('#timelineToggle');
  await toggle.click();
  await expect(toggle).toHaveAccessibleName('Hide earlier roles & education');
  await toggle.click();
  await expect(toggle).toHaveAccessibleName('Show earlier roles & education');
});

test('page has a skip link and hides eye pupils after an avatar load failure', async ({ page }) => {
  await openPortfolio(page);
  await expect(page.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main-content');
  await expect(page.locator('.avatar-wrapper picture').first().locator('source[type="image/avif"]')).toHaveAttribute('srcset', 'images/photo.avif');
  await expect(page.locator('.avatar-wrapper picture').first().locator('source[type="image/webp"]')).toHaveAttribute('srcset', 'images/photo.webp');
  await expect(page.locator('.avatar-wrapper picture').nth(1).locator('source[type="image/avif"]')).toHaveAttribute('srcset', 'images/eye.avif');
  await expect(page.locator('.avatar-wrapper picture').nth(1).locator('source[type="image/webp"]')).toHaveAttribute('srcset', 'images/eye.webp');
  await page.locator('#avatarImg').dispatchEvent('error');
  await expect(page.locator('.eye-pupil')).toHaveCount(2);
  for (const pupil of await page.locator('.eye-pupil').all()) {
    await expect(pupil).toBeHidden();
  }
  await expect(page.locator('.avatar-static')).toHaveCSS('opacity', '1');
});

test('the skip link moves keyboard focus into main', async ({ page }) => {
  await openPortfolio(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('nav clicks record the section in the URL so Back returns', async ({ page }) => {
  await openPortfolio(page);
  await page.locator('.nav-menu a[href="#projects"]').click();
  await expect(page).toHaveURL(/#projects$/);
  await page.goBack();
  await expect(page).not.toHaveURL(/#projects$/);
});

test('active navigation follows the section under the fixed navbar', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPortfolio(page);
  await expandTimeline(page);

  await page.locator('#projects').evaluate((section) => {
    window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 240);
  });
  await expect(page.locator('.nav-link[href="#experience"]')).toHaveAttribute('aria-current', 'location');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.nav-link[href="#contact"]')).toHaveAttribute('aria-current', 'location');
});

test('back to top returns keyboard focus to the hero', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPortfolio(page);
  await page.evaluate(() => window.scrollTo(0, 800));
  const backToTop = page.getByRole('button', { name: 'Back to top' });
  await expect(backToTop).toBeVisible();
  await backToTop.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#home')).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('mobile hero keeps the page gutter', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openPortfolio(page);
  const padding = await page.locator('.hero-container').evaluate((el) => getComputedStyle(el).paddingLeft);
  expect(parseFloat(padding)).toBeGreaterThanOrEqual(16);
});

test('yellow-filled states use dark text in dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openPortfolio(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toHaveCSS('color', 'rgb(26, 26, 26)');

  const summary = page.locator('.client-work-summary');
  await summary.hover();
  await expect(summary).toHaveCSS('color', 'rgb(26, 26, 26)');
  await expect(summary.locator('.client-work-count')).toHaveCSS('color', 'rgb(26, 26, 26)');
});

test('reduced motion suppresses cursor-following effects', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await openPortfolio(page);

  await page.mouse.move(150, 120);
  const transforms = await page.locator('.hero-title, .eye-pupil').evaluateAll(async (elements) => {
    await new Promise(requestAnimationFrame);
    return elements.map((element) => element.style.transform);
  });
  expect(transforms).toEqual(['', '', '']);
});

test('every nav target exists and each section is reachable from the nav', async ({ page }) => {
  await openPortfolio(page);
  const hrefs = await page.locator('.nav-menu .nav-link').evaluateAll(
    (links) => links.map((a) => a.getAttribute('href'))
  );
  expect(hrefs).not.toContain('#client-work');
  expect(hrefs.indexOf('#experience')).toBeLessThan(hrefs.indexOf('#projects'));

  for (const href of hrefs.filter((h) => h.startsWith('#'))) {
    await expect(page.locator(href)).toHaveCount(1);
  }

  const sectionOrder = await page.evaluate(() =>
    ['#experience', '#projects'].map((id) => document.querySelector(id).getBoundingClientRect().top)
  );
  expect(sectionOrder[0]).toBeLessThan(sectionOrder[1]);
});

test('portfolio presents client work collapsed inside featured projects and links to its privacy notice', async ({ page }) => {
  await openPortfolio(page);
  const projects = page.locator('#projects');
  const disclosure = projects.locator('.client-work-details');
  await expect(disclosure).not.toHaveAttribute('open', '');
  await expect(disclosure.locator('.client-card').first()).toBeHidden();
  await disclosure.locator('summary').click();
  await expect(disclosure).toHaveAttribute('open', '');
  await expect(projects.getByText('Client work', { exact: false }).first()).toBeVisible();
  await expect(projects.getByRole('link', { name: 'Visit Aevantis Aerospace' })).toHaveAttribute('href', 'https://aevantisaerospace.com/');
  await expect(projects.getByRole('link', { name: 'Visit Admiles Media' })).toHaveAttribute('href', 'https://admiles.in/');
  await expect(page.locator('.client-card', { hasText: 'Aevantis Aerospace' })).toContainText('AEROSPACE');
  await expect(page.getByRole('link', { name: 'Privacy', exact: true })).toHaveAttribute('href', 'privacy.html');
});

for (const theme of ['light', 'dark']) {
  test(`privacy notice has no axe accessibility violations in ${theme} mode`, async ({ page }) => {
    await page.goto(`${pageUrl}privacy.html`);
    if (theme === 'dark') {
      await page.locator('#themeToggle').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    }

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test('decorative animations do not loop indefinitely', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await openPortfolio(page);

  const looping = await page.evaluate(() =>
    document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations === Infinity).length
  );
  expect(looping).toBe(0);
});

test('skills graph nodes are keyboard accessible', async ({ page }) => {
  await openPortfolio(page);
  await page.locator('#skills').scrollIntoViewIfNeeded();

  const pythonNode = page.locator('#skillsGraph .node[data-id="python"]');
  await expect(pythonNode).toHaveAttribute('tabindex', '0');
  await expect(pythonNode).toHaveAttribute('role', 'button');

  await pythonNode.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#skillsGraph .link.active')).not.toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(page.locator('#skillsGraph .link.active')).toHaveCount(0);
});

test('self-hosts fonts without requesting Google Fonts', async ({ page }) => {
  await openPortfolio(page);

  await expect(page.locator('link[href*="fonts.googleapis.com"], link[href*="fonts.gstatic.com"]')).toHaveCount(0);
  const css = await (await page.request.get(`${pageUrl}styles.css`)).text();
  expect(css).toContain('@font-face');
  for (const name of ['dm-sans', 'space-grotesk']) {
    const href = await page.locator(`link[as="font"][href*="${name}"]`).getAttribute('href');
    expect(href).toMatch(/-variable\.[a-f0-9]{12}\.woff2$/);
    expect(css).toContain(href);
    expect((await page.request.get(new URL(href, pageUrl).href)).ok()).toBe(true);
  }
});

test('coalesces hero title pointer writes into an animation frame', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openPortfolio(page);

  const result = await page.locator('.hero-title').evaluate(async (title) => {
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 150, clientY: 120 }));
    document.dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 240 }));
    const beforeFrame = title.style.transform;
    await new Promise(requestAnimationFrame);
    return { beforeFrame, afterFrame: title.style.transform };
  });

  expect(result.beforeFrame).toBe('');
  expect(result.afterFrame).not.toBe('');
});

test('page has no axe accessibility violations', async ({ page }) => {
  await openPortfolio(page);
  await settleReveals(page);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('page has no axe accessibility violations in dark mode', async ({ page }) => {
  await openPortfolio(page);
  await page.locator('#themeToggle').click();
  const paletteTransitions = await page.locator('.hero-content .btn-secondary').evaluateAll((buttons) =>
    buttons.flatMap((button) => button.getAnimations())
      .filter((animation) => ['color', 'background-color'].includes(animation.transitionProperty)).length
  );
  expect(paletteTransitions).toBe(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await settleReveals(page);

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('font awesome stylesheet is not loaded', async ({ page }) => {
  await openPortfolio(page);

  await expect(page.locator('link[href*="font-awesome"]')).toHaveCount(0);
});

test('timeline dates all use the same full-month format', async ({ page }) => {
  await openPortfolio(page);

  const month = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
  const datePattern = new RegExp(`^${month} \\d{4} - (?:${month} \\d{4}|Present)$`);

  const dates = await page.locator('.timeline-date').allTextContents();
  expect(dates.length).toBeGreaterThan(0);
  for (const date of dates) {
    expect(date.trim()).toMatch(datePattern);
  }
});

test('footer is a contentinfo landmark outside main', async ({ page }) => {
  await openPortfolio(page);

  await expect(page.getByRole('contentinfo')).toBeVisible();
  await expect(page.locator('main footer')).toHaveCount(0);
});

test('structured data describes the site owner as a Person', async ({ page }) => {
  await openPortfolio(page);

  const json = await page.locator('script[type="application/ld+json"]').first().textContent();
  const data = JSON.parse(json);
  expect(data['@type']).toBe('Person');
  expect(data.name).toBe('Pranav Dhawan');
  expect(data.image).toBe('https://pranavdhawan.com/images/portrait.png');
  expect(fs.existsSync(path.join(rootDir, 'images', 'portrait.png'))).toBe(true);
  expect(data.sameAs).toContain('https://github.com/pranavdhawann');
});

test('structured data links the site, profile page and person by @id', async ({ page }) => {
  await openPortfolio(page);

  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const [person, site] = blocks.map((block) => JSON.parse(block));
  expect(person['@id']).toBe('https://pranavdhawan.com/#person');
  const profile = site['@graph'].find((node) => node['@type'] === 'ProfilePage');
  expect(profile.mainEntity['@id']).toBe(person['@id']);
});

test('the favicon is a crawlable file, not a data URI', async ({ page, request }) => {
  await openPortfolio(page);

  const href = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(href).toBe('favicon.svg');
  const response = await request.get(new URL(href, page.url()).href);
  expect(response.ok()).toBe(true);
});

test('hash navigation clears the fixed navbar via scroll padding', async ({ page }) => {
  await openPortfolio(page);

  const scrollPaddingTop = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollPaddingTop
  );
  expect(scrollPaddingTop).toBe('80px');
});

test('github and linkedin icons use brand paths instead of text placeholders', async ({ page }) => {
  await openPortfolio(page);

  await expect(page.locator('symbol#icon-github text')).toHaveCount(0);
  await expect(page.locator('symbol#icon-linkedin text')).toHaveCount(0);
  await expect(page.locator('symbol#icon-github path')).not.toHaveCount(0);
  await expect(page.locator('symbol#icon-linkedin path')).not.toHaveCount(0);
});

test('avatar pupils keep the eye image aspect ratio', async ({ page }) => {
  await openPortfolio(page);

  const pupils = page.locator('.eye-pupil');
  await expect(pupils).toHaveCount(2);

  const measured = await pupils.evaluateAll((els) =>
    els.map((el) => ({
      rendered: el.getBoundingClientRect().width / el.getBoundingClientRect().height,
      intrinsic: el.naturalWidth / el.naturalHeight,
    }))
  );

  for (const { rendered, intrinsic } of measured) {
    expect(intrinsic).toBeGreaterThan(0);
    expect(Math.abs(rendered - intrinsic)).toBeLessThan(0.02);
  }
});

for (const pagePath of ['', 'privacy.html', '404.html', 'blog/', 'blog/pii-detection.html', 'blog/multimodal-finding.html', 'blog/rag-hallucinations.html']) {
  test(`/${pagePath} loads with no console errors, page errors, or CSP violations`, async ({ page }) => {
    const problems = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
    await page.route('**/gc.zgo.at/**', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    await page.addInitScript(() => {
      window.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`);
      });
    });

    await page.goto(`${pageUrl}${pagePath}`);
    await page.waitForLoadState('load');

    expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test('eye pupils stay hidden until the script has positioned them', async ({ page }) => {
  await openPortfolio(page);
  await expect(page.locator('#avatarWrapper')).toHaveClass(/eyes-ready/);
  await expect(page.locator('#eyeLeft')).toBeVisible();
});

test('the mobile launcher leaves all hero actions clear', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [320, 360, 375, 390, 480]) {
    await page.setViewportSize({ width, height: 844 });
    await openPortfolio(page);
    const launcher = await page.locator('#chatForm').boundingBox();
    for (const action of await page.locator('.hero-buttons a').all()) {
      const box = await action.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(12);
      expect(box.x + box.width + 8).toBeLessThanOrEqual(launcher.x);
    }
  }
});

test('a copied citation opens earlier roles and client details', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(pageUrl + '#role-lumina');
  await expect(page.locator('#timelineToggle')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#role-lumina')).toBeInViewport();
  await page.goto(pageUrl + '#client-work');
  await expect(page.locator('#client-work')).toHaveAttribute('open', '');
  await page.goBack();
  await expect(page.locator('#role-lumina')).toBeInViewport();
});

test('phone contact links stay clear of the floating controls at the footer', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(pageUrl + '#contact');
  await expect.poll(() => page.evaluate(() => {
    const chat = document.getElementById('chatForm').getBoundingClientRect();
    return chat.top - document.querySelector('.social-links').getBoundingClientRect().bottom;
  })).toBeGreaterThanOrEqual(8);
});

test('tablet skill labels remain legible without overlapping nodes', async ({ page }) => {
  await page.setViewportSize({ width: 769, height: 850 });
  await openPortfolio(page);
  await page.locator('#skills').scrollIntoViewIfNeeded();
  const graph = page.locator('#skillsGraph');
  await expect(graph.locator('circle')).toHaveCount(20);
  const collisions = await graph.evaluate(svg => {
    const nodes = [...svg.querySelectorAll('circle')].map(circle => circle.getBoundingClientRect());
    return nodes.some((a, i) => nodes.slice(i + 1).some(b =>
      Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2)
        < (a.width + b.width) / 2 - 1));
  });
  expect(collisions).toBe(false);
  expect((await graph.locator('text').first().boundingBox()).height).toBeGreaterThanOrEqual(12);
});

test('without scripts the portrait, navigation, skills and full timeline remain usable', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  try {
    await openPortfolio(page);
    await expect(page.locator('#navMenu')).toBeVisible();
    await expect(page.locator('#chatForm')).toBeHidden();
    await expect(page.locator('.avatar-static')).toBeVisible();
    const portraitWidth = await page.locator('.avatar-static').evaluate((image) => image.naturalWidth);
    expect(portraitWidth).toBe(487);
    await expect(page.locator('#role-hcl')).toBeVisible();
    await page.locator('.skills-list summary').click();
    await expect(page.locator('.skills-list dl')).toContainText('Copilot Studio');
    await expect(page.locator('#skillsGraph')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  } finally {
    await page.close();
  }
});

test('"Redact this page" covers tagged names and places, then restores them', async ({ page }) => {
  await openPortfolio(page);
  const toggle = page.locator('#redactToggle');
  const name = page.locator('.hero-title .pii');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveText('Restore this page');
  await expect(page.locator('html')).toHaveClass(/redacted/);
  await expect(name).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  expect(await name.evaluate((el) => el.getAttribute('data-entity'))).toBe('PERSON');
  expect(['"PERSON"', 'attr(data-entity)']).toContain(
    await name.evaluate((el) => getComputedStyle(el, '::after').content)
  );

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('html')).not.toHaveClass(/redacted/);
});

test('chat citations open the collapsed timeline when they point inside it', async ({ page }) => {
  await page.route('**/.netlify/functions/ask', (route) =>
    route.fulfill({ json: { answer: 'I interned at EY.', sources: [{ id: 'role-ey', label: 'EY internship' }] } })
  );
  await openPortfolio(page);
  await page.locator('#chatInput').focus();
  await page.locator('#chatInput').fill('Where did you intern?');
  await page.keyboard.press('Enter');

  await expect(page.locator('#timelineExtra')).toBeHidden();
  await page.locator('.chat-source', { hasText: 'EY internship' }).click();
  await expect(page.locator('#timelineExtra')).toBeVisible();
  await expect(page.locator('#role-ey')).toHaveClass(/is-cited/);
  await expect(page.locator('#role-ey')).toBeInViewport();
});
