import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function getSettings(req, res, next) {
  try {
    const rawSettings = await prisma.setting.findMany();
    const settings = {};
    rawSettings.forEach(s => { settings[s.key] = s.value; });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const { settings } = req.body;
    for (const [key, value] of Object.entries(settings)) {
      await prisma.setting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      });
    }

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE',
      subjectType: 'Setting',
      subjectId: 0,
      reason: 'Memperbarui pengaturan sekolah dan penanda tangan',
    });

    res.json({ message: 'Pengaturan berhasil diperbarui.' });
  } catch (err) {
    next(err);
  }
}
