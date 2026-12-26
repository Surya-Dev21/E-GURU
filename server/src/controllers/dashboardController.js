import prisma from '../config/db.js';

export async function getDashboard(req, res, next) {
  try {
    const activePeriod = await prisma.period.findFirst({
      where: { status: 'open' },
      include: { instrument: true },
    });

    const teachersList = await prisma.teacher.findMany({ where: { isActive: true } });
    const totalTeachers = teachersList.length;

    const employmentStatusCounts = {};
    teachersList.forEach(t => {
      const status = t.employmentStatus || 'Lainnya';
      employmentStatusCounts[status] = (employmentStatusCounts[status] || 0) + 1;
    });

    const recentAuditLogs = await prisma.auditLog.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { name: true, username: true },
        },
      },
    });

    const rawSettings = await prisma.setting.findMany();
    const schoolSettings = {};
    rawSettings.forEach(s => { schoolSettings[s.key] = s.value; });

    let assessmentStats = {
      belum: 0,
      draft: 0,
      final: 0,
    };

    let scoreStats = null;

    if (activePeriod) {
      const assessments = await prisma.assessment.findMany({
        where: { periodId: activePeriod.id },
      });

      const assessmentMap = new Map(assessments.map(a => [a.teacherId, a]));

      let finalScoresList = [];
      let predicatesCount = { 'Sangat Baik': 0, 'Baik': 0, 'Cukup': 0, 'Kurang': 0 };

      for (const t of teachersList) {
        const assessment = assessmentMap.get(t.id);
        if (!assessment) {
          assessmentStats.belum++;
        } else if (assessment.status === 'draft') {
          assessmentStats.draft++;
        } else if (assessment.status === 'final') {
          assessmentStats.final++;
          if (assessment.finalScore !== null) {
            finalScoresList.push(Number(assessment.finalScore));
          }
          if (assessment.predicate && predicatesCount[assessment.predicate] !== undefined) {
            predicatesCount[assessment.predicate]++;
          }
        }
      }

      // If user is NOT pure admin (i.e. has principal role or is principal)
      const canSeeScores = req.user.isPrincipal;
      if (canSeeScores) {
        const avgScore = finalScoresList.length > 0
          ? finalScoresList.reduce((a, b) => a + b, 0) / finalScoresList.length
          : 0;

        scoreStats = {
          averageScore: Number(avgScore.toFixed(2)),
          predicatesDistribution: predicatesCount,
          totalAssessed: finalScoresList.length,
        };
      }
    }

    res.json({
      activePeriod,
      totalTeachers,
      assessmentStats,
      scoreStats, // will be null if admin without principal role
      employmentStatusCounts,
      recentAuditLogs,
      schoolSettings,
    });
  } catch (err) {
    next(err);
  }
}
