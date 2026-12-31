# Personal tools

One app that holds my everyday tools. It installs on a phone or computer, works without internet, and keeps its records on the device. Devices can sync through my own Google Drive. Its tools so far are Money manager and Rent manager.

Live at https://santos-sapkota.github.io/personal-tools/

> This repository is public. Never add backups, exports or any real records to it.

Built with **React**, **TypeScript** and **Vite**.

## Run it

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev      # opens the app at the address it prints, and reloads as you edit
npm test         # checks the money rules
npm run check    # checks types and formatting
npm run format   # tidies the formatting
npm run build    # writes the finished app to dist/
```

Pushing to `main` runs the checks and tests, then publishes the app (`.github/workflows/pages.yml`).

## Where things are

```
src/
  main.tsx              Starts the app
  app/                  The shell: list of tools, addresses, update notice
  shared/               Used by every tool: dates, amounts, buttons, forms, styles, Google sign-in
  tools/money/          Money manager
    model/              What an account, an entry and the settings are  ← start here
    rules/              The calculations: balances, reports, who owes whom
    storage/            The device database, backups, sync, Excel export, example data
    state/              Connects the records to the screens
    screens/            One file for each screen and report
    forms/              One file for each form
    components/         Small pieces only this tool uses
  tools/rent/           Rent manager, in the same folders as Money manager
build/                  Offline copy and security policy, added when building
e2e/                    Uses the finished app in a real browser
```

## How it works

```
storage  →  state (useMoney)  →  rules  →  screens
   ↑                                         │
   └──────────── save(changes) ←── forms ←───┘
```

1. `storage/database.ts` loads the saved items.
2. `state/MoneyContext.tsx` turns them into accounts and entries, and works out the totals.
3. A screen calls `useMoney()` and shows what it needs. Screens hold no calculations.
4. A form builds an entry and calls `save()`. Every screen then refreshes by itself.

**The most important file is `rules/effects.ts`.** Its `effectOf(entry)` says what each type of entry does to accounts, people and spending. Every balance and report is built from it, so a rule is only ever changed in one place.

Rent manager works the same way. Its **`rules/bills.ts`** works out every bill, `rules/note.ts` writes the note a tenant receives, and rates are saved with the month they start from, so old bills never change. Everything besides rent is a **charge**: fixed each month, for each electricity unit, by quantity, or a percentage of electricity. The type is part of the rate, so switching it leaves old bills alone too. Its months are Nepali, and `shared/nepaliDates.ts` needs each new year's month lengths added.

## Common changes

| To change                       | Edit                                                                 |
| ------------------------------- | -------------------------------------------------------------------- |
| Words for each type of entry | `tools/money/model/happenings.ts` |
| Icons | `shared/components/Icon.tsx` |
| Categories                      | `tools/money/model/choices.ts`                                       |
| Colours and fonts               | `shared/styles/base.css`                                             |
| What a type of entry does       | `tools/money/rules/effects.ts`                                       |
| The Add entry form              | `tools/money/forms/entry/` (`EntryForm`, `EntryFields`, `draft`)     |
| A report                        | its file in `tools/money/screens/reports/`                           |
| Words on the rent note          | `NOTE_WORDS` in `tools/rent/model/choices.ts`                        |
| Add a new tool, such as shares  | a folder in `src/tools/`, then one line in `src/app/tools.ts`        |

## Saved records

Each account, entry and setting is saved as its own item: `{ key, value, changedAt }`. A deleted item keeps its key with an empty value. This lets sync merge two devices item by item, keeping the newest.

A backup file is `{ app, version, savedAt, items }`. `storage/firstVersion.ts` converts records and backups from the app's first version.

## Sync with Google Drive

Tapping Sync signs in with Google, reads the tool's own file from Drive, such as `Money manager sync.json` or `Rent manager sync.json`, merges it with this device, and saves the result in both places. There is no server.

| File                              | Job                                                              |
| --------------------------------- | ---------------------------------------------------------------- |
| `shared/google/signIn.ts`         | Goes to Google's sign-in page and back                           |
| `shared/google/drive.ts`          | Finds, reads and writes one file in Drive                        |
| `shared/google/clientId.ts`       | Tells Google which app is asking. Sync is hidden while it's empty |
| `shared/sync/driveSync.ts`        | The steps of a sync, and when to ask which records to keep       |
| `shared/sync/merge.ts`            | Joins the items of two devices                                   |
| `shared/sync/SyncContext.tsx`     | Runs a sync and tells the person what happened                   |
| `tools/<tool>/storage/sync.ts`    | The tool's file name, and how its records are read and joined    |

The app may only open files it made itself (`drive.file`), never the rest of the Drive.

To set up Google once:

1. Create a Google Cloud project in Personal mode, and turn on the Google Drive API.
2. Create an OAuth client of type **Web application**.
   - Authorised JavaScript origin: `https://santos-sapkota.github.io`
   - Authorised redirect URI: `https://santos-sapkota.github.io/personal-tools/`
3. Put its client ID in `clientId.ts`. The ID is public. The client secret isn't used, so never add it here.
