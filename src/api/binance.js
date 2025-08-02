// Binance API integration with real data
import axios from 'axios';

class BinanceAPI {
  constructor(apiKey = '', apiSecret = '', testnet = true) {
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.baseURL = testnet 
      ? 'https://testnet.binance.vision/api/v3'
      : 'https://api.binance.com/api/v3';
    this.wsURL = testnet
      ? 'wss://testnet.binance.vision/ws'
      : 'wss://stream.binance.com:9443/ws';
    this.wsConnection = null;
  }

  // Get real-time price for a symbol
  async getSymbolPrice(symbol = 'BTCUSDT') {
    try {
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`);
      return parseFloat(response.data.price);
    } catch (error) {
      console.error('Error getting real price:', error);
      throw error;
    }
  }

  // Get 24hr ticker statistics
  async get24hrTicker(symbol = 'BTCUSDT') {
    try {
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`);
      return {
        symbol: response.data.symbol,
        priceChange: parseFloat(response.data.priceChange),
        priceChangePercent: parseFloat(response.data.priceChangePercent),
        lastPrice: parseFloat(response.data.lastPrice),
        volume: parseFloat(response.data.volume),
        high: parseFloat(response.data.highPrice),
        low: parseFloat(response.data.lowPrice)
      };
    } catch (error) {
      console.error('Error getting 24hr ticker:', error);
      throw error;
    }
  }

  // Get real historical klines/candlestick data
  async getKlines(symbol = 'BTCUSDT', interval = '1m', limit = 100) {
    try {
      const response = await axios.get(
        `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`
      );
      
      return response.data.map(kline => ({
        timestamp: kline[0],
        time: new Date(kline[0]).toLocaleTimeString(),
        open: parseFloat(kline[1]),
        high: parseFloat(kline[2]),
        low: parseFloat(kline[3]),
        close: parseFloat(kline[4]),
        volume: parseFloat(kline[5])
      }));
    } catch (error) {
      console.error('Error getting real klines:', error);
      throw error;
    }
  }

  // Connect to real-time WebSocket for live price updates
  // Connect to WebSocket for real-time data with enhanced error handling
  connectWebSocket(symbol = 'btcusdt', callback) {
    if (this.wsConnection) {
      this.wsConnection.close();
    }

    // Try public streams first (no auth required)
    const wsUrl = `wss://stream.binance.com:9443/ws/${symbol}@ticker`;
    console.log(`🔗 Connecting to Binance WebSocket: ${symbol.toUpperCase()}`);
    
    this.wsConnection = new WebSocket(wsUrl);
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;

    this.wsConnection.onopen = () => {
      console.log('✅ Binance WebSocket connected - REAL DATA');
      this.reconnectAttempts = 0; // Reset on successful connection
    };

    this.wsConnection.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        
        // Binance ticker stream returns data with event type '24hrTicker'
        // But also check if we have the basic ticker data structure
        if (data.e === '24hrTicker' || (data.s && data.c)) {
          const priceData = {
            symbol: data.s,
            price: parseFloat(data.c),
            change: parseFloat(data.P || 0),
            changePercent: parseFloat(data.P || 0),
            volume: parseFloat(data.v || 0),
            high: parseFloat(data.h || data.c),
            low: parseFloat(data.l || data.c),
            timestamp: Date.now(),
            time: new Date().toLocaleTimeString(),
            isRealData: true,
            source: 'WEBSOCKET'
          };
          callback(priceData);
        } else {
          console.log('📊 Received non-ticker data:', data);
        }
      } catch (error) {
        console.error('❌ WebSocket message parsing error:', error);
        console.log('🔄 Switching to HTTP polling due to parse error...');
        this.fallbackToPolling(symbol, callback);
      }
    };

    this.wsConnection.onerror = (error) => {
      console.error('❌ WebSocket connection error:', error);
      console.log('💡 Switching to HTTP polling fallback...');
      this.fallbackToPolling(symbol, callback);
    };

    this.wsConnection.onclose = (event) => {
      console.log(`🔴 Binance WebSocket disconnected (Code: ${event.code})`);
      
      // Handle different close codes
      if (event.code === 1005 || event.code === 1006) {
        console.log('💡 Normal disconnection detected. Switching to HTTP polling for stability...');
        this.fallbackToPolling(symbol, callback);
        return;
      }
      
      // Only attempt reconnection if we haven't exceeded max attempts
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000); // Exponential backoff
        
        setTimeout(() => {
          console.log(`🔄 Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}...`);
          this.connectWebSocket(symbol, callback);
        }, delay);
      } else {
        console.log('❌ Max reconnection attempts reached. Switching to polling fallback...');
        this.fallbackToPolling(symbol, callback);
      }
    };

    return this.wsConnection;
  }

  // Fallback to HTTP polling when WebSocket fails
  fallbackToPolling(symbol, callback) {
    // Clean up any existing connections first
    this.disconnect();
    
    console.log('📡 Starting HTTP polling fallback...');
    
    this.pollingInterval = setInterval(async () => {
      try {
        const ticker = await this.get24hrTicker(symbol.toUpperCase());
        const priceData = {
          symbol: ticker.symbol,
          price: ticker.lastPrice,
          change: ticker.priceChange,
          changePercent: ticker.priceChangePercent,
          volume: ticker.volume,
          high: ticker.high,
          low: ticker.low,
          timestamp: Date.now(),
          time: new Date().toLocaleTimeString(),
          isRealData: true,
          source: 'HTTP_POLLING'
        };
        callback(priceData);
      } catch (error) {
        console.error('❌ HTTP polling error:', error);
        console.log('🔄 Falling back to simulation...');
        this.fallbackToSimulation(callback, symbol);
      }
    }, 2000); // Poll every 2 seconds
  }

  // Ultimate fallback - simulation mode
  fallbackToSimulation(callback, symbol = 'BTCUSDT') {
    // Clean up any existing connections first
    this.disconnect();
    
    console.log(`🎮 Starting simulation mode for ${symbol.toUpperCase()}...`);
    
    // Set different base prices for different symbols
    const basePrices = {
      'BTCUSDT': 45000,
      'ETHUSDT': 2500,
      'ADAUSDT': 0.45,
      'BNBUSDT': 320,
      'SOLUSDT': 85
    };
    
    let basePrice = basePrices[symbol.toUpperCase()] || 100;
    
    this.simulationInterval = setInterval(() => {
      // Simulate realistic price movement
      const volatility = 0.002; // 0.2% volatility
      const change = (Math.random() - 0.5) * volatility;
      basePrice *= (1 + change);
      
      const priceData = {
        symbol: symbol.toUpperCase(),
        price: basePrice,
        change: change * basePrice,
        changePercent: change * 100,
        volume: Math.random() * 1000 + 500,
        high: basePrice * 1.002,
        low: basePrice * 0.998,
        timestamp: Date.now(),
        time: new Date().toLocaleTimeString(),
        isRealData: false,
        source: 'SIMULATION'
      };
      callback(priceData);
    }, 1000); // Update every second
  }

  // Disconnect WebSocket and clean up all intervals
  disconnect() {
    // Close WebSocket connection
    if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
      this.wsConnection.close();
    }
    this.wsConnection = null;
    
    // Clear HTTP polling interval
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      console.log('🔌 HTTP polling stopped');
    }
    
    // Clear simulation interval
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
      console.log('🔌 Simulation mode stopped');
    }
  }

  // Test connection to a specific symbol
  async testConnection(symbol = 'BTCUSDT') {
    try {
      console.log(`🧪 Testing connection to ${symbol}...`);
      const price = await this.getSymbolPrice(symbol);
      console.log(`✅ Connection test successful! Current ${symbol} price: $${price}`);
      return { success: true, price };
    } catch (error) {
      console.error(`❌ Connection test failed for ${symbol}:`, error);
      return { success: false, error: error.message };
    }
  }

  // Get multiple symbols at once
  async getMultipleSymbolPrices(symbols = ['BTCUSDT', 'ETHUSDT', 'ADAUSDT']) {
    try {
      const symbolString = symbols.map(s => `"${s}"`).join(',');
      const response = await axios.get(`https://api.binance.com/api/v3/ticker/price?symbols=[${symbolString}]`);
      
      return response.data.map(item => ({
        symbol: item.symbol,
        price: parseFloat(item.price)
      }));
    } catch (error) {
      console.error('Error getting multiple prices:', error);
      throw error;
    }
  }

  // Connect to multiple symbols WebSocket
  connectMultipleSymbolsWebSocket(symbols = ['btcusdt', 'ethusdt', 'adausdt'], callback) {
    if (this.wsConnection) {
      this.wsConnection.close();
    }

    const streams = symbols.map(symbol => `${symbol}@ticker`).join('/');
    const wsUrl = `wss://stream.binance.com:9443/stream?streams=${streams}`;
    
    console.log(`🔗 Connecting to multiple Binance streams: ${symbols.join(', ').toUpperCase()}`);
    
    this.wsConnection = new WebSocket(wsUrl);
    
    this.wsConnection.onopen = () => {
      console.log('✅ Multiple Binance WebSocket streams connected - REAL DATA');
    };

    this.wsConnection.onmessage = (event) => {
      try {
        const response = JSON.parse(event.data);
        const data = response.data;
        
        const priceData = {
          symbol: data.s,
          price: parseFloat(data.c),
          change: parseFloat(data.P),
          changePercent: parseFloat(data.P),
          volume: parseFloat(data.v),
          high: parseFloat(data.h),
          low: parseFloat(data.l),
          timestamp: Date.now(),
          time: new Date().toLocaleTimeString(),
          isRealData: true
        };
        callback(priceData);
      } catch (error) {
        console.error('Multiple streams WebSocket message error:', error);
      }
    };

    this.wsConnection.onerror = (error) => {
      console.error('❌ Multiple streams WebSocket error:', error);
    };

    this.wsConnection.onclose = () => {
      console.log('🔴 Multiple Binance WebSocket streams disconnected');
      // Auto-reconnect after 5 seconds
      setTimeout(() => {
        console.log('🔄 Attempting to reconnect multiple streams...');
        this.connectMultipleSymbolsWebSocket(symbols, callback);
      }, 5000);
    };

    return this.wsConnection;
  }
}

export default BinanceAPI;
