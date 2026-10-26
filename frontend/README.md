# Frontend workspace — role A

React + Vite starter. The initial page checks the real backend and lists team work areas. Product pages are not implemented yet.

From the repository root, run `npm run setup` once, then `npm run dev` to start both services. Open `http://127.0.0.1:5173`. On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm`.

The development server proxies `/api` to the local backend, so browser requests use the same origin. `src/lib/api.js` handles JSON, bearer tokens, tracking tokens and API errors. Pass the session explicitly; no token storage policy is implemented yet.

Recommended page work order:

1. Login/register and student report form, including QR location query parameter.
2. Confirmation, tracking token storage and My Reports.
3. Staff inbox, issue detail, status updates and assignment.
4. Insights and weekly summary drafts.

Use [the API contract](../backend/docs/API.md). Do not rename response fields or invent AI success states. Coordinate API changes through `area:contract` issues.

Runtime secrets belong only in the backend. Every `VITE_*` value is public browser configuration. Production needs a same-origin `/api` reverse proxy or an explicit `VITE_API_BASE_URL` and backend CORS configuration.

Run `npm --prefix frontend run build` from the root before a PR. Current starter is not a complete UI or a deployed application.
