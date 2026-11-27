.PHONY: setup dev demo test lint fmt

setup:
	npm install
	npm --prefix frontend install
	cd backend && uv sync

dev:
	npx concurrently -k -n api,web -c cyan,green \
		"uv --directory backend run uvicorn app.main:app --reload --port 8000" \
		"npm --prefix frontend run dev"

demo:
	@echo "SafarSaathi Demo Mode -> http://localhost:5173 (API: http://localhost:8000/api/health)"
	@echo "Demo steps: 1) Dashboard Leave at 9:05 AM Metro  2) Fast-forward 9:05 -> Leave now modal  3) Fast-forward 9:52 -> Late draft -> Approve & send"
	DEMO_MODE=true npx concurrently -k -n api,web -c cyan,green \
		"uv --directory backend run uvicorn app.main:app --reload --port 8000" \
		"npm --prefix frontend run dev"

test:
	uv --directory backend run pytest
	npm --prefix frontend test

lint:
	uv --directory backend run ruff check .
	uv --directory backend run mypy engine
	npm --prefix frontend run lint
	npm --prefix frontend run typecheck

fmt:
	uv --directory backend run ruff format .
	npm --prefix frontend run format
