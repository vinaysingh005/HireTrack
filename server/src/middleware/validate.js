import mongoose from 'mongoose';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function findUnsafeKey(obj, depth = 0) {
  if (depth > 12 || obj === null || typeof obj !== 'object') return null;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findUnsafeKey(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.') || FORBIDDEN_KEYS.has(key)) {
      return key;
    }
    const found = findUnsafeKey(obj[key], depth + 1);
    if (found) return found;
  }
  return null;
}

export function rejectNoSqlOperators(req, res, next) {
  for (const source of [req.body, req.query, req.params]) {
    const badKey = findUnsafeKey(source);
    if (badKey) {
      return res.status(400).json({ message: `Invalid input key: "${badKey}" is not permitted.` });
    }
  }
  next();
}

export function validateObjectId(...paramNames) {
  return (req, res, next) => {
    for (const param of paramNames) {
      const val = req.params[param];
      if (!val || typeof val !== 'string' || !mongoose.Types.ObjectId.isValid(val)) {
        return res.status(400).json({ message: `Invalid ${param} identifier.` });
      }
    }
    next();
  };
}

function formatZodError(error) {
  const issues = error.issues.map((issue) => ({
    path: issue.path.join('.') || 'input',
    message: issue.message,
  }));
  return {
    message: issues[0]?.message || 'Validation failed.',
    errors: issues,
  };
}

export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return res.status(400).json(formatZodError(result.error));
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) {
      return res.status(400).json(formatZodError(result.error));
    }
    req.validatedQuery = result.data;
    next();
  };
}
