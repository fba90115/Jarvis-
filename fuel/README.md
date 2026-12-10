# Fitness Pro

A food diary and weight tracker that runs in the browser. Each person signs in with their own email and password, and only they can read their diary. No build step.

## What it does

- **Diary**: log breakfast, lunch, dinner and snacks. See calories left for the day, and protein, carbs and fat against your targets. Log exercise and water too.
- **Adding food**, four ways:
  - Search your recent foods, your own foods, a starter list of about 70 everyday staples, and 111 hawker dishes and kopitiam drinks (chicken rice, laksa, char kway teow, prata, kopi, teh and so on).
  - Search packaged products online, or look one up by barcode (camera scan on Chrome for Android, typed number everywhere else).
  - Quick add, when you only know a rough calorie number.
  - New food, typed in from a label. It's saved for next time.
- **Targets**: enter your sex, age, height, weight, goal weight, activity and pace. The app works out a daily calorie target and a macro split. You can overwrite any of the numbers.
- **Progress**: weigh-ins on a chart with your goal line, change since you started, distance to goal, and calories eaten per day for the last 7 or 30 days.
- **Accounts**: sign up, sign in, reset a forgotten password, delete your account. Your diary follows you to any device you sign in on.
- **Backup**: export everything to a file, or import one.
- Installable to a phone's home screen (PWA). The diary works offline and syncs when you're back online.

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
- The starter list holds typical values per 100 g, rounded from USDA FoodData Central.
- Photo estimates (optional, off by default): the `photo-estimate` Edge Function in `supabase/functions/` sends a resized photo to the Claude API and returns an estimate to correct before logging. It only works for emails listed in `public.photo_access`, up to 30 photos a day each, and needs an `ANTHROPIC_API_KEY` secret set on the Supabase project. The photo isn't stored.
- **Share link**: Me, Share with your trainer makes one secret view-only link (`share.html#token`). It reads through the `shared_diary` database function, which returns meals, exercise, water, weights and targets only. Turning the link off deletes the row in `share_links`.
- Hawker figures are for one standard serving and come from the Health Promotion Board. Contains information from Singapore Food Insights Database (SG FoodID) accessed on 4 December 2026 from Health Promotion Board which is made available under the terms found at https://pphtpc.hpb.gov.sg/web/sgfoodid. The information contained within this dataset is provided on an "as-is" basis. Real plates differ from stall to stall, so treat them as a guide. This app is not endorsed by HPB.
- Units are metric only (kg, cm, g, ml).
- Search terms and barcodes are sent to Open Food Facts. Your diary goes to your Supabase project and nowhere else.
- If you edit on two devices at the same moment, the later save wins.

## Accounts and privacy

Accounts and diaries live in a [Supabase](https://supabase.com) project. Each account has one row in the `user_data` table, and row level security only lets a signed-in person read or change their own row. A copy is kept in the browser so the app opens offline. Signing out removes it.

To connect a Supabase project:

1. Run `supabase/schema.sql` in the project's SQL editor.
2. Put the project URL and publishable key in `config.js`. Both are safe to publish.
3. In Supabase, under Authentication, URL Configuration, set the Site URL to the address the app is hosted at. Confirmation and password reset emails link back there.

Supabase's built-in email sender only sends a few messages an hour. For more than a handful of sign-ups, connect your own SMTP provider in the Supabase dashboard.

## Run it

```sh
python3 -m http.server 8000
# open http://localhost:8000/fuel/
```

To put it online, host the repo (or just this folder) as a static site: GitHub Pages, Vercel or Netlify. The camera scanner needs `https://` or `localhost`.
