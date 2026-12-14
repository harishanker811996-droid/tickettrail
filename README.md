# TicketTrail

A small REST API for support tickets, built with Node.js, Express and SQLite, and deployed on AWS EC2.
I built it to learn how APIs work end to end, from code to production, as a support engineer.

## Features
- CRUD for tickets: create, list, read, update, delete
- Validation with clear errors (400, 404, 422)
- API key auth with roles: admin (read/write) and read-only (401 vs 403)
- SQLite database, so data survives restarts
- Request logging (method, path, status, response time)

## Endpoints
| Method | Path | What it does | Success |
|---|---|---|---|
| GET | `/` | Health check | 200 |
| GET | `/tickets` | List all tickets | 200 |
| POST | `/tickets` | Create a ticket (`{ "title": "..." }`) | 201 |
| GET | `/tickets/:id` | Get one ticket | 200 |
| PATCH | `/tickets/:id` | Update title/status (open, pending, closed) | 200 |
| DELETE | `/tickets/:id` | Delete a ticket | 204 |

All endpoints except `/` need an `x-api-key` header.

## Error codes
| Code | Meaning |
|---|---|
| 400 | Bad input (missing title, invalid id, invalid JSON) |
| 401 | API key missing or invalid |
| 403 | Read-only key tried to change data |
| 404 | Ticket or route not found |
| 422 | Invalid status value |
| 500 | Unexpected server error (details go to the error log) |

## Run locally
1. `npm install`
2. Create a `.env` file (never committed):
   ```
   ADMIN_API_KEY=your-admin-key
   READONLY_API_KEY=your-readonly-key
   PORT=3000
   ```
3. `npm start` → http://localhost:3000

## Deployment (AWS)
- **EC2** (Amazon Linux 2023), security group allows port 3000
- **PM2** keeps the app running and restarts it on reboot
- **CloudWatch agent** ships PM2 logs to the `tickettrail` log group
- Deploy flow: commit → push → `git pull` on the server → `pm2 restart tickettrail`

## What I learned
- Debugging a production bug where the deployed code was older than local code
- Firewalls (security groups): a timeout means blocked, while an HTTP error means the app answered
- Finding a stale process holding a port (`ps aux`, `kill`)
- Reading logs and stack traces in CloudWatch to find the exact failing line
- Test vs production API keys

## Known issues
- A POST/PATCH with no request body returns 500 instead of 400 (found via CloudWatch logs).