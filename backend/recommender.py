"""
Machine Learning Recommendation Engine for CineMatch.
Implements Content-Based Filtering using TF-IDF Vectorization and Cosine Similarity.
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity, linear_kernel

from preprocessing import (
    load_and_preprocess_dataset,
    normalize_genre_token,
    normalize_text,
)

BASE_EXPLANATION = "Recommended because this movie shares similar genres and themes."


class CineMatchRecommender:
    """Content-based movie recommendation engine powered by TF-IDF and Cosine Similarity."""

    def __init__(self) -> None:
        dataset_info = load_and_preprocess_dataset()
        self.df: pd.DataFrame = dataset_info["movies_df"]
        self.all_genres: list[dict[str, Any]] = dataset_info["all_genres"]
        self.is_fallback: bool = dataset_info["is_fallback"]
        self.dataset_source: str = dataset_info["dataset_source"]
        self.total_movies: int = dataset_info["total_movies"]
        self.total_dataset_ratings: int = dataset_info["total_dataset_ratings"]
        self.total_dataset_tags: int = dataset_info["total_dataset_tags"]

        # Map movieId <-> positional row index
        self.movie_id_to_idx: dict[int, int] = {
            int(mid): idx for idx, mid in enumerate(self.df["movieId"].tolist())
        }

        # Precompute lookup records for fast serialization
        self._records: list[dict[str, Any]] = self._build_records()

        # Fit TF-IDF Vectorizer on preprocessed title + genres + tags features
        self.vectorizer = TfidfVectorizer(
            stop_words="english",
            max_features=20000,
            ngram_range=(1, 2),
            sublinear_tf=True,
        )
        self.tfidf_matrix = self.vectorizer.fit_transform(self.df["combined_features"].fillna(""))

        # Precompute normalized weighted rating [0..1] for ranking ties & genre discovery
        max_wr = float(self.df["weighted_rating"].max()) if len(self.df) else 5.0
        self._norm_wr = (
            self.df["weighted_rating"].to_numpy(dtype=np.float64) / max(max_wr, 1e-6)
        )

    def _build_records(self) -> list[dict[str, Any]]:
        records: list[dict[str, Any]] = []
        for row in self.df.itertuples(index=False):
            year_val = None if pd.isna(row.year) else int(row.year)
            tmdb_val = None if pd.isna(row.tmdbId) else int(row.tmdbId)
            imdb_val = None if pd.isna(row.imdbId) else str(int(row.imdbId)).zfill(7)
            records.append(
                {
                    "movie_id": int(row.movieId),
                    "title": str(row.clean_title),
                    "raw_title": str(row.title),
                    "year": year_val,
                    "genres": list(row.genres_list),
                    "tags": list(row.tags_list),
                    "avg_rating": float(row.avg_rating),
                    "rating_count": int(row.rating_count),
                    "weighted_rating": float(row.weighted_rating),
                    "overview": str(row.overview),
                    "tmdb_id": tmdb_val,
                    "imdb_id": imdb_val,
                }
            )
        return records

    def get_movie(self, movie_id: int) -> dict[str, Any] | None:
        idx = self.movie_id_to_idx.get(int(movie_id))
        if idx is None:
            return None
        return dict(self._records[idx])

    def _format_recommendation(
        self,
        idx: int,
        similarity: float,
        source_genres: set[str] | None = None,
        source_tags: set[str] | None = None,
        prefix_reason: str | None = None,
    ) -> dict[str, Any]:
        movie = dict(self._records[idx])
        sim_clamped = float(max(0.0, min(1.0, similarity)))
        shared_genres = (
            [g for g in movie["genres"] if g in source_genres]
            if source_genres
            else []
        )
        shared_tags = (
            [t for t in movie["tags"] if t.lower() in source_tags]
            if source_tags
            else []
        )

        highlights = shared_genres[:3] + shared_tags[:3]
        base = prefix_reason or BASE_EXPLANATION
        if highlights:
            explanation = f"{base} Shared attributes: {', '.join(highlights)}."
        else:
            explanation = base

        movie["similarity_score"] = round(sim_clamped, 4)
        movie["match_percentage"] = int(round(sim_clamped * 100))
        movie["shared_genres"] = shared_genres
        movie["shared_tags"] = shared_tags
        movie["explanation"] = explanation
        return movie

    # ------------------------------------------------------------------
    # 1. Similar Movie Recommendations (TF-IDF + Cosine Similarity)
    # ------------------------------------------------------------------
    def recommend_similar(self, movie_id: int, top_n: int = 10) -> list[dict[str, Any]]:
        idx = self.movie_id_to_idx.get(int(movie_id))
        if idx is None:
            return []

        source = self._records[idx]
        source_genres = set(source["genres"])
        source_tags = {t.lower() for t in source["tags"]}

        # TfidfVectorizer outputs L2-normalized rows, so linear_kernel == cosine_similarity
        sim_scores = linear_kernel(self.tfidf_matrix[idx], self.tfidf_matrix).flatten()
        sim_scores[idx] = -1.0  # exclude source movie

        # Sort indices descending by cosine similarity, tie-breaking by weighted_rating
        candidate_indices = np.argpartition(sim_scores, -min(top_n * 3, len(sim_scores) - 1))[
            -min(top_n * 3, len(sim_scores) - 1) :
        ]
        sorted_indices = sorted(
            candidate_indices,
            key=lambda i: (round(float(sim_scores[i]), 6), self._norm_wr[i]),
            reverse=True,
        )

        results: list[dict[str, Any]] = []
        for cand_idx in sorted_indices[:top_n]:
            if sim_scores[cand_idx] <= 0:
                continue
            results.append(
                self._format_recommendation(
                    int(cand_idx),
                    float(sim_scores[cand_idx]),
                    source_genres=source_genres,
                    source_tags=source_tags,
                    prefix_reason=BASE_EXPLANATION,
                )
            )
        return results

    # ------------------------------------------------------------------
    # 2. Genre-Based Recommendations
    # ------------------------------------------------------------------
    def recommend_by_genre(
        self,
        genres: list[str],
        top_n: int = 12,
        exclude_ids: set[int] | None = None,
    ) -> list[dict[str, Any]]:
        clean_genres = [g.strip() for g in genres if g and g.strip()]
        if not clean_genres:
            return []

        query_text = " ".join(normalize_genre_token(g) for g in clean_genres if normalize_genre_token(g))
        if not query_text:
            return []

        query_vec = self.vectorizer.transform([query_text])
        sim_scores = cosine_similarity(query_vec, self.tfidf_matrix).flatten()

        # Blend TF-IDF genre similarity (70%) with Bayesian weighted rating (30%)
        combined_score = (0.70 * sim_scores) + (0.30 * self._norm_wr)

        genre_set = set(clean_genres)
        exclude_ids = exclude_ids or set()

        ranked_indices = np.argsort(-combined_score)
        results: list[dict[str, Any]] = []
        for idx in ranked_indices:
            movie = self._records[int(idx)]
            if movie["movie_id"] in exclude_ids:
                continue
            if sim_scores[idx] <= 0.01:
                continue
            if not genre_set.intersection(movie["genres"]):
                continue
            results.append(
                self._format_recommendation(
                    int(idx),
                    float(sim_scores[idx]),
                    source_genres=genre_set,
                    prefix_reason=BASE_EXPLANATION,
                )
            )
            if len(results) >= top_n:
                break
        return results

    # ------------------------------------------------------------------
    # 3. Search-Based Recommendations (TF-IDF Query Vectorization)
    # ------------------------------------------------------------------
    def recommend_by_search(self, query: str, top_n: int = 12) -> list[dict[str, Any]]:
        cleaned = normalize_text(query)
        if not cleaned:
            return []

        query_vec = self.vectorizer.transform([cleaned])
        sim_scores = cosine_similarity(query_vec, self.tfidf_matrix).flatten()

        # Give a small boost when query matches title or tags directly, keeping TF-IDF primary
        q_lower = query.strip().lower()
        boosted = sim_scores.copy()
        for idx, rec in enumerate(self._records):
            if q_lower in rec["title"].lower():
                boosted[idx] += 0.35
            elif any(q_lower in g.lower() for g in rec["genres"]):
                boosted[idx] += 0.15

        ranked_indices = np.argsort(-boosted)
        results: list[dict[str, Any]] = []
        for idx in ranked_indices:
            if boosted[idx] <= 0.01:
                break
            sim_display = min(1.0, float(sim_scores[idx]) if sim_scores[idx] > 0 else 0.35)
            results.append(
                self._format_recommendation(
                    int(idx),
                    sim_display,
                    prefix_reason=BASE_EXPLANATION,
                )
            )
            if len(results) >= top_n:
                break
        return results

    # ------------------------------------------------------------------
    # 4. Personalized Recommendations (Content-Based User Profile)
    # ------------------------------------------------------------------
    def recommend_personalized(
        self,
        user_ratings: list[tuple[int, float]],
        favourite_genres: list[str],
        top_n: int = 12,
    ) -> dict[str, Any]:
        rating_count = len(user_ratings)
        insufficient_history = rating_count < 3

        if rating_count == 0 and not favourite_genres:
            return {
                "recommendations": [],
                "insufficient_history": True,
                "rated_count": 0,
                "preferred_genres": [],
                "message": (
                    "Personalized recommendations improve after rating at least 3 movies "
                    "or saving your favourite genres."
                ),
            }

        # Build content-based user profile vector in TF-IDF space
        profile_vec = np.zeros((1, self.tfidf_matrix.shape[1]), dtype=np.float64)
        liked_genres: set[str] = set(favourite_genres)
        liked_tags: set[str] = set()
        rated_ids: set[int] = set()

        positive_weight_sum = 0.0
        for movie_id, rating in user_ratings:
            rated_ids.add(int(movie_id))
            idx = self.movie_id_to_idx.get(int(movie_id))
            if idx is None:
                continue

            # Weight centered at 2.5 when multiple ratings exist so low ratings steer profile away
            if rating_count == 1:
                weight = float(rating) if rating >= 3 else -1.0
            else:
                weight = float(rating) - 2.5

            if weight > 0:
                positive_weight_sum += weight
                liked_genres.update(self._records[idx]["genres"])
                liked_tags.update(t.lower() for t in self._records[idx]["tags"][:8])

            profile_vec += weight * self.tfidf_matrix[idx].toarray()

        # Fallback if user rated multiple movies all <= 2.5 stars
        if rating_count > 0 and positive_weight_sum <= 0 and not favourite_genres:
            return {
                "recommendations": [],
                "insufficient_history": True,
                "rated_count": rating_count,
                "preferred_genres": list(favourite_genres),
                "message": (
                    "Rate a few movies 3 stars or higher (or choose favourite genres) so CineMatch "
                    "can learn what themes you enjoy."
                ),
            }

        # Incorporate saved favourite genres into the TF-IDF user profile
        if favourite_genres:
            genre_tokens = " ".join(
                normalize_genre_token(g) for g in favourite_genres if normalize_genre_token(g)
            )
            if genre_tokens:
                genre_vec = self.vectorizer.transform([genre_tokens]).toarray()
                genre_weight = 2.0 if rating_count < 3 else 1.25
                profile_vec += genre_weight * genre_vec

        norm = float(np.linalg.norm(profile_vec))
        if norm <= 1e-9:
            return {
                "recommendations": [],
                "insufficient_history": True,
                "rated_count": rating_count,
                "preferred_genres": list(favourite_genres),
                "message": "Personalized recommendations improve after rating more movies.",
            }

        profile_vec = profile_vec / norm
        sim_scores = cosine_similarity(profile_vec, self.tfidf_matrix).flatten()

        # Rank unseen movies combining profile cosine similarity + quality tie-breaker
        blended = (0.85 * sim_scores) + (0.15 * self._norm_wr)
        ranked_indices = np.argsort(-blended)

        recs: list[dict[str, Any]] = []
        for idx in ranked_indices:
            rec = self._records[int(idx)]
            if rec["movie_id"] in rated_ids:
                continue
            if sim_scores[idx] <= 0.02:
                continue
            recs.append(
                self._format_recommendation(
                    int(idx),
                    float(sim_scores[idx]),
                    source_genres=liked_genres,
                    source_tags=liked_tags,
                    prefix_reason=BASE_EXPLANATION,
                )
            )
            if len(recs) >= top_n:
                break

        if insufficient_history:
            message = (
                f"You have rated {rating_count} movie(s). Personalized recommendations improve significantly "
                "after rating 3 or more movies — showing early matches from your current profile."
            )
        else:
            message = (
                f"Personalized using your content-based TF-IDF profile built from {rating_count} rated movies"
                + (f" and {len(favourite_genres)} preferred genre(s)." if favourite_genres else ".")
            )

        return {
            "recommendations": recs,
            "insufficient_history": insufficient_history,
            "rated_count": rating_count,
            "preferred_genres": list(favourite_genres),
            "message": message,
        }

    # ------------------------------------------------------------------
    # Catalog Querying, Filtering, Sorting & Home Sections
    # ------------------------------------------------------------------
    def query_movies(
        self,
        search: str = "",
        genre: str = "",
        min_rating: float = 0.0,
        sort: str = "popular",
        page: int = 1,
        limit: int = 24,
    ) -> dict[str, Any]:
        search_clean = search.strip().lower()
        genre_clean = genre.strip()

        # When searching, score via TF-IDF + substring matching so search results stay smart
        tfidf_scores: np.ndarray | None = None
        if search_clean:
            q_norm = normalize_text(search_clean)
            if q_norm:
                q_vec = self.vectorizer.transform([q_norm])
                tfidf_scores = cosine_similarity(q_vec, self.tfidf_matrix).flatten()

        filtered: list[tuple[float, dict[str, Any]]] = []
        for idx, rec in enumerate(self._records):
            if genre_clean and genre_clean != "All" and genre_clean not in rec["genres"]:
                continue
            if min_rating > 0 and rec["avg_rating"] < min_rating:
                continue

            if search_clean:
                title_hit = search_clean in rec["title"].lower() or search_clean in rec["raw_title"].lower()
                genre_hit = any(search_clean in g.lower() for g in rec["genres"])
                tag_hit = any(search_clean in t.lower() for t in rec["tags"])
                sim = float(tfidf_scores[idx]) if tfidf_scores is not None else 0.0
                if not (title_hit or genre_hit or tag_hit or sim >= 0.18):
                    continue
                relevance = (2.0 if title_hit else 0.0) + (0.6 if tag_hit else 0.0) + (0.4 if genre_hit else 0.0) + sim
                filtered.append((relevance, rec))
            else:
                filtered.append((0.0, rec))

        if search_clean and sort == "relevance":
            filtered.sort(key=lambda x: (x[0], x[1]["weighted_rating"], x[1]["rating_count"]), reverse=True)
        elif sort == "top_rated":
            filtered.sort(key=lambda x: (x[1]["weighted_rating"], x[1]["avg_rating"], x[1]["rating_count"]), reverse=True)
        elif sort == "newest":
            filtered.sort(key=lambda x: ((x[1]["year"] or 0), x[1]["weighted_rating"]), reverse=True)
        elif sort == "title":
            filtered.sort(key=lambda x: x[1]["title"].lower())
        else:  # "popular" (default)
            if search_clean:
                filtered.sort(key=lambda x: (x[0], x[1]["rating_count"], x[1]["weighted_rating"]), reverse=True)
            else:
                filtered.sort(key=lambda x: (x[1]["rating_count"], x[1]["weighted_rating"]), reverse=True)

        total = len(filtered)
        page = max(1, page)
        limit = max(1, min(60, limit))
        start = (page - 1) * limit
        items = [dict(item[1]) for item in filtered[start : start + limit]]

        return {
            "movies": items,
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": max(1, (total + limit - 1) // limit),
        }

    def get_suggestions(self, query: str, limit: int = 8) -> list[dict[str, Any]]:
        q = query.strip().lower()
        if not q:
            return []

        prefix_matches: list[dict[str, Any]] = []
        other_matches: list[dict[str, Any]] = []

        for rec in self._records:
            t_lower = rec["title"].lower()
            if t_lower.startswith(q):
                prefix_matches.append(rec)
            elif q in t_lower or any(q in g.lower() for g in rec["genres"]) or any(q in t.lower() for t in rec["tags"]):
                other_matches.append(rec)

        prefix_matches.sort(key=lambda r: (r["rating_count"], r["weighted_rating"]), reverse=True)
        other_matches.sort(key=lambda r: (r["rating_count"], r["weighted_rating"]), reverse=True)

        combined = (prefix_matches + other_matches)[:limit]
        return [
            {
                "movie_id": r["movie_id"],
                "title": r["title"],
                "year": r["year"],
                "genres": r["genres"],
                "avg_rating": r["avg_rating"],
            }
            for r in combined
        ]

    def get_home_sections(self) -> dict[str, Any]:
        # Featured: Pick Interstellar (109487) if present, else highest weighted rating
        featured = self.get_movie(109487)
        if featured is None and self._records:
            featured = max(self._records, key=lambda r: (r["weighted_rating"], r["rating_count"]))

        # Trending: High rating count + high rating + relatively modern era (>= 2008 if available)
        modern = [r for r in self._records if (r["year"] or 0) >= 2008]
        trending_pool = modern if len(modern) >= 12 else self._records
        trending = sorted(
            trending_pool,
            key=lambda r: (r["rating_count"] * (r["avg_rating"] or 1.0)),
            reverse=True,
        )[:12]

        # Popular: Most rated movies in MovieLens
        popular = sorted(
            self._records,
            key=lambda r: (r["rating_count"], r["weighted_rating"]),
            reverse=True,
        )[:12]

        # Top Rated: Highest Bayesian weighted rating
        top_rated = sorted(
            self._records,
            key=lambda r: (r["weighted_rating"], r["rating_count"]),
            reverse=True,
        )[:12]

        # Recently Added: Newest release years in the catalog with solid ratings
        recently_added = sorted(
            self._records,
            key=lambda r: ((r["year"] or 0), r["rating_count"], r["avg_rating"]),
            reverse=True,
        )[:12]

        # Recommended spotlight (seeded from featured movie via real TF-IDF + Cosine Similarity)
        recommended_spotlight = self.recommend_similar(featured["movie_id"], top_n=10) if featured else []

        return {
            "featured": featured,
            "trending": trending,
            "popular": popular,
            "top_rated": top_rated,
            "recently_added": recently_added,
            "recommended_spotlight": recommended_spotlight,
            "genres": self.all_genres,
        }
