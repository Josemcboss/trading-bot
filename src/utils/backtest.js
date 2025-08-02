// Backtesting engine
import { calculateSMA, calculateRSI, calculateMACD } from './indicators';
import { calculatePnL } from './riskManagement';

export class BacktestEngine {
  constructor(initialBalance = 10000, settings = {}) {
    this.initialBalance = initialBalance;
    this.settings = {
      stopLossPercent: 2.0,
      takeProfitPercent: 4.0,
      riskPerTrade: 2.0,
      maxPositions: 3,
      ...settings
    };
  }

  runBacktest(data, strategy) {
    let balance = this.initialBalance;
    let positions = [];
    let trades = [];
    let equity = [{ date: data[0]?.time, value: balance }];

    for (let i = 50; i < data.length; i++) {
      const currentBar = data[i];
      const signals = this.generateSignals(data.slice(0, i + 1), strategy);

      // Check existing positions for stop-loss/take-profit
      positions = this.checkPositions(positions, currentBar, trades);

      // Process new signals
      signals.forEach(signal => {
        if (positions.length < this.settings.maxPositions && balance > 1000) {
          const position = this.openPosition(signal, balance);
          if (position && balance >= position.orderValue) {
            balance -= position.orderValue;
            positions.push(position);
          }
        }
      });

      // Update equity curve
      if (i % 24 === 0) { // Daily equity points
        const positionValue = this.calculatePositionValue(positions, currentBar);
        equity.push({
          date: currentBar.time,
          value: balance + positionValue
        });
      }
    }

    return this.generateResults(balance, trades, equity);
  }

  generateSignals(data, strategy) {
    const signals = [];
    const latest = data[data.length - 1];
    const previous = data[data.length - 2];

    if (!latest || !previous) return signals;

    switch (strategy) {
      case 'sma_cross':
        return this.smaCrossStrategy(data, latest, previous);
      case 'rsi_mean_reversion':
        return this.rsiStrategy(data, latest);
      case 'macd_momentum':
        return this.macdStrategy(data, latest, previous);
      default:
        return this.combinedStrategy(data, latest, previous);
    }
  }

  smarossStrategy(data, latest, previous) {
    const signals = [];
    const prices = data.map(d => d.close);
    const sma20 = calculateSMA(prices, 20);
    const sma50 = calculateSMA(prices, 50);
    const prevPrices = data.slice(0, -1).map(d => d.close);
    const prevSma20 = calculateSMA(prevPrices, 20);
    const prevSma50 = calculateSMA(prevPrices, 50);

    if (sma20 && sma50 && prevSma20 && prevSma50) {
      if (prevSma20 <= prevSma50 && sma20 > sma50) {
        signals.push({
          type: 'BUY',
          price: latest.close,
          indicator: 'SMA Cross',
          strength: 'STRONG'
        });
      } else if (prevSma20 >= prevSma50 && sma20 < sma50) {
        signals.push({
          type: 'SELL',
          price: latest.close,
          indicator: 'SMA Cross',
          strength: 'STRONG'
        });
      }
    }

    return signals;
  }

  rsiStrategy(data, latest) {
    const signals = [];
    const prices = data.map(d => d.close);
    const rsi = calculateRSI(prices);

    if (rsi < 30) {
      signals.push({
        type: 'BUY',
        price: latest.close,
        indicator: 'RSI',
        strength: 'MEDIUM'
      });
    } else if (rsi > 70) {
      signals.push({
        type: 'SELL',
        price: latest.close,
        indicator: 'RSI',
        strength: 'MEDIUM'
      });
    }

    return signals;
  }

  macdStrategy(data, latest, previous) {
    const signals = [];
    const prices = data.map(d => d.close);
    const macd = calculateMACD(prices);
    const prevPrices = data.slice(0, -1).map(d => d.close);
    const prevMacd = calculateMACD(prevPrices);

    if (macd && prevMacd && prevMacd <= 0 && macd > 0) {
      signals.push({
        type: 'BUY',
        price: latest.close,
        indicator: 'MACD',
        strength: 'MEDIUM'
      });
    }

    return signals;
  }

  combinedStrategy(data, latest, previous) {
    let signals = [];
    signals = signals.concat(this.smayCrossStrategy(data, latest, previous));
    signals = signals.concat(this.rsiStrategy(data, latest));
    signals = signals.concat(this.macdStrategy(data, latest, previous));
    return signals;
  }

  checkPositions(positions, currentBar, trades) {
    return positions.filter(position => {
      let shouldClose = false;
      let reason = '';

      if (position.type === 'LONG') {
        if (currentBar.close <= position.stopLoss) {
          shouldClose = true;
          reason = 'Stop Loss';
        } else if (currentBar.close >= position.takeProfit) {
          shouldClose = true;
          reason = 'Take Profit';
        }
      }

      if (shouldClose) {
        const pnl = calculatePnL(position.entryPrice, currentBar.close, position.shares, position.type === 'LONG');
        trades.push({
          ...position,
          exitPrice: currentBar.close,
          pnl,
          reason,
          exitTime: currentBar.time
        });
        return false;
      }

      return true;
    });
  }

  openPosition(signal, balance) {
    const riskAmount = balance * (this.settings.riskPerTrade / 100);
    const stopLossPrice = signal.type === 'BUY'
      ? signal.price * (1 - this.settings.stopLossPercent / 100)
      : signal.price * (1 + this.settings.stopLossPercent / 100);
    
    const shares = riskAmount / Math.abs(signal.price - stopLossPrice);
    const orderValue = shares * signal.price;

    return {
      type: signal.type === 'BUY' ? 'LONG' : 'SHORT',
      shares,
      entryPrice: signal.price,
      stopLoss: stopLossPrice,
      takeProfit: signal.type === 'BUY'
        ? signal.price * (1 + this.settings.takeProfitPercent / 100)
        : signal.price * (1 - this.settings.takeProfitPercent / 100),
      orderValue,
      timestamp: Date.now()
    };
  }

  calculatePositionValue(positions, currentBar) {
    return positions.reduce((total, position) => {
      const pnl = calculatePnL(position.entryPrice, currentBar.close, position.shares, position.type === 'LONG');
      return total + pnl;
    }, 0);
  }

  generateResults(finalBalance, trades, equity) {
    const totalReturn = ((finalBalance - this.initialBalance) / this.initialBalance) * 100;
    const winningTrades = trades.filter(t => t.pnl > 0).length;
    const winRate = trades.length > 0 ? (winningTrades / trades.length) * 100 : 0;
    
    return {
      totalReturn,
      winRate,
      totalTrades: trades.length,
      finalBalance,
      trades: trades.slice(-10),
      equity
    };
  }
}
