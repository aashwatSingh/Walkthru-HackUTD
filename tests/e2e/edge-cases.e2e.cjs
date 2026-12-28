// Off the happy path (mock mode): a full browser storage, two tabs, crafted login links, rooms the student never
// submits, and what the official report says about the AI. Run it through tests/e2e/run.mjs (npm run test:e2e).
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const S = process.env.E2E_SHOTS || path.join(__dirname, '..', '.out', 'shots');
fs.mkdirSync(S, { recursive: true });
const BASE = process.env.E2E_BASE || 'http://localhost:4177';
const KEY = 'walkthru-mock-v2';
const results = []; const problems = [];
const check = (name, ok, detail = '') => { results.push([ok, name]); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail && !ok ? '  → ' + detail : ''}`); };

(async () => {
  const browser = await chromium.launch();
  // Every step gets its own browser storage.
  const step = async (name, fn) => {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce' });
    ctx.setDefaultTimeout(10_000);
    ctx.on('page', (p) => p.on('pageerror', (e) => problems.push(`${name}: ${e.message}`)));
    try { await fn(ctx); } catch (e) { check(name, false, e.message.split('\n')[0].slice(0, 160)); }
    await ctx.close();
  };
  // A tab signed in as a demo user, second factor included.
  const as = async (ctx, id, url) => {
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`);
    await page.evaluate((who) => { localStorage.setItem('walkthru-mock-user', who); sessionStorage.setItem('walkthru-mfa', who); }, id);
    await page.goto(BASE + url);
    return page;
  };
  const sample = async (page) => { await page.getByRole('button', { name: /use a sample photo/ }).click(); await page.getByText(/Captured /).waitFor(); };
  const stored = (page, fn) => page.evaluate(([k, f]) => new Function('s', `return ${f}`)(JSON.parse(localStorage.getItem(k))), [KEY, fn]);

  await step('storage full', async (ctx) => {
    const page = await as(ctx, 'p-jordan', '/inspect/FH-210A');
    await page.getByText('Step 1 of 4').waitFor();
    check('No warning while everything is saved', (await page.getByText('Not saved.').count()) === 0);
    await page.evaluate(() => {
      let filler = 'x'.repeat(1 << 20);
      for (let i = 0; filler; i++) {
        try { localStorage.setItem(`filler${i}`, filler); } catch { filler = filler.slice(0, filler.length >> 1); }
      }
    });
    await sample(page);
    await page.getByRole('alert').getByText('Not saved.').waitFor();
    check('Storage full: the page says the latest changes will be lost', true);
    await page.screenshot({ path: `${S}/13-not-saved.png` });
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('filler')).forEach((k) => localStorage.removeItem(k)));
    await page.getByRole('button', { name: 'Go to step 2' }).click();
    await sample(page);
    check('...and the warning goes away once saving works again', (await page.getByText('Not saved.').count()) === 0);
    check('...with both photos stored', (await stored(page, "s.items.filter((i) => i.unit_id === 'u-fh210a' && i.before_media_path).length")) === 2);
  });

  await step('two tabs', async (ctx) => {
    const a = await as(ctx, 'p-jordan', '/inspect/FH-210A');
    const b = await as(ctx, 'p-jordan', '/inspect/FH-210A');
    await b.getByText('Step 1 of 4').waitFor();
    await a.bringToFront();
    await sample(a);
    await b.bringToFront();
    await b.getByRole('button', { name: 'Go to step 2' }).click();
    await sample(b);
    check('Two tabs: the second one does not undo what the first one saved', (await stored(b, "s.items.filter((i) => i.unit_id === 'u-fh210a' && i.before_media_path).length")) === 2);
  });

  await step('crafted login links', async (ctx) => {
    const page = await ctx.newPage();
    for (const next of ['%2F%09%2Fevil.example', '%2F%0A%2Fevil.example', '%2F%5Cevil.example', '%2F%2Fevil.example']) {
      await page.goto(`${BASE}/login?next=${next}`);
      await page.getByRole('button', { name: /^Jordan/ }).last().click();
      await page.getByText('Step 1 of 4').waitFor();
      check(`Login link with next=${next} lands on the student's own room`, page.url() === `${BASE}/inspect/FH-210A`, page.url());
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    }
  });

  await step('housing submits for the student', async (ctx) => {
    const admin = await as(ctx, 'p-admin', '/admin');
    const card = admin.getByTestId('unit-card').filter({ hasText: 'BB-112' });
    await card.getByRole('button', { name: 'Submit for them' }).click();
    const dlg = admin.getByRole('dialog', { name: /Submit move-out for Sam Patel/ });
    await dlg.getByText('4 items have no move-out photo').waitFor();
    check('The dialog says which photos will stay missing', true);
    check('It needs a reason', await dlg.getByRole('button', { name: 'Submit move-out' }).isDisabled());
    await dlg.getByLabel('Reason').fill('Moved out on Nov 7 without submitting.');
    await admin.screenshot({ path: `${S}/14-submit-for-student.png` });
    await dlg.getByRole('button', { name: 'Submit move-out' }).click();
    await card.getByRole('link', { name: 'View report' }).waitFor();
    check('The room is completed', true);
    await admin.goto(`${BASE}/report/BB-112`);
    await admin.getByText('Move-out was submitted by housing, not by the student:').waitFor();
    check('The report says who submitted it, and why', /Moved out on Nov 7/.test(await admin.locator('.print-area header').innerText()));
    const sam = await as(ctx, 'p-sam', '/inspect/BB-112');
    await sam.getByText('Housing submitted your move-out').waitFor();
    check('The student sees the reason too', /Moved out on Nov 7/.test(await sam.locator('main').innerText()));
  });

  await step('a finished room and a disputed charge', async (ctx) => {
    const page = await as(ctx, 'p-admin', '/admin/qr');
    const create = async (building, room) => {
      await page.getByRole('button', { name: /New unit/ }).click();
      await page.getByLabel('Building name').fill(building);
      await page.getByLabel('Room number').fill(room);
      await page.getByLabel('Assigned student').fill('Taylor Kim');
      await page.getByLabel('Student email').fill('taylor.kim@university.edu');
      await page.getByRole('button', { name: 'Create unit' }).click();
    };
    await create('Founders Hall', '304-B');
    await page.getByText(/Created FOUH-304B with its checklist/).waitFor();
    check('A completed room can be given to the next student in the same semester', true);

    await page.goto(`${BASE}/admin`);
    await page.getByTestId('item-row').filter({ hasText: 'Porcelain Sink' }).filter({ hasText: 'FH-304B' }).filter({ hasText: 'Alex' }).getByRole('button', { name: /Inspect side-by-side/ }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel(/Comment/).fill('New crack, charged.');
    await dlg.getByLabel(/Fine if billable/).fill('4500');
    await dlg.getByRole('button', { name: /Approve Billable Fine/ }).click();
    await page.getByText(/can be kept or lowered, not raised above \$120\.00/).waitFor();
    check('A disputed charge cannot be raised', true);
  });

  await step('the report and the AI', async (ctx) => {
    const page = await as(ctx, 'p-admin', '/admin');
    // Priya's room, before anyone has decided anything
    await page.getByTestId('unit-card').filter({ hasText: 'BB-118' }).getByRole('button', { name: /Run Nemotron Review/ }).click();
    const dlg = page.getByRole('dialog');
    await dlg.getByRole('button', { name: /Run Nemotron Review/ }).click();
    await dlg.getByTestId('ai-mode').waitFor({ timeout: 15_000 });
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem(k));
      for (const i of s.items) if (i.unit_id === 'u-bb118') Object.assign(i, { condition_status: 'UNREVIEWED', estimated_fine: 0, admin_comments: null, reviewed_at: null });
      localStorage.setItem(k, JSON.stringify(s));
    }, KEY);
    const said = async (text) => { await page.locator('.print-area section').nth(3).waitFor(); return page.getByText(text).count(); };
    await page.goto(`${BASE}/report/BB-118`);
    await page.getByText(/Nemotron suggested/).first().waitFor();
    check('Report: a suggestion nobody acted on is not called approved', (await said(/admin-approved/)) === 0 && (await said(/not reviewed by housing yet/)) === 4);

    await page.goto(`${BASE}/admin`);
    await page.getByTestId('unit-card').filter({ hasText: 'BB-118' }).getByRole('button', { name: /Run Nemotron Review/ }).click();
    const desk = page.getByRole('dialog').getByTestId('ai-item-card').filter({ hasText: 'Study Desk' });
    await desk.getByRole('button', { name: 'Apply suggestion' }).click();
    await desk.getByText('Applied').waitFor();
    await page.goto(`${BASE}/report/BB-118`);
    await page.getByText(/Nemotron suggested/).first().waitFor();
    check('...and one that was applied is', (await said(/admin-approved: Nemotron/)) === 1 && (await said(/not reviewed by housing yet/)) === 3);
  });

  await browser.close();
  const failed = results.filter(([ok]) => !ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed; page errors: ${problems.length ? problems.join(' | ') : 'none'}`);
  process.exit(failed || problems.length ? 1 : 0);
})();
