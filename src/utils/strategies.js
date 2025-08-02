// Trading strategies
import { calculateSMA, calculateRSI, calculateMACD, calculateBollingerBands } from './indicators';

export const smasCrossStrategy = (data) => {
  const signals = [];
  if (data.length < 50) return signals;

  const prices = data.map(d => d.close);
  const sma20 = calculateSMA(prices, 20);
  const sma50 = calculateSMA(prices, 50);
  
  const prevPrices = prices.slice(0, -1);
  const prevSma20 = calculateSMA(prevPrices, 20);
  const prevSma50 = calculateSMA(prevPrices, 50);

  const latest = data[data.length - 1];

  if (sma20 && sma50 && prevSma20 && prevSma50) {
    if (prevSma20 <= prevSma50 && sma20 > sma50) {
      signals.push({
        type: 'BUY',
        indicator: 'SMA Cross',
        strength: 'STRONG',
        price: latest.close,
        timestamp: latest.timestamp,
        description: 'SMA 20 cruzó por encima de SMA 50'
      });
    } else if (prevSma20 >= prevSma50 && sma20 < sma50) {
      signals.push({
        type: 'SELL',
        indicator: 'SMA Cross',
        strength: 'STRONG',
        price: latest.close,
        timestamp: latest.timestamp,
        description: 'SMA 20 cruzó por debajo de SMA 50'
      });
    }
  }

  return signals;
};

export const rsiMeanReversionStrategy = (data) => {
  const signals = [];
  if (data.length < 14) return signals;

  const prices = data.map(d => d.close);
  const rsi = calculateRSI(prices);
  const latest = data[data.length - 1];

  if (rsi < 30) {
    signals.push({
      type: 'BUY',
      indicator: 'RSI',
      strength: 'MEDIUM',
      price: latest.close,
      timestamp: latest.timestamp,
      description: `RSI en sobreventa (${rsi.toFixed(2)})`
    });
  } else if (rsi > 70) {
    signals.push({
      type: 'SELL',
      indicator: 'RSI',
      strength: 'MEDIUM',
      price: latest.close,
      timestamp: latest.timestamp,
      description: `RSI en sobrecompra (${rsi.toFixed(2)})`
    });
  }

  return signals;
};

export const macdMomentumStrategy = (data) => {
  const signals = [];
  if (data.length < 26) return signals;

  const prices = data.map(d => d.close);
  const macd = calculateMACD(prices);
  const prevPrices = prices.slice(0, -1);
  const prevMacd = calculateMACD(prevPrices);
  const latest = data[data.length - 1];

  if (macd && prevMacd) {
    // MACD crossing above signal line from negative territory
    if (prevMacd <= 0 && macd > 0) {
      signals.push({
        type: 'BUY',
        indicator: 'MACD',
        strength: 'MEDIUM',
        price: latest.close,
        timestamp: latest.timestamp,
        description: 'MACD cruzó por encima de la línea de señal'
      });
    }
  }

  return signals;
};

export const bollingerBandsStrategy = (data) => {
  const signals = [];
  if (data.length < 20) return signals;

  const prices = data.map(d => d.close);
  const bands = calculateBollingerBands(prices);
  const latest = data[data.length - 1];

  if (bands) {
    // Price touching lower band (oversold)
    if (latest.close <= bands.lower) {
      signals.push({
        type: 'BUY',
        indicator: 'Bollinger Bands',
        strength: 'MEDIUM',
        price: latest.close,
        timestamp: latest.timestamp,
        description: 'Precio tocó la banda inferior de Bollinger'
      });
    }
    // Price touching upper band (overbought)
    else if (latest.close >= bands.upper) {
      signals.push({
        type: 'SELL',
        indicator: 'Bollinger Bands',
        strength: 'MEDIUM',
        price: latest.close,
        timestamp: latest.timestamp,
        description: 'Precio tocó la banda superior de Bollinger'
      });
    }
  }

  return signals;
};

export const fibonacciRetracementStrategy = (data) => {
  const signals = [];
  if (data.length < 50) return signals;

  // Find recent high and low
  const recentData = data.slice(-50);
  const high = Math.max(...recentData.map(d => d.high));
  const low = Math.min(...recentData.map(d => d.low));
  const latest = data[data.length - 1];

  // Calculate Fibonacci levels
  const diff = high - low;
  const fib236 = high - (diff * 0.236);
  const fib382 = high - (diff * 0.382);
  const fib618 = high - (diff * 0.618);

  // Check if price is near Fibonacci support levels
  const tolerance = diff * 0.01; // 1% tolerance

  if (Math.abs(latest.close - fib618) <= tolerance) {
    signals.push({
      type: 'BUY',
      indicator: 'Fibonacci',
      strength: 'STRONG',
      price: latest.close,
      timestamp: latest.timestamp,
      description: 'Precio cerca del retroceso Fibonacci 61.8%'
    });
  } else if (Math.abs(latest.close - fib382) <= tolerance) {
    signals.push({
      type: 'BUY',
      indicator: 'Fibonacci',
      strength: 'MEDIUM',
      price: latest.close,
      timestamp: latest.timestamp,
      description: 'Precio cerca del retroceso Fibonacci 38.2%'
    });
  }

  return signals;
};

export const combinedStrategy = (data) => {
  let allSignals = [];
  
  // Combine signals from different strategies
  allSignals = allSignals.concat(smaCrossStrategy(data));
  allSignals = allSignals.concat(rsiMeanReversionStrategy(data));
  allSignals = allSignals.concat(macdMomentumStrategy(data));
  allSignals = allSignals.concat(bollingerBandsStrategy(data));
  
  // Filter and rank signals
  const buySignals = allSignals.filter(s => s.type === 'BUY');
  const sellSignals = allSignals.filter(s => s.type === 'SELL');
  
  // If we have multiple signals of the same type, prioritize by strength
  const prioritizecdSignals = [];
  
  if (buySignals.length > 0) {
    const strongBuy = buySignals.find(s => s.strength === 'STRONG');
    if (strongBuy) {
      prioritizedSignals.push(strongBuy);
    } else {
      prioritizedSignals.push(buySignals[0]);
    }
  }
  
  if (sellSignals.length > 0) {
    const strongSell = sellSignals.find(s => s.strength === 'STRONG');
    if (strongSell) {
      prioritizedSignals.push(strongSell);
    } else {
      prioritizedSignals.push(sellSignals[0]);
    }
  }
  
  return prioritizedSignals;
};

// Export all strategies
export const strategies = {
  sma_cross: smaCrossStrategy,
  rsi_mean_reversion: rsiMeanReversionStrategy,
  macd_momentum: macdMomentumStrategy,
  bollinger_bands: bollingerBandsStrategy,
  fibonacci_retracement: fibonacciRetracementStrategy,
  combined: combinedStrategy
};
