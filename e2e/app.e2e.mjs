/*
 * Uses the built app in a real browser, the way a person would.
 *   CHROME=/path/to/chrome npm run e2e
 * Add the name of one part, such as "-- syncTwoDevices", to run only that.
 * Google is played by e2e/fakeGoogle.mjs, so nothing reaches a real Drive.
 * Screenshots go to e2e/output.
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { fakeGoogle } from './fakeGoogle.mjs';

const OUTPUT = new URL('./output/', import.meta.url).pathname;
mkdirSync(OUTPUT, { recursive: true });

// A build of its own, because sync only shows once there is a Google client ID.
process.env.VITE_GOOGLE_CLIENT_ID = 'test-client';
const outDir = `${OUTPUT}app`;
await build({ build: { outDir, emptyOutDir: true }, logLevel: 'error' });
const server = await preview({ build: { outDir }, preview: { port: 4180 } });
const address = 'http://localhost:4180/personal-tools/';
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const problems = [];

try {
  const parts = { everydayUse, exampleOnEveryScreen, offlineUse, syncTwoDevices };
  const chosen = process.argv[2] ? [parts[process.argv[2]]] : Object.values(parts);
  await Promise.all(chosen.map((part) => part()));
  assert.deepEqual(problems, []);
  console.log('Everything worked.');
} finally {
  if (problems.length) console.error(problems);
  await browser.close();
  await server.close();
}

async function openApp(google) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'Asia/Kathmandu',
  });
  await google?.connect(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    const isGoogle = message.location().url.startsWith('https://www.googleapis.com'); // Refused on purpose.
    if (message.type() === 'error' && !isGoogle) problems.push(message.text());
  });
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

async function syncTwoDevices() {
  const google = fakeGoogle(address);
  const phone = await openApp(google);
  const computer = await openApp(google);
  const isSynced = (device) =>
    device.page
      .getByRole('status')
      .getByText(/^Synced/)
      .waitFor();
  const syncButton = (device) => device.button(/^Sync/);
  const syncAgain = async (device) => {
    await syncButton(device).click();
    await device.button('Sync').waitFor(); // Named "Syncing" until it's done.
    await isSynced(device);
  };
  const hasLunch = (device, amount) => device.button(new RegExp(`^Lunch.*${amount}`)).waitFor();

  // Saying no to Google changes nothing
  await phone.button('Bank or debit card').click();
  await phone.fill({ Name: 'My bank', 'Balance right now': '1000' });
  await phone.submit('Save account');
  await phone.goTo('Settings');
  google.refuseNext = true;
  await phone.button(/^Sync with Google Drive/).click();
  await phone.page.getByText('Google sign-in was cancelled').waitFor();

  // The first device starts the file, and a new one gets everything from it
  await phone.button(/^Sync with Google Drive/).click();
  await isSynced(phone);
  assert.ok(!phone.page.url().includes('token'), 'The pass stays in the address');
  assert.ok(phone.page.url().endsWith('#/money/settings'));
  await phone.page.getByText('Last synced').waitFor();
  await phone.picture('sync settings');
  await computer.picture('sync setup');
  await computer.button('Get them from Google Drive').click();
  await computer.page.getByText('Now using the records from Google Drive').waitFor();
  assert.equal(await computer.total('In accounts'), 'Rs 1,000');

  // Both add something, then both have both
  await phone.addEntry('Expense', { Amount: '100', Note: 'Lunch' });
  await computer.addEntry('Income', { Amount: '500' });
  await phone.button('Sync, changes waiting').waitFor();
  await phone.picture('sync waiting');
  await syncAgain(phone);
  await syncAgain(computer);
  await syncAgain(phone);
  for (const device of [phone, computer]) {
    assert.equal(await device.total('In accounts'), 'Rs 1,400');
  }

  // Both edit the same entry: the later edit wins. Then a deletion reaches the other device.
  for (const [device, amount] of [
    [computer, '200'],
    [phone, '300'],
  ]) {
    await device.goTo('Entries');
    await device.button(/^Lunch/).click();
    await device.fill({ Amount: amount });
    await device.submit('Save changes');
  }
  await syncAgain(phone);
  await syncAgain(computer);
  await hasLunch(computer, 300);
  await computer.button(/^Lunch/).click();
  await computer.submit('Delete');
  await syncAgain(computer);
  await syncAgain(phone);
  await phone.button(/^Lunch/).waitFor({ state: 'detached' });

  // An entry on an account the other device deleted keeps the account
  await phone.goTo('Home');
  await phone.button('Add account').click();
  await phone.fill({ Name: 'Pocket' });
  await phone.submit('Save account');
  await syncAgain(phone);
  await syncAgain(computer);
  await computer.goTo('Home');
  await computer.page.locator('summary', { hasText: 'Pocket' }).click();
  await computer.button('Edit').click();
  await computer.submit('Delete');
  await phone.addEntry('Income', { Amount: '50', Into: ['Pocket (Rs 0)'] });
  await syncAgain(computer);
  await syncAgain(phone);
  await syncAgain(computer);
  await computer.page.locator('summary', { hasText: 'Pocket' }).waitFor();
  assert.equal(await computer.total('In accounts'), await phone.total('In accounts'));

  // A failed upload loses nothing, and the next sync finishes the job
  await phone.addEntry('Income', { Amount: '7' });
  google.failNextUpload = true;
  await syncButton(phone).click();
  await phone.page.getByText('Google Drive had a problem').waitFor();
  await phone.button('Sync, changes waiting').waitFor();
  await syncAgain(phone);

  // Opening a backup makes a new set of records, so each device asks which to keep
  await phone.goTo('Settings');
  await phone.button(/^Erase everything/).click();
  await phone.submit('Erase everything');
  await phone.button('Try it with example data').click();
  await phone.goTo('Settings');
  await phone.button(/^Sync with Google Drive/).click();
  await phone.form.getByText('Which records do you want?').waitFor();
  await phone.page.screenshot({ path: `${OUTPUT}sync choose.png` });
  await phone.form.getByRole('button', { name: 'Keep these' }).click();
  await phone.form.getByText('Choose which records to keep.').waitFor();
  await phone.form.getByLabel(/^This device/).check();
  await phone.submit('Keep these');
  await isSynced(phone);

  const before = await computer.total('In accounts');
  await syncButton(computer).click();
  await computer.form.getByLabel(/^Google Drive/).check();
  await computer.submit('Keep these');
  await computer.page.getByText('This is example data').waitFor();
  await computer.button('Undo').click();
  await computer.page.getByText('This is example data').waitFor({ state: 'detached' });
  assert.equal(await computer.total('In accounts'), before);

  // The pass runs out: Google is asked again, with the same account
  google.endPasses();
  await syncButton(computer).click();
  await computer.page.getByText('Please sign in to Google again.').waitFor();
  await syncButton(computer).click();
  await computer.form.getByText('Which records do you want?').waitFor();
  assert.equal(google.lastEmail, 'me@example.com');

  // An answer that we didn't ask for is ignored
  await computer.page.goto('about:blank');
  await computer.page.goto(`${address}#access_token=stolen&state=wrong&expires_in=3600`);
  await computer.page.getByText('That sign-in didn’t finish here').waitFor();
  assert.ok(!computer.page.url().includes('stolen'));
  assert.equal(google.files.length, 1);
  await phone.context.close();
  await computer.context.close();
}
