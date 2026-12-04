import { interleave, planSlots, type DailyWindow } from './plan';

const WINDOW_10_18: DailyWindow = { startHour: 10, startMinute: 0, endHour: 18, endMinute: 0 };

describe('planSlots', () => {
  it('pose des créneaux à intervalle fixe de 10:00 à 18:00 inclus', () => {
    const now = new Date(2026, 11, 4, 6, 0, 0);
    const slots = planSlots(now, WINDOW_10_18, 60, 20);
    // 10,11,…,18 = 9 créneaux le premier jour, puis le jour suivant.
    expect(slots.slice(0, 9).map((d) => d.getHours())).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(slots[9].getDate()).toBe(5);
    expect(slots[9].getHours()).toBe(10);
  });

  it("n'a jamais de créneau hors fenêtre et garde un écart exact", () => {
    const now = new Date(2026, 11, 4, 0, 0, 0);
    const slots = planSlots(now, WINDOW_10_18, 30, 60);
    for (const s of slots) {
      const minutes = s.getHours() * 60 + s.getMinutes();
      expect(minutes).toBeGreaterThanOrEqual(600);
      expect(minutes).toBeLessThanOrEqual(1080);
    }
    // 10:00 → 18:00 par 30 min = 17 créneaux/jour.
    expect(slots[16].getHours()).toBe(18);
    expect(slots[17].getHours()).toBe(10);
    expect(slots[1].getTime() - slots[0].getTime()).toBe(30 * 60_000);
  });

  it("saute les créneaux déjà passés aujourd'hui", () => {
    const now = new Date(2026, 11, 4, 12, 10, 0);
    const slots = planSlots(now, WINDOW_10_18, 30, 3);
    expect(slots[0].getHours()).toBe(12);
    expect(slots[0].getMinutes()).toBe(30);
  });

  it("reporte au lendemain après la fin de fenêtre", () => {
    const now = new Date(2026, 11, 4, 19, 0, 0);
    const slots = planSlots(now, WINDOW_10_18, 60, 2);
    expect(slots[0].getDate()).toBe(5);
    expect(slots[0].getHours()).toBe(10);
  });

  it('respecte le nombre demandé (plafond de la file)', () => {
    const now = new Date(2026, 11, 4, 0, 0, 0);
    expect(planSlots(now, WINDOW_10_18, 15, 60)).toHaveLength(60);
  });

  it('renvoie [] pour une fenêtre ou un intervalle invalide', () => {
    const now = new Date(2026, 11, 4, 0, 0, 0);
    expect(planSlots(now, { ...WINDOW_10_18, endHour: 9 }, 30, 5)).toEqual([]);
    expect(planSlots(now, WINDOW_10_18, 0, 5)).toEqual([]);
    expect(planSlots(now, WINDOW_10_18, 30, 0)).toEqual([]);
  });
});

describe('interleave', () => {
  it('alterne puis termine avec le reste', () => {
    expect(interleave<number | string>([1, 2, 3], ['a'])).toEqual([1, 'a', 2, 3]);
    expect(interleave<string>([], ['a', 'b'])).toEqual(['a', 'b']);
  });
});
