import { z } from 'zod';
import type { MoneybirdClient } from '../moneybird/client.js';

/** Adminstration override every tool accepts. */
export const AdministrationSchema = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .describe('Optionele administration_id. Laat leeg om MONEYBIRD_ADMINISTRATION_ID uit .env te gebruiken.');

export type ToolContext = {
  client: MoneybirdClient;
};

export type ToolDefinition = {
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
  /** Returns a JSON-serializable result, will be wrapped as MCP content. */
  handler: (args: unknown, ctx: ToolContext) => Promise<unknown>;
};

export function defineTool<S extends z.ZodTypeAny>(
  def: { name: string; description: string; input: S; handler: (args: z.infer<S>, ctx: ToolContext) => Promise<unknown> },
): ToolDefinition {
  return {
    name: def.name,
    description: def.description,
    inputSchema: def.input,
    handler: (args, ctx) => def.handler(def.input.parse(args), ctx),
  };
}
