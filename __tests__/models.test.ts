import type {
  User,
  Client,
  Session,
  Invoice,
  Insight,
  GeneratedContent,
  ClientStatus,
  CoachingFramework,
} from '../src/models';

describe('Models', () => {
  it('should define a valid User type', () => {
    const user: User = {
      id: '1',
      email: 'coach@example.com',
      displayName: 'Jane Coach',
      photoURL: null,
      role: 'coach',
      subscriptionTier: 'free',
      createdAt: new Date(),
    };
    expect(user.email).toBe('coach@example.com');
  });

  it('should define a valid Client type', () => {
    const client: Client = {
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      phone: '555-0100',
      photo: null,
      goals: 'Improve leadership skills',
      tags: ['executive', 'active'],
      coachingType: 'Executive Coaching',
      status: 'active',
      startDate: new Date(),
      notes: '',
      createdAt: new Date(),
    };
    expect(client.name).toBe('John Doe');
  });

  it('should define a valid Session type', () => {
    const session: Session = {
      id: '1',
      clientId: 'c1',
      date: new Date(),
      duration: 60,
      location: 'Zoom',
      rawNotes: 'Discussed goals',
      aiNotes: null,
      actionItems: ['Review chapter 3'],
      followUpEmail: null,
      mood: 'positive',
      createdAt: new Date(),
    };
    expect(session.duration).toBe(60);
  });

  it('should define a valid Invoice type', () => {
    const invoice: Invoice = {
      id: '1',
      coachId: 'coach1',
      clientId: 'c1',
      coachName: 'Jane Coach',
      clientName: 'John Client',
      amount: 15000,
      description: 'Coaching session - 1hr',
      status: 'sent',
      createdAt: new Date(),
    };
    expect(invoice.amount).toBe(15000);
  });

  it('should define a valid Insight type', () => {
    const insight: Insight = {
      id: '1',
      clientId: 'c1',
      generatedAt: new Date(),
      themes: ['leadership', 'delegation'],
      progressSummary: 'Good progress',
      concerns: [],
      suggestedTopics: ['time management'],
      reportPDF: null,
    };
    expect(insight.themes).toHaveLength(2);
  });

  it('should define a valid GeneratedContent type', () => {
    const content: GeneratedContent = {
      id: '1',
      clientId: 'c1',
      type: 'worksheet',
      framework: 'grow',
      content: 'Worksheet content here',
      createdAt: new Date(),
    };
    expect(content.type).toBe('worksheet');
  });
});
