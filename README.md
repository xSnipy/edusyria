# EduSyria — منصتك للجامعات السورية

An interactive, bilingual (**Arabic RTL / English LTR**) web directory and campus map for Syrian universities and higher institutes.

## Features
- **36 Mapped University Campuses & Branches**: Covers public and private universities across Syria, with multi-campus support (e.g., Damascus University Baramkeh, Al-Mazzeh Medical Complex, Al-Hamak Engineering, Agriculture Abu Jarash, Daraa, and As-Sweida).
- **Interactive Leaflet Map**: Color-coded pins (`Public`, `Private`, `Virtual`), governorate quick-jump bar, smooth zoom-to-pin, and Google Maps GPS directions.
- **Instant Filtering & Comparison**: Filter by Public/Private, governorate, fee tier, and search by Arabic or English name/major; bookmark favorites and compare up to 3 campuses side by side.
- **Light & Dark Mode**: Full dark theme with dark-mode map styling.
- **Live 1–5★ Student Ratings (Firebase Firestore)**: Stars-only tap-to-rate system (zero text trolls) with a persistent 15-minute `localStorage` cache to minimize reads.

## Local Development
```bash
cp .env.example .env
# Add your VITE_FIREBASE_PROJECT_ID and VITE_FIREBASE_API_KEY to .env
npm install
npm run dev
```

## Deployment (GitHub Pages)
Configured in `.github/workflows/deploy.yml`. Add `VITE_FIREBASE_PROJECT_ID` and `VITE_FIREBASE_API_KEY` under **Settings → Secrets and variables → Actions** before running the workflow.
