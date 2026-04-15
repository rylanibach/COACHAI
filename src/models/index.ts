export type ClientStatus = 'active' | 'paused' | 'completed' | 'archived';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';
export type SessionMood = 'positive' | 'neutral' | 'challenging' | null;
export type CoachingFramework = 'grow' | 'wheel-of-life' | 'smart-goals' | 'values-clarification';
export type ContentType = 'homework' | 'action-plan' | 'worksheet';

export interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  subscriptionTier: 'free' | 'pro' | 'premium';
  createdAt: Date;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  photo: string | null;
  goals: string;
  tags: string[];
  coachingType: string;
  status: ClientStatus;
  startDate: Date;
  notes: string;
  createdAt: Date;
}

export interface Session {
  id: string;
  clientId: string;
  date: Date;
  duration: number; // minutes
  location: string;
  rawNotes: string;
  aiNotes: string | null;
  actionItems: string[];
  followUpEmail: string | null;
  mood: SessionMood;
  createdAt: Date;
}

export interface Invoice {
  id: string;
  clientId: string;
  amount: number;
  description: string;
  status: InvoiceStatus;
  dueDate: Date;
  pdfURL: string | null;
  createdAt: Date;
}

export interface Insight {
  id: string;
  clientId: string;
  generatedAt: Date;
  themes: string[];
  progressSummary: string;
  concerns: string[];
  suggestedTopics: string[];
  reportPDF: string | null;
}

export interface GeneratedContent {
  id: string;
  clientId: string;
  type: ContentType;
  framework: CoachingFramework | null;
  content: string;
  createdAt: Date;
}
