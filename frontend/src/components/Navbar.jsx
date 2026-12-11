import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  Film,
  Home,
  Info,
  LayoutDashboard,
  Menu,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { api, setActiveUserId } from '../services/api';
import { useToast } from '../context/ToastContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/personalized', label: 'For You', icon: Sparkles },
  { to: '/watchlist', label: 'Watchlist', icon: Bookmark },
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/about', label: 'About ML', icon: Info },
];

export default function Navbar({ user, onUserChanged }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const navigate = useNavigate();
  const { showToast } = useToast();

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
    setMobileOpen(false);
  };

  const handleSwitchUser = async (e) => {
    e.preventDefault();
    const trimmed = newUsername.trim();
    if (!trimmed) return;
    try {
      const res = await api.switchUser(trimmed);
      setActiveUserId(res.user.id);
      onUserChanged?.(res.user);
      setNewUsername('');
      setProfileOpen(false);
      showToast(`Switched profile to ${res.user.display_name}`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not switch profile', 'error');
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#06070d]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-red-600 via-rose-600 to-purple-600 flex items-center justify-center shadow-crimsonGlow group-hover:scale-105 transition-transform">
            <Film className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-xl tracking-tight text-white">
              Cine<span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-purple-400">Match</span>
            </span>
            <span className="text-[10px] tracking-widest uppercase text-slate-400 font-medium">
              AI Discovery
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-red-600/25 to-purple-600/25 text-white border border-purple-500/40 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Quick Search & Profile */}
        <div className="flex items-center gap-2.5">
          <form onSubmit={handleQuickSearch} className="hidden md:flex items-center relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Quick search..."
              className="w-44 xl:w-56 pl-9 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:w-64 transition-all"
            />
          </form>

          {/* Profile Pill */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium text-slate-200 transition"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-red-500 flex items-center justify-center text-white text-xs font-bold">
                {(user?.display_name || 'C')[0].toUpperCase()}
              </div>
              <span className="hidden sm:inline max-w-[90px] truncate">
                {user?.display_name || 'Cinephile'}
              </span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl glass-panel border border-white/15 p-4 shadow-2xl z-50 animate-fade-in">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Active Profile
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProfileOpen(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-sm font-semibold text-white mb-3">
                  {user?.display_name || 'Cinephile'}{' '}
                  <span className="text-xs font-normal text-slate-400">(@{user?.username || 'cinephile'})</span>
                </p>
                <form onSubmit={handleSwitchUser} className="space-y-2">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Switch or create username"
                    className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white transition"
                  >
                    Switch / Create Profile
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:text-white"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#080c18] px-4 py-4 space-y-3 animate-fade-in">
          <form onSubmit={handleQuickSearch} className="relative flex items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3" />
            <input
              type="text"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search movies, genres, tags..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium ${
                    isActive
                      ? 'bg-purple-600/25 text-white border border-purple-500/40'
                      : 'bg-white/5 text-slate-300'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
