// Subset of Moneybird API response shapes we actually consume. Kept loose on
// purpose — the API returns a lot of fields we don't care about, and we don't
// want to break when Moneybird adds new ones.

export type Administration = {
  id: string;
  name: string;
  language: string;
  currency: string;
  country: string;
  time_zone: string;
};

export type Contact = {
  id: string;
  company_name: string | null;
  firstname: string | null;
  lastname: string | null;
  address1: string | null;
  city: string | null;
  zipcode: string | null;
  country: string | null;
  email: string | null;
  phone: string | null;
  customer_id: string | null;
  tax_number: string | null;
  chamber_of_commerce: string | null;
  send_invoices_to_email: string | null;
  created_at: string;
  updated_at: string;
};

export type SalesInvoiceLine = {
  id?: string;
  description: string;
  amount?: string;
  price?: string;
  tax_rate_id?: string | null;
  ledger_account_id?: string | null;
};

export type SalesInvoice = {
  id: string;
  contact_id: string;
  invoice_id: string | null;
  state: 'draft' | 'open' | 'late' | 'paid' | 'reminded' | 'pending_payment' | 'scheduled' | 'uncollectible';
  invoice_date: string | null;
  due_date: string | null;
  total_price_incl_tax: string;
  total_price_excl_tax: string;
  total_paid: string;
  total_unpaid: string;
  url: string | null;
  details: SalesInvoiceLine[];
};

export type Receipt = {
  id: string;
  contact_id: string | null;
  reference: string | null;
  date: string;
  state: string;
  total_price_incl_tax: string;
  currency: string;
  details: Array<{
    id?: string;
    description: string;
    price: string;
    amount?: string;
    tax_rate_id?: string | null;
    ledger_account_id?: string | null;
  }>;
  attachments: Array<{ id: string; filename: string; content_type: string }>;
};

export type FinancialMutation = {
  id: string;
  date: string;
  amount: string;
  message: string | null;
  account_iban: string | null;
  contra_account_iban: string | null;
  contra_account_name: string | null;
  state: 'unprocessed' | 'partial' | 'processed';
  payments_count: number;
  ledger_account_bookings_count: number;
};

export type LedgerAccount = {
  id: string;
  name: string;
  account_type: string;
  account_id: string | null;
};

export type TaxRate = {
  id: string;
  name: string;
  percentage: string;
  tax_rate_type: string;
  active: boolean;
  show_tax: boolean;
};
