import { z } from 'zod';
import type { Administration } from '../moneybird/types.js';
import { AdministrationSchema, defineTool } from './_shared.js';

export const adminTools = [
  defineTool({
    name: 'list_administrations',
    description:
      'Lijst alle administraties die toegankelijk zijn met de huidige token. Gebruik dit eenmalig om de juiste administration_id te vinden en in je .env te zetten.',
    input: z.object({}).describe('Geen parameters.'),
    handler: async (_args, { client }) => {
      const result = await client.request<Administration[]>('administrations.json', {
        skipAdministration: true,
      });
      return {
        count: result.length,
        administrations: result.map((a) => ({
          id: a.id,
          name: a.name,
          country: a.country,
          currency: a.currency,
          language: a.language,
        })),
      };
    },
  }),

  defineTool({
    name: 'list_ledger_accounts',
    description:
      'Lijst grootboekrekeningen voor een administratie. Nodig om bonnen of facturen op de juiste rekening te boeken.',
    input: z.object({ administration_id: AdministrationSchema }),
    handler: async (args, { client }) => {
      const result = await client.request<unknown[]>('ledger_accounts.json', {
        administrationId: args.administration_id,
      });
      return result;
    },
  }),

  defineTool({
    name: 'list_tax_rates',
    description: 'Lijst BTW-tarieven van een administratie. Geeft tax_rate_id terug voor gebruik bij factuur/bon.',
    input: z.object({
      administration_id: AdministrationSchema,
      filter: z
        .enum(['active', 'inactive', 'all'])
        .optional()
        .default('active')
        .describe('Filter op actieve tarieven (default).'),
    }),
    handler: async (args, { client }) => {
      const all = await client.request<Array<{ active: boolean }>>('tax_rates.json', {
        administrationId: args.administration_id,
      });
      if (args.filter === 'all') return all;
      return all.filter((t) => (args.filter === 'active' ? t.active : !t.active));
    },
  }),
];
