import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, Sparkles, Star } from 'lucide-react';
import MoviePoster from './MoviePoster';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function MovieCard({
  movie,
  onWatchlistChange,
  showExplanation = false,
  compact = false,
}) {
  const { showToast } = useToast();
  const [inWatchlist, setInWatchlist] = useState(Boolean(movie.in_watchlist));
  const [busy, setBusy] = useState(false);

  const handleToggleWatchlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      if (inWatchlist) {
        await api.removeFromWatchlist(movie.movie_id);
        setInWatchlist(false);
        showToast(`Removed "${movie.title}" from Watchlist`, 'info');
        onWatchlistChange?.(movie.movie_id, false);
      } else {
        await api.addToWatchlist(movie.movie_id);
        setInWatchlist(true);
        showToast(`Added "${movie.title}" to Watchlist`, 'success');
        onWatchlistChange?.(movie.movie_id, true);
      }
    } catch (err) {
      showToast(err.message || 'Could not update watchlist', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link
      to={`/movie/${movie.movie_id}`}
      className="group relative flex flex-col rounded-2xl bg-[#0e1428]/85 border border-white/10 overflow-hidden transition-all duration-300 hover:-translate-y-1.5 hover:border-purple-500/50 hover:shadow-[0_18px_40px_-15px_rgba(139,92,246,0.45)]"
    >
      {/* Poster Container */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#090d1c]">
        <MoviePoster
          movie={movie}
          className="transition-transform duration-500 group-hover:scale-105"
        />

        {/* Match % Badge for AI recommendations */}
        {typeof movie.match_percentage === 'number' && movie.match_percentage > 0 && (
          <div className="absolute top-2.5 left-2.5 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-600/90 text-white shadow-lg backdrop-blur-md border border-purple-300/30">
            <Sparkles className="w-3 h-3 text-amber-300" />
            {movie.match_percentage}% Match
          </div>
        )}

        {/* Quick Watchlist Toggle */}
        <button
          type="button"
          onClick={handleToggleWatchlist}
          disabled={busy}
          title={inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
          className={`absolute top-2.5 right-2.5 z-20 p-2 rounded-full backdrop-blur-md border transition-all duration-200 ${
            inWatchlist
              ? 'bg-emerald-500/90 border-emerald-300/50 text-white opacity-100'
              : 'bg-black/60 border-white/20 text-white opacity-0 group-hover:opacity-100 hover:bg-purple-600 hover:border-purple-400'
          }`}
        >
          {inWatchlist ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
        </button>

        {/* Rating Pill */}
        <div className="absolute bottom-2.5 right-2.5 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/75 border border-white/15 backdrop-blur-md text-xs font-semibold">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="text-white">
            {movie.avg_rating > 0 ? movie.avg_rating.toFixed(1) : 'NR'}
          </span>
        </div>
      </div>

      {/* Card Footer Details */}
      <div className={`flex flex-col flex-1 justify-between ${compact ? 'p-3' : 'p-3.5'}`}>
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display font-semibold text-sm text-white group-hover:text-purple-300 transition-colors line-clamp-1">
              {movie.title}
            </h3>
            {movie.year && (
              <span className="text-xs font-medium text-slate-400 shrink-0">{movie.year}</span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {(movie.genres?.length ? movie.genres.slice(0, 2) : ['Unclassified']).map((genre) => (
              <span
                key={genre}
                className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/5 text-slate-300 border border-white/5"
              >
                {genre}
              </span>
            ))}
          </div>
        </div>

        {showExplanation && movie.explanation && (
          <p className="mt-2.5 pt-2 border-t border-white/10 text-[11px] leading-relaxed text-purple-200/85 line-clamp-2">
            {movie.explanation}
          </p>
        )}

        {movie.user_rating && (
          <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-amber-300">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span>Your rating: {movie.user_rating}/5</span>
          </div>
        )}
      </div>
    </Link>
  );
}
