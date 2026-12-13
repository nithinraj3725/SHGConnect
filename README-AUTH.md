# SHGConnect – Authentication Integrated Frontend

## Run locally

1. Extract this project folder.
2. Open a terminal in the project directory.
3. Run `npm install`.
4. Run `npm run dev`.
5. Open the local URL printed by Vite.

## Demo accounts

**Group Leader (Admin)**
- Email: `leader@shgconnect.in`
- Password: `Leader@2026`

**Member**
- Email: `ananya@shgconnect.in`
- Password: `Member@2026`

The login page is the default entry point (`/`). Admins are redirected to `/dashboard`; members are redirected to `/member-dashboard`.

## What was integrated

- Connected the existing Login and Forgot Password pages to the application routes.
- Added the AuthProvider to the existing provider tree.
- Added role-protected admin and member route groups.
- Redirected unauthenticated visitors to `/login`.
- Redirected authenticated users away from public login pages.
- Connected the admin logout confirmation to the authentication context.
- Changed the admin sidebar dashboard link to `/dashboard`.
- Kept the existing SHG dashboard, forms, data, and styling.

## Important security note

This is frontend-only demo authentication. Credentials are mock data and the session is stored in browser storage. This is not production security. Real password hashing, server-side authentication, JWT/session cookies, and backend role authorization must be implemented when the Express/MongoDB backend is developed.
