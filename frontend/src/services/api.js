const API_BASE = import.meta.env.VITE_API_URL || '/api';

let activeUserId = localStorage.getItem('cinematch_user_id') || '1';

export function setActiveUserId(userId) {
  activeUserId = String(userId);
  localStorage.setItem('cinematch_user_id', activeUserId);
}

export function getActiveUserId() {
  return activeUserId;
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-User-Id': activeUserId,
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || `Request failed (${response.status})`);
    err.status = response.status;
    throw err;
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),

  getUser: () => request('/user'),
  switchUser: (username) =>
    request('/user', {
      method: 'POST',
      body: JSON.stringify({ username }),
    }),

  getHomeMovies: () => request('/movies/home'),

  getMovies: ({ search = '', genre = '', minRating = 0, sort = 'popular', page = 1, limit = 24 } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (genre && genre !== 'All') params.set('genre', genre);
    if (minRating > 0) params.set('min_rating', String(minRating));
    if (sort) params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return request(`/movies?${params.toString()}`);
  },

  getSuggestions: (q, limit = 8) => {
    const params = new URLSearchParams({ q, limit: String(limit) });
    return request(`/movies/suggestions?${params.toString()}`);
  },

  getMovieDetail: (movieId) => request(`/movies/${movieId}`),

  getSimilarMovies: (movieId, limit = 10) => request(`/movies/${movieId}/similar?limit=${limit}`),

  getPersonalizedRecommendations: (limit = 12) => request(`/recommendations/personalized?limit=${limit}`),

  getGenreRecommendations: (genres, limit = 12) => {
    const genreParam = Array.isArray(genres) ? genres.join(',') : genres;
    return request(`/recommendations/genre?genre=${encodeURIComponent(genreParam)}&limit=${limit}`);
  },

  getSearchRecommendations: (q, limit = 12) =>
    request(`/recommendations/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  rateMovie: (movieId, rating) =>
    request('/ratings', {
      method: 'POST',
      body: JSON.stringify({ movie_id: movieId, rating }),
    }),

  deleteRating: (movieId) =>
    request(`/ratings/${movieId}`, {
      method: 'DELETE',
    }),

  getWatchlist: () => request('/watchlist'),

  addToWatchlist: (movieId) =>
    request('/watchlist', {
      method: 'POST',
      body: JSON.stringify({ movie_id: movieId }),
    }),

  removeFromWatchlist: (movieId) =>
    request(`/watchlist/${movieId}`, {
      method: 'DELETE',
    }),

  getPreferences: () => request('/preferences'),

  savePreferences: (favouriteGenres, minRating = 0) =>
    request('/preferences', {
      method: 'PUT',
      body: JSON.stringify({ favourite_genres: favouriteGenres, min_rating: minRating }),
    }),

  getRecentlyViewed: () => request('/recently-viewed'),

  getDashboard: () => request('/dashboard'),
};
