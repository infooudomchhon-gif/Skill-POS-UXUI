<?php
// A small, complete server for the till: PHP 8.1 or newer with PDO and MySQL or MariaDB, no packages.
// The page is never trusted. Prices, totals, change, bill numbers, stock, the drawer and who may do what are decided here.
// GET  ?do=data[&rev=n] | ?do=bill&no=n
// POST ?do=device|signin|signout|approve|save
declare(strict_types=1);

// Who may do what. Anything not listed is refused.
const SELL = ['cashier', 'waiter', 'manager'], TILL = ['cashier', 'manager'], KITCHEN = ['kitchen', 'manager'];
const MAY = ['open' => SELL, 'free' => SELL, 'line' => SELL, 'unline' => SELL, 'empty' => SELL, 'where' => SELL, 'hold' => SELL, 'send' => SELL, 'ask' => SELL, 'move' => SELL, 'book' => SELL, 'unbook' => SELL, 'void' => SELL,
    'off' => TILL, 'pay' => TILL, 'refund' => TILL, 'opened' => TILL, 'closed' => TILL, 'product' => TILL, 'goods' => ['manager'], 'cook' => KITCHEN, 'bump' => KITCHEN];
const NEXT = ['new' => 'cook', 'cook' => 'ready', 'ready' => 'gone'];
final class Refuse extends RuntimeException { public function __construct(public int $status, public array $say, public array $more = []) { parent::__construct($say[0]); } }

/* ---------- Small helpers ---------- */
function config(): array { static $c; return $c ??= require __DIR__ . '/config.php'; }
function shape(): array { static $s; return $s ??= json_decode((string) file_get_contents(config()['pos']), true, 512, JSON_THROW_ON_ERROR); }
function db(): PDO
{
    static $db;
    if (!$db) {
        date_default_timezone_set(config()['timezone']);
        $db = new PDO(config()['dsn'], config()['user'], config()['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
        $db->exec("SET time_zone = '" . date('P') . "', sql_mode = 'STRICT_ALL_TABLES,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO'");
    }
    return $db;
}
function q(string $sql, array $v = []): PDOStatement { $s = db()->prepare($sql); $s->execute($v); return $s; }
function all(string $sql, array $v = []): array { return q($sql, $v)->fetchAll(); }
function one(string $sql, array $v = []): ?array { return q($sql, $v)->fetch() ?: null; }
function say(mixed $v): string { return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR); }
function answer(array $data, int $status = 200): never { http_response_code($status); echo say($data); exit; }
function no(string $en, string $km, int $status = 422): never { throw new Refuse($status, [$en, $km]); }
function closed(): never { no('You may not do this.', 'អ្នកគ្មានសិទ្ធិធ្វើរឿងនេះទេ។', 403); }
function strange(): never { no('Something unknown was sent.', 'មានទិន្នន័យដែលមិនស្គាល់។', 400); }
function stamp(?string $v): ?string { return $v ? (new DateTimeImmutable($v))->format('c') : null; }
// Rounds like the page does, so both always reach the same cent.
function near(int|float $x): int { return (int) floor($x + 0.5); }

/* ---------- Checking what came in ---------- */
function text(mixed $v, int $max, bool $needed = true): string { if (!is_string($v)) strange(); $v = trim($v); if (($needed && $v === '') || mb_strlen($v) > $max) no('Some text is empty or too long.', 'អក្សរទទេ ឬវែងពេក។'); return $v; }
function whole(mixed $v, int $min, int $max): int { if (!is_int($v) || $v < $min || $v > $max) no('A number is not right.', 'លេខមិនត្រឹមត្រូវ។'); return $v; }
function key53(mixed $v): int { return whole($v, 1, 9007199254740991); }
function tableOf(mixed $v): array { foreach (shape()['way'] === 'tables' ? shape()['tables'] : [] as $t) if ($t['code'] === $v) return $t; no('There is no such table.', 'គ្មានតុនេះទេ។'); }

/* ---------- Which device, and who ---------- */
function device(): ?array
{
    static $d = false; if ($d !== false) return $d;
    [$id, $token] = explode('.', (string) ($_COOKIE['pos_device'] ?? ''), 2) + ['', ''];
    $r = ctype_digit($id) && strlen($id) < 10 ? one('SELECT * FROM pos_devices WHERE id = ? AND token_hash IS NOT NULL', [$id]) : null;
    return $d = $r && hash_equals($r['token_hash'], hash('sha256', $token)) ? $r : null;
}
function letIn(array $in): array
{
    $from = 'code:' . ($_SERVER['REMOTE_ADDR'] ?? ''); one('SELECT GET_LOCK(?, 10)', [$from]); tries($from, 10);
    $code = strtoupper((string) preg_replace('/[^a-z0-9]/i', '', text($in['code'] ?? null, 40)));
    $r = one('SELECT * FROM pos_devices WHERE code_hash = ? AND code_until > NOW()', [hash('sha256', $code)]); tries($from, 10, (bool) $r);
    if (!$r) no('That code is not right, or it is too old. Ask for a new one.', 'លេខកូដមិនត្រឹមត្រូវ ឬហួសពេល។ សូមសុំលេខថ្មី។');
    $token = bin2hex(random_bytes(24)); q('UPDATE pos_devices SET code_hash = NULL, code_until = NULL, token_hash = ?, seen_at = NOW() WHERE id = ?', [hash('sha256', $token), $r['id']]);
    setcookie('pos_device', "{$r['id']}.$token", ['expires' => time() + 400 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => ($_SERVER['HTTPS'] ?? 'off') !== 'off']);
    return ['ok' => true];
}
function mark(array $p): string { return hash('sha256', $p['pin_hash'] . '|' . $p['role']); } // a new PIN or another role ends the old sessions
function me(bool $needed = true): ?array
{
    static $me = false;
    if ($me === false) { $r = isset($_SESSION['staff']) ? one('SELECT * FROM pos_staff WHERE id = ? AND active = 1', [$_SESSION['staff']]) : null; $me = $r && hash_equals(mark($r), (string) ($_SESSION['mark'] ?? '')) ? ['id' => (int) $r['id']] + $r : null; }
    if (!$me && $needed) no('Please sign in again.', 'សូមចូលម្ដងទៀត។', 401);
    return $me;
}
// Wrong tries close a door for a minute, then longer each time, up to 15 minutes.
function tries(string $id, int $free, ?bool $right = null): void
{
    if ($right === null) { if (one('SELECT id FROM pos_tries WHERE id = ? AND locked_until > NOW()', [$id])) no('Too many tries. Wait a little.', 'សាកច្រើនដងពេក។ សូមរង់ចាំបន្តិច។', 429); return; }
    if ($right) { q('DELETE FROM pos_tries WHERE id = ?', [$id]); return; }
    q('INSERT INTO pos_tries (id, fails, last_at) VALUES (?, 1, NOW()) ON DUPLICATE KEY UPDATE fails = IF(last_at < NOW() - INTERVAL 1 DAY, 1, fails + 1), last_at = NOW()', [$id]);
    $n = (int) one('SELECT fails FROM pos_tries WHERE id = ?', [$id])['fails'];
    if ($n % $free === 0) q('UPDATE pos_tries SET locked_until = NOW() + INTERVAL ? SECOND WHERE id = ?', [min(900, 60 * 2 ** min(10, intdiv($n, $free) - 1)), $id]);
}
function pinOnly(): bool { return (shape()['choices']['sign'] ?? 1) === 2; }
function holder(string $pin, array $people): ?array { foreach ($people as $p) if (password_verify($pin, $p['pin_hash'])) return $p; return null; }
function signIn(array $in): array
{
    $pin = text($in['pin'] ?? null, 10); $who = pinOnly() ? null : whole($in['who'] ?? null, 1, PHP_INT_MAX); $name = $who === null ? 'pin:' . device()['id'] : "name:$who";
    one('SELECT GET_LOCK(?, 10)', [$name]); tries($name, 5); // many tries at the same moment wait in line, so none is missed
    $r = holder($pin, $who === null ? all('SELECT * FROM pos_staff WHERE active = 1') : all('SELECT * FROM pos_staff WHERE id = ? AND active = 1', [$who]));
    tries($name, 5, (bool) $r); if (!$r) no('That PIN is not right.', 'លេខ PIN មិនត្រឹមត្រូវ។');
    session_regenerate_id(true); $_SESSION = ['staff' => (int) $r['id'], 'mark' => mark($r), 'token' => bin2hex(random_bytes(24))];
    q('UPDATE pos_staff SET seen_at = NOW() WHERE id = ?', [$r['id']]);
    return ['ok' => true, 'token' => $_SESSION['token']];
}
// A manager types the PIN on somebody else's screen. The answer is good for one thing within three minutes.
function approve(array $in): array
{
    me(); $door = 'approve:' . device()['id']; one('SELECT GET_LOCK(?, 10)', [$door]); tries($door, 5);
    $r = holder(text($in['pin'] ?? null, 10), all("SELECT * FROM pos_staff WHERE role = 'manager' AND active = 1")); tries($door, 5, (bool) $r); if (!$r) no('That PIN is not right.', 'លេខ PIN មិនត្រឹមត្រូវ។');
    $ok = bin2hex(random_bytes(16)); $_SESSION['ok'] = ['is' => hash('sha256', $ok), 'by' => (int) $r['id'], 'until' => time() + 180];
    return ['ok' => $ok];
}
function manager(mixed $ok): int
{
    if (me()['role'] === 'manager') return me()['id'];
    $x = $_SESSION['ok'] ?? null; unset($_SESSION['ok']);
    if (!$x || !is_string($ok) || $x['until'] < time() || !hash_equals($x['is'], hash('sha256', $ok))) no('A manager must agree to this.', 'ត្រូវការអ្នកគ្រប់គ្រងអនុញ្ញាត។', 403);
    return $x['by'];
}
function note(string $kind, string $what): void { q('INSERT INTO pos_log (at, staff_id, kind, what) VALUES (NOW(), ?, ?, ?)', [me()['id'], $kind, mb_substr($what, 0, 200)]); }

/* ---------- Products: pos.json, and what the manager changed since ---------- */
function products(): array
{
    if (isset($GLOBALS['products'])) return $GLOBALS['products'];
    $out = [];
    foreach (shape()['products'] as $p) $out[$p['id']] = ['id' => $p['id'], 'name' => $p['name'], 'cat' => $p['category'], 'price' => near($p['price'] * 100), 'options' => $p['options'] ?? [], 'kg' => !empty($p['byWeight']), 'stock' => $p['stock'] ?? null, 'out' => !empty($p['soldOut']), 'hide' => !empty($p['hide']), 'code' => $p['code'] ?? '', 'own' => false];
    foreach (all('SELECT * FROM pos_items') as $r) {
        $id = (int) $r['id'];
        if ($r['own']) $out[$id] = ['id' => $id, 'name' => [$r['name'], $r['name']], 'cat' => 0, 'price' => 0, 'options' => [], 'kg' => false, 'stock' => null, 'out' => false, 'hide' => false, 'code' => (string) $r['code'], 'own' => true];
        if (!isset($out[$id])) continue;
        if ($r['price_cents'] !== null) $out[$id]['price'] = (int) $r['price_cents'];
        if ($r['counted']) $out[$id]['stock'] = $r['stock'] === null ? null : (int) $r['stock'];
        if ($r['sold_out'] !== null) $out[$id]['out'] = (bool) $r['sold_out'];
    }
    return $GLOBALS['products'] = $out;
}
function product(mixed $id): array { return products()[key53($id)] ?? no('This product is not here any more.', 'គ្មានទំនិញនេះទៀតទេ។'); }
function stockBy(int $id, int $n): void // $n is negative for a sale
{
    $p = products()[$id] ?? null; if (!$p || $p['stock'] === null) return;
    q('INSERT INTO pos_items (id, stock, counted) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE stock = ?, counted = 1', [$id, $p['stock'] + $n, $p['stock'] + $n]); unset($GLOBALS['products']);
}
// The chosen options, and what they cost. Only what really belongs to the product is taken.
function picked(array $p, mixed $pick): array
{
    if (!is_array($pick)) strange(); $out = []; $more = 0;
    foreach ($p['options'] as $g) {
        $o = shape()['options'][$g]; $list = $pick[$g] ?? (empty($o['one']) ? [] : [$o['usual'] ?? 0]); unset($pick[$g]);
        if (!is_array($list) || count($list) !== count(array_unique($list, SORT_REGULAR)) || (!empty($o['one']) && count($list) !== 1)) strange();
        $out[$g] = []; foreach (array_values($list) as $i) { whole($i, 0, count($o['list']) - 1); $out[$g][] = $i; $more += near($o['list'][$i][2] * 100); }
    }
    if ($pick) strange();
    return [$out, $more];
}
function wordsOf(array $pick): array
{
    $out = [];
    foreach ($pick as $g => $list) { $o = shape()['options'][$g] ?? null; if ($o) foreach ($list as $i) { if (!isset($o['list'][$i]) || (!empty($o['quiet']) && $i === ($o['usual'] ?? 0))) continue; $x = $o['list'][$i]; $out[] = empty($o['label']) ? [$x[0], $x[1]] : ["{$o['name'][0]}: {$x[0]}", "{$o['name'][1]}: {$x[1]}"]; } }
    return $out;
}

/* ---------- Money. The same rules as js/ui.js and js/pay.js ---------- */
function rate(): int { return (int) shape()['rate']; }
function toRiel(int|float $c): int { return near($c * rate() / 10000) * 100; }
function lineSum(array $l): int { return $l['grams'] > 0 ? near($l['grams'] * $l['price_cents'] / 1000) : $l['qty'] * $l['price_cents']; }
function subOf(array $lines): int { return array_sum(array_map('lineSum', $lines)); }
function offOf(array $o, int $sub): int { return $o['off_pct'] !== null ? near($sub * $o['off_pct'] / 100) : min((int) $o['off_cents'], $sub); }
// What is given back: null when it is too little.
function change(int $due, int $usd, int $khr, string $give): ?array
{
    if ($khr && !$usd) { $need = toRiel($due); if ($khr < $need) return null; $c = ($khr - $need) * 100 / rate(); $r = $khr - $need; }
    else { $c = $usd + ($khr ? $khr * 100 / rate() : 0) - $due; if ($c <= ($khr ? -1.25 : -0.001)) return null; $c = max(0, $c); $r = null; }
    if ($give === 'usd' || !rate()) return [near($c), 0];
    if ($give === 'khr') return [0, $r ?? toRiel($c)];
    $full = (int) floor(($c + 0.01) / 100) * 100; $rest = near(($c - $full) * rate() / 10000) * 100;
    return $rest >= rate() ? [$full + 100, 0] : [$full, $rest];
}
function shift(bool $needed = true): ?array { $s = one('SELECT * FROM pos_shifts WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1'); if (!$s && $needed) no('Open a shift first.', 'សូមបើកវេនសិន។', 409); return $s; }
// What must be in the drawer now, what was taken in each way, and how many bills there are.
function drawer(array $s): array
{
    $took = ['cash' => 0, 'qr' => 0, 'card' => 0]; $usd = (int) $s['open_usd']; $khr = (int) $s['open_khr'];
    foreach (all('SELECT how, SUM(cents) c, SUM(usd - back_usd) u, SUM(khr - back_khr) k FROM pos_payments WHERE shift_id = ? GROUP BY how', [$s['id']]) as $r) { $took[$r['how']] += (int) $r['c']; $usd += (int) $r['u']; $khr += (int) $r['k']; }
    foreach (all('SELECT p.how, SUM(p.cents) c FROM pos_bills b JOIN pos_payments p ON p.bill_no = b.no WHERE b.refund_shift = ? GROUP BY p.how', [$s['id']]) as $r) $took[$r['how']] -= (int) $r['c'];
    $back = one('SELECT COALESCE(SUM(refund_usd), 0) u, COALESCE(SUM(refund_khr), 0) k FROM pos_bills WHERE refund_shift = ?', [$s['id']]);
    return ['box' => ['usd' => $usd - (int) $back['u'], 'khr' => $khr - (int) $back['k']], 'took' => $took, 'n' => (int) one('SELECT COUNT(*) n FROM pos_bills WHERE shift_id = ? AND refunded_at IS NULL', [$s['id']])['n']];
}

/* ---------- Everything this person may see ---------- */
function billOut(array $b, array $pays): array
{
    return ['no' => (int) $b['no'], 'order' => (int) $b['order_no'], 'table' => $b['table_code'], 'to' => $b['away'] ? 'away' : 'here', 'at' => stamp($b['at']), 'by' => ['name' => [$b['staff_name'], $b['staff_name_km']]], 'lines' => json_decode($b['body'], true), 'sub' => (int) $b['sub_cents'], 'off' => (int) $b['off_cents'], 'pct' => $b['off_pct'] === null ? null : (int) $b['off_pct'], 'total' => (int) $b['total_cents'], 'tax' => (float) $b['tax'], 'rate' => (int) $b['rate'], 'refund' => $b['refunded_at'] !== null,
        'pays' => array_map(fn ($p) => ['how' => $p['how'], 'cents' => (int) $p['cents'], 'usd' => (int) $p['usd'], 'khr' => (int) $p['khr'], 'back' => ['usd' => (int) $p['back_usd'], 'khr' => (int) $p['back_khr']]], $pays)];
}
function billsOut(array $rows): array
{
    if (!$rows) return []; $pays = [];
    foreach (all('SELECT * FROM pos_payments WHERE bill_no IN (' . implode(',', array_map(fn ($b) => (int) $b['no'], $rows)) . ') ORDER BY id') as $p) $pays[$p['bill_no']][] = $p;
    return array_map(fn ($b) => billOut($b, $pays[$b['no']] ?? []), $rows);
}
function rev(): int { return (int) one('SELECT rev FROM pos_state WHERE id = 1')['rev']; }
function data(): array
{
    // Orders at the counter that nobody touched for half an hour: with something in them they go on hold, empty ones go away.
    if (one('SELECT id FROM pos_orders WHERE status = 0 AND table_code IS NULL AND held = 0 AND touched_at < NOW() - INTERVAL 30 MINUTE LIMIT 1')) {
        q('UPDATE pos_orders o SET o.status = 2 WHERE o.status = 0 AND o.table_code IS NULL AND o.held = 0 AND o.touched_at < NOW() - INTERVAL 30 MINUTE AND NOT EXISTS (SELECT 1 FROM pos_lines l WHERE l.order_id = o.id)');
        q('UPDATE pos_orders SET held = 1 WHERE status = 0 AND table_code IS NULL AND held = 0 AND touched_at < NOW() - INTERVAL 30 MINUTE'); q('UPDATE pos_state SET rev = rev + 1');
    }
    db()->beginTransaction(); // one moment of the shop, not a mixture of two
    $me = me(); $lines = $pays = $goods = $own = []; $till = in_array($me['role'], TILL, true); $rev = rev();
    foreach (all('SELECT l.* FROM pos_lines l JOIN pos_orders o ON o.id = l.order_id WHERE o.status = 0 ORDER BY l.pos') as $l) $lines[$l['order_id']][] = ['k' => (int) $l['k'], 'id' => (int) $l['item_id'], 'qty' => (int) $l['qty'], 'pick' => (object) json_decode($l['pick'], true), 'price' => (int) $l['price_cents'], 'note' => $l['note'], 'sent' => (bool) $l['sent'], 'paid' => (bool) $l['paid']] + ($l['grams'] > 0 ? ['kg' => $l['grams'] / 1000] : []);
    foreach (all('SELECT p.order_id, p.how, p.cents FROM pos_payments p JOIN pos_orders o ON o.id = p.order_id WHERE o.status = 0 ORDER BY p.id') as $p) $pays[$p['order_id']][] = ['how' => $p['how'], 'cents' => (int) $p['cents']];
    foreach (products() as $p) if ($p['own']) $own[] = ['id' => $p['id'], 'name' => $p['name'], 'price' => $p['price'], 'code' => $p['code'], 'stock' => $p['stock'], 'out' => $p['out']]; else $goods[$p['id']] = ['price' => $p['price'], 'stock' => $p['stock'], 'out' => $p['out']];
    $out = ['rev' => $rev, 'me' => $me['id'], 'team' => array_map(fn ($r) => ['id' => (int) $r['id'], 'name' => [$r['name'], $r['name_km']], 'role' => $r['role']], all('SELECT * FROM pos_staff WHERE active = 1 ORDER BY id')), 'goods' => (object) $goods, 'own' => $own,
        'orders' => array_map(fn ($o) => ['id' => (int) $o['id'], 'no' => (int) $o['no'], 'table' => $o['table_code'], 'to' => $o['away'] ? 'away' : 'here', 'guests' => (int) $o['guests'], 'held' => (bool) $o['held'], 'asked' => (bool) $o['asked'], 'at' => stamp($o['opened_at']), 'off' => $o['off_pct'] !== null ? ['pct' => (int) $o['off_pct']] : ($o['off_cents'] !== null ? ['cents' => (int) $o['off_cents']] : null), 'lines' => $lines[$o['id']] ?? [], 'pays' => $pays[$o['id']] ?? []], all('SELECT * FROM pos_orders WHERE status = 0 ORDER BY opened_at, id')),
        'tickets' => array_map(fn ($t) => ['id' => (int) $t['id'], 'order' => (int) $t['order_id'], 'table' => $t['table_code'], 'no' => (int) $t['no'], 'to' => $t['table_code'] !== null ? 'table' : ($t['away'] ? 'away' : 'here'), 'at' => stamp($t['at']), 'st' => $t['state'], 'done' => json_decode($t['done'], true), 'lines' => json_decode($t['body'], true)], all("SELECT t.*, o.table_code, o.no, o.away FROM pos_tickets t JOIN pos_orders o ON o.id = t.order_id WHERE t.state <> 'gone' ORDER BY t.at, t.id")),
        'booked' => (object) array_column(array_map(fn ($b) => ['c' => $b['table_code'], 'v' => ['name' => [$b['name'], $b['name_km']], 'at' => $b['at']]], all('SELECT * FROM pos_booked')), 'v', 'c'),
        'no' => (int) one('SELECT order_no FROM pos_state')['order_no'], 'bills' => $till ? billsOut(all('SELECT * FROM pos_bills ORDER BY no DESC LIMIT 60')) : [], 'opened' => null];
    if ($s = shift(false)) $out = array_merge($out, ['opened' => stamp($s['opened_at'])], $till ? drawer($s) : []);
    if ($till && ($last = one('SELECT close_usd, close_khr, close_count FROM pos_shifts WHERE closed_at IS NOT NULL ORDER BY id DESC LIMIT 1'))) $out['before'] = ['usd' => (int) $last['close_usd'], 'khr' => (int) $last['close_khr'], 'count' => (object) json_decode($last['close_count'], true)];
    db()->commit();
    return $out;
}

/* ---------- Orders ---------- */
function order(mixed $id): array { return one('SELECT * FROM pos_orders WHERE id = ? AND status = 0', [key53($id)]) ?? no('This order is finished already.', 'កុម្ម៉ង់នេះបានបញ្ចប់ហើយ។', 409); }
function linesOf(array $o): array { return all('SELECT * FROM pos_lines WHERE order_id = ? ORDER BY pos', [$o['id']]); }
function paidOn(array $o): int { return (int) one('SELECT COALESCE(SUM(cents), 0) c FROM pos_payments WHERE order_id = ?', [$o['id']])['c']; }
function untouched(array $o): void { if (one('SELECT id FROM pos_payments WHERE order_id = ? LIMIT 1', [$o['id']])) no('Part of it is paid already. Finish the payment first.', 'បានបង់មួយផ្នែកហើយ។ សូមបញ្ចប់ការគិតលុយសិន។', 409); }
function seatedAt(string $code): ?array { return one('SELECT * FROM pos_orders WHERE status = 0 AND table_code = ?', [$code]); }
function openOrder(array $c): void
{
    $id = key53($c['order'] ?? null); $table = isset($c['table']) ? tableOf($c['table']) : null; if (one('SELECT id FROM pos_orders WHERE id = ?', [$id])) strange();
    if ($table && seatedAt($table['code'])) no("Table {$table['code']} was just taken on another device.", "តុ {$table['code']} ទើបមានគេយកនៅឧបករណ៍ផ្សេង។", 409);
    if ($table) q('DELETE FROM pos_booked WHERE table_code = ?', [$table['code']]);
    q('UPDATE pos_state SET order_no = order_no + 1');
    q('INSERT INTO pos_orders (id, no, table_code, away, guests, staff_id, opened_at, touched_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())', [$id, one('SELECT order_no FROM pos_state')['order_no'], $table['code'] ?? null, ($c['to'] ?? '') === 'away' && !$table ? 1 : 0, $table ? whole($c['guests'] ?? null, 1, $table['seats']) : 0, me()['id']]);
}
function line(array $c): void
{
    $o = order($c['order'] ?? null); $k = key53($c['k'] ?? null); $p = product($c['item'] ?? null); $qty = whole($c['qty'] ?? null, 1, 999); $grams = whole($c['grams'] ?? 0, 0, 99999); $old = one('SELECT * FROM pos_lines WHERE k = ?', [$k]);
    if ($p['kg'] ? $grams < 1 || $qty !== 1 : $grams !== 0) strange();
    [$pick, $more] = picked($p, $c['pick'] ?? []); $note = text($c['note'] ?? '', 120, false); $json = say((object) $pick);
    if ($old && ((int) $old['order_id'] !== (int) $o['id'] || (int) $old['item_id'] !== $p['id'])) strange();
    if ($old && ($old['sent'] || $old['paid'])) no('This line cannot be changed any more.', 'មិនអាចកែជួរនេះទៀតទេ។', 409);
    if ($old && ($qty < $old['qty'] || $grams < $old['grams'] || $json !== $old['pick'])) untouched($o);
    if (!$old || $qty > $old['qty']) {
        $others = (int) one('SELECT COALESCE(SUM(qty), 0) n FROM pos_lines WHERE order_id = ? AND item_id = ? AND k <> ?', [$o['id'], $p['id'], $k])['n'];
        if ($p['out'] || $p['hide'] || ($p['stock'] !== null && (shape()['stockBlocks'] ?? true) && $others + $qty > $p['stock'])) no("{$p['name'][0]}: none left", "{$p['name'][1]} អស់ហើយ", 409);
    }
    if ($old) q('UPDATE pos_lines SET qty = ?, grams = ?, pick = ?, note = ?, price_cents = ? WHERE k = ?', [$qty, $grams, $json, $note, $json === $old['pick'] ? $old['price_cents'] : $p['price'] + $more, $k]); // the price of the moment it was ordered
    else q('INSERT INTO pos_lines (k, order_id, item_id, qty, grams, pick, note, price_cents) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [$k, $o['id'], $p['id'], $qty, $grams, $json, $note, $p['price'] + $more]);
    q('UPDATE pos_orders SET asked = 0, touched_at = NOW() WHERE id = ?', [$o['id']]);
}
function unline(array $c): void { $o = order($c['order'] ?? null); untouched($o); q('DELETE FROM pos_lines WHERE k = ? AND order_id = ? AND sent = 0', [key53($c['k'] ?? null), $o['id']]); touch53($o); }
function touch53(array $o): void { q('UPDATE pos_orders SET touched_at = NOW() WHERE id = ?', [$o['id']]); }
function emptyOrder(array $c): void { $o = order($c['order'] ?? null); untouched($o); if (one('SELECT k FROM pos_lines WHERE order_id = ? AND sent = 1 LIMIT 1', [$o['id']])) no('The kitchen already has part of it.', 'ផ្ទះបាយបានទទួលមួយផ្នែកហើយ។', 409); q('DELETE FROM pos_lines WHERE order_id = ?', [$o['id']]); q('UPDATE pos_orders SET off_pct = NULL, off_cents = NULL, off_by = NULL, touched_at = NOW() WHERE id = ?', [$o['id']]); }
function freeTable(array $c): void { $o = order($c['order'] ?? null); if (linesOf($o)) no('Something is on this order.', 'មានមុខក្នុងកុម្ម៉ង់នេះ។', 409); untouched($o); q('UPDATE pos_orders SET status = 2 WHERE id = ?', [$o['id']]); }
function hold(array $c): void { $o = order($c['order'] ?? null); if ($o['table_code'] !== null) strange(); if (!empty($c['held'])) untouched($o); q('UPDATE pos_orders SET held = ?, touched_at = NOW(), opened_at = IF(?, NOW(), opened_at) WHERE id = ?', [empty($c['held']) ? 0 : 1, empty($c['held']) ? 0 : 1, $o['id']]); }
function send(array $o, mixed $ticket): void
{
    if (empty(shape()['kitchen'])) strange();
    $new = array_values(array_filter(linesOf($o), fn ($l) => !$l['sent'])); if (!$new) return;
    $body = array_map(fn ($l) => ['k' => (int) $l['k'], 'id' => (int) $l['item_id'], 'qty' => (int) $l['qty'], 'said' => wordsOf(json_decode($l['pick'], true)), 'note' => $l['note']], $new);
    q('INSERT INTO pos_tickets (id, order_id, at, body) VALUES (?, ?, NOW(), ?)', [key53($ticket), $o['id'], say($body)]); q('UPDATE pos_lines SET sent = 1 WHERE order_id = ?', [$o['id']]); touch53($o);
}
function move(array $c): void
{
    $o = order($c['order'] ?? null); $to = tableOf($c['table'] ?? null)['code']; if ($o['table_code'] === null || $o['table_code'] === $to) strange(); $other = seatedAt($to); untouched($o);
    if ($other && empty($c['join'])) no("Table $to was just taken on another device.", "តុ $to ទើបមានគេយកនៅឧបករណ៍ផ្សេង។", 409);
    if (!$other) { q('DELETE FROM pos_booked WHERE table_code = ?', [$to]); q('UPDATE pos_orders SET table_code = ?, touched_at = NOW() WHERE id = ?', [$to, $o['id']]); return; }
    untouched($other); q('UPDATE pos_lines SET order_id = ? WHERE order_id = ?', [$other['id'], $o['id']]); q('UPDATE pos_tickets SET order_id = ? WHERE order_id = ?', [$other['id'], $o['id']]);
    q('UPDATE pos_orders SET guests = guests + ?, touched_at = NOW() WHERE id = ?', [$o['guests'], $other['id']]); q('UPDATE pos_orders SET status = 2 WHERE id = ?', [$o['id']]); note('join', "{$o['table_code']} + $to");
}
function book(array $c): void
{
    $t = tableOf($c['table'] ?? null)['code']; if (seatedAt($t)) no("Table $t was just taken on another device.", "តុ $t ទើបមានគេយកនៅឧបករណ៍ផ្សេង។", 409); if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', (string) ($c['at'] ?? '')) || !is_array($c['name'] ?? null)) strange();
    q('REPLACE INTO pos_booked (table_code, name, name_km, at) VALUES (?, ?, ?, ?)', [$t, text($c['name'][0] ?? null, 60), text($c['name'][1] ?? null, 60), $c['at']]);
}
// A dish the kitchen already has: only with a manager, and it is written down.
function void53(array $c): void
{
    $o = order($c['order'] ?? null); untouched($o); $l = one('SELECT * FROM pos_lines WHERE k = ? AND order_id = ?', [key53($c['k'] ?? null), $o['id']]) ?? no('This line is gone already.', 'ជួរនេះបាត់ហើយ។', 409); $why = text($c['why'] ?? null, 80); $by = manager($c['ok'] ?? null); $name = products()[$l['item_id']]['name'][0] ?? '?';
    q('INSERT INTO pos_voids (order_id, name, qty, cents, why, staff_id, ok_by, at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())', [$o['id'], $name, $l['qty'], lineSum($l), $why, me()['id'], $by]); q('DELETE FROM pos_lines WHERE k = ?', [$l['k']]); touch53($o);
    foreach (all('SELECT * FROM pos_tickets WHERE order_id = ?', [$o['id']]) as $t) { $left = array_values(array_filter(json_decode($t['body'], true), fn ($x) => $x['k'] !== (int) $l['k'])); $left ? q('UPDATE pos_tickets SET body = ? WHERE id = ?', [say($left), $t['id']]) : q('DELETE FROM pos_tickets WHERE id = ?', [$t['id']]); }
}
function tooMuch(array $o, int $sub): bool { return offOf($o, $sub) * 100 > $sub * shape()['maxDiscount']; }
function discount(array $c): void
{
    $o = order($c['order'] ?? null); untouched($o); $pct = isset($c['pct']) ? whole($c['pct'], 1, 100) : null; $cents = isset($c['cents']) ? whole($c['cents'], 1, 100000000) : null; if ($pct !== null && $cents !== null) strange();
    $new = ['off_pct' => $pct, 'off_cents' => $cents] + $o; $by = ($pct ?? $cents) !== null && tooMuch($new, subOf(linesOf($o))) ? manager($c['ok'] ?? null) : null;
    q('UPDATE pos_orders SET off_pct = ?, off_cents = ?, off_by = ?, touched_at = NOW() WHERE id = ?', [$pct, $cents, $by, $o['id']]);
}

/* ---------- Money comes in, and sometimes goes back ---------- */
function pay(array $c): array
{
    $s = shift(); $o = order($c['order'] ?? null); $lines = linesOf($o); if (!$lines) no('This order is empty.', 'កុម្ម៉ង់នេះទទេ។', 409);
    $how = in_array($c['how'] ?? '', ['cash', 'qr', 'card'], true) ? $c['how'] : strange(); if ($o['table_code'] !== null && !empty(shape()['kitchen']) && array_filter($lines, fn ($l) => !$l['sent'])) no('Send the order to the kitchen first.', 'សូមផ្ញើទៅផ្ទះបាយសិន។', 409);
    $sub = subOf($lines); if ($o['off_by'] === null && tooMuch($o, $sub)) no('The discount is too large now. A manager must agree.', 'បញ្ចុះតម្លៃច្រើនពេកហើយ។ ត្រូវការអ្នកគ្រប់គ្រង។', 409);
    $off = offOf($o, $sub); $total = $sub - $off; $left = $due = $total - paidOn($o); $parts = whole($c['parts'] ?? 0, 0, 50); $pick = $c['pick'] ?? null;
    if ($parts > 1) $due = min($left, near($left / $parts));
    elseif ($pick !== null) {
        $open = array_filter($lines, fn ($l) => !$l['paid']); $mine = is_array($pick) ? array_filter($open, fn ($l) => in_array((int) $l['k'], $pick, true)) : []; if (!$mine || count($mine) !== count($pick)) no('The order has changed. Look at it again.', 'កុម្ម៉ង់បានប្ដូរ។ សូមមើលម្ដងទៀត។', 409);
        $due = count($mine) === count($open) ? $left : min($left, near(subOf($mine) * $total / $sub));
    }
    // The customer pays what was shown. If the order changed meanwhile, nobody pays a surprise.
    if (($c['due'] ?? null) !== $due) no('The order has changed. Look at the total again.', 'កុម្ម៉ង់បានប្ដូរ។ សូមមើលចំនួនសរុបម្ដងទៀត។', 409);
    $usd = $khr = 0; $back = [0, 0];
    if ($how === 'cash') { $usd = whole($c['usd'] ?? null, 0, 100000000); $khr = whole($c['khr'] ?? null, 0, rate() ? 2000000000 : 0); $back = change($due, $usd, $khr, in_array($c['give'] ?? '', ['mix', 'usd', 'khr'], true) ? $c['give'] : 'mix') ?? no('That is not enough money.', 'លុយមិនគ្រប់ទេ។'); }
    q('INSERT INTO pos_payments (order_id, shift_id, how, cents, usd, khr, back_usd, back_khr, staff_id, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())', [$o['id'], $s['id'], $how, $due, $usd, $khr, ...$back, me()['id']]);
    if ($parts < 2 && $pick !== null) foreach ($mine as $l) q('UPDATE pos_lines SET paid = 1 WHERE k = ?', [$l['k']]);
    touch53($o); $out = ['back' => ['usd' => $back[0], 'khr' => $back[1]], 'left' => $left - $due, 'no' => null]; if ($left - $due > 0) return $out;

    if (!empty(shape()['kitchen']) && $o['table_code'] === null) send($o, $c['ticket'] ?? null);
    q('UPDATE pos_state SET bill_no = bill_no + 1'); $no = (int) one('SELECT bill_no FROM pos_state')['bill_no']; $me = me(); $P = products();
    $body = array_map(fn ($l) => ['name' => $P[$l['item_id']]['name'] ?? ['?', '?'], 'id' => (int) $l['item_id'], 'cat' => $P[$l['item_id']]['cat'] ?? 0, 'qty' => (int) $l['qty'], 'price' => (int) $l['price_cents'], 'sum' => lineSum($l), 'said' => wordsOf(json_decode($l['pick'], true))] + ($l['grams'] > 0 ? ['kg' => $l['grams'] / 1000] : []), $lines);
    q('INSERT INTO pos_bills (no, order_id, order_no, table_code, away, staff_id, staff_name, staff_name_km, shift_id, at, body, sub_cents, off_cents, off_pct, off_by, total_cents, tax, rate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?)', [$no, $o['id'], $o['no'], $o['table_code'], $o['away'], $me['id'], $me['name'], $me['name_km'], $s['id'], say($body), $sub, $off, $o['off_pct'], $o['off_by'], $total, shape()['tax'], rate()]);
    q('UPDATE pos_payments SET bill_no = ? WHERE order_id = ?', [$no, $o['id']]); q('UPDATE pos_orders SET status = 1 WHERE id = ?', [$o['id']]);
    foreach ($lines as $l) if ($l['grams'] == 0) stockBy((int) $l['item_id'], -$l['qty']);
    income($body, $total, 1);
    return ['no' => $no] + $out;
}
// Takings for the back office: the discount is shared over the categories, and the cents always add up to the total.
function income(array $body, int $total, int $sign): void
{
    $to = config()['income'] ?? null; if (!$to) return; $cats = []; foreach ($body as $l) $cats[$to['categories'][$l['cat']] ?? 0] = ($cats[$to['categories'][$l['cat']] ?? 0] ?? 0) + $l['sum'];
    $sub = array_sum($cats); $rest = $total; $n = count($cats); foreach ($cats as $cat => $sum) { $part = --$n ? ($sub ? near($sum * $total / $sub) : 0) : $rest; $rest -= $part; q('INSERT INTO bo_income (day, branch, category, cents, count) VALUES (CURDATE(), ?, ?, ?, ?) ON DUPLICATE KEY UPDATE cents = cents + VALUES(cents), count = count + VALUES(count)', [$to['branch'] ?? 0, $cat, $sign * $part, $n ? 0 : $sign]); }
}
function refund(array $c): void
{
    $s = shift(); $b = one('SELECT * FROM pos_bills WHERE no = ?', [whole($c['bill'] ?? null, 1, PHP_INT_MAX)]) ?? no('This bill was not found.', 'រកវិក្កយបត្រនេះមិនឃើញ។'); if ($b['refunded_at']) no('This bill is refunded already.', 'វិក្កយបត្រនេះបានសងហើយ។', 409); $by = manager($c['ok'] ?? null);
    $cash = (int) one("SELECT COALESCE(SUM(cents), 0) c FROM pos_payments WHERE bill_no = ? AND how = 'cash'", [$b['no']])['c']; [$usd, $khr] = change(0, $cash, 0, 'mix');
    q('UPDATE pos_bills SET refunded_at = NOW(), refund_by = ?, refund_ok = ?, refund_shift = ?, refund_usd = ?, refund_khr = ? WHERE no = ?', [me()['id'], $by, $s['id'], $usd, $khr, $b['no']]);
    $body = json_decode($b['body'], true); foreach ($body as $l) if (!isset($l['kg'])) stockBy($l['id'], $l['qty']); income($body, (int) $b['total_cents'], -1); note('refund', "bill {$b['no']}");
}
function counted(array $c): array { $list = is_array($c['count'] ?? null) ? $c['count'] : []; if (count($list) > 40) strange(); foreach ($list as $k => $n) if (!preg_match('/^[uk]\d{1,6}(\.\d\d?)?$/', (string) $k) || !is_int($n) || $n < 0 || $n > 100000) strange(); return [whole($c['usd'] ?? null, 0, 100000000), whole($c['khr'] ?? null, 0, 2000000000), say((object) array_filter($list))]; }
function openShift(array $c): void { if (shift(false)) no('A shift is open already.', 'មានវេនបើករួចហើយ។', 409); [$usd, $khr] = counted($c); q('INSERT INTO pos_shifts (opened_by, opened_at, open_usd, open_khr) VALUES (?, NOW(), ?, ?)', [me()['id'], $usd, $khr]); q('UPDATE pos_state SET order_no = 0'); note('shift', 'opened'); }
function closeShift(array $c): void { $s = shift(); [$usd, $khr, $count] = counted($c); $want = drawer($s)['box']; q('UPDATE pos_shifts SET closed_by = ?, closed_at = NOW(), want_usd = ?, want_khr = ?, close_usd = ?, close_khr = ?, close_count = ?, why = ? WHERE id = ?', [me()['id'], $want['usd'], $want['khr'], $usd, $khr, $count, text($c['why'] ?? '', 200, false), $s['id']]); note('shift', 'closed'); }

/* ---------- Products and kitchen ---------- */
function newProduct(array $c): void
{
    $id = key53($c['id'] ?? null); $code = (string) ($c['code'] ?? ''); if (!preg_match('/^[\w-]{4,20}$/', $code) || $id < 1000000 || isset(products()[$id])) strange(); foreach (products() as $p) if ($p['code'] === $code) no('This barcode is known already.', 'ស្គាល់ barcode នេះរួចហើយ។', 409);
    $name = text($c['name'] ?? null, 80); q('INSERT INTO pos_items (id, price_cents, own, name, code) VALUES (?, ?, 1, ?, ?)', [$id, whole($c['price'] ?? null, 1, 100000000), $name, $code]); unset($GLOBALS['products']); note('product', "$name $code");
}
function goods(array $c): void
{
    $p = product($c['id'] ?? null); $price = whole($c['price'] ?? null, 0, 100000000); $stock = !array_key_exists('stock', $c) ? $p['stock'] : ($c['stock'] === null || $p['kg'] ? null : whole($c['stock'], -1000000, 10000000)); // not sent: not touched, others may have sold meanwhile
    $name = $p['own'] ? text($c['name'] ?? null, 80) : null; $out = empty($c['out']) ? 0 : 1;
    q('INSERT INTO pos_items (id, price_cents, stock, counted, sold_out) VALUES (?, ?, ?, 1, ?) ON DUPLICATE KEY UPDATE price_cents = VALUES(price_cents), stock = VALUES(stock), counted = 1, sold_out = VALUES(sold_out), name = COALESCE(?, name)', [$p['id'], $price, $stock, $out, $name]); unset($GLOBALS['products']);
    note('product', "{$p['name'][0]}: {$p['price']} > $price, stock " . ($p['stock'] ?? '-') . ' > ' . ($stock ?? '-') . ($out ? ', sold out' : ''));
}
function cook(array $c): void { $t = one('SELECT * FROM pos_tickets WHERE id = ?', [key53($c['ticket'] ?? null)]); if (!$t) return; $k = key53($c['k'] ?? null); if (!in_array($k, array_column(json_decode($t['body'], true), 'k'), true)) return; $done = array_values(array_diff(json_decode($t['done'], true), [$k])); if (!empty($c['on'])) $done[] = $k; q('UPDATE pos_tickets SET done = ? WHERE id = ?', [say($done), $t['id']]); }
function bump(array $c): void { $t = one('SELECT * FROM pos_tickets WHERE id = ?', [key53($c['ticket'] ?? null)]); if ($t && (NEXT[$t['state']] ?? '') === ($c['to'] ?? null)) q('UPDATE pos_tickets SET state = ? WHERE id = ?', [$c['to'], $t['id']]); } // pressed on two screens: the second press does nothing

/* ---------- Saving: one change after the other, each of them whole or not at all ---------- */
function change1(array $c): array
{
    $key = text($c['key'] ?? null, 60); $do = is_string($c['do'] ?? null) ? $c['do'] : ''; if (!isset(MAY[$do])) strange(); $key = me()['id'] . ':' . $key;
    db()->beginTransaction();
    try {
        q('SELECT id FROM pos_state WHERE id = 1 FOR UPDATE'); unset($GLOBALS['products']);
        // The same change a second time, after a lost connection: it is not done again, the first answer is given again.
        if ($old = one('SELECT answer FROM pos_keys WHERE id = ?', [$key])) { db()->rollBack(); return json_decode($old['answer'], true); }
        if (!in_array(me()['role'], MAY[$do], true)) closed();
        $r = match ($do) {
            'open' => openOrder($c), 'free' => freeTable($c), 'line' => line($c), 'unline' => unline($c), 'empty' => emptyOrder($c), 'hold' => hold($c), 'move' => move($c), 'book' => book($c), 'void' => void53($c), 'off' => discount($c), 'pay' => pay($c), 'refund' => refund($c), 'opened' => openShift($c), 'closed' => closeShift($c), 'product' => newProduct($c), 'goods' => goods($c), 'cook' => cook($c), 'bump' => bump($c),
            'where' => q('UPDATE pos_orders SET away = ?, touched_at = NOW() WHERE id = ? AND table_code IS NULL', [($c['to'] ?? '') === 'away' ? 1 : 0, order($c['order'] ?? null)['id']]), 'send' => send(order($c['order'] ?? null), $c['ticket'] ?? null), 'ask' => q('UPDATE pos_orders SET asked = 1, touched_at = NOW() WHERE id = ?', [order($c['order'] ?? null)['id']]), 'unbook' => q('DELETE FROM pos_booked WHERE table_code = ?', [tableOf($c['table'] ?? null)['code']]),
        };
        $r = is_array($r) ? $r : []; q('INSERT INTO pos_keys (id, answer, at) VALUES (?, ?, NOW())', [$key, say((object) $r)]); q('UPDATE pos_state SET rev = rev + 1'); db()->commit(); return $r;
    } catch (Throwable $e) { if (db()->inTransaction()) db()->rollBack(); unset($GLOBALS['products']); throw $e; }
}
function save(array $in): array
{
    me(); $list = $in['changes'] ?? null; if (!is_array($list) || count($list) > 100) strange(); $out = [];
    foreach ($list as $c) try { $out[] = (object) change1(is_array($c) ? $c : strange()); } catch (Refuse $e) { return ['done' => count($out), 'out' => $out, 'say' => $e->say, 'data' => data()]; }
    if (random_int(1, 200) === 1) q('DELETE FROM pos_keys WHERE at < NOW() - INTERVAL 2 DAY');
    return ['done' => count($out), 'out' => $out, 'data' => data()];
}

/* ---------- One request ---------- */
if (defined('POS_NO_ANSWER')) return;
ini_set('display_errors', '0'); // errors go to the log, never to the page
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff');
try {
    ini_set('session.gc_maxlifetime', '43200'); session_name('pos'); session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Lax', 'cookie_secure' => ($_SERVER['HTTPS'] ?? 'off') !== 'off', 'use_strict_mode' => true, 'cookie_path' => '/']);
    $_SESSION['token'] ??= bin2hex(random_bytes(24)); $do = $_GET['do'] ?? ''; $post = $_SERVER['REQUEST_METHOD'] === 'POST'; $token = $_SESSION['token'];
    if ($post && !hash_equals($token, (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? ''))) answer(['say' => ['The page is too old. Please try again.', 'ទំព័រចាស់ពេក។ សូមសាកម្ដងទៀត។'], 'token' => $token], 419);
    $in = $post ? json_decode((string) file_get_contents('php://input'), true) : []; if (!is_array($in)) strange();
    if ($do === 'device' && $post) answer(letIn($in));
    // A device nobody let in learns nothing: no names, no prices, no totals.
    if (!device()) answer(['device' => true, 'token' => $token, 'say' => ['This device is new.', 'ឧបករណ៍នេះថ្មី។']], 403);
    if (!$post) {
        if (!me(false)) answer(['token' => $token, 'faces' => pinOnly() ? [] : array_map(fn ($r) => ['id' => (int) $r['id'], 'name' => [$r['name'], $r['name_km']], 'role' => $r['role']], all('SELECT * FROM pos_staff WHERE active = 1 ORDER BY id'))], 401);
        session_write_close(); if (random_int(1, 40) === 1) q('UPDATE pos_devices SET seen_at = NOW() WHERE id = ?', [device()['id']]);
        if ($do === 'bill') { if (!in_array(me()['role'], TILL, true)) closed(); $b = one('SELECT * FROM pos_bills WHERE no = ?', [(int) ($_GET['no'] ?? 0)]); answer(['bill' => $b ? billsOut([$b])[0] : null]); }
        if ($do !== 'data') no('Not found.', 'រកមិនឃើញ។', 404);
        if (isset($_GET['rev']) && (int) $_GET['rev'] === rev()) answer(['same' => true, 'token' => $token]);
        answer(['token' => $token, 'data' => data()]);
    }
    if ($do === 'signout') { $_SESSION = []; session_regenerate_id(true); answer(['ok' => true]); }
    answer(match ($do) { 'signin' => signIn($in), 'approve' => approve($in), 'save' => save($in), default => no('Not found.', 'រកមិនឃើញ។', 404) });
} catch (Refuse $e) {
    answer(['say' => $e->say], $e->status);
} catch (Throwable $e) {
    error_log('pos: ' . $e); // the details stay on the server
    answer(['say' => ['Something went wrong on the server.', 'មានបញ្ហានៅលើម៉ាស៊ីនមេ។']], 500);
}
