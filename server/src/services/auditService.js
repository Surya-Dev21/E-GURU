import prisma from '../config/db.js';

export async function logAudit({ userId, action, subjectType, subjectId, reason }) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        subjectType,
        subjectId,
        reason: reason || null,
      },
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
  }
}
