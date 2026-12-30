# Personal tools
One installable offline app (PWA) with several tools inside. Code only: never put backups, exports or any real records in this folder.

- `app/index.html` lists the tools, and opens the only one directly while there is just one. `app/sw.js` keeps every tool offline. Fonts and icons are shared.
- To add a tool: give it its own folder in `app/`, its own database name, and a line in the list in `app/index.html`.
- `app/money/` Money manager. `core.js` money rules, `store.js` device database, `app.js` screens.
- `npm test` checks the money rules. `npm run build` writes `dist/` (host this over HTTPS) and `preview/index.html` (one page for trying it).
- `test/screens.e2e.mjs` drives the built app in Chromium (needs playwright-core and CH=path to Chromium).
- Records are `{k, v, u}`: key, value (null once deleted), time changed. Google Drive sync should merge them by the newest `u`.
- Backup file: `{app:'money-manager', v:1, saved, records:[…]}`. The 1 January opening balances can be delivered as one of these.
