// Risk Management utilities
export const calculatePositionSize = (accountBalance, riskPercent, entryPrice, stopLossPrice) => {
  const riskAmount = accountBalance * (riskPercent / 100);
  const riskPerShare = Math.abs(entryPrice - stopLossPrice);
  return riskAmount / riskPerShare;
};

export const calculateStopLoss = (entryPrice, stopLossPercent, isLong = true) => {
  if (isLong) {
    return entryPrice * (1 - stopLossPercent / 100);
  } else {
    return entryPrice * (1 + stopLossPercent / 100);
  }
};

export const calculateTakeProfit = (entryPrice, takeProfitPercent, isLong = true) => {
  if (isLong) {
    return entryPrice * (1 + takeProfitPercent / 100);
  } else {
    return entryPrice * (1 - takeProfitPercent / 100);
  }
};

export const calculatePnL = (entryPrice, exitPrice, shares, isLong = true) => {
  if (isLong) {
    return (exitPrice - entryPrice) * shares;
  } else {
    return (entryPrice - exitPrice) * shares;
  }
};

export const calculateRiskRewardRatio = (entryPrice, stopLoss, takeProfit) => {
  const risk = Math.abs(entryPrice - stopLoss);
  const reward = Math.abs(takeProfit - entryPrice);
  return reward / risk;
};

export const calculateMaxDrawdown = (equityCurve) => {
  let maxDrawdown = 0;
  let peak = equityCurve[0];
  
  equityCurve.forEach(value => {
    if (value > peak) {
      peak = value;
    }
    const drawdown = (peak - value) / peak;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  });
  
  return maxDrawdown * 100;
};

export const calculateSharpeRatio = (returns, riskFreeRate = 0) => {
  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((acc, ret) => 
    acc + Math.pow(ret - avgReturn, 2), 0
  ) / returns.length;
  const stdDev = Math.sqrt(variance);
  
  return (avgReturn - riskFreeRate) / stdDev;
};
