import { z } from 'zod';
import type { SalesInvoice } from '../moneybird/types.js';
import { AdministrationSchema, defineTool } from './_shared.js';

const InvoiceLineSchema = z.object({
  description: z.string(),
  amount: z.string().optional().describe('Hoeveelheid, bv. "1" of "2 hours". Default "1".'),
  price: z.string().describe('Prijs per eenheid excl. BTW als string, bv. "100.00"'),
  tax_rate_id: z.string().optional(),
  ledger_account_id: z.string().optional(),
  product_id: z.string().optional(),
});

const InvoiceInput = z.object({
  contact_id: z.string(),
  reference: z.string().optional(),
  invoice_date: z.string().optional().describe('YYYY-MM-DD. Default vandaag.'),
  due_date: z.string().optional().describe('YYYY-MM-DD'),
  currency: z.string().length(3).optional().default('EUR'),
  prices_are_incl_tax: z.boolean().optional(),
  details_attributes: z.array(InvoiceLineSchema).min(1),
});

export const salesInvoiceTools = [
  defineTool({
    name: 'list_sales_invoices',
    description: 'Lijst verkoopfacturen. Filter op state, contact_id, periode.',
    input: z.object({
      administration_id: AdministrationSchema,
      state: z
        .enum(['draft', 'open', 'late', 'paid', 'reminded', 'pending_payment', 'scheduled', 'uncollectible', 'all'])
        .optional(),
      contact_id: z.string().optional(),
      page: z.number().int().min(1).optional().default(1),
      per_page: z.number().int().min(1).max(100).optional().default(50),
      filter: z.string().optional().describe('Vrije Moneybird-filterstring, bv. "period:this_year".'),
    }),
    handler: async (args, { client }) => {
      const query: Record<string, string | number | undefined> = {
        page: args.page,
        per_page: args.per_page,
      };
      const filterParts: string[] = [];
      if (args.state && args.state !== 'all') filterParts.push(`state:${args.state}`);
      if (args.contact_id) filterParts.push(`contact_id:${args.contact_id}`);
      if (args.filter) filterParts.push(args.filter);
      if (filterParts.length > 0) query.filter = filterParts.join(',');
      return client.request<SalesInvoice[]>('sales_invoices.json', {
        administrationId: args.administration_id,
        query,
      });
    },
  }),

  defineTool({
    name: 'get_sales_invoice',
    description: 'Haal één verkoopfactuur op.',
    input: z.object({
      administration_id: AdministrationSchema,
      sales_invoice_id: z.string(),
    }),
    handler: async (args, { client }) => {
      return client.request<SalesInvoice>(`sales_invoices/${args.sales_invoice_id}.json`, {
        administrationId: args.administration_id,
      });
    },
  }),

  defineTool({
    name: 'create_sales_invoice',
    description:
      'Maak een nieuwe verkoopfactuur als concept. Gebruik daarna send_sales_invoice om te versturen.',
    input: z.object({
      administration_id: AdministrationSchema,
      sales_invoice: InvoiceInput,
    }),
    handler: async (args, { client }) => {
      return client.request<SalesInvoice>('sales_invoices.json', {
        method: 'POST',
        administrationId: args.administration_id,
        json: { sales_invoice: args.sales_invoice },
      });
    },
  }),

  defineTool({
    name: 'send_sales_invoice',
    description: 'Verstuur een bestaande factuur per email of markeer als verstuurd.',
    input: z.object({
      administration_id: AdministrationSchema,
      sales_invoice_id: z.string(),
      delivery_method: z.enum(['Email', 'Simplerinvoicing', 'Manual', 'Post']).default('Email'),
      sending_scheduled: z.boolean().optional(),
      email_address: z.string().email().optional(),
      email_message: z.string().optional(),
      email_subject: z.string().optional(),
    }),
    handler: async (args, { client }) => {
      const { administration_id, sales_invoice_id, ...rest } = args;
      return client.request(`sales_invoices/${sales_invoice_id}/send_invoice.json`, {
        method: 'PATCH',
        administrationId: administration_id,
        json: { sales_invoice_sending: rest },
      });
    },
  }),

  defineTool({
    name: 'register_sales_invoice_payment',
    description:
      'Registreer een betaling op een factuur (handmatig). Voor automatisch matchen met bankmutaties: gebruik link_mutation_to_invoice.',
    input: z.object({
      administration_id: AdministrationSchema,
      sales_invoice_id: z.string(),
      payment_date: z.string().describe('YYYY-MM-DD'),
      price: z.string().describe('Bedrag als string, bv. "100.00"'),
      financial_account_id: z.string().optional(),
      transaction_identifier: z.string().optional(),
    }),
    handler: async (args, { client }) => {
      const { administration_id, sales_invoice_id, ...rest } = args;
      return client.request(`sales_invoices/${sales_invoice_id}/payments.json`, {
        method: 'POST',
        administrationId: administration_id,
        json: { payment: rest },
      });
    },
  }),
];
