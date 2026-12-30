/*
 * Uses the built app in a real browser, the way a person would.
 *   npm run build && CHROME=/path/to/chrome npm run e2e
 * Screenshots go to e2e/output.
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const OUTPUT = new URL('./output/', import.meta.url).pathname;
mkdirSync(OUTPUT, { recursive: true });

const server = await preview({ preview: { port: 4180 } });
const address = 'http://localhost:4180/personal-tools/';
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const problems = [];

try {
  await Promise.all([everydayUse(), exampleOnEveryScreen()]);
  await offlineUse();
  assert.deepEqual(problems, []);
  console.log('Everything worked.');
} finally {
  if (problems.length) console.error(problems);
  await browser.close();
  await server.close();
}

async function openApp() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'Asia/Kathmandu',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto(address);
  return { context, page, ...actions(page) };
}

function actions(page) {
  const button = (name, exact = true) => page.getByRole('button', { name, exact });
  const goTo = (tab) => page.getByRole('link', { name: tab, exact: true }).click();
  const form = page.locator('dialog');
  const field = (label) => form.getByLabel(label);

  /** Fills in a form by its labels. Values as [text] choose from a list. */
  async function fill(values) {
    for (const [label, value] of Object.entries(values)) {
      if (Array.isArray(value)) await field(label).selectOption({ label: value[0] });
      else await field(label).fill(value);
    }
  }
  async function submit(name) {
    await form.getByRole('button', { name, exact: true }).click();
    await form.waitFor({ state: 'detached' });
  }
  async function addEntry(tab, values, whatHappened) {
    await goTo('Home');
    await button('Add entry').click();
    await form.getByRole('button', { name: tab, exact: true }).click();
    if (whatHappened) await field('What happened?').selectOption({ label: whatHappened });
    await fill(values);
    await submit('Add entry');
  }
  const total = (name) =>
    page.locator('.totals-pair p', { hasText: name }).locator('b').innerText();
  const picture = (name) => page.screenshot({ path: `${OUTPUT}${name}.png`, fullPage: true });
  return { button, goTo, form, field, fill, submit, addEntry, total, picture };
}

async function everydayUse() {
  const app = await openApp();
  const { page, button, goTo, form, fill, submit, addEntry, total } = app;

  // Set up accounts
  assert.equal(await page.getByLabel('Main currency').inputValue(), 'NPR');
  await button('Bank or debit card').click();
  await fill({ Name: 'Bank A', 'Balance right now': '1,00,000' });
  await submit('Save account');
  for (const [kind, name, label, amount] of [
    ['Savings', 'Travel', 'Balance right now', '5000'],
    ['Shares, at the price you paid', 'My shares', 'What you paid', '20000'],
  ]) {
    await button('Add account').click();
    await fill({ Kind: [kind] });
    await fill({ Name: name, [label]: amount });
    await submit('Save account');
  }
  assert.equal(await total('In accounts'), 'Rs 1,05,000');

  // One of each kind of entry
  await addEntry('Income', { Amount: '90000', Category: ['Salary'] });
  await addEntry('Expense', { Amount: '450.50', Category: ['Food'], Note: 'Lunch' });
  await addEntry(
    'People',
    { Amount: '52000', Person: 'Mum', Topic: 'Rent' },
    'I’m holding money for someone',
  );
  await addEntry('People', { Amount: '10000', Person: 'Dad' }, 'I gave money, it won’t come back');
  await addEntry('People', { Amount: '3000', Person: 'Hari' }, 'I lent money, it will come back');
  await addEntry(
    'People',
    { 'Which way?': ['I owe them'], Amount: '7000', Person: 'Sita' },
    'Old balance from before',
  );
  assert.equal(await total('In accounts'), 'Rs 2,33,550');
  assert.equal(await total('Really yours'), 'Rs 1,74,550');
  await addEntry(
    'People',
    { 'Whole bill': '900', 'Shared with': 'Asha, bikash' },
    'We split a bill',
  );

  // Mistakes are explained, and the form stays open
  await button('Add entry').click();
  await form.getByRole('button', { name: 'Add entry' }).click();
  await form.getByText('Enter an amount above zero.').waitFor();
  await fill({ Amount: '5', Category: ['Other'] });
  await form.getByRole('button', { name: 'Add entry' }).click();
  await form.getByText('Add a note').waitFor();
  await page.screenshot({ path: `${OUTPUT}form.png` });
  const boxes = await Promise.all(
    ['Date', 'Note'].map((name) => form.getByLabel(name).boundingBox()),
  );
  assert.ok(boxes[0].y + boxes[0].height <= boxes[1].y, 'Date and note overlap');
  await submit('Cancel');

  // Pass on rent, close a debt, rename a person
  await goTo('People');
  await page.getByRole('link', { name: /^Mum/ }).click();
  await button('Pass on').click();
  assert.equal(await form.getByLabel('Amount').inputValue(), '52000');
  await submit('Add entry');
  await page.getByText('Nothing open.').waitFor();
  await page.goBack();
  await page.getByRole('link', { name: /^Sita/ }).click();
  await button('Close without paying').click();
  await page.getByText('Closed. No account changed.').waitFor();
  await button('Rename').click();
  await fill({ 'New name': 'Sita Di' });
  await submit('Save name');
  await page.getByRole('heading', { name: 'Sita Di' }).waitFor();

  // Everything is still there after closing the app
  await page.reload();
  await goTo('Home');
  assert.equal(await total('In accounts'), 'Rs 1,80,650');

  // Edit, delete and undo
  await goTo('Entries');
  await page.getByLabel('Search entries').fill('lunch');
  await button(/^Lunch/).click();
  await fill({ Amount: '500' });
  await submit('Save changes');
  await button(/Rs 500/).click();
  await submit('Delete');
  await page.getByText('Nothing matches.').waitFor();
  await button('Undo').click();
  await button(/Rs 500/).waitFor();

  // Family
  await goTo('Settings');
  await button(/^Family/, false).click();
  await form.getByLabel('Name', { exact: true }).nth(0).fill('Dad');
  await form.getByLabel('Name', { exact: true }).nth(1).fill('Mum');
  await fill({ means: 'Asha' });
  await submit('Save family');
  await goTo('Reports');
  await button('Family').click();
  await page.getByText('Rs 10,000').first().waitFor();
  await button('Where it went').click();
  await page.getByText('is still yours').waitFor();

  // Backup, Excel, erase and open again
  await goTo('Home');
  const before = await total('In accounts');
  await goTo('Settings');
  const backup = await download(page, () => button(/^Save a backup/, false).click(), 'backup.json');
  const csv = await download(page, () => button(/^Export/, false).click(), 'entries.csv');
  assert.match(readFileSync(csv, 'utf8'), /"Lunch"/);
  await button(/^Erase everything/, false).click();
  await submit('Erase everything');
  await page.getByText('Let’s set up your money').waitFor();
  await openBackup({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText('nothing was changed').waitFor();
  await openBackup(backup);
  await submit('Open backup');
  assert.equal(await total('In accounts'), before);

  // A second tab follows along
  const second = await app.context.newPage();
  await second.goto(address);
  await second.getByText(before).first().waitFor();
  await addEntry('Expense', { Amount: '100' });
  await second.getByText(before).first().waitFor({ state: 'detached' });
  await app.context.close();

  async function openBackup(file) {
    const picker = page.waitForEvent('filechooser');
    await button('Open a backup').click();
    await (await picker).setFiles(file);
  }
}

async function download(page, start, name) {
  const [file] = await Promise.all([page.waitForEvent('download'), start()]);
  await file.saveAs(OUTPUT + name);
  return OUTPUT + name;
}

async function exampleOnEveryScreen() {
  const { context, page, button, goTo, picture } = await openApp();
  await button('Try it with example data').click();
  await page.getByText('This is example data').waitFor();

  const sizes = { phone: [390, 844], small: [340, 700], computer: [1280, 900] };
  for (const [size, [width, height]] of Object.entries(sizes)) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: size === 'small' ? 'dark' : 'light' });
    await goTo('Home');
    await check('home', size);
    await button('Add entry').click();
    await checkForm('add entry', size);
    await goTo('People');
    await check('people', size);
    await page.getByRole('link', { name: /^Mira Aunty/ }).click();
    await page.getByRole('heading', { name: 'Mira Aunty' }).waitFor();
    await check('person', size);
    await goTo('Entries');
    await check('entries', size);
    await button(/^Taxi/).first().click();
    await checkForm('edit entry', size);
    await goTo('Settings');
    await check('settings', size);
    await button(/^Clear the example data/).click();
    await checkForm('clear', size);
    await button(/^Monthly budgets/).click();
    await checkForm('budgets', size);
    await goTo('Reports');
    for (const report of ['Month', 'Where it went', '6 months', 'Family', 'Trips']) {
      await button(report).click();
      await check(`report ${report}`, size);
    }
  }
  await context.close();

  async function check(screen, size) {
    const isTooWide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (isTooWide) problems.push(`${screen} is too wide on ${size}`);
    await picture(`${size} ${screen}`);
  }
  // Each button's text must fit inside it, on one line.
  async function checkForm(name, size) {
    const form = page.getByRole('dialog');
    const last = form.getByRole('button', { name: 'Cancel' });
    await last.scrollIntoViewIfNeeded();
    const squeezed = await form.locator('button').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const text = document.createRange();
          text.selectNodeContents(button);
          const inner = text.getBoundingClientRect();
          const outer = button.getBoundingClientRect();
          const isCut = inner.left < outer.left || inner.right > outer.right;
          return isCut || inner.height > 1.8 * parseFloat(getComputedStyle(button).fontSize);
        })
        .map((button) => button.textContent),
    );
    if (squeezed.length) problems.push(`${name} on ${size} squeezes: ${squeezed.join(', ')}`);
    await page.screenshot({ path: `${OUTPUT}${size} form ${name}.png` });
    await last.click();
    await form.waitFor({ state: 'detached' });
  }
}

async function offlineUse() {
  const { context, page, addEntry, button, total, form } = await openApp();
  await button('Try it with example data').click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const before = await total('In accounts');
  await addEntry('Expense', { Amount: '50' });
  await page.reload();
  assert.notEqual(await total('In accounts'), before);

  await page.goto(address + '#/money/add');
  await form.getByText('Add entry').first().waitFor();
  await context.close();
}
