import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Sparkles, X, Film } from 'lucide-react';
import { api } from '../services/api';

export default function SearchBar({
  initialValue = '',
  onSearchSubmit,
  placeholder = 'Search titles, genres, or themes (e.g. Interstellar, time travel, cyberpunk)...',
  className = '',
}) {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    setQuery(initialValue);
  }, [initialValue]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.getSuggestions(trimmed, 7);
        setSuggestions(res.suggestions || []);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setOpen(false);
    const trimmed = query.trim();
    if (onSearchSubmit) {
      onSearchSubmit(trimmed);
    } else {
      navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search className="absolute left-4 w-5 h-5 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full pl-12 pr-28 py-3.5 rounded-2xl bg-[#0e152b]/90 border border-white/15 text-sm sm:text-base text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-2 focus:ring-purple-500/30 transition shadow-xl"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              onSearchSubmit?.('');
            }}
            className="absolute right-24 p-1.5 text-slate-400 hover:text-white transition"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="submit"
          className="absolute right-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-500 hover:to-purple-500 text-xs sm:text-sm font-semibold text-white shadow-lg transition flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Search
        </button>
      </form>

      {/* Dynamic Autocomplete Dropdown */}
      {open && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl glass-panel border border-white/15 shadow-2xl overflow-hidden z-40 animate-fade-in">
          {loading ? (
            <div className="px-4 py-3 text-sm text-slate-400">Searching catalog...</div>
          ) : suggestions.length > 0 ? (
            <ul className="divide-y divide-white/5 max-h-80 overflow-y-auto">
              {suggestions.map((item) => (
                <li key={item.movie_id}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate(`/movie/${item.movie_id}`);
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-purple-500/15 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Film className="w-4 h-4 text-purple-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {item.title}{' '}
                          {item.year && <span className="text-slate-400 font-normal">({item.year})</span>}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {item.genres?.join(', ') || 'General'}
                        </p>
                      </div>
                    </div>
                    {item.avg_rating > 0 && (
                      <span className="text-xs font-semibold text-amber-300 shrink-0">
                        ★ {item.avg_rating.toFixed(1)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-purple-300 hover:bg-purple-500/20 flex items-center justify-center gap-1.5 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Run AI TF-IDF Search Recommendations for "{query.trim()}"
                </button>
              </li>
            </ul>
          ) : (
            <div className="px-4 py-4 text-sm text-slate-400 text-center">
              No direct matches found for "{query.trim()}". Press Search to run TF-IDF similarity discovery.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
