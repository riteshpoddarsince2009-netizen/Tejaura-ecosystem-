import type { PolicyActor } from '../../core/policy/index.ts';

export const CONTEXT_SCOPES = [
  'owner',
  'company',
  'business',
  'project',
  'conversation',
  'mission',
  'task',
  'research',
  'agent',
  'decision',
  'lesson',
] as const;

export type ContextScope = (typeof CONTEXT_SCOPES)[number];

export const CONTEXT_SENSITIVITIES = [
  'public',
  'internal',
  'confidential',
  'restricted',
] as const;

export type ContextSensitivity = (typeof CONTEXT_SENSITIVITIES)[number];

export interface ContextEntryRecord {
  entry_id: string;
  owner_id: string;
  scope: ContextScope;
  project_id: string | null;
  mission_id: string | null;
  conversation_id: string | null;
  agent_id: string | null;
  title: string;
  content: string;
  tags: string[];
  sensitivity: ContextSensitivity;
  source: string;
  confidence: number;
  expires_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ContextWriteInput {
  scope: ContextScope;
  title: string;
  content: string;
  tags?: string[];
  project_id?: string | null;
  mission_id?: string | null;
  conversation_id?: string | null;
  agent_id?: string | null;
  sensitivity?: ContextSensitivity;
  source?: string;
  confidence?: number;
  expires_at?: string | null;
}

export interface ContextUpdateInput {
  entry_id: string;
  expected_version?: number;
  title?: string;
  content?: string;
  tags?: string[];
  sensitivity?: ContextSensitivity;
  confidence?: number;
  expires_at?: string | null;
}

export interface ContextRetrievalOptions {
  query: string;
  project_id?: string | null;
  mission_id?: string | null;
  conversation_id?: string | null;
  agent_id?: string | null;
  scopes?: ContextScope[];
  limit?: number;
  max_chars?: number;
  include_restricted?: boolean;
}

export interface ContextSelection {
  entries: ContextEntryRecord[];
  total_chars: number;
  truncated: boolean;
  excluded: Array<{ entry_id: string; reason: string }>;
}

export interface ContextServiceContext {
  actor: PolicyActor;
  owner_id: string;
  correlation_id: string;
}
