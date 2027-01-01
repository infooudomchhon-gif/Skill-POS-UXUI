<?php
// Copy to config.php and fill in. Never put config.php in Git. The web server must only show the folder dist.
return [
    'dsn' => 'mysql:host=127.0.0.1;dbname=my_shop;charset=utf8mb4',
    'user' => 'my_user',
    'password' => '',
    // The same file the till was built from: products, options, tables, rate and tax.
    'pos' => __DIR__ . '/../pos.json',
    'timezone' => 'Asia/Phnom_Penh',
    // Send the takings of every bill to a back office made with cudev-uxui-backoffice in the same database (table bo_income).
    // 'income' => ['branch' => 0, 'categories' => [0, 0, 1, 2]],   // for each category of the till, in order: the category of the back office
    'income' => null,
];
