import { z } from 'zod';

export const periodSchema = z.object({
  schoolYear: z.string().min(1, 'Tahun ajaran wajib diisi (mis. 2024/2025)'),
  semester: z.enum(['Ganjil', 'Genap'], { errorMap: () => ({ message: 'Semester harus Ganjil atau Genap' }) }),
  instrumentId: z.number().int().positive('ID instrumen wajib valid'),
  status: z.enum(['draft', 'open', 'closed']).optional(),
});
