import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

const DEFAULT_INSTRUMENT_NAME = 'Instrumen Penilaian Kinerja Guru';
const legacyDefaultNamePattern = /^Instrumen Penilaian Kinerja Guru(?: Standar v\d+)?(?: \(v\d+\))?$/i;
let namesNormalized = false;

export async function normalizeLegacyInstrumentNames() {
  if (namesNormalized) return;
  const rows = await prisma.instrument.findMany({ select: { id: true, name: true } });
  for (const row of rows) {
    if (row.name !== DEFAULT_INSTRUMENT_NAME && legacyDefaultNamePattern.test(row.name)) {
      await prisma.instrument.update({
        where: { id: row.id },
        data: { name: DEFAULT_INSTRUMENT_NAME },
      });
    }
  }
  namesNormalized = true;
}

export async function getInstruments(req, res, next) {
  try {
    await normalizeLegacyInstrumentNames();
    const instruments = await prisma.instrument.findMany({
      include: {
        aspects: {
          include: { indicators: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: {
          select: { periods: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ instruments });
  } catch (err) {
    next(err);
  }
}

export async function createInstrument(req, res, next) {
  try {
    const { name, predicateThresholds, aspects } = req.body;

    const instrument = await prisma.instrument.create({
      data: {
        name,
        status: 'draft',
        predicateThresholds: predicateThresholds || { sangatBaik: 87.50, baik: 62.50, cukup: 37.50 },
        aspects: {
          create: aspects.map((asp, idx) => ({
            name: asp.name,
            weight: asp.weight,
            sortOrder: asp.sortOrder || idx + 1,
            indicators: {
              create: asp.indicators.map((ind, indIdx) => ({
                name: ind.name,
                rubric: ind.rubric,
                sortOrder: ind.sortOrder || indIdx + 1,
              })),
            },
          })),
        },
      },
      include: { aspects: { include: { indicators: true } } },
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE',
      subjectType: 'Instrument',
      subjectId: instrument.id,
    });

    res.status(201).json({ instrument });
  } catch (err) {
    next(err);
  }
}

export async function updateInstrument(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { name, predicateThresholds, aspects } = req.body;

    const existing = await prisma.instrument.findUnique({
      where: { id },
      include: { aspects: { include: { indicators: true } } },
    });
    if (!existing) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Instrumen tidak ditemukan.' },
      });
    }

    const existingAspectIds = new Set(existing.aspects.map((asp) => asp.id));
    const existingIndicatorIds = new Set(
      existing.aspects.flatMap((asp) => asp.indicators.map((ind) => ind.id))
    );
    for (const asp of aspects) {
      if (asp.id && !existingAspectIds.has(asp.id)) {
        return res.status(400).json({
          error: { code: 'INVALID_ASPECT_ID', message: 'Aspek tidak termasuk dalam instrumen ini.' },
        });
      }
      for (const ind of asp.indicators) {
        if (ind.id && !existingIndicatorIds.has(ind.id)) {
          return res.status(400).json({
            error: { code: 'INVALID_INDICATOR_ID', message: 'Indikator tidak termasuk dalam instrumen ini.' },
          });
        }
      }
    }

    const instrument = await prisma.$transaction(async (tx) => {
      await tx.instrument.update({
        where: { id },
        data: {
          name,
          predicateThresholds: predicateThresholds || existing.predicateThresholds,
        },
      });

      const keptAspectIds = new Set();
      const keptIndicatorIds = new Set();

      for (const [idx, asp] of aspects.entries()) {
        const aspectData = {
          name: asp.name,
          weight: asp.weight,
          sortOrder: asp.sortOrder || idx + 1,
        };
        let aspectId = asp.id;
        if (aspectId) {
          await tx.aspect.update({ where: { id: aspectId }, data: aspectData });
        } else {
          const created = await tx.aspect.create({
            data: { ...aspectData, instrumentId: id },
          });
          aspectId = created.id;
        }
        keptAspectIds.add(aspectId);

        for (const [indIdx, ind] of asp.indicators.entries()) {
          const indicatorData = {
            name: ind.name,
            rubric: ind.rubric,
            sortOrder: ind.sortOrder || indIdx + 1,
            aspectId,
          };
          if (ind.id) {
            await tx.indicator.update({ where: { id: ind.id }, data: indicatorData });
            keptIndicatorIds.add(ind.id);
          } else {
            const created = await tx.indicator.create({ data: indicatorData });
            keptIndicatorIds.add(created.id);
          }
        }
      }

      const removedIndicatorIds = [...existingIndicatorIds].filter((indId) => !keptIndicatorIds.has(indId));
      if (removedIndicatorIds.length > 0) {
        await tx.assessmentScore.deleteMany({ where: { indicatorId: { in: removedIndicatorIds } } });
        await tx.indicator.deleteMany({ where: { id: { in: removedIndicatorIds } } });
      }

      const removedAspectIds = [...existingAspectIds].filter((aspId) => !keptAspectIds.has(aspId));
      if (removedAspectIds.length > 0) {
        await tx.assessmentAspectNote.deleteMany({ where: { aspectId: { in: removedAspectIds } } });
        await tx.aspect.deleteMany({ where: { id: { in: removedAspectIds } } });
      }

      return tx.instrument.findUnique({
        where: { id },
        include: {
          aspects: {
            include: { indicators: { orderBy: { sortOrder: 'asc' } } },
            orderBy: { sortOrder: 'asc' },
          },
          _count: { select: { periods: true } },
        },
      });
    });

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE',
      subjectType: 'Instrument',
      subjectId: instrument.id,
    });

    res.json({ instrument });
  } catch (err) {
    next(err);
  }
}

export async function updateInstrumentStatus(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;

    const existing = await prisma.instrument.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Instrumen tidak ditemukan.' },
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (status === 'active') {
        await tx.instrument.updateMany({
          where: { status: 'active', id: { not: id } },
          data: { status: 'archived' },
        });
      }
      return tx.instrument.update({
        where: { id },
        data: { status },
        include: {
          aspects: {
            include: { indicators: true },
            orderBy: { sortOrder: 'asc' },
          },
          _count: { select: { periods: true } },
        },
      });
    });

    const action = status === 'active' ? 'ACTIVATE' : status === 'archived' ? 'ARCHIVE' : 'UPDATE_STATUS';
    await logAudit({
      userId: req.user.id,
      action,
      subjectType: 'Instrument',
      subjectId: id,
    });

    const messages = {
      active: 'Instrumen berhasil diaktifkan. Instrumen aktif sebelumnya (jika ada) otomatis diarsipkan.',
      archived: 'Instrumen berhasil diarsipkan.',
      draft: 'Status instrumen diubah menjadi Draf.',
    };

    res.json({ instrument: updated, message: messages[status] });
  } catch (err) {
    next(err);
  }
}

export async function deleteInstrument(req, res, next) {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.instrument.findUnique({
      where: { id },
      include: { _count: { select: { periods: true } } },
    });

    if (!existing) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Instrumen tidak ditemukan.' },
      });
    }

    if (existing.status !== 'draft') {
      return res.status(400).json({
        error: {
          code: 'INVALID_STATUS',
          message: 'Hanya instrumen berstatus Draf yang dapat dihapus. Untuk instrumen lain, gunakan Arsipkan.',
        },
      });
    }

    if (existing._count.periods > 0) {
      return res.status(400).json({
        error: {
          code: 'INSTRUMENT_IN_USE',
          message: 'Instrumen sudah digunakan dalam periode penilaian dan tidak dapat dihapus.',
        },
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.indicator.deleteMany({ where: { aspect: { instrumentId: id } } });
      await tx.aspect.deleteMany({ where: { instrumentId: id } });
      await tx.instrument.delete({ where: { id } });
    });

    await logAudit({
      userId: req.user.id,
      action: 'DELETE',
      subjectType: 'Instrument',
      subjectId: id,
    });

    res.json({ message: 'Instrumen draf berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}
