# Notes API

A small REST API for personal notes with user registration, login, and per-user note ownership. Built with Node.js, Express, and plain SQL against PostgreSQL.

## Stack

- **Node.js + Express** — HTTP routing and JSON middleware
- **PostgreSQL (`pg`)** — parameterized SQL queries without an ORM
- **bcrypt** — password hashing
- **jsonwebtoken** — stateless JWT authentication
- **dotenv** — environment configuration

---

## Setup

### 1. Install dependencies and configure env

```bash
npm install
cp .env.example .env
```

Edit `.env` if needed. By default it expects a local Postgres database named `notes_api`:

```env
PORT=3000
DATABASE_URL=postgres://postgres:postgres@localhost:5432/notes_api
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=1h
```

### 2. Start PostgreSQL & run migrations

Pick whichever Postgres setup you use:

#### Option A: Postgres in Docker (recommended if Postgres isn't installed locally)

Start a container matching the default `.env` credentials:

```bash
docker run -d \
  --name notes-postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=notes_api \
  -p 5432:5432 \
  postgres:16
```

Wait a couple of seconds for Postgres to boot, then pipe both migration files into `psql` inside the container:

```bash
docker exec -i notes-postgres psql -U postgres -d notes_api < migrations/001_create_users.sql
docker exec -i notes-postgres psql -U postgres -d notes_api < migrations/002_create_notes.sql
```

*(Later, you can pause/resume the container with `docker stop notes-postgres` and `docker start notes-postgres`.)*

#### Option B: Local PostgreSQL

Create the database and run both migrations with `psql`:

```bash
createdb notes_api
psql "$DATABASE_URL" -f migrations/001_create_users.sql
psql "$DATABASE_URL" -f migrations/002_create_notes.sql
```

*(Make sure `DATABASE_URL` in `.env` uses your local Postgres username/password, and export it or pass the URL directly to `psql`.)*

### 3. Start the server

```bash
npm start
```

The API listens on `http://localhost:3000` (or whatever `PORT` you set in `.env`).

---

## API Endpoints

All `/notes` endpoints require an `Authorization: Bearer <token>` header from `/login`.

### `POST /register`

Create a new account (`409` if email already exists, `400` on invalid input).

```bash
curl -s -X POST http://localhost:3000/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123"}'
```

Response (`201 Created`):

```json
{
  "user": {
    "id": 1,
    "email": "alice@example.com",
    "created_at": "2026-12-06T10:00:00.000Z"
  }
}
```

### `POST /login`

Verify credentials and get a 1-hour JWT (`401` on wrong email or wrong password).

```bash
curl -s -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123"}'
```

Response (`200 OK`):

```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "email": "alice@example.com"
  }
}
```

Save the token in your shell to run the note examples below:

```bash
TOKEN="paste-your-token-here"
```

### `POST /notes`

Create a note for the logged-in user.

```bash
curl -s -X POST http://localhost:3000/notes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Groceries","content":"Milk, eggs, coffee"}'
```

Response (`201 Created`):

```json
{
  "note": {
    "id": 1,
    "user_id": 1,
    "title": "Groceries",
    "content": "Milk, eggs, coffee",
    "created_at": "2026-12-06T10:05:00.000Z",
    "updated_at": "2026-12-06T10:05:00.000Z"
  }
}
```

### `GET /notes`

List all notes belonging to the logged-in user (newest updated first).

```bash
curl -s http://localhost:3000/notes \
  -H "Authorization: Bearer $TOKEN"
```

Response (`200 OK`):

```json
{
  "notes": [
    {
      "id": 1,
      "user_id": 1,
      "title": "Groceries",
      "content": "Milk, eggs, coffee",
      "created_at": "2026-12-06T10:05:00.000Z",
      "updated_at": "2026-12-06T10:05:00.000Z"
    }
  ]
}
```

### `GET /notes/:id`

Fetch one note by ID (`404` if it doesn't exist or belongs to someone else).

```bash
curl -s http://localhost:3000/notes/1 \
  -H "Authorization: Bearer $TOKEN"
```

Response (`200 OK`):

```json
{
  "note": {
    "id": 1,
    "user_id": 1,
    "title": "Groceries",
    "content": "Milk, eggs, coffee",
    "created_at": "2026-12-06T10:05:00.000Z",
    "updated_at": "2026-12-06T10:05:00.000Z"
  }
}
```

### `PUT /notes/:id`

Update a note's title and content (`404` if not found or owned by another user).

```bash
curl -s -X PUT http://localhost:3000/notes/1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Groceries","content":"Milk, eggs, coffee, bread"}'
```

Response (`200 OK`): returns the updated `{"note": ...}` object with a new `updated_at`.

### `DELETE /notes/:id`

Delete a note (`404` if not found or owned by another user).

```bash
curl -s -X DELETE http://localhost:3000/notes/1 \
  -H "Authorization: Bearer $TOKEN"
```

Response (`200 OK`):

```json
{
  "message": "Note deleted"
}
```
<!-- ---

## Design Decisions

- **JWT over server sessions:** The API stays stateless — every request carries a signed token with `userId`, so we don't need a sessions table or Redis lookup on every call. Keeping the expiry short (`1h`) limits the window of damage if a token leaks.
- **bcrypt for passwords:** Unlike fast hashes like SHA-256, `bcrypt` adds a per-password random salt and is intentionally slow (cost factor `10`), making offline brute-force attacks much harder if the `users` table is ever exposed.
- **Plain SQL with `pg`:** Queries are small and straightforward here, so writing parameterized SQL (`$1`, `$2`) directly makes it clear what hits Postgres and avoids ORM overhead.
- **Ownership check inside the SQL query:** Single-note queries filter with `WHERE id = $1 AND user_id = $2` and return `404` when nothing matches. That enforces authorization in one round trip and avoids leaking whether another user's note ID exists (which `403` would reveal).

--- -->

## License

This project is licensed under the [MIT License](LICENSE).

<!-- ## Future Work

- Refresh tokens and token revocation/logout
- Rate limiting on `/login` and `/register` to slow down brute-force attempts
- Integration tests against a test Postgres database
- A `Dockerfile` and `docker-compose.yml` to run the API and Postgres together -->
