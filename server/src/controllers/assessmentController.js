import prisma from '../config/db.js';
import { calculateScores } from '../services/scoreCalculator.js';
import { logAudit } from '../services/auditService.js';
import { generateAssessmentReport } from '../services/reportService.js';
import { generateIndividualAssessmentExcel, generateRecapExcel } from '../services/excelService.js';

export async function getAssessments(req, res, next) {
  try {
    const { periodId, teacherId, status } = req.query;
    const where = {};
    if (periodId) where.periodId = Number(periodId);
    if (teacherId) where.teacherId = Number(teacherId);
    if (status) where.status = status;

    const assessments = await prisma.assessment.findMany({
      where,
      include: {
        period: { include: { instrument: true } },
        teacher: true,
        assessor: { select: { id: true, name: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    // Security check: Admin without principal role must NOT see scores, predicates, notes, etc.
    const canSeeScores = req.user.isPrincipal;

    const sanitized = assessments.map(a => {
      const item = { ...a };
      if (!canSeeScores) {
        delete item.finalScore;
        delete item.predicate;
        delete item.notes;
        delete item.recommendation;
        delete item.snapshot;
      }
      return item;
    });

    res.json({ assessments: sanitized });
  } catch (err) {
    next(err);
  }
}

export async function getAssessmentDetail(req, res, next) {
  try {
    const id = Number(req.params.id);
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        period: { include: { instrument: { include: { aspects: { include: { indicators: true }, orderBy: { sortOrder: 'asc' } } } } } },
        teacher: true,
        assessor: { select: { id: true, name: true } },
        scores: true,
        aspectNotes: true,
      },
    });

    if (!assessment) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Penilaian tidak ditemukan.' } });
    }

    const canSeeScores = req.user.isPrincipal;
    if (!canSeeScores) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin tanpa peran kepala sekolah tidak diizinkan melihat detail skor penilaian.' } });
    }

    res.json({ assessment });
  } catch (err) {
    next(err);
  }
}

export async function upsertAssessment(req, res, next) {
  try {
    const { periodId, teacherId } = req.params;
    const { scores, aspectNotes, notes, recommendation } = req.body;

    const period = await prisma.period.findUnique({
      where: { id: Number(periodId) },
      include: { instrument: { include: { aspects: { include: { indicators: true } } } } },
    });

    if (!period || period.status === 'closed') {
      return res.status(400).json({ error: { code: 'PERIOD_CLOSED', message: 'Periode penilaian tidak aktif atau sudah ditutup.' } });
    }

    // Calculate scores on server
    const scoreResult = calculateScores(period.instrument, scores || {});

    // Upsert assessment
    let assessment = await prisma.assessment.findUnique({
      where: {
        periodId_teacherId: {
          periodId: Number(periodId),
          teacherId: Number(teacherId),
        },
      },
    });

    if (assessment && assessment.status === 'final') {
      return res.status(400).json({ error: { code: 'ASSESSMENT_FINAL', message: 'Penilaian sudah final dan terkunci. Buka kembali terlebih dahulu untuk mengubah.' } });
    }

    if (assessment) {
      assessment = await prisma.assessment.update({
        where: { id: assessment.id },
        data: {
          assessorId: req.user.id,
          finalScore: scoreResult.finalScore,
          predicate: scoreResult.predicate,
          notes: notes || null,
          recommendation: recommendation || null,
        },
      });

      // Update scores
      await prisma.assessmentScore.deleteMany({ where: { assessmentId: assessment.id } });
      const scoreData = Object.entries(scores || {}).map(([indId, val]) => ({
        assessmentId: assessment.id,
        indicatorId: Number(indId),
        score: Number(val),
      }));
      if (scoreData.length > 0) {
        await prisma.assessmentScore.createMany({ data: scoreData });
      }

      // Update aspect notes
      await prisma.assessmentAspectNote.deleteMany({ where: { assessmentId: assessment.id } });
      const noteData = Object.entries(aspectNotes || {}).map(([aspId, text]) => ({
        assessmentId: assessment.id,
        aspectId: Number(aspId),
        note: text || null,
      }));
      if (noteData.length > 0) {
        await prisma.assessmentAspectNote.createMany({ data: noteData });
      }
    } else {
      assessment = await prisma.assessment.create({
        data: {
          periodId: Number(periodId),
          teacherId: Number(teacherId),
          assessorId: req.user.id,
          status: 'draft',
          finalScore: scoreResult.finalScore,
          predicate: scoreResult.predicate,
          notes: notes || null,
          recommendation: recommendation || null,
          scores: {
            create: Object.entries(scores || {}).map(([indId, val]) => ({
              indicatorId: Number(indId),
              score: Number(val),
            })),
          },
          aspectNotes: {
            create: Object.entries(aspectNotes || {}).map(([aspId, text]) => ({
              aspectId: Number(aspId),
              note: text || null,
            })),
          },
        },
      });
    }

    await logAudit({
      userId: req.user.id,
      action: 'SAVE_DRAFT',
      subjectType: 'Assessment',
      subjectId: assessment.id,
    });

    res.json({ assessment, scoreResult });
  } catch (err) {
    next(err);
  }
}

export async function finalizeAssessment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        period: { include: { instrument: { include: { aspects: { include: { indicators: true } } } } } },
        teacher: true,
        assessor: true,
        scores: true,
        aspectNotes: true,
      },
    });

    if (!assessment) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Penilaian tidak ditemukan.' } });
    }

    if (assessment.period.status === 'closed') {
      return res.status(400).json({ error: { code: 'PERIOD_CLOSED', message: 'Periode sudah ditutup.' } });
    }

    // Check if all indicators are filled
    const allIndicators = [];
    assessment.period.instrument.aspects.forEach(asp => {
      asp.indicators.forEach(ind => allIndicators.push(ind.id));
    });

    const scoreMap = {};
    assessment.scores.forEach(s => {
      scoreMap[s.indicatorId] = s.score;
    });

    for (const indId of allIndicators) {
      if (!scoreMap[indId]) {
        return res.status(400).json({
          error: { code: 'INCOMPLETE_ASSESSMENT', message: 'Finalisasi ditolak. Terdapat indikator yang belum diisi.' },
        });
      }
    }

    // Recalculate scores to ensure accuracy
    const scoreResult = calculateScores(assessment.period.instrument, scoreMap);

    // Fetch settings for snapshot
    const rawSettings = await prisma.setting.findMany();
    const settingsObj = {};
    rawSettings.forEach(s => { settingsObj[s.key] = s.value; });

    const snapshot = {
      settings: settingsObj,
      teacher: assessment.teacher,
      assessorName: assessment.assessor.name,
      aspects: scoreResult.aspectResults,
      finalScore: scoreResult.finalScore,
      predicate: scoreResult.predicate,
      predicateThresholds: assessment.period.instrument.predicateThresholds,
    };

    const updated = await prisma.assessment.update({
      where: { id },
      data: {
        status: 'final',
        finalScore: scoreResult.finalScore,
        predicate: scoreResult.predicate,
        snapshot,
        finalizedAt: new Date(),
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'FINALIZE',
      subjectType: 'Assessment',
      subjectId: id,
    });

    res.json({ assessment: updated, scoreResult });
  } catch (err) {
    next(err);
  }
}

export async function reopenAssessment(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { reason } = req.body;

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: { period: true },
    });

    if (!assessment) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Penilaian tidak ditemukan.' } });
    }

    if (assessment.period.status === 'closed') {
      return res.status(400).json({ error: { code: 'PERIOD_CLOSED', message: 'Periode sudah ditutup, tidak dapat dibuka kembali.' } });
    }

    const updated = await prisma.assessment.update({
      where: { id },
      data: {
        status: 'draft',
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'REOPEN',
      subjectType: 'Assessment',
      subjectId: id,
      reason: reason || 'Buka kembali penilaian oleh Kepala Sekolah',
    });

    res.json({ assessment: updated, message: 'Penilaian berhasil dibuka kembali menjadi draf.' });
  } catch (err) {
    next(err);
  }
}

export async function getReportDocx(req, res, next) {
  try {
    const id = Number(req.params.id);
    const assessment = await prisma.assessment.findUnique({ where: { id } });

    if (!assessment || assessment.status !== 'final') {
      return res.status(400).json({ error: { code: 'NOT_FINAL', message: 'Laporan hanya dapat diunduh untuk penilaian yang berstatus final.' } });
    }

    const { buffer, filename } = await generateAssessmentReport(id);

    await logAudit({
      userId: req.user.id,
      action: 'DOWNLOAD_REPORT',
      subjectType: 'Assessment',
      subjectId: id,
    });

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function getReportExcel(req, res, next) {
  try {
    const id = Number(req.params.id);
    const assessment = await prisma.assessment.findUnique({ where: { id } });

    if (!assessment || assessment.status !== 'final') {
      return res.status(400).json({ error: { code: 'NOT_FINAL', message: 'Laporan hanya dapat diunduh untuk penilaian yang berstatus final.' } });
    }

    const { buffer, filename } = await generateIndividualAssessmentExcel(id);

    await logAudit({
      userId: req.user.id,
      action: 'DOWNLOAD_REPORT',
      subjectType: 'Assessment',
      subjectId: id,
    });

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
}

export async function getRecapExcel(req, res, next) {
  try {
    const periodId = Number(req.params.periodId);
    const period = await prisma.period.findUnique({ where: { id: periodId } });

    if (!period) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Periode tidak ditemukan.' } });
    }

    const { buffer, filename } = await generateRecapExcel(periodId);

    await logAudit({
      userId: req.user.id,
      action: 'DOWNLOAD_RECAP',
      subjectType: 'Period',
      subjectId: periodId,
    });

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
}
