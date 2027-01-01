# cudev-uxui-pos

A skill for AI coding agents (Claude Code, Codex, Gemini CLI and others that read `SKILL.md`). The agent talks with the client first, lets them choose styles from a live preview, and builds a point of sale in plain HTML, CSS and JavaScript: for a restaurant with tables, a café, a mini mart with barcodes, a clothes shop or any other business that sells. It works with sample people at once, and with a real database through the small PHP server or your own.

**See the styles first:** download `assets/preview.html` and open it in a browser. It works offline. Sample PINs: 1111 cashier, 2222 waiter, 3333 kitchen, 4444 manager.

## Install

With one command, from the folder that holds `cudev-uxui-pos.zip`. Claude Code is shown; for another agent use its folder from the table.

Windows (PowerShell):

```powershell
Expand-Archive .\cudev-uxui-pos.zip "$HOME\.claude\skills" -Force
```

macOS or Linux:

```bash
mkdir -p ~/.claude/skills && unzip -o cudev-uxui-pos.zip -d ~/.claude/skills
```

From GitHub:

```bash
git clone https://github.com/infooudomchhon-gif/Skill-POS-UXUI.git ~/.claude/skills/cudev-uxui-pos
```

Or by hand: unzip, and put the whole `cudev-uxui-pos` folder in the skills folder of your agent:

| Agent | Folder |
|---|---|
| Claude Code | `~/.claude/skills/` |
| Codex | `~/.agents/skills/` |
| Gemini CLI | `~/.gemini/skills/` |
| One project only | `.claude/skills/` or `.agents/skills/` in the project |

On Windows `~` is `C:\Users\<your name>`. In the Claude app, add the zip itself under Settings, in the skills section. Start a new session afterwards.

Then say, for example: *"Make a POS for my coffee shop"*. The agent asks a few short questions before it builds.

## What is in it

- **Three ways of selling:** tables, quick sale, scanning. 10 parts with 3 styles each, 4 looks, light and dark, 6 colours or your own, 6 ready sets.
- **Screens:** sign-in, open and close the shift, tables (cards, plan, 3D room), selling, payment, receipt, kitchen, ready board, customer screen, paid bills, products, this device.
- **Money:** dollars with riel or one currency, change in both, split by people or by line, discounts, refunds.
- **A small server** in PHP with MySQL or MariaDB, and the written contract to make your own.

## Needs

- Node 18 or newer to build; Node 22 and Chrome or Edge for the checks. Nothing to install with npm.
- Only when it must really sell: PHP 8.1 or newer with MySQL 8 or MariaDB 10.4, or a server of your own.
- The scripts read and write only on your computer. Read them before you run them, as with any skill you receive.

## Good to know

- Without a server nothing is saved, and the page says so. Sample PINs protect nothing. `references/connect.md` explains the rest.
- Not in it: confirmation from a bank for QR payments, a link to card machines or scales, printed kitchen tickets, several shops or drawers, paying while the server is away.
- The sample businesses, their people and prices are invented. Replace all of it; the build lists what is still sample.
- Checked in Chrome from 360 to 1600 px, light and dark, English and Khmer. The PHP server was tested with PHP 8.2 and MariaDB 10.4. Not tried in Safari and Firefox, on a real phone or tablet, or with a real scanner, receipt printer or cash drawer: try yours before the first day.
- The Khmer text was not checked by a professional editor.
- What a receipt must show and how long bills are kept is different in each country. Ask an accountant.

## Changing it

Read `references/edit.md`: own screens, own styles, and the tests to run after a change to the skill.

## Licences and credits

This skill is under the MIT licence, see `LICENSE`. Parts made by others keep their own licence:

- Photos: CC0 or public domain. Every source and author is in `assets/app/photos/LICENSE-PHOTOS.md`.
- Fonts: SIL Open Font License, with a licence file in each folder of `assets/app/fonts/`.
- Icons: most are from Lucide (ISC and MIT, the licence is in `assets/app/LICENSE-ICONS.txt` and goes with every finished till), some were drawn for this skill.
- Everything else was made for this skill, MIT. Nothing is loaded from other sites.
