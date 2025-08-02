// Indicators utility functions
export const calculateSMA = (data, period) => {
  if (data.length < period) return null;
  const sum = data.slice(-period).reduce((acc, val) => acc + val, 0);
  return sum / period;
};

export const calculateRSI = (prices, period = 14) => {
  if (prices.length < period) return null;
  
  const changes = prices.slice(-period - 1).map((price, i, arr) => 
    i > 0 ? price - arr[i - 1] : 0
  ).slice(1);
  
  const gains = changes.filter(c => c > 0).reduce((a, b) => a + b, 0) / period;
  const losses = Math.abs(changes.filter(c => c < 0).reduce((a, b) => a + b, 0)) / period;
  
  if (losses === 0) return 100;
  return 100 - (100 / (1 + gains / losses));
};

export const calculateMACD = (prices, fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) => {
  if (prices.length < slowPeriod) return null;
  
  const emaFast = calculateEMA(prices, fastPeriod);
  const emaSlow = calculateEMA(prices, slowPeriod);
  
  return emaFast - emaSlow;
};

export const calculateEMA = (prices, period) => {
  if (prices.length < period) return null;
  
  const multiplier = 2 / (period + 1);
  let ema = prices[0];
  
  for (let i = 1; i < prices.length; i++) {
    ema = (prices[i] * multiplier) + (ema * (1 - multiplier));
  }
  
  return ema;
};

export const calculateBollingerBands = (prices, period = 20, stdDev = 2) => {
  if (prices.length < period) return null;
  
  const sma = calculateSMA(prices, period);
  const variance = prices.slice(-period).reduce((acc, price) => 
    acc + Math.pow(price - sma, 2), 0
  ) / period;
  const deviation = Math.sqrt(variance);
  
  return {
    upper: sma + (deviation * stdDev),
    middle: sma,
    lower: sma - (deviation * stdDev)
  };
};

export const calculateStochastic = (data, kPeriod = 14, dPeriod = 3) => {
  if (data.length < kPeriod) return null;
  
  const recentData = data.slice(-kPeriod);
  const high = Math.max(...recentData.map(d => d.high));
  const low = Math.min(...recentData.map(d => d.low));
  const close = data[data.length - 1].close;
  
  const k = ((close - low) / (high - low)) * 100;
  
  return { k, d: null }; // D would need multiple K values
};
