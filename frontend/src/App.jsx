import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { api } from './services/api';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import ExplorePage from './pages/ExplorePage';
import MovieDetailPage from './pages/MovieDetailPage';
import PersonalizedPage from './pages/PersonalizedPage';
import WatchlistPage from './pages/WatchlistPage';
import DashboardPage from './pages/DashboardPage';
import AboutPage from './pages/AboutPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    api.getUser().then((res) => setUser(res.user)).catch(() => {});
    api.getHealth().then(setHealth).catch(() => {});
  }, []);

  return (
    <ToastProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col">
          <Navbar user={user} onUserChanged={setUser} />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage user={user} />} />
              <Route path="/explore" element={<ExplorePage user={user} />} />
              <Route path="/movie/:id" element={<MovieDetailPage user={user} />} />
              <Route path="/personalized" element={<PersonalizedPage user={user} />} />
              <Route path="/watchlist" element={<WatchlistPage user={user} />} />
              <Route path="/dashboard" element={<DashboardPage user={user} />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer health={health} />
        </div>
      </BrowserRouter>
    </ToastProvider>
  );
}
