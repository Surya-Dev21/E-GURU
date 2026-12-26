import { z } from 'zod';

export const userSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi'),
  username: z.string().min(3, 'Username minimal 3 karakter'),
  password: z.string().min(6, 'Password minimal 6 karakter').optional().nullable(),
  isAdmin: z.boolean().optional(),
  isPrincipal: z.boolean().optional(),
  isActive: z.boolean().optional(),
});
