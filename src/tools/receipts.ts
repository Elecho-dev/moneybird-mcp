import { readFile, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { FormData, File } from 'undici';
import { z } from 'zod';
import type { Receipt } from '../moneybird/types.js';
import { AdministrationSchema, defineTool } from './_shared.js';

const ReceiptLineSchema = z.object({
  description: z.string(),
  price: z.string().describe('Bedrag, bv. "12.50"'),
  amount: z.string().optional().default('1'),
  tax_rate_id: z.string().optional(),
  ledger_account_id: z.string().optional(),
});

export const receiptTools = [
  defineTool({
    name: 'list_receipts',
    description: 'Lijst bonnen/inkoopdocumenten. Filter op state of periode via filter-string.',
    input: z.object({
      administration_id: AdministrationSchema,
      state: z.enum(['todo', 'open', 'late', 'paid', 'pending_payment', 'all']).optional(),
      contact_id: z.string().optional(),
      page: z.number().int().min(1).optional().default(1),
      per_page: z.number().int().min(1).max(100).optional().default(50),
      filter: z.string().optional(),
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
      return client.request<Receipt[]>('documents/receipts.json', {
        administrationId: args.administration_id,
        query,
      });
    },
  }),

  defineTool({
    name: 'get_receipt',
    description: 'Haal één bon op via id.',
    input: z.object({
      administration_id: AdministrationSchema,
      receipt_id: z.string(),
    }),
    handler: async (args, { client }) => {
      return client.request<Receipt>(`documents/receipts/${args.receipt_id}.json`, {
        administrationId: args.administration_id,
      });
    },
  }),

  defineTool({
    name: 'upload_receipt',
    description:
      'Upload een bon (PDF/JPG/PNG) en maak direct een receipt-document aan. Geef het ABSOLUTE PAD naar het bestand op de Mac, plus optioneel een contact en boekingsregels (anders krijg je een "todo"-bon die later geboekt kan worden).',
    input: z.object({
      administration_id: AdministrationSchema,
      file_path: z.string().describe('Absoluut pad naar het bestand op de Mac, bv. /Users/jasper/Downloads/bon.pdf'),
      contact_id: z.string().optional(),
      reference: z.string().optional(),
      date: z.string().optional().describe('YYYY-MM-DD, default vandaag'),
      currency: z.string().length(3).optional().default('EUR'),
      details_attributes: z.array(ReceiptLineSchema).optional(),
      prices_are_incl_tax: z.boolean().optional().default(true),
    }),
    handler: async (args, { client }) => {
      const fileStat = await stat(args.file_path);
      if (!fileStat.isFile()) throw new Error(`Niet een bestand: ${args.file_path}`);
      const buffer = await readFile(args.file_path);
      const filename = basename(args.file_path);
      const ext = filename.toLowerCase().split('.').pop() ?? '';
      const contentType =
        ext === 'pdf'
          ? 'application/pdf'
          : ext === 'png'
            ? 'image/png'
            : ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : 'application/octet-stream';

      const form = new FormData();
      const file = new File([buffer], filename, { type: contentType });
      form.append('receipt[attachment]', file);
      if (args.contact_id) form.append('receipt[contact_id]', args.contact_id);
      if (args.reference) form.append('receipt[reference]', args.reference);
      if (args.date) form.append('receipt[date]', args.date);
      if (args.currency) form.append('receipt[currency]', args.currency);
      if (args.prices_are_incl_tax !== undefined)
        form.append('receipt[prices_are_incl_tax]', String(args.prices_are_incl_tax));
      if (args.details_attributes) {
        args.details_attributes.forEach((line, idx) => {
          for (const [k, v] of Object.entries(line)) {
            if (v !== undefined) form.append(`receipt[details_attributes][${idx}][${k}]`, String(v));
          }
        });
      }

      return client.request<Receipt>('documents/receipts.json', {
        method: 'POST',
        administrationId: args.administration_id,
        form,
      });
    },
  }),

  defineTool({
    name: 'book_receipt',
    description:
      'Werk een bestaande bon bij met boekingsregels (grootboekrekening + BTW) zodat de bon van "todo" naar geboekt gaat.',
    input: z.object({
      administration_id: AdministrationSchema,
      receipt_id: z.string(),
      contact_id: z.string().optional(),
      reference: z.string().optional(),
      date: z.string().optional(),
      details_attributes: z.array(ReceiptLineSchema).min(1),
      prices_are_incl_tax: z.boolean().optional(),
    }),
    handler: async (args, { client }) => {
      const { administration_id, receipt_id, ...rest } = args;
      return client.request<Receipt>(`documents/receipts/${receipt_id}.json`, {
        method: 'PATCH',
        administrationId: administration_id,
        json: { receipt: rest },
      });
    },
  }),
];
