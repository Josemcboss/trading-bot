// Alpaca API integration
class AlpacaAPI {
  constructor(apiKey, secretKey, paper = true) {
    this.apiKey = apiKey;
    this.secretKey = secretKey;
    this.baseURL = paper 
      ? 'https://paper-api.alpaca.markets/v2'
      : 'https://api.alpaca.markets/v2';
    this.dataURL = 'https://data.alpaca.markets/v2';
  }

  getHeaders() {
    return {
      'APCA-API-KEY-ID': this.apiKey,
      'APCA-API-SECRET-KEY': this.secretKey,
      'Content-Type': 'application/json'
    };
  }

  async getAccount() {
    try {
      const response = await fetch(`${this.baseURL}/account`, {
        headers: this.getHeaders()
      });
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error getting account:', error);
      throw error;
    }
  }

  async getPositions() {
    try {
      const response = await fetch(`${this.baseURL}/positions`, {
        headers: this.getHeaders()
      });
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error getting positions:', error);
      throw error;
    }
  }

  async getQuote(symbol) {
    try {
      const response = await fetch(
        `${this.dataURL}/stocks/quotes/latest?symbols=${symbol}&feed=iex`,
        {
          headers: this.getHeaders()
        }
      );
      const data = await response.json();
      return data.quotes[symbol];
    } catch (error) {
      console.error('Error getting quote:', error);
      throw error;
    }
  }

  async getBars(symbol, timeframe = '1Hour', limit = 100) {
    try {
      const end = new Date().toISOString();
      const start = new Date(Date.now() - limit * 60 * 60 * 1000).toISOString();
      
      const response = await fetch(
        `${this.dataURL}/stocks/bars?symbols=${symbol}&timeframe=${timeframe}&start=${start}&end=${end}&feed=iex`,
        {
          headers: this.getHeaders()
        }
      );
      const data = await response.json();
      
      return data.bars[symbol]?.map(bar => ({
        timestamp: new Date(bar.t).getTime(),
        open: bar.o,
        high: bar.h,
        low: bar.l,
        close: bar.c,
        volume: bar.v
      })) || [];
    } catch (error) {
      console.error('Error getting bars:', error);
      throw error;
    }
  }

  async placeOrder(symbol, side, quantity, orderType = 'market', timeInForce = 'day') {
    try {
      const orderData = {
        symbol,
        qty: quantity,
        side,
        type: orderType,
        time_in_force: timeInForce
      };

      const response = await fetch(`${this.baseURL}/orders`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(orderData)
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error placing order:', error);
      throw error;
    }
  }

  async getOrders(status = 'all', limit = 50) {
    try {
      const response = await fetch(
        `${this.baseURL}/orders?status=${status}&limit=${limit}`,
        {
          headers: this.getHeaders()
        }
      );
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error getting orders:', error);
      throw error;
    }
  }

  connectWebSocket(symbols, callback) {
    // Alpaca WebSocket connection would require authentication
    // This is a simplified version
    console.log(`Connecting to Alpaca WebSocket for symbols: ${symbols.join(', ')}`);
    
    // Simulate real-time data
    const interval = setInterval(() => {
      symbols.forEach(symbol => {
        callback({
          symbol,
          price: Math.random() * 200 + 100, // Random price between 100-300
          change: (Math.random() - 0.5) * 10,
          volume: Math.floor(Math.random() * 1000000)
        });
      });
    }, 1000);

    return {
      close: () => clearInterval(interval)
    };
  }
}

export default AlpacaAPI;
