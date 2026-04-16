interface SessionNotesInput {
  rawNotes: string;
  clientName: string;
  clientGoals: string;
  sessionDuration: number;
  mood: string | null;
}

interface FollowUpEmailInput {
  sessionNotes: string;
  actionItems: string[];
  clientName: string;
  tone: 'professional' | 'warm' | 'casual';
}

interface ClientInsightsInput {
  clientName: string;
  clientGoals: string;
  sessions: Array<{
    date: string;
    notes: string;
    actionItems: string[];
    mood: string | null;
  }>;
}

interface ContentGeneratorInput {
  contentType: 'homework' | 'action-plan' | 'worksheet';
  framework: string | null;
  clientName: string;
  clientGoals: string;
  recentSessionNotes: string;
}

interface PromptResult {
  systemPrompt: string;
  userMessage: string;
}

const FRAMEWORK_NAMES: Record<string, string> = {
  'grow': 'GROW (Goal, Reality, Options, Will)',
  'wheel-of-life': 'Wheel of Life',
  'smart-goals': 'SMART Goals',
  'values-clarification': 'Values Clarification',
};

export function buildSessionNotesPrompt(input: SessionNotesInput): PromptResult {
  return {
    systemPrompt: `You are an expert coaching assistant that transforms raw coaching session notes into structured, professional documentation. Output clean, actionable coaching session notes in the following format:

## Session Summary
(2-3 sentence overview)

## Key Discussion Points
(Bulleted list of main topics)

## Client Goals & Blockers
(What the client wants to achieve and what's in their way)

## Action Items
(Numbered list with suggested deadlines)

## Follow-Up Topics
(Topics to revisit next session)

## Session Energy
(Brief assessment based on mood and notes)

Be concise, professional, and focused on actionable insights.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}
Duration: ${input.sessionDuration} minutes
Mood: ${input.mood || 'not recorded'}

Raw session notes:
${input.rawNotes}`,
  };
}

export function buildFollowUpEmailPrompt(input: FollowUpEmailInput): PromptResult {
  const toneGuide = {
    professional: 'Professional and polished tone. Use formal language.',
    warm: 'Warm and encouraging tone. Be personable but professional.',
    casual: 'Casual and friendly tone. Be conversational and approachable.',
  };

  return {
    systemPrompt: `You are a coaching assistant that drafts follow-up emails after coaching sessions. ${toneGuide[input.tone]}

Structure the email as:
1. Warm greeting referencing the session
2. Brief summary of what was discussed
3. Action items with clear next steps
4. Encouragement and accountability nudge
5. Next session reminder placeholder

Keep the email concise (150-250 words). Do not include a subject line.`,
    userMessage: `Client name: ${input.clientName}

Session notes:
${input.sessionNotes}

Action items:
${input.actionItems.map((item, i) => `${i + 1}. ${item}`).join('\n')}`,
  };
}

export function buildClientInsightsPrompt(input: ClientInsightsInput): PromptResult {
  const sessionHistory = input.sessions
    .map((s) => `Date: ${s.date}\nNotes: ${s.notes}\nAction Items: ${s.actionItems.join(', ')}\nMood: ${s.mood || 'N/A'}`)
    .join('\n---\n');

  return {
    systemPrompt: `You are an expert coaching analyst. Analyze the session history for a coaching client and provide structured insights. Output in this format:

## Recurring Themes
(Patterns that appear across multiple sessions)

## Progress Assessment
(Where the client is improving, plateauing, or regressing)

## Areas of Concern
(Issues to monitor or address proactively)

## Suggested Topics for Next Session
(Based on patterns and progress)

## Overall Summary
(2-3 sentence assessment)

Be analytical and evidence-based. Reference specific sessions where relevant.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}

Session History (${input.sessions.length} sessions):
${sessionHistory}`,
  };
}

export function buildContentGeneratorPrompt(input: ContentGeneratorInput): PromptResult {
  const frameworkName = input.framework ? (FRAMEWORK_NAMES[input.framework] || input.framework) : 'general coaching';
  const typeInstructions: Record<string, string> = {
    'homework': 'Create a personalized homework assignment with 3-5 specific tasks.',
    'action-plan': 'Create a step-by-step action plan with timelines and milestones.',
    'worksheet': `Create an interactive worksheet based on the ${frameworkName} framework with prompts and spaces for reflection.`,
  };

  return {
    systemPrompt: `You are a coaching content creator. ${typeInstructions[input.contentType]}

The content should be:
- Personalized to the client's goals and recent session context
- Actionable and specific (not generic)
- Appropriately challenging but achievable
- Formatted cleanly with headers, bullets, and numbered lists

Output the content ready to share with the client.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}
Framework: ${frameworkName}
Content type: ${input.contentType}

Recent session context:
${input.recentSessionNotes}`,
  };
}
