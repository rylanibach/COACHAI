import { useState, useCallback } from 'react';
import { generateAIContent } from '../services/claude';
import {
  buildSessionNotesPrompt,
  buildFollowUpEmailPrompt,
  buildClientInsightsPrompt,
  buildContentGeneratorPrompt,
} from '../utils/prompts';

export function useAI() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (promptFn: () => { systemPrompt: string; userMessage: string }) => {
    setLoading(true);
    setError(null);
    try {
      const { systemPrompt, userMessage } = promptFn();
      const result = await generateAIContent({ systemPrompt, userMessage });
      return result;
    } catch (err: any) {
      setError(err.message || 'AI generation failed');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const generateSessionNotes = useCallback(
    (input: Parameters<typeof buildSessionNotesPrompt>[0]) =>
      generate(() => buildSessionNotesPrompt(input)),
    [generate]
  );

  const generateFollowUpEmail = useCallback(
    (input: Parameters<typeof buildFollowUpEmailPrompt>[0]) =>
      generate(() => buildFollowUpEmailPrompt(input)),
    [generate]
  );

  const generateClientInsights = useCallback(
    (input: Parameters<typeof buildClientInsightsPrompt>[0]) =>
      generate(() => buildClientInsightsPrompt(input)),
    [generate]
  );

  const generateContent = useCallback(
    (input: Parameters<typeof buildContentGeneratorPrompt>[0]) =>
      generate(() => buildContentGeneratorPrompt(input)),
    [generate]
  );

  return {
    loading,
    error,
    generateSessionNotes,
    generateFollowUpEmail,
    generateClientInsights,
    generateContent,
  };
}
