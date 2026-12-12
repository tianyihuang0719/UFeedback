export const isResourceId = (value) => typeof value === "string" && /^[A-Za-z0-9-]{1,64}$/.test(value);
