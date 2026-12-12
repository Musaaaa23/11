import type { Candle } from '../../types/market';
import type { StrategyReport, StrategyTradeRecord } from '../../types/engine.types';

interface ActivePosition {
  entryId: string;
  direction: 'long' | 'short';
  entryIndex: number;
  entryPrice: number;
  qty: number;
  commissionPaid: number;
}

interface ExitRule {
  fromEntry: string;
  stopPrice?: number;
  limitPrice?: number;
  profitTicks?: number;
  lossTicks?: number;
}

export class StrategyEngine {
  private title = 'Custom Strategy';
  private isActive = false;
  private initialCapital = 10000;
  private cashBalance = 10000;
  private commissionPct = 0.05;
  private defaultQty = 1;
  private candles: Candle[];
  private currentBar = 0;

  private position: ActivePosition | null = null;
  private exitRules = new Map<string, ExitRule>();
  private trades: StrategyTradeRecord[] = [];
  private equityCurve: number[] = [];
  private peakEquity = 10000;
  private maxDrawdown = 0;
  private maxDrawdownPct = 0;

  constructor(candles: Candle[]) {
    this.candles = candles;
  }

  public configure(opts: {
    title?: string;
    initialCapital?: number;
    commission?: number;
    defaultQtyValue?: number;
  }): void {
    this.isActive = true;
    if (opts.title) this.title = opts.title;
    if (opts.initialCapital !== undefined && Number.isFinite(opts.initialCapital) && opts.initialCapital > 0) {
      this.initialCapital = opts.initialCapital;
      this.cashBalance = opts.initialCapital;
      this.peakEquity = opts.initialCapital;
    }
    if (opts.commission !== undefined && Number.isFinite(opts.commission) && opts.commission >= 0) {
      this.commissionPct = opts.commission;
    }
    if (opts.defaultQtyValue !== undefined && Number.isFinite(opts.defaultQtyValue) && opts.defaultQtyValue > 0) {
      this.defaultQty = opts.defaultQtyValue;
    }
  }

  public isEnabled(): boolean {
    return this.isActive;
  }

  public onBarStart(barIndex: number): void {
    this.currentBar = barIndex;
    if (!this.isActive) return;

    const c = this.candles[barIndex];
    if (!c) return;

    // Evaluate pending stop/limit exits on current bar high/low
    if (this.position) {
      const rule =
        this.exitRules.get(this.position.entryId) || this.exitRules.get('__any__');
      if (rule) {
        const stopPrice =
          rule.stopPrice ??
          (rule.lossTicks !== undefined
            ? this.position.direction === 'long'
              ? this.position.entryPrice - rule.lossTicks
              : this.position.entryPrice + rule.lossTicks
            : undefined);
        const limitPrice =
          rule.limitPrice ??
          (rule.profitTicks !== undefined
            ? this.position.direction === 'long'
              ? this.position.entryPrice + rule.profitTicks
              : this.position.entryPrice - rule.profitTicks
            : undefined);

        if (this.position.direction === 'long') {
          if (stopPrice !== undefined && c.low <= stopPrice) {
            this.closePositionAtPrice(Math.min(c.open, stopPrice), 'Stop Loss');
          } else if (limitPrice !== undefined && c.high >= limitPrice) {
            this.closePositionAtPrice(Math.max(c.open, limitPrice), 'Take Profit');
          }
        } else {
          if (stopPrice !== undefined && c.high >= stopPrice) {
            this.closePositionAtPrice(Math.max(c.open, stopPrice), 'Stop Loss');
          } else if (limitPrice !== undefined && c.low <= limitPrice) {
            this.closePositionAtPrice(Math.min(c.open, limitPrice), 'Take Profit');
          }
        }
      }
    }
  }

  public onBarEnd(barIndex: number): void {
    if (!this.isActive) return;
    const equity = this.getEquityAtBar(barIndex);
    this.equityCurve[barIndex] = equity;
    if (equity > this.peakEquity) {
      this.peakEquity = equity;
    }
    const dd = Math.max(0, this.peakEquity - equity);
    const ddPct = this.peakEquity > 0 ? (dd / this.peakEquity) * 100 : 0;
    if (dd > this.maxDrawdown) this.maxDrawdown = dd;
    if (ddPct > this.maxDrawdownPct) this.maxDrawdownPct = ddPct;
  }

  private computeUnrealized(price: number): number {
    if (!this.position) return 0;
    const diff =
      this.position.direction === 'long'
        ? price - this.position.entryPrice
        : this.position.entryPrice - price;
    return diff * this.position.qty;
  }

  private getEquityAtBar(barIndex: number): number {
    const price = this.candles[barIndex]?.close ?? 0;
    return this.cashBalance + this.computeUnrealized(price);
  }

  private closePositionAtPrice(exitPrice: number, reason: string): void {
    if (!this.position) return;
    const pos = this.position;
    const exitComm = (exitPrice * pos.qty * this.commissionPct) / 100;
    const rawPnl =
      pos.direction === 'long'
        ? (exitPrice - pos.entryPrice) * pos.qty
        : (pos.entryPrice - exitPrice) * pos.qty;
    const totalComm = pos.commissionPaid + exitComm;
    const netPnl = rawPnl - totalComm;
    const notional = pos.entryPrice * pos.qty;
    const pnlPct = notional > 0 ? (netPnl / notional) * 100 : 0;

    this.cashBalance += netPnl;
    this.trades.push({
      id: `tr_${this.trades.length + 1}`,
      entryId: pos.entryId,
      direction: pos.direction,
      entryIndex: pos.entryIndex,
      exitIndex: this.currentBar,
      entryPrice: pos.entryPrice,
      exitPrice,
      qty: pos.qty,
      pnl: netPnl,
      pnlPct,
      commission: totalComm,
      reason,
    });
    this.position = null;
    this.exitRules.delete(pos.entryId);
  }

  public entry(
    id: string,
    direction: 'long' | 'short',
    qty?: number,
    comment?: string
  ): void {
    this.isActive = true;
    const c = this.candles[this.currentBar];
    if (!c) return;
    const price = c.close;

    // Reverse existing opposite position if open
    if (this.position && this.position.direction !== direction) {
      this.closePositionAtPrice(price, comment || `Reverse to ${direction.toUpperCase()}`);
    }
    if (this.position && this.position.direction === direction) {
      return;
    }

    const resolvedQty =
      qty !== undefined && Number.isFinite(qty) && qty > 0
        ? qty
        : this.defaultQty > 0
          ? this.defaultQty
          : Math.max(0.001, (this.cashBalance * 0.1) / Math.max(price, 1e-6));

    const entryComm = (price * resolvedQty * this.commissionPct) / 100;
    this.position = {
      entryId: id || 'Entry',
      direction,
      entryIndex: this.currentBar,
      entryPrice: price,
      qty: resolvedQty,
      commissionPaid: entryComm,
    };
  }

  public exit(
    _id: string,
    fromEntry: string,
    opts: { stop?: number; limit?: number; profit?: number; loss?: number }
  ): void {
    this.isActive = true;
    this.exitRules.set(fromEntry || '__any__', {
      fromEntry: fromEntry || '__any__',
      stopPrice: opts.stop !== undefined && Number.isFinite(opts.stop) ? opts.stop : undefined,
      limitPrice: opts.limit !== undefined && Number.isFinite(opts.limit) ? opts.limit : undefined,
      profitTicks: opts.profit !== undefined && Number.isFinite(opts.profit) ? opts.profit : undefined,
      lossTicks: opts.loss !== undefined && Number.isFinite(opts.loss) ? opts.loss : undefined,
    });
  }

  public close(id?: string, comment?: string): void {
    this.isActive = true;
    if (!this.position) return;
    if (id && this.position.entryId !== id) return;
    const c = this.candles[this.currentBar];
    if (!c) return;
    this.closePositionAtPrice(c.close, comment || 'Close');
  }

  public closeAll(comment?: string): void {
    this.close(undefined, comment || 'Close All');
  }

  public getPositionSize(): number {
    if (!this.position) return 0;
    return this.position.direction === 'long' ? this.position.qty : -this.position.qty;
  }

  public getPositionAvgPrice(): number {
    return this.position ? this.position.entryPrice : 0;
  }

  public getOpenTradesCount(): number {
    return this.position ? 1 : 0;
  }

  public getOpenTradeEntryPrice(idx = 0): number | null {
    return idx === 0 && this.position ? this.position.entryPrice : null;
  }

  public getOpenTradeProfit(idx = 0): number | null {
    if (idx !== 0 || !this.position) return null;
    const price = this.candles[this.currentBar]?.close ?? this.position.entryPrice;
    return this.computeUnrealized(price);
  }

  public getOpenTradeSize(idx = 0): number | null {
    if (idx !== 0 || !this.position) return null;
    return this.position.direction === 'long' ? this.position.qty : -this.position.qty;
  }

  public getClosedTradesCount(): number {
    return this.trades.length;
  }

  public getClosedTradeProfit(idx: number): number | null {
    return this.trades[idx]?.pnl ?? null;
  }

  public getClosedTradeEntryPrice(idx: number): number | null {
    return this.trades[idx]?.entryPrice ?? null;
  }

  public getClosedTradeExitPrice(idx: number): number | null {
    return this.trades[idx]?.exitPrice ?? null;
  }

  public getClosedTradeSize(idx: number): number | null {
    const tr = this.trades[idx];
    if (!tr) return null;
    return tr.direction === 'long' ? tr.qty : -tr.qty;
  }

  public getWinTradesCount(): number {
    return this.trades.filter((t) => t.pnl > 0).length;
  }

  public getLossTradesCount(): number {
    return this.trades.filter((t) => t.pnl < 0).length;
  }

  public getEvenTradesCount(): number {
    return this.trades.filter((t) => t.pnl === 0).length;
  }

  public getGrossProfit(): number {
    return this.trades.reduce((s, t) => (t.pnl > 0 ? s + t.pnl : s), 0);
  }

  public getGrossLoss(): number {
    return this.trades.reduce((s, t) => (t.pnl < 0 ? s + Math.abs(t.pnl) : s), 0);
  }

  public getEquity(): number {
    return this.getEquityAtBar(this.currentBar);
  }

  public getInitialCapital(): number {
    return this.initialCapital;
  }

  public getMaxDrawdown(): number {
    return this.maxDrawdown;
  }

  public getNetProfit(): number {
    return this.cashBalance - this.initialCapital;
  }

  public cancel(id?: string): void {
    if (!id) {
      this.exitRules.clear();
    } else {
      this.exitRules.delete(id);
    }
  }

  public cancelAll(): void {
    this.exitRules.clear();
  }

  public buildReport(): StrategyReport | undefined {
    if (!this.isActive) return undefined;
    const lastPrice = this.candles[this.candles.length - 1]?.close ?? 0;
    const unrealized = this.computeUnrealized(lastPrice);
    const finalEquity = this.cashBalance + unrealized;
    const netProfit = finalEquity - this.initialCapital;
    const netProfitPct =
      this.initialCapital > 0 ? (netProfit / this.initialCapital) * 100 : 0;

    let grossProfit = 0;
    let grossLoss = 0;
    let winningTrades = 0;
    let losingTrades = 0;
    for (const tr of this.trades) {
      if (tr.pnl >= 0) {
        grossProfit += tr.pnl;
        winningTrades++;
      } else {
        grossLoss += Math.abs(tr.pnl);
        losingTrades++;
      }
    }
    const totalTrades = this.trades.length;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
    const profitFactor =
      grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;
    const avgTradePnl =
      totalTrades > 0
        ? this.trades.reduce((acc, tr) => acc + tr.pnl, 0) / totalTrades
        : 0;

    return {
      title: this.title,
      initialCapital: this.initialCapital,
      finalEquity,
      netProfit,
      netProfitPct,
      totalTrades,
      winningTrades,
      losingTrades,
      winRate,
      profitFactor,
      maxDrawdown: this.maxDrawdown,
      maxDrawdownPct: this.maxDrawdownPct,
      avgTradePnl,
      grossProfit,
      grossLoss,
      openPosition: this.position
        ? {
            direction: this.position.direction,
            entryIndex: this.position.entryIndex,
            entryPrice: this.position.entryPrice,
            qty: this.position.qty,
            unrealizedPnl: unrealized,
          }
        : null,
      trades: this.trades,
      equityCurve: this.equityCurve,
    };
  }
}
