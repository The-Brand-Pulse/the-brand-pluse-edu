import { z } from 'zod';

/** Change this when the rules in extract, evidence or projects change, so old reports show which rules made them. */
export const RULES_VERSION = 'rules-1.0.0';

export const confidence = z.enum(['high', 'medium', 'low']);
export const method = z.enum(['rules', 'ai']);
export const evidenceKind = z.enum(['DEMONSTRATED', 'EXPLICIT', 'INFERRED', 'UNVERIFIED']);
export type Confidence = z.infer<typeof confidence>;
export type EvidenceKind = z.infer<typeof evidenceKind>;

/** Where a value was read. `line` counts from 1 in the extracted text. */
export type Source = { line: number; excerpt: string };
/** `value` is null when the resume does not say. We never check a claim outside the resume, so the best status is "stated". */
export type Field<T> = { value: T | null; source: Source | null; confidence: Confidence | null; method: z.infer<typeof method>; verification: 'stated_in_resume' | 'not_found' };

export type SectionName = 'header' | 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications' | 'achievements' | 'publications' | 'activities' | 'other';
export type Line = { n: number; text: string; bullet: boolean };
export type Section = { name: SectionName; heading: string | null; lines: Line[] };

export type Education = { degree: string; level: EducationLevel | null; institution: string | null; year: number | null; source: Source };
export type EducationLevel = 'school' | 'diploma' | 'bachelor' | 'master' | 'doctorate';
export type Entry = { title: string; lines: Line[]; text: string; source: Source };
export type Experience = Entry & { internship: boolean; from: string | null; to: string | null; months: number | null };
export type Project = Entry & { id: string };

export type Profile = {
  name: Field<string>; email: Field<string>; phone: Field<string>; summary: Field<string>; links: Field<string[]>;
  education: Education[]; experience: Experience[]; projects: Project[];
  certifications: Source[]; achievements: Source[]; publications: Source[]; activities: Source[];
  experienceMonths: number | null; sections: SectionName[];
};

export type SkillEvidence = {
  id: string; name: string; category: string; kind: EvidenceKind; confidence: Confidence; method: z.infer<typeof method>;
  /** Copied from the resume. An inferred skill shows the text that led to it. */
  excerpts: Source[]; usedIn: { type: 'project' | 'experience' | 'achievement'; title: string }[]; explanation: string;
};

export const projectCriteria = {
  problem: 'Problem definition', complexity: 'Technical complexity', stack: 'Technical stack', implementation: 'Implementation evidence', contribution: 'Your contribution',
  applicability: 'Practical use', evaluation: 'How it was evaluated', results: 'Measurable results', deployment: 'Deployment or production readiness',
} as const;
export type Criterion = keyof typeof projectCriteria;
export const rating = z.enum(['clear', 'partial', 'missing']);
export type Rating = z.infer<typeof rating>;
export type ProjectReview = {
  id: string; title: string; source: Source; skills: string[]; quality: number; level: 'strong' | 'developing' | 'weak'; relevance: number | null; relevantSkills: string[];
  criteria: Record<Criterion, { rating: Rating; excerpt: string | null; method: z.infer<typeof method> }>;
};

export type Quality = { status: 'good' | 'partial' | 'poor'; words: number; pages: number | null; warnings: string[] };

const label = z.string().trim().min(1).max(80);
export const requirement = z.object({
  /** Any one of these skills meets the requirement: "Power BI or Tableau" has two. */
  skills: z.array(z.string().trim().min(1).max(90)).min(1).max(6), label, source: z.string().max(300).nullable().default(null),
});
export type Requirement = z.infer<typeof requirement>;
export const educationLevels = ['school', 'diploma', 'bachelor', 'master', 'doctorate'] as const;
export const seniorities = ['intern', 'entry', 'mid', 'senior', 'lead'] as const;
export const jobRequirements = z.object({
  required: z.array(requirement).max(40), preferred: z.array(requirement).max(40),
  minYears: z.number().min(0).max(40).nullable(), education: z.enum(educationLevels).nullable(), fields: z.array(label).max(10),
  certifications: z.array(label).max(10), responsibilities: z.array(z.string().trim().min(1).max(400)).max(30), domains: z.array(label).max(10),
});
export type JobRequirements = z.infer<typeof jobRequirements>;
export const jobInput = z.object({
  title: z.string().trim().min(2).max(120), seniority: z.enum(seniorities).nullable(), description: z.string().trim().max(20_000), requirements: jobRequirements, shared: z.boolean().default(false),
});
export type JobInput = z.infer<typeof jobInput>;

export type MatchState = 'demonstrated' | 'listed' | 'unverified' | 'inferred' | 'related' | 'absent';
export type Match = { requirement: Requirement; state: MatchState; skill: string | null; evidence: SkillEvidence | null; related: string[]; note: string };

export type Dimension = 'required' | 'projects' | 'experience' | 'preferred' | 'education' | 'quality';
export type DimensionScore = {
  key: Dimension; label: string; score: number | null; weight: number;
  /** The share this part really had, after parts without data were left out. */
  effectiveWeight: number; method: string; explanation: string; evidence: string[];
};
export type Scores = { version: string; overall: number | null; technical: number | null; assessedWeight: number; dimensions: DimensionScore[] };

export type Check = { ok: boolean; title: string; help: string };
export type Recommendation = { key: string; area: 'skills' | 'projects' | 'bullets' | 'readability' | 'content'; priority: 'high' | 'medium' | 'low'; title: string; detail: string; original: string | null; suggestion: string | null; learn: string | null; method: z.infer<typeof method> };

export type Report = {
  versions: { rules: string; scoring: string; model: string | null; prompts: string | null }; mode: 'rules' | 'ai'; notes: string[];
  profile: Profile; extraction: Quality; skills: SkillEvidence[]; required: Match[]; preferred: Match[]; projects: ProjectReview[];
  scores: Scores; readability: { score: number; checks: Check[] }; recommendations: Recommendation[]; unsupported: string[]; domains: { name: string; found: boolean }[]; certifications: { name: string; found: boolean }[];
};
