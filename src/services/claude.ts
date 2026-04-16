import Anthropic from '@anthropic-ai/sdk';

const getClient = (() => {
  let client: Anthropic | null = null;
  return () => {
    if (!client) {
      client = new Anthropic({
        apiKey: process.env.EXPO_PUBLIC_CLAUDE_API_KEY || '',
      });
    }
    return client;
  };
})();

interface GenerateAIContentInput {
  systemPrompt: string;
  userMessage: string;
  maxTokens?: number;
}

export async function generateAIContent(input: GenerateAIContentInput): Promise<string> {
  const client = getClient();
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: input.maxTokens || 2048,
    system: input.systemPrompt,
    messages: [{ role: 'user', content: input.userMessage }],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text content in AI response');
  }
  return textBlock.text;
}
