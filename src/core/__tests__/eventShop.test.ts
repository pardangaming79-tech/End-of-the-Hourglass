import { describe, expect, it } from 'vitest';
import { loadGameData } from '../../data/loader';
import {
  createDefaultSave,
  exportSaveCode,
  importSaveCode,
} from '../../save/saveManager';
import {
  getEventShopPurchasedCount,
  getEventShopState,
  purchaseEventShopItem,
} from '../eventShop';
import { getEventTokenBalance } from '../eventTower';

const data = loadGameData();
const shopCfg = data.eventShop;
const ev = data.events.events.find((e) => e.id === shopCfg.eventId)!;

const ACTIVE_MS = Date.parse('2026-12-20T12:00:00+07:00');
const UPCOMING_MS = Date.parse('2026-12-10T12:00:00+07:00');
const GRACE_MS = Date.parse(ev.endDate) + 2 * 86400 * 1000; // 2 days after end (< 3 grace days)
const AFTER_GRACE_MS = Date.parse(ev.endDate) + 4 * 86400 * 1000; // 4 days after end (> 3 grace days)

describe('Event Shop — Purchases, Limits, Grace Period & Persistence', () => {
  it('deducts tokens, grants reward, and persists purchase count across save/load', () => {
    let save = createDefaultSave(ACTIVE_MS);
    save.eventTokens = { [ev.id]: 500 };

    // Buy Tiket Legenda x1 (100 tokens)
    const r1 = purchaseEventShopItem(save, ev.id, 'legend_ticket_1', data, ACTIVE_MS);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.remainingTokens).toBe(400);
    expect(r1.save.currencies.legendTicket).toBe(1);
    expect(getEventShopPurchasedCount(r1.save, ev.id, 'legend_ticket_1')).toBe(1);

    // Buy Fragmen Aurelia x10 (60 tokens)
    const r2 = purchaseEventShopItem(r1.save, ev.id, 'frag_aurelia_10', data, ACTIVE_MS);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(getEventTokenBalance(r2.save, ev.id)).toBe(340);
    const aurelia = r2.save.heroes.find((h) => h.heroId === 'dawn_vanguard');
    expect(aurelia?.fragments).toBe(10);

    // Buy Material Gear x5 (30 tokens) & Gold x5000 (20 tokens)
    const r3 = purchaseEventShopItem(r2.save, ev.id, 'gear_mat_5', data, ACTIVE_MS);
    expect(r3.ok).toBe(true);
    if (!r3.ok) return;
    expect(r3.save.gears?.find((g) => g.id === 'material_gear')?.count).toBe(5);

    const r4 = purchaseEventShopItem(r3.save, ev.id, 'gold_5000', data, ACTIVE_MS);
    expect(r4.ok).toBe(true);
    if (!r4.ok) return;
    expect(r4.save.currencies.gold).toBe(save.currencies.gold + 5000);

    // Persist through Export/Import Save Code
    const code = exportSaveCode(r4.save);
    const restored = importSaveCode(code);
    expect(getEventShopPurchasedCount(restored, ev.id, 'legend_ticket_1')).toBe(1);
    expect(getEventShopPurchasedCount(restored, ev.id, 'frag_aurelia_10')).toBe(1);
    expect(getEventTokenBalance(restored, ev.id)).toBe(290);
  });

  it('rejects purchase when tokens are insufficient without altering save', () => {
    const save = createDefaultSave(ACTIVE_MS);
    save.eventTokens = { [ev.id]: 50 };

    const res = purchaseEventShopItem(save, ev.id, 'legend_ticket_1', data, ACTIVE_MS);
    expect(res.ok).toBe(false);
    expect(getEventTokenBalance(save, ev.id)).toBe(50);
    expect(getEventShopPurchasedCount(save, ev.id, 'legend_ticket_1')).toBe(0);
  });

  it('rejects purchase when item purchase limit is reached', () => {
    let save = createDefaultSave(ACTIVE_MS);
    save.eventTokens = { [ev.id]: 5000 };

    for (let i = 0; i < 10; i++) {
      const r = purchaseEventShopItem(save, ev.id, 'legend_ticket_1', data, ACTIVE_MS);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      save = r.save;
    }

    expect(getEventShopPurchasedCount(save, ev.id, 'legend_ticket_1')).toBe(10);
    const overLimit = purchaseEventShopItem(save, ev.id, 'legend_ticket_1', data, ACTIVE_MS);
    expect(overLimit.ok).toBe(false);
    expect(getEventTokenBalance(save, ev.id)).toBe(4000);
  });

  it('keeps shop open during active event and grace period, and locks after grace period', () => {
    const upcomingState = getEventShopState(ev, shopCfg, UPCOMING_MS);
    expect(upcomingState.open).toBe(false);

    const activeState = getEventShopState(ev, shopCfg, ACTIVE_MS);
    expect(activeState.open).toBe(true);
    if (activeState.open) {
      expect(activeState.inGracePeriod).toBe(false);
    }

    const graceState = getEventShopState(ev, shopCfg, GRACE_MS);
    expect(graceState.open).toBe(true);
    if (graceState.open) {
      expect(graceState.inGracePeriod).toBe(true);
      expect(graceState.graceDaysRemaining).toBe(1);
    }

    const save = createDefaultSave(GRACE_MS);
    save.eventTokens = { [ev.id]: 100 };
    const buyInGrace = purchaseEventShopItem(save, ev.id, 'legend_ticket_1', data, GRACE_MS);
    expect(buyInGrace.ok).toBe(true);

    const closedState = getEventShopState(ev, shopCfg, AFTER_GRACE_MS);
    expect(closedState.open).toBe(false);
    const buyAfterGrace = purchaseEventShopItem(
      save,
      ev.id,
      'legend_ticket_1',
      data,
      AFTER_GRACE_MS,
    );
    expect(buyAfterGrace.ok).toBe(false);
  });
});
