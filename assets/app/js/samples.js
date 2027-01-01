// Invented businesses with invented prices. Names are pairs: [English, Khmer]. Money is in cents, so nothing is ever rounded wrong.
const POS = {
    preview: true, api: '', langs: ['en', 'km'], logo: '', qr: '', sign: '$', maxOff: 10, stockBlocks: true, choices: {},
    receipt: { address: ['Sample street 12, Sample town', 'ផ្លូវគំរូ លេខ 12'], phone: '', tax: '', thanks: ['Thank you. See you again!', 'សូមអរគុណ សូមអញ្ជើញមកម្ដងទៀត!'] },
};
const RATE = 4100; // riel for one dollar
// one: exactly one is chosen. first: the usual one. quiet: the usual one is not written on the order. label: written with its name, 'Ice: Less'.
const G = {
    dish: { name: ['Size', 'ទំហំ'], one: 1, list: [[['Small', 'តូច'], 0], [['Large', 'ធំ'], 150]] },
    cup: { name: ['Size', 'ទំហំ'], one: 1, list: [[['S', 'S'], 0], [['M', 'M'], 50], [['L', 'L'], 100]] },
    sugar: { name: ['Sugar', 'ស្ករ'], one: 1, first: 2, quiet: 1, label: 1, list: [[['None', 'គ្មាន'], 0], [['25%', '25%'], 0], [['50%', '50%'], 0], [['100%', '100%'], 0]] },
    ice: { name: ['Ice', 'ទឹកកក'], one: 1, quiet: 1, label: 1, list: [[['Normal', 'ធម្មតា'], 0], [['Less', 'តិច'], 0], [['None', 'គ្មាន'], 0]] },
    coffee: { name: ['Extras', 'ថែម'], list: [[['Extra shot', 'ថែមកាហ្វេ'], 50], [['Oat milk', 'ទឹកដោះគោអូត'], 60], [['Pearls', 'គុជ'], 40]] },
    extra: { name: ['Extras', 'ថែម'], list: [[['Fried egg', 'ពងចៀន'], 50], [['More rice', 'ថែមបាយ'], 50], [['More meat', 'ថែមសាច់'], 150]] },
    spice: { name: ['Chili', 'ម្ទេស'], one: 1, quiet: 1, label: 1, list: [[['Normal', 'ធម្មតា'], 0], [['Less', 'ហឹរតិច'], 0], [['None', 'មិនហឹរ'], 0]] },
    wear: { name: ['Size', 'ទំហំ'], one: 1, first: 1, list: [[['S', 'S'], 0], [['M', 'M'], 0], [['L', 'L'], 0], [['XL', 'XL'], 100]] },
    foot: { name: ['Size', 'លេខ'], one: 1, first: 2, list: ['37', '38', '39', '40', '41', '42'].map((n) => [[n, n], 0]) },
    shade: { name: ['Colour', 'ពណ៌'], one: 1, quiet: 1, list: [[['As shown', 'ដូចរូប'], 0], [['White', 'ស'], 0], [['Black', 'ខ្មៅ'], 0]] },
};
const FOLK = {
    sokha: { name: ['Sokha Chan', 'ចាន់ សុខា'], role: 'cashier', pin: '1111' }, dara: { name: ['Dara Kim', 'គឹម ដារ៉ា'], role: 'waiter', pin: '2222' },
    maly: { name: ['Maly Sok', 'សុខ ម៉ាលី'], role: 'kitchen', pin: '3333' }, vanna: { name: ['Vanna Ly', 'លី វណ្ណា'], role: 'manager', pin: '4444' },
};
const NOTES = { dish: [['No chili', 'មិនដាក់ម្ទេស'], ['No sugar', 'មិនដាក់ស្ករ'], ['Takeaway box', 'ខ្ចប់យកទៅផ្ទះ'], ['Serve first', 'លើកមុន']], cup: [['Very hot', 'ក្ដៅខ្លាំង'], ['No straw', 'មិនយកបំពង់'], ['Two cups', 'ចែកពីរកែវ']], shop: [['Gift wrap', 'ខ្ចប់ជាកាដូ'], ['Deliver later', 'ដឹកតាមក្រោយ']] };
// way: 'tables' (an order lives on a table), 'quick' (order, pay, make), 'scan' (barcodes).
const TRADES = {
    restaurant: {
        trade: ['Restaurant', 'ភោជនីយដ្ឋាន'], name: ['Lotus Kitchen', 'ផ្ទះបាយឈូក'], icon: 'utensils', way: 'tables', tax: 10, notes: NOTES.dish, kitchen: true, item: ['dish', 'ម្ហូប'],
        poster: [['Prawns from the coast, every Friday', 'បង្គាពីឆ្នេរសមុទ្រ រៀងរាល់ថ្ងៃសុក្រ'], ['Grilled over charcoal until they are gone.', 'អាំងលើធ្យូង លក់រហូតអស់។'], ['plate', 'salad,prawn'], 'grilled-prawns'],
        cats: [['soup', 'Soup & noodles', 'ស៊ុប និងមី', 1], ['pot', 'Rice & mains', 'បាយ និងម្ហូប', 3], ['flame', 'From the grill', 'អាំង', 0], ['leaf', 'Snacks & greens', 'ក្លែម និងបន្លែ', 2], ['cup', 'Drinks', 'ភេសជ្ជៈ', 0], ['cake', 'Sweets', 'បង្អែម', 1]],
        items: [
            [0, ['Beef noodle soup', 'គុយទាវសាច់គោ'], 350, ['bowl', '#c9803c', 'noodles,meat,greens'], ['dish', 'extra']], [0, ['Sour fish soup', 'សម្លម្ជូរត្រី'], 450, ['bowl', '#e0762f', 'tofu,greens,chili'], ['dish', 'spice']], [0, ['Prawn egg noodles', 'មីបង្គាពងទា'], 475, ['bowl', '#e8a344', 'noodles,prawn,lime'], ['dish', 'spice']], [0, ['Green curry noodles', 'នំបញ្ចុកសម្លខ្មែរ'], 300, ['bowl', '#9db649', 'noodles,greens,chili'], ['dish']],
            [1, ['Beef lok lak', 'ឡុកឡាក់សាច់គោ'], 550, ['plate', 'rice,lokLak,greens'], ['extra']], [1, ['Fish amok', 'អាម៉ុកត្រី'], 500, ['bowl', '#eab04a', 'tofu,greens,chili', '#6fa352'], ['spice']], [1, ['Chicken fried rice', 'បាយឆាសាច់មាន់'], 400, ['plate', 'rice,egg,greens'], ['dish', 'extra', 'spice']], [1, ['Steamed rice', 'បាយស'], 50, ['bowl', '#fffdf4', 'cold', '#8fb8d8']],
            [2, ['Half roast chicken', 'មាន់អាំងកន្លះក្បាល'], 650, ['plate', 'leg,salad']], [2, ['Beef skewers', 'សាច់គោចង្កាក់'], 300, ['plate', 'skewers'], ['spice']], [2, ['Grilled river fish', 'ត្រីអាំង'], 750, ['plate', 'fish,lime'], ['spice']], [2, ['Grilled prawns', 'បង្គាអាំង'], 900, ['plate', 'salad,prawn'], [], { out: 1 }],
            [3, ['Spring rolls', 'ចៃយ៉'], 300, ['plate', 'rolls']], [3, ['Green mango salad', 'ញាំស្វាយខ្ចី'], 325, ['plate', 'salad'], ['spice']], [3, ['Morning glory', 'ឆាត្រកួន'], 275, ['plate', 'morning,chili']],
            [4, ['Iced jasmine tea', 'តែម្លិះទឹកកក'], 75, ['glass', '#c98a3a', 'ice']], [4, ['Lime soda', 'សូដាក្រូចឆ្មារ'], 175, ['glass', '#dff0a8', 'ice,straw,fruit'], ['sugar']], [4, ['Fresh coconut', 'ទឹកដូង'], 200, ['coconut']], [4, ['Cold beer', 'ស្រាបៀរ'], 225, ['glass', '#f0b429', 'foam']],
            [5, ['Mango sticky rice', 'បាយដំណើបស្វាយ'], 300, ['plate', 'rice,mango']], [5, ['Banana fritters', 'ចេកចៀន'], 200, ['plate', 'fritters']],
            [1, ['Meal for two', 'ឈុតសម្រាប់ពីរនាក់'], 1450, ['plate', 'leg,rice,salad'], [], { set: [['Half roast chicken', 'មាន់អាំង'], ['2 × steamed rice', 'បាយស 2'], ['Mango salad', 'ញាំស្វាយ'], ['2 × iced tea', 'តែទឹកកក 2']], was: 1675 }],
        ],
        areas: [['Inside', 'ខាងក្នុង'], ['Garden', 'សួនច្បារ', 'garden']],
        // code, area, seats, x, y in percent of the floor, r = round
        tables: [['1', 0, 2, 13, 22, 'r'], ['2', 0, 2, 32, 22, 'r'], ['3', 0, 4, 54, 23], ['4', 0, 4, 80, 23], ['5', 0, 4, 15, 58], ['6', 0, 6, 43, 60], ['7', 0, 8, 78, 62], ['G1', 1, 4, 18, 28, 'r'], ['G2', 1, 4, 47, 26, 'r'], ['G3', 1, 6, 79, 30], ['G4', 1, 2, 20, 70, 'r'], ['G5', 1, 4, 52, 70]],
    },
    cafe: {
        trade: ['Café', 'ហាងកាហ្វេ'], name: ['Morning Cup', 'កាហ្វេពេលព្រឹក'], icon: 'cup', way: 'quick', tax: 10, notes: NOTES.cup, kitchen: true, item: ['drink', 'មុខ'],
        poster: [['Iced coffee, the way you grew up with it', 'កាហ្វេទឹកដោះគោទឹកកក រសជាតិដើម'], ['Slow drip, sweet milk, a tall glass.', 'ចម្រោះយឺតៗ ទឹកដោះគោខាប់ កែវខ្ពស់។'], ['glass', '#8a5530', 'ice,straw', '#f2dfc4'], 'iced-milk-coffee'],
        cats: [['cup', 'Coffee', 'កាហ្វេ', 1], ['leaf', 'Tea & matcha', 'តែ និងម៉ាឆា', 2], ['star', 'Smoothies', 'ទឹកក្រឡុក', 3], ['cake', 'Bakery', 'នំ', 0]],
        items: [
            [0, ['Iced milk coffee', 'កាហ្វេទឹកដោះគោទឹកកក'], 175, ['glass', '#8a5530', 'ice,straw', '#f2dfc4'], ['cup', 'sugar', 'ice', 'coffee']], [0, ['Vienna coffee', 'កាហ្វេក្រែម'], 250, ['mug', '#c79a6b', '#fff4e2'], ['cup', 'sugar', 'coffee']], [0, ['Cappuccino', 'កាពូស៊ីណូ'], 225, ['mug', '#a86b3c'], ['cup', 'sugar', 'coffee']], [0, ['Americano', 'អាមេរិកាណូ'], 175, ['cup', '#5b3a24'], ['cup', 'sugar', 'coffee']], [0, ['Coconut coffee', 'កាហ្វេដូង'], 275, ['glass', '#7b4b2a', 'ice,foam'], ['cup', 'sugar', 'ice']],
            [1, ['Matcha latte', 'ម៉ាឆាឡាតេ'], 275, ['glass', '#8fbf5d', 'ice', '#f7f5e4'], ['cup', 'sugar', 'ice', 'coffee']], [1, ['Milk tea', 'តែទឹកដោះគោ'], 225, ['glass', '#d98a4b', 'ice,straw', '#fae7cf'], ['cup', 'sugar', 'ice', 'coffee']], [1, ['Lemon tea', 'តែក្រូចឆ្មារ'], 175, ['glass', '#d9942e', 'ice,fruit'], ['cup', 'sugar', 'ice']], [1, ['Hot jasmine tea', 'តែម្លិះក្ដៅ'], 125, ['mug', '#d6a13f', '#e9c069'], []],
            [2, ['Mango smoothie', 'ក្រឡុកស្វាយ'], 275, ['glass', '#f7b32e', 'straw,leaf'], ['cup', 'sugar']], [2, ['Passion juice', 'ទឹកផាសិន'], 275, ['glass', '#f2a01f', 'straw,fruit'], ['cup', 'sugar']], [2, ['Strawberry smoothie', 'ក្រឡុកស្ត្របឺរី'], 300, ['glass', '#e8607a', 'straw,leaf'], ['cup', 'sugar']], [2, ['Kiwi smoothie', 'ក្រឡុកគីវី'], 300, ['glass', '#a9c76b', 'straw,foam'], ['cup', 'sugar'], { out: 1 }],
            [3, ['Croissant', 'ក្រូសង់'], 175, ['croissant']], [3, ['Banana bread', 'នំចេក'], 200, ['loaf']], [3, ['Cheesecake', 'នំឈីស'], 325, ['slice', '#f1cf83', '#fff4d6']], [3, ['Chocolate cookie', 'ខូឃីសូកូឡា'], 125, ['cookie']], [3, ['Egg sandwich', 'សាំងវិចពងមាន់'], 275, ['sandwich']],
        ],
    },
    mart: {
        trade: ['Mini mart', 'ម៉ាត'], name: ['Riverside Store', 'ហាងមាត់ទន្លេ'], icon: 'cart', way: 'scan', tax: 10, notes: NOTES.shop, item: ['product', 'ទំនិញ'],
        poster: [['Fruit from the morning market', 'ផ្លែឈើពីផ្សារពេលព្រឹក'], ['Weighed for you at the counter.', 'ថ្លឹងជូននៅតុគិតលុយ។'], ['mangoes'], 'mangoes'],
        cats: [['cup', 'Drinks', 'ភេសជ្ជៈ', 0], ['box', 'Snacks', 'ចំណី', 1], ['bag', 'Kitchen', 'គ្រឿងផ្ទះបាយ', 3], ['star', 'Care & cleaning', 'អនាម័យ', 2], ['leaf', 'Fresh, by weight', 'ផ្លែឈើ (ថ្លឹង)', 1]],
        items: [
            [0, ['Water 500 ml', 'ទឹកសុទ្ធ 500ml'], 25, ['bottle', '#a9d8f5'], [], { stock: 96 }], [0, ['Coffee beans', 'គ្រាប់កាហ្វេ'], 480, ['pouch', '#6b4226', '#f3dfc2'], [], { stock: 48 }], [0, ['Lemon tea', 'តែក្រូចឆ្មារ'], 90, ['bottle', '#d9942e', '#fff4d8', '#8a5a14'], [], { stock: 31 }], [0, ['Fresh milk 1 L', 'ទឹកដោះគោស្រស់ 1L'], 210, ['carton', '#2f7fc4'], [], { stock: 12 }],
            [1, ['Potato chips', 'ដំឡូងបន្ទះ'], 125, ['pouch', '#e0632b'], [], { stock: 22 }], [1, ['Cup noodles', 'មីកែវ'], 85, ['cup', '#d6453d'], [], { stock: 40 }], [1, ['Butter biscuits', 'នំប៊ីស្គី'], 150, ['box', '#b9762f', '#fff3d6'], [], { stock: 9 }], [1, ['Seaweed crisps', 'សារាយស្រួយ'], 110, ['pouch', '#3b7d52', '#dff2c9'], [], { stock: 3 }],
            [2, ['Jasmine rice 5 kg', 'អង្ករម្លិះ 5kg'], 650, ['sack', '#2f7a4d'], [], { stock: 14 }], [2, ['Eggs, 10', 'ពងមាន់ 10'], 160, ['eggs'], [], { stock: 18 }], [2, ['Honey', 'ទឹកឃ្មុំ'], 545, ['bottle', '#8a3f1d', '#ffe3a3', '#b3261e'], [], { stock: 20 }], [2, ['Cooking oil 1 L', 'ប្រេងឆា 1L'], 230, ['bottle', '#f3c53d', '#fff8db', '#c2410c'], [], { stock: 16 }],
            [3, ['Soap bar', 'សាប៊ូដុំ'], 140, ['box', '#7fb04a', '#f4fbe8'], [], { stock: 11 }], [3, ['Toothpaste', 'ថ្នាំដុសធ្មេញ'], 175, ['tube', '#1d8fa8'], [], { stock: 25 }], [3, ['Tissue roll', 'ក្រដាសអនាម័យ'], 95, ['box', '#6fb3d9'], [], { stock: 33 }], [3, ['Washing pods', 'គ្រាប់សាប៊ូបោកខោអាវ'], 280, ['pouch', '#2b5fb8', '#fff'], [], { stock: 13 }],
            [4, ['Apples', 'ប៉ោម'], 320, ['apple'], [], { kg: 1 }], [4, ['Bananas', 'ចេក'], 120, ['banana'], [], { kg: 1 }], [4, ['Mangoes', 'ស្វាយ'], 180, ['mangoes'], [], { kg: 1 }], [4, ['Oranges', 'ក្រូច'], 220, ['orange'], [], { kg: 1 }],
            [0, ['Bag of ice', 'ទឹកកកមួយថង់'], 50, ['ice'], [], { quick: 1 }], [0, ['Fresh coconut', 'ទឹកដូង'], 100, ['coconut'], [], { quick: 1 }],
        ],
    },
    clothes: {
        trade: ['Clothes shop', 'ហាងសម្លៀកបំពាក់'], name: ['Thread House', 'ផ្ទះសម្លៀកបំពាក់'], icon: 'shirt', way: 'scan', tax: 0, notes: NOTES.shop, item: ['product', 'ទំនិញ'],
        poster: [['New colours on the rail', 'ពណ៌ថ្មីមកដល់ហើយ'], ['Come in and try one on.', 'ចូលមកសាកពាក់មើលបាន។'], ['tee', '#e8674a'], 'hangers'],
        cats: [['shirt', 'Tops', 'អាវ', 1], ['user', 'Trousers', 'ខោ', 0], ['star', 'Skirts & dresses', 'សំពត់ និងរ៉ូប', 3], ['shoe', 'Shoes', 'ស្បែកជើង', 2], ['bag', 'Extras', 'គ្រឿងបន្ថែម', 1]],
        items: [
            [0, ['Cotton T-shirt', 'អាវយឺតកប្បាស'], 900, ['tee', '#e9eef2', '#ffd9c9'], ['wear', 'shade'], { stock: 24 }], [0, ['Plaid shirt', 'អាវក្រឡា'], 1900, ['shirt', '#5a4f86'], ['wear'], { stock: 11 }], [0, ['Striped shirt', 'អាវឆ្នូត'], 2100, ['shirt', '#6f8fb5'], ['wear'], { stock: 2 }], [0, ['Denim jacket', 'អាវខូវប៊យ'], 3400, ['jacket', '#5f8db5'], ['wear'], { stock: 5 }],
            [1, ['Wide trousers', 'ខោជើងធំ'], 2200, ['pants', '#8a7358'], ['wear'], { stock: 9 }], [1, ['Blue jeans', 'ខោខូវប៊យ'], 2600, ['pants', '#3f648f'], ['wear'], { stock: 14 }],
            [2, ['Pleated skirt', 'សំពត់ផ្នត់'], 1800, ['skirt', '#d79a9f'], ['wear'], { stock: 7 }], [2, ['Printed skirt', 'សំពត់ផ្កា'], 1600, ['skirt', '#3d5f80'], ['wear'], { stock: 12 }], [2, ['Summer dress', 'រ៉ូបរដូវក្ដៅ'], 2900, ['dress', '#e6b3a3', '#5b4a63'], ['wear'], { stock: 6, was: 3600 }],
            [3, ['Canvas shoes', 'ស្បែកជើងក្រណាត់'], 2400, ['shoe', '#2f5a80'], ['foot'], { stock: 12 }], [3, ['Leather shoes', 'ស្បែកជើងស្បែក'], 4500, ['shoe', '#a4562f'], ['foot'], { stock: 10 }], [3, ['Black boots', 'ស្បែកជើងកវែង'], 4900, ['shoe', '#2a2a2e'], ['foot'], { stock: 4 }],
            [4, ['Straw hat', 'មួកចំបើង'], 700, ['cap', '#d9b36a'], [], { stock: 15 }], [4, ['Socks', 'ស្រោមជើង'], 250, ['socks', '#e0953a'], [], { stock: 40 }], [4, ['Tote bag', 'កាបូបក្រណាត់'], 950, ['bag', '#5c86b5'], [], { stock: 8 }], [4, ['Backpack', 'កាបូបស្ពាយ'], 2800, ['bag', '#7a6a52'], [], { stock: 9 }],
        ],
    },
};
// EAN-13: numbers that start with 20 are kept for codes a shop makes itself.
const ean = (n) => { const d = `20${String(n).padStart(10, '0')}`, sum = [...d].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0); return d + ((10 - (sum % 10)) % 10); };
Object.values(TRADES).forEach((T, n) => { T.items = T.items.map(([cat, name, price, pic, opts = [], more = {}], i) => ({ id: i + 1, cat, name, price, pic, opts, code: ean((n + 1) * 1000 + i + 1), ...more })); });
