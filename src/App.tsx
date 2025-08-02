import React, { useState, useEffect, useCallback, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { TrendingUp, TrendingDown, Activity, DollarSign, AlertTriangle, Play, Pause, Settings, BarChart3, Shield, Database, Wifi, WifiOff, TestTube } from 'lucide-react';

// Import APIs
import BinanceAPI from './api/binance';
import AlpacaAPI from './api/alpaca';

// Types and Interfaces
interface MarketDataPoint {
  timestamp: number;
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  sma20?: number | null;
  sma50?: number | null;
  rsi?: number | null;
  macd?: number | null;
  macdSignal?: number | null;
  bollingerUpper?: number | null;
  bollingerLower?: number | null;
}

interface Signal {
  type: 'BUY' | 'SELL';
  indicator: string;
  strength: string;
  price: number;
  stopLoss: number;
  takeProfit: number;
  timestamp: number;
  description: string;
  riskReward: number;
}

interface Position {
  symbol: string;
  type: 'LONG' | 'SHORT';
  shares: number;
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  timestamp: number;
  status: 'open' | 'closed';
  exitPrice?: number;
  pnl?: number;
  reason?: string;
}

interface Portfolio {
  balance: number;
  positions: Position[];
  totalPnL: number;
  totalTrades: number;
  winRate: number;
}

interface BacktestResults {
  totalReturn: number;
  winRate: number;
  totalTrades: number;
  maxDrawdown: number;
  finalBalance: number;
  trades: any[];
  equity: { date: string; value: number }[];
}

interface ApiConnection {
  status: 'connected' | 'connecting' | 'disconnected' | 'error';
  provider: 'binance' | 'alpaca' | 'websocket' | 'polling' | 'simulation';
  lastUpdate: string | null;
}

// EMA calculation helper - moved outside component
const calculateEMA = (prices: number[], period: number): number => {
  const multiplier = 2 / (period + 1);
  let ema = prices[0];
  
  for (let i = 1; i < prices.length; i++) {
    ema = (prices[i] * multiplier) + (ema * (1 - multiplier));
  }
  
  return ema;
};

// Enhanced indicators calculation - moved outside component
const calculateIndicatorsHelper = (data: MarketDataPoint[]): MarketDataPoint[] => {
  if (data.length < 50) return data;

  return data.map((item, index) => {
    const subset = data.slice(Math.max(0, index - 49), index + 1);
    const prices = subset.map((d: MarketDataPoint) => d.close);
    
    // SMA 20 y 50
    const sma20 = index >= 19 ? prices.slice(-20).reduce((a: number, b: number) => a + b, 0) / 20 : null;
    const sma50 = index >= 49 ? prices.slice(-50).reduce((a: number, b: number) => a + b, 0) / 50 : null;
    
    // RSI
    let rsi = null;
    if (index >= 14) {
      const changes = prices.slice(-15).map((price: number, i: number, arr: number[]) => 
        i > 0 ? price - arr[i - 1] : 0
      ).slice(1);
      
      const gains = changes.filter((c: number) => c > 0).reduce((a: number, b: number) => a + b, 0) / 14;
      const losses = Math.abs(changes.filter((c: number) => c < 0).reduce((a: number, b: number) => a + b, 0)) / 14;
      
      if (losses !== 0) {
        rsi = 100 - (100 / (1 + gains / losses));
      }
    }
    
    // MACD
    let macd = null;
    let macdSignal = null;
    if (index >= 26) {
      const ema12 = calculateEMA(prices.slice(-12), 12);
      const ema26 = calculateEMA(prices.slice(-26), 26);
      macd = ema12 - ema26;
      
      if (index >= 35) {
        const macdLine = data.slice(Math.max(0, index - 8), index + 1)
          .map((d: MarketDataPoint) => d.macd).filter(Boolean) as number[];
        macdSignal = calculateEMA(macdLine, 9);
      }
    }
    
    // Bandas de Bollinger
    let bollingerUpper = null;
    let bollingerLower = null;
    if (index >= 19 && sma20 !== null) {
      const mean = sma20;
      const variance = prices.slice(-20).reduce((acc: number, price: number) => 
        acc + Math.pow(price - mean, 2), 0
      ) / 20;
      const stdDev = Math.sqrt(variance);
      bollingerUpper = mean + (stdDev * 2);
      bollingerLower = mean - (stdDev * 2);
    }
    
    return {
      ...item,
      sma20,
      sma50,
      rsi,
      macd,
      macdSignal,
      bollingerUpper,
      bollingerLower
    };
  });
};

const TradingBot = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [marketData, setMarketData] = useState<MarketDataPoint[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [portfolio, setPortfolio] = useState<Portfolio>({
    balance: 10000,
    positions: [],
    totalPnL: 0,
    totalTrades: 0,
    winRate: 0
  });
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [timeframe, setTimeframe] = useState('1m');
  const [activeTab, setActiveTab] = useState('live');
  const [apiConnection, setApiConnection] = useState<ApiConnection>({
    status: 'disconnected',
    provider: 'binance',
    lastUpdate: null
  });
  
  // Trading settings
  const [tradingSettings, setTradingSettings] = useState({
    stopLossPercent: 2.0,
    takeProfitPercent: 4.0,
    maxPositions: 3,
    riskPerTrade: 2.0,
    autoExecute: false
  });

  // Backtesting state
  const [backtestResults, setBacktestResults] = useState<BacktestResults | null>(null);
  const [backtestSettings, setBacktestSettings] = useState({
    startDate: '2024-01-01',
    endDate: '2024-12-31',
    initialBalance: 10000,
    strategy: 'sma_cross'
  });

  // API Configuration
  const [apiConfig, setApiConfig] = useState({
    binance: {
      apiKey: '',
      apiSecret: '',
      testnet: true
    },
    alpaca: {
      apiKey: '',
      secretKey: '',
      paper: true
    }
  });

  const [indicators, setIndicators] = useState({
    sma20: true,
    sma50: true,
    rsi: true,
    macd: true,
    bollinger: true
  });

  const wsRef = useRef<NodeJS.Timeout | null>(null);

  // Enhanced market data generation for backtesting
  const generateHistoricalData = useCallback((days = 365): MarketDataPoint[] => {
    const data: MarketDataPoint[] = [];
    const startPrice = 45000;
    let currentPrice = startPrice;
    const volatility = 0.02;
    
    for (let i = 0; i < days * 24; i++) { // Hourly data
      const timestamp = Date.now() - (days * 24 - i) * 60 * 60 * 1000;
      const trend = Math.sin(i / 100) * 0.001;
      const randomWalk = (Math.random() - 0.5) * volatility;
      
      currentPrice *= (1 + trend + randomWalk);
      
      data.push({
        timestamp,
        time: new Date(timestamp).toLocaleString(),
        open: currentPrice * (1 + (Math.random() - 0.5) * 0.001),
        high: currentPrice * (1 + Math.random() * 0.002),
        low: currentPrice * (1 - Math.random() * 0.002),
        close: currentPrice,
        volume: Math.floor(Math.random() * 1000) + 100
      });
    }
    
    return data;
  }, []);

  // Real-time market data simulation
  const generateMarketData = useCallback((): MarketDataPoint[] => {
    const basePrice = 45000;
    const volatility = 0.02;
    const trend = Math.sin(Date.now() / 100000) * 0.001;
    
    return Array.from({ length: 100 }, (_, i) => {
      const timestamp = Date.now() - (99 - i) * 60000;
      const randomWalk = (Math.random() - 0.5) * volatility;
      const price = basePrice * (1 + trend + randomWalk + Math.sin(i / 10) * 0.005);
      
      return {
        timestamp,
        time: new Date(timestamp).toLocaleTimeString(),
        open: price * (1 + (Math.random() - 0.5) * 0.001),
        high: price * (1 + Math.random() * 0.002),
        low: price * (1 - Math.random() * 0.002),
        close: price,
        volume: Math.floor(Math.random() * 1000) + 100
      };
    });
  }, []);

  // Use the helper function for indicators
  const calculateIndicators = useCallback((data: MarketDataPoint[]) => {
    return calculateIndicatorsHelper(data);
  }, []);

  // Enhanced signal analysis with stop-loss consideration
  const analyzeSignals = useCallback((data: MarketDataPoint[]): Signal[] => {
    if (data.length < 2) return [];
    
    const latest = data[data.length - 1];
    const previous = data[data.length - 2];
    const newSignals: Signal[] = [];

    // SMA Cross Strategy
    if (latest.sma20 && latest.sma50 && previous.sma20 && previous.sma50) {
      if (previous.sma20 <= previous.sma50 && latest.sma20 > latest.sma50) {
        const stopLoss = latest.close * (1 - tradingSettings.stopLossPercent / 100);
        const takeProfit = latest.close * (1 + tradingSettings.takeProfitPercent / 100);
        
        newSignals.push({
          type: 'BUY',
          indicator: 'SMA Cross',
          strength: 'STRONG',
          price: latest.close,
          stopLoss,
          takeProfit,
          timestamp: latest.timestamp,
          description: 'SMA 20 cruzó por encima de SMA 50',
          riskReward: tradingSettings.takeProfitPercent / tradingSettings.stopLossPercent
        });
      } else if (previous.sma20 >= previous.sma50 && latest.sma20 < latest.sma50) {
        const stopLoss = latest.close * (1 + tradingSettings.stopLossPercent / 100);
        const takeProfit = latest.close * (1 - tradingSettings.takeProfitPercent / 100);
        
        newSignals.push({
          type: 'SELL',
          indicator: 'SMA Cross',
          strength: 'STRONG',
          price: latest.close,
          stopLoss,
          takeProfit,
          timestamp: latest.timestamp,
          description: 'SMA 20 cruzó por debajo de SMA 50',
          riskReward: tradingSettings.takeProfitPercent / tradingSettings.stopLossPercent
        });
      }
    }

    // MACD Strategy
    if (latest.macd && latest.macdSignal && previous.macd && previous.macdSignal) {
      if (previous.macd <= previous.macdSignal && latest.macd > latest.macdSignal && latest.macd < 0) {
        const stopLoss = latest.close * (1 - tradingSettings.stopLossPercent / 100);
        const takeProfit = latest.close * (1 + tradingSettings.takeProfitPercent / 100);
        
        newSignals.push({
          type: 'BUY',
          indicator: 'MACD',
          strength: 'MEDIUM',
          price: latest.close,
          stopLoss,
          takeProfit,
          timestamp: latest.timestamp,
          description: 'MACD cruzó por encima de la señal',
          riskReward: tradingSettings.takeProfitPercent / tradingSettings.stopLossPercent
        });
      }
    }

    // RSI Strategy
    if (latest.rsi) {
      if (latest.rsi < 30) {
        const stopLoss = latest.close * (1 - tradingSettings.stopLossPercent / 100);
        const takeProfit = latest.close * (1 + tradingSettings.takeProfitPercent / 100);
        
        newSignals.push({
          type: 'BUY',
          indicator: 'RSI',
          strength: 'MEDIUM',
          price: latest.close,
          stopLoss,
          takeProfit,
          timestamp: latest.timestamp,
          description: `RSI en sobreventa (${latest.rsi.toFixed(2)})`,
          riskReward: tradingSettings.takeProfitPercent / tradingSettings.stopLossPercent
        });
      } else if (latest.rsi > 70) {
        const stopLoss = latest.close * (1 + tradingSettings.stopLossPercent / 100);
        const takeProfit = latest.close * (1 - tradingSettings.takeProfitPercent / 100);
        
        newSignals.push({
          type: 'SELL',
          indicator: 'RSI',
          strength: 'MEDIUM',
          price: latest.close,
          stopLoss,
          takeProfit,
          timestamp: latest.timestamp,
          description: `RSI en sobrecompra (${latest.rsi.toFixed(2)})`,
          riskReward: tradingSettings.takeProfitPercent / tradingSettings.stopLossPercent
        });
      }
    }

    return newSignals;
  }, [tradingSettings]);

  // Enhanced position management with stop-loss
  const checkStopLossAndTakeProfit = useCallback(() => {
    if (marketData.length === 0) return;
    
    const currentPrice = marketData[marketData.length - 1].close;
    
    setPortfolio(prev => {
      const updatedPositions = prev.positions.map(position => {
        let shouldClose = false;
        let reason = '';
        
        if (position.type === 'LONG') {
          if (currentPrice <= position.stopLoss) {
            shouldClose = true;
            reason = 'Stop Loss';
          } else if (currentPrice >= position.takeProfit) {
            shouldClose = true;
            reason = 'Take Profit';
          }
        } else if (position.type === 'SHORT') {
          if (currentPrice >= position.stopLoss) {
            shouldClose = true;
            reason = 'Stop Loss';
          } else if (currentPrice <= position.takeProfit) {
            shouldClose = true;
            reason = 'Take Profit';
          }
        }
        
        if (shouldClose) {
          const pnl = position.type === 'LONG' 
            ? (currentPrice - position.entryPrice) * position.shares
            : (position.entryPrice - currentPrice) * position.shares;
          
          return { ...position, status: 'closed' as const, exitPrice: currentPrice, pnl, reason };
        }
        
        return position;
      });
      
      const closedPositions = updatedPositions.filter(p => p.status === 'closed');
      const openPositions = updatedPositions.filter(p => p.status !== 'closed');
      
      if (closedPositions.length > 0) {
        const totalPnL = closedPositions.reduce((sum, p) => sum + (p.pnl || 0), 0);
        const winningTrades = closedPositions.filter(p => (p.pnl || 0) > 0).length;
        
        return {
          ...prev,
          positions: openPositions,
          balance: prev.balance + totalPnL,
          totalPnL: prev.totalPnL + totalPnL,
          totalTrades: prev.totalTrades + closedPositions.length,
          winRate: ((prev.totalTrades > 0 ? (prev.winRate * prev.totalTrades) + winningTrades : winningTrades) / (prev.totalTrades + closedPositions.length)) * 100
        };
      }
      
      return prev;
    });
  }, [marketData]);

  // Backtesting engine
  const runBacktest = useCallback(() => {
    const historicalData = generateHistoricalData(365);
    const dataWithIndicators = calculateIndicators(historicalData);
    
    let balance = backtestSettings.initialBalance;
    let positions: any[] = [];
    let trades: any[] = [];
    let equity = [{ date: dataWithIndicators[0]?.time, value: balance }];
    
    for (let i = 50; i < dataWithIndicators.length; i++) {
      const currentBar = dataWithIndicators[i];
      const signals = analyzeSignals(dataWithIndicators.slice(0, i + 1));
      
      // Check for stop-loss/take-profit on existing positions
      positions = positions.map(pos => {
        let shouldClose = false;
        let reason = '';
        
        if (pos.type === 'LONG') {
          if (currentBar.close <= pos.stopLoss) {
            shouldClose = true;
            reason = 'Stop Loss';
          } else if (currentBar.close >= pos.takeProfit) {
            shouldClose = true;
            reason = 'Take Profit';
          }
        }
        
        if (shouldClose) {
          const pnl = (currentBar.close - pos.entryPrice) * pos.shares;
          balance += pnl;
          trades.push({ ...pos, exitPrice: currentBar.close, pnl, reason, exitTime: currentBar.time });
          return null;
        }
        
        return pos;
      }).filter(Boolean);
      
      // Process new signals
      signals.forEach(signal => {
        if (positions.length < tradingSettings.maxPositions && balance > 1000) {
          const riskAmount = balance * (tradingSettings.riskPerTrade / 100);
          const shares = riskAmount / (signal.price * (tradingSettings.stopLossPercent / 100));
          const orderValue = shares * signal.price;
          
          if (balance >= orderValue) {
            balance -= orderValue;
            positions.push({
              type: signal.type === 'BUY' ? 'LONG' : 'SHORT',
              shares,
              entryPrice: signal.price,
              stopLoss: signal.stopLoss,
              takeProfit: signal.takeProfit,
              timestamp: signal.timestamp
            });
          }
        }
      });
      
      // Calculate current equity
      const positionValue = positions.reduce((sum, pos) => {
        const currentValue = pos.type === 'LONG' 
          ? (currentBar.close - pos.entryPrice) * pos.shares
          : (pos.entryPrice - currentBar.close) * pos.shares;
        return sum + currentValue;
      }, 0);
      
      if (i % 24 === 0) { // Daily equity points
        equity.push({
          date: currentBar.time,
          value: balance + positionValue
        });
      }
    }
    
    const totalReturn = ((balance - backtestSettings.initialBalance) / backtestSettings.initialBalance) * 100;
    const winningTrades = trades.filter(t => t.pnl > 0).length;
    const winRate = trades.length > 0 ? (winningTrades / trades.length) * 100 : 0;
    const maxDrawdown = calculateMaxDrawdown(equity);
    
    setBacktestResults({
      totalReturn,
      winRate,
      totalTrades: trades.length,
      maxDrawdown,
      finalBalance: balance,
      trades: trades.slice(-10), // Last 10 trades
      equity
    });
  }, [backtestSettings, tradingSettings, generateHistoricalData, calculateIndicators, analyzeSignals]);

  const calculateMaxDrawdown = (equity: { date: string; value: number }[]): number => {
    let maxDrawdown = 0;
    let peak = equity[0]?.value || 0;
    
    equity.forEach((point: { date: string; value: number }) => {
      if (point.value > peak) {
        peak = point.value;
      }
      const drawdown = ((peak - point.value) / peak) * 100;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    });
    
    return maxDrawdown;
  };

  // Real API connections
  const binanceAPIRef = useRef<any>(null);
  const alpacaAPIRef = useRef<any>(null);
  const wsConnectionRef = useRef<any>(null);

  // Initialize API connections based on configuration
  const initializeAPIs = useCallback(() => {
    // Check if we have API keys from environment
    const binanceKey = process.env.REACT_APP_BINANCE_API_KEY;
    const binanceSecret = process.env.REACT_APP_BINANCE_SECRET_KEY;
    const alpacaKey = process.env.REACT_APP_ALPACA_API_KEY;
    const alpacaSecret = process.env.REACT_APP_ALPACA_SECRET_KEY;

    if (binanceKey && binanceSecret && binanceKey !== 'tu_binance_api_key' && binanceSecret !== 'tu_binance_secret_key') {
      binanceAPIRef.current = new BinanceAPI(binanceKey, binanceSecret, process.env.REACT_APP_USE_TESTNET === 'true');
      console.log('✅ Binance API initialized with real credentials from .env');
    } else {
      binanceAPIRef.current = new BinanceAPI('', '', true); // Simulation mode
      console.log('⚠️ Binance API initialized in simulation mode (no valid keys in .env)');
    }

    if (alpacaKey && alpacaSecret && alpacaKey !== 'tu_alpaca_key' && alpacaSecret !== 'tu_alpaca_secret') {
      alpacaAPIRef.current = new AlpacaAPI(alpacaKey, alpacaSecret, true);
      console.log('✅ Alpaca API initialized with real credentials from .env');
    } else {
      alpacaAPIRef.current = new AlpacaAPI('', '', true); // Simulation mode
      console.log('⚠️ Alpaca API initialized in simulation mode (no valid keys in .env)');
    }
  }, []); // Remove apiConfig dependency to avoid infinite loop

  // Connect to real-time data
  const connectToRealTimeData = useCallback(() => {
    const binanceKey = process.env.REACT_APP_BINANCE_API_KEY;
    const binanceSecret = process.env.REACT_APP_BINANCE_SECRET_KEY;
    const isRealAPI = binanceKey && binanceSecret && binanceKey !== 'tu_binance_api_key' && binanceSecret !== 'tu_binance_secret_key';
    
    if (isRealAPI && binanceAPIRef.current) {
      setApiConnection(prev => ({ ...prev, status: 'connecting' }));
      
      // Convert symbol to lowercase for WebSocket (BTCUSDT -> btcusdt)
      const symbol = selectedSymbol.toLowerCase();
      
      // Connect to real Binance WebSocket with enhanced error handling
      try {
        wsConnectionRef.current = binanceAPIRef.current.connectWebSocket(symbol, (priceData: any) => {
          const newDataPoint: MarketDataPoint = {
            timestamp: priceData.timestamp,
            time: priceData.time,
            open: priceData.price * 0.999, // Simulate OHLC from price
            high: priceData.high || priceData.price * 1.001,
            low: priceData.low || priceData.price * 0.999,
            close: priceData.price,
            volume: priceData.volume || Math.random() * 1000 + 100
          };

          setMarketData(prev => {
            const updated = [...prev.slice(-99), newDataPoint];
            return calculateIndicators(updated);
          });

          // Update connection status based on data source
          const connectionStatus = 'connected';
          let providerType: 'websocket' | 'polling' | 'simulation' = 'simulation';
          
          if (priceData.isRealData) {
            if (priceData.source === 'WEBSOCKET') {
              providerType = 'websocket';
            } else if (priceData.source === 'HTTP_POLLING') {
              providerType = 'polling';
            }
          }
          
          setApiConnection(prev => ({ 
            ...prev, 
            status: connectionStatus,
            lastUpdate: new Date().toLocaleTimeString(),
            provider: providerType
          }));
        });

        console.log(`🚀 Attempting to connect to REAL Binance data for ${selectedSymbol}`);
      } catch (error) {
        console.error('❌ Error setting up real API connection:', error);
        setApiConnection(prev => ({ ...prev, status: 'error' }));
        // Fallback to simulation
        startSimulationMode();
      }
    } else {
      console.log('📊 Starting simulation mode (no valid API keys in .env)');
      startSimulationMode();
    }
  }, [selectedSymbol]); // Remove other dependencies to avoid infinite loop

  // Simulation mode for when no API keys are available
  const startSimulationMode = useCallback(() => {
    setApiConnection(prev => ({ 
      ...prev, 
      status: 'connected',
      lastUpdate: new Date().toLocaleTimeString()
    }));

    // Simulate real-time data updates
    wsConnectionRef.current = setInterval(() => {
      const newData = generateMarketData();
      const dataWithIndicators = calculateIndicators(newData);
      
      setMarketData(dataWithIndicators);
      setApiConnection(prev => ({ 
        ...prev, 
        lastUpdate: new Date().toLocaleTimeString()
      }));
    }, 2000);
  }, []); // Remove dependencies to avoid infinite loop

  // Disconnect from APIs
  const disconnectFromAPI = useCallback(() => {
    if (wsConnectionRef.current) {
      if (typeof wsConnectionRef.current === 'number') {
        clearInterval(wsConnectionRef.current); // Simulation interval
      } else if (wsConnectionRef.current.close) {
        wsConnectionRef.current.close(); // Real WebSocket
      }
      wsConnectionRef.current = null;
    }

    if (binanceAPIRef.current && binanceAPIRef.current.disconnect) {
      binanceAPIRef.current.disconnect();
    }

    setApiConnection(prev => ({ ...prev, status: 'disconnected', lastUpdate: null }));
    console.log('🔌 Disconnected from all data sources');
  }, []);

  // Get initial historical data
  const loadInitialData = useCallback(async () => {
    const binanceKey = process.env.REACT_APP_BINANCE_API_KEY;
    const binanceSecret = process.env.REACT_APP_BINANCE_SECRET_KEY;
    const isRealAPI = binanceKey && binanceSecret && binanceKey !== 'tu_binance_api_key' && binanceSecret !== 'tu_binance_secret_key';
    
    if (isRealAPI && binanceAPIRef.current) {
      try {
        // Use symbol directly (already in correct BTCUSDT format)
        const symbol = selectedSymbol;
        const klines = await binanceAPIRef.current.getKlines(symbol, '1m', 100);
        
        const historicalData = klines.map((kline: any) => ({
          ...kline,
          time: new Date(kline.timestamp).toLocaleTimeString()
        }));
        
        const dataWithIndicators = calculateIndicators(historicalData);
        setMarketData(dataWithIndicators);
        
        console.log(`📈 Loaded ${historicalData.length} real historical data points for ${symbol}`);
        return true;
      } catch (error) {
        console.error('❌ Error loading real historical data:', error);
        return false;
      }
    } else {
      // Use simulated data
      const simulatedData = generateMarketData();
      const dataWithIndicators = calculateIndicators(simulatedData);
      setMarketData(dataWithIndicators);
      console.log('📊 Loaded simulated historical data (no valid API keys in .env)');
      return true;
    }
  }, [selectedSymbol]); // Remove other dependencies to avoid infinite loop

  // Initialize APIs on mount
  useEffect(() => {
    initializeAPIs();
  }, []); // Run only once on mount

  // Handle bot start/stop
  useEffect(() => {
    if (isRunning) {
      loadInitialData().then(success => {
        if (success) {
          connectToRealTimeData();
        }
      });
    } else {
      disconnectFromAPI();
    }

    return () => {
      disconnectFromAPI();
    };
  }, [isRunning]); // Only depend on isRunning

  // Handle symbol change - reconnect with new symbol
  useEffect(() => {
    if (isRunning) {
      disconnectFromAPI();
      setTimeout(() => {
        loadInitialData().then(success => {
          if (success) {
            connectToRealTimeData();
          }
        });
      }, 500);
    }
  }, [selectedSymbol]); // Only depend on selectedSymbol

  // Analyze signals when market data updates
  useEffect(() => {
    if (marketData.length > 1) {
      const newSignals = analyzeSignals(marketData);
      if (newSignals.length > 0) {
        setSignals(prev => [...newSignals, ...prev].slice(0, 20));
        
        // Auto-execute if enabled
        if (tradingSettings.autoExecute && portfolio.positions.length < tradingSettings.maxPositions) {
          newSignals.forEach(signal => executeOrder(signal));
        }
      }
    }
  }, [marketData]); // Only depend on marketData

  // Check stop-loss/take-profit when market data updates
  useEffect(() => {
    if (isRunning && portfolio.positions.length > 0 && marketData.length > 0) {
      checkStopLossAndTakeProfit();
    }
  }, [marketData, isRunning]); // Only essential dependencies

  // Clean up on unmount
  useEffect(() => {
    return () => {
      disconnectFromAPI();
    };
  }, []);

  // Initialize
  useEffect(() => {
    const initialData = generateMarketData();
    const dataWithIndicators = calculateIndicators(initialData);
    setMarketData(dataWithIndicators);
  }, [generateMarketData, calculateIndicators]);

  const executeOrder = (signal: Signal) => {
    const riskAmount = portfolio.balance * (tradingSettings.riskPerTrade / 100);
    const shares = riskAmount / (signal.price * (tradingSettings.stopLossPercent / 100));
    const orderValue = shares * signal.price;
    
    if (portfolio.balance >= orderValue && portfolio.positions.length < tradingSettings.maxPositions) {
      setPortfolio(prev => ({
        ...prev,
        balance: prev.balance - orderValue,
        positions: [...prev.positions, {
          symbol: selectedSymbol,
          type: signal.type === 'BUY' ? 'LONG' : 'SHORT',
          shares,
          entryPrice: signal.price,
          stopLoss: signal.stopLoss,
          takeProfit: signal.takeProfit,
          timestamp: signal.timestamp,
          status: 'open'
        }]
      }));
    }
  };

  const latestPrice = marketData.length > 0 ? marketData[marketData.length - 1].close : 0;
  const priceChange = marketData.length > 1 ? 
    ((latestPrice - marketData[marketData.length - 2].close) / marketData[marketData.length - 2].close) * 100 : 0;

  return (
    <div className="min-h-screen bg-gray-900 text-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Bot de Trading Profesional</h1>
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`flex items-center px-4 py-2 rounded-lg font-medium ${
                isRunning 
                  ? 'bg-red-600 hover:bg-red-700' 
                  : 'bg-green-600 hover:bg-green-700'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4 mr-2" /> : <Play className="w-4 h-4 mr-2" />}
              {isRunning ? 'Pausar' : 'Iniciar'} Bot
            </button>
            
            <div className={`px-3 py-1 rounded-full text-sm ${
              isRunning ? 'bg-green-900 text-green-300' : 'bg-gray-700 text-gray-300'
            }`}>
              {isRunning ? 'Activo' : 'Pausado'}
            </div>

            <div className={`flex items-center px-3 py-1 rounded-full text-sm ${
              apiConnection.status === 'connected' ? 'bg-green-900 text-green-300' : 
              apiConnection.status === 'connecting' ? 'bg-yellow-900 text-yellow-300' :
              apiConnection.status === 'error' ? 'bg-red-900 text-red-300' :
              'bg-gray-700 text-gray-300'
            }`}>
              {apiConnection.status === 'connected' ? <Wifi className="w-4 h-4 mr-1" /> : <WifiOff className="w-4 h-4 mr-1" />}
              {apiConnection.status === 'connected' && apiConnection.provider === 'websocket' && '🔗 WebSocket'}
              {apiConnection.status === 'connected' && apiConnection.provider === 'polling' && '📡 HTTP Polling'}
              {apiConnection.status === 'connected' && apiConnection.provider === 'simulation' && '🎮 Simulation'}
              {apiConnection.status === 'connecting' && '🔄 Connecting...'}
              {apiConnection.status === 'error' && '❌ Error'}
              {apiConnection.status === 'disconnected' && '⚫ Disconnected'}
            </div>

            <div className={`flex items-center px-3 py-1 rounded-full text-sm ${
              (process.env.REACT_APP_BINANCE_API_KEY && 
               process.env.REACT_APP_BINANCE_API_KEY !== 'tu_binance_api_key') 
                ? 'bg-blue-900 text-blue-300' 
                : 'bg-orange-900 text-orange-300'
            }`}>
              {(process.env.REACT_APP_BINANCE_API_KEY && 
                process.env.REACT_APP_BINANCE_API_KEY !== 'tu_binance_api_key') ? (
                <>
                  <Activity className="w-4 h-4 mr-1" />
                  Binance Real
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4 mr-1" />
                  Simulación
                </>
              )}
            </div>

            {(process.env.REACT_APP_ALPACA_API_KEY && 
              process.env.REACT_APP_ALPACA_API_KEY !== 'tu_alpaca_key') && (
              <div className="flex items-center px-3 py-1 rounded-full text-sm bg-purple-900 text-purple-300">
                <Activity className="w-4 h-4 mr-1" />
                Alpaca Real
              </div>
            )}

            {apiConnection.lastUpdate && (
              <div className="text-sm text-gray-400 flex items-center">
                <div className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></div>
                Última actualización: {apiConnection.lastUpdate}
              </div>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <div className="flex space-x-4 border-b border-gray-700">
            {[
              { id: 'live', label: 'Trading Live', icon: Activity },
              { id: 'backtest', label: 'Backtesting', icon: TestTube },
              { id: 'settings', label: 'Configuración', icon: Settings },
              { id: 'api', label: 'API Config', icon: Database }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center px-4 py-2 border-b-2 transition-colors ${
                  activeTab === tab.id 
                    ? 'border-blue-500 text-blue-400' 
                    : 'border-transparent text-gray-400 hover:text-white'
                }`}
              >
                <tab.icon className="w-4 h-4 mr-2" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Trading Tab */}
        {activeTab === 'live' && (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">Precio Actual ({selectedSymbol})</p>
                    <p className="text-2xl font-bold">${latestPrice.toFixed(2)}</p>
                  </div>
                  <DollarSign className="w-8 h-8 text-blue-500" />
                </div>
                <div className={`flex items-center mt-2 ${priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {priceChange >= 0 ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                  <span className="text-sm">{priceChange.toFixed(2)}%</span>
                </div>
              </div>

              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">Balance</p>
                    <p className="text-2xl font-bold">${portfolio.balance.toFixed(2)}</p>
                  </div>
                  <Activity className="w-8 h-8 text-green-500" />
                </div>
                <p className="text-xs text-gray-400 mt-1">PnL: ${portfolio.totalPnL.toFixed(2)}</p>
              </div>

              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">Posiciones</p>
                    <p className="text-2xl font-bold">{portfolio.positions.length}</p>
                  </div>
                  <BarChart3 className="w-8 h-8 text-purple-500" />
                </div>
                <p className="text-xs text-gray-400 mt-1">Max: {tradingSettings.maxPositions}</p>
              </div>

              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">Win Rate</p>
                    <p className="text-2xl font-bold">{portfolio.winRate.toFixed(1)}%</p>
                  </div>
                  <Shield className="w-8 h-8 text-yellow-500" />
                </div>
                <p className="text-xs text-gray-400 mt-1">Trades: {portfolio.totalTrades}</p>
              </div>

              <div className="bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">Señales</p>
                    <p className="text-2xl font-bold">{signals.length}</p>
                  </div>
                  <AlertTriangle className="w-8 h-8 text-orange-500" />
                </div>
                <p className="text-xs text-gray-400 mt-1">Últimas 24h</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Chart */}
              <div className="lg:col-span-2 bg-gray-800 p-6 rounded-lg">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold">{selectedSymbol} - {timeframe}</h2>
                  <div className="flex space-x-2">
                    <select 
                      value={selectedSymbol}
                      onChange={(e) => setSelectedSymbol(e.target.value)}
                      className="bg-gray-700 px-3 py-1 rounded text-sm"
                    >
                      <option value="BTCUSDT">BTC/USDT</option>
                      <option value="ETHUSDT">ETH/USDT</option>
                      <option value="ADAUSDT">ADA/USDT</option>
                      <option value="BNBUSDT">BNB/USDT</option>
                      <option value="SOLUSDT">SOL/USDT</option>
                    </select>
                    <select 
                      value={timeframe}
                      onChange={(e) => setTimeframe(e.target.value)}
                      className="bg-gray-700 px-3 py-1 rounded text-sm"
                    >
                      <option value="1m">1m</option>
                      <option value="5m">5m</option>
                      <option value="1h">1h</option>
                      <option value="1d">1d</option>
                    </select>
                  </div>
                </div>
                
                <ResponsiveContainer width="100%" height={400}>
                  <LineChart data={marketData.slice(-50)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis dataKey="time" stroke="#9CA3AF" />
                    <YAxis stroke="#9CA3AF" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1F2937', 
                        border: '1px solid #374151',
                        borderRadius: '8px'
                      }} 
                    />
                    <Legend />
                    <Line type="monotone" dataKey="close" stroke="#3B82F6" strokeWidth={2} dot={false} name="Precio" />
                    {indicators.sma20 && (
                      <Line type="monotone" dataKey="sma20" stroke="#10B981" strokeWidth={1} dot={false} name="SMA 20" />
                    )}
                    {indicators.sma50 && (
                      <Line type="monotone" dataKey="sma50" stroke="#F59E0B" strokeWidth={1} dot={false} name="SMA 50" />
                    )}
                    {indicators.bollinger && (
                      <>
                        <Line type="monotone" dataKey="bollingerUpper" stroke="#8B5CF6" strokeWidth={1} dot={false} name="BB Superior" />
                        <Line type="monotone" dataKey="bollingerLower" stroke="#8B5CF6" strokeWidth={1} dot={false} name="BB Inferior" />
                      </>
                    )}
                  </LineChart>
                </ResponsiveContainer>

                {/* Position markers */}
                {portfolio.positions.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <h3 className="text-sm font-medium text-gray-400">Posiciones Activas:</h3>
                    {portfolio.positions.map((position, index) => (
                      <div key={index} className="flex items-center justify-between bg-gray-700 p-3 rounded">
                        <div className="flex items-center space-x-3">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${
                            position.type === 'LONG' ? 'bg-green-600' : 'bg-red-600'
                          }`}>
                            {position.type}
                          </span>
                          <span className="text-sm">{position.shares.toFixed(4)} @ ${position.entryPrice.toFixed(2)}</span>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-400">
                            SL: ${position.stopLoss.toFixed(2)} | TP: ${position.takeProfit.toFixed(2)}
                          </div>
                          <div className={`text-sm font-bold ${
                            ((latestPrice - position.entryPrice) * position.shares) >= 0 ? 'text-green-400' : 'text-red-400'
                          }`}>
                            ${((latestPrice - position.entryPrice) * position.shares).toFixed(2)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Signals Panel */}
              <div className="bg-gray-800 p-6 rounded-lg">
                <h2 className="text-xl font-semibold mb-4">Señales de Trading</h2>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {signals.map((signal, index) => (
                    <div 
                      key={index}
                      className={`p-4 rounded-lg border-l-4 ${
                        signal.type === 'BUY' 
                          ? 'bg-green-900/20 border-green-500' 
                          : 'bg-red-900/20 border-red-500'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className={`font-bold ${
                          signal.type === 'BUY' ? 'text-green-400' : 'text-red-400'
                        }`}>
                          {signal.type}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(signal.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-sm text-gray-300 mb-2">{signal.description}</p>
                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span>Precio:</span>
                          <span>${signal.price.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Stop Loss:</span>
                          <span className="text-red-400">${signal.stopLoss.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Take Profit:</span>
                          <span className="text-green-400">${signal.takeProfit.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>R/R:</span>
                          <span>{signal.riskReward.toFixed(2)}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <span className="text-xs bg-gray-700 px-2 py-1 rounded">
                          {signal.indicator}
                        </span>
                        <button
                          onClick={() => executeOrder(signal)}
                          disabled={portfolio.positions.length >= tradingSettings.maxPositions}
                          className={`text-xs px-3 py-1 rounded ${
                            portfolio.positions.length >= tradingSettings.maxPositions
                              ? 'bg-gray-600 cursor-not-allowed'
                              : signal.type === 'BUY'
                              ? 'bg-green-600 hover:bg-green-700'
                              : 'bg-red-600 hover:bg-red-700'
                          }`}
                        >
                          Ejecutar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Backtesting Tab */}
        {activeTab === 'backtest' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-gray-800 p-6 rounded-lg">
                <h3 className="text-lg font-semibold mb-4">Configuración del Backtest</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Fecha Inicio</label>
                    <input
                      type="date"
                      value={backtestSettings.startDate}
                      onChange={(e) => setBacktestSettings(prev => ({...prev, startDate: e.target.value}))}
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Fecha Fin</label>
                    <input
                      type="date"
                      value={backtestSettings.endDate}
                      onChange={(e) => setBacktestSettings(prev => ({...prev, endDate: e.target.value}))}
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Balance Inicial</label>
                    <input
                      type="number"
                      value={backtestSettings.initialBalance}
                      onChange={(e) => setBacktestSettings(prev => ({...prev, initialBalance: Number(e.target.value)}))}
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Estrategia</label>
                    <select
                      value={backtestSettings.strategy}
                      onChange={(e) => setBacktestSettings(prev => ({...prev, strategy: e.target.value}))}
                      className="w-full bg-gray-700 p-2 rounded"
                    >
                      <option value="sma_cross">SMA Cross</option>
                      <option value="rsi_mean_reversion">RSI Mean Reversion</option>
                      <option value="macd_momentum">MACD Momentum</option>
                      <option value="combined">Estrategia Combinada</option>
                    </select>
                  </div>
                  <button
                    onClick={runBacktest}
                    className="w-full bg-blue-600 hover:bg-blue-700 py-2 px-4 rounded font-medium"
                  >
                    Ejecutar Backtest
                  </button>
                </div>
              </div>

              {backtestResults && (
                <div className="lg:col-span-2 space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gray-800 p-4 rounded-lg">
                      <p className="text-gray-400 text-sm">Retorno Total</p>
                      <p className={`text-xl font-bold ${backtestResults.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {backtestResults.totalReturn.toFixed(2)}%
                      </p>
                    </div>
                    <div className="bg-gray-800 p-4 rounded-lg">
                      <p className="text-gray-400 text-sm">Win Rate</p>
                      <p className="text-xl font-bold text-blue-400">{backtestResults.winRate.toFixed(1)}%</p>
                    </div>
                    <div className="bg-gray-800 p-4 rounded-lg">
                      <p className="text-gray-400 text-sm">Total Trades</p>
                      <p className="text-xl font-bold">{backtestResults.totalTrades}</p>
                    </div>
                    <div className="bg-gray-800 p-4 rounded-lg">
                      <p className="text-gray-400 text-sm">Max Drawdown</p>
                      <p className="text-xl font-bold text-red-400">{backtestResults.maxDrawdown.toFixed(2)}%</p>
                    </div>
                  </div>

                  <div className="bg-gray-800 p-6 rounded-lg">
                    <h3 className="text-lg font-semibold mb-4">Curva de Equity</h3>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={backtestResults.equity}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis dataKey="date" stroke="#9CA3AF" />
                        <YAxis stroke="#9CA3AF" />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: '#1F2937', 
                            border: '1px solid #374151',
                            borderRadius: '8px'
                          }} 
                        />
                        <Line type="monotone" dataKey="value" stroke="#3B82F6" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="bg-gray-800 p-6 rounded-lg">
                    <h3 className="text-lg font-semibold mb-4">Últimos Trades</h3>
                    <div className="space-y-2">
                      {backtestResults.trades.map((trade: any, index: number) => (
                        <div key={index} className="flex items-center justify-between bg-gray-700 p-3 rounded">
                          <div className="flex items-center space-x-3">
                            <span className={`px-2 py-1 rounded text-xs font-bold ${
                              trade.type === 'LONG' ? 'bg-green-600' : 'bg-red-600'
                            }`}>
                              {trade.type}
                            </span>
                            <span className="text-sm">${trade.entryPrice.toFixed(2)} → ${trade.exitPrice.toFixed(2)}</span>
                          </div>
                          <div className="text-right">
                            <div className={`text-sm font-bold ${trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              ${trade.pnl.toFixed(2)}
                            </div>
                            <div className="text-xs text-gray-400">{trade.reason}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-lg font-semibold mb-4">Gestión de Riesgo</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Stop Loss (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={tradingSettings.stopLossPercent}
                    onChange={(e) => setTradingSettings(prev => ({...prev, stopLossPercent: Number(e.target.value)}))}
                    className="w-full bg-gray-700 p-2 rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Take Profit (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={tradingSettings.takeProfitPercent}
                    onChange={(e) => setTradingSettings(prev => ({...prev, takeProfitPercent: Number(e.target.value)}))}
                    className="w-full bg-gray-700 p-2 rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Riesgo por Trade (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={tradingSettings.riskPerTrade}
                    onChange={(e) => setTradingSettings(prev => ({...prev, riskPerTrade: Number(e.target.value)}))}
                    className="w-full bg-gray-700 p-2 rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Máximo de Posiciones</label>
                  <input
                    type="number"
                    value={tradingSettings.maxPositions}
                    onChange={(e) => setTradingSettings(prev => ({...prev, maxPositions: Number(e.target.value)}))}
                    className="w-full bg-gray-700 p-2 rounded"
                  />
                </div>
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    checked={tradingSettings.autoExecute}
                    onChange={(e) => setTradingSettings(prev => ({...prev, autoExecute: e.target.checked}))}
                    className="mr-2"
                  />
                  <label className="text-sm">Ejecución Automática</label>
                </div>
              </div>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-lg font-semibold mb-4">Indicadores Técnicos</h3>
              <div className="space-y-3">
                {Object.entries(indicators).map(([key, value]) => (
                  <div key={key} className="flex items-center justify-between">
                    <label className="text-sm capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
                    <input
                      type="checkbox"
                      checked={value}
                      onChange={(e) => setIndicators(prev => ({
                        ...prev,
                        [key]: e.target.checked
                      }))}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* API Configuration Tab */}
        {activeTab === 'api' && (
          <div className="space-y-6">
            {/* API Status Detection */}
            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <Database className="w-5 h-5 mr-2" />
                Estado de APIs Detectadas
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 bg-gray-700 rounded">
                  <span className="font-medium">Binance API</span>
                  <div className="flex items-center">
                    {(process.env.REACT_APP_BINANCE_API_KEY && 
                      process.env.REACT_APP_BINANCE_API_KEY !== 'tu_binance_api_key') ? (
                      <>
                        <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                        <span className="text-green-400 text-sm">Configurada</span>
                      </>
                    ) : (
                      <>
                        <div className="w-2 h-2 bg-red-500 rounded-full mr-2"></div>
                        <span className="text-red-400 text-sm">No configurada</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-700 rounded">
                  <span className="font-medium">Alpaca API</span>
                  <div className="flex items-center">
                    {(process.env.REACT_APP_ALPACA_API_KEY && 
                      process.env.REACT_APP_ALPACA_API_KEY !== 'tu_alpaca_key') ? (
                      <>
                        <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                        <span className="text-green-400 text-sm">Configurada</span>
                      </>
                    ) : (
                      <>
                        <div className="w-2 h-2 bg-orange-500 rounded-full mr-2"></div>
                        <span className="text-orange-400 text-sm">No configurada</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-4 p-3 bg-blue-900 bg-opacity-30 border border-blue-600 rounded">
                <p className="text-blue-300 text-sm">
                  <strong>📝 Configuración detectada en .env:</strong><br/>
                  • Binance: {process.env.REACT_APP_BINANCE_API_KEY ? '✅ Key detectada' : '❌ No detectada'}<br/>
                  • Alpaca: {process.env.REACT_APP_ALPACA_API_KEY ? '✅ Key detectada' : '❌ No detectada'}<br/>
                  • Testnet: {process.env.REACT_APP_USE_TESTNET === 'true' ? '✅ Habilitado' : '❌ Deshabilitado'}
                </p>
              </div>

              <div className="mt-4 p-3 bg-yellow-900 bg-opacity-30 border border-yellow-600 rounded">
                <p className="text-yellow-300 text-sm">
                  <strong>🔄 Sistema de Respaldo Automático:</strong><br/>
                  • WebSocket → HTTP Polling → Simulación<br/>
                  • Si el WebSocket falla, cambia automáticamente a HTTP polling<br/>
                  • Si HTTP falla, usa datos simulados para mantener funcionando el bot<br/>
                  • Los datos reales de Binance pueden desconectarse ocasionalmente (normal)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-gray-800 p-6 rounded-lg">
                <h3 className="text-lg font-semibold mb-4">Binance API</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">API Key</label>
                    <input
                      type="password"
                      value={apiConfig.binance.apiKey}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        binance: {...prev.binance, apiKey: e.target.value}
                      }))}
                      placeholder="Tu API Key de Binance"
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">API Secret</label>
                    <input
                      type="password"
                      value={apiConfig.binance.apiSecret}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        binance: {...prev.binance, apiSecret: e.target.value}
                      }))}
                      placeholder="Tu API Secret de Binance"
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={apiConfig.binance.testnet}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        binance: {...prev.binance, testnet: e.target.checked}
                      }))}
                      className="mr-2"
                    />
                    <label className="text-sm">Usar Testnet</label>
                  </div>
                </div>
              </div>

              <div className="bg-gray-800 p-6 rounded-lg">
                <h3 className="text-lg font-semibold mb-4">Alpaca API</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">API Key</label>
                    <input
                      type="password"
                      value={apiConfig.alpaca.apiKey}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        alpaca: {...prev.alpaca, apiKey: e.target.value}
                      }))}
                      placeholder="Tu API Key de Alpaca"
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Secret Key</label>
                    <input
                      type="password"
                      value={apiConfig.alpaca.secretKey}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        alpaca: {...prev.alpaca, secretKey: e.target.value}
                      }))}
                      placeholder="Tu Secret Key de Alpaca"
                      className="w-full bg-gray-700 p-2 rounded"
                    />
                  </div>
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={apiConfig.alpaca.paper}
                      onChange={(e) => setApiConfig(prev => ({
                        ...prev,
                        alpaca: {...prev.alpaca, paper: e.target.checked}
                      }))}
                      className="mr-2"
                    />
                    <label className="text-sm">Paper Trading</label>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-800 p-6 rounded-lg">
              <h3 className="text-lg font-semibold mb-4">Conexión API</h3>
              <div className="flex items-center space-x-4 mb-4">
                <select
                  value={apiConnection.provider}
                  onChange={(e) => setApiConnection(prev => ({...prev, provider: e.target.value as 'binance' | 'alpaca'}))}
                  className="bg-gray-700 px-3 py-2 rounded"
                >
                  <option value="binance">Binance</option>
                  <option value="alpaca">Alpaca</option>
                </select>
                
                {apiConnection.status === 'disconnected' ? (
                  <button
                    onClick={() => {
                      if (!isRunning) {
                        setIsRunning(true);
                      }
                    }}
                    className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded font-medium"
                  >
                    Conectar
                  </button>
                ) : (
                  <button
                    onClick={disconnectFromAPI}
                    className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded font-medium"
                  >
                    Desconectar
                  </button>
                )}
              </div>

              {apiConnection.status === 'connected' && (
                <div className="bg-green-900/20 border border-green-500 p-4 rounded-lg">
                  <p className="text-green-400 font-medium">✅ Conectado a {apiConnection.provider}</p>
                  <p className="text-sm text-gray-400">Última actualización: {apiConnection.lastUpdate}</p>
                </div>
              )}

              <div className="mt-4 p-4 bg-yellow-900/20 border border-yellow-500 rounded-lg">
                <h4 className="text-yellow-400 font-medium mb-2">⚠️ Configuración de APIs</h4>
                <div className="text-sm text-gray-300 space-y-2">
                  <p><strong>Binance:</strong> Crea una API en binance.com → Seguridad → Gestión de API</p>
                  <p><strong>Alpaca:</strong> Registrate en alpaca.markets para trading de acciones</p>
                  <p><strong>Permisos necesarios:</strong> Lectura de cuenta, Historial de trades, Órdenes (solo para trading real)</p>
                  <p><strong>Seguridad:</strong> Siempre usa testnet/paper trading primero</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TradingBot;