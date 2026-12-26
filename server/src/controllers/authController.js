import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/db.js';
import { logAudit } from '../services/auditService.js';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'super-secret-access-key-change-in-production';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'super-secret-refresh-key-change-in-production';

export async function login(req, res, next) {
  try {
    const { username, password } = req.body;
    const user = await prisma.user.findUnique({ where: { username } });

    if (!user || !user.isActive) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Username atau password salah, atau akun nonaktif.' },
      });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Username atau password salah.' },
      });
    }

    const payload = {
      id: user.id,
      username: user.username,
      name: user.name,
      isAdmin: user.isAdmin,
      isPrincipal: user.isPrincipal,
    };

    const accessToken = jwt.sign(payload, ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: '7d' });

    const tokenHash = await bcrypt.hash(refreshToken, 10);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    // Set refresh token in httpOnly cookie
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await logAudit({
      userId: user.id,
      action: 'LOGIN',
      subjectType: 'User',
      subjectId: user.id,
    });

    res.json({
      accessToken,
      user: payload,
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({
        error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh token tidak ditemukan.' },
      });
    }

    jwt.verify(refreshToken, REFRESH_SECRET, async (err, decoded) => {
      if (err) {
        return res.status(401).json({
          error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token tidak valid atau kedaluwarsa.' },
        });
      }

      // Check tokens in DB
      const userTokens = await prisma.refreshToken.findMany({
        where: { userId: decoded.id, revokedAt: null, expiresAt: { gt: new Date() } },
      });

      let validTokenRecord = null;
      for (const t of userTokens) {
        const match = await bcrypt.compare(refreshToken, t.tokenHash);
        if (match) {
          validTokenRecord = t;
          break;
        }
      }

      if (!validTokenRecord) {
        return res.status(401).json({
          error: { code: 'REVOKED_REFRESH_TOKEN', message: 'Refresh token telah dicabut atau tidak dikenali.' },
        });
      }

      // Revoke old refresh token (rotation)
      await prisma.refreshToken.update({
        where: { id: validTokenRecord.id },
        data: { revokedAt: new Date() },
      });

      const user = await prisma.user.findUnique({ where: { id: decoded.id } });
      if (!user || !user.isActive) {
        return res.status(401).json({ error: { code: 'USER_INACTIVE', message: 'Akun nonaktif.' } });
      }

      const payload = {
        id: user.id,
        username: user.username,
        name: user.name,
        isAdmin: user.isAdmin,
        isPrincipal: user.isPrincipal,
      };

      const newAccessToken = jwt.sign(payload, ACCESS_SECRET, { expiresIn: '15m' });
      const newRefreshToken = jwt.sign(payload, REFRESH_SECRET, { expiresIn: '7d' });

      const newTokenHash = await bcrypt.hash(newRefreshToken, 10);
      const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await prisma.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
        },
      });

      res.cookie('refreshToken', newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        accessToken: newAccessToken,
        user: payload,
      });
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const refreshToken = req.cookies.refreshToken;
    if (refreshToken && req.user) {
      // Revoke all active refresh tokens for user
      await prisma.refreshToken.updateMany({
        where: { userId: req.user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    res.clearCookie('refreshToken');
    if (req.user) {
      await logAudit({
        userId: req.user.id,
        action: 'LOGOUT',
        subjectType: 'User',
        subjectId: req.user.id,
      });
    }

    res.json({ message: 'Logout berhasil.' });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { oldPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });

    const valid = await bcrypt.compare(oldPassword, user.password);
    if (!valid) {
      return res.status(400).json({ error: { code: 'INVALID_PASSWORD', message: 'Password lama salah.' } });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    });

    // Revoke refresh tokens on password change
    await prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await logAudit({
      userId: user.id,
      action: 'CHANGE_PASSWORD',
      subjectType: 'User',
      subjectId: user.id,
    });

    res.json({ message: 'Password berhasil diubah.' });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, username: true, isAdmin: true, isPrincipal: true, isActive: true },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
}
