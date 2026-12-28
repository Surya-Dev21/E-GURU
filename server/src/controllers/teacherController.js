import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function getTeachers(req, res, next) {
  try {
    const teachers = await prisma.teacher.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ teachers });
  } catch (err) {
    next(err);
  }
}

export async function createTeacher(req, res, next) {
  try {
    const { name, employeeNumber, subject, employmentStatus, isActive } = req.body;
    const teacher = await prisma.teacher.create({
      data: {
        name,
        employeeNumber: employeeNumber || null,
        subject,
        employmentStatus,
        isActive: isActive !== undefined ? isActive : true,
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE',
      subjectType: 'Teacher',
      subjectId: teacher.id,
    });

    res.status(201).json({ teacher });
  } catch (err) {
    next(err);
  }
}

export async function updateTeacher(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { name, employeeNumber, subject, employmentStatus, isActive } = req.body;

    const teacher = await prisma.teacher.update({
      where: { id },
      data: {
        name,
        employeeNumber: employeeNumber || null,
        subject,
        employmentStatus,
        isActive,
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE',
      subjectType: 'Teacher',
      subjectId: teacher.id,
    });

    res.json({ teacher });
  } catch (err) {
    next(err);
  }
}

export async function deleteTeacher(req, res, next) {
  try {
    const id = Number(req.params.id);
    // Check if teacher has assessments
    const assessmentCount = await prisma.assessment.count({ where: { teacherId: id } });
    if (assessmentCount > 0) {
      // Per design: "Guru dan instrumen yang sudah dipakai tidak boleh dihapus."
      // Instead of hard delete, deactivate or throw error.
      return res.status(400).json({
        error: { code: 'TEACHER_IN_USE', message: 'Guru sudah pernah dinilai dan tidak dapat dihapus. Anda dapat menonaktifkan guru tersebut.' },
      });
    }

    await prisma.teacher.delete({ where: { id } });

    await logAudit({
      userId: req.user.id,
      action: 'DELETE',
      subjectType: 'Teacher',
      subjectId: id,
    });

    res.json({ message: 'Guru berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}

export async function importTeachers(req, res, next) {
  try {
    const { teachers } = req.body; // array of teacher objects
    if (!Array.isArray(teachers) || teachers.length === 0) {
      return res.status(400).json({ error: { code: 'INVALID_IMPORT', message: 'Data guru tidak valid atau kosong.' } });
    }

    let count = 0;
    for (const t of teachers) {
      if (!t.name || !t.subject) continue;
      if (!['Sertifikasi', 'Honorer', 'ASN', 'Non-ASN'].includes(t.employmentStatus)) continue;
      await prisma.teacher.create({
        data: {
          name: t.name,
          employeeNumber: t.employeeNumber || null,
          subject: t.subject,
          employmentStatus: t.employmentStatus,
          isActive: true,
        },
      });
      count++;
    }

    await logAudit({
      userId: req.user.id,
      action: 'IMPORT',
      subjectType: 'Teacher',
      subjectId: 0,
      reason: `Berhasil mengimpor ${count} guru`,
    });

    res.json({ message: `Berhasil mengimpor ${count} guru.` });
  } catch (err) {
    next(err);
  }
}
