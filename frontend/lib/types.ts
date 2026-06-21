export interface GeneratedEmail {
  subject: string;
  body: string;
  call_to_action: string;
}

export interface Scenario {
  name: string;
  intent: string;
  tone: string;
  key_facts: string[];
  reference_email: string;
}

export interface FactRecallResult {
  score: number;
  covered_facts: string[];
  missing_facts: string[];
  reasoning: string;
}

export interface ToneAccuracyResult {
  score: number;
  detected_tone: string;
  reasoning: string;
}

export interface ConcisenessResult {
  score: number;
  word_count: number;
  notes: string[];
}

export interface MetricBreakdown {
  fact_recall: FactRecallResult;
  tone_accuracy: ToneAccuracyResult;
  conciseness: ConcisenessResult;
}

export interface EvaluationSummary {
  overall_score: number;
  recommendation: string;
  strengths: string[];
  weaknesses: string[];
}

export interface EvaluationResult {
  scenario_name: string;
  strategy: string;
  email: GeneratedEmail;
  metrics: MetricBreakdown;
  summary: EvaluationSummary;
  latency_seconds: number;
}

export interface MetricDefinition {
  tag: string;
  name: string;
  focus: string;
  method: string;
  logic: string;
}

export interface StrategyAverages {
  fact_recall: number;
  tone_accuracy: number;
  conciseness: number;
  overall: number;
  avg_latency: number;
}

export interface ModelInfo {
  provider: string;
  model: string;
  display: string;
}

export interface Report {
  metric_definitions: MetricDefinition[];
  weights: Record<string, number>;
  strategy_labels: Record<string, string>;
  generation_model_info?: ModelInfo;
  judge_model_info?: ModelInfo;
  strategy_averages: Record<string, StrategyAverages>;
  cross_model?: Record<string, Record<string, StrategyAverages>>;
  results: EvaluationResult[];
}

export interface AppConfig {
  generation_model: string;
  judge_model: string;
  generation_model_info?: ModelInfo;
  judge_model_info?: ModelInfo;
  strategy_labels: Record<string, string>;
  weights: Record<string, number>;
  metric_definitions: MetricDefinition[];
}

export interface PromptPreview {
  strategy: string;
  system_prompt: string;
  user_prompt: string;
}
