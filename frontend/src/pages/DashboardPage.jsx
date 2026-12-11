import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { Bookmark, Database, Film, Heart, Star, TrendingUp } from 'lucide-react';
import { api } from '../services/api';
import { PageLoader } from '../components/LoadingSkeleton';
import StarRating from '../components/StarRating';
import { useToast } from '../context/ToastContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const CHART_PALETTE = [
  '#8b5cf6',
  '#e50914',
  '#38bdf8',
  '#f59e0b',
  '#10b981',
  '#ec4899',
  '#6366f1',
  '#f97316',
  '#14b8a6',
  '#a855f7',
  '#ef4444',
  '#22d3ee',
];

export default function DashboardPage({ user }) {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [genreView, setGenreView] = useState('user_rated');
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      const res = await api.getDashboard();
      setStats(res);
      if (res.genre_distribution?.user_rated?.length === 0) {
        setGenreView('dataset');
      }
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard analytics', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    loadDashboard();
  }, [user?.id]);

  const handleUpdateRating = async (movieId, newRating) => {
    try {
      await api.rateMovie(movieId, newRating);
      showToast('Updated rating in SQLite', 'success');
      loadDashboard();
    } catch (err) {
      showToast(err.message || 'Could not update rating', 'error');
    }
  };

  if (loading) return <PageLoader label="Aggregating SQLite & Dataset Analytics..." />;
  if (!stats) return null;

  const activeGenreData =
    genreView === 'user_rated'
      ? stats.genre_distribution.user_rated
      : genreView === 'watchlist'
      ? stats.genre_distribution.watchlist
      : stats.genre_distribution.dataset;

  const genreBarData = {
    labels: activeGenreData.map((g) => g.name),
    datasets: [
      {
        label:
          genreView === 'user_rated'
            ? 'Movies You Rated'
            : genreView === 'watchlist'
            ? 'Watchlist Movies'
            : 'Dataset Catalog Count',
        data: activeGenreData.map((g) => g.count),
        backgroundColor: activeGenreData.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length]),
        borderRadius: 8,
      },
    ],
  };

  const ratingBarData = {
    labels: stats.user_rating_distribution.map((r) => r.label),
    datasets: [
      {
        label: 'Your Ratings',
        data: stats.user_rating_distribution.map((r) => r.count),
        backgroundColor: ['#ef4444', '#f97316', '#eab308', '#8b5cf6', '#10b981'],
        borderRadius: 8,
      },
    ],
  };

  const watchlistGenres = stats.genre_distribution.watchlist || [];
  const watchlistChartData = {
    labels: watchlistGenres.length ? watchlistGenres.map((g) => g.name) : ['Empty Watchlist'],
    datasets: [
      {
        data: watchlistGenres.length ? watchlistGenres.map((g) => g.count) : [1],
        backgroundColor: watchlistGenres.length
          ? watchlistGenres.map((_, i) => CHART_PALETTE[i % CHART_PALETTE.length])
          : ['#1e293b'],
        borderColor: '#0b0f1c',
        borderWidth: 2,
      },
    ],
  };

  const commonBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { size: 11 } },
        grid: { color: 'rgba(255,255,255,0.04)' },
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#94a3b8', precision: 0 },
        grid: { color: 'rgba(255,255,255,0.06)' },
      },
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30 mb-3">
            <Database className="w-3.5 h-3.5" />
            Live SQLite & MovieLens Analytics
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white">
            User Analytics Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time statistics computed directly from your SQLite interactions and {stats.dataset_source}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          icon={Film}
          label="Movies in Dataset"
          value={stats.total_movies.toLocaleString()}
          accent="text-purple-400"
        />
        <StatCard
          icon={Star}
          label="Movies Rated by You"
          value={stats.total_rated_by_user}
          accent="text-amber-400"
        />
        <StatCard
          icon={Bookmark}
          label="Watchlist Count"
          value={stats.watchlist_count}
          accent="text-red-400"
        />
        <StatCard
          icon={Heart}
          label="Favourite Genre"
          value={stats.favourite_genre}
          accent="text-pink-400"
        />
        <StatCard
          icon={TrendingUp}
          label="Average User Rating"
          value={stats.average_user_rating > 0 ? `${stats.average_user_rating} ★` : '—'}
          accent="text-emerald-400"
        />
      </div>

      {/* Interactive Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Genre Distribution Chart */}
        <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Genre Distribution</h2>
              <p className="text-xs text-slate-400">
                Switch between your rated genres, watchlist, and full catalog
              </p>
            </div>
            <div className="flex gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
              {[
                { key: 'user_rated', label: 'Your Ratings' },
                { key: 'watchlist', label: 'Watchlist' },
                { key: 'dataset', label: 'Full Dataset' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setGenreView(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    genreView === tab.key
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72">
            {activeGenreData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400 text-center px-4">
                No {genreView === 'watchlist' ? 'watchlist' : 'rated'} movies yet. Rate or save a few
                movies to see your personal genre breakdown!
              </div>
            ) : (
              <Bar data={genreBarData} options={commonBarOptions} />
            )}
          </div>
        </div>

        {/* User Rating Distribution Chart */}
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">User Rating Distribution</h2>
            <p className="text-xs text-slate-400">Frequency of 1★ to 5★ ratings you submitted</p>
          </div>
          <div className="h-72">
            {stats.total_rated_by_user === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400 text-center px-4">
                You haven't rated any movies yet. Rate movies to populate this distribution.
              </div>
            ) : (
              <Bar data={ratingBarData} options={commonBarOptions} />
            )}
          </div>
        </div>
      </div>

      {/* Watchlist Statistics + Rated Movies Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Watchlist Statistics */}
        <div className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Watchlist Statistics</h2>
            <p className="text-xs text-slate-400">Genre composition & catalog quality of saved titles</p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <p className="text-xs text-slate-400">Saved</p>
              <p className="font-display text-xl font-bold text-white">{stats.watchlist_stats.count}</p>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <p className="text-xs text-slate-400">Avg Catalog ★</p>
              <p className="font-display text-xl font-bold text-amber-300">
                {stats.watchlist_stats.avg_catalog_rating || '—'}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <p className="text-xs text-slate-400">Genres</p>
              <p className="font-display text-xl font-bold text-purple-300">
                {stats.watchlist_stats.genres_covered}
              </p>
            </div>
          </div>

          <div className="h-56 flex items-center justify-center">
            <Doughnut
              data={watchlistChartData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    position: 'right',
                    labels: { color: '#cbd5e1', boxWidth: 12, font: { size: 11 } },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Rated Movies History */}
        <div className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Your Rated Movies</h2>
              <p className="text-xs text-slate-400">Persisted ratings driving your Content-Based profile</p>
            </div>
            <Link to="/personalized" className="text-xs font-semibold text-purple-400 hover:text-purple-300">
              View Recommendations →
            </Link>
          </div>

          {stats.rated_movies.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-400">
              No rated movies yet. Visit{' '}
              <Link to="/explore" className="text-purple-400 underline">
                Explore
              </Link>{' '}
              or{' '}
              <Link to="/personalized" className="text-purple-400 underline">
                For You
              </Link>{' '}
              to rate movies.
            </div>
          ) : (
            <div className="divide-y divide-white/10 max-h-80 overflow-y-auto pr-1">
              {stats.rated_movies.map((m) => (
                <div key={m.movie_id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      to={`/movie/${m.movie_id}`}
                      className="font-semibold text-sm text-white hover:text-purple-300 truncate block"
                    >
                      {m.title} {m.year ? `(${m.year})` : ''}
                    </Link>
                    <p className="text-xs text-slate-400 truncate">
                      {m.genres.slice(0, 3).join(' • ')}
                    </p>
                  </div>
                  <StarRating
                    value={m.user_rating || 0}
                    onChange={(val) => handleUpdateRating(m.movie_id, val)}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-400 truncate">{label}</p>
        <p className="font-display text-2xl font-extrabold text-white mt-1 truncate">{value}</p>
      </div>
      <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
        <Icon className={`w-5 h-5 ${accent}`} />
      </div>
    </div>
  );
}
