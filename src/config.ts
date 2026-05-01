import 'dotenv/config';
import { z } from 'zod';

const Schema = z.object({
  MONEYBIRD_TOKEN: z.string().min(10, 'MONEYBIRD_TOKEN ontbreekt of is te kort'),
  MONEYBIRD_ADMINISTRATION_ID: z.string().regex(/^\d+$/).optional(),
  MONEYBIRD_API_BASE: z.string().url().default('https://moneybird.com/api/v2'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Config = z.infer<typeof Schema>;

export function loadConfig(): Config {
  const parsed = Schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Ongeldige .env-config:\n${issues}\n\nKopieer .env.example naar .env en vul je token in.`);
  }
  return parsed.data;
}
