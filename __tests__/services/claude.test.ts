const mockCreate = jest.fn(() =>
  Promise.resolve({
    content: [{ type: 'text', text: '## Session Summary\nGreat session.' }],
  })
);

jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
});

import { generateAIContent } from '../../src/services/claude';

describe('Claude Service', () => {
  beforeEach(() => {
    mockCreate.mockClear();
  });

  it('should call the Claude API with system prompt and user message', async () => {
    const result = await generateAIContent({
      systemPrompt: 'You are a coach assistant.',
      userMessage: 'Session notes here.',
    });

    expect(mockCreate).toHaveBeenCalledWith({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: 'You are a coach assistant.',
      messages: [{ role: 'user', content: 'Session notes here.' }],
    });
    expect(result).toBe('## Session Summary\nGreat session.');
  });

  it('should throw on API error', async () => {
    mockCreate.mockRejectedValueOnce(new Error('API Error'));
    await expect(
      generateAIContent({ systemPrompt: 'test', userMessage: 'test' })
    ).rejects.toThrow('API Error');
  });
});
