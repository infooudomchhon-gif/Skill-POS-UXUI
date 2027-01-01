// Shared by the scripts: where the source is, the sample businesses, the fonts and the choices.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), APP = join(SKILL, 'assets', 'app');
export const read = (file) => readFileSync(join(APP, file), 'utf8');
export const CSS = ['tokens', 'frame', 'sell', 'screens', 'motion'], JS = ['pictures', 'store', 'ui', 'floor', 'sell', 'pay', 'rest', 'app'];

export const samples = () => new Function(`${read('js/samples.js')}; return { POS, RATE, G, FOLK, TRADES };`)();
export const icons = () => Object.keys(new Function(`${read('js/icons.js')}; return ICONS;`)());
export const forms = () => Object.keys(new Function('S', 'esc', 'TRADES', `${read('js/pictures.js')}; return FORMS;`)({}, String, {}));
export const photos = () => readdirSync(join(APP, 'photos')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5));
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// The panel of the preview holds the words of every choice, so nothing is written down twice.
export function choices() {
    const page = read('shell.html'), from = page.indexOf('const T = {'), to = page.indexOf('let S = {', from);
    return new Function(`${page.slice(from, to)}; return { T, PARTS, WORDS, SETS };`)();
}

const FACES = { clear: ['Inter', 'Noto Sans Khmer'], friendly: ['Figtree', 'Kantumruy Pro'], paper: ['Source Sans 3', 'Battambang'] };
const KHMER = Object.values(FACES).map((x) => x[1]), RIEL = 'kantumruy-pro/1q2AY5aECkp34vEBSPFOmJxwlEjBe72g.woff2';
export function fonts({ name = null, langs = ['en', 'km'], url }) {
    const want = name ? FACES[name] : Object.values(FACES).flat();
    const list = JSON.parse(read('fonts/fonts.json')).filter((f) => want.includes(f.family) && (langs.includes('km') || !KHMER.includes(f.family)));
    // The riel sign is very small in every Khmer font. This one letter is made larger, so prices read well.
    const riel = `@font-face{font-family:Riel;font-weight:400 700;size-adjust:132%;ascent-override:80%;descent-override:20%;unicode-range:U+17DB;src:url(${url(RIEL)}) format('woff2')}`;
    return { files: [...new Set([...list.map((f) => f.file), RIEL])], css: [...list.map((f) => `@font-face{font-family:'${f.family}';font-display:swap;font-weight:${f.weight};src:url(${url(f.file)}) format('woff2');unicode-range:${f.range}}`), riel].join('\n') };
}
export const inline = (file) => `data:font/woff2;base64,${readFileSync(join(APP, 'fonts', file)).toString('base64')}`;

export function chrome() {
    const env = process.env, list = [env.CHROME_PATH, `${env.PROGRAMFILES}/Google/Chrome/Application/chrome.exe`, `${env['PROGRAMFILES(X86)']}/Google/Chrome/Application/chrome.exe`, `${env.LOCALAPPDATA}/Google/Chrome/Application/chrome.exe`, `${env['PROGRAMFILES(X86)']}/Microsoft/Edge/Application/msedge.exe`, `${env.PROGRAMFILES}/Microsoft/Edge/Application/msedge.exe`,
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge'];
    const found = list.find((p) => p && existsSync(p));
    if (!found) throw new Error('Chrome or Edge was not found. Set CHROME_PATH to its program file.');
    return found;
}
