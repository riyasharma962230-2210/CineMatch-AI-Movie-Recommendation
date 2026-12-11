import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Save, Sparkles, Star, Sliders } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import MovieCard from '../components/MovieCard';
import StarRating from '../components/StarRating';
import { PageLoader } from '../components/LoadingSkeleton';

export default function PersonalizedPage({ user }) {
  const { showToast } = useToast();

  const [allGenres, setAllGenres] = useState([]);
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [personalizedData, setPersonalizedData] = useState(null);
  const [quickRatePool, setQuickRatePool] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadData = async () => {
    try {
      const [homeRes, prefsRes, persRes] = await Promise.all([
        api.getHomeMovies(),
        api.getPreferences(),
        api.getPersonalizedRecommendations(15),
      ]);
      setAllGenres(homeRes.genres || []);
      setSelectedGenres(prefsRes.favourite_genres || []);
      setPersonalizedData(persRes);
      setQuickRatePool((homeRes.popular || []).slice(0, 6));
    } catch (err) {
      showToast(err.message || 'Failed to load personalized profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [user?.id]);

  const toggleGenre = (genreName) => {
    setSelectedGenres((prev) =>
      prev.includes(genreName) ? prev.filter((g) => g !== genreName) : [...prev, genreName]
    );
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    try {
      await api.savePreferences(selectedGenres, 0);
      const updated = await api.getPersonalizedRecommendations(15);
      setPersonalizedData(updated);
      showToast('Preferences saved! Updated your Content-Based User Profile.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not save preferences', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleQuickRate = async (movie, rating) => {
    try {
      await api.rateMovie(movie.movie_id, rating);
      showToast(`Rated "${movie.title}" ${rating}/5`, 'success');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Could not save rating', 'error');
    }
  };

  if (loading) return <PageLoader label="Building your Content-Based User Profile..." />;

  const ratedCount = personalizedData?.rated_count || 0;
  const insufficient = personalizedData?.insufficient_history;
  const recs = personalizedData?.recommendations || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30 mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Content-Based User Profile Engine
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            Personalized Recommendations
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            CineMatch builds an L2-normalized TF-IDF vector from your star ratings and favourite genres,
            then computes Cosine Similarity against unseen movies in the catalog.
          </p>
        </div>

        <div className="glass-panel rounded-2xl px-5 py-3 flex items-center gap-4 shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Movies Rated</p>
            <p className="font-display text-2xl font-bold text-white">
              {ratedCount}{' '}
              <span className="text-xs font-normal text-slate-400">/ 3+ recommended</span>
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600/30 to-red-600/30 border border-white/10 flex items-center justify-center">
            <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
          </div>
        </div>
      </div>

      {/* Insufficient History Alert */}
      {insufficient && (
        <div className="rounded-2xl p-5 bg-amber-500/10 border border-amber-400/30 flex items-start gap-4">
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="font-semibold text-amber-200 text-sm sm:text-base">
              More Rating History Improves Accuracy
            </h3>
            <p className="text-xs sm:text-sm text-amber-100/85 leading-relaxed">
              {personalizedData?.message ||
                'Personalized recommendations improve significantly after rating 3 or more movies.'}
            </p>
          </div>
        </div>
      )}

      {/* Favourite Genres Selector */}
      <section className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Sliders className="w-5 h-5 text-purple-400" />
              Select Your Favourite Genres
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Saved in SQLite and injected directly into your TF-IDF user profile vector
            </p>
          </div>
          <button
            type="button"
            onClick={handleSavePreferences}
            disabled={savingPrefs}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-500 hover:to-purple-500 text-sm font-semibold text-white shadow-glow transition disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingPrefs ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {allGenres.map((g) => {
            const active = selectedGenres.includes(g.name);
            return (
              <button
                key={g.name}
                type="button"
                onClick={() => toggleGenre(g.name)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium border transition-all ${
                  active
                    ? 'bg-purple-600 border-purple-400 text-white shadow-md'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5" />}
                {g.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Personalized AI Recommendations Grid */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Your AI Match Feed</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            {personalizedData?.message}
          </p>
        </div>

        {recs.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <Sparkles className="w-10 h-10 text-purple-400 mx-auto" />
            <h3 className="font-display text-xl font-bold text-white">
              Ready to Learn Your Taste
            </h3>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              Select your favourite genres above and click Save Preferences, or rate a few popular movies
              below so the Content-Based engine can generate tailored matches.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {recs.map((movie) => (
              <MovieCard key={movie.movie_id} movie={movie} showExplanation />
            ))}
          </div>
        )}
      </section>

      {/* Quick Rate Calibration Strip */}
      <section className="glass-panel rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Quick-Rate Popular Films to Calibrate AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Ratings persist in SQLite and immediately refine your recommendation profile
            </p>
          </div>
          <Link to="/explore" className="text-xs font-semibold text-purple-400 hover:text-purple-300">
            Browse full catalog →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickRatePool.map((movie) => (
            <div
              key={movie.movie_id}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-white/5 border border-white/10"
            >
              <div className="min-w-0">
                <Link
                  to={`/movie/${movie.movie_id}`}
                  className="font-semibold text-sm text-white hover:text-purple-300 truncate block"
                >
                  {movie.title} {movie.year ? `(${movie.year})` : ''}
                </Link>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  {movie.genres?.slice(0, 3).join(', ')}
                </p>
              </div>
              <StarRating
                value={movie.user_rating || 0}
                onChange={(val) => handleQuickRate(movie, val)}
                showValue={false}
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
