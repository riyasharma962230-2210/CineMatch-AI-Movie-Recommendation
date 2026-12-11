"""
Flask REST API server for CineMatch – AI-Powered Movie Recommendation System.
"""

from __future__ import annotations

import logging
import os
from typing import Any

import requests
from flask import Flask, jsonify, request
from flask_cors import CORS

import database as db
from recommender import CineMatchRecommender

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

TMDB_API_KEY = os.environ.get("TMDB_API_KEY", "").strip()
TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w500"
TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280"

# Initialize SQLite tables & ML recommendation engine once at startup
db.init_db()
recommender = CineMatchRecommender()


def _get_active_user_id() -> int:
    raw = request.headers.get("X-User-Id") or request.args.get("user_id")
    if raw:
        try:
            user = db.get_or_create_user(user_id=int(raw))
            return int(user["id"])
        except (ValueError, TypeError):
            pass
    user = db.get_or_create_user(user_id=1)
    return int(user["id"])


def _enrich_tmdb_if_available(movie: dict[str, Any]) -> dict[str, Any]:
    """Optionally enrich a movie with TMDB poster/overview if TMDB_API_KEY is configured."""
    movie_id = movie["movie_id"]
    cached = db.get_tmdb_cache(movie_id)
    if cached:
        if cached.get("poster_url"):
            movie["poster_url"] = cached["poster_url"]
        if cached.get("backdrop_url"):
            movie["backdrop_url"] = cached["backdrop_url"]
        if cached.get("overview"):
            movie["tmdb_overview"] = cached["overview"]
        if cached.get("tagline"):
            movie["tagline"] = cached["tagline"]
        if cached.get("runtime"):
            movie["runtime"] = cached["runtime"]
        return movie

    tmdb_id = movie.get("tmdb_id")
    if not TMDB_API_KEY or not tmdb_id:
        return movie

    try:
        resp = requests.get(
            f"https://api.themoviedb.org/3/movie/{tmdb_id}",
            params={"api_key": TMDB_API_KEY},
            timeout=3,
        )
        if resp.ok:
            data = resp.json()
            poster_path = data.get("poster_path")
            backdrop_path = data.get("backdrop_path")
            poster_url = f"{TMDB_IMG_BASE}{poster_path}" if poster_path else None
            backdrop_url = f"{TMDB_BACKDROP_BASE}{backdrop_path}" if backdrop_path else None
            overview = data.get("overview") or None
            tagline = data.get("tagline") or None
            runtime = data.get("runtime") or None

            db.save_tmdb_cache(movie_id, poster_url, backdrop_url, overview, tagline, runtime)
            if poster_url:
                movie["poster_url"] = poster_url
            if backdrop_url:
                movie["backdrop_url"] = backdrop_url
            if overview:
                movie["tmdb_overview"] = overview
            if tagline:
                movie["tagline"] = tagline
            if runtime:
                movie["runtime"] = runtime
    except Exception as exc:
        logger.debug("Optional TMDB lookup skipped for %s: %s", movie_id, exc)

    return movie


def _annotate_movies(movies: list[dict[str, Any]], user_id: int) -> list[dict[str, Any]]:
    """Attach user_rating, in_watchlist, and cached poster URLs to movie dicts."""
    if not movies:
        return []
    rating_map = db.get_user_rating_map(user_id)
    watchlist_ids = db.get_watchlist_ids(user_id)
    poster_map = db.get_tmdb_poster_map([int(m["movie_id"]) for m in movies])
    annotated = []
    for m in movies:
        item = dict(m)
        mid = item["movie_id"]
        item["user_rating"] = rating_map.get(mid)
        item["in_watchlist"] = mid in watchlist_ids
        if mid in poster_map:
            item["poster_url"] = poster_map[mid]
        annotated.append(item)
    return annotated


@app.route("/api/health", methods=["GET"])
def health() -> Any:
    return jsonify(
        {
            "status": "ok",
            "app": "CineMatch",
            "dataset_source": recommender.dataset_source,
            "is_fallback_dataset": recommender.is_fallback,
            "total_movies": recommender.total_movies,
            "total_dataset_ratings": recommender.total_dataset_ratings,
            "total_dataset_tags": recommender.total_dataset_tags,
            "tmdb_enabled": bool(TMDB_API_KEY),
            "ml_engine": {
                "algorithm": "Content-Based Filtering",
                "vectorizer": "TF-IDF (1-2 ngrams, sublinear TF)",
                "similarity_metric": "Cosine Similarity",
                "vocabulary_size": len(recommender.vectorizer.vocabulary_),
            },
        }
    )


@app.route("/api/user", methods=["GET", "POST"])
def manage_user() -> Any:
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        username = (payload.get("username") or "").strip()
        if not username:
            return jsonify({"error": "Username is required."}), 400
        user = db.get_or_create_user(username=username)
        return jsonify({"user": user, "users": db.list_users()})

    uid = _get_active_user_id()
    user = db.get_or_create_user(user_id=uid)
    return jsonify({"user": user, "users": db.list_users()})


@app.route("/api/movies/home", methods=["GET"])
def home_movies() -> Any:
    uid = _get_active_user_id()
    sections = recommender.get_home_sections()
    featured = _enrich_tmdb_if_available(_annotate_movies([sections["featured"]], uid)[0]) if sections["featured"] else None

    return jsonify(
        {
            "featured": featured,
            "trending": _annotate_movies(sections["trending"], uid),
            "popular": _annotate_movies(sections["popular"], uid),
            "top_rated": _annotate_movies(sections["top_rated"], uid),
            "recently_added": _annotate_movies(sections["recently_added"], uid),
            "recommended_spotlight": _annotate_movies(sections["recommended_spotlight"], uid),
            "genres": sections["genres"],
            "dataset_info": {
                "source": recommender.dataset_source,
                "is_fallback": recommender.is_fallback,
                "total_movies": recommender.total_movies,
            },
        }
    )


@app.route("/api/movies", methods=["GET"])
def list_movies() -> Any:
    uid = _get_active_user_id()
    search = request.args.get("search", "")
    genre = request.args.get("genre", "")
    sort = request.args.get("sort", "popular")
    try:
        min_rating = float(request.args.get("min_rating", 0) or 0)
    except ValueError:
        min_rating = 0.0
    try:
        page = int(request.args.get("page", 1) or 1)
    except ValueError:
        page = 1
    try:
        limit = int(request.args.get("limit", 24) or 24)
    except ValueError:
        limit = 24

    result = recommender.query_movies(
        search=search,
        genre=genre,
        min_rating=min_rating,
        sort=sort,
        page=page,
        limit=limit,
    )
    result["movies"] = _annotate_movies(result["movies"], uid)
    return jsonify(result)


@app.route("/api/movies/suggestions", methods=["GET"])
def movie_suggestions() -> Any:
    q = request.args.get("q", "")
    try:
        limit = int(request.args.get("limit", 8) or 8)
    except ValueError:
        limit = 8
    return jsonify({"suggestions": recommender.get_suggestions(q, limit=min(15, max(1, limit)))})


@app.route("/api/movies/<int:movie_id>", methods=["GET"])
def movie_detail(movie_id: int) -> Any:
    uid = _get_active_user_id()
    movie = recommender.get_movie(movie_id)
    if not movie:
        return jsonify({"error": f"Movie with id {movie_id} was not found."}), 404

    db.record_recently_viewed(uid, movie_id)

    movie = _annotate_movies([movie], uid)[0]
    movie = _enrich_tmdb_if_available(movie)

    similar_movies = _annotate_movies(recommender.recommend_similar(movie_id, top_n=10), uid)

    # Personalized recommendations for this user (or genre-based fallback if user has no history yet)
    user_ratings = [(r["movie_id"], r["rating"]) for r in db.get_user_ratings(uid)]
    prefs = db.get_user_preferences(uid)
    personalized = recommender.recommend_personalized(
        user_ratings=user_ratings,
        favourite_genres=prefs["favourite_genres"],
        top_n=10,
    )

    if personalized["recommendations"]:
        recommended_movies = _annotate_movies(
            [m for m in personalized["recommendations"] if m["movie_id"] != movie_id][:10], uid
        )
        recommended_context = personalized["message"]
    else:
        genre_recs = recommender.recommend_by_genre(
            movie["genres"], top_n=10, exclude_ids={movie_id}
        )
        recommended_movies = _annotate_movies(genre_recs, uid)
        recommended_context = (
            "Showing genre-matched recommendations. Rate 3+ movies to unlock personalized recommendations."
        )

    return jsonify(
        {
            "movie": movie,
            "similar_movies": similar_movies,
            "recommended_movies": recommended_movies,
            "recommended_context": recommended_context,
        }
    )


@app.route("/api/movies/<int:movie_id>/similar", methods=["GET"])
def similar_movies(movie_id: int) -> Any:
    uid = _get_active_user_id()
    movie = recommender.get_movie(movie_id)
    if not movie:
        return jsonify({"error": f"Movie with id {movie_id} was not found."}), 404
    try:
        top_n = int(request.args.get("limit", 10) or 10)
    except ValueError:
        top_n = 10
    sims = _annotate_movies(recommender.recommend_similar(movie_id, top_n=min(20, max(1, top_n))), uid)
    return jsonify({"source_movie": movie, "recommendations": sims})


@app.route("/api/recommendations/personalized", methods=["GET"])
def personalized_recommendations() -> Any:
    uid = _get_active_user_id()
    try:
        top_n = int(request.args.get("limit", 12) or 12)
    except ValueError:
        top_n = 12

    user_ratings = [(r["movie_id"], r["rating"]) for r in db.get_user_ratings(uid)]
    prefs = db.get_user_preferences(uid)
    result = recommender.recommend_personalized(
        user_ratings=user_ratings,
        favourite_genres=prefs["favourite_genres"],
        top_n=min(24, max(1, top_n)),
    )
    result["recommendations"] = _annotate_movies(result["recommendations"], uid)
    return jsonify(result)


@app.route("/api/recommendations/genre", methods=["GET"])
def genre_recommendations() -> Any:
    uid = _get_active_user_id()
    raw_genre = request.args.get("genre", "")
    genres = [g.strip() for g in raw_genre.split(",") if g.strip()]
    if not genres:
        return jsonify({"error": "Please provide at least one genre."}), 400
    try:
        top_n = int(request.args.get("limit", 12) or 12)
    except ValueError:
        top_n = 12
    recs = _annotate_movies(recommender.recommend_by_genre(genres, top_n=min(24, max(1, top_n))), uid)
    return jsonify({"genres": genres, "recommendations": recs})


@app.route("/api/recommendations/search", methods=["GET"])
def search_recommendations() -> Any:
    uid = _get_active_user_id()
    q = request.args.get("q", "").strip()
    if not q:
        return jsonify({"query": "", "recommendations": []})
    try:
        top_n = int(request.args.get("limit", 12) or 12)
    except ValueError:
        top_n = 12
    recs = _annotate_movies(recommender.recommend_by_search(q, top_n=min(24, max(1, top_n))), uid)
    return jsonify({"query": q, "recommendations": recs})


@app.route("/api/ratings", methods=["GET", "POST"])
def ratings_endpoint() -> Any:
    uid = _get_active_user_id()
    if request.method == "GET":
        rows = db.get_user_ratings(uid)
        enriched = []
        for row in rows:
            m = recommender.get_movie(row["movie_id"])
            if m:
                item = _annotate_movies([m], uid)[0]
                item["rated_at"] = row["rated_at"]
                enriched.append(item)
        return jsonify({"ratings": enriched})

    payload = request.get_json(silent=True) or {}
    movie_id = payload.get("movie_id")
    rating = payload.get("rating")
    if movie_id is None or rating is None:
        return jsonify({"error": "Both movie_id and rating are required."}), 400
    try:
        movie_id_int = int(movie_id)
        rating_float = float(rating)
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid movie_id or rating value."}), 400

    if not (1.0 <= rating_float <= 5.0):
        return jsonify({"error": "Rating must be between 1 and 5."}), 400
    if not recommender.get_movie(movie_id_int):
        return jsonify({"error": f"Movie {movie_id_int} does not exist."}), 404

    saved = db.upsert_rating(uid, movie_id_int, rating_float)
    return jsonify({"status": "saved", "rating": saved})


@app.route("/api/ratings/<int:movie_id>", methods=["DELETE"])
def delete_rating_endpoint(movie_id: int) -> Any:
    uid = _get_active_user_id()
    deleted = db.delete_rating(uid, movie_id)
    return jsonify({"deleted": deleted, "movie_id": movie_id})


@app.route("/api/watchlist", methods=["GET", "POST"])
def watchlist_endpoint() -> Any:
    uid = _get_active_user_id()
    if request.method == "GET":
        rows = db.get_watchlist(uid)
        movies = []
        for row in rows:
            m = recommender.get_movie(row["movie_id"])
            if m:
                item = _annotate_movies([m], uid)[0]
                item["added_at"] = row["added_at"]
                movies.append(item)
        return jsonify({"watchlist": movies, "count": len(movies)})

    payload = request.get_json(silent=True) or {}
    movie_id = payload.get("movie_id")
    if movie_id is None:
        return jsonify({"error": "movie_id is required."}), 400
    try:
        movie_id_int = int(movie_id)
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid movie_id."}), 400

    if not recommender.get_movie(movie_id_int):
        return jsonify({"error": f"Movie {movie_id_int} not found."}), 404

    added = db.add_to_watchlist(uid, movie_id_int)
    return jsonify({"status": "added" if added else "already_exists", "movie_id": movie_id_int})


@app.route("/api/watchlist/<int:movie_id>", methods=["DELETE"])
def remove_watchlist_endpoint(movie_id: int) -> Any:
    uid = _get_active_user_id()
    removed = db.remove_from_watchlist(uid, movie_id)
    return jsonify({"removed": removed, "movie_id": movie_id})


@app.route("/api/preferences", methods=["GET", "PUT"])
def preferences_endpoint() -> Any:
    uid = _get_active_user_id()
    if request.method == "GET":
        return jsonify(db.get_user_preferences(uid))

    payload = request.get_json(silent=True) or {}
    favourite_genres = payload.get("favourite_genres", [])
    if not isinstance(favourite_genres, list):
        return jsonify({"error": "favourite_genres must be a list."}), 400
    try:
        min_rating = float(payload.get("min_rating", 0.0) or 0.0)
    except (ValueError, TypeError):
        min_rating = 0.0

    saved = db.save_user_preferences(uid, favourite_genres, min_rating)
    return jsonify(saved)


@app.route("/api/recently-viewed", methods=["GET"])
def recently_viewed_endpoint() -> Any:
    uid = _get_active_user_id()
    rows = db.get_recently_viewed(uid, limit=12)
    movies = []
    for row in rows:
        m = recommender.get_movie(row["movie_id"])
        if m:
            item = _annotate_movies([m], uid)[0]
            item["viewed_at"] = row["viewed_at"]
            movies.append(item)
    return jsonify({"movies": movies})


@app.route("/api/dashboard", methods=["GET"])
def dashboard_stats() -> Any:
    uid = _get_active_user_id()
    user_ratings = db.get_user_ratings(uid)
    watchlist_rows = db.get_watchlist(uid)
    prefs = db.get_user_preferences(uid)

    total_rated = len(user_ratings)
    watchlist_count = len(watchlist_rows)
    avg_user_rating = (
        round(sum(r["rating"] for r in user_ratings) / total_rated, 2) if total_rated > 0 else 0.0
    )

    # Rating distribution 1..5
    rating_dist = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
    rated_movies = []
    user_genre_weights: dict[str, float] = {}
    user_genre_counts: dict[str, int] = {}

    for row in user_ratings:
        bucket = min(5, max(1, int(round(row["rating"]))))
        rating_dist[bucket] += 1
        m = recommender.get_movie(row["movie_id"])
        if m:
            annotated = _annotate_movies([m], uid)[0]
            annotated["rated_at"] = row["rated_at"]
            rated_movies.append(annotated)
            for g in m["genres"]:
                user_genre_counts[g] = user_genre_counts.get(g, 0) + 1
                user_genre_weights[g] = user_genre_weights.get(g, 0.0) + float(row["rating"])

    # Watchlist genre breakdown & average catalog rating
    wl_genre_counts: dict[str, int] = {}
    wl_catalog_ratings: list[float] = []
    for row in watchlist_rows:
        m = recommender.get_movie(row["movie_id"])
        if m:
            if m["avg_rating"] > 0:
                wl_catalog_ratings.append(m["avg_rating"])
            for g in m["genres"]:
                wl_genre_counts[g] = wl_genre_counts.get(g, 0) + 1

    # Determine favourite genre from user's ratings, falling back to saved preferences or watchlist
    favourite_genre = "Not set yet"
    if user_genre_weights:
        favourite_genre = max(user_genre_weights.items(), key=lambda kv: (kv[1], user_genre_counts[kv[0]]))[0]
    elif prefs["favourite_genres"]:
        favourite_genre = prefs["favourite_genres"][0]
    elif wl_genre_counts:
        favourite_genre = max(wl_genre_counts.items(), key=lambda kv: kv[1])[0]

    # Top dataset genres
    dataset_genres = sorted(recommender.all_genres, key=lambda g: g["count"], reverse=True)

    return jsonify(
        {
            "total_movies": recommender.total_movies,
            "total_rated_by_user": total_rated,
            "watchlist_count": watchlist_count,
            "favourite_genre": favourite_genre,
            "average_user_rating": avg_user_rating,
            "preferred_genres": prefs["favourite_genres"],
            "dataset_source": recommender.dataset_source,
            "is_fallback_dataset": recommender.is_fallback,
            "user_rating_distribution": [
                {"stars": k, "label": f"{k} Star{'s' if k > 1 else ''}", "count": rating_dist[k]}
                for k in range(1, 6)
            ],
            "genre_distribution": {
                "dataset": dataset_genres[:12],
                "user_rated": [
                    {"name": g, "count": c}
                    for g, c in sorted(user_genre_counts.items(), key=lambda kv: kv[1], reverse=True)
                ],
                "watchlist": [
                    {"name": g, "count": c}
                    for g, c in sorted(wl_genre_counts.items(), key=lambda kv: kv[1], reverse=True)
                ],
            },
            "watchlist_stats": {
                "count": watchlist_count,
                "avg_catalog_rating": round(sum(wl_catalog_ratings) / len(wl_catalog_ratings), 2)
                if wl_catalog_ratings
                else 0.0,
                "genres_covered": len(wl_genre_counts),
            },
            "rated_movies": rated_movies,
        }
    )


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True, use_reloader=False)
