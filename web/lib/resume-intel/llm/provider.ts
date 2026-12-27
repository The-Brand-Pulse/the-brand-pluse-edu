import type { AiBullet, AiProject, AiSkill } from '../merge';
import type { Criterion } from '../types';

export type NumberedLine = { n: number; text: string };
export type AiDetails = { name: string | null; summary: string | null };
export type AiJob = { required: string[]; preferred: string[] };
/** Numbers for the log. No resume text, no prompt and no answer. */
export type AiLog = { task: string; model: string; prompts: string; ms: number; attempts: number; inputTokens: number | null; outputTokens: number | null; outcome: 'ok' | AiErrorCode };
export type AiErrorCode = 'offline' | 'model_missing' | 'timeout' | 'bad_output' | 'failed';
export class AiError extends Error { constructor(public code: AiErrorCode, message: string) { super(message); this.name = 'AiError'; } }

export type Health = { ok: boolean; code: 'ready' | 'off' | AiErrorCode; model: string | null; message: string };

/** Anything that can read a resume for us. Scoring and pages only know this shape, so a new provider changes one file. */
export interface LLMProvider {
  readonly model: string;
  readonly prompts: string;
  healthCheck(): Promise<Health>;
  analyzeResume(lines: NumberedLine[]): Promise<AiDetails>;
  analyzeJobDescription(text: string): Promise<AiJob>;
  extractSkills(lines: NumberedLine[]): Promise<AiSkill[]>;
  evaluateProjects(title: string, lines: NumberedLine[]): Promise<Partial<Record<Criterion, AiProject[Criterion]>>>;
  generateRecommendations(lines: (NumberedLine & { from: string })[]): Promise<AiBullet[]>;
}
