# infra

Local development stack, and later the Dockerfiles and deployment notes (TS §15).

| Service         | Image                   | Local address                                                   |
| --------------- | ----------------------- | --------------------------------------------------------------- |
| PostgreSQL 17   | `postgres:17-alpine`    | `localhost:5432` (user, password and database `eaa`)            |
| Redis 7         | `redis:7-alpine`        | `localhost:6379`                                                |
| RustFS (S3 API) | `rustfs/rustfs:1.0.7`   | S3 API `http://localhost:9000`, console `http://localhost:9001` |
| Mailpit         | `axllent/mailpit:v1.34` | SMTP `localhost:1025`, web UI `http://localhost:8025`           |
| storage-init    | `amazon/aws-cli`        | One-shot job that creates the buckets, then exits               |

RustFS is the S3-compatible store; it replaces MinIO, which no longer publishes container images.
Ports are bound to `127.0.0.1` only. All credentials here are local-only defaults.

## Buckets

`storage-init` creates two buckets every time the stack starts (it is safe to run again):

- **`private`** — original videos, exercise photos, audio notes. It has no bucket policy, so it
  cannot be read anonymously; the API reads it with its keys or hands out short-lived pre-signed
  URLs. The script fails if a policy is ever found on it.
- **`media`** — encrypted HLS segments and posters. In staging and production only the CDN reads it.
  Locally there is no CDN, so anonymous `GetObject` (no listing) stands in for it.

## Setup on Windows

1. Install the tools:
   - [Docker Desktop](https://www.docker.com/products/docker-desktop/) with the WSL 2 backend.
     Start it and wait until it says _Engine running_.
   - [Node.js 24 LTS](https://nodejs.org/) and pnpm 10 (`npm install -g pnpm@10`).
   - Git for Windows. The repository uses LF line endings (`.gitattributes`); no
     `core.autocrlf` setting is needed.
2. Clone the repository and install dependencies from the repository root:

   ```powershell
   git clone https://github.com/damir-github/epic-adventure-agility.git
   cd epic-adventure-agility
   pnpm install
   ```

3. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   To change a port or credential used by the containers, also copy it to `infra/.env` and edit
   it there (compose reads `infra/.env`; the API and worker read the root `.env`).

4. Start the stack:

   ```powershell
   pnpm stack:up
   ```

5. Check it:

   ```powershell
   docker compose -f infra/docker-compose.yml ps -a
   ```

   `postgres`, `redis`, `storage` and `mailpit` show `healthy`; `storage-init` shows
   `Exited (0)`. Open <http://localhost:8025> (Mailpit) and <http://localhost:9001> (RustFS
   console, sign in with `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY`).

## Everyday commands

Run from the repository root:

| Command            | Does                                                     |
| ------------------ | -------------------------------------------------------- |
| `pnpm stack:up`    | Start the stack in the background and create the buckets |
| `pnpm stack:down`  | Stop the stack; data is kept in Docker volumes           |
| `pnpm stack:logs`  | Follow the logs of all services                          |
| `pnpm stack:reset` | Stop the stack and delete all its data volumes           |

The API, worker and admin app run outside Docker with `pnpm` (added in M0-03 and M0-05).

## Troubleshooting

- **Port already in use**: another PostgreSQL, Redis or similar is running. Stop it, or set a
  different port in `infra/.env` (for example `POSTGRES_PORT=5433`) and the matching URL in `.env`.
- **`storage-init` exited with an error**: run `docker compose -f infra/docker-compose.yml logs storage-init`.
- **Start from scratch**: `pnpm stack:reset`, then `pnpm stack:up`.
