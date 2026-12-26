export function calculateScores(instrument, scoresMap) {
  // instrument has aspects, each aspect has indicators
  let totalWeightedScore = 0;
  const aspectResults = [];

  for (const aspect of instrument.aspects) {
    const indicators = aspect.indicators;
    const indicatorCount = indicators.length;
    let aspectTotalScore = 0;
    let allAnswered = true;

    for (const ind of indicators) {
      const score = scoresMap[ind.id];
      if (score === undefined || score === null || score < 1 || score > 4) {
        allAnswered = false;
        aspectTotalScore += 0;
      } else {
        aspectTotalScore += Number(score);
      }
    }

    const maxAspectScore = indicatorCount * 4;
    const aspectScore = maxAspectScore > 0 ? (aspectTotalScore / maxAspectScore) * 100 : 0;
    const weightedScore = aspectScore * (aspect.weight / 100);

    totalWeightedScore += weightedScore;

    aspectResults.push({
      aspectId: aspect.id,
      aspectName: aspect.name,
      weight: aspect.weight,
      totalScore: aspectTotalScore,
      maxScore: maxAspectScore,
      aspectScore: Number(aspectScore.toFixed(2)),
      weightedScore: Number(weightedScore.toFixed(2)),
      allAnswered,
    });
  }

  const finalScore = Number(totalWeightedScore.toFixed(2));
  const thresholds = instrument.predicateThresholds || { sangatBaik: 87.50, baik: 62.50, cukup: 37.50 };

  let predicate = 'Kurang';
  if (finalScore >= thresholds.sangatBaik) {
    predicate = 'Sangat Baik';
  } else if (finalScore >= thresholds.baik) {
    predicate = 'Baik';
  } else if (finalScore >= thresholds.cukup) {
    predicate = 'Cukup';
  }

  return {
    finalScore,
    predicate,
    aspectResults,
  };
}
