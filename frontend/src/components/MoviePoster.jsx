import React, { useMemo, useState } from 'react';
import { Film } from 'lucide-react';

const GENRE_THEMES = {
  'Sci-Fi': { bg1: '#090d24', bg2: '#1d1145', accent1: '#38bdf8', accent2: '#8b5cf6' },
  Action: { bg1: '#1a060b', bg2: '#2d0c19', accent1: '#ef4444', accent2: '#f97316' },
  Adventure: { bg1: '#071726', bg2: '#132a46', accent1: '#f59e0b', accent2: '#38bdf8' },
  Drama: { bg1: '#0f1224', bg2: '#1c1836', accent1: '#a78bfa', accent2: '#ec4899' },
  Thriller: { bg1: '#080e17', bg2: '#1b1124', accent1: '#e11d48', accent2: '#6366f1' },
  Mystery: { bg1: '#0b0a1c', bg2: '#1f1638', accent1: '#c084fc', accent2: '#14b8a6' },
  Comedy: { bg1: '#18102b', bg2: '#2c123d', accent1: '#fbbf24', accent2: '#ec4899' },
  Romance: { bg1: '#1f0b1d', bg2: '#36102d', accent1: '#f43f5e', accent2: '#c084fc' },
  Crime: { bg1: '#0c0d14', bg2: '#211119', accent1: '#dc2626', accent2: '#94a3b8' },
  Animation: { bg1: '#071929', bg2: '#1d1b4b', accent1: '#22d3ee', accent2: '#f472b6' },
  Fantasy: { bg1: '#120b29', bg2: '#261447', accent1: '#a855f7', accent2: '#f59e0b' },
  Horror: { bg1: '#0d0407', bg2: '#26060e', accent1: '#dc2626', accent2: '#7f1d1d' },
  Documentary: { bg1: '#08181c', bg2: '#0f2830', accent1: '#10b981', accent2: '#38bdf8' },
  IMAX: { bg1: '#060c24', bg2: '#161b48', accent1: '#818cf8', accent2: '#e11d48' },
  Default: { bg1: '#090d1f', bg2: '#191436', accent1: '#8b5cf6', accent2: '#e50914' },
};

function hashCode(num) {
  let x = (num || 1) * 2654435761;
  return Math.abs(x % 360);
}

export default function MoviePoster({ movie, className = '', size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);

  const primaryGenre = movie?.genres?.[0] || 'Default';
  const theme = GENRE_THEMES[primaryGenre] || GENRE_THEMES.Default;

  const geometry = useMemo(() => {
    const seed = hashCode(movie?.movie_id || 42);
    return {
      cx1: 20 + (seed % 60),
      cy1: 18 + ((seed * 3) % 40),
      cx2: 15 + ((seed * 7) % 70),
      cy2: 55 + ((seed * 5) % 30),
      angle: seed % 180,
    };
  }, [movie?.movie_id]);

  if (movie?.poster_url && !imgFailed) {
    return (
      <img
        src={movie.poster_url}
        alt={`${movie.title} poster`}
        onError={() => setImgFailed(true)}
        loading="lazy"
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  const title = movie?.title || 'CineMatch';
  const isLarge = size === 'lg';

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none flex flex-col justify-between ${className}`}
      style={{
        background: `linear-gradient(${145 + (geometry.angle % 40)}deg, ${theme.bg1} 0%, ${theme.bg2} 55%, #06070d 100%)`,
      }}
    >
      {/* Atmospheric SVG artwork */}
      <svg
        viewBox="0 0 300 450"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <radialGradient id={`orb1-${movie?.movie_id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.accent1} stopOpacity="0.55" />
            <stop offset="100%" stopColor={theme.accent1} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`orb2-${movie?.movie_id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={theme.accent2} stopOpacity="0.48" />
            <stop offset="100%" stopColor={theme.accent2} stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle
          cx={(geometry.cx1 / 100) * 300}
          cy={(geometry.cy1 / 100) * 450}
          r="145"
          fill={`url(#orb1-${movie?.movie_id})`}
        />
        <circle
          cx={(geometry.cx2 / 100) * 300}
          cy={(geometry.cy2 / 100) * 450}
          r="130"
          fill={`url(#orb2-${movie?.movie_id})`}
        />

        {/* Subtle geometric framing lines */}
        <circle
          cx="150"
          cy="185"
          r="86"
          fill="none"
          stroke={theme.accent1}
          strokeOpacity="0.18"
          strokeWidth="1.2"
        />
        <circle
          cx="150"
          cy="185"
          r="62"
          fill="none"
          stroke={theme.accent2}
          strokeOpacity="0.16"
          strokeDasharray="4 6"
          strokeWidth="1"
        />
        <line
          x1="28"
          y1="30"
          x2="272"
          y2="30"
          stroke="white"
          strokeOpacity="0.08"
          strokeWidth="1"
        />
        <line
          x1="28"
          y1="420"
          x2="272"
          y2="420"
          stroke="white"
          strokeOpacity="0.08"
          strokeWidth="1"
        />
      </svg>

      {/* Top metadata bar */}
      <div className="relative z-10 flex items-center justify-between p-3">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase bg-black/45 border border-white/15 text-slate-200 backdrop-blur-sm">
          <Film className="w-2.5 h-2.5 text-purple-400" />
          {primaryGenre === 'Default' ? 'Cinema' : primaryGenre}
        </span>
        {movie?.year && (
          <span className="text-[11px] font-bold tracking-widest text-white/75 bg-black/40 px-2 py-0.5 rounded-md border border-white/10">
            {movie.year}
          </span>
        )}
      </div>

      {/* Center cinematic emblem & title typography */}
      <div className="relative z-10 px-4 pb-5 pt-10 bg-gradient-to-t from-black/95 via-black/70 to-transparent">
        <div
          className="w-8 h-0.5 mb-2.5 rounded-full"
          style={{ background: `linear-gradient(90deg, ${theme.accent1}, ${theme.accent2})` }}
        />
        <h4
          className={`font-display font-bold tracking-tight text-white leading-snug line-clamp-3 drop-shadow-md ${
            isLarge ? 'text-2xl sm:text-3xl' : 'text-base'
          }`}
        >
          {title}
        </h4>
        {movie?.genres?.length > 1 && (
          <p className="mt-1.5 text-[11px] text-slate-300/80 truncate">
            {movie.genres.slice(0, 3).join(' • ')}
          </p>
        )}
      </div>
    </div>
  );
}
