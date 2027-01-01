# Connecting a real server

With `"api": ""` the till works with sample people in memory. With an address in `api`, the page asks that address for everything and sends every change to it. No other code changes. The page side is `dist/js/store.js`.

**The page is never trusted.** Hidden buttons are a courtesy. Everybody on the network can send anything to the server with their own tools, so every rule below is checked there.

## A. The small PHP server

PHP 8.1 or newer with PDO and mbstring, MySQL 8 or MariaDB 10.4 or newer, no packages.

```
node <skill>/scripts/make-pos.mjs php <folder>
```

adds `server/` (the code), `dist/api.php` (one line that calls it) and sets `"api": "api.php"`. Then:

1. Make an empty database and a user with rights on that database only. The tables start with `pos_`, so it may be shared with the back office skill (`bo_`).
2. Copy `server/config.sample.php` to `server/config.php` and fill it in.
3. `php server/setup.php start "<name of the manager>"` makes the tables, the manager and a code for the first device. PIN and code are shown once.
4. Point the web server at `dist/`, **and only at `dist/`**. On shared hosting: the content of `dist/` goes into `public_html`, and `server/` and `pos.json` one level above it; correct the path in `api.php` if needed. To try it: `php -S 127.0.0.1:8080 -t dist`.
5. Open the page on the tablet and type the device code. Then sign in and open the shift.
6. Use HTTPS, also inside the shop when you can. The cookies are then sent only over HTTPS. Behind a proxy that ends HTTPS, make sure PHP sees `HTTPS=on`.

```
php server/setup.php staff cashier "Name" "ឈ្មោះ"     another person: cashier, waiter, kitchen or manager
php server/setup.php pin 3                           a new PIN for person 3; the old one and its sessions end at once
php server/setup.php off 3                           somebody left; "on 3" lets them in again
php server/setup.php device "Counter 2"              a code for another tablet, good for one day, once
php server/setup.php forget 2                        a tablet was lost: shut it out
php server/setup.php list
```

**Why devices need a code:** a PIN has four digits. On the internet that is nothing. A device that was not let in learns no name and no price, and cannot try PINs.

Back up the database every day from the first day, and try once to put a backup back.

**Takings for the back office:** with `cudev-uxui-backoffice` in the same database, fill in `income` in `config.php`. Every bill then goes into `bo_income`, and a refund is taken off again.

## B. Any other server: the contract

JSON over the same site, with the session cookie. `{api}?do=…`; when `api` already has a `?`, `&do=…` is added. Money is **whole cents and whole riel**. Moments are ISO 8601 with the time zone. Numbers for orders, lines and tickets are made by the page, up to 53 bit: use `BIGINT`.

| Request | Body | Answer |
|---|---|---|
| `GET do=data` | | `{token, data}`, see below. With `&rev=12` and nothing new: `{same: true}` |
| `GET do=bill&no=1001` | | `{bill}` or `{bill: null}`: an old bill by its number |
| `POST do=device` | `{code}` | `{ok: true}` and a cookie that stays |
| `POST do=signin` | `{who, pin}`, or `{pin}` with sign-in style 2 | `{ok: true, token}` |
| `POST do=approve` | `{pin}` | `{ok: "<secret>"}`: a manager agreed. Good for **one** change within three minutes |
| `POST do=save` | `{changes: [{key, do, …}]}` | `{done, out, data}`, see below |
| `POST do=signout` | `{}` | `{ok: true}` |

Refusing: a status from 400 and `{"say": ["English", "Khmer"]}`. Some have a meaning of their own:

| Status | Meaning for the page |
|---|---|
| 401 with `{token, faces}` | Nobody is signed in. `faces` is `[{id, name, role}]` for the sign-in page; an empty list with sign-in style 2 |
| 403 with `{device: true, token}` | This device was not let in. The page asks for its code |
| 419 with `{token}` | Wrong `X-CSRF-TOKEN`. The page tries once more with the new token |
| 422 | Wrong PIN; the dots shake |
| 429 | Too many tries |

Every `POST` carries `X-CSRF-TOKEN`. Send the token as `token` in any answer; the page keeps the newest. Without devices of your own (the till runs only inside a closed network) never answer 403 with `device`.

### What `data` holds

The page replaces everything it knows with this. It asks every three seconds and after every change, so `rev` (a number that grows with each change) must be quick to read.

```js
{ rev: 12, me: 2,                                  // who is signed in
  team: [{ id: 2, name: [en, km], role: 'cashier' }],   // cashier, waiter, kitchen, manager
  goods: { 15: { price: 350, stock: 5, out: false } },  // for every product of pos.json; stock null: not counted
  own: [{ id, name: [en, km], price, code, stock, out }],   // products first met at the till
  orders: [{ id, no: 7, table: '5',                // open orders only; table null at the counter
      to: 'here', guests: 2, held: false, asked: false, at,   // to: here or away. asked: wants the bill
      off: null,                                   // or { pct: 10 } or { cents: 200 }
      lines: [{ k, id: 15, qty: 2, pick: { cup: [1] }, price: 300, note: '', sent: false, paid: false, kg: 0.845 }],  // kg only by weight
      pays: [{ how: 'cash', cents: 500 }] }],      // already paid parts
  tickets: [{ id, order, table, no, to: 'table', at, st: 'new',   // new, cook, ready. to: table, here or away
      done: [k], lines: [{ k, id, qty, said: [[en, km]], note }] }],   // said: the chosen options as words
  booked: { 7: { name: [en, km], at: '19:30' } },
  no: 7,                                           // the last order number
  opened: '2027-01-01T08:00:00+07:00',             // the shift, or null: closed
  // only for cashier and manager:
  bills: [{ no: 1001, order: 7, table, to, at, by: { name: [en, km] }, sub, off, pct, total, tax, rate, refund: false,
      lines: [{ name: [en, km], id, qty, price, sum, said, kg }],
      pays: [{ how, cents, usd, khr, back: { usd, khr } }] }],       // newest first, the last 60
  box: { usd: 6000, khr: 95900 },                  // what must be in the drawer
  took: { cash: 990, qr: 0, card: 0 }, n: 1,       // this shift, and how many bills
  before: { usd, khr, count: { u20: 3, k20000: 4 } } }   // how the last shift was closed
```

`bills`, `box`, `took`, `n` and `before` are left out (or empty) for waiter and kitchen.

### The changes in `save`

They come in a list, in order. Do them one after the other, **each whole or not at all**. Answer `{done: 3, out: [{}, {}, {…}], data}`. When one is refused: stop there and answer `{done: <how many went well>, out, say: [en, km], data}` with status 200; the page shows the sentence, drops the rest and shows your `data`.

`key` is random and new for each change. After a lost connection the same change comes again with the same key: **give the first answer again and do nothing**. This is what keeps one payment from becoming two.

| `do` | With | Who | The server checks |
|---|---|---|---|
| `open` | `order, table?, guests?, to?` | selling | The table exists and is free; not more guests than seats. Gives the next `no` |
| `line` | `order, k, item, qty, pick, note?, grams?` | selling | New or changed line. Price **from your own list** with its options; stock; not sent or paid already |
| `unline` | `order, k` | selling | Not sent, nothing paid |
| `empty` | `order` | selling | Nothing sent, nothing paid |
| `free` | `order` | selling | The order is empty |
| `where` | `order, to` | selling | Only at the counter |
| `hold` | `order, held` | selling | Only at the counter; nothing paid |
| `send` | `order, ticket` | selling | Makes one ticket of all lines not sent yet |
| `ask` | `order` | selling | |
| `move` | `order, table, join` | selling | Busy table only with `join: true`; nothing paid on both |
| `book`, `unbook` | `table, name, at` | selling | Table is free |
| `void` | `order, k, why, ok` | selling | A sent dish: **manager**, written down |
| `off` | `order, pct` or `cents`, `ok?` | till | Above `maxDiscount`: **manager**. Neither: no discount |
| `pay` | `order, how, due, usd, khr, give, parts?, pick?, ticket?` | till | See below. Answer `{back: {usd, khr}, left, no}` |
| `refund` | `bill, ok` | till | **Manager**, once, a shift is open. Goods go back into stock |
| `opened` | `usd, khr, count` | till | No other shift is open |
| `closed` | `usd, khr, count, why` | till | Keep what should have been there and what was counted |
| `product` | `id, code, name, price` | till | The barcode is new |
| `goods` | `id, price, stock?, out, name?` | manager | `stock` is only sent when it was changed |
| `cook` | `ticket, k, on` | kitchen | |
| `bump` | `ticket, to` | kitchen | Only to the next state; a second press does nothing |

*Selling* is cashier, waiter and manager; *till* is cashier and manager; *kitchen* is kitchen and manager. `ok` is the secret from `approve`; a manager's own sign-in needs none.

### Paying, step by step

1. Lock the shift and the order. No open shift, an empty or finished order, or dishes of a table that the kitchen has not got yet: refuse.
2. Count the total yourself: each line `qty × price` (or `price × grams / 1000`, rounded), less the discount.
3. What is paid now: all that is left; or with `parts: 3` the rest divided by 3; or with `pick: [k, …]` these lines' share of the total. The last part always takes the rest, so the cents add up.
4. `due` is what the customer saw. If it is not your number, refuse: the order has changed.
5. Cash: `usd` in cents and `khr` in riel. `give` is how the change is wanted: `mix` (whole dollars and the rest in riel, rounded to 100), `usd` or `khr`. Paying in riel only is compared with the total in riel. Take `change()` in `api.php` exactly, or the page and the server show different change.
6. Save the payment. When nothing is left: give the bill number, save the bill with names, prices, tax and rate **as they are now**, take the stock, free the table, and at a counter with a kitchen make the ticket (`ticket`).

A bill is never changed afterwards. A refund is a second entry, with who asked and who agreed.

### In Laravel

Routes inside the `web` group (session and CSRF are there; `X-CSRF-TOKEN` is understood), one controller for the requests and one class for each group of changes. `DB::transaction()` with `lockForUpdate()` on one row of the shop around every change. Validate with a list of allowed `do`; never pass the name on to a method directly. PINs with `Hash::make`, tries with `RateLimiter`. Laravel answers 419 itself without a token: add one in the exception handler, or answer `GET do=data` first, which the page does when it starts.

## C. What must be true before the first real sale

Try each of these **with your own tools**, not only with the page:

- Without a session, and with an unknown device, every request is refused.
- A waiter cannot `pay`, `refund` or read bills; a cashier cannot change `goods`.
- A price, total or change sent by the page is ignored or refused.
- The same `key` twice: one payment. Two devices paying one order at the same moment: one bill.
- An `ok` works once, and not for the next change.
- Five wrong PINs: a pause that grows.
- Names with `<b>` are shown as text on the till, the receipt, the kitchen and the customer screen.
- Errors show a plain sentence; the details are only in the log of the server.
- `server/`, `pos.json` and the database are not reachable from the browser.

Then one whole day by hand, on the real devices: open the shift, sell in each way, both currencies, split in three, discount with a manager, cancel a dish, refund, close. The drawer must be right to the cent. Pull the network cable once while ordering and once while paying.

## D. Scanner, printer, drawer, second screen

- **Scanner:** any USB or Bluetooth scanner that works as a keyboard and ends with Enter (most do; the setting is in its booklet). Nothing to install. `3*` before the code sells three.
- **Receipt printer:** prints with the printer driver of the computer. Set the paper to 58 or 80 mm and the margins to none, and choose the same width under **This device**. Chrome asks before each print; started with `--kiosk-printing` it prints at once on the standard printer. Tablets need a printer that their system can print to.
- **Cash drawer:** usually connected to the printer and opened by its driver with each receipt. The page cannot open it by itself.
- **Second screen:** press the account, then **Customer screen**, and move the window to the other monitor. It must be the same browser on the same computer. It gets only the order that is being paid.
- **Ready board:** open `index.html?board` on the television and sign in once.
- **Full screen:** install the page from the browser menu ("Install" or "Add to home screen").

## E. What it does without internet

Orders keep working and wait on the device; the page shows how many are waiting and asks before it is closed. They are only in the memory of the page: **closing it loses them**. Payment, refund and closing the shift wait for the answer of the server, because money must be counted in one place. A shop with poor internet should run the server on a computer in the shop.
