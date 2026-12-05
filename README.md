# HelpDesk – Customer Support Ticketing System

A MERN-stack capstone project with role-based access for Customers, Support Agents and Admins.

## Requirements
- Node.js 20 or newer
- MongoDB Atlas account or local MongoDB
- Two terminals

## 1. Configure the backend
```bash
cd backend
npm install
```
Copy `.env.example` to `.env` and fill in your MongoDB connection string and a long JWT secret.

Windows PowerShell:
```powershell
Copy-Item .env.example .env
```

Example `.env`:
```env
PORT=5000
MONGO_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/helpdesk
JWT_SECRET=replace_this_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Start the API:
```bash
npm run dev
```
Health check: http://localhost:5000/api/health

## 2. Start the frontend
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173).

During development, Vite proxies `/api` and `/socket.io` to the backend at
`http://localhost:5000`, so HTTP requests and live ticket replies use the same
connection without extra frontend configuration. For a separately hosted
frontend, set `VITE_API_URL` to the backend API URL (for example,
`https://api.example.com/api`) and `VITE_SOCKET_URL` to the backend origin
(for example, `https://api.example.com`) in `frontend/.env`, then restart Vite.

## 3. Create the first admin
Register a normal account in the app. To make it an admin, connect to your MongoDB database and update that user's `role` field to `admin` in the `users` collection. Do not expose this ability in public registration.

You can also create an agent by changing another registered user's `role` to `agent`.

## Roles
- **Customer:** create tickets, view own tickets, reply to tickets.
- **Agent:** view assigned and unassigned tickets, reply, update ticket status.
- **Admin:** view all tickets, assign agents, view dashboard statistics.

## API overview
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/tickets`
- `POST /api/tickets`
- `GET /api/tickets/:id`
- `POST /api/tickets/:id/replies`
- `PATCH /api/tickets/:id/status`
- `PATCH /api/tickets/:id/assign` (admin)
- `GET /api/dashboard/stats`

All protected routes require `Authorization: Bearer <token>`.

## Notes
- `backend/.env` is intentionally not included. Never commit secrets.
- `node_modules` folders are not included; install dependencies with `npm install`.
- This is a learning project. Review and understand the code before submission, test with your own MongoDB database, and customize the project details to match your course brief.
