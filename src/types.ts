export type TabId =
  | 'dashboard'
  | 'strategy'
  | 'calendar'
  | 'history'
  | 'orders'
  | 'settings'
  | 'zebu';

export interface IstClock {
  isoUtc: string;
  tradingDate: string;
  timeString: string;
  hour: number;
  minute: number;
  second: number;
}

export type ManagedStrategyId = 'SENSEX_SQUEEZE' | 'SENSEX_EXPIRY' | 'NIFTY_INTRADAY';

export interface PerStrategyConfig {
  enabled: boolean;
  allocationMode: 'FIXED_LOTS' | 'FIXED_PREMIUM';
  fixedLots: number;
  capitalPercent: number;
  strikeCount: number;
}

export interface DedicatedBrokerStatus {
  strategyId: ManagedStrategyId;
  accountSlot?: 1 | 2 | 3 | 4;
  broker_name: string;
  broker_connected: boolean;
  broker_user_id_masked: string | null;
  available_margin: string;
  expires_at: string | null;
}

export interface StrategyDashboardItem {
  id: ManagedStrategyId;
  name: string;
  shortName: string;
  subtitle: string;
  exchange: string;
  underlyingExchange: string;
  underlyingSymbol: string;
  underlyingToken: string;
  enabled: boolean;
  config: PerStrategyConfig;
  requiresDedicatedAccount?: boolean;
  broker_connected?: boolean;
  broker_user_id_masked?: string | null;
  broker_available_margin?: string;
  broker_expires_at?: string | null;
  connectedAccountsCount?: number;
  accounts?: DedicatedBrokerStatus[];
  kpis: {
    indexLtp: string | null;
    openingReference: string | null;
    strategyTriggers: string;
    strategyStatus: string;
    positionCount: number;
    optionEntry: string | null;
    optionLtp: string | null;
    initialSl: string | null;
    activeSl: string | null;
    targetPrice: string | null;
    breakevenTrigger?: string | null;
    breakevenActivated?: boolean;
    combinedUnrealizedPnl: string;
    realizedDailyPnl: string;
  };
  squeezeRange?: DashboardData['squeezeRange'];
  levels?: Record<string, unknown> | null;
  positions: OpenPositionItem[];
  candles: CandlePoint[];
  markers: ChartMarker[];
}

export interface OpenPositionItem {
  id: string;
  strategyId?: ManagedStrategyId;
  accountSlot?: number;
  brokerClientIdMasked?: string | null;
  exchange: string;
  token: string;
  tradingSymbol: string;
  strikePrice: string;
  optionType: 'CE' | 'PE';
  expiryDate: string;
  strikeRole: string;
  lotSize: number;
  requestedLots: number;
  filledLots: number;
  quantity: number;
  avgEntryPrice: string;
  liveLtp: string;
  initialSlPrice: string;
  activeSlPrice: string;
  targetPrice: string | null;
  breakevenTriggerPrice: string | null;
  breakevenActivated: boolean;
  status: string;
  unrealizedPnl: string;
}

export interface CandlePoint {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface ChartMarker {
  time: number;
  position: 'aboveBar' | 'belowBar';
  color: string;
  shape: 'arrowUp' | 'arrowDown' | 'circle';
  text: string;
}

export interface ExecutionLogItem {
  id: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'ORDER' | 'RISK' | 'STRATEGY';
  category: string;
  message: string;
  createdAt: string;
}

export interface DashboardData {
  clock: IstClock;
  tradingMode: 'LIVE_AUTO' | 'LIVE_MANUAL';
  entriesEnabled: boolean;
  sessionLocked: boolean;
  zebuStatus: 'CONNECTED' | 'DISCONNECTED' | 'AUTHENTICATION_REQUIRED';
  availableMargin: string;
  marketFeed: 'LIVE' | 'STALE';
  underlying: {
    exchange: string;
    symbol: string;
    token: string;
    ltp: string | null;
  };
  markets?: {
    sensex: {
      exchange: string;
      token: string;
      symbol: string;
      ltp: string | null;
      open: string | null;
      prevDayHigh: string | null;
      prevDayLow: string | null;
      isExpiryDay: boolean;
      nearestExpiryDate: string | null;
    };
    nifty: {
      exchange: string;
      token: string;
      symbol: string;
      ltp: string | null;
      open: string | null;
      ceTrigger: string | null;
      peTrigger: string | null;
    };
  };
  strategies?: StrategyDashboardItem[];
  kpis: {
    indexLtp: string | null;
    openingReference: string | null;
    strategyTriggers: string;
    strategyStatus: string;
    positionCount: number;
    optionEntry: string | null;
    optionLtp: string | null;
    initialSl: string | null;
    activeSl: string | null;
    targetPrice: string | null;
    combinedUnrealizedPnl: string;
    realizedDailyPnl: string;
  };
  squeezeRange?: {
    rangeStartTime: string;
    rangeEndTime: string;
    rangeHigh: number;
    rangeLow: number;
    rangeWidth: string;
    referenceLevel: string;
    squeezeThreshold: string;
    signalCandleTime: string;
    entryTargetTime: string;
  } | null;
  positions: OpenPositionItem[];
  candles: CandlePoint[];
  markers: ChartMarker[];
  logs: ExecutionLogItem[];
}

export interface StrategySpecResponse {
  specification: {
    id: string;
    name: string;
    version: string;
    status: string;
    summary: string;
    underlying: string;
    timeframe: string;
    timings: {
      marketOpenIst: string;
      entryWindowStartIst: string;
      entryWindowEndIst: string;
      mandatoryExitIst: string;
    };
    rules: Array<{ title: string; description: string }>;
    riskParameters: Array<{ label: string; value: string; notes?: string }>;
  };
  runtimeState: {
    status: string;
    openingReference: string | null;
    triggerSummary: string;
  };
}

export interface CalendarMonthResponse {
  summary: {
    combinedNetPnl: string;
    totalDays: number;
    profitDays: number;
    lossDays: number;
    noTradeDays: number;
    blockedDays: number;
  };
  year: number;
  month: number;
  days: Array<{
    tradingDate: string;
    dayStatus: 'PROFIT' | 'LOSS' | 'NO_TRADE' | 'BLOCKED';
    netPnl: string;
    grossPnl: string;
    totalCharges: string;
    roiPercent: string;
    tradeCount: number;
  }>;
}

export interface DailyTradeDetails {
  tradingDate: string;
  dayStatus: string;
  accountSnapshot: {
    startingCapital: string;
    allocationMode: string;
    allocatedCapital: string;
    usedCapital: string;
  };
  strategyAndSignal: {
    openingReference: string | null;
    strategyStatus: string;
    signalSummary: string | null;
    triggerSummary: string | null;
    notes: string | null;
  };
  financialResults: {
    grossPnl: string;
    brokerage: string;
    exchangeCharges: string;
    taxes: string;
    totalCharges: string;
    netPnl: string;
    roiPercent: string;
  };
  trades: Array<{
    id: string;
    tradingSymbol: string;
    exchange: string;
    direction: string;
    strikeRole: string;
    lotSize: number;
    requestedLots: number;
    filledLots: number;
    quantity: number;
    entryOrderIds: string[];
    exitOrderIds: string[];
    avgEntryPrice: string;
    avgExitPrice: string;
    initialSl: string;
    breakevenPrice: string | null;
    finalSl: string;
    entryTime: string;
    exitTime: string;
    exitReason: string;
    grossPnl: string;
    brokerage: string;
    exchangeCharges: string;
    taxes: string;
    totalCharges: string;
    netPnl: string;
  }>;
}

export interface TradeHistoryRow {
  id: string;
  strategyId?: ManagedStrategyId;
  accountSlot?: number;
  brokerClientIdMasked?: string | null;
  tradingDate: string;
  exchange: string;
  tradingSymbol: string;
  direction: string;
  strikeRole: string;
  lotSize: number;
  requestedLots: number;
  filledLots: number;
  quantity: number;
  avgEntryPrice: string;
  avgExitPrice: string;
  exitReason: string;
  grossPnl: string;
  totalCharges: string;
  netPnl: string;
  entryTime: string;
  exitTime: string;
}

export interface OrderBookRow {
  id: string;
  strategyId?: ManagedStrategyId;
  accountSlot?: number;
  brokerClientIdMasked?: string | null;
  mode: string;
  exchange: string;
  tradingSymbol: string;
  side: 'BUY' | 'SELL';
  purpose: string;
  orderType: string;
  filledQty: number;
  requestedQty: number;
  limitPrice: string | null;
  triggerPrice: string | null;
  avgFillPrice: string | null;
  status: string;
  brokerOrderId: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export interface SettingsResponse {
  config: {
    allocationMode: 'FIXED_LOTS' | 'FIXED_PREMIUM';
    fixedLots: number;
    capitalPercent: number;
    multiStrikeEnabled: boolean;
    strikeCount: number;
    tradingMode: 'LIVE_AUTO' | 'LIVE_MANUAL';
    exchange: 'BFO' | 'NFO' | 'MCX';
    underlyingExchange: string;
    underlyingSymbol: string;
    underlyingToken: string;
    strikeStep: number;
    confirmedLotSize: number;
    lotSizeVerifiedAt: string | null;
    entryBufferPercent: number;
    entriesEnabled: boolean;
    sessionLocked: boolean;
    strategyConfirmations: Record<string, unknown>;
    strategyConfigs?: {
      SENSEX_SQUEEZE: PerStrategyConfig;
      SENSEX_EXPIRY: PerStrategyConfig;
      NIFTY_INTRADAY: PerStrategyConfig;
    };
  };
  broker: {
    status: string;
    availableMargin: string;
    lastMarginSyncAt: string | null;
  };
  dedicatedBrokers?: {
    SENSEX_EXPIRY: DedicatedBrokerStatus;
    NIFTY_INTRADAY: DedicatedBrokerStatus;
  };
  multiAccountBrokers?: Record<ManagedStrategyId, DedicatedBrokerStatus[]>;
  allowedStrikeCounts: number[];
}

export interface AllocationPreviewResponse {
  direction: 'CE' | 'PE';
  indexLtp: string;
  atmStrike: string;
  availableBalance: string;
  capitalPercent: string;
  availableTradeCapital: string;
  perStrikeIntendedCapital: string;
  totalExecutableCapital: string;
  totalUnusedResidual: string;
  allAffordable: boolean;
  legs: Array<{
    role: string;
    category: 'ATM' | 'OTM' | 'ITM';
    strikePrice: string;
    tradingSymbol: string;
    ltp: string;
    intendedCapital: string;
    lots: number;
    quantity: number;
    executableCapital: string;
    unusedResidual: string;
    marketableLimitPrice: string;
    affordable: boolean;
    rejectionReason?: string;
  }>;
}

export interface BrokerStatusResponse {
  broker_name: string;
  client_id: string | null;
  user_id_masked: string | null;
  vendor_code: string | null;
  masked_base_key: string | null;
  is_connected: boolean;
  ws_connected: boolean;
  last_login_at: string | null;
  expires_at: string | null;
}
