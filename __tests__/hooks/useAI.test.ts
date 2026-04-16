import { renderHook, act } from '@testing-library/react-native';

jest.mock('../../src/services/claude', () => ({
  generateAIContent: jest.fn(() => Promise.resolve('## AI Generated Content\nTest output')),
}));
jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1', subscriptionTier: 'pro' } }),
}));

import { useAI } from '../../src/hooks/useAI';
import { generateAIContent } from '../../src/services/claude';

describe('useAI', () => {
  it('should expose generateSessionNotes function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateSessionNotes).toBe('function');
  });

  it('should expose generateFollowUpEmail function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateFollowUpEmail).toBe('function');
  });

  it('should expose generateClientInsights function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateClientInsights).toBe('function');
  });

  it('should expose generateContent function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateContent).toBe('function');
  });

  it('should track loading state during generation', async () => {
    const { result } = renderHook(() => useAI());
    expect(result.current.loading).toBe(false);

    await act(async () => {
      await result.current.generateSessionNotes({
        rawNotes: 'test',
        clientName: 'Alice',
        clientGoals: 'Goals',
        sessionDuration: 60,
        mood: 'positive',
      });
    });

    expect(generateAIContent).toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });
});
