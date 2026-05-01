import { z, ZodTypeAny } from 'zod';

/**
 * Tiny Zod -> JSON Schema converter, geschikt voor MCP tool descriptors.
 * Geen volledige spec — dekt de constructs die wij gebruiken (object, string,
 * number, boolean, enum, literal, array, optional, default, nullable, union).
 * Houden we hier in tree zodat we geen extra dependency nodig hebben.
 */
export function zodToJsonSchema(schema: ZodTypeAny): Record<string, unknown> {
  return convert(schema);
}

function convert(schema: ZodTypeAny): Record<string, unknown> {
  const def = (schema as unknown as { _def: { typeName: string; description?: string } })._def;
  const description = (schema as unknown as { description?: string }).description ?? def.description;
  const out = (() => {
    switch (def.typeName) {
      case 'ZodObject':
        return convertObject(schema as unknown as z.ZodObject<z.ZodRawShape>);
      case 'ZodString':
        return convertString(schema as unknown as z.ZodString);
      case 'ZodNumber':
        return convertNumber(schema as unknown as z.ZodNumber);
      case 'ZodBoolean':
        return { type: 'boolean' };
      case 'ZodEnum':
        return {
          type: 'string',
          enum: (schema as unknown as z.ZodEnum<[string, ...string[]]>)._def.values,
        };
      case 'ZodLiteral':
        return literalToSchema((schema as unknown as z.ZodLiteral<unknown>)._def.value);
      case 'ZodArray': {
        const inner = (schema as unknown as z.ZodArray<ZodTypeAny>)._def.type;
        return { type: 'array', items: convert(inner) };
      }
      case 'ZodOptional': {
        const inner = (schema as unknown as z.ZodOptional<ZodTypeAny>)._def.innerType;
        return convert(inner);
      }
      case 'ZodDefault': {
        const inner = (schema as unknown as z.ZodDefault<ZodTypeAny>)._def.innerType;
        const defaultValue = (schema as unknown as z.ZodDefault<ZodTypeAny>)._def.defaultValue();
        return { ...convert(inner), default: defaultValue };
      }
      case 'ZodNullable': {
        const inner = (schema as unknown as z.ZodNullable<ZodTypeAny>)._def.innerType;
        const innerSchema = convert(inner);
        const types = Array.isArray(innerSchema.type) ? innerSchema.type : [innerSchema.type];
        return { ...innerSchema, type: [...types, 'null'] };
      }
      case 'ZodUnion': {
        const opts = (schema as unknown as z.ZodUnion<[ZodTypeAny, ...ZodTypeAny[]]>)._def.options;
        return { anyOf: opts.map(convert) };
      }
      case 'ZodEffects': {
        // Treat refinements as their inner type for schema purposes.
        const inner = (schema as unknown as z.ZodEffects<ZodTypeAny>)._def.schema;
        return convert(inner);
      }
      default:
        return {};
    }
  })();

  if (description) (out as Record<string, unknown>).description = description;
  return out;
}

function convertObject(schema: z.ZodObject<z.ZodRawShape>): Record<string, unknown> {
  const shape = schema.shape;
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  for (const [key, child] of Object.entries(shape)) {
    properties[key] = convert(child as ZodTypeAny);
    const def = (child as unknown as { _def: { typeName: string } })._def;
    const isOptional = def.typeName === 'ZodOptional' || def.typeName === 'ZodDefault';
    if (!isOptional) required.push(key);
  }
  const out: Record<string, unknown> = { type: 'object', properties };
  if (required.length > 0) out.required = required;
  out.additionalProperties = false;
  return out;
}

function convertString(schema: z.ZodString): Record<string, unknown> {
  const out: Record<string, unknown> = { type: 'string' };
  for (const check of schema._def.checks ?? []) {
    if (check.kind === 'min') out.minLength = check.value;
    if (check.kind === 'max') out.maxLength = check.value;
    if (check.kind === 'email') out.format = 'email';
    if (check.kind === 'url') out.format = 'uri';
    if (check.kind === 'regex') out.pattern = check.regex.source;
  }
  return out;
}

function convertNumber(schema: z.ZodNumber): Record<string, unknown> {
  const out: Record<string, unknown> = { type: 'number' };
  for (const check of schema._def.checks ?? []) {
    if (check.kind === 'int') out.type = 'integer';
    if (check.kind === 'min') out.minimum = check.value;
    if (check.kind === 'max') out.maximum = check.value;
  }
  return out;
}

function literalToSchema(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') return { type: 'string', const: value };
  if (typeof value === 'number') return { type: 'number', const: value };
  if (typeof value === 'boolean') return { type: 'boolean', const: value };
  return { const: value as never };
}
