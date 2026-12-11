# CineMatch — AI-Powered Movie Recommendation System

**CineMatch** is a full-stack Machine Learning web application that delivers real-time, explainable movie recommendations using **Content-Based Filtering**, **TF-IDF Vectorization**, and **Cosine Similarity** over the official **MovieLens Latest Small** dataset.

---

## 1. Key Features

- **Cinematic Discovery Interface**: Dark obsidian/navy glassmorphic UI with genre-themed movie posters, smooth animations, responsive navigation, toast notifications, and skeleton loaders.
- **AI Content-Based Recommendation Engine**:
  - **Similar Movie Recommendations**: Returns the top 10 most similar films for any selected title using Scikit-learn `TfidfVectorizer` (1–2 n-grams, `max_features=20000`, `sublinear_tf=True`) and Cosine Similarity (`linear_kernel`), complete with match percentages and shared genre/tag explanations.
  - **Personalized Recommendations**: Builds a content-based user profile vector in TF-IDF space from the user's SQLite star ratings (centered at 2.5 stars) and saved favourite genres. Clearly informs the user when fewer than 3 ratings exist.
  - **Genre-Based Recommendations**: Ranks genre matches by blending TF-IDF genre similarity (70%) with MovieLens Bayesian weighted rating (30%).
  - **AI Search-Based Recommendations**: Vectorizes free-text search queries with the fitted TF-IDF model and ranks semantic matches via Cosine Similarity.
- **Smart Search & Catalog Exploration**: Dynamic autocomplete suggestions, title/genre/keyword search, minimum rating filters, multi-mode sorting (`Most Popular`, `Top Rated`, `Newest Releases`, `Title A–Z`, `AI Search Relevance`), and empty-state handling.
- **Interactive Movie Details**: Large poster, release year, genres, MovieLens community tags, average rating, vote count, overview, 1–5 star user rating control, Watchlist toggle, Similar Movies grid, and Recommended For You grid.
- **Persistent Watchlist & Recently Viewed**: Backed by SQLite so saved movies, ratings, preferences, and viewing history persist across server restarts.
- **Analytics Dashboard**: Real-time statistics from SQLite and MovieLens with interactive **Chart.js** visualizations (Genre Distribution across user ratings/watchlist/dataset, User Rating Distribution, and Watchlist Statistics).
- **About ML Page**: Academic walkthrough explaining Recommendation Systems, Machine Learning, Content-Based Filtering, TF-IDF, Cosine Similarity, workflow steps, advantages, limitations, and future scope.

---

## 2. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 7, Tailwind CSS 3, React Router DOM 6, Lucide React, Chart.js (`react-chartjs-2`) |
| **Backend** | Python 3.14, Flask 3.1, Flask-CORS, REST API |
| **Machine Learning** | Pandas, NumPy, Scikit-learn (`TfidfVectorizer`, `cosine_similarity`, `linear_kernel`) |
| **Database** | SQLite 3 (`cinematch.db`) |
| **Dataset** | MovieLens Latest Small (`movies.csv`, `ratings.csv`, `tags.csv`, `links.csv`) |
| **Optional Enrichment** | TMDB API v3 (`TMDB_API_KEY` environment variable, cached in SQLite `tmdb_cache`) |

---

## 3. Project Structure

```text
CineMatch/
├── backend/
│   ├── app.py              # Flask REST API & application entry point
│   ├── recommender.py      # TF-IDF + Cosine Similarity ML engine
│   ├── preprocessing.py    # MovieLens loader, cleaning, weighted rating & feature engineering
│   ├── database.py         # SQLite schema & CRUD persistence functions
│   ├── cinematch.db        # SQLite database (auto-initialized on startup)
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── assets/         # Brand SVG logo (cinematch-logo.svg)
│   │   ├── components/     # Navbar, Footer, SearchBar, MovieCard, MoviePoster, MovieRow, StarRating, LoadingSkeleton
│   │   ├── context/        # ToastContext for global notifications
│   │   ├── pages/          # HomePage, ExplorePage, MovieDetailPage, PersonalizedPage, WatchlistPage, DashboardPage, AboutPage
│   │   ├── services/       # REST API client (api.js)
│   │   ├── App.jsx         # Router & layout shell
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── vite.config.js
├── dataset/
│   └── ml-latest-small/    # MovieLens CSV files (9,742 movies, 100,836 ratings, 3,683 tags)
├── Project_Report.docx
├── Project_Report.pdf
├── Project_Overview.docx
├── Viva_Questions_Answers.docx
├── README.md
└── .gitignore
```

---

## 4. Database Schema (`SQLite`)

- `users`: `id`, `username`, `display_name`, `created_at`
- `movie_ratings`: `id`, `user_id`, `movie_id`, `rating` (1–5), `rated_at`
- `watchlist`: `id`, `user_id`, `movie_id`, `added_at`
- `user_preferences`: `id`, `user_id`, `favourite_genres` (JSON array), `min_rating`, `updated_at`
- `recently_viewed`: `id`, `user_id`, `movie_id`, `viewed_at`
- `tmdb_cache`: `movie_id`, `poster_url`, `backdrop_url`, `overview`, `tagline`, `runtime`, `updated_at`

---

## 5. REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Engine telemetry, dataset source, movie count, TF-IDF vocabulary size |
| `GET` / `POST` | `/api/user` | Fetch active profile or switch/create user profile |
| `GET` | `/api/movies/home` | Featured movie, trending, popular, top-rated, recently added, spotlight, genres |
| `GET` | `/api/movies` | Filtered, searched, sorted, and paginated catalog |
| `GET` | `/api/movies/suggestions` | Autocomplete suggestions for search bar |
| `GET` | `/api/movies/<movie_id>` | Movie detail, top-10 similar movies, personalized/genre recommendations |
| `GET` | `/api/movies/<movie_id>/similar` | Top-N TF-IDF + Cosine Similarity recommendations |
| `GET` | `/api/recommendations/personalized` | Personalized recommendations from user's content-based TF-IDF profile |
| `GET` | `/api/recommendations/genre` | Genre-based TF-IDF + weighted rating recommendations |
| `GET` | `/api/recommendations/search` | Search query TF-IDF semantic recommendations |
| `GET` / `POST` / `DELETE` | `/api/ratings` | List, save/update (1–5 stars), or delete user movie ratings |
| `GET` / `POST` / `DELETE` | `/api/watchlist` | List, add, or remove watchlist movies |
| `GET` / `PUT` | `/api/preferences` | Fetch or save favourite genres and minimum rating preference |
| `GET` | `/api/recently-viewed` | Fetch user's recently viewed films |
| `GET` | `/api/dashboard` | Live SQLite & dataset analytics for dashboard cards and Chart.js |

---

## 6. Running the Application on Windows (PowerShell)

### Prerequisites
- Python 3.10+ (tested on Python 3.14)
- Node.js 18+ and npm (tested on Node v24.21.0, npm 11.19.0)

### First-Time Setup (if needed)
```powershell
cd "CineMatch\backend"
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt

cd "..\frontend"
npm install
```

### Start Backend Server (Terminal 1 — Port 5000)
```powershell
cd "CineMatch\backend"
.\venv\Scripts\python.exe app.py
```

*(Optional)* Enable TMDB poster/synopsis lookup:
```powershell
$env:TMDB_API_KEY="your_tmdb_api_key"
.\venv\Scripts\python.exe app.py
```

### Start Frontend Dev Server (Terminal 2 — Port 5173)
```powershell
cd "CineMatch\frontend"
npm run dev
```

Open **http://localhost:5173** in your browser.
