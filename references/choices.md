# Ways of selling and styles

Everything here can be tried in `assets/preview.html`. The words are the ones **Copy my choices** writes.

## The way of selling decides the most

| `way` | For | How it goes |
|---|---|---|
| `tables` | Restaurant, bar, beer garden, karaoke, pool hall | Choose a table, take the order, send it to the kitchen, add more, pay at the end. Takeaway beside it |
| `quick` | Café, street food, bakery, food court, car wash, salon without bookings | Order, pay, the order gets a number, it is made, the board calls it |
| `scan` | Mini mart, pharmacy, clothes, phone shop, hardware, market | The scanner fills the order. Products without a barcode are large buttons; weight is typed |

`kitchen` is a separate yes or no: a bakery that sells only what lies there is `quick` with `"kitchen": false`.

## Six ready sets

| `--set` | Name | Feels like |
|---|---|---|
| 1 | Restaurant | Warm grey, clay, light; 3D room |
| 2 | Fast café | Round corners, green, menu at the bottom, pay with one press |
| 3 | Mini mart | Cool grey, blue, PIN only, colour tiles, the last product large |
| 4 | Clothes shop | Straight lines, graphite, a paper receipt as order, payment step by step |
| 5 | Night bar | Dark, plum, plan from above, kitchen totals per dish |
| 6 | Street food | Warm, teal, tiles without pictures, PIN only, pay with one press |

## The parts

| Part (`choices`) | 1 | 2 | 3 | How to choose |
|---|---|---|---|---|
| Sign in `sign` | Names, then PIN | PIN only | Lock screen with a clock | 2 is quickest but shows nobody's name; 1 when PINs are forgotten |
| Menu `nav` | Across the top | Dark bar on top | At the bottom | 3 for a tablet held in the hand. There is no sidebar: products need the width |
| Tables `floor` | Cards | Plan from above | 3D room | 1 when the numbers are known by heart, 2 and 3 when new staff look for a place |
| Categories `cats` | Row of buttons | At the side | Folders first | 1 up to 7 categories, 2 up to 12, 3 for more |
| Products `menu` | Pictures | Colour tiles | Rows | 1 when photos are good, 2 when there are none, 3 for long names or many products |
| Order `cart` | Simple panel | Paper receipt | Last one large | 3 for scanning: the cashier sees at once what was read |
| Payment `pay` | Side by side | Step by step | One press | 1 for mixed payments, 2 for new staff, 3 when nearly everybody pays cash |
| Kitchen `kitchen` | Tickets | Three columns | Totals per dish | 3 for one cook with many of the same dish |
| Customer `screen` | The order | One large total | Poster and order | 3 to show offers |
| Receipt `paper` | Classic | Black header | Large number | 3 where the number is called out |

| Setting | Values |
|---|---|
| `look` | `warm` thin lines, `ledger` straight corners, `soft` large round corners, `band` cool and firm |
| `tone` | `clay`, `leaf`, `ocean`, `teal`, `plum`, `graphite`, or a colour such as `"#1a5fb4"` |
| `mode` | `light`, `dark` (each device may change it) |
| `font` | `clear` Inter, `friendly` Figtree, `paper` Source Sans; each with a Khmer font |
| `photos` | `real` photos, `drawn` small drawings |
| `motion` | `off`, `calm`, `lively` |
| `fly` | What flies from the product to the order, only with `lively`: `picture` the product itself, `dot` one small dot in the brand colour. The dot is calmer, and right for tiles without pictures |
| `touch` | `normal`, `big` for gloves and small tablets |
| `hand` | `right`, `left`: the side of the order |

Advice that is usually right: one set, then change at most three things. A brand colour that is bright (yellow, light green) is kept and gets dark letters.
