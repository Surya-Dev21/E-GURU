import { describe, it, expect } from 'vitest';
import { calculateScores } from '../src/services/scoreCalculator.js';

describe('Score Calculator Service', () => {
  const mockInstrument = {
    predicateThresholds: {
      sangatBaik: 87.50,
      baik: 62.50,
      cukup: 37.50,
    },
    aspects: [
      {
        id: 1,
        name: 'Kedisiplinan',
        weight: 20,
        indicators: [{ id: 1 }, { id: 2 }],
      },
      {
        id: 2,
        name: 'Profesionalisme',
        weight: 80,
        indicators: [{ id: 3 }, { id: 4 }],
      },
    ],
  };

  it('calculates all score 4 as 100 and Sangat Baik', () => {
    const scores = { 1: 4, 2: 4, 3: 4, 4: 4 };
    const result = calculateScores(mockInstrument, scores);
    expect(result.finalScore).toBe(100);
    expect(result.predicate).toBe('Sangat Baik');
  });

  it('calculates all score 3 as 75 and Baik', () => {
    const scores = { 1: 3, 2: 3, 3: 3, 4: 3 };
    const result = calculateScores(mockInstrument, scores);
    expect(result.finalScore).toBe(75);
    expect(result.predicate).toBe('Baik');
  });

  it('calculates all score 2 as 50 and Cukup', () => {
    const scores = { 1: 2, 2: 2, 3: 2, 4: 2 };
    const result = calculateScores(mockInstrument, scores);
    expect(result.finalScore).toBe(50);
    expect(result.predicate).toBe('Cukup');
  });

  it('calculates all score 1 as 25 and Kurang', () => {
    const scores = { 1: 1, 2: 1, 3: 1, 4: 1 };
    const result = calculateScores(mockInstrument, scores);
    expect(result.finalScore).toBe(25);
    expect(result.predicate).toBe('Kurang');
  });

  it('handles exact boundary thresholds correctly', () => {
    // 87.50 -> Sangat Baik
    // We can construct scores or mock weights.
    // Let's test boundary thresholds with a custom score map if needed.
    const customInstrument = {
      predicateThresholds: { sangatBaik: 87.50, baik: 62.50, cukup: 37.50 },
      aspects: [
        {
          id: 1,
          name: 'Aspek 1',
          weight: 100,
          indicators: [{ id: 1 }], // max 4 points -> score 3.5 out of 4 -> 87.50%
        },
      ],
    };
    // Let's test score 3 -> 75 (Baik), score 4 -> 100 (Sangat Baik).
    const r2 = calculateScores({
      predicateThresholds: { sangatBaik: 87.50, baik: 62.50, cukup: 37.50 },
      aspects: [{ id: 1, name: 'A', weight: 100, indicators: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }, { id: 7 }, { id: 8 }] }],
    }, { 1: 4, 2: 4, 3: 4, 4: 4, 5: 3, 6: 3, 7: 3, 8: 3 }); // 3.5 average -> 87.50%
    expect(r2.finalScore).toBe(87.50);
    expect(r2.predicate).toBe('Sangat Baik');
  });
});
