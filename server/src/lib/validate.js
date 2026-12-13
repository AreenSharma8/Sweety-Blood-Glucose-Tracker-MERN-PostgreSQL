const { badRequest } = require('./httpError');

/** Turn Zod issues into { field: firstMessage }. */
function zodToErrors(issues) {
  const errors = {};
  for (const issue of issues) {
    const field = issue.path[0] ?? 'general';
    if (!errors[field]) errors[field] = issue.message;
  }
  return errors;
}

/** Parse input with a Zod schema or throw a 400 with field errors. */
function parseOrThrow(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (!result.success) throw badRequest(zodToErrors(result.error.issues));
  return result.data;
}

module.exports = { zodToErrors, parseOrThrow };
