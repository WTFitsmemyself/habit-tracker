'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

async function reservePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', resolve);
  });
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}

async function waitForServer(url, child) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Local HTTP server exited unexpectedly');
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch (_) {
      // The server may still be starting.
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error('Timed out waiting for the local HTTP server');
}

async function main() {
  const port = await reservePort();
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
    cwd: process.cwd(),
    stdio: 'ignore'
  });
  let browser;

  try {
    await waitForServer(origin, server);
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1
    });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Today' }).waitFor();

    // Build reproducible, non-personal demo content using the actual app UI.
    await page.locator('#tabs [data-view="settings"]').click();
    await page.locator('#view .grouped-row').filter({ hasText: 'Load sample data' }).click();
    // Wait until the success toast has fully disappeared from the capture.
    await page.locator('.toast').waitFor({ state: 'detached' });
    // The demo dataset is synthetic. Mark it as recently backed up to keep the
    // first-run reminder out of product screenshots without changing app code.
    await page.evaluate(() => {
      const key = 'ht:meta:v1';
      const meta = JSON.parse(localStorage.getItem(key) || '{}');
      meta.lastBackupAt = Date.now();
      localStorage.setItem(key, JSON.stringify(meta));
    });
    await page.reload({ waitUntil: 'networkidle' });

    const outputDir = path.join(process.cwd(), 'docs', 'screenshots');
    fs.mkdirSync(outputDir, { recursive: true });

    // Sample data is added from Settings but rendered on the Today view.
    // Expand hidden time groups and completed habits so every sample item is visible.
    await page.locator('#tabs [data-view="today"]').click();
    const moreToday = page.locator('#view .expander').filter({ hasText: 'more today' });
    if (await moreToday.count()) await moreToday.click();
    const doneToday = page.locator('#done-count-btn');
    if (await doneToday.count()) await doneToday.click();
    for (const name of ['Drink water', 'Read', 'Exercise']) {
      await page.locator('#view .habit-name').filter({ hasText: name }).waitFor();
    }
    await page.screenshot({
      path: path.join(outputDir, 'today-desktop.png'),
      fullPage: true,
      animations: 'disabled'
    });

    // Stats and Settings showcase the app's real UI, not generated mockups.
    await page.locator('#tabs [data-view="stats"]').click();
    await page.getByRole('heading', { name: 'Stats' }).waitFor();
    await page.screenshot({
      path: path.join(outputDir, 'stats-desktop.png'),
      fullPage: true,
      animations: 'disabled'
    });

    await page.locator('#tabs [data-view="settings"]').click();
    await page.getByRole('heading', { name: 'Settings' }).waitFor();
    await page.screenshot({
      path: path.join(outputDir, 'settings-desktop.png'),
      fullPage: true,
      animations: 'disabled'
    });

    // Capture a phone-width layout separately from the desktop screenshots.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#tabs [data-view="today"]').click();
    await page.getByRole('heading', { name: 'Today' }).waitFor();
    const mobileMoreToday = page.locator('#view .expander').filter({ hasText: 'more today' });
    if (await mobileMoreToday.count()) await mobileMoreToday.click();
    const mobileDoneToday = page.locator('#done-count-btn');
    if (await mobileDoneToday.count()) await mobileDoneToday.click();
    await page.screenshot({
      path: path.join(outputDir, 'today-mobile.png'),
      fullPage: true,
      animations: 'disabled'
    });

    assert.deepEqual(pageErrors, [], `Unexpected browser errors while capturing screenshots: ${pageErrors.join('; ')}`);
    console.log(`Captured product screenshots in ${outputDir}`);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
