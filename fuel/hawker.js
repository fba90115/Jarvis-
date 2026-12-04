'use strict';

// Hawker dishes. Figures are per standard serving, from the Health Promotion
// Board's Singapore Food Insights Database (SG FoodID).
// Columns: name, serving label, grams, kcal, protein, carbs, fat, search aliases.
const HAWKER_FOODS = [
].map(([name, serving, g, kcal, p, c, f, alt]) => ({
  name, brand: '', alt: alt || '', kcal, p, c, f,
  baseLabel: `${serving} (${g} g)`, baseG: g,
  servings: [],
  src: 'hpb',
}));
