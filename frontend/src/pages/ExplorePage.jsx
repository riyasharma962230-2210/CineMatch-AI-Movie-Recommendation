import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, SlidersHorizontal, Sparkles, SearchX } from 'lucide-react';
import { api } from '../services/api';
import MovieCard from '../components/MovieCard';
import SearchBar from '../components/SearchBar';
import { CardGridSkeleton } from '../components/LoadingSkeleton';

export default function ExplorePage({ user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialGenre = searchParams.get('genre') || 'All';

  const [query, setQuery] = useState(initialQuery);
  const [genre, setGenre] = useState(initialGenre);
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState(initialQuery ? 'relevance' : 'popular');
  const [page, setPage] = useState(1);

  const [genresList, setGenresList] = useState([]);
  const [catalogData, setCatalogData] = useState({ movies: [], total: 0, total_pages: 1 });
  const [aiSearchRecs, setAiSearchRecs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
    setGenre(searchParams.get('genre') || 'All');
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    api
      .getHomeMovies()
      .then((res) => setGenresList(res.genres || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setLoading(true);
      try {
        const [catalogRes, searchRecRes] = await Promise.all([
          api.getMovies({ search: query, genre, minRating, sort, page, limit: 24 }),
          query.trim() ? api.getSearchRecommendations(query.trim(), 8) : Promise.resolve({ recommendations: [] }),
        ]);
        if (!active) return;
        setCatalogData(catalogRes);
        setAiSearchRecs(searchRecRes.recommendations || []);
      } catch {
        if (active) {
          setCatalogData({ movies: [], total: 0, total_pages: 1 });
          setAiSearchRecs([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, [query, genre, minRating, sort, page, user?.id]);

  const handleSearch = (newQuery) => {
    const next = new URLSearchParams(searchParams);
    if (newQuery) {
      next.set('q', newQuery);
      setSort('relevance');
    } else {
      next.delete('q');
      setSort('popular');
    }
    setSearchParams(next);
  };

  const handleGenreSelect = (selected) => {
    const next = new URLSearchParams(searchParams);
    if (selected && selected !== 'All') {
      next.set('genre', selected);
    } else {
      next.delete('genre');
    }
    setSearchParams(next);
  };

  const resetAll = () => {
    setMinRating(0);
    setSort('popular');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header & Smart Search */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
              Explore & Smart Search
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Search by title, genre, or thematic keyword — powered by TF-IDF query vectorization
            </p>
          </div>
          <span className="text-xs font-medium text-slate-400">
            Showing {catalogData.total.toLocaleString()} matching movie{catalogData.total === 1 ? '' : 's'}
          </span>
        </div>

        <SearchBar initialValue={query} onSearchSubmit={handleSearch} />
      </div>

      {/* Filters & Sorting Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <SlidersHorizontal className="w-4 h-4 text-purple-400" />
            Filters & Sorting
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Min Rating Filter */}
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <Filter className="w-3.5 h-3.5 text-amber-400" />
              Min Rating:
              <select
                value={minRating}
                onChange={(e) => {
                  setMinRating(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-[#080c1a] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                <option value={0}>Any Rating</option>
                <option value={3}>3.0+ Stars</option>
                <option value={3.5}>3.5+ Stars</option>
                <option value={4}>4.0+ Stars</option>
                <option value={4.5}>4.5+ Stars</option>
              </select>
            </label>

            {/* Sort */}
            <label className="flex items-center gap-2 text-xs text-slate-300">
              Sort By:
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className="bg-[#080c1a] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-500"
              >
                {query && <option value="relevance">AI Search Relevance</option>}
                <option value="popular">Most Popular</option>
                <option value="top_rated">Top Rated (Weighted)</option>
                <option value="newest">Newest Releases</option>
                <option value="title">Title (A–Z)</option>
              </select>
            </label>

            {(query || genre !== 'All' || minRating > 0) && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Genre Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
          <button
            type="button"
            onClick={() => handleGenreSelect('All')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
              genre === 'All'
                ? 'bg-purple-600 border-purple-400 text-white'
                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
            }`}
          >
            All Genres
          </button>
          {genresList.map((g) => (
            <button
              key={g.name}
              type="button"
              onClick={() => handleGenreSelect(g.name)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                genre === g.name
                  ? 'bg-purple-600 border-purple-400 text-white'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      {/* AI Search-Based Recommendations Section (shown when user searches) */}
      {query.trim() && aiSearchRecs.length > 0 && (
        <section className="space-y-4 p-5 rounded-3xl bg-gradient-to-br from-purple-950/35 via-[#0e1428]/90 to-red-950/20 border border-purple-500/25">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                AI Search-Based Recommendations for "{query.trim()}"
              </h2>
              <p className="text-xs text-slate-300">
                Vectorized your query with TF-IDF and ranked closest semantic matches via Cosine Similarity
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
            {aiSearchRecs.slice(0, 4).map((movie) => (
              <MovieCard key={`ai-${movie.movie_id}`} movie={movie} showExplanation compact />
            ))}
          </div>
        </section>
      )}

      {/* Catalog Results */}
      {loading ? (
        <CardGridSkeleton count={12} />
      ) : catalogData.movies.length === 0 ? (
        <div className="glass-panel rounded-3xl p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
            <SearchX className="w-7 h-7 text-slate-400" />
          </div>
          <h3 className="font-display text-xl font-bold text-white">No Movies Found</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            We couldn't find any movies matching {query ? `"${query}"` : 'your active filters'}. Try a
            different title, genre, or clear your rating filter.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-sm font-semibold text-white transition"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {catalogData.movies.map((movie) => (
              <MovieCard key={movie.movie_id} movie={movie} />
            ))}
          </div>

          {/* Pagination */}
          {catalogData.total_pages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-sm font-medium text-white transition"
              >
                Previous
              </button>
              <span className="text-sm text-slate-300">
                Page <strong className="text-white">{page}</strong> of{' '}
                <strong className="text-white">{catalogData.total_pages}</strong>
              </span>
              <button
                type="button"
                disabled={page >= catalogData.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-sm font-medium text-white transition"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
