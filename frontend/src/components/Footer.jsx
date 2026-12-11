import React from 'react';
import { Link } from 'react-router-dom';
import { Film, Cpu, Database } from 'lucide-react';

export default function Footer({ health }) {
  return (
    <footer className="mt-20 border-t border-white/10 bg-[#05060b]/90">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-600 to-purple-600 flex items-center justify-center">
                <Film className="w-4 h-4 text-white" />
              </div>
              <span className="font-display font-bold text-lg text-white">CineMatch</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400 max-w-sm">
              AI-powered Content-Based Movie Recommendation System built with TF-IDF Vectorization,
              Cosine Similarity, Flask REST API, SQLite, and React.
            </p>
          </div>

          <div className="space-y-2 text-xs text-slate-400">
            <p className="font-semibold text-slate-200 uppercase tracking-wider">Navigation</p>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/" className="hover:text-purple-400 transition">Home</Link>
              <Link to="/explore" className="hover:text-purple-400 transition">Explore Catalog</Link>
              <Link to="/personalized" className="hover:text-purple-400 transition">For You</Link>
              <Link to="/watchlist" className="hover:text-purple-400 transition">Watchlist</Link>
              <Link to="/dashboard" className="hover:text-purple-400 transition">Analytics Dashboard</Link>
              <Link to="/about" className="hover:text-purple-400 transition">About ML Engine</Link>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-400">
            <p className="font-semibold text-slate-200 uppercase tracking-wider">Engine Telemetry</p>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-purple-400" />
                <span>
                  Dataset: {health?.dataset_source || 'MovieLens Latest Small'} (
                  {health?.total_movies?.toLocaleString() || '—'} films)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-red-400" />
                <span>
                  {health?.ml_engine?.algorithm || 'Content-Based Filtering'} •{' '}
                  {health?.ml_engine?.similarity_metric || 'Cosine Similarity'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>CineMatch • Machine Learning Movie Discovery Platform</span>
          <span>Powered by MovieLens, Scikit-learn, Flask & React</span>
        </div>
      </div>
    </footer>
  );
}
