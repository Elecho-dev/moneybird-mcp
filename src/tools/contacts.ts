import { z } from 'zod';
import type { Contact } from '../moneybird/types.js';
import { AdministrationSchema, defineTool } from './_shared.js';

const ContactInput = z.object({
  company_name: z.string().optional(),
  firstname: z.string().optional(),
  lastname: z.string().optional(),
  address1: z.string().optional(),
  address2: z.string().optional(),
  zipcode: z.string().optional(),
  city: z.string().optional(),
  country: z.string().length(2).optional().describe('ISO-code, bv. NL'),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  customer_id: z.string().optional(),
  tax_number: z.string().optional().describe('BTW-nummer'),
  chamber_of_commerce: z.string().optional().describe('KvK-nummer'),
  send_invoices_to_email: z.string().email().optional(),
  send_invoices_to_attention: z.string().optional(),
  send_estimates_to_email: z.string().email().optional(),
  notes: z.string().optional(),
});

export const contactTools = [
  defineTool({
    name: 'list_contacts',
    description:
      'Lijst contacten (klanten en leveranciers). Ondersteunt zoeken via "query" en paginering.',
    input: z.object({
      administration_id: AdministrationSchema,
      query: z.string().optional().describe('Zoekterm (naam, email, etc.)'),
      page: z.number().int().min(1).optional().default(1),
      per_page: z.number().int().min(1).max(100).optional().default(50),
    }),
    handler: async (args, { client }) => {
      return client.request<Contact[]>('contacts.json', {
        administrationId: args.administration_id,
        query: { query: args.query, page: args.page, per_page: args.per_page },
      });
    },
  }),

  defineTool({
    name: 'get_contact',
    description: 'Haal één contact op via id.',
    input: z.object({
      administration_id: AdministrationSchema,
      contact_id: z.string().describe('Moneybird contact id'),
    }),
    handler: async (args, { client }) => {
      return client.request<Contact>(`contacts/${args.contact_id}.json`, {
        administrationId: args.administration_id,
      });
    },
  }),

  defineTool({
    name: 'create_contact',
    description:
      'Maak een nieuw contact aan. Geef minimaal company_name OF firstname/lastname mee.',
    input: z.object({
      administration_id: AdministrationSchema,
      contact: ContactInput,
    }),
    handler: async (args, { client }) => {
      return client.request<Contact>('contacts.json', {
        method: 'POST',
        administrationId: args.administration_id,
        json: { contact: args.contact },
      });
    },
  }),

  defineTool({
    name: 'update_contact',
    description: 'Werk een bestaand contact bij.',
    input: z.object({
      administration_id: AdministrationSchema,
      contact_id: z.string(),
      contact: ContactInput.partial(),
    }),
    handler: async (args, { client }) => {
      return client.request<Contact>(`contacts/${args.contact_id}.json`, {
        method: 'PATCH',
        administrationId: args.administration_id,
        json: { contact: args.contact },
      });
    },
  }),
];
