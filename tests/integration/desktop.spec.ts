import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = pathToFileURL(resolve('dist-single/index.html')).href;

async function openDesktop(page: Page) {
  await page.goto(build);
  await expect(page.getByRole('heading', { name: 'COLD BOOT' })).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByRole('heading', { name: 'Contractor Retainer SOP' })).toBeVisible();
  await page.getByRole('button', { name: 'DISMISS NOTICE' }).click();
  await expect(page.locator('.desktop')).toBeVisible();
}

test('boots into AegisOS with bounded, focusable application windows and no console errors @boot', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(build);

  await expect(page.getByRole('heading', { name: 'COLD BOOT' })).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await expect(page.getByText('LOCAL RECOVERY', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Contractor Retainer SOP' })).toBeVisible();

  await page.getByRole('button', { name: 'OPEN EXPLORER' }).click();
  const explorer = page.getByRole('region', { name: 'Explorer window' });
  await expect(explorer).toBeVisible();
  await page.getByRole('button', { name: 'NetComm' }).first().click();
  const netcomm = page.getByRole('region', { name: 'NetComm window' });
  await expect(netcomm).toBeVisible();
  await netcomm.getByLabel('KEYWORD FILTER').fill('policy');
  await expect(netcomm.getByText('Policy 9.4: unmanaged relay credentials')).toBeVisible();

  const explorerBox = await explorer.boundingBox();
  const netcommBox = await netcomm.boundingBox();
  expect(explorerBox).not.toBeNull();
  expect(netcommBox).not.toBeNull();
  expect(explorerBox!.x).toBeGreaterThanOrEqual(0);
  expect(explorerBox!.y).toBeGreaterThanOrEqual(0);
  expect(explorerBox!.x + explorerBox!.width).toBeLessThanOrEqual(1280);
  expect(explorerBox!.y + explorerBox!.height).toBeLessThanOrEqual(720);
  expect(Number(await explorer.evaluate((element) => getComputedStyle(element).zIndex))).toBeLessThan(
    Number(await netcomm.evaluate((element) => getComputedStyle(element).zIndex)),
  );
  expect(await explorer.evaluate((element) => getComputedStyle(element).resize)).toBe('both');

  const titlebar = explorer.locator('.window-titlebar');
  const before = await explorer.boundingBox();
  const bar = await titlebar.boundingBox();
  await page.mouse.move(bar!.x + 12, bar!.y + 17);
  await page.mouse.down();
  await page.mouse.move(bar!.x + 62, bar!.y + 47, { steps: 4 });
  await page.mouse.up();
  const after = await explorer.boundingBox();
  expect(after!.x).toBeGreaterThan(before!.x);
  expect(after!.y).toBeGreaterThan(before!.y);

  await page.getByRole('button', { name: 'Inspectra' }).first().click();
  await expect(page.locator('.cctv-canvas')).toBeVisible();
  await page.getByLabel('Select surveillance camera').selectOption('cam04_0214');
  const cctvFrame = page.getByLabel('CCTV frame');
  await expect(cctvFrame).toBeVisible();
  await cctvFrame.press('End');
  await expect(page.locator('.inspectra-view > p')).toContainText('status LEDs turn amber');
  await expect(page.locator('.save-status')).toContainText('SESSION SAVED');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('cold-boot-save-v1'))).toContain('"scene":"desktop"');
  await page.reload();
  await expect(page.locator('.desktop-topbar')).toBeVisible();
  await page.evaluate(() => {
    const saved = localStorage.getItem('cold-boot-save-v1');
    if (!saved) throw new Error('Expected the desktop investigation to be saved.');
    const state = JSON.parse(saved);
    state.scene = 'ending';
    state.ending = 'coverup';
    localStorage.setItem('cold-boot-save-v1', JSON.stringify(state));
  });
  await page.reload();
  await expect(page.locator('.ending-screen')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'EXPORT CASE DOSSIER (.TXT)' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('COLD BOOT Case Dossier.txt');
  expect(errors).toEqual([]);
});

test('centers Explorer previews and omits synthetic thumbnails', async ({ page }) => {
  await openDesktop(page);
  await page.getByRole('button', { name: 'Explorer' }).first().click();
  const explorer = page.getByRole('region', { name: 'Explorer window' });
  await explorer.getByRole('button', { name: /Station Photo/ }).click();
  await explorer.getByRole('button', { name: 'OPEN' }).click();

  const preview = page.getByRole('dialog', { name: /Station Photo/ });
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('Elena Vance');
  await expect(preview.locator('canvas, img, svg')).toHaveCount(0);
  const viewport = page.viewportSize();
  const bounds = await preview.boundingBox();
  expect(viewport).not.toBeNull();
  expect(bounds).not.toBeNull();
  expect(Math.abs(bounds!.x + bounds!.width / 2 - viewport!.width / 2)).toBeLessThan(2);
  expect(Math.abs(bounds!.y + bounds!.height / 2 - viewport!.height / 2)).toBeLessThan(2);
});

test('keeps dragged windows inside the visible desktop area', async ({ page }) => {
  await openDesktop(page);
  await page.getByRole('button', { name: 'Explorer' }).first().click();
  const explorer = page.getByRole('region', { name: 'Explorer window' });
  const titlebar = explorer.locator('.window-titlebar');
  const before = await explorer.boundingBox();
  const bar = await titlebar.boundingBox();
  await page.mouse.move(bar!.x + 18, bar!.y + 18);
  await page.mouse.down();
  await page.mouse.move(1278, 673, { steps: 12 });
  await page.mouse.up();

  const after = await explorer.boundingBox();
  expect(after!.x).toBeGreaterThan(before!.x);
  expect(after!.x).toBeGreaterThanOrEqual(0);
  expect(after!.y).toBeGreaterThanOrEqual(40);
  expect(after!.x + after!.width).toBeLessThanOrEqual(1280);
  expect(after!.y + after!.height).toBeLessThanOrEqual(675);
});

test('shows case guidance and keeps settings out of the taskbar tray', async ({ page }) => {
  await openDesktop(page);
  const caseStatus = page.getByRole('complementary', { name: 'CASE STATUS' });
  await expect(caseStatus).toContainText('Recover the shift handoff');
  await expect(caseStatus.getByRole('progressbar')).toHaveAttribute('max', '8');
  await expect(page.locator('.desktop-icon.attention')).toHaveAttribute('aria-label', /Suggested next app/);
  await caseStatus.getByRole('button', { name: 'OPEN FIRST LEAD' }).click();
  const recycle = page.getByRole('region', { name: 'Recycle Bin window' });
  await expect(recycle.locator('.path-label')).toHaveText('/.recycle-bin');
  await expect(recycle.getByRole('button', { name: /Shift handoff/ })).toBeVisible();

  const taskbar = page.locator('.taskbar');
  await expect(taskbar.getByLabel('System volume')).toHaveCount(0);
  await taskbar.getByRole('button', { name: 'SETTINGS' }).click();
  const settings = page.getByRole('region', { name: 'Settings window' });
  await expect(settings).toBeVisible();
  await expect(settings.getByLabel('System volume')).toBeVisible();
  await expect(settings.getByRole('checkbox', { name: 'CRT scanlines' })).toBeVisible();
});

test('keeps the case panel, Settings, and app windows usable at compact resolution', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 450 });
  await openDesktop(page);
  await expect(page.getByRole('complementary', { name: 'CASE STATUS' })).toBeVisible();
  await page.locator('.taskbar').getByRole('button', { name: 'SETTINGS' }).click();

  const settings = page.getByRole('region', { name: 'Settings window' });
  await expect(settings.getByLabel('System volume')).toBeVisible();
  const bounds = await settings.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.y).toBeGreaterThanOrEqual(34);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(800);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(402);
});

test('clears the saved investigation from Settings and returns to the boot screen', async ({ page }) => {
  await openDesktop(page);
  await page.locator('.taskbar').getByRole('button', { name: 'SETTINGS' }).click();
  const settings = page.getByRole('region', { name: 'Settings window' });
  await settings.getByRole('button', { name: 'RESET INVESTIGATION' }).click();
  await settings.getByRole('button', { name: /CONFIRM RESET/ }).click();

  await expect(page.getByRole('button', { name: /CASE #000/ })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('cold-boot-save-v1'))).toBeNull();
});

test('runs sh_prompt commands without React effect errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openDesktop(page);
  await page.getByRole('button', { name: 'sh_prompt' }).click();
  const terminal = page.getByRole('region', { name: 'sh_prompt window' });
  const input = terminal.getByRole('textbox', { name: 'operator@aegis>' });
  await input.fill('help');
  await input.press('Enter');
  await expect(terminal.getByText(/grep -r/)).toBeVisible();
  await input.fill('ls -la');
  await input.press('Enter');
  await expect(terminal.locator('.terminal-output')).toContainText('/home/vance');
  expect(errors).toEqual([]);
});

test('makes the audio clue readable and solvable while muted', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openDesktop(page);
  await page.getByRole('button', { name: 'Explorer' }).first().click();
  const explorer = page.getByRole('region', { name: 'Explorer window' });
  await explorer.getByRole('button', { name: '/tmp' }).click();
  await explorer.getByRole('button', { name: /System Cache 09/ }).click();
  await explorer.getByRole('button', { name: 'OPEN' }).click();
  const preview = page.getByRole('dialog', { name: /System Cache 09/ });
  await expect(preview).toContainText('1450 Hz');
  await preview.getByRole('button', { name: 'CLOSE FILE VIEWER' }).click();

  await page.getByRole('button', { name: 'Inspectra' }).first().click();
  const inspectra = page.getByRole('region', { name: 'Inspectra window' });
  await inspectra.getByRole('button', { name: 'AUDIO FORENSICS' }).click();
  await expect(inspectra.getByText(/clarity meter works while muted/)).toBeVisible();
  await page.getByRole('button', { name: 'MUTE AUDIO' }).click();
  const filter = inspectra.getByRole('slider');
  const clarity = inspectra.locator('.audio-track progress');
  for (let index = 0; index < 14; index += 1) await filter.press('ArrowRight');
  await expect(clarity).toHaveAttribute('value', '100');
  await expect(inspectra.getByText('VAULT-KEY-8841')).toBeVisible();
  await page.getByRole('button', { name: 'UNMUTE AUDIO' }).click();
  await inspectra.getByRole('button', { name: 'PLAY FILTERED TRACK' }).click();
  await inspectra.getByRole('button', { name: 'STOP AUDIO' }).click();
  expect(errors).toEqual([]);
});

test('keeps the other application workflows available', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openDesktop(page);

  await page.getByRole('button', { name: 'NetComm' }).first().click();
  const netcomm = page.getByRole('region', { name: 'NetComm window' });
  await netcomm.getByLabel('KEYWORD FILTER').fill('policy');
  await expect(netcomm.getByText('Policy 9.4: unmanaged relay credentials')).toBeVisible();
  await netcomm.getByRole('button', { name: /SAVE ATTACHMENT/ }).click();
  const explorer = page.getByRole('region', { name: 'Explorer window' });
  await expect(explorer).toBeVisible();
  const attachmentPreview = page.getByRole('dialog', { name: /IT Security Memo/ });
  await expect(attachmentPreview).toContainText('/var/log/it_memo_9.4.txt');
  await attachmentPreview.getByRole('button', { name: 'CLOSE FILE VIEWER' }).click();

  await page.getByRole('button', { name: 'Intranet' }).first().click();
  const intranet = page.getByRole('region', { name: 'Intranet window' });
  await intranet.getByRole('button', { name: 'EMPLOYEE DIRECTORY' }).click();
  await expect(intranet.getByLabel('Search employee directory')).toBeVisible();
  await intranet.getByRole('button', { name: 'SELF-SERVICE PORTAL' }).click();
  const portal = intranet.locator('.portal-form');
  await portal.locator('input').nth(0).fill('unknown');
  await portal.locator('input').nth(1).fill('unknown');
  await portal.locator('input').nth(2).fill('1900');
  await portal.getByRole('button', { name: 'VERIFY IDENTITY' }).click();
  await expect(portal.getByText('The answers do not match the employee record.')).toBeVisible();

  await page.getByRole('button', { name: 'Inspectra' }).first().click();
  const inspectra = page.getByRole('region', { name: 'Inspectra window' });
  await expect(inspectra.locator('.cctv-canvas')).toBeVisible();
  await inspectra.getByRole('button', { name: 'HEX INSPECTOR' }).click();
  await expect(inspectra.getByText('MAGIC BYTES')).toBeVisible();

  await page.getByRole('button', { name: 'TaskMonitor' }).first().click();
  await expect(page.getByRole('region', { name: 'TaskMonitor window' })).toContainText('No active remote intrusion');

  await page.getByRole('button', { name: 'CaseFile' }).first().click();
  await expect(page.getByRole('region', { name: 'CaseFile window' }).getByText(/INCIDENT TIMELINE/)).toBeVisible();
  expect(errors).toEqual([]);
});

async function openTutorial(page: Page) {
  await page.goto(build);
  await expect(page.getByRole('heading', { name: 'COLD BOOT' })).toBeVisible({ timeout: 6000 });
  await page.getByRole('button', { name: /CASE #000/ }).click();
  await expect(page.locator('.tutorial-desktop')).toBeVisible();
  await expect(page.locator('.tutorial-directive')).toContainText('STEP 1/7');
}

test('guides all seven tutorial steps with a non-blocking cursor halo', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openTutorial(page);

  // The native cursor stays visible; the halo is a pointer-events:none overlay.
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe('none');
  const pin = page.getByRole('button', { name: 'Pin to CaseFile' });
  const pinBox = await pin.boundingBox();
  expect(pinBox).not.toBeNull();
  await page.mouse.move(pinBox!.x + pinBox!.width / 2, pinBox!.y + pinBox!.height / 2);
  await expect(page.locator('.tutorial-reticle')).toHaveClass(/near/);
  expect(await page.locator('.tutorial-bracket').evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('none');

  const eyebrow = page.locator('.tutorial-directive .eyebrow');
  await pin.click();
  await expect(eyebrow).toContainText('STEP 2/7');

  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(eyebrow).toContainText('STEP 3/7');

  // The header must take layout space above the app nav, not float over it.
  const topbar = await page.locator('.tutorial-desktop > .desktop-topbar').boundingBox();
  const nav = await page.locator('.tutorial-icons').boundingBox();
  expect(topbar!.y + topbar!.height).toBeLessThanOrEqual(nav!.y);

  // A file name gets the row, and its Open button stays compact on the right.
  await page.getByRole('checkbox', { name: 'Show .dot files' }).check();
  const row = page.locator('.tutorial-pane .file-row').first();
  const nameBox = await row.locator('.file-name').boundingBox();
  const openBox = await row.getByRole('button', { name: 'Open' }).boundingBox();
  expect(nameBox!.width).toBeGreaterThan(openBox!.width * 2);

  await page.locator('.file-row').filter({ hasText: '.cipher_note' }).getByRole('button', { name: 'Open' }).click();
  await expect(eyebrow).toContainText('STEP 4/7');

  const terminal = page.locator('#tutorial-command');
  await terminal.fill('grep gateway /var/log');
  await terminal.press('Enter');
  await terminal.fill('fsck /var/log/test_auth.corrupt');
  await terminal.press('Enter');
  await expect(eyebrow).toContainText('STEP 5/7');

  await page.getByRole('button', { name: 'Inspect header' }).click();
  const bandpass = page.locator('[data-tutorial-target="tut-frequency"]');
  for (let index = 0; index < 10; index += 1) await bandpass.press('ArrowRight');
  await expect(eyebrow).toContainText('STEP 6/7');

  await page.locator('.tutorial-icons').getByRole('button', { name: 'sh_prompt' }).click();
  await terminal.fill('mount /sandbox');
  await terminal.press('Enter');
  await page.locator('.tutorial-icons').getByRole('button', { name: 'TaskMonitor' }).click();
  await page.getByRole('button', { name: 'Block C2' }).click();
  await page.getByRole('button', { name: /Terminate PID 9001/ }).click();
  await expect(eyebrow).toContainText('STEP 7/7');

  const slots = page.locator('.verdict-slot select');
  await slots.nth(0).selectOption({ index: 1 });
  await slots.nth(1).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Complete Calibration' }).click();
  await expect(page.getByRole('heading', { name: 'CALIBRATION COMPLETE' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('keeps app controls usable while the current step points at another app', async ({ page }) => {
  await openTutorial(page);
  await page.locator('.tutorial-icons').getByRole('button', { name: 'sh_prompt' }).click();

  // Step 1 targets the NetComm pin, so the coach has no on-screen target here.
  // The terminal must still accept a click and typing, and no bar may cover it.
  const terminal = page.locator('#tutorial-command');
  await terminal.click();
  await terminal.pressSequentially('help');
  await expect(terminal).toHaveValue('help');

  const coach = (await page.locator('.tutorial-directive').boundingBox())!;
  const input = (await terminal.boundingBox())!;
  const overlap =
    Math.max(0, Math.min(coach.x + coach.width, input.x + input.width) - Math.max(coach.x, input.x)) *
    Math.max(0, Math.min(coach.y + coach.height, input.y + input.height) - Math.max(coach.y, input.y));
  expect(overlap).toBe(0);
});

test('explains the basics to players who do not program', async ({ page }) => {
  await page.goto(build);
  await expect(page.getByRole('heading', { name: 'COLD BOOT' })).toBeVisible({ timeout: 6000 });
  await expect(page.getByText('No coding needed', { exact: false })).toBeVisible();

  await page.getByRole('button', { name: 'SIGN IN' }).click();
  await page.getByRole('button', { name: 'DISMISS NOTICE' }).click();
  await page.keyboard.press('F1');
  const manual = page.locator('.field-manual');
  await expect(manual.getByRole('button', { name: '00. Start Here' })).toBeVisible();
  await expect(manual).toContainText('Commands are fixed phrases');
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'sh_prompt' }).first().click();
  const input = page.locator('.terminal-form input');
  await input.fill('help');
  await input.press('Enter');
  await expect(page.locator('.terminal-output')).toContainText('No coding needed');
});
