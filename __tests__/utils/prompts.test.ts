import {
  buildSessionNotesPrompt,
  buildFollowUpEmailPrompt,
  buildClientInsightsPrompt,
  buildContentGeneratorPrompt,
} from '../../src/utils/prompts';

describe('prompts', () => {
  describe('buildSessionNotesPrompt', () => {
    it('should include the raw notes in the user message', () => {
      const result = buildSessionNotesPrompt({
        rawNotes: 'Discussed career change',
        clientName: 'Alice',
        clientGoals: 'Career transition',
        sessionDuration: 60,
        mood: 'positive',
      });
      expect(result.userMessage).toContain('Discussed career change');
      expect(result.systemPrompt).toContain('coaching session notes');
    });
  });

  describe('buildFollowUpEmailPrompt', () => {
    it('should include session notes and client name', () => {
      const result = buildFollowUpEmailPrompt({
        sessionNotes: 'Key points discussed',
        actionItems: ['Review chapter 3'],
        clientName: 'Alice',
        tone: 'warm',
      });
      expect(result.userMessage).toContain('Alice');
      expect(result.userMessage).toContain('Key points discussed');
    });
  });

  describe('buildClientInsightsPrompt', () => {
    it('should include session history', () => {
      const result = buildClientInsightsPrompt({
        clientName: 'Alice',
        clientGoals: 'Leadership',
        sessions: [
          { date: '2026-01-01', notes: 'First session', actionItems: ['task 1'], mood: 'positive' },
          { date: '2026-01-15', notes: 'Follow up', actionItems: ['task 2'], mood: 'neutral' },
        ],
      });
      expect(result.userMessage).toContain('First session');
      expect(result.userMessage).toContain('Follow up');
    });
  });

  describe('buildContentGeneratorPrompt', () => {
    it('should include framework and client context', () => {
      const result = buildContentGeneratorPrompt({
        contentType: 'worksheet',
        framework: 'grow',
        clientName: 'Alice',
        clientGoals: 'Leadership growth',
        recentSessionNotes: 'Discussed delegation challenges',
      });
      expect(result.userMessage).toContain('GROW');
      expect(result.userMessage).toContain('Alice');
    });
  });
});
