import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Cpu,
  Database,
  Layers,
  Rocket,
  Scale,
  Sparkles,
} from 'lucide-react';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Data Ingestion & Cleaning',
    desc: 'Load MovieLens movies.csv, ratings.csv, and tags.csv. Clean missing values, extract release years, and compute Bayesian weighted ratings.',
  },
  {
    step: '02',
    title: 'Feature Engineering',
    desc: 'Combine cleaned titles, normalized genres (3x weighted), and community tags (2x weighted) into a unified textual metadata representation.',
  },
  {
    step: '03',
    title: 'TF-IDF Vectorization',
    desc: 'Convert each movie document into a sparse numerical feature vector using Scikit-learn TfidfVectorizer (1–2 n-grams, sublinear TF, English stop words removed).',
  },
  {
    step: '04',
    title: 'Cosine Similarity Matrix',
    desc: 'Measure angular proximity between L2-normalized TF-IDF vectors via dot product / Cosine Similarity in [0, 1].',
  },
  {
    step: '05',
    title: 'User Profile Modeling',
    desc: 'Aggregate the user’s SQLite star ratings (centered at 2.5★) and favourite genres into a personalized TF-IDF user vector.',
  },
  {
    step: '06',
    title: 'Explainable Top-N Ranking',
    desc: 'Return the top 10 similar or personalized movies along with match percentages and overlapping genre/theme explanations.',
  },
];

export default function AboutPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      {/* Hero Intro */}
      <header className="space-y-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30">
          <BookOpen className="w-3.5 h-3.5" />
          Academic & Technical Architecture
        </span>
        <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
          How CineMatch Works Under the Hood
        </h1>
        <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
          CineMatch is an end-to-end Machine Learning application demonstrating Content-Based Filtering
          with TF-IDF Vectorization and Cosine Similarity on the official MovieLens dataset.
        </p>
      </header>

      {/* Core Concepts Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ConceptCard
          icon={Sparkles}
          title="What is a Movie Recommendation System?"
          body="A recommendation system is an information filtering engine that predicts user preferences and surfaces relevant items from large catalogs. In streaming platforms, it reduces choice overload by matching film attributes and historical user interactions."
        />
        <ConceptCard
          icon={Cpu}
          title="What is Machine Learning Here?"
          body="Rather than hardcoding manual rules or static 'if-else' lists, CineMatch learns numerical vector representations directly from unstructured text metadata (titles, genres, and community tags) and computes mathematical similarity across 9,700+ films."
        />
        <ConceptCard
          icon={Layers}
          title="What is Content-Based Filtering?"
          body="Content-Based Filtering recommends items similar to those a user likes or is currently viewing, based purely on item attributes (genres, keywords, tags). Unlike pure Collaborative Filtering, it works immediately for niche or newly added items as long as metadata exists."
        />
        <ConceptCard
          icon={Database}
          title="What is TF-IDF?"
          body="Term Frequency–Inverse Document Frequency (TF-IDF) weights words by how important they are to a specific movie relative to the entire catalog. Common words get lower weight, while distinctive tags like 'time-travel', 'black hole', or 'cyberpunk' receive high discriminative weight."
          formula="TF-IDF(t, d) = TF(t, d) × log( N / DF(t) )"
        />
      </section>

      {/* Cosine Similarity Highlight */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 border border-purple-500/25 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
            <Scale className="w-5 h-5 text-purple-400" />
          </div>
          <h2 className="font-display text-2xl font-bold text-white">Cosine Similarity</h2>
        </div>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Once each movie is represented as a high-dimensional TF-IDF vector, CineMatch measures the cosine
          of the angle between two vectors. A score of <strong className="text-white">1.0</strong> means
          identical feature orientation, while <strong className="text-white">0.0</strong> means completely
          disjoint terms. Because TF-IDF vectors are L2-normalized, Cosine Similarity is unaffected by
          metadata length differences.
        </p>
        <div className="p-4 rounded-xl bg-black/50 border border-white/10 font-mono text-xs sm:text-sm text-purple-300 overflow-x-auto">
          cosine_similarity(A, B) = (A · B) / (||A|| × ||B||)
        </div>
      </section>

      {/* 6-Step Recommendation Workflow */}
      <section className="space-y-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Complete Recommendation Workflow
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            From raw MovieLens CSVs to real-time personalized recommendations
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {WORKFLOW_STEPS.map((item) => (
            <div
              key={item.step}
              className="glass-panel rounded-2xl p-6 space-y-3 hover:border-purple-500/40 transition"
            >
              <span className="inline-block font-display text-xs font-extrabold px-2.5 py-1 rounded-lg bg-gradient-to-r from-red-600/30 to-purple-600/30 text-purple-200 border border-purple-400/30">
                STEP {item.step}
              </span>
              <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Advantages, Limitations, Future Scope */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            Advantages
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>• Transparent and explainable recommendations (shared genres & tags).</li>
            <li>• No cold-start problem for new movies with metadata.</li>
            <li>• Fast sparse matrix dot-product inference (&lt;10 ms per query).</li>
            <li>• Respects individual user taste via weighted TF-IDF user profiles.</li>
          </ul>
        </div>

        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-amber-300 flex items-center gap-2">
            <Scale className="w-5 h-5" />
            Limitations
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>• Limited by metadata richness (movies with fewer tags rely mainly on genres).</li>
            <li>• Can create a "filter bubble" if users only rate one narrow genre.</li>
            <li>• Does not directly capture latent crowd behavior without collaborative signals.</li>
          </ul>
        </div>

        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-purple-300 flex items-center gap-2">
            <Rocket className="w-5 h-5" />
            Future Scope
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>• Hybrid engine combining TF-IDF with Collaborative Filtering (SVD / Matrix Factorization).</li>
            <li>• Dense semantic embeddings using Sentence-Transformers on full plot synopses.</li>
            <li>• Diversity & serendipity re-ranking (MMR) to prevent filter bubbles.</li>
          </ul>
        </div>
      </section>

      <div className="flex flex-wrap gap-4 pt-2">
        <Link
          to="/movie/109487"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 text-white font-semibold shadow-glow"
        >
          Test Algorithm on Interstellar <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          to="/personalized"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold"
        >
          Configure Your User Profile
        </Link>
      </div>
    </div>
  );
}

function ConceptCard({ icon: Icon, title, body, formula }) {
  return (
    <div className="glass-panel rounded-3xl p-6 space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/25 flex items-center justify-center">
          <Icon className="w-5 h-5 text-purple-400" />
        </div>
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
      </div>
      <p className="text-sm text-slate-300 leading-relaxed">{body}</p>
      {formula && (
        <div className="p-3 rounded-xl bg-black/50 border border-white/10 font-mono text-xs text-purple-300">
          {formula}
        </div>
      )}
    </div>
  );
}
