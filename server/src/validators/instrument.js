import { z } from 'zod';

export const indicatorSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().min(1, 'Nama indikator wajib diisi'),
  rubric: z.record(z.string(), z.string()).refine((val) => val['1'] && val['2'] && val['3'] && val['4'], {
    message: 'Rubrik skor 1 sampai 4 wajib diisi lengkap',
  }),
  sortOrder: z.number().int().optional(),
});

export const aspectSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().min(1, 'Nama aspek wajib diisi'),
  weight: z.number().int().min(1, 'Bobot minimal 1%').max(100, 'Bobot maksimal 100%'),
  sortOrder: z.number().int().optional(),
  indicators: z.array(indicatorSchema).min(1, 'Minimal ada 1 indikator per aspek'),
});

export const instrumentSchema = z.object({
  name: z.string().min(1, 'Nama instrumen wajib diisi'),
  predicateThresholds: z.object({
    sangatBaik: z.number(),
    baik: z.number(),
    cukup: z.number(),
  }).optional(),
  aspects: z.array(aspectSchema).min(1, 'Minimal ada 1 aspek'),
}).refine((data) => {
  const totalWeight = data.aspects.reduce((sum, asp) => sum + asp.weight, 0);
  return totalWeight === 100;
}, {
  message: 'Total bobot aspek wajib tepat 100%',
});

export const instrumentStatusSchema = z.object({
  status: z.enum(['draft', 'active', 'archived']),
});
