import { Request, Response } from 'express';
import { buildContextSuggestions } from '../services/contextSuggestionService';

export const suggestContext = async (req: Request, res: Response) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';

  try {
    const result = await buildContextSuggestions(text);
    res.json({
      serialMatch: result.serialMatch,
      similarIssues: result.similarIssues,
      recommendedActions: result.recommendedActions,
      error: false,
    });
  } catch (error) {
    res.status(200).json({
      serialMatch: null,
      similarIssues: [],
      recommendedActions: [],
      error: true,
    });
  }
};
