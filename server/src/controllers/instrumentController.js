import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function getInstruments(req, res, next) {
  try {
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
        version: 1,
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

    const existing = await prisma.instrument.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'Instrumen tidak ditemukan.' },
      });
    }

    // Check if instrument is used in any period
    const usedCount = await prisma.period.count({ where: { instrumentId: id } });

    if (usedCount > 0) {
      // Per rule: "Instrumen yang sudah dipakai tidak bisa diubah, buat versi baru."
      const baseName = existing.name.split(' (v')[0];
      const latestVersion = await prisma.instrument.aggregate({
        _max: { version: true },
        where: { name: { startsWith: baseName } },
      });
      const newVersion = (latestVersion._max.version || existing.version) + 1;

      const newInstrument = await prisma.instrument.create({
        data: {
          name: `${baseName} (v${newVersion})`,
          version: newVersion,
          status: 'draft',
          predicateThresholds: predicateThresholds || existing.predicateThresholds,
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
        include: {
          aspects: { include: { indicators: true } },
          _count: { select: { periods: true } },
        },
      });

      await logAudit({
        userId: req.user.id,
        action: 'CREATE_NEW_VERSION',
        subjectType: 'Instrument',
        subjectId: newInstrument.id,
        reason: `Instrumen lama ID ${id} sudah dipakai, dibuat versi baru v${newVersion}`,
      });

      return res.status(201).json({
        instrument: newInstrument,
        message: `Instrumen lama sudah dipakai di ${usedCount} periode, sehingga dibuat versi baru v${newVersion} (Draf). Klik tombol Aktifkan untuk menggunakannya pada periode baru.`,
      });
    }

    // If not used, update directly while preserving current status
    await prisma.indicator.deleteMany({
      where: { aspect: { instrumentId: id } },
    });
    await prisma.aspect.deleteMany({
      where: { instrumentId: id },
    });

    const instrument = await prisma.instrument.update({
      where: { id },
      data: {
        name,
        status: existing.status,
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
      include: {
        aspects: { include: { indicators: true } },
        _count: { select: { periods: true } },
      },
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
