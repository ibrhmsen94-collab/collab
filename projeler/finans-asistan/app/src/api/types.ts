import type { technicalSummary } from '../../../shared/indicators';
import type { portfolioHealth } from '../../../shared/risk';
import type { pretradeReport } from '../../../shared/portfolio-risk';
import type { Position, Range, RiskProfile } from '../../../shared/types';

export type Analysis = ReturnType<typeof technicalSummary> & { symbol: string; range: Range; currency: string; source: string; asOf: string; points: number; note: string };
export type Health = ReturnType<typeof portfolioHealth>;
export interface PortfolioRisk {
  health: Health;
  volatility: number;
  avgCorrelation: number | null;
  valueSeries?: number[];
  unpriced?: string[];
}
export type Pretrade = ReturnType<typeof pretradeReport>;
export interface PretradeRequest {
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price?: number;
  stopLoss?: number;
  takeProfit?: number;
  leverage?: number;
  positions: Position[];
  cash: number;
  profile: RiskProfile;
}

export type AssistantEvent =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string }
  | { type: 'notice'; code: 'refusal' | 'max_tokens' | 'max_iterations' | 'fallback' | 'demo'; detail?: string }
  | { type: 'done'; stopReason: string | null }
  | { type: 'error'; code: string; retryable: boolean };

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatContext {
  screen?: string;
  symbol?: string;
  riskProfile?: RiskProfile;
  currency?: string;
  portfolio?: { positions: Position[]; cash: number };
}
