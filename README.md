# Shared Timer Server

Minimal Node.js/Express backend for the Shared Timer Android app.

## Deploy to Render.com (free)

1. Push the `server/` folder to a GitHub repo (or create a new one).
2. Go to [dashboard.render.com](https://dashboard.render.com) → **New** → **Web Service**.
3. Connect the repo, set:
   - **Build command**: `npm install`
   - **Start command**: `npm start`
   - **Instance type**: Free
4. Deploy. Note the URL (e.g. `https://shared-timer-xxxx.onrender.com`).
5. In the Android app, update the base URL in `Prefs.getBaseUrl()` or add a settings screen.

## Endpoints

| Method | Path              | Body                         | Response                       |
|--------|-------------------|------------------------------|--------------------------------|
| POST   | /pair/create      | `{ userId }`                 | `{ success, pairId, code }`    |
| POST   | /pair/join        | `{ userId, code }`           | `{ success, pairId, code }`    |
| GET    | /timer/:pairId    | —                            | SharedTimer JSON               |
| PUT    | /timer/:pairId    | SharedTimer JSON             | saved timer (server-stamped)   |
| GET    | /note/:pairId     | —                            | Note JSON                      |
| PUT    | /note/:pairId     | `{ id, content, lastModified }` | saved note (server-stamped) |

## Local testing

```bash
cd server
npm install
npm start
# → http://localhost:3000
```

> ⚠️ Data is in-memory and resets on restart. For persistence, add a database (e.g. Render free PostgreSQL).
