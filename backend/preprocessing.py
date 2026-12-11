"""
Dataset loading, downloading, cleaning, and feature preprocessing for CineMatch.
Uses the official MovieLens Latest Small dataset (movies.csv, ratings.csv, tags.csv, links.csv),
with an automatic download attempt and a clearly labeled demonstration fallback dataset.
"""

from __future__ import annotations

import logging
import os
import re
import zipfile
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import requests

logger = logging.getLogger(__name__)

MOVIELENS_URL = "https://files.grouplens.org/datasets/movielens/ml-latest-small.zip"

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_ROOT = BASE_DIR / "dataset"
ML_DIR = DATASET_ROOT / "ml-latest-small"

YEAR_PATTERN = re.compile(r"\s*\((\d{4})\)\s*$")
NON_ALNUM_PATTERN = re.compile(r"[^a-z0-9\s]")


def normalize_genre_token(genre: str) -> str:
    """Normalize a genre string into stable TF-IDF tokens."""
    cleaned = genre.strip().lower()
    if not cleaned or cleaned == "(no genres listed)":
        return ""
    compact = re.sub(r"[^a-z0-9]", "", cleaned)
    spaced = re.sub(r"[^a-z0-9]+", " ", cleaned).strip()
    if compact != spaced:
        return f"{compact} {spaced}"
    return compact


def normalize_text(text: str) -> str:
    """Lowercase and clean punctuation from text while preserving spaces."""
    if not isinstance(text, str):
        return ""
    text = text.lower().replace("-", " ")
    text = NON_ALNUM_PATTERN.sub(" ", text)
    return re.sub(r"\s+", " ", text).strip()


def extract_title_and_year(raw_title: str) -> tuple[str, int | None]:
    """Separate release year from MovieLens title format e.g. 'Interstellar (2014)'."""
    if not isinstance(raw_title, str):
        return "Untitled", None
    raw_title = raw_title.strip()
    match = YEAR_PATTERN.search(raw_title)
    if match:
        year = int(match.group(1))
        clean_title = raw_title[: match.start()].strip()
        # Handle MovieLens ', The' / ', A' / ', An' suffix for cleaner display
        clean_title = _move_leading_article(clean_title)
        return clean_title, year
    return _move_leading_article(raw_title), None


def _move_leading_article(title: str) -> str:
    """Convert 'Matrix, The' -> 'The Matrix' while keeping subtitles intact."""
    for article in (", The", ", A", ", An"):
        if title.endswith(article):
            art = article[2:]
            return f"{art} {title[: -len(article)]}".strip()
        marker = f"{article} ("
        if marker in title:
            idx = title.index(marker)
            art = article[2:]
            return f"{art} {title[:idx]}{title[idx + len(article):]}".strip()
    return title


def ensure_movielens_dataset() -> tuple[Path, bool]:
    """
    Ensure MovieLens CSV files exist locally.
    Returns (dataset_dir, is_fallback).
    """
    required = ("movies.csv", "ratings.csv", "tags.csv")
    if all((ML_DIR / f).exists() for f in required):
        return ML_DIR, False

    DATASET_ROOT.mkdir(parents=True, exist_ok=True)
    zip_path = DATASET_ROOT / "ml-latest-small.zip"

    try:
        logger.info("Downloading MovieLens Latest Small dataset from %s ...", MOVIELENS_URL)
        resp = requests.get(MOVIELENS_URL, timeout=30)
        resp.raise_for_status()
        zip_path.write_bytes(resp.content)
        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(DATASET_ROOT)
        if all((ML_DIR / f).exists() for f in required):
            logger.info("Successfully downloaded and extracted MovieLens Latest Small.")
            return ML_DIR, False
    except Exception as exc:
        logger.warning("Failed to download MovieLens dataset (%s). Using fallback dataset.", exc)

    fallback_dir = DATASET_ROOT / "fallback_demo"
    _create_fallback_dataset(fallback_dir)
    return fallback_dir, True


def _create_fallback_dataset(fallback_dir: Path) -> None:
    """
    Create a small local demonstration fallback dataset when MovieLens cannot be downloaded.
    Contains only movie metadata and descriptive tags (no synthetic user ratings claiming to be real).
    """
    fallback_dir.mkdir(parents=True, exist_ok=True)
    movies_rows = [
        (109487, "Interstellar (2014)", "Sci-Fi|IMAX|Adventure|Drama"),
        (79132, "Inception (2010)", "Action|Crime|Drama|Mystery|Sci-Fi|Thriller|IMAX"),
        (164179, "Arrival (2016)", "Sci-Fi|Drama|Mystery"),
        (134853, "Inside Out (2015)", "Adventure|Animation|Children|Comedy|Drama|Fantasy"),
        (2571, "Matrix, The (1999)", "Action|Sci-Fi|Thriller"),
        (4226, "Memento (2000)", "Mystery|Thriller"),
        (104841, "Gravity (2013)", "Action|Sci-Fi|IMAX"),
        (134130, "Martian, The (2015)", "Adventure|Drama|Sci-Fi"),
        (58559, "Dark Knight, The (2008)", "Action|Crime|Drama|IMAX"),
        (318, "Shawshank Redemption, The (1994)", "Crime|Drama"),
        (296, "Pulp Fiction (1994)", "Comedy|Crime|Drama|Thriller"),
        (858, "Godfather, The (1972)", "Crime|Drama"),
        (924, "2001: A Space Odyssey (1968)", "Adventure|Drama|Sci-Fi"),
        (541, "Blade Runner (1982)", "Action|Sci-Fi|Thriller"),
        (122886, "Star Wars: Episode VII - The Force Awakens (2015)", "Action|Adventure|Fantasy|Sci-Fi|IMAX"),
        (115713, "Ex Machina (2015)", "Drama|Sci-Fi|Thriller"),
        (4973, "Amelie (Fabuleux destin d'Amelie Poulain, Le) (2001)", "Comedy|Romance"),
        (72998, "Avatar (2009)", "Action|Adventure|Sci-Fi|IMAX"),
        (112852, "Guardians of the Galaxy (2014)", "Action|Adventure|Sci-Fi"),
        (122904, "Deadpool (2016)", "Action|Adventure|Comedy|Sci-Fi"),
    ]
    tags_rows = [
        (1, 109487, "black hole"), (1, 109487, "time-travel"), (1, 109487, "Christopher Nolan"), (1, 109487, "space"),
        (1, 79132, "dream"), (1, 79132, "mind-bending"), (1, 79132, "Christopher Nolan"), (1, 79132, "heist"),
        (1, 164179, "linguistics"), (1, 164179, "aliens"), (1, 164179, "time-travel"), (1, 164179, "thought-provoking"),
        (1, 2571, "cyberpunk"), (1, 2571, "virtual reality"), (1, 2571, "philosophical"),
        (1, 4226, "Christopher Nolan"), (1, 4226, "nonlinear"), (1, 4226, "memory"),
        (1, 104841, "space"), (1, 104841, "survival"), (1, 104841, "astronaut"),
        (1, 134130, "space"), (1, 134130, "mars"), (1, 134130, "survival"),
        (1, 58559, "Christopher Nolan"), (1, 58559, "superhero"), (1, 58559, "vigilante"),
        (1, 924, "space"), (1, 924, "artificial intelligence"), (1, 924, "philosophical"),
        (1, 541, "cyberpunk"), (1, 541, "artificial intelligence"), (1, 541, "dystopia"),
        (1, 115713, "artificial intelligence"), (1, 115713, "android"), (1, 115713, "thought-provoking"),
        (1, 318, "prison"), (1, 318, "redemption"), (1, 318, "friendship"),
        (1, 296, "nonlinear"), (1, 296, "cult film"), (1, 296, "dark comedy"),
        (1, 858, "mafia"), (1, 858, "family"), (1, 858, "crime boss"),
    ]
    pd.DataFrame(movies_rows, columns=["movieId", "title", "genres"]).to_csv(fallback_dir / "movies.csv", index=False)
    pd.DataFrame(columns=["userId", "movieId", "rating", "timestamp"]).to_csv(fallback_dir / "ratings.csv", index=False)
    pd.DataFrame([(u, m, t, 0) for u, m, t in tags_rows], columns=["userId", "movieId", "tag", "timestamp"]).to_csv(
        fallback_dir / "tags.csv", index=False
    )


def load_and_preprocess_dataset() -> dict[str, Any]:
    """
    Load MovieLens CSVs, clean missing values, aggregate ratings & tags,
    compute weighted ratings, and prepare combined TF-IDF features.
    """
    dataset_dir, is_fallback = ensure_movielens_dataset()

    movies_df = pd.read_csv(dataset_dir / "movies.csv")
    ratings_df = pd.read_csv(dataset_dir / "ratings.csv")
    tags_df = pd.read_csv(dataset_dir / "tags.csv")
    links_path = dataset_dir / "links.csv"
    links_df = pd.read_csv(links_path) if links_path.exists() else pd.DataFrame(columns=["movieId", "imdbId", "tmdbId"])

    # 1. Clean missing values
    movies_df = movies_df.dropna(subset=["movieId", "title"]).drop_duplicates(subset=["movieId"]).copy()
    movies_df["movieId"] = movies_df["movieId"].astype(int)
    movies_df["genres"] = movies_df["genres"].fillna("(no genres listed)").astype(str)

    # Extract clean title and release year
    extracted = movies_df["title"].apply(extract_title_and_year)
    movies_df["clean_title"] = [item[0] for item in extracted]
    movies_df["year"] = [item[1] for item in extracted]

    # Parse genres list
    movies_df["genres_list"] = movies_df["genres"].apply(
        lambda g: [part.strip() for part in g.split("|") if part.strip() and part.strip() != "(no genres listed)"]
    )

    # 2. Aggregate dataset ratings (if ratings exist)
    total_dataset_ratings = int(len(ratings_df))
    if not ratings_df.empty:
        ratings_clean = ratings_df.dropna(subset=["movieId", "rating"]).copy()
        ratings_clean["movieId"] = ratings_clean["movieId"].astype(int)
        ratings_clean["rating"] = pd.to_numeric(ratings_clean["rating"], errors="coerce")
        ratings_clean = ratings_clean.dropna(subset=["rating"])

        rating_stats = (
            ratings_clean.groupby("movieId")["rating"]
            .agg(avg_rating="mean", rating_count="count")
            .reset_index()
        )
        mean_c = float(ratings_clean["rating"].mean()) if len(ratings_clean) else 3.5
        min_votes_m = max(10.0, float(rating_stats["rating_count"].quantile(0.75))) if len(rating_stats) else 10.0
    else:
        rating_stats = pd.DataFrame(columns=["movieId", "avg_rating", "rating_count"])
        mean_c = 0.0
        min_votes_m = 1.0

    movies_df = movies_df.merge(rating_stats, on="movieId", how="left")
    movies_df["avg_rating"] = movies_df["avg_rating"].fillna(0.0).round(2)
    movies_df["rating_count"] = movies_df["rating_count"].fillna(0).astype(int)

    # IMDb-style Bayesian Weighted Rating for fair Top-Rated & Popular rankings
    v = movies_df["rating_count"].astype(float)
    r = movies_df["avg_rating"].astype(float)
    movies_df["weighted_rating"] = np.where(
        v > 0,
        ((v / (v + min_votes_m)) * r) + ((min_votes_m / (v + min_votes_m)) * mean_c),
        0.0,
    ).round(4)

    # 3. Aggregate tags
    total_dataset_tags = int(len(tags_df))
    if not tags_df.empty:
        tags_clean = tags_df.dropna(subset=["movieId", "tag"]).copy()
        tags_clean["movieId"] = tags_clean["movieId"].astype(int)
        tags_clean["tag_str"] = tags_clean["tag"].astype(str).str.strip()
        tags_clean = tags_clean[tags_clean["tag_str"] != ""]

        def _collect_tags(series: pd.Series) -> list[str]:
            seen: dict[str, str] = {}
            counts: dict[str, int] = {}
            for raw in series:
                key = raw.lower()
                seen.setdefault(key, raw)
                counts[key] = counts.get(key, 0) + 1
            ordered = sorted(counts.keys(), key=lambda k: (-counts[k], k))
            return [seen[k] for k in ordered[:25]]

        tag_stats = tags_clean.groupby("movieId")["tag_str"].apply(_collect_tags).reset_index(name="tags_list")
    else:
        tag_stats = pd.DataFrame(columns=["movieId", "tags_list"])

    movies_df = movies_df.merge(tag_stats, on="movieId", how="left")
    movies_df["tags_list"] = movies_df["tags_list"].apply(lambda x: x if isinstance(x, list) else [])

    # 4. Merge links (imdbId, tmdbId) for optional metadata/poster lookup
    if not links_df.empty:
        links_clean = links_df.dropna(subset=["movieId"]).drop_duplicates(subset=["movieId"]).copy()
        links_clean["movieId"] = links_clean["movieId"].astype(int)
        movies_df = movies_df.merge(links_clean[["movieId", "imdbId", "tmdbId"]], on="movieId", how="left")
    else:
        movies_df["imdbId"] = None
        movies_df["tmdbId"] = None

    # 5. Build combined TF-IDF features (titles + weighted genres + weighted tags)
    def _build_features(row: pd.Series) -> str:
        title_tokens = normalize_text(row["clean_title"])
        genre_tokens = " ".join(normalize_genre_token(g) for g in row["genres_list"]).strip()
        tag_tokens = " ".join(normalize_text(t) for t in row["tags_list"]).strip()
        # Weight genres and tags higher so thematic/genre similarity drives recommendations
        parts = [title_tokens]
        if genre_tokens:
            parts.extend([genre_tokens] * 3)
        if tag_tokens:
            parts.extend([tag_tokens] * 2)
        return " ".join(p for p in parts if p).strip()

    movies_df["combined_features"] = movies_df.apply(_build_features, axis=1)

    # Build factual overview description from MovieLens metadata
    def _build_overview(row: pd.Series) -> str:
        year_part = f"({int(row['year'])}) " if pd.notna(row["year"]) else ""
        genres_part = ", ".join(row["genres_list"]) if row["genres_list"] else "unclassified genre"
        if row["tags_list"]:
            top_tags = ", ".join(row["tags_list"][:6])
            return (
                f"{row['clean_title']} {year_part}is a {genres_part} feature in the MovieLens catalog. "
                f"Community-contributed descriptors highlight themes such as {top_tags}."
            )
        return f"{row['clean_title']} {year_part}is categorized under {genres_part} in the MovieLens catalog."

    movies_df["overview"] = movies_df.apply(_build_overview, axis=1)

    # Collect sorted list of all genres with counts
    genre_counts: dict[str, int] = {}
    for glist in movies_df["genres_list"]:
        for g in glist:
            genre_counts[g] = genre_counts.get(g, 0) + 1
    all_genres = [{"name": g, "count": genre_counts[g]} for g in sorted(genre_counts.keys())]

    movies_df = movies_df.reset_index(drop=True)

    return {
        "movies_df": movies_df,
        "all_genres": all_genres,
        "is_fallback": is_fallback,
        "dataset_source": "Demonstration Fallback Dataset (offline mode)"
        if is_fallback
        else "MovieLens Latest Small (GroupLens)",
        "total_movies": int(len(movies_df)),
        "total_dataset_ratings": total_dataset_ratings,
        "total_dataset_tags": total_dataset_tags,
    }
