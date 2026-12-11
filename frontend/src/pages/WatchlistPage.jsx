import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Compass, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import MovieCard from '../components/MovieCard';
import { PageLoader } from '../components/LoadingSkeleton';

export default function WatchlistPage({ user }) {
  const { showToast } = useToast();
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWatchlist = async () => {
    setLoading(true);
    try {
      const res = await api.getWatchlist();
      setMovies(res.watchlist || []);
    } catch (err) {
      showToast(err.message || 'Failed to load watchlist', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWatchlist();
  }, [user?.id]);

  const handleWatchlistChange = (movieId, isNowInWatchlist) => {
    if (!isNowInWatchlist) {
      setMovies((prev) => prev.filter((m) => m.movie_id !== movieId));
    }
  };

  const handleClearMovie = async (movie) => {
    try {
      await api.removeFromWatchlist(movie.movie_id);
      setMovies((prev) => prev.filter((m) => m.movie_id !== movie.movie_id));
      showToast(`Removed "${movie.title}" from Watchlist`, 'info');
    } catch (err) {
      showToast(err.message || 'Failed to remove movie', 'error');
    }
  };

  if (loading) return <PageLoader label="Loading your saved Watchlist..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/15 text-red-300 border border-red-500/30 mb-3">
            <Bookmark className="w-3.5 h-3.5" />
            Persisted in SQLite
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            Your Watchlist
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            {movies.length} saved movie{movies.length === 1 ? '' : 's'} ready to watch
          </p>
        </div>

        <Link
          to="/explore"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-semibold text-white transition"
        >
          <Compass className="w-4 h-4 text-purple-400" />
          Discover More Films
        </Link>
      </div>

      {movies.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Bookmark className="w-8 h-8 text-purple-400" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Your Watchlist is Empty</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Click the bookmark icon on any movie card or the "Add to Watchlist" button on a movie
            details page to save films here across restarts.
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 text-sm font-semibold text-white shadow-glow"
          >
            Browse Movies
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {movies.map((movie) => (
            <div key={movie.movie_id} className="space-y-2">
              <MovieCard movie={movie} onWatchlistChange={handleWatchlistChange} />
              <button
                type="button"
                onClick={() => handleClearMovie(movie)}
                className="w-full py-1.5 rounded-xl bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/30 text-xs font-medium text-slate-300 hover:text-red-200 flex items-center justify-center gap-1.5 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
