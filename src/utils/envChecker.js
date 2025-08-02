// Utility to check environment variables
export const checkEnvVariables = () => {
  const envVars = {
    binance: {
      apiKey: process.env.REACT_APP_BINANCE_API_KEY,
      secretKey: process.env.REACT_APP_BINANCE_SECRET_KEY,
      isValid: process.env.REACT_APP_BINANCE_API_KEY && 
               process.env.REACT_APP_BINANCE_SECRET_KEY &&
               process.env.REACT_APP_BINANCE_API_KEY !== 'tu_binance_api_key' &&
               process.env.REACT_APP_BINANCE_SECRET_KEY !== 'tu_binance_secret_key'
    },
    alpaca: {
      apiKey: process.env.REACT_APP_ALPACA_API_KEY,
      secretKey: process.env.REACT_APP_ALPACA_SECRET_KEY,
      isValid: process.env.REACT_APP_ALPACA_API_KEY && 
               process.env.REACT_APP_ALPACA_SECRET_KEY &&
               process.env.REACT_APP_ALPACA_API_KEY !== 'tu_alpaca_key' &&
               process.env.REACT_APP_ALPACA_SECRET_KEY !== 'tu_alpaca_secret'
    },
    testnet: process.env.REACT_APP_USE_TESTNET === 'true',
    environment: process.env.REACT_APP_ENVIRONMENT || 'development'
  };

  return envVars;
};

export const getApiStatus = () => {
  const env = checkEnvVariables();
  
  return {
    binanceStatus: env.binance.isValid ? 'configured' : 'missing',
    alpacaStatus: env.alpaca.isValid ? 'configured' : 'missing',
    overallStatus: env.binance.isValid || env.alpaca.isValid ? 'partial' : 'none',
    canUseBinance: env.binance.isValid,
    canUseAlpaca: env.alpaca.isValid,
    isTestnet: env.testnet
  };
};

export default { checkEnvVariables, getApiStatus };
