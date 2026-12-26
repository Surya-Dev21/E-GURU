import jwt from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'super-secret-access-key-change-in-production';

export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Token akses tidak ditemukan.' },
    });
  }

  jwt.verify(token, ACCESS_SECRET, (err, user) => {
    if (err) {
      return res.status(401).json({
        error: { code: 'TOKEN_EXPIRED_OR_INVALID', message: 'Token akses tidak valid atau sudah kedaluwarsa.' },
      });
    }
    req.user = user;
    next();
  });
}

export function requireAdmin(req, res, next) {
  if (!req.user || !req.user.isAdmin) {
    return res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Akses ditolak. Memerlukan peran Admin.' },
    });
  }
  next();
}

export function requirePrincipal(req, res, next) {
  if (!req.user || !req.user.isPrincipal) {
    return res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Akses ditolak. Memerlukan peran Kepala Sekolah.' },
    });
  }
  next();
}

export function requireAdminOrPrincipal(req, res, next) {
  if (!req.user || (!req.user.isAdmin && !req.user.isPrincipal)) {
    return res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Akses ditolak. Memerlukan peran Admin atau Kepala Sekolah.' },
    });
  }
  next();
}
