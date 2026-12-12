# Open Budget local (prototype)

Local-first variant of Open Budget. A static PWA with no backend: all
data stays in the browser storage (IndexedDB) of the phone. Single user,
no login. Design choices: `docs/decisions.md`, section "Local-first
prototype".

Features: same screens as the server app. Home (available balance,
month totals, savings and investments, pending expense reports), quick
entry (expense, income, transfer; "Note de frais" toggle), operations
(month grid, filters, search behind 🔍, "À catégoriser" tab), operation
page (edit, project assignment, reimbursement link), projects with
contributions, accounts, purchase list, read-only categories, expense
reports, bank OFX import with learned rules, JSON export and import,
offline use.

## Files

- `index.html`, `style.css` (the server stylesheet plus a few local
  rules at the end), `icon*`.
- `js/app.js`: routing (URL hash) and data migration at start.
- `js/screens-ops.js`: home, entry, operations, expense reports.
- `js/screens-more.js`: projects and the pages of the "Plus" menu.
- `js/datefield.js`: date field (4 choices + day grid), same file as
  `src/open_budget/static/datefield.js`.
- `js/ui.js`: shared HTML helpers. `js/ledger.js`: balances and totals.
- `js/db.js`: IndexedDB wrapper. `js/money.js`: cents parsing and format.
- `js/categories.js`: default categories. `js/backup.js`: export format.
- `js/bank.js`: OFX reading, duplicate check, learned rules.
- `js/feedback.js`: text of the "Envoyer un retour" form.
- `sw.js`: offline cache. Bump `VERSION` at each change.

## Run on the computer

```bash
uv run python -m http.server 8766 --bind 127.0.0.1 --directory local
```

Open <http://localhost:8766>. A service worker needs HTTPS or
`localhost`. To test offline: stop the server, then reload the page.

Tests of the logic (Node 20+):

```bash
node --test local/tests/*.test.mjs
```

## Test on an iPhone

The iPhone needs the files over HTTPS. Two ways:

1. **Hosted**: open <https://debanks69.github.io/open-budget-local/>
   in Safari.
2. **Quick test from the Mac**, if the Mac and the iPhone are on the
   same tailnet: `tailscale serve --bg 8766` on the Mac, then open the
   `https://<mac-name>.<tailnet>.ts.net` URL in Safari. Stop it with
   `tailscale serve reset`. The origin then changes, so this is for tests
   only, not for real data.

Then:

1. In Safari, tap Partager, then "Sur l'écran d'accueil". Install
   **before** you enter data: the Home Screen app has its own storage,
   separate from Safari.
2. Open the app from the icon. Check "Plus" > "Sauvegarde" > "Stockage".
3. Enter some operations, then "Exporter (JSON)" > "Enregistrer dans
   Fichiers".
4. Turn on airplane mode, close and reopen the app: it must work.
5. Restore: "Plus" > "Sauvegarde" > choose the JSON file.

## Deploy

The source of truth is the `local/` folder of the private repo
`debanks69/open-budget`. The public repo `debanks69/open-budget-local`
gets only this folder, and GitHub Pages serves its `main` branch.

1. Bump `VERSION` in `sw.js`, or installed apps keep the old files.
2. Commit in the private repo.
3. From the private repo root, run the script (it checks that `local/`
   is committed, then pushes the subtree to the public repo):

```bash
scripts/publish-local.sh
```

The installed app gets the new version at the second start: the first
start installs the new service worker.

## Data loss risks

- Deleting the app icon deletes the data.
- iOS can evict data that is not in persistent mode.
- A new URL (new host) starts with empty storage: export, then import.

So export often. The entry screen shows a warning after 7 days without
export.
