import type { z } from 'zod';
import { invalidInput } from '../errors.ts';

/** Checks untrusted input against a schema, or throws a 400 with one message per field. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    if (issue.code === 'unrecognized_keys') {
      for (const key of issue.keys) fields[key] ??= `"${key}" is not a known field.`;
    } else {
      const field = String(issue.path[0] ?? 'body');
      fields[field] ??= field === 'body' ? 'Send a JSON object.' : issue.message;
    }
  }
  throw invalidInput(fields);
}
