// A small line to Chrome or Edge without any package.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chrome } from './app.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(url, w = 1440, h = 900) {
    const profile = mkdtempSync(join(tmpdir(), 'pos-check-'));
    const c = spawn(chrome(), ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const gone = new Promise((r) => c.once('exit', r));
    const ws = await new Promise((yes, no) => { let b = ''; const late = setTimeout(() => { c.kill(); no(new Error('The browser did not start within 30 seconds.')); }, 30000); c.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) { clearTimeout(late); yes(m[0]); } }); });
    const page = (await (await fetch(`http://127.0.0.1:${new URL(ws).port}/json`)).json()).find((t) => t.type === 'page');
    const s = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (s.onopen = r));
    let id = 0; const wait = new Map(), errors = [], asked = [];
    s.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.id) { wait.get(m.id)(m); wait.delete(m.id); }
        else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
        else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(JSON.stringify(m.params.args.map((a) => a.value)));
        else if (m.method === 'Network.requestWillBeSent') asked.push(m.params.request.url);
    };
    const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); s.send(JSON.stringify({ id, method, params })); });
    const size = (width, height, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable'); await size(w, h);
        const run = async (code) => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text); return r.result.result.value; };
    // Loaded, and a moment more for what the page does first. A busy computer gets up to twenty seconds.
    const visit = async (to) => { await send('Page.navigate', { url: to }); await sleep(300); for (let i = 0; i < 200; i++) { const r = await send('Runtime.evaluate', { expression: "document.readyState === 'complete' && location.href !== 'about:blank'" }); if (r.result?.result?.value) break; await sleep(100); } await sleep(500); };
    await visit(url);
    const shot = async (file, full = false) => { const clip = full && { x: 0, y: 0, scale: 1, ...(await run('return {width:innerWidth,height:document.documentElement.scrollHeight}')) }, r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full, ...(clip && { clip }) }); writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
    // Only the profile this function made above is removed.
    const close = async () => { s.close(); c.kill(); await Promise.race([gone, sleep(4000)]); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} };
    return { send, size, visit, run, shot, errors, asked, close };
}
