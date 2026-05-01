# moneybird-mcp

Model Context Protocol server voor [Moneybird](https://moneybird.com). Geeft elke MCP-client (Claude Desktop, Cowork, OpenClaw, elecho-agents) toegang tot je administratie: contacten, verkoopfacturen, bonnen en bankmutaties.

## Wat zit erin

**Admin & metadata**
- `list_administrations` — alle administraties die je token mag zien
- `list_ledger_accounts` — grootboekrekeningen (nodig om bonnen/regels te boeken)
- `list_tax_rates` — BTW-tarieven met hun id

**Contacten**
- `list_contacts`, `get_contact`, `create_contact`, `update_contact`

**Verkoopfacturen**
- `list_sales_invoices`, `get_sales_invoice`
- `create_sales_invoice` (concept) → `send_sales_invoice` (mailen)
- `register_sales_invoice_payment` (handmatig betaling boeken)

**Bonnen / inkoop**
- `list_receipts`, `get_receipt`
- `upload_receipt` — upload een PDF/JPG/PNG vanaf je Mac
- `book_receipt` — bon boeken op grootboekrekening + BTW

**Bankmutaties**
- `list_financial_mutations` — default `unprocessed` (= nog af te letteren)
- `get_financial_mutation`
- `link_mutation_to_invoice`, `link_mutation_to_receipt`, `unlink_mutation_booking`

## Setup

### 1. Token aanmaken

1. Ga naar [moneybird.com/user/applications](https://moneybird.com/user/applications)
2. Klik op **Nieuwe token toevoegen**
3. Kies de scopes die je nodig hebt — voor deze MCP minimaal:
   - `sales_invoices`
   - `documents`
   - `bank`
   - `settings` (voor ledger accounts en tax rates)
4. Kopieer de token

### 2. Lokaal installeren

```bash
cd ~/Developer/moneybird-mcp
npm install
cp .env.example .env
```

Vul `.env`:

```
MONEYBIRD_TOKEN=jouw_token_hier
MONEYBIRD_ADMINISTRATION_ID=   # leeg laten, vul in stap 3
```

### 3. Administration ID vinden

```bash
npm run smoke
```

Dit print al je administraties met hun ID. Zet de juiste ID in `.env` als `MONEYBIRD_ADMINISTRATION_ID` zodat je 'm niet bij elke tool-call hoeft mee te geven.

### 4. Builden

```bash
npm run build
```

## Koppelen aan Claude Desktop

Bewerk `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "moneybird": {
      "command": "node",
      "args": ["/Users/jasper/Developer/moneybird-mcp/dist/index.js"],
      "env": {
        "MONEYBIRD_TOKEN": "jouw_token_hier",
        "MONEYBIRD_ADMINISTRATION_ID": "123456789"
      }
    }
  }
}
```

Restart Claude Desktop. Tools verschijnen onder de hamer-icoon.

## Koppelen aan OpenClaw

In `~/.openclaw/openclaw.json` (of de config van een klant-instance):

```json
{
  "mcp": {
    "moneybird": {
      "command": "node",
      "args": ["/path/to/moneybird-mcp/dist/index.js"],
      "env": { "MONEYBIRD_TOKEN": "...", "MONEYBIRD_ADMINISTRATION_ID": "..." }
    }
  }
}
```

## Voorbeelden

### Bon uploaden vanaf je Downloads

```
upload_receipt(file_path="/Users/jasper/Downloads/coolblue-bon.pdf")
```

→ Komt in Moneybird als `state=todo`. Daarna boeken:

```
list_ledger_accounts()    # vind ID van bv. "Kantoorbenodigdheden"
list_tax_rates()          # vind ID van "BTW 21%"
book_receipt(
  receipt_id="...",
  details_attributes=[{
    description: "Coolblue toetsenbord",
    price: "89.00",
    ledger_account_id: "...",
    tax_rate_id: "..."
  }]
)
```

### Afletteren

```
list_financial_mutations(state="unprocessed")
# Zie "TransIP €121 ontvangst van Klant X"
list_sales_invoices(state="open", contact_id="...")
link_mutation_to_invoice(mutation_id="...", booking_id="...")
```

### Factuur aanmaken en versturen

```
list_contacts(query="Acme")
create_sales_invoice(sales_invoice={
  contact_id: "...",
  details_attributes: [{ description: "Strategie sessie", price: "750.00", tax_rate_id: "..." }]
})
send_sales_invoice(sales_invoice_id="...")
```

## Architectuur

```
src/
├── index.ts              # MCP-server bootstrap (stdio transport)
├── config.ts             # .env-schema (Zod)
├── logger.ts             # stderr-logger (stdio-vriendelijk)
├── moneybird/
│   ├── client.ts         # fetch-client met retries + auth
│   └── types.ts          # subset van API-responses
├── tools/
│   ├── _shared.ts        # defineTool helper, AdministrationSchema
│   ├── admin.ts          # list_administrations, ledgers, tax rates
│   ├── contacts.ts       # contacten CRUD
│   ├── sales-invoices.ts # facturen
│   ├── receipts.ts       # bonnen + multipart upload
│   ├── financial-mutations.ts
│   └── index.ts          # bundle van alle tools
└── util/
    └── zod-to-json-schema.ts   # MCP descriptors zonder externe dep
```

Elke tool is een `defineTool({ name, description, input: z.object(...), handler })`. Toevoegen = bestand droppen, registreren in `tools/index.ts`.

## Belangrijke noten

- **PII / token-veiligheid:** zet `MONEYBIRD_TOKEN` ALLEEN in `.env` of in de MCP-config van je client. Niet committen, niet in chats plakken.
- **Stdio + logs:** alle eigen logs gaan naar `stderr` om JSON-RPC niet te breken.
- **Rate limits:** Moneybird hanteert 150 req/5 min per token. De client doet exponential backoff op 429/5xx.
- **Administration scope:** vrijwel elke endpoint is admin-scoped. `MONEYBIRD_ADMINISTRATION_ID` zetten scheelt boilerplate per tool-call.

## Roadmap (later)

- OAuth-flow ipv personal token (multi-user)
- `purchase_invoices` (los van `receipts`)
- `time_entries` voor uren-registratie
- `products` CRUD
- Resource-endpoints (`document://moneybird/receipt/...`) voor read-only doc browsing
- Webhook-relay (Moneybird → MCP notification)

## Licentie

MIT — Jasper / Elecho
