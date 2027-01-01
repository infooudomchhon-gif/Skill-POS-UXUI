# pos.json

Everything about the shop is in this file. The build reads it, checks it and writes `dist/js/config.js`. The PHP server reads the same file, so page and server never disagree.

Names are pairs: `["English", "Khmer"]`. With one language write the same text twice. Places (`category`, `area`, `usual`) are **counted from 0**. Prices are written as people write them, `3.5`; inside everything is whole cents.

| Field | Meaning |
|---|---|
| `choices` | The styles, see `choices.md` |
| `langs` | `["en"]`, `["km"]` or both. The first is shown first; each device can switch |
| `api` | Address of the server. Empty: sample people, nothing is saved |
| `name`, `icon`, `logo` | Name of the shop, an icon name, a picture file beside `pos.json` such as `"img/logo.png"` (may be empty) |
| `way` | `tables`, `quick` or `scan` |
| `kitchen` | `true` shows the kitchen screen, the ready board and **Send to the kitchen** |
| `rate`, `sign` | Riel for one dollar, such as `4100`, with `"$"`. For one currency: `0` and its sign, such as `"฿"` |
| `cashNotes` | Notes and coins for counting and quick buttons, the largest first. Leave it out for dollars |
| `tax` | Percent **inside** the price, shown on the receipt. `0` for none |
| `maxDiscount` | Percent a cashier may give without a manager |
| `stockBlocks` | `true`: what is not in stock cannot be sold. `false`: it can, and the count goes below zero |
| `qr` | Picture of the shop's own payment code from the bank. Staff confirm the payment |
| `receipt` | `{address: [en, km], phone, tax, thanks: [en, km]}`. `tax` is the tax number as text |
| `poster` | `{title, text, photo}`: the customer screen while nobody is buying |
| `quickNotes` | Notes for the kitchen with one press |

## Products

```json
{ "id": 2, "name": ["Iced latte", "ឡាតេទឹកកក"], "category": 0, "price": 2.5, "options": ["cup", "sugar"], "photo": "img/iced-latte.webp" }
```

| Field | Meaning |
|---|---|
| `id` | A whole number that **never changes** and is never used again for another product: stock, orders and bills refer to it |
| `category` | Place in `categories` |
| `options` | Names of groups in `options` |
| `photo` | A file beside `pos.json`. 800 x 640 is enough; the build warns above 300 KB |
| `draw` | A small drawing for products without photo: `["cup", "#b5763a"]`. The build lists the names when one is wrong |
| `code` | The barcode as text. Without one, the shop's own code is made from the id (it starts with 20) |
| `stock` | How many are there on the first day. Leave it out when it is not counted |
| `soldOut`, `hide` | Shown in grey; not shown at all |
| `was` | The old price, crossed out |
| `byWeight` | `price` is for one kilogram. No options, no counted stock |
| `key` | In a shop that scans: a large button, for things without a barcode |
| `set` | What is in a menu or pack, as a list of names |

`categories`: `["Coffee", "កាហ្វេ", "coffee", 1]`: two names, icon, colour 0 to 3.

`options`:

```json
"cup": { "name": ["Size", "ទំហំ"], "one": true, "usual": 0, "list": [["S", "S", 0], ["M", "M", 0.5]] }
```

`one`: exactly one is chosen, `usual` is chosen already. Without `one` any number may be chosen. The third value is added to the price. `quiet`: the usual one is not written on the order. `label`: written with the name of the group, "Ice: Less".

## Tables and people

- `areas`: `["Inside", "ខាងក្នុង"]`; `["Garden", "សួនច្បារ", "garden"]` is drawn as a garden in 3D.
- `tables`: `{ "code": "5", "area": 0, "seats": 4, "x": 40, "y": 60, "round": true }`. `x` and `y` are percent of the room; leave both out and the build places the table.
- `staff`: only for trying without a server: `{ "name": […], "role": "cashier", "pin": "1111" }`. Roles: `cashier`, `waiter`, `kitchen`, `manager`. They are not in the page when `api` is filled in.

## After the first real sale

With a server, prices, stock and "sold out" that a manager changes on the **Products** screen are kept in the database and win over `pos.json`. New products, options and tables still come from this file: change it, build, and copy it to the server. Add new options **at the end** of a list, because open orders remember them by place. Do not remove a product or table while it is in an open order; use `hide`.
