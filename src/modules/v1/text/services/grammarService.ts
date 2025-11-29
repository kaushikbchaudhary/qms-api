import axios from 'axios';
import config from '../../../../utils/config';

type LanguageToolMatch = {
  offset: number;
  length: number;
  replacements?: { value: string }[];
};

type LanguageToolResponse = {
  matches?: LanguageToolMatch[];
  language?: {
    detectedLanguage?: {
      code?: string;
    };
    code?: string;
  };
};

const englishLanguageCodes = new Set(['en', 'en-US', 'en-GB', 'en-CA', 'en-AU']);

export const normalizeInput = (text: string) => text.replace(/\s+/g, ' ').trim();

const isLikelyEnglish = (text: string) => {
  const letters = (text.match(/[A-Za-z]/g) ?? []).length;
  const nonAscii = (text.match(/[^\x00-\x7F]/g) ?? []).length;
  if (letters < 4) return false;

  const commonEnglishTokens = ['the', 'and', 'for', 'with', 'this', 'that', 'was', 'were', 'are', 'is', 'please'];
  const tokens = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const englishHits = tokens.filter((token) => commonEnglishTokens.includes(token)).length;

  return englishHits > 0 || letters > nonAscii * 2;
};

const applyReplacements = (text: string, matches: LanguageToolMatch[]) => {
  const replacements = matches
    .map((match) => ({
      offset: match.offset,
      length: match.length,
      value: match.replacements?.[0]?.value ?? '',
    }))
    .filter((item) => item.value)
    .sort((a, b) => a.offset - b.offset);

  if (!replacements.length) return text;

  let cursor = 0;
  let result = '';

  for (const replacement of replacements) {
    result += text.slice(cursor, replacement.offset);
    result += replacement.value;
    cursor = replacement.offset + replacement.length;
  }

  result += text.slice(cursor);
  return result;
};

const buildVariantsFromMatches = (text: string, matches: LanguageToolMatch[], limit: number) => {
  if (!matches.length) return [];

  const primary = applyReplacements(text, matches);

  const topReplacements = (matches[0].replacements ?? [])
    .map((item) => item.value)
    .filter(Boolean)
    .slice(0, Math.max(1, limit));

  const variants = topReplacements.map((replacementValue) => {
    const adjusted = matches.map((match, index) => {
      const chosen = index === 0 ? replacementValue : match.replacements?.[0]?.value ?? '';
      return chosen ? { ...match, replacements: [{ value: chosen }] } : match;
    });
    return applyReplacements(text, adjusted);
  });

  return [primary, ...variants];
};

const suggestWithLanguageTool = async (text: string, limit: number) => {
  const url = config.integrations.grammar.languageToolUrl;
  const payload = new URLSearchParams({
    text,
    language: 'en-US',
    enabledOnly: 'false',
  });

  const response = await axios.post<LanguageToolResponse>(url, payload.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 5000,
  });

  const detected = response.data.language?.detectedLanguage?.code ?? response.data.language?.code;
  if (detected && !englishLanguageCodes.has(detected)) {
    return [text];
  }

  const matches = response.data.matches ?? [];
  const variants = buildVariantsFromMatches(text, matches, limit);
  return variants.length ? variants : [text];
};

const suggestWithOllama = async (text: string) => {
  const baseUrl = config.integrations.grammar.ollama.baseUrl.replace(/\/+$/, '');
  const model = config.integrations.grammar.ollama.model;

  const prompt = [
    'You are a grammar and spelling corrector.',
    'Return only the corrected English text.',
    'If the provided text is not English, return it unchanged.',
    `Text: """${text}"""`,
  ].join('\n');

  const response = await axios.post(
    `${baseUrl}/api/generate`,
    {
      model,
      prompt,
      stream: false,
      options: { temperature: 0.1 },
    },
    { timeout: 8000 },
  );

  const suggestion = typeof response.data?.response === 'string' ? response.data.response.trim() : '';
  return suggestion ? [suggestion] : [text];
};

export const buildSuggestions = async (rawText: string, limit = 3) => {
  const normalized = normalizeInput(rawText);
  if (normalized.length < 5) return [normalized];
  if (!isLikelyEnglish(normalized)) return [normalized];

  const provider = config.integrations.grammar.provider === 'ollama' ? 'ollama' : 'languagetool';

  if (provider === 'ollama') {
    return suggestWithOllama(normalized);
  }

  const limitSafe = Number.isFinite(limit) && limit > 0 ? Math.min(Math.floor(limit), 5) : 3;
  return suggestWithLanguageTool(normalized, limitSafe);
};
