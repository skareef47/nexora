/**
 * Vercel serverless entry points.
 * Routing: vercel.json rewrites /api/damage → here with mode handled by
 * handleAnalyze (body.mode), and /api/sync → handleSync below.
 * Deploy: set GEMINI_API_KEY in Vercel project env vars (never VITE_*).
 */
import { handleAnalyze, handleSync } from './server.mjs';

export default function handler(req, res) {
  const url = req.url || '';
  if (url.includes('/sync')) return handleSync(req, res);
  return handleAnalyze(req, res);
}
