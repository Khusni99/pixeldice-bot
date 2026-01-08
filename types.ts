// API Response Types

export interface CoinSettings {
  Coin: string;
  MinBet: number;
  MaxWin: number;
  MinPayout: number;
  MaxPayout: number;
  Edge: number;
}

export interface UserBalance {
  Balance: number;
}

export interface UserStats {
  Nickname: string;
  Balance: number;
  Coin: string;
  TotalBets: number;
  Profit: number;
  Wagered: number;
}

export interface BetResult {
  BetId: number;
  Roll: number;
  UnderOver: boolean; // true usually implies > target, depends on implementation
  ClientSeed: string;
  Target: string;
  Profit: number;
  Payout: number;
  ServerSeed: string;
  NextServerSeedHash: string;
  Balance: number;
  DateCreated?: string;
}

export interface ApiError {
  Message: string;
}

// Bot Types

export enum CoinType {
  BTC = 'BTC',
  ETH = 'ETH',
  USDT = 'USDT',
  XRP = 'XRP',
  BNB = 'BNB',
  SOL = 'SOL',
  USDC = 'USDC',
  DOGE = 'DOGE',
  SHIB = 'SHIB',
  LTC = 'LTC',
  BCH = 'BCH',
  PEPE = 'PEPE',
  MATIC = 'MATIC'
}

export enum StrategyType {
  MANUAL = 'MANUAL',
  MARTINGALE = 'MARTINGALE',
  FIBONACCI = 'FIBONACCI',
  DALEMBERT = 'DALEMBERT',
  MINING_SAFE = 'MINING_SAFE',
  // --- NEW AI STRATEGIES ---
  AI_SMART_RECOVERY = 'AI_SMART_RECOVERY', // Adjusts Payout instead of Bet
  AI_TREND_FOLLOWER = 'AI_TREND_FOLLOWER', // Switches Over/Under based on history
  AI_SURGE_ATTACK = 'AI_SURGE_ATTACK',     // Aggressive on Wins (Paroli)
  AI_LOW_RISK_SCALP = 'AI_LOW_RISK_SCALP', // High Winrate (1.1x), Aggressive recovery
  AI_CHAOS_OSCILLATOR = 'AI_CHAOS_OSCILLATOR' // Unpredictable pattern to avoid detection
}

export interface BotConfig {
  baseBet: number;
  payout: number;
  isOver: boolean; // true for Over, false for Under
  
  stopOnWin: number;
  stopOnWinIsPercent: boolean; // New: true if value is %, false if fixed amount
  
  stopOnLoss: number;
  stopOnLossIsPercent: boolean; // New: true if value is %, false if fixed amount
  
  delay: number; // ms
  strategy: StrategyType;
  
  // Strategy Specifics
  martingaleMultiplier: number;
  fibonacciStep: number; // How many steps back on win
  dalembertUnit: number; // Amount to add/subtract
}

export interface LogEntry {
  id: number;
  betId: number;
  betAmount: number;
  profit: number;
  roll: number;
  target: string;
  balance: number;
  timestamp: string;
}

export interface ChartDataPoint {
  betCount: number;
  profit: number;
}

// Return type for the calculation function
export interface NextMove {
  bet: number;
  payout: number;
  isOver: boolean;
}