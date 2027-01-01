<?php
// Tables, people and devices, from the command line only:
//   php setup.php start "<manager>" ["<name in Khmer>"]            makes the tables, the first manager and a code for the first device
//   php setup.php staff cashier|waiter|kitchen|manager "<name>" ["<name in Khmer>"]
//   php setup.php pin <number> | off <number> | on <number>        a new PIN; stop somebody; let them in again
//   php setup.php device "<Counter 1>" | forget <number>           a code for another tablet; shut one out
//   php setup.php list
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
define('POS_NO_ANSWER', true);
require __DIR__ . '/api.php';

[$what, $a, $b, $c] = [$argv[1] ?? 'help', trim($argv[2] ?? ''), trim($argv[3] ?? ''), trim($argv[4] ?? '')];
function tell(string $text): void { echo $text, "\n"; }
function newPin(): array // easy ones and ones in use are not given
{
    $used = all('SELECT pin_hash FROM pos_staff');
    do { $pin = str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT); } while (preg_match('/^(\d)\1+$|0123|1234|2345|3456|4567|5678|6789|(19|20)\d\d/', $pin) || holder($pin, $used));
    return [$pin, password_hash($pin, PASSWORD_DEFAULT)];
}
function newStaff(string $role, string $name, string $km): void { [$pin, $hash] = newPin(); q('INSERT INTO pos_staff (name, name_km, role, pin_hash) VALUES (?, ?, ?, ?)', [$name, $km ?: $name, $role, $hash]); tell("$name ($role), number " . db()->lastInsertId() . "\nPIN: $pin\nIt is shown only now. Tell it to this person alone."); }
function newDevice(string $name): void { $from = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; $code = ''; for ($i = 0; $i < 10; $i++) $code .= $from[random_int(0, strlen($from) - 1)]; q('INSERT INTO pos_devices (name, code_hash, code_until) VALUES (?, ?, NOW() + INTERVAL 1 DAY)', [$name, hash('sha256', $code)]); tell("Code for the device \"$name\": " . substr($code, 0, 5) . '-' . substr($code, 5) . "\nType it on that device within one day. It works once."); }

if ($what === 'start') {
    if ($a === '') exit("Please give the name of the manager.\n");
    $sql = preg_replace('/--.*$/m', '', (string) file_get_contents(__DIR__ . '/schema.sql'));
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $statement) db()->exec($statement);
    q('INSERT IGNORE INTO pos_state (id) VALUES (1)');
    if (one('SELECT id FROM pos_staff LIMIT 1')) exit("There are people already. Use: php setup.php list\n");
    newStaff('manager', mb_substr($a, 0, 80), mb_substr($b, 0, 80)); tell(''); newDevice('First device');
} elseif ($what === 'staff' && in_array($a, ['cashier', 'waiter', 'kitchen', 'manager'], true) && $b !== '') newStaff($a, mb_substr($b, 0, 80), mb_substr($c, 0, 80));
elseif ($what === 'device' && $a !== '') newDevice(mb_substr($a, 0, 80));
elseif ($what === 'forget' && ctype_digit($a)) tell(q('DELETE FROM pos_devices WHERE id = ?', [$a])->rowCount() ? 'This device is shut out.' : 'There is no such device.');
elseif (in_array($what, ['pin', 'on', 'off'], true) && ctype_digit($a)) {
    $p = one('SELECT * FROM pos_staff WHERE id = ?', [$a]) ?? exit("Nobody has this number.\n");
    if ($what === 'off' && $p['role'] === 'manager' && (int) one("SELECT COUNT(*) n FROM pos_staff WHERE role = 'manager' AND active = 1 AND id <> ?", [$a])['n'] === 0) exit("This is the last manager. Add another one first.\n");
    if ($what === 'pin') { [$pin, $hash] = newPin(); q('UPDATE pos_staff SET pin_hash = ? WHERE id = ?', [$hash, $a]); q('DELETE FROM pos_tries WHERE id = ?', ["name:$a"]); tell("{$p['name']}\nPIN: $pin\nIt is shown only now."); }
    else { q('UPDATE pos_staff SET active = ? WHERE id = ?', [$what === 'on' ? 1 : 0, $a]); tell("{$p['name']}: " . ($what === 'on' ? 'may sign in' : 'may not sign in any more')); }
} elseif ($what === 'list') {
    foreach (all('SELECT * FROM pos_staff ORDER BY id') as $p) tell("{$p['id']}  {$p['name']}  {$p['role']}" . ($p['active'] ? '' : '  (off)')); tell('Devices:'); foreach (all('SELECT * FROM pos_devices ORDER BY id') as $d) tell("{$d['id']}  {$d['name']}  " . ($d['token_hash'] ? 'last seen ' . $d['seen_at'] : 'waiting for its code'));
} else exit(preg_replace('~^// ?~m', '', implode("\n", array_slice(explode("\n", (string) file_get_contents(__FILE__)), 1, 7))) . "\n");
