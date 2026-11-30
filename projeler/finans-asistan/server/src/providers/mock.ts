import { mockHistory, mockQuote } from '../../../shared/mock-market';
import type { Asset, Range } from '../../../shared/types';
import type { MarketProvider } from './types';

/** Ağ gerektirmeyen deterministik sağlayıcı (DATA_MODE=mock ve testler). */
export class MockProvider implements MarketProvider {
  readonly id = 'mock';
  constructor(private now: () => number = Date.now) {}
  async quotes(assets: Asset[]) {
    return assets.map((a) => mockQuote(a.symbol, this.now()));
  }
  async history(asset: Asset, range: Range) {
    return mockHistory(asset.symbol, range, this.now());
  }
}
