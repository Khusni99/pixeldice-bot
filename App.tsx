import React, { Component, useState, useEffect, useRef, ErrorInfo, ReactNode } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { BotConfig, CoinType, StrategyType, LogEntry, ChartDataPoint, UserStats, CoinSettings } from './types';
import { COINS, COIN_LABELS, DEFAULT_CONFIG } from './constants';
import { CryptoGamesService } from './services/cryptoGamesService';
import { PixelButton, PixelCard, PixelInput, StatBox, PixelSelect } from './components/PixelComponents';
import { calculateNextMove, getFibonacciBet } from './utils/strategyLogic';

// --- Error Boundary Component ---
interface ErrorBoundaryProps {
  children?: ReactNode;
  fallback?: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(_: Error): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Component Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="flex flex-col items-center justify-center p-4 text-retro-danger border border-retro-danger bg-black/50 w-full h-full">
           <span className="mb-2 text-2xl">⚠️</span>
           <span className="text-center">DISPLAY ERROR</span>
           <span className="text-xs text-gray-500 mt-1">Bot logic continues running...</span>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- Safe Chart Component ---
const SafeChart: React.FC<{ data: ChartDataPoint[] }> = ({ data }) => {
  if (!data || data.length === 0) {
    return <div className="h-full flex items-center justify-center text-gray-600">NO DATA</div>;
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#00e5ff" stopOpacity={0.3}/>
            <stop offset="95%" stopColor="#00e5ff" stopOpacity={0}/>
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#2b213a" opacity={0.5} />
        <XAxis dataKey="betCount" hide />
        <YAxis 
          domain={['auto', 'auto']} 
          stroke="#666" 
          fontSize={10} 
          tickFormatter={(val) => val.toFixed(6)} 
          width={70} 
        />
        <Tooltip 
          contentStyle={{ backgroundColor: '#120b19', border: '2px solid #00e5ff', color: '#fff', fontFamily: 'VT323' }}
          labelStyle={{ display: 'none' }}
          formatter={(value: number) => [value.toFixed(8), 'Balance']}
          isAnimationActive={false} // Disable animation for performance/safety
        />
        <Area 
          type="monotone" 
          dataKey="profit" 
          stroke="#00e5ff" 
          fillOpacity={1} 
          fill="url(#colorProfit)" 
          strokeWidth={2} 
          isAnimationActive={false} 
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

const App: React.FC = () => {
  // --- State ---
  const [apiKey, setApiKey] = useState<string>('');
  const [apiKeyError, setApiKeyError] = useState<string>(''); 
  const [apiConnectionStatus, setApiConnectionStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  
  const [selectedCoin, setSelectedCoin] = useState<string>(CoinType.BTC);
  const [config, setConfig] = useState<BotConfig>(DEFAULT_CONFIG);
  
  const [stats, setStats] = useState<UserStats | null>(null);
  const [coinSettings, setCoinSettings] = useState<CoinSettings | null>(null);
  
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  
  // Stats tracking for current session
  const [sessionProfit, setSessionProfit] = useState<number>(0);
  const [wins, setWins] = useState<number>(0);
  const [losses, setLosses] = useState<number>(0);

  // --- Refs ---
  const stopSignal = useRef<boolean>(false);
  const logsContainerRef = useRef<HTMLDivElement>(null);
  const [isAutoScroll, setIsAutoScroll] = useState(true);
  
  const currentBalanceRef = useRef<number>(0); 
  const sessionProfitRef = useRef<number>(0);
  
  const configRef = useRef<BotConfig>(config); 
  const coinSettingsRef = useRef<CoinSettings | null>(null);
  const logsRef = useRef<LogEntry[]>([]); // Ref for logs to access in loop

  // --- Options Data ---
  const coinOptions = COINS.map(c => ({ value: c, label: COIN_LABELS[c] || c }));
  const strategyOptions = Object.values(StrategyType).map(s => {
    let label = s.replace('AI_', '✨ AI ').replace(/_/g, ' ');
    return { value: s, label: label };
  });

  // --- Effects ---
  useEffect(() => {
    if (isAutoScroll && logsContainerRef.current) {
      logsContainerRef.current.scrollTo({
        top: logsContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [logs, isAutoScroll]);

  const handleLogContainerScroll = () => {
    if (logsContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = logsContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
      setIsAutoScroll(isNearBottom);
    }
  };

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    logsRef.current = logs;
  }, [logs]);

  useEffect(() => {
    coinSettingsRef.current = coinSettings;
    if (coinSettings) {
      setConfig((prev) => {
        if (prev.baseBet < coinSettings.MinBet) {
          return { ...prev, baseBet: coinSettings.MinBet };
        }
        return prev;
      });
    }
  }, [coinSettings]);

  useEffect(() => {
    if (apiConnectionStatus === 'connected' && apiKey) {
      fetchStats(selectedCoin);
    }
  }, [selectedCoin]);

  // --- Helpers ---
  const addLog = (entry: LogEntry) => {
    setLogs(prev => {
      const newLogs = [...prev, entry];
      return newLogs.slice(-50); 
    });
    setChartData(prev => {
      const newData = [...prev, { betCount: prev.length + 1, profit: currentBalanceRef.current }];
      return newData.length > 50 ? newData.slice(-50) : newData; 
    });
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.trim();
    setApiKey(val);
    setApiConnectionStatus('disconnected');

    if (val.length === 0) {
      setApiKeyError('');
      return;
    }
    if (val.length < 30) {
      setApiKeyError('Key too short');
    } else if (!/^[a-zA-Z0-9]+$/.test(val)) {
      setApiKeyError('Invalid characters');
    } else {
      setApiKeyError('');
    }
  };

  // --- API Actions ---
  const fetchStats = async (coinToFetch: string = selectedCoin) => {
    if (!apiKey) {
       setApiKeyError('Key required');
       return;
    }
    if (apiKey.length < 10) return; 
    
    if (apiConnectionStatus !== 'connected') {
       setApiConnectionStatus('connecting');
    }

    try {
      const service = new CryptoGamesService(apiKey, coinToFetch);
      const settings = await service.getSettings();
      setCoinSettings(settings);
      
      const data = await service.getUserStats();
      setStats(data);
      currentBalanceRef.current = data.Balance;
      
      if (coinToFetch !== stats?.Coin) {
          setChartData([{ betCount: 0, profit: data.Balance }]);
          setSessionProfit(0);
          sessionProfitRef.current = 0;
          setWins(0);
          setLosses(0);
          setLogs([]);
      } else if (chartData.length === 0) {
          setChartData([{ betCount: 0, profit: data.Balance }]);
      }

      setApiConnectionStatus('connected');
      setApiKeyError(''); 
    } catch (error: any) {
      console.error("Failed to fetch stats", error);
      setApiConnectionStatus('error');
      
      const msg = error.message?.toLowerCase() || '';
      if (msg.includes('coin not found')) {
         alert(`Coin ${coinToFetch} is currently unavailable.`);
      } else if (msg.includes('api key') || msg.includes('unauthorized') || msg.includes('401')) {
         setApiKeyError('Invalid API Key');
      } else if (msg.includes('not found')) {
         setApiKeyError('Resource not found'); 
      }
    }
  };

  // --- UNIVERSAL PRESET LOADER ---
  const applyRecommendedSettings = () => {
    if (!coinSettings) {
      alert("Please connect to API first to load coin settings.");
      return;
    }

    const minBet = coinSettings.MinBet;
    let newConfig = { ...config };
    let message = "";

    switch (config.strategy) {
      case StrategyType.MINING_SAFE:
        newConfig.baseBet = minBet;
        newConfig.payout = 2.0;
        newConfig.martingaleMultiplier = 2.1;
        newConfig.stopOnWin = 1.0;
        newConfig.stopOnWinIsPercent = true;
        message = "MINING SAFE: Low bet, 2.0x Payout, Auto-reset on 30% balance risk.";
        break;
      
      case StrategyType.AI_SMART_RECOVERY:
        newConfig.baseBet = minBet * 2; // Slightly higher base
        newConfig.payout = 2.0; 
        newConfig.stopOnWin = 5.0; // Higher profit target
        newConfig.stopOnWinIsPercent = true;
        message = "AI SMART RECOVERY: Keeps bets low, Increases Payout on loss. Great for bankroll preservation.";
        break;

      case StrategyType.AI_TREND_FOLLOWER:
        newConfig.baseBet = minBet;
        newConfig.payout = 2.0;
        newConfig.martingaleMultiplier = 2.0;
        message = "AI TREND FOLLOWER: Switches Over/Under based on recent Hot/Cold numbers.";
        break;

      case StrategyType.AI_SURGE_ATTACK:
        newConfig.baseBet = minBet * 5; // Higher base to capitalize on streaks
        newConfig.payout = 2.0;
        newConfig.stopOnWin = 10.0;
        newConfig.stopOnWinIsPercent = true;
        message = "AI SURGE ATTACK: Increases bet on WIN (Paroli). Low risk, high reward on streaks.";
        break;

      case StrategyType.AI_LOW_RISK_SCALP:
        newConfig.baseBet = minBet * 10; // High base because winrate is 90%
        newConfig.payout = 1.1; // 90% Winrate
        message = "AI LOW RISK SCALP: 1.1x Payout (90% win). Aggressive recovery on rare losses.";
        break;

      case StrategyType.AI_CHAOS_OSCILLATOR:
        newConfig.baseBet = minBet;
        newConfig.payout = 3.0; // Start high
        message = "AI CHAOS: Randomizes patterns to act unpredictable.";
        break;

      default:
        newConfig.baseBet = minBet;
        newConfig.payout = 2.0;
        newConfig.martingaleMultiplier = 2.0;
        message = "Default settings applied.";
        break;
    }

    setConfig(newConfig);
    alert(`✅ LOADED: ${config.strategy}\n\n${message}`);
  };

  const validateStrategy = (cfg: BotConfig, settings: CoinSettings): string | null => {
    if (cfg.baseBet < settings.MinBet) return `Base bet is below minimum (${settings.MinBet.toFixed(8)})`;
    if (cfg.payout < settings.MinPayout) return `Payout below minimum (${settings.MinPayout})`;
    if (cfg.payout > settings.MaxPayout) return `Payout above maximum (${settings.MaxPayout})`;
    if (cfg.strategy === StrategyType.MARTINGALE && cfg.martingaleMultiplier < 1) return "Martingale multiplier must be >= 1";
    if (cfg.strategy === StrategyType.DALEMBERT && cfg.dalembertUnit <= 0) return "D'Alembert unit must be > 0";
    if (cfg.strategy === StrategyType.FIBONACCI && cfg.fibonacciStep < 1) return "Fibonacci step must be >= 1";
    return null;
  };

  // --- Bot Logic ---
  const startBot = async () => {
    if (apiConnectionStatus !== 'connected' || !stats || !coinSettings) {
      alert("Please connect API first.");
      return;
    }

    const validationError = validateStrategy(config, coinSettings);
    if (validationError) {
      alert(`Configuration Error: ${validationError}`);
      return;
    }
    
    setIsRunning(true);
    stopSignal.current = false;
    
    let currentBet = Math.max(configRef.current.baseBet, coinSettings.MinBet);
    let currentPayout = configRef.current.payout;
    let currentIsOver = configRef.current.isOver;

    let fibIndex = 0; 
    let streak = 0;
    
    const service = new CryptoGamesService(apiKey, selectedCoin);
    const startBalance = currentBalanceRef.current;
    
    let absoluteStopWin = 0;
    if (configRef.current.stopOnWin > 0) {
      absoluteStopWin = configRef.current.stopOnWinIsPercent 
        ? startBalance * (configRef.current.stopOnWin / 100) 
        : configRef.current.stopOnWin;
    }

    let absoluteStopLoss = 0;
    if (configRef.current.stopOnLoss > 0) {
      absoluteStopLoss = configRef.current.stopOnLossIsPercent
        ? startBalance * (configRef.current.stopOnLoss / 100)
        : configRef.current.stopOnLoss;
    }

    const runLoop = async () => {
      if (stopSignal.current) {
        setIsRunning(false);
        return;
      }

      const currentConfig = configRef.current;
      const currentSettings = coinSettingsRef.current;
      const currentSessionProfit = sessionProfitRef.current;

      if (!currentSettings) {
         stopSignal.current = true;
         setIsRunning(false);
         alert("Settings lost. Stopping.");
         return;
      }

      if (currentBet < currentSettings.MinBet) currentBet = currentSettings.MinBet;

      if (absoluteStopWin > 0 && currentSessionProfit >= absoluteStopWin) {
        stopSignal.current = true;
        setIsRunning(false);
        alert(`Stop on Win limit reached! (+${absoluteStopWin.toFixed(8)})`);
        return;
      }
      if (absoluteStopLoss > 0 && currentSessionProfit <= -Math.abs(absoluteStopLoss)) {
        stopSignal.current = true;
        setIsRunning(false);
        alert(`Stop on Loss limit reached! (-${absoluteStopLoss.toFixed(8)})`);
        return;
      }
      if (currentBet > currentBalanceRef.current) {
        stopSignal.current = true;
        setIsRunning(false);
        alert("Insufficient balance!");
        return;
      }

      try {
        const result = await service.placeBet(
          parseFloat(currentBet.toFixed(8)), 
          currentPayout,
          currentIsOver
        );

        const profit = result.Profit;
        const isWin = profit > 0;
        
        if (isWin) streak = streak > 0 ? streak + 1 : 1;
        else streak = streak < 0 ? streak - 1 : -1;

        currentBalanceRef.current = result.Balance;
        setStats(prev => prev ? ({ ...prev, Balance: result.Balance }) : null);
        
        sessionProfitRef.current += profit;
        setSessionProfit(sessionProfitRef.current);

        if (isWin) setWins(prev => prev + 1);
        else setLosses(prev => prev + 1);

        addLog({
          id: Date.now(),
          betId: result.BetId,
          betAmount: currentBet,
          profit: profit,
          roll: result.Roll,
          target: result.Target,
          balance: result.Balance,
          timestamp: new Date().toLocaleTimeString()
        });

        // --- DYNAMIC STRATEGY ENGINE ---
        if (currentConfig.strategy === StrategyType.FIBONACCI) {
           if (isWin) {
             fibIndex = Math.max(0, fibIndex - currentConfig.fibonacciStep); 
             if (fibIndex === 0) currentBet = currentConfig.baseBet; 
             else currentBet = getFibonacciBet(fibIndex, currentConfig.baseBet);
           } else {
             fibIndex++;
             currentBet = getFibonacciBet(fibIndex, currentConfig.baseBet);
           }
        } else {
           // Calls the robust calculator that handles all AI and classic logic
           const nextMove = calculateNextMove(
             currentBet,
             currentPayout,
             currentIsOver,
             isWin,
             streak,
             currentConfig,
             currentBalanceRef.current,
             logsRef.current
           );

           currentBet = nextMove.bet;
           currentPayout = nextMove.payout;
           currentIsOver = nextMove.isOver;
        }

        // Final Sanity Check against Min Settings
        if (currentBet < currentSettings.MinBet) currentBet = currentSettings.MinBet;
        if (currentPayout < currentSettings.MinPayout) currentPayout = currentSettings.MinPayout;
        if (currentPayout > currentSettings.MaxPayout) currentPayout = currentSettings.MaxPayout;

        setTimeout(() => {
          if (!stopSignal.current) runLoop();
          else setIsRunning(false);
        }, currentConfig.delay);

      } catch (e: any) {
        console.error("Bet Error", e);
        addLog({
           id: Date.now(),
           betId: 0,
           betAmount: 0,
           profit: 0,
           roll: 0,
           target: "ERROR",
           balance: currentBalanceRef.current,
           timestamp: "ERR"
        });
        stopSignal.current = true;
        setIsRunning(false);
        alert(`Betting Error: ${e.message}`);
      }
    };

    runLoop();
  };

  const stopBot = () => stopSignal.current = true;

  const clearLogs = () => {
    setLogs([]);
    setChartData([{ betCount: 0, profit: stats?.Balance || 0 }]);
    setSessionProfit(0);
    sessionProfitRef.current = 0;
    setWins(0);
    setLosses(0);
  };

  // Helper to render toggles
  const renderLimitToggle = (
    label: string, 
    isPercent: boolean, 
    setIsPercent: (v: boolean) => void,
    value: number,
    setValue: (v: number) => void
  ) => {
    const calculated = (stats?.Balance || 0) * (value / 100);
    return (
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <label className="text-retro-secondary uppercase text-sm">{label}</label>
          <div className="flex gap-1">
            <button 
               onClick={() => setIsPercent(false)}
               className={`text-[10px] px-2 py-0.5 border ${!isPercent ? 'bg-retro-secondary text-black border-white' : 'border-gray-600 text-gray-500'}`}
            >FIXED</button>
            <button 
               onClick={() => setIsPercent(true)}
               className={`text-[10px] px-2 py-0.5 border ${isPercent ? 'bg-retro-secondary text-black border-white' : 'border-gray-600 text-gray-500'}`}
            >%</button>
          </div>
        </div>
        <div className="relative">
          <input 
            type="number" 
            step={isPercent ? "0.1" : "0.00000001"}
            value={value}
            onChange={(e) => setValue(parseFloat(e.target.value))}
            className="w-full bg-retro-card border-2 border-retro-secondary text-retro-text px-3 py-2 shadow-pixel-sm focus:outline-none focus:border-retro-primary focus:shadow-pixel font-pixel"
          />
          <div className="absolute right-2 top-2 text-gray-500 text-xs pointer-events-none">
            {isPercent ? '%' : selectedCoin}
          </div>
        </div>
        {isPercent && stats && value > 0 && (
           <div className="text-[10px] text-right text-gray-400 mt-1">
             Target: {calculated.toFixed(8)} {selectedCoin}
           </div>
        )}
      </div>
    );
  };

  // --- Rendering ---
  return (
    <div className="min-h-screen bg-retro-bg text-retro-text p-4 md:p-8 font-pixel selection:bg-retro-primary selection:text-white">
      
      {/* Header */}
      <header className="mb-8 flex flex-col md:flex-row justify-between items-center gap-4 border-b-4 border-retro-secondary pb-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-retro-primary shadow-pixel flex items-center justify-center">
             <span className="text-2xl">🎲</span>
          </div>
          <div className="flex flex-col">
            <h1 className="text-4xl uppercase text-retro-secondary drop-shadow-[2px_2px_0_rgba(0,0,0,1)] leading-none">PixelDice<span className="text-white">Bot</span></h1>
            <div className="flex items-center gap-2 mt-1">
               <div className={`flex items-center gap-2 px-2 py-0.5 border ${isRunning ? 'border-retro-success bg-retro-success/20' : 'border-gray-600'}`}>
                 <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-retro-success animate-ping' : 'bg-gray-600'}`}></div>
                 <span className={`text-xs tracking-widest ${isRunning ? 'text-retro-success' : 'text-gray-500'}`}>
                   {isRunning ? 'RUNNING' : 'IDLE'}
                 </span>
               </div>
               
               <div className={`flex items-center gap-2 px-2 py-0.5 border ${
                   apiConnectionStatus === 'connected' ? 'border-retro-secondary bg-retro-secondary/20' : 
                   apiConnectionStatus === 'error' ? 'border-retro-danger bg-retro-danger/20' : 'border-gray-600'
                 }`}>
                 <div className={`w-2 h-2 rounded-full ${
                     apiConnectionStatus === 'connected' ? 'bg-retro-secondary shadow-[0_0_5px_#00e5ff]' : 
                     apiConnectionStatus === 'error' ? 'bg-retro-danger' : 'bg-gray-600'
                   }`}></div>
                 <span className={`text-xs tracking-widest uppercase ${
                     apiConnectionStatus === 'connected' ? 'text-retro-secondary' : 
                     apiConnectionStatus === 'error' ? 'text-retro-danger' : 'text-gray-500'
                   }`}>
                   {apiConnectionStatus === 'connected' ? 'API CONNECTED' : 
                    apiConnectionStatus === 'error' ? 'API ERROR' : 'API DISCONNECTED'}
                 </span>
               </div>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2 w-full md:w-auto items-start">
           <div className="flex flex-col relative w-full md:w-64">
             <input 
               type="password" 
               placeholder="API KEY" 
               value={apiKey}
               onChange={handleApiKeyChange}
               disabled={isRunning}
               className={`bg-retro-card border-2 px-4 py-2 w-full focus:outline-none font-sans text-sm transition-colors
                 ${apiKeyError || apiConnectionStatus === 'error' ? 'border-retro-danger text-retro-danger focus:border-retro-danger' : 'border-retro-text focus:border-retro-secondary'}
               `}
             />
             {apiKeyError && (
                <span className="absolute -bottom-5 left-0 text-[10px] text-retro-danger uppercase font-bold tracking-wider bg-retro-bg px-1 border border-retro-danger/50">{apiKeyError}</span>
             )}
           </div>
           <PixelButton 
             onClick={() => fetchStats(selectedCoin)} 
             variant={apiConnectionStatus === 'connected' ? 'success' : 'secondary'} 
             disabled={isRunning || !!apiKeyError || !apiKey || apiConnectionStatus === 'connecting'}
           >
             {apiConnectionStatus === 'connecting' ? '...' : 
              apiConnectionStatus === 'connected' ? 'SYNC' : 'CONNECT'}
           </PixelButton>
        </div>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Config */}
        <div className="lg:col-span-4 space-y-6">
          <PixelCard title="Configuration" accent="primary">
            <div className="grid grid-cols-2 gap-4">
               <div className="col-span-2">
                 <div className="flex justify-between items-baseline mb-1">
                   <span className="text-retro-secondary text-sm uppercase">Currency</span>
                   {coinSettings && (
                     <span className="text-[10px] text-gray-400 tracking-normal">
                       Min: {coinSettings.MinBet.toFixed(8)}
                     </span>
                   )}
                 </div>
                 <PixelSelect 
                   value={selectedCoin} 
                   onChange={setSelectedCoin}
                   options={coinOptions}
                   disabled={isRunning}
                 />
               </div>
               
               <PixelInput 
                 label="Base Bet" 
                 type="number" 
                 step="0.00000001"
                 value={config.baseBet}
                 onChange={e => setConfig({...config, baseBet: parseFloat(e.target.value)})} 
               />
               <PixelInput 
                 label="Payout" 
                 type="number" 
                 step="0.01"
                 value={config.payout}
                 onChange={e => setConfig({...config, payout: parseFloat(e.target.value)})} 
               />
               
               <div className="col-span-2 flex gap-4 items-center mb-4">
                 <label className="text-retro-secondary text-sm uppercase mr-2">Target:</label>
                 <button 
                   className={`flex-1 border-2 py-1 px-2 transition-all ${!config.isOver ? 'bg-retro-primary border-white shadow-pixel-sm' : 'border-gray-600 opacity-50'}`}
                   onClick={() => setConfig({...config, isOver: false})}
                 > UNDER </button>
                 <button 
                   className={`flex-1 border-2 py-1 px-2 transition-all ${config.isOver ? 'bg-retro-success border-white text-black shadow-pixel-sm' : 'border-gray-600 opacity-50'}`}
                   onClick={() => setConfig({...config, isOver: true})}
                 > OVER </button>
               </div>
            </div>
          </PixelCard>

          <PixelCard title="Strategy" accent="accent">
            <div className="flex flex-col gap-4">
              <PixelSelect 
                value={config.strategy} 
                onChange={(v) => setConfig({...config, strategy: v as StrategyType})}
                options={strategyOptions}
                borderColor="accent"
              />
              
              <button 
                 onClick={applyRecommendedSettings}
                 className="w-full bg-gradient-to-r from-retro-primary to-purple-600 hover:from-purple-600 hover:to-retro-primary border border-white text-white text-xs py-3 px-2 mb-2 flex items-center justify-center gap-2 uppercase tracking-wide transition-all shadow-pixel-sm active:shadow-none active:translate-y-1"
                 title="Loads best settings for current strategy"
              >
                <span>✨</span> LOAD AI RECOMMENDATION
              </button>
              
              {config.strategy.includes('AI_') && (
                 <div className="bg-purple-900/40 p-2 border border-purple-500/50 text-[10px] text-purple-200 mb-2">
                   <strong>🤖 AI MODE ACTIVE</strong>
                   <p className="mt-1 opacity-80">
                     This strategy dynamically adjusts bet size, payout, and direction based on real-time game data.
                   </p>
                 </div>
              )}
              
              {(config.strategy === StrategyType.MARTINGALE || config.strategy === StrategyType.AI_TREND_FOLLOWER || config.strategy === StrategyType.MINING_SAFE) && (
                <PixelInput 
                  label="Multiplier On Loss" 
                  type="number"
                  value={config.martingaleMultiplier}
                  onChange={e => setConfig({...config, martingaleMultiplier: parseFloat(e.target.value)})}
                />
              )}

              {config.strategy === StrategyType.DALEMBERT && (
                <PixelInput 
                  label="Unit Step Amount" 
                  type="number"
                  step="0.00000001"
                  value={config.dalembertUnit}
                  onChange={e => setConfig({...config, dalembertUnit: parseFloat(e.target.value)})}
                />
              )}

              {config.strategy === StrategyType.FIBONACCI && (
                <PixelInput 
                  label="Steps Back on Win" 
                  type="number"
                  step="1"
                  value={config.fibonacciStep}
                  onChange={e => setConfig({...config, fibonacciStep: parseInt(e.target.value) || 1})}
                />
              )}
              
              <PixelInput 
                  label="Delay (ms)" 
                  type="number"
                  value={config.delay}
                  onChange={e => setConfig({...config, delay: parseInt(e.target.value)})}
              />
            </div>
          </PixelCard>
          
          <PixelCard title="Safety Limits" accent="none">
             <div className="grid grid-cols-2 gap-4">
               {renderLimitToggle(
                 "Stop Profit >=", 
                 config.stopOnWinIsPercent, 
                 (v) => setConfig({...config, stopOnWinIsPercent: v}),
                 config.stopOnWin,
                 (v) => setConfig({...config, stopOnWin: v})
               )}
               
               {renderLimitToggle(
                 "Stop Loss >=", 
                 config.stopOnLossIsPercent, 
                 (v) => setConfig({...config, stopOnLossIsPercent: v}),
                 config.stopOnLoss,
                 (v) => setConfig({...config, stopOnLoss: v})
               )}
             </div>
          </PixelCard>

          <div className="flex gap-4">
            {!isRunning ? (
              <PixelButton onClick={startBot} className="w-full" variant="success" disabled={apiConnectionStatus !== 'connected'}>START BOT</PixelButton>
            ) : (
              <PixelButton onClick={stopBot} className="w-full" variant="danger">STOP BOT</PixelButton>
            )}
            <PixelButton onClick={clearLogs} variant="secondary" disabled={isRunning}>CLR</PixelButton>
          </div>
        </div>

        {/* Right Column: Dashboard */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Top Stats Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatBox label="Balance" value={stats?.Balance.toFixed(8) || '0.00000000'} color="text-retro-secondary" />
            <StatBox label="Profit" value={(sessionProfit > 0 ? '+' : '') + sessionProfit.toFixed(8)} color={sessionProfit >= 0 ? 'text-retro-success' : 'text-retro-danger'} />
            <StatBox label="Wins" value={wins} color="text-retro-success" />
            <StatBox label="Losses" value={losses} color="text-retro-danger" />
          </div>

          {/* Chart */}
          <PixelCard className="h-64 p-0 overflow-hidden relative" accent="secondary">
            <div className="absolute inset-0 p-4 bg-retro-card">
              <ErrorBoundary>
                 <SafeChart data={chartData} />
              </ErrorBoundary>
            </div>
          </PixelCard>

          {/* Logs Terminal */}
          <PixelCard title="Terminal Log" className="flex-1 min-h-[400px] flex flex-col relative" accent="none">
             <div className="absolute top-4 right-4 z-10">
                {!isAutoScroll && (
                  <button 
                    onClick={() => setIsAutoScroll(true)}
                    className="bg-retro-secondary text-black px-2 py-1 text-xs font-bold uppercase shadow-pixel-sm hover:bg-white transition-colors"
                  >
                    Resume Auto-Scroll
                  </button>
                )}
             </div>

             <div 
               ref={logsContainerRef}
               onScroll={handleLogContainerScroll}
               className="flex-1 overflow-y-auto font-mono text-sm space-y-1 p-2 bg-black/50 border border-gray-800 h-96 font-pixel tracking-wide scroll-smooth"
             >
                {logs.length === 0 && (
                   <div className="h-full flex flex-col items-center justify-center text-gray-600 opacity-50">
                      <span className="text-4xl mb-2">⌨</span>
                      <span>
                        {apiConnectionStatus === 'connected' ? 'SYSTEM READY' : 'CONNECT API TO START'}
                      </span>
                   </div>
                )}
                
                {logs.map((log) => (
                  <div key={log.id} className="grid grid-cols-12 gap-2 border-b border-gray-800/50 pb-1 mb-1 hover:bg-white/5 transition-colors">
                    <span className="col-span-2 text-gray-500 text-xs">{log.timestamp}</span>
                    <span className="col-span-2 text-retro-accent opacity-80">{log.betId.toString().slice(-6)}</span>
                    <span className="col-span-2 text-retro-text">{(log.betAmount).toFixed(8)}</span>
                    <span className="col-span-2 text-center text-yellow-500">{log.roll}</span>
                    <span className={`col-span-2 font-bold text-right ${log.profit > 0 ? 'text-retro-success' : 'text-retro-danger'}`}>
                      {log.profit > 0 ? '+' : ''}{log.profit.toFixed(8)}
                    </span>
                    <span className="col-span-2 text-right text-gray-400 text-xs">{log.balance.toFixed(6)}...</span>
                  </div>
                ))}
             </div>
             {/* Log Header */}
             <div className="grid grid-cols-12 gap-2 text-xs uppercase text-retro-secondary mt-2 border-t border-gray-700 pt-2 font-bold">
               <span className="col-span-2">Time</span>
               <span className="col-span-2">ID</span>
               <span className="col-span-2">Bet</span>
               <span className="col-span-2 text-center">Roll</span>
               <span className="col-span-2 text-right">Profit</span>
               <span className="col-span-2 text-right">Bal</span>
             </div>
          </PixelCard>
          
        </div>
      </div>
      
      <footer className="mt-8 text-center text-gray-600 text-xs border-t border-gray-800 pt-4">
        <p className="mb-1">PIXEL DICE BOT V1.2</p>
        <p>Use responsibly. This software communicates directly with crypto.games API.</p>
      </footer>
    </div>
  );
};

export default App;