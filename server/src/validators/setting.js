import { z } from 'zod';

export const settingSchema = z.object({
  settings: z.record(z.string(), z.string()),
});
