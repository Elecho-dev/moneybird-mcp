import { z } from 'zod';
import type { FinancialMutation } from '../moneybird/types.js';
import { AdministrationSchema, defineTool } from './_shared.js';

export const financialMutationTools = [
  defineTool({
    name: 'list_financial_mutations',
    description:
      'Lijst bankmutaties. Filter op state (unprocessed = nog niet afgeletterd) en periode. Gebruik dit om te zien wat nog gematched moet worden met facturen of bonnen.',
    input: z.object({
      administration_id: AdministrationSchema,
      state: z.enum(['unprocessed', 'partial', 'processed', 'all']).optional().default('unprocessed'),
      page: z.number().int().min(1).optional().default(1),
      per_page: z.number().int().min(1).max(100).optional().default(50),
      filter: z.string().optional().describe('Vrije Moneybird-filter, bv. "period:this_month".'),
    }),
    handler: async (args, { client }) => {
      const query: Record<string, string | number | undefined> = {
        page: args.page,
        per_page: args.per_page,
      };
      const parts: string[] = [];
      if (args.state !== 'all') parts.push(`state:${args.state}`);
      if (args.filter) parts.push(args.filter);
      if (parts.length > 0) query.filter = parts.join(',');
      return client.request<FinancialMutation[]>('financial_mutations.json', {
        administrationId: args.administration_id,
        query,
      });
    },
  }),

  defineTool({
    name: 'get_financial_mutation',
    description: 'Haal één bankmutatie op (incl. al gekoppelde betalingen en boekingen).',
    input: z.object({
      administration_id: AdministrationSchema,
      mutation_id: z.string(),
    }),
    handler: async (args, { client }) => {
      return client.request(`financial_mutations/${args.mutation_id}.json`, {
        administrationId: args.administration_id,
      });
    },
  }),

  defineTool({
    name: 'link_mutation_to_invoice',
    description:
      'Koppel een bankmutatie aan een verkoopfactuur (afletteren). Bedrag in cents (positief = inkomend).',
    input: z.object({
      administration_id: AdministrationSchema,
      mutation_id: z.string(),
      booking_type: z.literal('SalesInvoice').default('SalesInvoice'),
      booking_id: z.string().describe('ID van de verkoopfactuur.'),
      price_base: z.string().optional().describe('Bedrag als string in valuta-eenheid, bv. "121.00". Default: hele mutatie.'),
      description: z.string().optional(),
    }),
    handler: async (args, { client }) => {
      const { administration_id, mutation_id, ...rest } = args;
      return client.request(`financial_mutations/${mutation_id}/link_booking.json`, {
        method: 'PATCH',
        administrationId: administration_id,
        json: rest,
      });
    },
  }),

  defineTool({
    name: 'link_mutation_to_receipt',
    description: 'Koppel een bankmutatie aan een bon (uitgaande betaling).',
    input: z.object({
      administration_id: AdministrationSchema,
      mutation_id: z.string(),
      booking_id: z.string().describe('ID van de bon (Receipt).'),
      price_base: z.string().optional(),
      description: z.string().optional(),
    }),
    handler: async (args, { client }) => {
      const { administration_id, mutation_id, ...rest } = args;
      return client.request(`financial_mutations/${mutation_id}/link_booking.json`, {
        method: 'PATCH',
        administrationId: administration_id,
        json: { booking_type: 'Receipt', ...rest },
      });
    },
  }),

  defineTool({
    name: 'unlink_mutation_booking',
    description: 'Verwijder een gekoppelde boeking van een bankmutatie.',
    input: z.object({
      administration_id: AdministrationSchema,
      mutation_id: z.string(),
      booking_id: z.string(),
      booking_type: z.enum(['SalesInvoice', 'Receipt', 'Payment', 'LedgerAccountBooking']),
    }),
    handler: async (args, { client }) => {
      const { administration_id, mutation_id, ...rest } = args;
      return client.request(`financial_mutations/${mutation_id}/unlink_booking.json`, {
        method: 'PATCH',
        administrationId: administration_id,
        json: rest,
      });
    },
  }),
];
