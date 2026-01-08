import { BotConfig, LogEntry, NextMove, StrategyType } from "../types";

// Helper to calculate total lost in current streak (simplified)
const calculateStreakLoss = (logs: LogEntry[]): number => {
  let loss = 0;
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].profit > 0) break;
    loss += Math.abs(logs[i].profit);
  }
  return loss;
};

// Returns the next bet amount, payout, and direction
export const calculateNextMove = (
  previousBet: number,
  previousPayout: number,
  previousIsOver: boolean,
  wasWin: boolean,
  currentStreak: number,
  config: BotConfig,
  currentBalance: number,
  logs: LogEntry[]
): NextMove => {
  const { 
    baseBet, 
    strategy, 
    martingaleMultiplier, 
    dalembertUnit,
    payout: basePayout,
    isOver: baseIsOver
  } = config;

  // Default next move (reset state)
  let nextMove: NextMove = {
    bet: baseBet,
    payout: basePayout,
    isOver: baseIsOver
  };

  if (previousBet <= 0) return nextMove;

  switch (strategy) {
    // --- CLASSIC STRATEGIES ---
    case StrategyType.MARTINGALE:
      nextMove.bet = wasWin ? baseBet : previousBet * martingaleMultiplier;
      nextMove.payout = basePayout;
      nextMove.isOver = baseIsOver;
      break;

    case StrategyType.MINING_SAFE:
      // Fixed 2.1x multiplier for compensation, reset if > 30% balance
      if (wasWin) {
        nextMove.bet = baseBet;
      } else {
        const nextBet = previousBet * 2.1; 
        if (nextBet > (currentBalance * 0.30)) {
           nextMove.bet = baseBet; // Safety Reset
        } else {
           nextMove.bet = nextBet;
        }
      }
      nextMove.payout = 2.0; // Force 2.0 payout for mining
      break;

    case StrategyType.DALEMBERT:
      if (wasWin) {
        const next = previousBet - dalembertUnit;
        nextMove.bet = next < baseBet ? baseBet : next;
      } else {
        nextMove.bet = previousBet + dalembertUnit;
      }
      break;

    case StrategyType.FIBONACCI:
      // Simplified Fib for simulation
      nextMove.bet = wasWin ? baseBet : previousBet + baseBet;
      break;

    // --- AI STRATEGIES ---

    case StrategyType.AI_SMART_RECOVERY:
      /**
       * SMART RECOVERY:
       * On Loss: Keeps bet size LOW (baseBet) but increases Payout to recover the loss.
       * On Win: Resets to base settings.
       * Logic: Reduces risk of hitting table limit, but reduces win chance on loss.
       */
      if (wasWin) {
        nextMove.bet = baseBet;
        nextMove.payout = basePayout;
      } else {
        const totalLoss = calculateStreakLoss(logs);
        // Calculate required payout to recover loss + small profit with base bet
        // Formula: (Loss + ProfitTarget) / Bet + 1
        const targetProfit = baseBet; 
        let requiredPayout = (totalLoss + targetProfit) / baseBet + 1.0;
        
        // Cap payout safety
        if (requiredPayout > 900) requiredPayout = 900; 
        
        nextMove.bet = baseBet; // Always bet small
        nextMove.payout = parseFloat(requiredPayout.toFixed(2));
      }
      break;

    case StrategyType.AI_TREND_FOLLOWER:
      /**
       * TREND FOLLOWER:
       * Analyzes last 10 rolls.
       * If Avg Roll < 49.5 -> Trend is LOW -> Bet UNDER.
       * If Avg Roll > 50.5 -> Trend is HIGH -> Bet OVER.
       * Uses Martingale for bet sizing.
       */
      const recentLogs = logs.slice(-10);
      if (recentLogs.length > 0) {
        const avgRoll = recentLogs.reduce((sum, log) => sum + log.roll, 0) / recentLogs.length;
        nextMove.isOver = avgRoll > 50.5; // Switch direction based on trend
      }
      
      nextMove.bet = wasWin ? baseBet : previousBet * martingaleMultiplier;
      break;

    case StrategyType.AI_SURGE_ATTACK:
      /**
       * SURGE ATTACK (Paroli / Reverse Martingale):
       * Capitalize on Winning Streaks.
       * Win? Double the bet.
       * Loss? Reset to base.
       * Stop Surge after 3 consecutive wins to bank profit.
       */
      if (wasWin) {
        if (currentStreak >= 3) {
          nextMove.bet = baseBet; // Reset after 3 wins
        } else {
          nextMove.bet = previousBet * 2.0;
        }
      } else {
        nextMove.bet = baseBet;
      }
      break;

    case StrategyType.AI_LOW_RISK_SCALP:
      /**
       * LOW RISK SCALP:
       * Bet with 1.1x Payout (approx 90% win rate).
       * On Loss: Multiply bet by 11.0 to recover immediately.
       * Safety: Only try recovery once. If 2 losses in a row, reset.
       */
      nextMove.payout = 1.1; // 90% Win Chance
      nextMove.isOver = true; // Usually > 10.0 or similar logic depending on site, sticking to config direction mainly
      
      if (wasWin) {
        nextMove.bet = baseBet;
      } else {
        // If previous was a loss
        if (logs.length >= 2 && logs[logs.length-2].profit < 0) {
           // We lost twice in a row (Rare with 90% winrate), accept defeat and reset
           nextMove.bet = baseBet;
        } else {
           // First loss, aggressive recovery
           nextMove.bet = previousBet * 11.0;
        }
      }
      break;

    case StrategyType.AI_CHAOS_OSCILLATOR:
      /**
       * CHAOS OSCILLATOR:
       * Unpredictable behavior to avoid detection.
       * Randomly shifts Payout between 2.0 and 4.0.
       * Randomly shifts Direction.
       * Bet size oscillates on a sine wave based on bet count.
       */
       const wave = Math.sin(logs.length * 0.5); // -1 to 1
       const multiplier = 1 + (wave * 0.5); // 0.5x to 1.5x
       
       nextMove.bet = parseFloat((baseBet * multiplier).toFixed(8));
       if (nextMove.bet < baseBet) nextMove.bet = baseBet;
       
       nextMove.payout = 2.0 + (Math.random() * 2.0); // Random 2.0 to 4.0
       nextMove.isOver = Math.random() > 0.5;
       break;

    case StrategyType.MANUAL:
    default:
      nextMove.bet = baseBet;
      nextMove.payout = basePayout;
      nextMove.isOver = baseIsOver;
      break;
  }

  return nextMove;
};

// More advanced Fib calculator requiring index
export const getFibonacciBet = (sequenceIndex: number, baseUnit: number): number => {
  const getFib = (n: number): number => {
    if (n <= 1) return 1;
    let a = 1, b = 1;
    for (let i = 2; i <= n; i++) {
      const temp = a + b;
      a = b;
      b = temp;
    }
    return b;
  };
  return getFib(sequenceIndex) * baseUnit;
};