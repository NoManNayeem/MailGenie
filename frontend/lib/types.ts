export interface GeneratedEmail {
  subject: string;
  body: string;
  call_to_action: string;
}

export interface FactFidelityResult {
  score: number;
  missing_facts: string[];
  hallucinated_facts: string[];
  reasoning: string;
}

export interface ToneAlignmentResult {
  score: number;
  detected_tone: string;
  reasoning: string;
}

export interface ProfessionalismResult {
  score: number;
  issues: string[];
  reasoning: string;
}

export interface DeterministicQualityResult {
  score: number;
  checks_passed: string[];
  checks_failed: string[];
}

export interface MetricBreakdown {
  fact_fidelity: FactFidelityResult;
  tone_alignment: ToneAlignmentResult;
  professionalism: ProfessionalismResult;
  deterministic_quality: DeterministicQualityResult;
}

export interface EvaluationSummary {
  overall_score: number;
  recommendation: string;
  strengths: string[];
  weaknesses: string[];
}

export interface EvaluationResult {
  scenario_name: string;
  model: string;
  email: GeneratedEmail;
  metrics: MetricBreakdown;
  summary: EvaluationSummary;
  latency_seconds: number;
}

export interface ModelAverages {
  FFS: number;
  TAS: number;
  PCS: number;
  DQS: number;
  Overall: number;
  AvgLatency: number;
}

export interface MetricDefinition {
  weight: string;
  type: string;
  logic: string;
}

export interface Report {
  metric_definitions: Record<string, MetricDefinition>;
  weights: Record<string, number>;
  model_averages: Record<string, ModelAverages>;
  results: EvaluationResult[];
}

export interface AppConfig {
  judge_model: string;
  candidate_models: string[];
  weights: Record<string, number>;
  metric_definitions: Record<string, MetricDefinition>;
}
