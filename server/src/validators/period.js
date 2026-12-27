import { z } from 'zod';

export const periodSchema = z.object({
  schoolYear: z.string().min(1, 'Tahun ajaran wajib diisi (mis. 2026/2027)'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
  instrumentId: z.number().int().positive('ID instrumen wajib valid'),
  status: z.enum(['draft', 'open', 'closed']).optional(),
});
