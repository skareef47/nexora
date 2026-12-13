/**
 * Vercel serverless version of the Nexora Gemini proxy.
 * Deploy: set GEMINI_API_KEY in Vercel project env vars (never VITE_*), then
 * point the frontend build at this endpoint with VITE_GEMINI_PROXY_URL=/api/gemini.
 * The shared logic lives in ./server.mjs — this wrapper only adapts req/res.
 */
import { handleAnalyze } from './server.mjs';

export default function handler(req, res) {
  return handleAnalyze(req, res);
}
