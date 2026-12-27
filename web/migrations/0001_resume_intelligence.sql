-- Resume Intelligence. Times are UTC in ISO 8601. Files are in R2, never here.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('candidate', 'recruiter', 'admin')),
  label TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  disabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expiry ON sessions (expires_at);

CREATE TABLE candidates (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  display_name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX candidates_owner ON candidates (owner_id);

CREATE TABLE resumes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL REFERENCES candidates (id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  file_key TEXT NOT NULL UNIQUE,
  pages INTEGER,
  body TEXT NOT NULL,
  quality TEXT NOT NULL CHECK (quality IN ('good', 'partial', 'poor')),
  quality_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'failed')),
  consent_version TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (owner_id, sha256)
);
CREATE INDEX resumes_owner ON resumes (owner_id, created_at DESC);
CREATE INDEX resumes_expiry ON resumes (expires_at);
CREATE INDEX resumes_candidate ON resumes (candidate_id);

-- source 'rules' holds the profile. source 'ai' holds the model's checked-later hints, one row per model and prompt version.
CREATE TABLE resume_extractions (
  id TEXT PRIMARY KEY,
  resume_id TEXT NOT NULL REFERENCES resumes (id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('rules', 'ai')),
  version TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT '',
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (resume_id, source, version, model)
);

CREATE TABLE job_descriptions (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  seniority TEXT CHECK (seniority IN ('intern', 'entry', 'mid', 'senior', 'lead')),
  description TEXT NOT NULL,
  min_years REAL,
  education TEXT,
  shared INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX jobs_owner ON job_descriptions (owner_id, updated_at DESC);
CREATE INDEX jobs_shared ON job_descriptions (shared, updated_at DESC);

CREATE TABLE job_requirements (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES job_descriptions (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('required', 'preferred', 'field', 'certification', 'responsibility', 'domain')),
  position INTEGER NOT NULL,
  label TEXT NOT NULL,
  skills_json TEXT,
  source_excerpt TEXT
);
CREATE INDEX job_requirements_job ON job_requirements (job_id, kind, position);

-- job_json is the job as it was on that day, so an old report still makes sense after the job changes or is deleted.
CREATE TABLE resume_assessments (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  resume_id TEXT NOT NULL REFERENCES resumes (id) ON DELETE CASCADE,
  job_id TEXT REFERENCES job_descriptions (id) ON DELETE SET NULL,
  job_title TEXT NOT NULL,
  job_version INTEGER NOT NULL,
  job_json TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  run INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed')),
  mode TEXT NOT NULL CHECK (mode IN ('rules', 'ai')),
  rules_version TEXT NOT NULL,
  scoring_version TEXT NOT NULL,
  model TEXT,
  prompt_version TEXT,
  overall INTEGER,
  readability INTEGER,
  report_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX assessments_owner ON resume_assessments (owner_id, created_at DESC);
CREATE INDEX assessments_input ON resume_assessments (owner_id, input_hash, status);
CREATE INDEX assessments_resume ON resume_assessments (resume_id);
CREATE INDEX assessments_job ON resume_assessments (job_id);

CREATE TABLE assessment_scores (
  assessment_id TEXT NOT NULL REFERENCES resume_assessments (id) ON DELETE CASCADE,
  dimension TEXT NOT NULL,
  score INTEGER,
  weight REAL NOT NULL,
  effective_weight REAL NOT NULL,
  explanation TEXT NOT NULL,
  PRIMARY KEY (assessment_id, dimension)
) WITHOUT ROWID;

CREATE TABLE resume_skills (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES resume_assessments (id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  evidence TEXT NOT NULL CHECK (evidence IN ('DEMONSTRATED', 'EXPLICIT', 'INFERRED', 'UNVERIFIED')),
  confidence TEXT NOT NULL,
  method TEXT NOT NULL,
  UNIQUE (assessment_id, skill_id)
);
CREATE TABLE skill_evidence (
  id TEXT PRIMARY KEY,
  resume_skill_id TEXT NOT NULL REFERENCES resume_skills (id) ON DELETE CASCADE,
  line INTEGER NOT NULL,
  excerpt TEXT NOT NULL
);
CREATE INDEX skill_evidence_skill ON skill_evidence (resume_skill_id);

CREATE TABLE resume_projects (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES resume_assessments (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  quality INTEGER NOT NULL,
  relevance INTEGER,
  criteria_json TEXT NOT NULL
);
CREATE INDEX resume_projects_assessment ON resume_projects (assessment_id);

CREATE TABLE improvement_recommendations (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES resume_assessments (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  area TEXT NOT NULL,
  priority TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  original TEXT,
  suggestion TEXT,
  learn TEXT,
  method TEXT NOT NULL,
  draft TEXT,
  state TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'done', 'dismissed')),
  updated_at TEXT NOT NULL
);
CREATE INDEX recommendations_assessment ON improvement_recommendations (assessment_id, position);

-- One row per assessment. The page asks for one small step at a time, so no request has to stay open for long.
CREATE TABLE processing_jobs (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL UNIQUE REFERENCES resume_assessments (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed')),
  steps_json TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  lease_until TEXT,
  error_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Who did what, without names, file names or resume text. Kept after a user is deleted, so there is no foreign key.
CREATE TABLE audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX audit_logs_time ON audit_logs (created_at);
CREATE INDEX audit_logs_actor ON audit_logs (actor_id, action);
