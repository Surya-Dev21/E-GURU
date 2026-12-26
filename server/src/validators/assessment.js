import { z } from 'zod';

export const assessmentSaveSchema = z.object({
  scores: z.record(z.string(), z.number().int().min(1).max(4)),
  aspectNotes: z.record(z.string(), z.string().optional()).optional(),
  notes: z.string().optional().nullable(),
  recommendation: z.string().optional().nullable(),
});

export const reopenAssessmentSchema = z.object({
  reason: z.string().min(5, 'Alasan buka kembali wajib diisi minimal 5 karakter'),
});
