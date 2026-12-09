## Environment
Dependencies are installed inside Docker, not on the host.
Do not run `pip install`, `npm install`, or bare `python`/`pytest` on the host.

### Lifecycle
- `docker compose up -d` — start stack
- `docker compose up -d --build` — rebuild after `Dockerfile` or dependency changes
- `docker compose ps` — check service status
- `docker compose logs --tail=100 web` — inspect recent logs (avoid `-f`)

### Django (`web` service)
- `docker compose exec -T web python manage.py test` — run tests
- `docker compose exec -T web python manage.py check` — system checks
- `docker compose exec -T web python manage.py makemigrations` — create migrations
- `docker compose exec -T web python manage.py migrate` — apply migrations

### Nginx
- `docker compose exec -T nginx nginx -t` — validate config before reload
- `docker compose exec -T nginx nginx -s reload` — reload config

### Rules
- Read `Dockerfile` and `compose.yaml` before editing them.
- Never run `docker compose down -v` or `docker system prune` without confirmation.
- Restart `web` after changing `.env` values; rebuild after changing Python packages.

