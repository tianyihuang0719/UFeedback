export class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function fail(status, code, message) {
  throw new AppError(status, code, message);
}

export function fields(value, allowed, required = []) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(400, "INVALID_BODY", "A JSON object is required.");
  }
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key))
      fail(400, "UNKNOWN_FIELD", `Unknown field: ${key}`);
  }
  for (const key of required) {
    if (value[key] === undefined)
      fail(400, "MISSING_FIELD", `Missing field: ${key}`);
  }
  return value;
}

export function text(value, name, { min = 1, max = 500 } = {}) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  ) {
    fail(
      400,
      "INVALID_FIELD",
      `${name} must be a string of ${min}-${max} characters.`,
    );
  }
  return value.trim();
}

export function choice(value, name, allowed) {
  if (!allowed.includes(value))
    fail(
      400,
      "INVALID_FIELD",
      `${name} must be one of: ${allowed.join(", ")}.`,
    );
  return value;
}

export function integer(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    fail(
      400,
      "INVALID_FIELD",
      `${name} must be an integer between ${min} and ${max}.`,
    );
  }
  return value;
}

export function boolean(value, name) {
  if (typeof value !== "boolean")
    fail(400, "INVALID_FIELD", `${name} must be a boolean.`);
  return value;
}

export const CATEGORIES = ["facilities", "dining", "events", "other"];
export const DEPARTMENTS = ["facilities", "dining", "events", "general"];
export const URGENCIES = ["low", "normal", "urgent"];
export const STATUSES = ["open", "acknowledged", "resolved"];
export const departmentFor = (category) =>
  category === "other" ? "general" : category;
