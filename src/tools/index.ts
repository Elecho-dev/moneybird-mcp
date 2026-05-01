import { adminTools } from './admin.js';
import { contactTools } from './contacts.js';
import { financialMutationTools } from './financial-mutations.js';
import { receiptTools } from './receipts.js';
import { salesInvoiceTools } from './sales-invoices.js';
import type { ToolDefinition } from './_shared.js';

export const allTools: ToolDefinition[] = [
  ...adminTools,
  ...contactTools,
  ...salesInvoiceTools,
  ...receiptTools,
  ...financialMutationTools,
];

export type { ToolDefinition };
