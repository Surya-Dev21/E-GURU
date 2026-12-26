import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function getPeriods(req, res, next) {
  try {
    const periods = await prisma.period.findMany({
      include: { instrument: { select: { id: true, name: true, version: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ periods });
  } catch (err) {
    next(err);
  }
}

export async function createPeriod(req, res, next) {
  try {
    const { schoolYear, semester, instrumentId, status } = req.body;

    // If setting status to 'open', ensure no other period is open
    if (status === 'open') {
      await prisma.period.updateMany({
        where: { status: 'open' },
        data: { status: 'closed' },
      });
    }

    const period = await prisma.period.create({
      data: {
        schoolYear,
        semester,
        instrumentId,
        status: status || 'draft',
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE',
      subjectType: 'Period',
      subjectId: period.id,
    });

    res.status(201).json({ period });
  } catch (err) {
    next(err);
  }
}

export async function updatePeriod(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { schoolYear, semester, instrumentId, status } = req.body;

    if (status === 'open') {
      await prisma.period.updateMany({
        where: { id: { not: id }, status: 'open' },
        data: { status: 'closed' },
      });
    }

    const period = await prisma.period.update({
      where: { id },
      data: {
        schoolYear,
        semester,
        instrumentId,
        status,
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE',
      subjectType: 'Period',
      subjectId: period.id,
    });

    res.json({ period });
  } catch (err) {
    next(err);
  }
}
