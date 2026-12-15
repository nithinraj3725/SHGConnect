# SHGConnect Authentication and Dashboard Integration

## Run locally

1. Start the Express API from `server` with its local environment configured.
2. Set `CLIENT_ORIGIN` in the server configuration to the Vite origin.
3. Optionally set `VITE_API_BASE_URL` for the frontend. The development default is `http://localhost:5000/api`; production deployments should set it to the backend API origin ending in `/api`.
4. Run `npm install` and `npm run dev` from the project root.
5. Sign in with an account registered in the backend database.

The login page does not provide demo credentials. The backend determines the user's role and sets an HTTP-only authentication cookie. The browser sends that cookie on API requests; it is not stored in local storage.
The API starts listening only after MongoDB connects. `GET /api/health` returns HTTP 503 until the database is ready.

## Member self-registration

Members can create an account from `/register` using their full name, email, phone number, a group registration code, and a password. Registration creates a linked `Member` and `User` with the `member` role in one MongoDB transaction; it does not create financial records. The group code is the existing `Group.groupCode`, and admins can view or update it in Settings. After registration, members sign in from `/login` and are sent to the member dashboard.

The registration password follows the existing account rule of 12 to 72 UTF-8 bytes. Registration data must include a unique email and phone number and a valid active group code.

Member accounts are read-only: the member portal exposes the authenticated member's own dashboard, profile, balances, history, and statement. Member requests cannot update profiles or create financial records; administrator-only routes remain protected by backend role checks.

## Deployment

The root `vercel.json` configures the Vite build output and SPA route fallback. Set `VITE_API_BASE_URL` in the Vercel project to the deployed backend URL ending in `/api`.

The root `render.yaml` configures a free Express service with `server` as its root, `npm install` / `npm start`, and `/api/health` as its health check. Set `MONGODB_URI` to the existing Atlas connection string and `CLIENT_ORIGIN` to the exact deployed frontend origin in Render's environment settings. Render generates `JWT_SECRET` for a new service. The production API uses secure `SameSite=None` authentication cookies for cross-origin browser requests. Before connecting the backend, add the service's regional outbound IP ranges from Render's **Connect → Outbound** panel to the Atlas Network Access list; never allow `0.0.0.0/0`. Render free web services sleep after 15 minutes without traffic and can take about a minute to wake; use a paid instance if that delay is unsuitable for a demonstration.

The AI Assistant and AI Financial Report Generator use Google's Gemini API from the backend only. Add `GEMINI_API_KEY` to the Render backend environment settings and redeploy the backend; the key must never be added to Vercel or frontend environment variables. Without this setting, the rest of the application remains available and AI requests return a clear configuration error. The AI endpoints use server-derived account/group identity and expose a member's own records or the authenticated administrator's group aggregates only.

## Dashboard APIs

- `GET /api/dashboard/admin?from=YYYY-MM-DD&to=YYYY-MM-DD` returns the authenticated admin's group summary, monthly financial analytics, recent ledger entries, and member activity.
- `GET /api/dashboard/member` returns the authenticated member's own profile, financial summary, histories, and recent ledger entries. Optional `from` and `to` filters constrain monthly histories.

Dashboard financial totals are calculated from backend financial records in integer paise. Contribution/repayment corrections are reflected in applicable totals and trends; planned weekly contributions are reported separately and are not savings. Monthly analytics include completed contributions, loan principal disbursements, repayments, and correction breakdowns.

The admin and member dashboard pages use these APIs while retaining the existing layouts and chart designs. Other frontend pages still use their existing data/context until their respective integration phases. The group model does not currently store meeting or collection schedules, so dashboard schedule labels display as not configured.

## Automated dashboard tests

Run isolated dashboard API tests with:

```powershell
cd server
npm run test:dashboard
```

These tests use an in-memory MongoDB replica set and do not write to the live database.

Registration and authentication API tests can be run with:

```powershell
cd server
node --test tests/registration.test.js tests/auth.test.js tests/members.test.js
```

AI endpoint and data-scope tests use an isolated in-memory MongoDB replica set and a mocked Gemini provider:

```powershell
cd server
npm run test:ai
```
