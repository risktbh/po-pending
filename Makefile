.PHONY: setup dev up down build migrate-up migrate-down seed test test-integration lint logs
setup:
	node setup.mjs
dev:
	docker compose up --build
up:
	docker compose up --build -d
down:
	docker compose down
build:
	docker compose build
migrate-up:
	docker compose run --rm migrate ./seed up
migrate-down:
	docker compose run --rm migrate ./seed down
seed:
	docker compose run --rm migrate ./seed
test:
	npm run test
	cd backend && go test ./...
test-integration:
	cd backend && go test -count=1 -run Integration ./...
lint:
	npm run lint
	cd backend && go vet ./...
logs:
	docker compose logs -f

.PHONY: test-unit test-e2e test-coverage test-performance production-local backup screenshots docker-up docker-down
test-unit: test
test-e2e:
	npx playwright test
	npm run test:e2e
	npm run test:golden
test-coverage:
	npm run test:coverage
	cd backend && go test -coverprofile=coverage.out ./... && go tool cover -func=coverage.out
test-performance:
	npm run test:world-memory
	node scripts/stability.mjs
	npm run test:load
production-local:
	docker compose --env-file .env.production -f docker-compose.prod.yml up --build --wait -d
backup:
	pwsh -NoProfile -File scripts/backup.ps1
screenshots:
	npm run screenshots
docker-up: up
docker-down: down
