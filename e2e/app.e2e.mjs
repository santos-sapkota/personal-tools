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
  const parts = {
    everydayUse,
    exampleOnEveryScreen,
    offlineUse,
    syncTwoDevices,
    rentMonth,
    rentSync,
    rentExample,
  };
  const chosen = process.argv[2] ? [parts[process.argv[2]]] : Object.values(parts);
  await Promise.all(chosen.map((part) => part()));
  assert.deepEqual(problems, []);
  console.log('Everything worked.');
} finally {
  if (problems.length) console.error(problems);
  await browser.close();
  await server.close();
}

async function openApp(google, tool = 'money') {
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
  await page.goto(`${address}#/${tool}`);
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
      if (label === 'Details') {
        await form.locator('summary', { hasText: 'Details' }).click();
        await fill(value);
        continue;
      }
      const chip = form.getByRole('group', { name: label, exact: true });
      if (Array.isArray(value) && (await chip.count())) {
        const more = chip.getByRole('button', { name: 'More…' });
        if (await more.count()) await more.click();
        await chip.getByRole('button', { name: value[0], exact: true }).click();
        continue;
      }
      if (Array.isArray(value)) await field(label).selectOption({ label: value[0] });
      else await field(label).fill(value);
    }
  }
  async function submit(name) {
    await form.getByRole('button', { name, exact: true }).click();
    await form.waitFor({ state: 'detached' });
  }
  /** Adds an entry from Home. "what" is Spent, Received, or a line from the Other list. */
  async function addEntry(what, values) {
    await goTo('Home');
    if (what === 'Spent' || what === 'Received') await button(what).click();
    else {
      await button('Other').click();
      await form.getByRole('button', { name: new RegExp(`^${what}`) }).click();
    }
    const usual = { Spent: ['Food'], Received: ['Salary'] }[what];
    await fill(usual ? { Category: usual, ...values } : values);
    await submit('Save');
  }
  /** Settings, with its backup rows open. */
  async function goToBackups() {
    await goTo('Settings');
    const group = page.locator('details', { hasText: 'Backup, export and erase' });
    if ((await group.getAttribute('open')) === null) await group.locator('summary').first().click();
  }
  const inAccounts = () => page.locator('.totals b').innerText();
  const picture = (name) => page.screenshot({ path: `${OUTPUT}${name}.png`, fullPage: true });
  return { button, goTo, form, field, fill, submit, addEntry, goToBackups, inAccounts, picture };
}

async function everydayUse() {
  const app = await openApp();
  const { page, button, goTo, goToBackups, form, fill, submit, addEntry, inAccounts } = app;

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
  assert.equal(await inAccounts(), 'Rs 1,05,000');

  // One of each kind of entry
  await addEntry('Received', { Amount: '90000', Category: ['Salary'] });
  await addEntry('Spent', { Amount: '450.50', Category: ['Food'], Note: 'Lunch' });
  await addEntry('I’m keeping someone’s money', {
    Amount: '52000',
    Person: 'Mum',
    Details: { 'What is it about?': 'Rent' },
  });
  await addEntry('I gave money', { Amount: '10000', Person: 'Dad' });
  await addEntry('I lent money', { Amount: '3000', Person: 'Hari' });
  await addEntry('An old debt', {
    'Which way?': ['I owe them'],
    Amount: '7000',
    Person: 'Sita',
  });
  assert.equal(await inAccounts(), 'Rs 2,33,550');
  await page
    .locator('summary', { hasText: 'Yours after debts' })
    .getByText('Rs 1,74,550')
    .waitFor();
  await addEntry('We split a bill', {
    'Whole bill': '900',
    'Shared with': 'Asha, bikash',
    Category: ['Food'],
  });

  // Mistakes are explained, and the form stays open
  await button('Spent').click();
  await form.getByRole('button', { name: 'Save' }).click();
  await form.getByText('Enter an amount above zero.').waitFor();
  await fill({ Amount: '5' });
  await form.getByRole('button', { name: 'Save' }).click();
  await form.getByText('Choose a category.').waitFor();
  await fill({ Category: ['Other'] });
  await form.getByRole('button', { name: 'Save' }).click();
  await form.getByText('Add a note').waitFor();

  // Choosing the wrong thing first loses nothing, and the details open
  await form.getByRole('button', { name: 'Change' }).click();
  await form.getByRole('button', { name: /^I spent money/ }).click();
  assert.equal(await form.getByLabel('Amount').inputValue(), '5');
  await form.locator('summary').click();
  await page.screenshot({ path: `${OUTPUT}form.png` });
  const [note, date] = await Promise.all(
    ['Note', 'Date'].map((name) => form.getByLabel(name).boundingBox()),
  );
  assert.ok(note.y + note.height <= date.y, 'Date and note overlap');
  await submit('Cancel');

  // Pass on rent, close a debt, rename a person
  await goTo('People');
  await page.getByRole('link', { name: /^Mum/ }).click();
  await button('I passed it on').click();
  assert.equal(await form.getByLabel('Amount').inputValue(), '52000');
  await submit('Save');
  await page.getByText('All settled.').waitFor();
  await page.goBack();
  await page.getByRole('link', { name: /^Sita/ }).click();
  await button('Settle without paying').click();
  await page.getByText('Settled. No account changed.').waitFor();
  await button('Rename').click();
  await fill({ 'New name': 'Sita Di' });
  await submit('Save name');
  await page.getByRole('heading', { name: 'Sita Di' }).waitFor();

  // Everything is still there after closing the app
  await page.reload();
  await goTo('Home');
  assert.equal(await inAccounts(), 'Rs 1,80,650');

  // Edit, delete and undo
  await goTo('History');
  await page.getByLabel('Search entries').fill('lunch');
  await button(/^Lunch/).click();
  await fill({ Amount: '500' });
  await submit('Save');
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
  await page.getByRole('link', { name: /^Family/ }).click();
  await page.getByText('Rs 10,000').first().waitFor();
  await goTo('Reports');
  await page.getByRole('link', { name: /^Where it all went/ }).click();
  await page.getByText('is still yours').waitFor();

  // Backup, Excel, erase and open again
  await goTo('Home');
  const before = await inAccounts();
  await goToBackups();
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
  assert.equal(await inAccounts(), before);

  // A second tab follows along
  const second = await app.context.newPage();
  await second.goto(`${address}#/money`);
  await second.getByText(before).first().waitFor();
  await addEntry('Spent', { Amount: '100' });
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
  const app = await openApp();
  const { context, page, button, goTo } = app;
  await button('Try it with example data').click();
  await page.getByText('This is example data').waitFor();

  const sizes = { phone: [390, 844], small: [340, 700], computer: [1280, 900] };
  for (const [size, [width, height]] of Object.entries(sizes)) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: size === 'small' ? 'dark' : 'light' });
    await goTo('Home');
    await check(app, 'home', size);
    await button('Spent').click();
    await checkForm(app, 'add entry', size);
    await button('Other').click();
    await checkForm(app, 'what happened', size);
    await goTo('People');
    await check(app, 'people', size);
    await page.getByRole('link', { name: /^Maya/ }).click();
    await page.getByRole('heading', { name: 'Maya' }).waitFor();
    await check(app, 'person', size);
    await goTo('History');
    await check(app, 'entries', size);
    await button(/^Taxi/).first().click();
    await checkForm(app, 'edit entry', size);
    await goTo('Settings');
    await check(app, 'settings', size);
    await app.goToBackups();
    await button(/^Clear the example data/).click();
    await checkForm(app, 'clear', size);
    await button(/^Monthly budgets/).click();
    await checkForm(app, 'budgets', size);
    await goTo('Reports');
    await check(app, 'reports', size);
    for (const report of ['Where it all went', 'Last 6 months', 'Family', 'Trips and projects']) {
      await goTo('Reports');
      await page.getByRole('link', { name: new RegExp(`^${report}`) }).click();
      await page.getByRole('heading', { name: report }).waitFor();
      await check(app, `report ${report}`, size);
    }
  }
  await context.close();
}

async function offlineUse() {
  const { context, page, addEntry, button, inAccounts, form } = await openApp();
  await button('Try it with example data').click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  const before = await inAccounts();
  await addEntry('Spent', { Amount: '50' });
  await page.reload();
  assert.notEqual(await inAccounts(), before);

  await page.goto(address + '#/money/add');
  await form.getByText('What happened?').waitFor();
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
  assert.equal(await computer.inAccounts(), 'Rs 1,000');

  // Both add something, then both have both
  await phone.addEntry('Spent', { Amount: '100', Note: 'Lunch' });
  await computer.addEntry('Received', { Amount: '500' });
  await phone.button('Sync, changes waiting').waitFor();
  await phone.picture('sync waiting');
  await syncAgain(phone);
  await syncAgain(computer);
  await syncAgain(phone);
  for (const device of [phone, computer]) {
    assert.equal(await device.inAccounts(), 'Rs 1,400');
  }

  // Both edit the same entry: the later edit wins. Then a deletion reaches the other device.
  for (const [device, amount] of [
    [computer, '200'],
    [phone, '300'],
  ]) {
    await device.goTo('History');
    await device.button(/^Lunch/).click();
    await device.fill({ Amount: amount });
    await device.submit('Save');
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
  await phone.addEntry('Received', { Amount: '50', Into: ['Pocket'] });
  await syncAgain(computer);
  await syncAgain(phone);
  await syncAgain(computer);
  await computer.page.locator('summary', { hasText: 'Pocket' }).waitFor();
  assert.equal(await computer.inAccounts(), await phone.inAccounts());

  // A failed upload loses nothing, and the next sync finishes the job
  await phone.addEntry('Received', { Amount: '7' });
  google.failNextUpload = true;
  await syncButton(phone).click();
  await phone.page.getByText('Google Drive had a problem').waitFor();
  await phone.button('Sync, changes waiting').waitFor();
  await syncAgain(phone);

  // Opening a backup makes a new set of records, so each device asks which to keep
  await phone.goToBackups();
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

  const before = await computer.inAccounts();
  await syncButton(computer).click();
  await computer.form.getByLabel(/^Google Drive/).check();
  await computer.submit('Keep these');
  await computer.page.getByText('This is example data').waitFor();
  await computer.button('Undo').click();
  await computer.page.getByText('This is example data').waitFor({ state: 'detached' });
  assert.equal(await computer.inAccounts(), before);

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

/* ----- Rent manager ----- */

async function rentMonth() {
  const app = await openApp(undefined, 'rent');
  const { page, button, goTo, form, field, fill, submit } = app;
  const due = async (row) =>
    page.getByRole('link', { name: row }).locator('.row-value b').innerText();
  const setRate = async (name, amount) => {
    await page.locator('summary', { hasText: new RegExp(`^${name}`) }).click();
    await button('Set the rate').click();
    await form.locator('input').first().fill(amount);
    await field('Starts from').selectOption('Baisakh');
    await submit('Save rate');
  };

  // Two floors, one with milk
  for (const [name, rent, takesMilk] of [
    ['Ground floor', '10000', false],
    ['Top floor', '12000', true],
  ]) {
    if (takesMilk) await goTo('Floors');
    await button('Add a floor').click();
    await form.getByLabel('Floor', { exact: true }).fill(name);
    await fill({ 'Rent for a month': rent, 'First month': ['Baisakh'] });
    await field('Meter reading when').fill('100');
    if (takesMilk) await field('Milk').check();
    await submit('Add floor');
  }
  await goTo('Rates');
  await setRate('Electricity', '10');
  await setRate('VAT', '5');
  await setRate('Milk', '100');
  await setRate('Trash', '500');

  // A reading that can't be right is explained
  await goTo('Bills');
  await page.getByRole('link', { name: /^Top floor/ }).click();
  await button('Add reading').click();
  await field('Meter reading now').fill('90');
  await form.getByRole('button', { name: 'Save bill' }).click();
  await form.getByText('can’t be lower than the last one, 100').waitFor();
  await field('Meter reading now').fill('150');
  await field(/^Milk/).first().fill('20');
  await form.getByText('so 50 units').waitFor();
  await form.getByText('Rs 15,025').waitFor();
  await submit('Save bill');
  await page.getByText('बत्ती (150 - 100) - (50 * 10) = 500 + 5%(25) = 525').waitFor();
  await page.getByText('जम्मा - 15,025').waitFor();

  // Share it, then pay a little more
  await download(page, () => button('Share picture').click(), 'rent note.png');
  await button('Mark as paid').click();
  await field('Amount received').fill('15100');
  await form.getByText('Rs 75 extra').waitFor();
  await submit('Save payment');
  await page.getByText('Rs 75 comes off the next bill.').waitFor();
  await page.getByRole('link', { name: /^‹ (?!Rent)/ }).click();
  assert.equal(await due(/^Top floor/), 'Rs 15,025');

  // Next month takes the extra off, and a corrected rate leaves the paid bill alone
  await button('Next month').click();
  await page.getByRole('link', { name: /^Top floor/ }).click();
  await button('Add reading').click();
  await field('Meter reading now').fill('150');
  await form.getByText('Was the meter read?').waitFor();
  await field(/^Milk/).first().fill('0');
  await submit('Save bill');
  await page.getByText('Advance - 75').waitFor();
  await page.getByText('जम्मा - 12,425').waitFor();

  // Add an item, then switch how two of them are charged from this month on
  await goTo('Rates');
  await button('Add an item').click();
  await form.getByLabel('Name', { exact: true }).fill('Internet');
  await fill({ 'Name on the note': 'इन्टरनेट', 'Rupees a month': '700' });
  await field('Ground floor').uncheck();
  await submit('Add item');
  await page.getByText('Fixed each month · Top floor').waitFor();
  const switchType = async (name, type, label, amount) => {
    await page.locator('summary', { hasText: new RegExp(`^${name}`) }).click();
    await button('Add a new rate').click();
    await fill({ 'How it’s charged': [type] });
    await form.getByRole('textbox', { name: label }).first().fill(amount);
    await submit('Save rate');
    await page.locator('summary', { hasText: new RegExp(`^${name}`) }).click();
  };
  await switchType('Internet', 'For each one, by quantity', 'Rupees each', '30');
  await goTo('Bills');
  await button('Next month').click();
  await page.getByRole('link', { name: /^Top floor/ }).click();
  await button('Change this bill').click();
  await field('Internet').fill('4');
  await submit('Save bill');
  await page.getByText('इन्टरनेट - (4 * 30) = 120').waitFor();
  await page.getByText('जम्मा - 12,545').waitFor();
  await goTo('Rates');
  await switchType('Internet', 'Percent of electricity', 'Percent', '10');
  await page.getByText('Percent of electricity · Top floor').waitFor();

  // A new tenant in the middle of the next month shares it with the old one
  await goTo('Floors');
  await page.getByRole('link', { name: /^Ground floor/ }).click();
  await button('New tenant moves in').click();
  await fill({ 'Rent for a month': '14000', 'When in the month': ['In the middle, so half rent'] });
  await submit('Add tenant');
  await goTo('Bills');
  await page
    .getByRole('link', { name: /^Ground floor/ })
    .nth(1)
    .waitFor();

  // Everything survives a backup
  await goTo('Settings');
  const backup = await download(page, () => button(/^Save a backup/).click(), 'rent.json');
  await button(/^Erase everything/).click();
  await submit('Erase everything');
  await page.getByText('Let’s set up your floors').waitFor();
  const picker = page.waitForEvent('filechooser');
  await button('Open a backup').click();
  await (await picker).setFiles(backup);
  await submit('Open backup');
  assert.equal(await due(/^Top floor/), 'Rs 15,025');
  await app.context.close();
}

async function rentSync() {
  const google = fakeGoogle(address);
  const phone = await openApp(google, 'rent');
  const computer = await openApp(google, 'rent');
  const syncAgain = async (device) => {
    await device.button(/^Sync/).click();
    await device.button('Sync').waitFor();
  };
  const openTopFloor = async (device) => {
    await device.goTo('Bills');
    await device.page.getByRole('link', { name: /^Top floor/ }).click();
  };
  const enterReading = async (device, open, reading) => {
    await device.button(open).click();
    await device.field('Meter reading now').fill(reading);
    await device.submit('Save bill');
  };

  // The phone starts the file. The computer, still empty, gets everything from it.
  await phone.button('Add a floor').click();
  await phone.form.getByLabel('Floor', { exact: true }).fill('Top floor');
  await phone.fill({ 'Rent for a month': '10000', 'Meter reading when': '100' });
  await phone.submit('Add floor');
  await phone.goTo('Settings');
  await phone.button(/^Sync with Google Drive/).click();
  await phone.page.getByText('Last synced').waitFor();
  assert.ok(phone.page.url().endsWith('#/rent/settings'));
  await phone.picture('rent sync settings');
  await computer.picture('rent sync setup');
  await computer.button('Get them from Google Drive').click();
  await computer.page.getByText('Now using the records from Google Drive').waitFor();

  // A bill made on the phone reaches the computer, and its correction comes back
  await openTopFloor(phone);
  await enterReading(phone, 'Add reading', '150');
  await phone.button('Sync, changes waiting').waitFor();
  await syncAgain(phone);
  await syncAgain(computer);
  await openTopFloor(computer);
  await computer.page.getByText('(150 - 100)').waitFor();
  await enterReading(computer, 'Change this bill', '160');
  await syncAgain(computer);
  await syncAgain(phone);
  await phone.page.getByText('(160 - 100)').waitFor();

  // Opening a backup makes a separate set, so the person chooses
  await computer.goTo('Settings');
  await computer.button(/^Erase everything/).click();
  await computer.submit('Erase everything');
  await computer.button('Undo').click();
  await computer.page.getByText('Rs 10,000').first().waitFor();
  await computer.goTo('Settings');
  await computer.button(/^Erase everything/).click();
  await computer.submit('Erase everything');
  await computer.button('Try it with example data').click();
  await computer.goTo('Settings');
  await computer.button(/^Sync with Google Drive/).click();
  await computer.form.getByText('1 floor and 1 bill').waitFor();
  await computer.form.getByLabel(/^Google Drive/).check();
  await computer.submit('Keep these');
  await openTopFloor(computer);
  await computer.page.getByText('(160 - 100)').waitFor();

  // Money manager keeps its own file in the same Drive
  await phone.page.goto(`${address}#/money`);
  await phone.button('Bank or debit card').click();
  await phone.fill({ Name: 'My bank', 'Balance right now': '1000' });
  await phone.submit('Save account');
  await phone.goTo('Settings');
  await phone.button(/^Sync with Google Drive/).click();
  await phone.page.getByText('Last synced').waitFor();
  assert.deepEqual(google.files.map((file) => file.tool).sort(), ['money-manager', 'rent-manager']);
  await phone.context.close();
  await computer.context.close();
}

async function rentExample() {
  const app = await openApp(undefined, 'rent');
  const { context, page, button, goTo } = app;
  await button('Try it with example data').click();
  const sizes = { phone: [390, 844], small: [340, 700], computer: [1280, 900] };
  for (const [size, [width, height]] of Object.entries(sizes)) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: size === 'small' ? 'dark' : 'light' });
    await goTo('Bills');
    await check(app, 'rent bills', size);
    await page
      .getByRole('link', { name: /^First floor/ })
      .first()
      .click();
    await button('Add reading').click();
    await checkForm(app, 'rent reading', size);
    await goTo('Bills');
    await button('Previous month').click();
    await check(app, 'rent last month', size);
    await page
      .getByRole('link', { name: /^First floor/ })
      .first()
      .click();
    await button('Share picture').waitFor();
    await check(app, 'rent bill', size);
    await button('Mark as paid').click();
    await checkForm(app, 'rent payment', size);
    await goTo('Floors');
    await check(app, 'rent floors', size);
    await page.getByRole('link', { name: /^Top floor/ }).click();
    await button('New tenant moves in').waitFor();
    await check(app, 'rent floor', size);
    await button('Edit').click();
    await checkForm(app, 'rent floor', size);
    await button('New tenant moves in').click();
    await checkForm(app, 'rent tenant', size);
    await goTo('Rates');
    await page.locator('summary', { hasText: 'VAT' }).click();
    await check(app, 'rent rates', size);
    await button('Add a new rate').click();
    await checkForm(app, 'rent rate', size);
    await button('Edit item').click();
    await checkForm(app, 'rent edit item', size);
    await button('Add an item').click();
    await checkForm(app, 'rent add item', size);
    await goTo('Settings');
    await check(app, 'rent settings', size);
    await page.getByRole('link', { name: /see all tools/ }).click();
    await page.getByRole('heading', { name: 'My tools' }).waitFor();
    await check(app, 'tools', size);
    await page.getByRole('link', { name: /^Rent manager/ }).click();
  }
  await context.close();
}

/* ----- Looking at every screen ----- */

async function check({ page, picture }, screen, size) {
  const isTooWide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  if (isTooWide) problems.push(`${screen} is too wide on ${size}`);
  await picture(`${size} ${screen}`);
}
// Each button's text must fit inside it, on one line.
async function checkForm({ page }, name, size) {
  const form = page.getByRole('dialog');
  const last = form.getByRole('button', { name: 'Cancel' });
  await last.scrollIntoViewIfNeeded();
  const squeezed = await form.locator('button:not(.row)').evaluateAll((buttons) =>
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
