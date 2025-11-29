import { Request, Response } from 'express';
import { buildSuggestions, normalizeInput } from '../services/grammarService';

const requestDebounceMs = 400;
const lastRequestByIp = new Map<string, number>();
const MAX_TEXT_LENGTH = 5000;

export const correctText = async (req: Request, res: Response) => {
  const requester = req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown';
  const now = Date.now();
  const lastRequest = lastRequestByIp.get(requester) ?? 0;

  if (now - lastRequest < requestDebounceMs) {
    return res.status(429).json({ suggested: null, error: true });
  }

  lastRequestByIp.set(requester, now);
  setTimeout(() => lastRequestByIp.delete(requester), requestDebounceMs * 4);

  const incoming = typeof req.body?.text === 'string' ? req.body.text : '';
  const limitFromBody = typeof req.body?.limit === 'number' ? req.body.limit : undefined;
  const cleaned = normalizeInput(incoming).slice(0, MAX_TEXT_LENGTH);

  if (!cleaned || cleaned.length < 5) {
    return res.json({ suggested: cleaned, suggestions: [cleaned], error: false });
  }

  try {
    const suggestions = await buildSuggestions(cleaned, limitFromBody);
    const uniqueSuggestions = Array.from(new Set(suggestions.filter(Boolean)));
    const suggested = uniqueSuggestions[0] ?? cleaned;
    return res.json({ suggested, suggestions: uniqueSuggestions, error: false });
  } catch (error) {
    return res.status(200).json({ suggested: null, suggestions: [], error: true });
  }
};
