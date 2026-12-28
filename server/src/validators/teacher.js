import { z } from 'zod';

export const teacherSchema = z.object({
  name: z.string().min(1, 'Nama guru wajib diisi'),
  employeeNumber: z.string().optional().nullable(),
  subject: z.string().min(1, 'Mata pelajaran wajib diisi'),
  employmentStatus: z.enum(['Sertifikasi', 'Honorer', 'ASN', 'Non-ASN']),
  isActive: z.boolean().optional(),
});
