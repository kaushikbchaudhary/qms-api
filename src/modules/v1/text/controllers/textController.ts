import { Request, Response } from 'express';
import { buildSuggestion, normalizeInput } from '../services/grammarService';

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
  const cleaned = normalizeInput(incoming).slice(0, MAX_TEXT_LENGTH);

  if (!cleaned || cleaned.length < 5) {
    return res.json({ suggested: cleaned, error: false });
  }

  try {
    const suggested = await buildSuggestion(cleaned);
    return res.json({ suggested, error: false });
  } catch (error) {
    return res.status(200).json({ suggested: null, error: true });
  }
};
