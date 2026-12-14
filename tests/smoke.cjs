'use strict';

const assert = require('node:assert/strict');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

async function reservePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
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

    const page = await browser.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    // First launch: the app shell and starter habits should render.
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Today' }).waitFor();
    await page.getByText('Start your first habit:').waitFor();

    // A starter habit can be added and remains after a reload.
    await page.getByRole('button', { name: /Read 10 pages/ }).click();
    await page.getByText('Read 10 pages', { exact: true }).waitFor();
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByText('Read 10 pages', { exact: true }).waitFor();

    // Create a custom habit through the real form and verify completion persists.
    await page.getByRole('button', { name: 'Add habit' }).click();
    await page.getByPlaceholder('e.g. Read').fill('Evening journaling');
    await page.locator('#modal-content').getByRole('button', { name: 'Save' }).click();
    const customHabit = page.locator('[data-habit-id]').filter({
      has: page.getByText('Evening journaling', { exact: true })
    });
    await customHabit.waitFor();
    const completionToggle = customHabit.getByRole('button', { name: 'Mark Evening journaling done' });
    await completionToggle.click();
    await page.reload({ waitUntil: 'networkidle' });
    // Completed habits are intentionally collapsed under the "Done today" expander.
    await page.locator('#done-count-btn').click();
    const completedToggle = page.getByRole('button', { name: 'Mark Evening journaling not done' });
    await completedToggle.waitFor();
    assert.equal(await completedToggle.getAttribute('aria-pressed'), 'true');

    // Completion can be reversed and the updated state survives a reload.
    await completedToggle.click();
    await page.reload({ waitUntil: 'networkidle' });
    const pendingToggle = page.getByRole('button', { name: 'Mark Evening journaling done' });
    await pendingToggle.waitFor();
    assert.equal(await pendingToggle.getAttribute('aria-pressed'), 'false');

    // Main navigation renders both secondary views.
    await page.locator('#tabs [data-view="stats"]').click();
    await page.getByRole('heading', { name: 'Stats' }).waitFor();
    await page.getByText('By habit', { exact: true }).waitFor();

    await page.locator('#tabs [data-view="settings"]').click();
    await page.getByRole('heading', { name: 'Settings' }).waitFor();
    await page.getByText('Data & Backup', { exact: true }).waitFor();
    await page.getByText('Privacy', { exact: true }).waitFor();

    // Export a real JSON backup, clear app data, then restore through the Import UI.
    await page.locator('#tabs [data-view="today"]').click();
    const habitToExport = page.locator('[data-habit-id]').filter({
      has: page.getByText('Evening journaling', { exact: true })
    });
    await habitToExport.getByRole('button', { name: 'Mark Evening journaling done' }).click();

    await page.locator('#tabs [data-view="settings"]').click();
    page.once('dialog', dialog => dialog.dismiss()); // Choose an unencrypted backup.
    const downloadPromise = page.waitForEvent('download');
    await page.getByText('Export JSON', { exact: true }).click();
    const backupDownload = await downloadPromise;
    const backupPath = '/tmp/habit-tracker-e2e-backup.json';
    await backupDownload.saveAs(backupPath);

    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#tabs [data-view="settings"]').click();

    const fileChooserPromise = page.waitForEvent('filechooser');
    await page.getByText('Import', { exact: true }).click();
    const fileChooser = await fileChooserPromise;
    page.once('dialog', async dialog => {
      assert.match(dialog.message(), /Replace all current data/);
      await dialog.accept();
    });
    await fileChooser.setFiles(backupPath);

    await page.locator('#tabs [data-view="today"]').click();
    await page.locator('#done-count-btn').click();
    const restoredHabit = page.getByRole('button', { name: 'Mark Evening journaling not done' });
    await restoredHabit.waitFor();
    assert.equal(await restoredHabit.getAttribute('aria-pressed'), 'true');

    // A malformed JSON file must be rejected without replacing the current data.
    const corruptChooserPromise = page.waitForEvent('filechooser');
    await page.locator('#tabs [data-view="settings"]').click();
    await page.getByText('Import', { exact: true }).click();
    const corruptChooser = await corruptChooserPromise;
    const importAlertPromise = page.waitForEvent('dialog');
    await corruptChooser.setFiles({
      name: 'corrupt-backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ this is not valid JSON')
    });
    const importAlert = await importAlertPromise;
    assert.match(importAlert.message(), /Import failed/);
    await importAlert.accept();
    await page.locator('#tabs [data-view="today"]').click();
    await page.locator('#done-count-btn').click();
    await restoredHabit.waitFor();
    assert.equal(await restoredHabit.getAttribute('aria-pressed'), 'true');

    // Create an automatic snapshot, remove active app data, and restore the snapshot.
    await page.locator('#tabs [data-view="settings"]').click();
    page.once('dialog', dialog => dialog.dismiss());
    const autoBackupDownloadPromise = page.waitForEvent('download');
    await page.getByText('Export JSON', { exact: true }).click();
    await autoBackupDownloadPromise;
    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (key === 'ht:meta:v1' || key.startsWith('ht:d:') || key.startsWith('ht:n:')) {
          localStorage.removeItem(key);
        }
      }
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#tabs [data-view="settings"]').click();
    // Accept the synchronous confirm inside the dialog handler so the click can finish.
    const restoreDialogPromise = page.waitForEvent('dialog').then(async dialog => {
      assert.match(dialog.message(), /Overwrite current data/);
      await dialog.accept();
      return dialog;
    });
    await page.locator('.grouped-row').filter({ hasText: 'Restore Auto-Backup' }).click();
    await restoreDialogPromise;
    await page.locator('#tabs [data-view="today"]').click();
    await page.locator('#done-count-btn').click();
    const autoRestoredHabit = page.getByRole('button', { name: 'Mark Evening journaling not done' });
    await autoRestoredHabit.waitFor();
    assert.equal(await autoRestoredHabit.getAttribute('aria-pressed'), 'true');

    assert.deepEqual(pageErrors, [], `Unexpected browser errors: ${pageErrors.join('; ')}`);

    // The app's built-in functional self-test should report no failures.
    const selfTestPage = await browser.newPage();
    await selfTestPage.goto(`${origin}/?selftest=1`, { waitUntil: 'networkidle' });
    await selfTestPage.getByText(/Self-test results/).waitFor();
    const report = await selfTestPage.locator('body').innerText();
    assert.match(report, /✓ render defined/);
    assert.doesNotMatch(report, /✗/);

    // A fresh browser context verifies the service worker caches the app shell and serves it offline.
    const offlineContext = await browser.newContext();
    const offlinePage = await offlineContext.newPage();
    const offlineErrors = [];
    offlinePage.on('pageerror', error => offlineErrors.push(error.message));
    await offlinePage.goto(origin, { waitUntil: 'networkidle' });
    await offlinePage.getByRole('heading', { name: 'Today' }).waitFor();
    await offlinePage.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const deadline = Date.now() + 10000;
      while (!navigator.serviceWorker.controller && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      if (!navigator.serviceWorker.controller) throw new Error('Service worker did not take control');
      const cacheNames = await caches.keys();
      if (!cacheNames.some(name => name.startsWith('habit-tracker-'))) {
        throw new Error('Habit Tracker service worker cache was not created');
      }
      const cacheName = cacheNames.find(name => name.startsWith('habit-tracker-'));
      const cache = await caches.open(cacheName);
      for (const asset of ['./index.html', './styles.css', './app.js', './manifest.json']) {
        if (!await cache.match(asset)) throw new Error(`Expected app-shell asset missing from cache: ${asset}`);
      }
      localStorage.setItem('offline-smoke-marker', 'persisted');
    });

    await offlineContext.setOffline(true);
    await offlinePage.reload({ waitUntil: 'domcontentloaded' });
    await offlinePage.getByRole('heading', { name: 'Today' }).waitFor();
    assert.equal(await offlinePage.evaluate(() => localStorage.getItem('offline-smoke-marker')), 'persisted');
    assert.deepEqual(offlineErrors, [], `Unexpected offline browser errors: ${offlineErrors.join('; ')}`);
    await offlineContext.close();

    console.log('Browser smoke tests passed: first launch, habit creation + persistence, Stats, Settings, and built-in self-test.');
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
