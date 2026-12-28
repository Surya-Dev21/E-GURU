import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';
import { normalizeLegacyInstrumentNames } from './instrumentController.js';

export async function getPeriods(req, res, next) {
  try {
    await normalizeLegacyInstrumentNames();
    const periods = await prisma.period.findMany({
      include: { instrument: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ periods });
  } catch (err) {
    next(err);
  }
}

export async function createPeriod(req, res, next) {
  try {
    const { schoolYear, date, instrumentId, status } = req.body;

    if (status === 'open') {
      await prisma.period.updateMany({
        where: { status: 'open' },
        data: { status: 'closed' },
      });
    }

    const period = await prisma.period.create({
      data: {
        schoolYear,
        date: new Date(date),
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
    const { schoolYear, date, instrumentId, status } = req.body;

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
        date: new Date(date),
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
