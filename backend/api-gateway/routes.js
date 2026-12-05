// This table is both the public allowlist and the source of the gateway's OpenAPI paths.
export const routes = [
  ["get", "/meta", "feedback", "Application features"],
  ["get", "/schools", "feedback", "Active schools"],
  ["get", "/locations", "feedback", "Campus locations"],
  ["get", "/locations/:id", "feedback", "Location details"],
  ["get", "/locations/:id/qr", "feedback", "Location QR code"],
  ["get", "/similar", "feedback", "Similar public issues"],
  ["post", "/auth/register", "feedback", "Register a student account", 201],
  ["post", "/auth/login", "feedback", "Sign in"],
  ["get", "/auth/me", "feedback", "Current account"],
  ["post", "/auth/logout", "feedback", "End this session", 204],
  ["post", "/auth/recover", "feedback", "Recover an account"],
  ["post", "/auth/recovery-code", "feedback", "Replace recovery code"],
  ["post", "/reports", "feedback", "Submit feedback", 201],
  ["get", "/my/reports", "feedback", "My reports"],
  ["get", "/reports/:reportId", "feedback", "Track a report"],
  ["patch", "/reports/:reportId", "feedback", "Update an owned report"],
  ["delete", "/reports/:reportId", "feedback", "Archive an owned report"],
  ["get", "/reports/:id/photos", "feedback", "List report photos"],
  ["post", "/reports/:id/photos", "feedback", "Upload a private photo", 201],
  ["get", "/photos/:id", "feedback", "Download a private photo"],
  ["post", "/admin/roles", "feedback", "Change a school account role"],
  ["get", "/staff/stats", "feedback", "Scoped feedback statistics"],
  ["get", "/staff/users", "workflow", "Staff directory"],
  ["get", "/staff/issues", "workflow", "Staff inbox"],
  ["get", "/staff/issues/:id", "workflow", "Issue details"],
  ["patch", "/staff/issues/:id", "workflow", "Update routing or assignment"],
  ["post", "/staff/issues/:id/status", "workflow", "Change issue status"],
  ["post", "/staff/issues/:id/updates", "workflow", "Post an issue update", 201],
  ["post", "/staff/issues/:id/merge", "workflow", "Merge issues"],
  ["post", "/staff/reports/:id/triage", "workflow", "Save manual triage"],
  ["post", "/staff/issues/:id/tickets", "workflow", "Create or retrieve a maintenance ticket", 201],
  ["post", "/staff/tickets/:id/cancel", "workflow", "Cancel a ticket"],
  ["get", "/staff/summaries", "workflow", "List weekly summaries"],
  ["post", "/staff/summaries", "workflow", "Save a manual summary draft", 201],
  ["post", "/staff/summaries/:id/publish", "workflow", "Publish a draft"],
  ["post", "/staff/reports/:id/ai", "ai", "Triage a report and request a maintenance ticket"],
  ["post", "/staff/summaries/generate", "ai", "Generate a grounded weekly draft with Groq", 201],
];

const examples = {
  "/auth/login": { username: "staff", password: "" },
  "/reports": {
    locationId: "UWT-GWP",
    category: "facilities",
    rating: 2,
    description: "The classroom heater is broken.",
    anonymous: true,
  },
  "/staff/issues/:id/tickets": { reason: "Inspect the heating system." },
  "/staff/summaries/generate": {},
};
const paths = {};
for (const [method, path, service, summary, status = 200] of routes) {
  const parameters = [...path.matchAll(/:(\w+)/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: { type: "string" },
  }));
  const operation = {
    tags: [service],
    summary,
    parameters,
    responses: {
      [status]: { description: "Success" },
      default: { description: "Error with code and message" },
    },
  };
  if (
    path.startsWith("/staff/") ||
    path.startsWith("/admin/") ||
    ["/auth/me", "/my/reports", "/auth/logout", "/auth/recovery-code"].includes(path)
  )
    operation.security = [{ session: [] }];
  if (path.startsWith("/reports/:") || path.startsWith("/photos/"))
    operation.security = [{ session: [] }, { tracking: [] }];
  if (["post", "patch", "put"].includes(method)) {
    operation.requestBody = {
      content: {
        "application/json": { schema: { type: "object" }, example: examples[path] || {} },
      },
    };
    if (path.endsWith("/photos"))
      operation.requestBody.content = {
        "multipart/form-data": {
          schema: {
            type: "object",
            required: ["photo"],
            properties: { photo: { type: "string", format: "binary" } },
          },
        },
      };
  }
  if (path === "/staff/issues/:id/tickets")
    operation.responses[200] = { description: "Existing ticket" };
  if (method === "patch" && path === "/reports/:reportId") {
    operation.requestBody.content["application/json"].schema = {
      type: "object",
      minProperties: 1,
      properties: {
        description: { type: "string", minLength: 5, maxLength: 4000 },
        rating: { type: "integer", minimum: 1, maximum: 5 },
      },
      additionalProperties: false,
    };
    operation.requestBody.content["application/json"].example = {
      rating: 4,
      description: "The heater is working again.",
    };
  }
  (paths["/api" + path.replace(/:(\w+)/g, "{$1}")] ||= {})[method] = operation;
}
paths["/health"] = {
  get: {
    tags: ["gateway"],
    summary: "Aggregate gateway and service health",
    responses: { 200: { description: "All services are healthy" }, 503: { description: "One or more services are unavailable" } },
  },
};
paths["/openapi.json"] = {
  get: {
    tags: ["gateway"],
    summary: "OpenAPI document as JSON",
    responses: { 200: { description: "OpenAPI document" } },
  },
};
paths["/openapi.yaml"] = {
  get: {
    tags: ["gateway"],
    summary: "OpenAPI document as YAML",
    responses: { 200: { description: "OpenAPI document" } },
  },
};
export const spec = {
  openapi: "3.0.3",
  info: { title: "UFeedback API Gateway", version: "0.4" },
  paths,
  components: {
    securitySchemes: {
      session: { type: "http", scheme: "bearer" },
      tracking: { type: "apiKey", in: "header", name: "X-Tracking-Token" },
    },
  },
};
