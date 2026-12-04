'use strict';

// Starter list of everyday staples. Values are per 100 g, rounded from USDA
// FoodData Central figures, and are approximations: brands, cuts and cooking
// methods vary. Columns: name, kcal, protein, carbs, fat, [serving label, grams]...
const STARTER_FOODS = [
  // Grains and starches
  ['White rice, cooked', 130, 2.7, 28.2, 0.3, ['1 rice bowl (200 g)', 200], ['1 cup (158 g)', 158]],
  ['Brown rice, cooked', 123, 2.7, 25.6, 1.0, ['1 rice bowl (200 g)', 200], ['1 cup (195 g)', 195]],
  ['Quinoa, cooked', 120, 4.4, 21.3, 1.9, ['1 cup (185 g)', 185]],
  ['Rolled oats, dry', 379, 13.2, 67.7, 6.5, ['1/2 cup (40 g)', 40]],
  ['White bread', 266, 8.9, 49.4, 3.3, ['1 slice (30 g)', 30]],
  ['Wholemeal bread', 252, 12.4, 42.7, 3.5, ['1 slice (32 g)', 32]],
  ['Pasta, cooked', 158, 5.8, 30.9, 0.9, ['1 cup (140 g)', 140]],
  ['Egg noodles, cooked', 138, 4.5, 25.2, 2.1, ['1 cup (160 g)', 160]],
  ['Rice noodles, cooked', 108, 1.8, 24.0, 0.2, ['1 cup (176 g)', 176]],
  ['Potato, boiled', 87, 1.9, 20.1, 0.1, ['1 medium (150 g)', 150]],
  ['Sweet potato, baked', 90, 2.0, 20.7, 0.2, ['1 medium (114 g)', 114]],
  ['Sweetcorn, cooked', 96, 3.4, 21.0, 1.5, ['1 ear (90 g)', 90]],

  // Protein
  ['Egg, whole', 143, 12.6, 0.7, 9.5, ['1 large egg (50 g)', 50]],
  ['Egg, hard boiled', 155, 12.6, 1.1, 10.6, ['1 large egg (50 g)', 50]],
  ['Egg white', 52, 10.9, 0.7, 0.2, ['1 large egg white (33 g)', 33]],
  ['Chicken breast, cooked, no skin', 165, 31.0, 0, 3.6, ['1 palm sized piece (120 g)', 120]],
  ['Chicken thigh, cooked, no skin', 179, 24.8, 0, 8.2, ['1 thigh (110 g)', 110]],
  ['Beef mince, 85% lean, cooked', 250, 26.0, 0, 15.0, ['1 patty (85 g)', 85]],
  ['Pork loin, cooked', 242, 27.3, 0, 13.9, ['1 chop (120 g)', 120]],
  ['Salmon, cooked', 206, 22.1, 0, 12.4, ['1 fillet (150 g)', 150]],
  ['White fish (cod), cooked', 105, 22.8, 0, 0.9, ['1 fillet (150 g)', 150]],
  ['Tuna, canned in water, drained', 116, 25.5, 0, 0.8, ['1 small can (95 g)', 95]],
  ['Prawns, cooked', 99, 24.0, 0.2, 0.3, ['6 medium (60 g)', 60]],
  ['Tofu, firm', 144, 17.3, 2.8, 8.7, ['1/2 block (150 g)', 150]],
  ['Tempeh', 192, 20.3, 7.6, 10.8, ['1 piece (85 g)', 85]],
  ['Lentils, cooked', 116, 9.0, 20.1, 0.4, ['1 cup (198 g)', 198]],
  ['Chickpeas, cooked', 164, 8.9, 27.4, 2.6, ['1 cup (164 g)', 164]],
  ['Kidney beans, cooked', 127, 8.7, 22.8, 0.5, ['1 cup (177 g)', 177]],
  ['Edamame, shelled', 121, 11.9, 8.9, 5.2, ['1 cup (155 g)', 155]],

  // Dairy
  ['Milk, whole', 61, 3.2, 4.8, 3.3, ['1 glass (250 ml)', 258]],
  ['Milk, skimmed', 34, 3.4, 5.0, 0.1, ['1 glass (250 ml)', 258]],
  ['Yogurt, plain, whole milk', 61, 3.5, 4.7, 3.3, ['1 tub (150 g)', 150]],
  ['Greek yogurt, plain, non-fat', 59, 10.2, 3.6, 0.4, ['1 tub (170 g)', 170]],
  ['Cheddar cheese', 403, 23.0, 3.1, 33.0, ['1 slice (28 g)', 28]],
  ['Butter', 717, 0.9, 0.1, 81.1, ['1 tbsp (14 g)', 14], ['1 tsp (5 g)', 5]],

  // Fats, nuts and spreads
  ['Olive oil', 884, 0, 0, 100, ['1 tbsp (13.5 g)', 13.5], ['1 tsp (4.5 g)', 4.5]],
  ['Mayonnaise', 680, 1.0, 0.6, 75.0, ['1 tbsp (14 g)', 14]],
  ['Coconut milk, canned', 197, 2.0, 2.8, 21.3, ['1/4 cup (60 g)', 60]],
  ['Peanut butter', 598, 22.2, 22.3, 51.4, ['1 tbsp (16 g)', 16]],
  ['Almonds', 579, 21.2, 21.6, 49.9, ['1 handful (28 g)', 28]],
  ['Cashews', 553, 18.2, 30.2, 43.9, ['1 handful (28 g)', 28]],
  ['Walnuts', 654, 15.2, 13.7, 65.2, ['1 handful (28 g)', 28]],
  ['Peanuts, roasted', 585, 23.7, 21.5, 49.7, ['1 handful (28 g)', 28]],
  ['Avocado', 160, 2.0, 8.5, 14.7, ['1/2 avocado (100 g)', 100]],

  // Fruit
  ['Banana', 89, 1.1, 22.8, 0.3, ['1 medium (118 g)', 118]],
  ['Apple', 52, 0.3, 13.8, 0.2, ['1 medium (182 g)', 182]],
  ['Orange', 47, 0.9, 11.8, 0.1, ['1 medium (131 g)', 131]],
  ['Grapes', 69, 0.7, 18.1, 0.2, ['1 cup (150 g)', 150]],
  ['Watermelon', 30, 0.6, 7.6, 0.2, ['1 wedge (280 g)', 280]],
  ['Mango', 60, 0.8, 15.0, 0.4, ['1 cup, sliced (165 g)', 165]],
  ['Papaya', 43, 0.5, 10.8, 0.3, ['1 cup, cubed (145 g)', 145]],
  ['Pineapple', 50, 0.5, 13.1, 0.1, ['1 cup, chunks (165 g)', 165]],
  ['Strawberries', 32, 0.7, 7.7, 0.3, ['1 cup (150 g)', 150]],
  ['Blueberries', 57, 0.7, 14.5, 0.3, ['1 cup (148 g)', 148]],

  // Vegetables
  ['Broccoli, cooked', 35, 2.4, 7.2, 0.4, ['1 cup (156 g)', 156]],
  ['Spinach, raw', 23, 2.9, 3.6, 0.4, ['1 cup (30 g)', 30]],
  ['Carrot, raw', 41, 0.9, 9.6, 0.2, ['1 medium (61 g)', 61]],
  ['Tomato', 18, 0.9, 3.9, 0.2, ['1 medium (123 g)', 123]],
  ['Cucumber', 15, 0.7, 3.6, 0.1, ['1/2 cucumber (150 g)', 150]],
  ['Lettuce', 15, 1.4, 2.9, 0.2, ['1 cup (36 g)', 36]],
  ['Onion', 40, 1.1, 9.3, 0.1, ['1 medium (110 g)', 110]],

  // Sweets, snacks and drinks
  ['Sugar', 387, 0, 100, 0, ['1 tsp (4 g)', 4]],
  ['Honey', 304, 0.3, 82.4, 0, ['1 tbsp (21 g)', 21]],
  ['Dark chocolate, 70 to 85%', 598, 7.8, 45.9, 42.6, ['1 square (10 g)', 10]],
  ['Milk chocolate', 535, 7.7, 59.4, 29.7, ['1 small bar (40 g)', 40]],
  ['Potato chips', 536, 7.0, 53.0, 35.0, ['1 small bag (28 g)', 28]],
  ['Cola, regular', 42, 0, 10.6, 0, ['1 can (330 ml)', 340]],
  ['Orange juice', 45, 0.7, 10.4, 0.2, ['1 glass (250 ml)', 258]],
  ['Beer, regular', 43, 0.5, 3.6, 0, ['1 can (330 ml)', 333]],
].map(([name, kcal, p, c, f, ...servings]) => ({
  name, brand: '', kcal, p, c, f,
  baseLabel: '100 g', baseG: 100,
  servings: servings.map(([label, g]) => ({ label, g })),
  src: 'starter',
}));

// Rough MET values (Compendium of Physical Activities) for the burn estimate.
const ACTIVITIES = [
  ['Walking, brisk', 4.3],
  ['Running', 9.8],
  ['Cycling', 7.5],
  ['Swimming', 6.0],
  ['Strength training', 3.5],
  ['HIIT or circuits', 8.0],
  ['Yoga', 2.5],
  ['Badminton', 5.5],
  ['Football', 7.0],
  ['Other', 0],
];
