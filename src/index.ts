#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { zodToJsonSchema } from './util/zod-to-json-schema.js';
import { loadConfig } from './config.js';
import { log } from './logger.js';
import { MoneybirdClient, MoneybirdError } from './moneybird/client.js';
import { allTools } from './tools/index.js';

async function main() {
  const cfg = loadConfig();

  const client = new MoneybirdClient({
    token: cfg.MONEYBIRD_TOKEN,
    baseUrl: cfg.MONEYBIRD_API_BASE,
    defaultAdministrationId: cfg.MONEYBIRD_ADMINISTRATION_ID,
  });

  const server = new Server(
    {
      name: 'moneybird-mcp',
      version: '0.1.0',
    },
    {
      capabilities: { tools: {} },
    },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: allTools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: zodToJsonSchema(t.inputSchema),
      })),
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const tool = allTools.find((t) => t.name === req.params.name);
    if (!tool) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Onbekende tool: ${req.params.name}` }],
      };
    }
    try {
      const result = await tool.handler(req.params.arguments ?? {}, { client });
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    } catch (e) {
      const isMb = e instanceof MoneybirdError;
      log.error(`Tool ${tool.name} failed`, {
        message: e instanceof Error ? e.message : String(e),
        status: isMb ? e.status : undefined,
      });
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: isMb
              ? `Moneybird API ${e.status}: ${e.message}\n\n${JSON.stringify(e.body, null, 2)}`
              : e instanceof Error
                ? `${e.name}: ${e.message}`
                : String(e),
          },
        ],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  log.info(`moneybird-mcp v0.1.0 ready (${allTools.length} tools)`);
}

main().catch((e) => {
  log.error('Fatal startup error', { e: e instanceof Error ? e.message : String(e) });
  process.exit(1);
});
