import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Check,
  Compass,
  Flame,
  Info,
  Play,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import MoviePoster from '../components/MoviePoster';
import MovieRow from '../components/MovieRow';
import SearchBar from '../components/SearchBar';
import { PageLoader } from '../components/LoadingSkeleton';

export default function HomePage({ user }) {
  const { showToast } = useToast();
  const [homeData, setHomeData] = useState(null);
  const [personalized, setPersonalized] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('Sci-Fi');
  const [genreMovies, setGenreMovies] = useState([]);
  const [loadingGenre, setLoadingGenre] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [heroWatchlist, setHeroWatchlist] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [home, pers, recent] = await Promise.all([
          api.getHomeMovies(),
          api.getPersonalizedRecommendations(10),
          api.getRecentlyViewed(),
        ]);
        if (!active) return;
        setHomeData(home);
        setPersonalized(pers);
        setRecentlyViewed(recent.movies || []);
        setHeroWatchlist(Boolean(home.featured?.in_watchlist));
        const defaultG = home.genres?.some((g) => g.name === 'Sci-Fi')
          ? 'Sci-Fi'
          : home.genres?.[0]?.name || 'Drama';
        setSelectedGenre(defaultG);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load CineMatch home catalog.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!selectedGenre) return;
    let active = true;
    async function fetchGenreRecs() {
      setLoadingGenre(true);
      try {
        const res = await api.getGenreRecommendations(selectedGenre, 10);
        if (active) setGenreMovies(res.recommendations || []);
      } catch {
        if (active) setGenreMovies([]);
      } finally {
        if (active) setLoadingGenre(false);
      }
    }
    fetchGenreRecs();
    return () => {
      active = false;
    };
  }, [selectedGenre, user?.id]);

  const handleToggleHeroWatchlist = async () => {
    const featured = homeData?.featured;
    if (!featured) return;
    try {
      if (heroWatchlist) {
        await api.removeFromWatchlist(featured.movie_id);
        setHeroWatchlist(false);
        showToast(`Removed "${featured.title}" from Watchlist`, 'info');
      } else {
        await api.addToWatchlist(featured.movie_id);
        setHeroWatchlist(true);
        showToast(`Added "${featured.title}" to Watchlist`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Watchlist update failed', 'error');
    }
  };

  if (loading) return <PageLoader label="Initializing AI recommendation engine..." />;

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="p-6 rounded-2xl glass-panel border border-red-500/30">
          <h2 className="font-display text-xl font-bold text-red-300">Unable to Connect to Backend</h2>
          <p className="text-sm text-slate-300 mt-2">{error}</p>
          <p className="text-xs text-slate-400 mt-3">
            Ensure the Flask server is running on port 5000 and refresh the page.
          </p>
        </div>
      </div>
    );
  }

  const featured = homeData?.featured;
  const hasPersonalized = personalized?.recommendations?.length > 0;
  const recommendedList = hasPersonalized
    ? personalized.recommendations
    : homeData?.recommended_spotlight || [];

  return (
    <div className="space-y-14 pb-10">
      {/* HERO SECTION */}
      {featured && (
        <section className="relative overflow-hidden border-b border-white/10">
          {/* Atmospheric background */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#0d1025] via-[#070913] to-[#19091b]" />
          <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-purple-600/20 blur-3xl pointer-events-none" />
          <div className="absolute top-10 right-0 w-96 h-96 rounded-full bg-red-600/15 blur-3xl pointer-events-none" />

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
            {/* Search Bar at Hero Top */}
            <div className="max-w-3xl mb-10">
              <SearchBar />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-8 space-y-5 animate-slide-up">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-600/20 text-red-300 border border-red-500/30">
                    <Flame className="w-3.5 h-3.5 text-red-400" />
                    Featured Spotlight
                  </span>
                  {homeData?.dataset_info?.is_fallback && (
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Demonstration Fallback Dataset
                    </span>
                  )}
                </div>

                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
                  {featured.title}
                </h1>

                <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                  {featured.year && (
                    <span className="px-2.5 py-0.5 rounded-md bg-white/10 font-semibold text-white">
                      {featured.year}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                    {featured.avg_rating > 0 ? `${featured.avg_rating.toFixed(2)} / 5` : 'Unrated'}
                    {featured.rating_count > 0 && (
                      <span className="text-slate-400 font-normal">
                        ({featured.rating_count.toLocaleString()} ratings)
                      </span>
                    )}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {featured.genres.map((g) => (
                      <span
                        key={g}
                        className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-500/15 text-purple-200 border border-purple-400/25"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-base sm:text-lg text-slate-300/90 max-w-2xl leading-relaxed">
                  {featured.tmdb_overview || featured.overview}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to={`/movie/${featured.movie_id}`}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-500 hover:to-purple-500 text-white font-semibold shadow-crimsonGlow transition transform hover:scale-[1.02]"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    View Details & Similar AI Picks
                  </Link>
                  <button
                    type="button"
                    onClick={handleToggleHeroWatchlist}
                    className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold border transition ${
                      heroWatchlist
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/5 hover:bg-white/10 border-white/15 text-white'
                    }`}
                  >
                    {heroWatchlist ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    {heroWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
                  </button>
                  <Link
                    to="/about"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition"
                  >
                    <Info className="w-4 h-4 text-purple-400" />
                    How CineMatch Works
                  </Link>
                </div>
              </div>

              {/* Hero Poster */}
              <div className="lg:col-span-4 flex justify-center lg:justify-end">
                <Link
                  to={`/movie/${featured.movie_id}`}
                  className="group relative w-64 sm:w-72 aspect-[2/3] rounded-3xl overflow-hidden border border-white/15 shadow-[0_25px_70px_-15px_rgba(139,92,246,0.5)] transition-transform duration-500 hover:scale-[1.03]"
                >
                  <MoviePoster movie={featured} size="lg" />
                  <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-3xl pointer-events-none" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MAIN CONTENT ROWS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* GENRE CATEGORIES & INSTANT GENRE RECOMMENDATIONS */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
                <Compass className="w-5 h-5 text-purple-400" />
                Browse by Genre Category
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Select a genre to generate instant TF-IDF genre-based recommendations
              </p>
            </div>
            <Link
              to={`/explore?genre=${encodeURIComponent(selectedGenre)}`}
              className="text-xs sm:text-sm font-semibold text-purple-400 hover:text-purple-300 transition"
            >
              Explore all {selectedGenre} →
            </Link>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
            {(homeData?.genres || []).map((g) => {
              const active = g.name === selectedGenre;
              return (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => setSelectedGenre(g.name)}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all ${
                    active
                      ? 'bg-gradient-to-r from-red-600 to-purple-600 border-purple-400/50 text-white shadow-glow'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {g.name}{' '}
                  <span className={`ml-1 text-[11px] ${active ? 'text-white/80' : 'text-slate-500'}`}>
                    {g.count}
                  </span>
                </button>
              );
            })}
          </div>

          {loadingGenre ? (
            <div className="py-8 text-sm text-slate-400">Computing genre-based TF-IDF matches...</div>
          ) : (
            <MovieRow
              title={`${selectedGenre} Recommendations`}
              subtitle="Ranked using TF-IDF genre similarity blended with MovieLens Bayesian weighted rating"
              movies={genreMovies}
              showExplanation
            />
          )}
        </section>

        {/* RECOMMENDED MOVIES (Personalized or Featured AI Picks) */}
        <MovieRow
          title={
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-400" />
              {hasPersonalized ? 'Recommended For You' : `AI Picks Similar to ${featured?.title || 'Featured'}`}
            </span>
          }
          subtitle={
            hasPersonalized
              ? personalized.message
              : 'Computed live using TF-IDF + Cosine Similarity. Rate 3+ movies in For You to personalize this row.'
          }
          movies={recommendedList}
          showExplanation
          actionSlot={
            <Link
              to="/personalized"
              className="text-xs sm:text-sm font-semibold text-purple-400 hover:text-purple-300 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20"
            >
              Customize Preferences
            </Link>
          }
        />

        {/* RECENTLY VIEWED (from SQLite) */}
        {recentlyViewed.length > 0 && (
          <MovieRow
            title="Recently Viewed"
            subtitle="Your recent movie detail visits saved in SQLite"
            movies={recentlyViewed}
          />
        )}

        {/* TRENDING MOVIES */}
        <MovieRow
          title={
            <span className="inline-flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-red-400" />
              Trending Movies
            </span>
          }
          subtitle="High-engagement modern titles from MovieLens"
          movies={homeData?.trending || []}
        />

        {/* POPULAR MOVIES */}
        <MovieRow
          title="Popular Classics & Crowd Favorites"
          subtitle="Most frequently rated films across the dataset"
          movies={homeData?.popular || []}
        />

        {/* TOP-RATED MOVIES */}
        <MovieRow
          title="Top-Rated Movies"
          subtitle="Highest Bayesian weighted ratings in the catalog"
          movies={homeData?.top_rated || []}
        />

        {/* RECENTLY ADDED MOVIES */}
        <MovieRow
          title="Recently Added Releases"
          subtitle="Latest release years included in the catalog"
          movies={homeData?.recently_added || []}
        />
      </div>
    </div>
  );
}
