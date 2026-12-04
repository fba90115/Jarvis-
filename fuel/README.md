# Jarvis Fuel

A food diary and weight tracker that runs in the browser. No build step, no account, no API key.

## What it does

- **Diary**: log breakfast, lunch, dinner and snacks. See calories left for the day, and protein, carbs and fat against your targets. Log exercise and water too.
- **Adding food**, four ways:
  - Search your recent foods, your own foods and a starter list of about 70 everyday staples.
  - Search packaged products online, or look one up by barcode (camera scan on Chrome for Android, typed number everywhere else).
  - Quick add, when you only know a rough calorie number.
  - New food, typed in from a label. It's saved for next time.
- **Targets**: enter your sex, age, height, weight, goal weight, activity and pace. The app works out a daily calorie target and a macro split. You can overwrite any of the numbers.
- **Progress**: weigh-ins on a chart with your goal line, change since you started, distance to goal, and calories eaten per day for the last 7 or 30 days.
- **Backup**: export everything to a file and import it on another device.
- Installable to a phone's home screen (PWA). The diary works offline.

## How the numbers are worked out

| Number | Method |
| --- | --- |
| Calories burned per day | Mifflin-St Jeor equation, times an activity factor (1.2 to 1.725) |
| Calorie target | Calories burned, minus or plus 7,700 kcal for each kg a week you want to lose or gain |
| Lowest target | 1,500 kcal for men, 1,200 for women. The app won't go below this. |
| Macros | 25% protein, 45% carbs, 30% fat by calories |
| Exercise estimate | MET value x body weight (kg) x hours |

These are estimates for healthy adults, not medical advice.

## Things to know

- Packaged food data comes from [Open Food Facts](https://world.openfoodfacts.org), a free database filled in by volunteers. Check entries against the pack. It limits how often you can search, so the online search runs when you press the button, not as you type.
- The starter list holds typical values per 100 g, rounded from USDA FoodData Central. It has no hawker or restaurant dishes. Add those under New food.
- Units are metric only (kg, cm, g, ml).
- Everything is stored in this browser's local storage. Clearing site data erases it, so export a backup now and then.
- Search terms and barcodes are sent to Open Food Facts. Nothing else leaves the device.

## Run it

```sh
python3 -m http.server 8000
# open http://localhost:8000/fuel/
```

To put it online, host the repo (or just this folder) as a static site: GitHub Pages, Vercel or Netlify. The camera scanner needs `https://` or `localhost`.
