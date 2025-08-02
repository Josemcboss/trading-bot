# 🚀 Bot de Trading Profesional

Un bot de trading completamente funcional con análisis técnico automatizado, backtesting avanzado y soporte para APIs reales. Diseñado para tanto principiantes como traders experimentados.

![Trading Bot Screenshot](https://via.placeholder.com/800x400/1F2937/FFFFFF?text=Trading+Bot+Interface)

## ✨ Características Principales

### 📊 **Análisis Técnico Automático**
- **Medias Móviles Simples (SMA)**: 20 y 50 períodos con detección de cruces
- **RSI (Relative Strength Index)**: Identificación de zonas de sobrecompra/sobreventa
- **MACD**: Análisis de momentum y divergencias
- **Bandas de Bollinger**: Detección de volatilidad y reversiones
- **Señales combinadas** con clasificación por fuerza

### 🛡️ **Gestión de Riesgo Avanzada**
- **Stop-Loss automático**: Configurable por porcentaje
- **Take-Profit dinámico**: Optimización de ganancias
- **Gestión de posiciones**: Límite máximo de operaciones simultáneas
- **Cálculo de Riesgo/Beneficio**: Para cada señal generada
- **Monitoreo en tiempo real**: Cierre automático de posiciones

### 📈 **Engine de Backtesting**
- **Datos históricos simulados**: Hasta 365 días de información
- **Múltiples estrategias**: SMA Cross, RSI Mean Reversion, MACD Momentum
- **Métricas completas**: Win Rate, Drawdown Máximo, Retorno Total
- **Curva de Equity**: Visualización del rendimiento histórico
- **Análisis detallado**: Historial completo de trades

### 🔌 **Integración con APIs Reales**
- **Binance API**: Trading de criptomonedas en tiempo real (BTC/USDT, ETH/USDT)
- **Alpaca API**: Trading de acciones estadounidenses (AAPL, TSLA)
- **WebSocket en tiempo real**: Actualizaciones de precios cada segundo
- **Datos históricos reales**: Klines/candlesticks de Binance
- **Fallback inteligente**: Automáticamente usa simulación sin API keys
- **Testnet/Paper Trading**: Ambiente seguro para pruebas

## 🚀 Configuración de APIs Reales

### Modo Simulación vs Modo Real
- **Sin API keys**: El bot funciona en modo simulación con datos falsos
- **Con API keys**: El bot se conecta a datos reales de mercado en tiempo real

### Configuración de Binance API

1. **Crear cuenta en Binance**:
   - Ir a [Binance.com](https://www.binance.com)
   - Crear cuenta y completar verificación

2. **Generar API Keys**:
   - Ir a `Account` → `API Management`
   - Crear nueva API key
   - **Importante**: Habilitar solo "Enable Reading" para datos en tiempo real
   - Para trading real, habilitar "Enable Spot & Margin Trading"

3. **Configurar en el proyecto**:
   ```bash
   # Copiar archivo de ejemplo
   cp .env.example .env
   
   # Editar .env con tus keys
   REACT_APP_BINANCE_API_KEY=tu_api_key_aqui
   REACT_APP_BINANCE_SECRET_KEY=tu_secret_key_aqui
   ```

### Configuración de Alpaca API (Opcional)

1. **Crear cuenta en Alpaca**:
   - Ir a [Alpaca Markets](https://alpaca.markets)
   - Crear cuenta de Paper Trading (gratis)

2. **Obtener API Keys**:
   - Ir al dashboard → `Paper Trading` → `API Keys`
   - Generar nuevas keys

3. **Configurar**:
   ```bash
   # Agregar a .env
   REACT_APP_ALPACA_API_KEY=tu_alpaca_key
   REACT_APP_ALPACA_SECRET_KEY=tu_alpaca_secret
   ```

### ⚠️ Seguridad de APIs
- **Nunca hagas commit** de tus API keys reales
- Usa **Testnet** para pruebas iniciales
- Configura **IP whitelist** en Binance
- Limita los **permisos** de las API keys

## 🛠️ Instalación

### Prerrequisitos
- Node.js (v14 o superior)
- npm o yarn
- Cuenta en Binance o Alpaca (opcional, para trading real)

### Instalación Local

```bash
# Clonar el repositorio
git clone https://github.com/tu-usuario/trading-bot.git
cd trading-bot

# Instalar dependencias
npm install

# Configurar Tailwind CSS
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# Instalar librerías adicionales
npm install recharts lucide-react

# Iniciar el servidor de desarrollo
npm start
```

### Configuración de Tailwind CSS

Edita `tailwind.config.js`:
```javascript
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

Edita `src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

## 🚀 Uso Rápido

### 1. Modo Simulación (Recomendado para Empezar)
```bash
# Ejecutar la aplicación
npm start

# 1. Hacer clic en "Iniciar Bot"
# 2. Observar señales en tiempo real
# 3. Ejecutar trades manualmente
# 4. Analizar resultados
```

### 2. Configuración Básica
- **Stop-Loss**: 2.0% (recomendado para principiantes)
- **Take-Profit**: 4.0%
- **Riesgo por Trade**: 2.0%
- **Máximo Posiciones**: 3

### 3. Backtesting
```bash
# En la interfaz:
# 1. Ir a pestaña "Backtesting"
# 2. Configurar fechas y balance inicial
# 3. Seleccionar estrategia
# 4. Ejecutar backtest
# 5. Analizar resultados
```

## 📋 Configuración de APIs

### Binance API

1. **Crear API Key**:
   - Ir a [binance.com](https://binance.com) → Perfil → Seguridad → Gestión de API
   - Crear nueva API Key
   - Habilitar permisos: "Lectura" y "Trading Spot"

2. **Configurar en la App**:
   ```javascript
   // En la pestaña "API Config"
   API_KEY: "tu_binance_api_key"
   API_SECRET: "tu_binance_secret"
   TESTNET: true // Para pruebas
   ```

3. **URLs de API**:
   - **Testnet**: `https://testnet.binance.vision`
   - **Producción**: `https://api.binance.com`

### Alpaca API

1. **Crear Cuenta**:
   - Registrarse en [alpaca.markets](https://alpaca.markets)
   - Ir a Paper Trading → Generate API Key

2. **Configurar**:
   ```javascript
   API_KEY: "tu_alpaca_key"
   SECRET_KEY: "tu_alpaca_secret"
   PAPER_TRADING: true // Para pruebas
   ```

## 📊 Estrategias Disponibles

### 1. **SMA Cross Strategy**
```javascript
// Señal de compra: SMA20 cruza por encima de SMA50
// Señal de venta: SMA20 cruza por debajo de SMA50
// Fuerza: STRONG
// Mejor para: Tendencias claras
```

### 2. **RSI Mean Reversion**
```javascript
// Señal de compra: RSI < 30 (sobreventa)
// Señal de venta: RSI > 70 (sobrecompra)
// Fuerza: MEDIUM
// Mejor para: Mercados laterales
```

### 3. **MACD Momentum**
```javascript
// Señal de compra: MACD cruza por encima de señal
// Condición: MACD < 0 (momentum alcista desde zona negativa)
// Fuerza: MEDIUM
// Mejor para: Reversiones de tendencia
```

### 4. **Bollinger Bands**
```javascript
// Señal de compra: Precio toca banda inferior
// Señal de venta: Precio toca banda superior
// Fuerza: MEDIUM
// Mejor para: Reversiones en volatilidad
```

## ⚙️ Configuración Avanzada

### Variables de Entorno
```bash
# Crear archivo .env
REACT_APP_BINANCE_API_KEY=tu_key
REACT_APP_BINANCE_SECRET=tu_secret
REACT_APP_ALPACA_API_KEY=tu_alpaca_key
REACT_APP_ALPACA_SECRET=tu_alpaca_secret
```

### Configuración de Riesgo
```javascript
const riskSettings = {
  stopLossPercent: 2.0,        // Stop loss al 2%
  takeProfitPercent: 4.0,      // Take profit al 4%
  maxPositions: 3,             // Máximo 3 posiciones abiertas
  riskPerTrade: 2.0,           // 2% del capital por trade
  autoExecute: false           // Ejecución manual por defecto
};
```

## 📈 Métricas y KPIs

### Métricas de Performance
- **Total Return**: Retorno total del período
- **Win Rate**: Porcentaje de trades ganadores
- **Profit Factor**: Ganancias / Pérdidas
- **Maximum Drawdown**: Mayor pérdida desde un pico
- **Sharpe Ratio**: Retorno ajustado por riesgo

### Métricas de Riesgo
- **Value at Risk (VaR)**: Pérdida máxima esperada
- **Risk/Reward Ratio**: Relación riesgo/beneficio por trade
- **Position Sizing**: Tamaño de posición basado en riesgo

## 🔧 Desarrollo y Personalización

### Estructura del Proyecto
```
trading-bot/
├── src/
│   ├── components/
│   │   ├── TradingBot.jsx      # Componente principal
│   │   ├── Chart.jsx           # Gráficos y visualizaciones
│   │   └── SignalPanel.jsx     # Panel de señales
│   ├── utils/
│   │   ├── indicators.js       # Indicadores técnicos
│   │   ├── backtest.js         # Engine de backtesting
│   │   └── riskManagement.js   # Gestión de riesgo
│   └── api/
│       ├── binance.js          # Integración Binance
│       └── alpaca.js           # Integración Alpaca
├── public/
├── package.json
└── README.md
```

### Añadir Nuevos Indicadores
```javascript
// En utils/indicators.js
export const calculateStochastic = (data, kPeriod = 14, dPeriod = 3) => {
  // Implementar Stochastic Oscillator
  return data.map((item, index) => {
    // Lógica del indicador
    return { ...item, stochK, stochD };
  });
};
```

### Crear Nueva Estrategia
```javascript
// En utils/strategies.js
export const fibonacciRetracementStrategy = (data) => {
  const signals = [];
  // Implementar lógica de Fibonacci
  return signals;
};
```

## 🚨 Advertencias y Riesgo

### ⚠️ **AVISO IMPORTANTE**
Este bot es una herramienta educativa y de demostración. El trading de activos financieros conlleva riesgos significativos:

- **Pérdidas financieras**: Puedes perder todo tu capital
- **Volatilidad**: Los mercados pueden ser extremadamente volátiles
- **No hay garantías**: Rendimientos pasados no garantizan resultados futuros
- **Regulaciones**: Verifica las regulaciones locales antes de usar

### 🛡️ **Recomendaciones de Seguridad**
- **Siempre usa testnet/paper trading primero**
- **Nunca inviertas más de lo que puedes permitirte perder**
- **Practica mínimo 1 mes en simulación**
- **Mantén tus API keys seguras**
- **Monitorea constantemente las posiciones**

## 📝 Changelog

### v2.0.0 (2024-12-01)
- ✅ Añadido sistema de stop-loss automático
- ✅ Engine de backtesting completo
- ✅ Integración con APIs reales (Binance, Alpaca)
- ✅ Gestión avanzada de riesgo
- ✅ Múltiples estrategias de trading

### v1.0.0 (2024-11-01)
- ✅ Análisis técnico básico
- ✅ Interfaz de usuario
- ✅ Simulación de datos
- ✅ Señales de trading manuales

## 🤝 Contribuir

### Reportar Bugs
- Usar GitHub Issues
- Incluir pasos para reproducir
- Especificar versión del navegador

### Solicitar Features
- Describir la funcionalidad deseada
- Explicar el caso de uso
- Proporcionar ejemplos si es posible

### Pull Requests
```bash
# Fork del repositorio
git fork https://github.com/usuario/trading-bot

# Crear rama para feature
git checkout -b feature/nueva-funcionalidad

# Commit y push
git commit -m "Añadir nueva funcionalidad"
git push origin feature/nueva-funcionalidad

# Crear Pull Request en GitHub
```

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver `LICENSE` para más detalles.

## 📞 Soporte

- **GitHub Issues**: Para bugs y feature requests
- **Email**: soporte@tradingbot.com
- **Discord**: [Servidor de la Comunidad](https://discord.gg/tradingbot)
- **Documentación**: [docs.tradingbot.com](https://docs.tradingbot.com)

## 🙏 Agradecimientos

- **TradingView** por inspiración en la interfaz
- **Binance** y **Alpaca** por sus excelentes APIs
- **React** y **Tailwind** por las herramientas de desarrollo
- **Comunidad de traders** por feedback y sugerencias

---

**⚡ ¿Listo para comenzar? ¡Ejecuta `npm start` y comienza a tradear!**

---

*Disclaimer: Este software es solo para fines educativos. Los autores no se hacen responsables por pérdidas financieras derivadas del uso de este bot.*