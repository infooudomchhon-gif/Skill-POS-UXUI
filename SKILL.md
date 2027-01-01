---
name: cudev-uxui-pos
description: Plan and build a modern point of sale (POS, till, cash register, order screen) with the client - talk first, let them choose styles from a one-file live preview, then build a working till in plain HTML, CSS and JavaScript. Three ways of selling - tables (restaurant, bar), quick sale (café, street food), barcode scanning (mini mart, clothes, any shop). Has sign-in with PIN, shifts with cash counting, table plan and 3D room, products with photos, sizes, extras, stock and weight, orders on hold, move and join tables, kitchen screen, ready board, customer screen, cash in dollars and riel with exact change, QR and card, split bills, discounts, refunds with a manager, receipts for 58 and 80 mm, English and Khmer, 4 looks in light and dark, 6 colours or the brand colour, tablet, computer and phone, a small tested PHP and MySQL server, a written contract for Laravel or any other server, and a page checker. Use it whenever someone wants a POS, till, cashier screen, order-taking app, kitchen display, customer display or receipt, or a better design for an existing one, even if they do not name this skill. Not for public websites, and not for the office where a manager reads reports.
---

# CuDev UX/UI point of sale

A till is used two hundred times a day, standing, in a hurry, with a customer watching. So: large buttons, few presses, the total always in sight, and money that is never wrong by a cent. The work has two halves: **agree with the client first**, then build from parts that are already tested.

## 1. Talk first

Do not write code yet. Look at what is already known (messages, files, an existing system) and never ask for that again. Ask the rest **one or two questions at a time**, in the client's language, with choices they can answer in a word:

1. What do they sell, and **how does a sale go**? Guests at tables who pay at the end; order, pay, then it is made; or products that are scanned. This decides the most.
2. Who works there: only a cashier, or also waiters, a kitchen, a manager? On what: tablet, computer, phone? How many devices at once?
3. The **products**: is there a list (Excel, photo of the menu, an old system)? Sizes and extras? Is stock counted? Is anything sold by weight?
4. Which money: dollars with riel, or one currency? The rate, the tax in the price, and how much discount a cashier may give alone. English, Khmer or both?
5. Scanner, receipt printer (58 or 80 mm), cash drawer, a second screen for the customer?
6. Is it a design to look at, or must it **really sell**? If it must: which server do they have (PHP, Laravel, something else, nothing yet)? Is there a database already?

**Then the style.** Give the client `assets/preview.html`: one file, works offline. They pick a ready set or their own mix, press **Copy my choices** and send the text back. When you cannot show a file, offer two of the six ready sets in words (`references/choices.md`) and say why each fits.

Play back in a few lines what you will build: way of selling, who may do what, style, languages, money, where the data lives, and what is not in it (see below). **Wait for a yes.** If the client says "you decide", choose, say what you chose, and go on.

## 2. Build

```
node <skill>/scripts/make-pos.mjs new <folder> --choices "<the copied text>" --name "Lotus Kitchen" --langs en,km
```

Without copied text use `--set 1-6`, or `--trade restaurant|cafe|mart|clothes` (the nearest one; everything can be changed). It writes `pos.json` and a working till in `dist/`. Open `dist/index.html`: it sells at once, with sample people, and saves nothing.

Then make it theirs. **Work in `pos.json`, not in `dist/`**, and build again after a change:

```
node <skill>/scripts/make-pos.mjs build <folder>
```

- `products`, `categories`, `options`, `areas`, `tables`, `rate`, `tax`, `receipt`, `logo`, `qr`: every field is in `references/data.md`. Names are always `["English", "Khmer"]`.
- A long list (Excel, CSV, an old database): write a small script that turns it into `products`. Do not type hundreds of lines, and do not guess a price that cannot be read.
- `choices.tone` may be the brand colour, such as `"#1a5fb4"`. The build makes shades that stay readable in light and dark.
- The build refuses wrong data and says where. It also prints what is **still sample**. Work until only the things are left that the client has not told you, and name those to them. Do not invent addresses, tax numbers, prices or people.
- A screen the skill does not have goes in `dist/js/custom.js`, own styles in `dist/css/custom.css`. The build never touches these two. Read `references/edit.md` first.

## 3. Connect it, before the first real sale

A page alone saves nothing, and hiding a button protects no money. Read `references/connect.md` before you start. Three ways:

- **No server yet, or PHP hosting:** `node <skill>/scripts/make-pos.mjs php <folder>` adds a small tested server (PHP 8.1+, MySQL or MariaDB, no packages): staff with PINs, devices let in once with a code, orders on several devices, totals and change, stock, shifts, bills, refunds and a log.
- **Laravel, Node, .NET or anything else:** write the answers described in `references/connect.md`, and set `"api"` to their address. Take the checks from `assets/connect/php/api.php` one by one.
- **An existing POS database:** keep its tables. Write only the translation between them and the contract.

Never send a real shop live with `"api": ""`: the sample PINs are printed on the page.

## 4. Check

```
node <skill>/scripts/check.mjs <folder> --out shots
```

Needs Chrome or Edge. In less than a minute it opens every screen and window as every role, in every language, light and dark, from 360 to 1600 px, on a copy with an invented day made of the client's own products. It reports things outside the screen, text that is hard to read, buttons that do nothing, broken pictures, script errors and requests to other sites. Then **look at the pictures yourself**: the script cannot judge taste.

With a server, also make one whole day by hand: open the shift, sell each way, split, discount, refund, close, and compare the drawer. `references/connect.md` has the list, with what to try on the real scanner and printer.

## Say this to the client

These are **not in it**. Say it before they decide, not after:

- QR payment shows the shop's own code and the cashier confirms by looking at the bank app. The till does not hear from the bank. The same for a card machine: the amount is typed there.
- The weight is typed from the scale. Kitchen orders appear on a screen; they are not printed.
- Without internet the page keeps the orders it is writing and sends them later, but finishing a payment waits for the server.
- One shop, one drawer. Staff and devices are added from the command line of the server.
- Tax rules and receipts differ by country. The client's accountant must say what a receipt needs there.

## Rules that keep it good

- **Count in whole cents and whole riel**, never in decimals. The price of a line is the price of the moment it was ordered.
- **The server decides** prices, totals, change, numbers, stock and rights. The page only shows quickly.
- **Nothing is charged twice and nothing is lost.** Every change has a key; the same key again changes nothing.
- **A surprise never costs the customer.** If an order changed while paying, the till says so and shows the new total.
- **What takes money away needs a manager and leaves a trace:** refunds, cancelled dishes, large discounts, a difference in the drawer.
- **Undo instead of "Are you sure?"** for small things. Questions only where money or the kitchen is involved.
- **One filled button on a screen**, in the same place each time. Nothing smaller than a fingertip.
- **Motion explains** where a product went, takes less than half a second, never delays the next press, and is off with reduced motion.
- **The customer screen shows no names of staff and no other orders.**
- **Khmer needs its own space:** taller lines, no letter-spacing. Say so when no Khmer reader has checked the wording.

## Other skills

If they are installed: `cudev-uxui-backoffice` for reports, staff plans and invoices of the same shop (the PHP server here can send it the takings), `cudev-uxui-website` for the public website, `brainstorming` for an unclear idea, `database-design` and `security-best-practices` for your own server. This skill works without them.

## Files

- `assets/preview.html`: every style in one file, to send to a client.
- `assets/app/`: the source of the till: `css/`, `js/`, `fonts/`, `photos/`, `shell.html` (the panel of the preview).
- `assets/connect/php/`: the small server.
- `scripts/`: `make-pos.mjs` and `check.mjs` for a till; `build-preview.mjs`, `test.mjs` and `test-server.mjs` after a change to the skill itself.
- `references/`: `choices.md` (ways of selling and styles), `data.md` (`pos.json`), `connect.md` (servers, security, scanner, printer), `edit.md` (own screens, changing the skill).
- `README.md`: installing, licences and credits.
