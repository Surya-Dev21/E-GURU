import bcrypt from 'bcryptjs';
import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

export async function getUsers(req, res, next) {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, username: true, isAdmin: true, isPrincipal: true, isActive: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, username, password, isAdmin, isPrincipal, isActive } = req.body;
    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return res.status(400).json({ error: { code: 'USERNAME_EXISTS', message: 'Username sudah digunakan.' } });
    }

    const hashedPassword = await bcrypt.hash(password || 'password123', 10);

    const user = await prisma.user.create({
      data: {
        name,
        username,
        password: hashedPassword,
        isAdmin: isAdmin !== undefined ? isAdmin : false,
        isPrincipal: isPrincipal !== undefined ? isPrincipal : false,
        isActive: isActive !== undefined ? isActive : true,
      },
      select: { id: true, name: true, username: true, isAdmin: true, isPrincipal: true, isActive: true },
    });

    await logAudit({
      userId: req.user.id,
      action: 'CREATE',
      subjectType: 'User',
      subjectId: user.id,
    });

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    const { name, username, password, isAdmin, isPrincipal, isActive } = req.body;

    const data = { name, username, isAdmin, isPrincipal, isActive };
    if (password) {
      data.password = await bcrypt.hash(password, 10);
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, username: true, isAdmin: true, isPrincipal: true, isActive: true },
    });

    await logAudit({
      userId: req.user.id,
      action: 'UPDATE',
      subjectType: 'User',
      subjectId: user.id,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const id = Number(req.params.id);

    if (req.user.id === id) {
      return res.status(400).json({
        error: {
          code: 'CANNOT_DELETE_SELF',
          message: 'Anda tidak dapat menghapus akun Anda sendiri.',
        },
      });
    }

    const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Pengguna tidak ditemukan.' } });
    }

    try {
      await prisma.user.delete({ where: { id } });
    } catch (err) {
      if (err.code === 'P2003') {
        return res.status(400).json({
          error: {
            code: 'HAS_ASSESSMENTS',
            message: 'Akun sudah memiliki riwayat penilaian/log dan tidak dapat dihapus. Anda dapat menonaktifkan akun tersebut.',
          },
        });
      }
      throw err;
    }

    await logAudit({
      userId: req.user.id,
      action: 'DELETE',
      subjectType: 'User',
      subjectId: id,
    });

    res.json({ message: 'Akun pengguna berhasil dihapus.' });
  } catch (err) {
    next(err);
  }
}
