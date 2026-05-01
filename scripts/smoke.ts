/**
 * Smoke test — checkt of de token werkt en haalt je administraties op.
 * Run: npm run smoke
 */
import { loadConfig } from '../src/config.js';
import { MoneybirdClient } from '../src/moneybird/client.js';
import type { Administration } from '../src/moneybird/types.js';

async function main() {
  const cfg = loadConfig();
  const client = new MoneybirdClient({
    token: cfg.MONEYBIRD_TOKEN,
    baseUrl: cfg.MONEYBIRD_API_BASE,
    defaultAdministrationId: cfg.MONEYBIRD_ADMINISTRATION_ID,
  });

  console.log('→ list_administrations');
  const admins = await client.request<Administration[]>('administrations.json', {
    skipAdministration: true,
  });
  console.table(admins.map((a) => ({ id: a.id, name: a.name, country: a.country, currency: a.currency })));

  if (cfg.MONEYBIRD_ADMINISTRATION_ID) {
    console.log(`\n→ list_contacts (administration ${cfg.MONEYBIRD_ADMINISTRATION_ID}, page 1, per_page 5)`);
    const contacts = await client.request<unknown[]>('contacts.json', {
      query: { page: 1, per_page: 5 },
    });
    console.log(`  ${contacts.length} contacts found`);
  } else {
    console.log('\nℹ MONEYBIRD_ADMINISTRATION_ID not set in .env — skipping contacts smoke.');
  }

  console.log('\n✓ Smoke test passed.');
}

main().catch((e) => {
  console.error('✗ Smoke test failed:', e instanceof Error ? e.message : e);
  process.exit(1);
});
