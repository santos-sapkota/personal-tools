# Personal tools

One app that holds my everyday tools. It installs on a phone or computer, works without internet, and keeps its records only on the device. Money manager is the first tool.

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
  shared/               Used by every tool: dates, amounts, buttons, forms, styles
  tools/money/          Money manager
    model/              What an account, an entry and the settings are  ← start here
    rules/              The calculations: balances, reports, who owes whom
    storage/            The device database, backups, Excel export, example data
    state/              Connects the records to the screens
    screens/            One file for each screen and report
    forms/              One file for each form
    components/         Small pieces only this tool uses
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

## Common changes

| To change                       | Edit                                                                 |
| ------------------------------- | -------------------------------------------------------------------- |
| Categories                      | `tools/money/model/choices.ts`                                       |
| Colours and fonts               | `shared/styles/base.css`                                             |
| What a type of entry does       | `tools/money/rules/effects.ts`                                       |
| The Add entry form              | `tools/money/forms/entry/` (`EntryForm`, `EntryFields`, `draft`)     |
| A report                        | its file in `tools/money/screens/reports/`                           |
| Add a new tool, such as rent    | a folder in `src/tools/`, then one line in `src/app/tools.ts`        |

## Saved records

Each account, entry and setting is saved as its own item: `{ key, value, changedAt }`. A deleted item keeps its key with an empty value. This lets a later sync merge two devices item by item, keeping the newest.

A backup file is `{ app, version, savedAt, items }`. `storage/firstVersion.ts` converts records and backups from the app's first version.
