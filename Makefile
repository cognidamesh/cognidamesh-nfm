.DEFAULT_GOAL := help
.PHONY: help build check eval recipes-list test-recipes smoke-live qa-all

LIVE_URL ?= https://nfm.cognidamesh.org
MANUAL ?=
BASE_URL ?=
STRICT ?=

help: ## Show available Make targets and recipe options
	@echo "Cognidamesh-NFM — QA & Recipes Targets"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_%-]+:.*## / {printf "  make %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""
	@echo "Options:"
	@echo "  make recipe-02 MANUAL=1                  Print manual test guide for recipe 02"
	@echo "  make recipe-08 BASE_URL=$(LIVE_URL)      Run recipe 08 against custom base URL"
	@echo "  make smoke-live STRICT=1                 Fail if live deployment differs from local release"

build: ## Build static site into dist/
	npm run build

check: ## Run source, parity, schema, hygiene, and link checks
	npm run check

eval: ## Run deterministic evaluation suite
	npm run eval

recipes-list: ## List all manual & automated QA recipes
	npm run recipe -- --list

test-recipes: ## Run all local QA recipes (01..07) against ephemeral local HTTP server
	npm run test:recipes

recipe-%: ## Run a specific recipe (e.g. make recipe-01, make recipe-02 MANUAL=1)
	node scripts/run-recipes.mjs $* $(if $(MANUAL),--manual,) $(if $(BASE_URL),--base-url $(BASE_URL),) $(if $(STRICT),--strict,)

smoke-live: ## Run post-deploy live smoke test against LIVE_URL (default https://nfm.cognidamesh.org)
	node scripts/run-recipes.mjs 08-post-deploy-live-smoke --base-url $(LIVE_URL) $(if $(STRICT),--strict,)

qa-all: build check eval test-recipes ## Run full local QA pipeline (build + check + eval + test-recipes)
