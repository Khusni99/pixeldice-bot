import { BotConfig, CoinType, StrategyType } from './types';

export const COINS = Object.values(CoinType);

export const COIN_LABELS: Record<string, string> = {
  [CoinType.BTC]: 'BTC',
  [CoinType.ETH]: 'ETH',
  [CoinType.USDT]: 'USDT',
  [CoinType.XRP]: 'XRP',
  [CoinType.BNB]: 'BNB',
  [CoinType.SOL]: 'SOLANA',
  [CoinType.USDC]: 'USDC',
  [CoinType.DOGE]: 'DOGE',
  [CoinType.SHIB]: 'SHIBA',
  [CoinType.LTC]: 'LTC',
  [CoinType.BCH]: 'BCH',
  [CoinType.PEPE]: 'PEPE',
  [CoinType.MATIC]: 'POLYGON'
};

export const DEFAULT_CONFIG: BotConfig = {
  baseBet: 0.0000001,
  payout: 2.0,
  isOver: true, // Default to rolling OVER 50ish
  stopOnWin: 0, // 0 means disabled
  stopOnWinIsPercent: false,
  stopOnLoss: 0, // 0 means disabled
  stopOnLossIsPercent: false,
  delay: 500,
  strategy: StrategyType.MARTINGALE,
  martingaleMultiplier: 2.0,
  fibonacciStep: 1,
  dalembertUnit: 0.0000001,
};

// Colors for chart
export const CHART_COLORS = {
  profit: '#33ff00',
  loss: '#ff2200',
  line: '#00e5ff',
  grid: '#2b213a'
};