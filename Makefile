# SPDX-License-Identifier: Apache-2.0
.DEFAULT_GOAL := help
.PHONY: help build check eval eval-ab qa-list test-qa smoke-live qa-all hf-export hf-publish

LIVE_URL ?= https://nfm.cognidamesh.org
MANUAL ?=
BASE_URL ?=
STRICT ?=

help: ## Show available Make targets and QA options
	@echo "Cognidamesh-NFM — QA & Evaluation Targets"
	@echo ""
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_%-]+:.*## / {printf "  make %-18s %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@echo ""
	@echo "Options:"
	@echo "  make qa-02 MANUAL=1                      Print manual test guide for scenario 02"
	@echo "  make qa-08 BASE_URL=$(LIVE_URL)          Run scenario 08 against custom base URL"
	@echo "  make smoke-live STRICT=1                 Fail if live deployment differs from local release"

build: ## Build static site into dist/
	npm run build

check: ## Run source, parity, schema, hygiene, and link checks
	npm run check

eval: ## Run deterministic evaluation suite
	npm run eval

eval-ab: ## Run 3-arm A/B LLM evaluation suite (requires EVAL_LLM_API_KEY)
	npm run eval:ab

qa-list: ## List all manual & automated QA scenarios
	npm run qa -- --list

test-qa: ## Run all local QA scenarios (01..07) against ephemeral local HTTP server
	npm run test:qa

qa-%: ## Run a specific QA scenario (e.g. make qa-01, make qa-02 MANUAL=1)
	node scripts/run-qa.mjs $* $(if $(MANUAL),--manual,) $(if $(BASE_URL),--base-url $(BASE_URL),) $(if $(STRICT),--strict,)

smoke-live: ## Run post-deploy live smoke test against LIVE_URL (default https://nfm.cognidamesh.org)
	node scripts/run-qa.mjs 08-post-deploy-live-smoke --base-url $(LIVE_URL) $(if $(STRICT),--strict,)

qa-all: build check eval test-qa ## Run full local QA pipeline (build + check + eval + test-qa)

hf-export: ## Export bilingual Hugging Face dataset (Parquet + Dataset Card) into .hf-dataset/
	npm run hf:export

hf-publish: ## Build, export, and publish dataset to Hugging Face Hub (cognidamesh/cognidamesh-nfm)
	npm run hf:publish
