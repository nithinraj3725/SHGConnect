# SHGConnect Authentication and Dashboard Integration

## Run locally

1. Start the Express API from `server` with its local environment configured.
2. Set `CLIENT_ORIGIN` in the server configuration to the Vite origin.
3. Optionally set `VITE_API_BASE_URL` for the frontend. The default is `http://localhost:5000/api`.
4. Run `npm install` and `npm run dev` from the project root.
5. Sign in with an account registered in the backend database.

The login page does not provide demo credentials. The backend determines the user's role and sets an HTTP-only authentication cookie. The browser sends that cookie on API requests; it is not stored in local storage.
The API starts listening only after MongoDB connects. `GET /api/health` returns HTTP 503 until the database is ready.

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
