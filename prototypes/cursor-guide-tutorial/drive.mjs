// PROTOTYPE - NOT FOR PRODUCTION
// Question: Does a cursor-following highlight + target spotlight + coach card teach a 3-step desktop loop without blocking the player?
// Date: 2026-12-03
import { chromium } from 'playwright';

const url = 'file:///D:/CODES/cold-boot-game/prototypes/cursor-guide-tutorial/index.html';
const dir = 'prototypes/cursor-guide-tutorial';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(url);

const snap = () => page.evaluate(() => ({ step: window.__proto.step, ...window.__proto.metrics }));
const log = [];
const shoot = async (name) => { await page.screenshot({ path: `${dir}/${name}.png` }); };

await shoot('shot-1-start');
log.push(['start', await snap()]);

// Step 1: move toward the Pin control, then click.
let box = await page.locator('[data-target="pin"]').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
await shoot('shot-2-near-target');
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
log.push(['after-pin', await snap()]);

// Step 2: restore.
box = await page.locator('[data-target="restore"]').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
log.push(['after-restore', await snap()]);

// Step 3: click Run with no command first (misstep), then type fsck and run.
box = await page.locator('[data-target="run"]').boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
log.push(['run-without-fsck', await snap()]);
await page.fill('#cmd', 'fsck /var/log/test_auth.corrupt');
await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
log.push(['after-fsck', await snap()]);
await shoot('shot-3-complete');

for (const [name, data] of log) console.log(name, JSON.stringify(data));
await browser.close();
