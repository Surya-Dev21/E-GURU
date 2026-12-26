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
    const { name, predicateThresholds, aspects, status } = req.body;

    // Check if instrument is used in any period
    const usedCount = await prisma.period.count({ where: { instrumentId: id } });

    if (usedCount > 0) {
      // Per rule: "Instrumen yang sudah dipakai tidak bisa diubah, buat versi baru."
      // Let's create a new version of the instrument instead of modifying the existing one.
      const oldInst = await prisma.instrument.findUnique({ where: { id } });
      const latestVersion = await prisma.instrument.aggregate({
        _max: { version: true },
        where: { name: { startsWith: oldInst.name.split(' (v')[0] } },
      });
      const newVersion = (latestVersion._max.version || oldInst.version) + 1;

      const newInstrument = await prisma.instrument.create({
        data: {
          name: `${oldInst.name.split(' (v')[0]} (v${newVersion})`,
          version: newVersion,
          status: status || 'draft',
          predicateThresholds: predicateThresholds || oldInst.predicateThresholds,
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
        action: 'CREATE_NEW_VERSION',
        subjectType: 'Instrument',
        subjectId: newInstrument.id,
        reason: `Instrumen lama ID ${id} sudah dipakai, dibuat versi baru v${newVersion}`,
      });

      return res.status(201).json({
        instrument: newInstrument,
        message: 'Instrumen lama sudah dipakai dalam periode, sehingga dibuat versi baru otomatis.',
      });
    }

    // If not used, update directly or delete & recreate aspects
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
        status: status || 'draft',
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
      action: 'UPDATE',
      subjectType: 'Instrument',
      subjectId: instrument.id,
    });

    res.json({ instrument });
  } catch (err) {
    next(err);
  }
}
