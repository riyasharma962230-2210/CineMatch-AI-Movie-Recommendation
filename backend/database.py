"""
SQLite persistence layer for CineMatch.
Manages Users, Movie Ratings, Watchlist, User Preferences, Recently Viewed, and optional TMDB Cache.
"""

from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator

DB_PATH = Path(__file__).resolve().parent / "cinematch.db"


@contextmanager
def get_connection() -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection with Row factory and foreign keys enabled."""
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create all required tables and ensure a default active user exists."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE,
                display_name TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS movie_ratings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                movie_id INTEGER NOT NULL,
                rating REAL NOT NULL CHECK (rating >= 1 AND rating <= 5),
                rated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, movie_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS watchlist (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                movie_id INTEGER NOT NULL,
                added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, movie_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_preferences (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL UNIQUE,
                favourite_genres TEXT NOT NULL DEFAULT '[]',
                min_rating REAL NOT NULL DEFAULT 0.0,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS recently_viewed (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                movie_id INTEGER NOT NULL,
                viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, movie_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS tmdb_cache (
                movie_id INTEGER PRIMARY KEY,
                poster_url TEXT,
                backdrop_url TEXT,
                overview TEXT,
                tagline TEXT,
                runtime INTEGER,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            """
        )

        # Ensure default user exists so the app works immediately out of the box
        cur = conn.execute("SELECT id FROM users WHERE id = 1")
        if cur.fetchone() is None:
            conn.execute(
                "INSERT INTO users (id, username, display_name) VALUES (1, 'cinephile', 'Cinephile')"
            )
            conn.execute(
                "INSERT OR IGNORE INTO user_preferences (user_id, favourite_genres, min_rating) VALUES (1, '[]', 0.0)"
            )


def get_or_create_user(username: str | None = None, user_id: int | None = None) -> dict[str, Any]:
    """Fetch a user by id or username, defaulting to user id=1."""
    with get_connection() as conn:
        if user_id is not None:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if row:
                return dict(row)
        if username:
            clean = username.strip().lower()
            row = conn.execute("SELECT * FROM users WHERE username = ?", (clean,)).fetchone()
            if row:
                return dict(row)
            cur = conn.execute(
                "INSERT INTO users (username, display_name) VALUES (?, ?)",
                (clean, username.strip() or clean.title()),
            )
            new_id = cur.lastrowid
            conn.execute(
                "INSERT OR IGNORE INTO user_preferences (user_id, favourite_genres, min_rating) VALUES (?, '[]', 0.0)",
                (new_id,),
            )
            row = conn.execute("SELECT * FROM users WHERE id = ?", (new_id,)).fetchone()
            return dict(row)

        row = conn.execute("SELECT * FROM users ORDER BY id ASC LIMIT 1").fetchone()
        return dict(row)


def list_users() -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute("SELECT id, username, display_name, created_at FROM users ORDER BY id ASC").fetchall()
        return [dict(r) for r in rows]


# --- Ratings ---

def upsert_rating(user_id: int, movie_id: int, rating: float) -> dict[str, Any]:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO movie_ratings (user_id, movie_id, rating, rated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id, movie_id) DO UPDATE SET
                rating = excluded.rating,
                rated_at = CURRENT_TIMESTAMP
            """,
            (user_id, movie_id, float(rating)),
        )
        row = conn.execute(
            "SELECT movie_id, rating, rated_at FROM movie_ratings WHERE user_id = ? AND movie_id = ?",
            (user_id, movie_id),
        ).fetchone()
        return dict(row)


def delete_rating(user_id: int, movie_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM movie_ratings WHERE user_id = ? AND movie_id = ?",
            (user_id, movie_id),
        )
        return cur.rowcount > 0


def get_user_ratings(user_id: int) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT movie_id, rating, rated_at FROM movie_ratings WHERE user_id = ? ORDER BY rated_at DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def get_user_rating_map(user_id: int) -> dict[int, float]:
    return {row["movie_id"]: float(row["rating"]) for row in get_user_ratings(user_id)}


# --- Watchlist ---

def add_to_watchlist(user_id: int, movie_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO watchlist (user_id, movie_id) VALUES (?, ?)",
            (user_id, movie_id),
        )
        return cur.rowcount > 0


def remove_from_watchlist(user_id: int, movie_id: int) -> bool:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM watchlist WHERE user_id = ? AND movie_id = ?",
            (user_id, movie_id),
        )
        return cur.rowcount > 0


def get_watchlist(user_id: int) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT movie_id, added_at FROM watchlist WHERE user_id = ? ORDER BY added_at DESC",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def get_watchlist_ids(user_id: int) -> set[int]:
    return {row["movie_id"] for row in get_watchlist(user_id)}


# --- Preferences ---

def get_user_preferences(user_id: int) -> dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT favourite_genres, min_rating, updated_at FROM user_preferences WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            return {"favourite_genres": [], "min_rating": 0.0, "updated_at": None}
        try:
            genres = json.loads(row["favourite_genres"])
        except (json.JSONDecodeError, TypeError):
            genres = []
        return {
            "favourite_genres": genres if isinstance(genres, list) else [],
            "min_rating": float(row["min_rating"] or 0.0),
            "updated_at": row["updated_at"],
        }


def save_user_preferences(user_id: int, favourite_genres: list[str], min_rating: float = 0.0) -> dict[str, Any]:
    clean_genres = sorted({str(g).strip() for g in favourite_genres if str(g).strip()})
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO user_preferences (user_id, favourite_genres, min_rating, updated_at)
            VALUES (?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                favourite_genres = excluded.favourite_genres,
                min_rating = excluded.min_rating,
                updated_at = CURRENT_TIMESTAMP
            """,
            (user_id, json.dumps(clean_genres), float(min_rating)),
        )
    return get_user_preferences(user_id)


# --- Recently Viewed ---

def record_recently_viewed(user_id: int, movie_id: int, keep_limit: int = 24) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO recently_viewed (user_id, movie_id, viewed_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id, movie_id) DO UPDATE SET
                viewed_at = CURRENT_TIMESTAMP
            """,
            (user_id, movie_id),
        )
        conn.execute(
            """
            DELETE FROM recently_viewed
            WHERE user_id = ? AND id NOT IN (
                SELECT id FROM recently_viewed WHERE user_id = ? ORDER BY viewed_at DESC LIMIT ?
            )
            """,
            (user_id, user_id, keep_limit),
        )


def get_recently_viewed(user_id: int, limit: int = 12) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT movie_id, viewed_at FROM recently_viewed WHERE user_id = ? ORDER BY viewed_at DESC LIMIT ?",
            (user_id, limit),
        ).fetchall()
        return [dict(r) for r in rows]


# --- Optional TMDB Cache ---

def get_tmdb_cache(movie_id: int) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM tmdb_cache WHERE movie_id = ?", (movie_id,)).fetchone()
        return dict(row) if row else None


def get_tmdb_poster_map(movie_ids: list[int]) -> dict[int, str]:
    if not movie_ids:
        return {}
    placeholders = ",".join("?" for _ in movie_ids)
    with get_connection() as conn:
        rows = conn.execute(
            f"SELECT movie_id, poster_url FROM tmdb_cache WHERE poster_url IS NOT NULL AND movie_id IN ({placeholders})",
            movie_ids,
        ).fetchall()
        return {int(r["movie_id"]): str(r["poster_url"]) for r in rows}


def save_tmdb_cache(
    movie_id: int,
    poster_url: str | None,
    backdrop_url: str | None,
    overview: str | None,
    tagline: str | None,
    runtime: int | None,
) -> None:
    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO tmdb_cache (movie_id, poster_url, backdrop_url, overview, tagline, runtime, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(movie_id) DO UPDATE SET
                poster_url = excluded.poster_url,
                backdrop_url = excluded.backdrop_url,
                overview = excluded.overview,
                tagline = excluded.tagline,
                runtime = excluded.runtime,
                updated_at = CURRENT_TIMESTAMP
            """,
            (movie_id, poster_url, backdrop_url, overview, tagline, runtime),
        )
