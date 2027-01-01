# Own screens, own styles, and changing the skill

## Where to change what

| You want | Change |
|---|---|
| Products, prices, tables, style, texts of the shop | `pos.json`, then `build` |
| A screen or button of your own | `dist/js/custom.js` (loaded last, never touched by the build) |
| Spacing, a colour of one part | `dist/css/custom.css` (the same) |
| How a screen of the skill works, for one client | The file in `dist/js/`. The build sees your change and leaves that file alone from then on; it says so. Such a file gets no more improvements from the skill |
| The same for every client | `assets/app/` in the skill, then the tests below |

## A screen of your own

```js
// dist/js/custom.js
const regulars = [{ name: ['Mrs Sophal', 'អ្នកស្រី សុផល'], cups: 7 }];

addPage({
    route: 'regulars', name: ['Regulars', 'ភ្ញៀវប្រចាំ'], icon: 'star',
    roles: 'cashier manager', // who may open it; leave it out for everybody
    draw: () => `<section class="page"><header class="page-head"><h1>${L('Regulars', 'ភ្ញៀវប្រចាំ')}</h1></header>
        ${regulars.map((r, i) => `<p>${esc(t(r.name))}: <b class="num">${r.cups}</b> ${btn('stampcup', L('One more', 'ថែមមួយ'), { arg: i, icon: 'plus' })}</p>`).join('')}</section>`,
});
ACTS.stampcup = (i) => { regulars[i].cups++; render(); toast(L('Added', 'បានបន្ថែម')); };
```

It gets its place in the menu and the check of the role, and `check.mjs` opens it too. On a phone the menu holds six; more get tight.

How it works: a screen is a function that returns HTML. `render()` draws it again. A button carries `data-act`, and `ACTS` holds what happens; `data-arg` is given to it. There is no framework and no build step in the browser.

| Helper | Does |
|---|---|
| `L('English', 'ខ្មែរ')`, `t(pair)` | Text in the language of the person |
| `esc(text)` | **Always** around anything a person typed or a server sent |
| `btn(act, label, { icon, kind, arg, extra })` | A button. `kind`: `primary`, `quiet` |
| `icon(name, size)`, `empty(icon, title, text)` | An icon; what is shown when there is nothing |
| `usd(cents)`, `riel(n)`, `toRiel(cents)` | Money as text; cents into riel, rounded to 100 |
| `cur()`, `D`, `A`, `T()`, `S` | The order on the screen; the day; what the screen is doing; the shop; the settings |
| `item(id)`, `stockOf(it)`, `priceOf(it, pick)` | A product, how many are left, its price with options |
| `dueOf(order)`, `subOf`, `offOf`, `taxOf` | Sums of an order, in cents |
| `add(id)`, `scan(code)` | As if the product was pressed or scanned |
| `SHEETS.name = (data) => sheetBox(title, body, buttons)`, `openSheet('name', data)`, `shut()` | A window |
| `manager(text, then)` | Asks for a manager's PIN, then calls `then(ok)` |
| `toast(text, icon, undo)`, `beep('no')` | A short message, with Undo when you give a function; a sound |
| `go('sell')`, `may('pay')`, `who()` | Open a screen, ask for a right, who is signed in |

With a server, get your own data with `await ask('regulars', null)` and send it with `await ask('regular-save', { … })`. They arrive as `?do=regulars` and `?do=regular-save`, with the session and the token. In the PHP server add them at the end of `api.php`: reading beside `bill`, writing in the last `match`. Check the role there first: `if (!in_array(me()['role'], TILL, true)) closed();`.

Styles: use the names from `css/tokens.css` (`--sf` surface, `--bd` border, `--tx` text, `--mu` quiet text, `--brand`, `--on` letters on it, `--ink`, `--soft`, `--r` corner). Then dark mode, every look and the brand colour follow by themselves.

## Changing the skill itself

`assets/app/js/`: `samples.js` (the invented businesses, for the preview), `day.js` (their invented day), `icons.js`, `pictures.js` (drawings and photos), `store.js` (the day and the server), `ui.js` (helpers, rights, sums), `floor.js`, `sell.js`, `pay.js`, `rest.js` (sign-in, shift, kitchen, screens, bills, products, device), `app.js` (frame, actions, keyboard and scanner). They share one space, so every name exists only once. `assets/app/css/`: `tokens`, `frame`, `sell`, `screens`, `motion`.

- **Money rules are written twice**, in `ui.js` and `pay.js`, and in `api.php`. Change both; `test-server.mjs` compares them with thousands of payments.
- **A new business for the preview:** a block in `TRADES` in `samples.js`, its day in `day.js` and its line in `T.trade` in `shell.html`. Usually `pos.json` is enough.
- **A new style of a part:** the function that draws it looks at `S.<part>`; add a number there, its CSS, and its name in `PARTS` and `WORDS` in `shell.html`.
- A new screen or window also belongs in `scripts/lib/views.mjs` and in `PLACES` in `check.mjs`.

Afterwards:

```
node scripts/test.mjs             # using it, building it, every look, nine sizes: about a minute
node scripts/test.mjs build       # one part only: tables, shops, build, fly, look <look>, size <390x844>
node scripts/test-server.mjs --php <php> --user root --password ""     # the PHP server with a real database and browser
node scripts/build-preview.mjs    # makes assets/preview.html again
```

`test-server.mjs` makes a database with a random name (`pos_test_…`) and removes only that one.
