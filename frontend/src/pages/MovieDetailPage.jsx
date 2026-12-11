import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Cpu,
  Sparkles,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import MoviePoster from '../components/MoviePoster';
import MovieCard from '../components/MovieCard';
import StarRating from '../components/StarRating';
import { PageLoader } from '../components/LoadingSkeleton';

export default function MovieDetailPage({ user }) {
  const { id } = useParams();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [userRating, setUserRating] = useState(0);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingRating, setSavingRating] = useState(false);
  const [togglingWatchlist, setTogglingWatchlist] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDetail() {
      setLoading(true);
      setError('');
      try {
        const res = await api.getMovieDetail(id);
        if (!active) return;
        setData(res);
        setUserRating(res.movie.user_rating || 0);
        setInWatchlist(Boolean(res.movie.in_watchlist));
      } catch (err) {
        if (active) setError(err.message || 'Movie not found');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return () => {
      active = false;
    };
  }, [id, user?.id]);

  const handleRate = async (rating) => {
    if (!data?.movie || savingRating) return;
    setSavingRating(true);
    try {
      await api.rateMovie(data.movie.movie_id, rating);
      setUserRating(rating);
      showToast(`Rated "${data.movie.title}" ${rating}/5 stars`, 'success');
      // Refresh recommended section dynamically after rating
      const refreshed = await api.getMovieDetail(id);
      setData(refreshed);
    } catch (err) {
      showToast(err.message || 'Could not save rating', 'error');
    } finally {
      setSavingRating(false);
    }
  };

  const handleRemoveRating = async () => {
    if (!data?.movie || savingRating) return;
    setSavingRating(true);
    try {
      await api.deleteRating(data.movie.movie_id);
      setUserRating(0);
      showToast('Rating removed', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove rating', 'error');
    } finally {
      setSavingRating(false);
    }
  };

  const handleToggleWatchlist = async () => {
    if (!data?.movie || togglingWatchlist) return;
    setTogglingWatchlist(true);
    try {
      if (inWatchlist) {
        await api.removeFromWatchlist(data.movie.movie_id);
        setInWatchlist(false);
        showToast(`Removed "${data.movie.title}" from Watchlist`, 'info');
      } else {
        await api.addToWatchlist(data.movie.movie_id);
        setInWatchlist(true);
        showToast(`Added "${data.movie.title}" to Watchlist`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Watchlist update failed', 'error');
    } finally {
      setTogglingWatchlist(false);
    }
  };

  if (loading) return <PageLoader label="Computing TF-IDF similarity matrix..." />;

  if (error || !data?.movie) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-white">Movie Not Found</h2>
        <p className="text-slate-400">{error || 'The requested movie does not exist in the dataset.'}</p>
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 text-white font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Explore
        </Link>
      </div>
    );
  }

  const { movie, similar_movies, recommended_movies, recommended_context } = data;

  return (
    <div className="pb-16 space-y-14">
      {/* Movie Hero Banner */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0e132b] via-[#070a15] to-[#1b0b1d]" />
        <div className="absolute -top-24 right-10 w-96 h-96 rounded-full bg-purple-600/20 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-300 hover:text-white mb-6 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Catalog
          </Link>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Large Movie Poster */}
            <div className="md:col-span-4 lg:col-span-3">
              <div className="aspect-[2/3] w-full max-w-[300px] mx-auto rounded-3xl overflow-hidden border border-white/15 shadow-[0_25px_70px_-15px_rgba(139,92,246,0.5)]">
                <MoviePoster movie={movie} size="lg" />
              </div>
            </div>

            {/* Metadata & Actions */}
            <div className="md:col-span-8 lg:col-span-9 space-y-6">
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                  {movie.title}
                </h1>
                {movie.tagline && (
                  <p className="mt-2 text-base italic text-purple-300">"{movie.tagline}"</p>
                )}
              </div>

              {/* Meta Pills */}
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {movie.year && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-white font-semibold">
                    <Calendar className="w-4 h-4 text-purple-400" />
                    {movie.year}
                  </span>
                )}
                {movie.runtime && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-slate-200">
                    <Clock className="w-4 h-4 text-purple-400" />
                    {movie.runtime} min
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-200 font-semibold">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {movie.avg_rating > 0 ? `${movie.avg_rating.toFixed(2)} / 5.0` : 'No Catalog Ratings'}
                  {movie.rating_count > 0 && (
                    <span className="text-xs font-normal text-amber-200/75">
                      ({movie.rating_count.toLocaleString()} votes)
                    </span>
                  )}
                </span>
              </div>

              {/* Genres */}
              <div className="flex flex-wrap gap-2">
                {(movie.genres?.length ? movie.genres : ['Unclassified']).map((g) => (
                  <Link
                    key={g}
                    to={`/explore?genre=${encodeURIComponent(g)}`}
                    className="px-3.5 py-1 rounded-full text-xs font-semibold bg-purple-500/15 hover:bg-purple-500/30 text-purple-200 border border-purple-400/25 transition"
                  >
                    {g}
                  </Link>
                ))}
              </div>

              {/* Overview */}
              <div className="space-y-2 max-w-3xl">
                <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Overview
                </h2>
                <p className="text-base text-slate-200 leading-relaxed">
                  {movie.tmdb_overview || movie.overview}
                </p>
              </div>

              {/* Community Tags */}
              {movie.tags?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-purple-400" />
                    ML Feature Tags (MovieLens)
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {movie.tags.slice(0, 14).map((tag) => (
                      <Link
                        key={tag}
                        to={`/explore?q=${encodeURIComponent(tag)}`}
                        className="px-2.5 py-1 rounded-md text-xs bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition"
                      >
                        #{tag}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Interactive User Rating + Watchlist Controls */}
              <div className="glass-panel rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5 max-w-3xl">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">Your Rating</span>
                    {userRating > 0 && (
                      <button
                        type="button"
                        onClick={handleRemoveRating}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-400 transition"
                        title="Clear rating"
                      >
                        <Trash2 className="w-3 h-3" /> Clear
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <StarRating value={userRating} onChange={handleRate} size="lg" />
                    {userRating === 0 && (
                      <span className="text-xs text-slate-400">Click stars (1–5) to personalize AI</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleToggleWatchlist}
                  disabled={togglingWatchlist}
                  className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold border transition ${
                    inWatchlist
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-500 hover:to-purple-500 border-transparent text-white shadow-crimsonGlow'
                  }`}
                >
                  {inWatchlist ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  {inWatchlist ? 'Saved in Watchlist' : 'Add to Watchlist'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* AI SIMILAR MOVIES SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
              <Cpu className="w-6 h-6 text-purple-400" />
              Similar Movies (TF-IDF + Cosine Similarity)
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Top {similar_movies.length} content-based matches computed from title, genres, and community tags
            </p>
          </div>
        </div>

        {similar_movies.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
            Not enough shared metadata features found in the dataset for this film.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {similar_movies.map((sim) => (
              <MovieCard key={sim.movie_id} movie={sim} showExplanation />
            ))}
          </div>
        )}
      </section>

      {/* RECOMMENDED MOVIES SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-red-400" />
            Recommended For You
          </h2>
          <p className="text-sm text-slate-400 mt-1">{recommended_context}</p>
        </div>

        {recommended_movies.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-400">
            Rate a few movies above or save your favourite genres to unlock personalized recommendations.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {recommended_movies.map((rec) => (
              <MovieCard key={`rec-${rec.movie_id}`} movie={rec} showExplanation />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
