#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
set -euo pipefail

DRY_RUN=0
REPO_ID="cognidamesh/cognidamesh-nfm"
STAGING_DIR=".hf-dataset"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --dry-run)
      DRY_RUN=1
      shift
      ;;
    --repo)
      if [ "$#" -lt 2 ] || [ -z "$2" ]; then
        echo "Missing value for --repo" >&2
        exit 1
      fi
      REPO_ID="$2"
      shift 2
      ;;
    --help|-h)
      echo "Usage: bash scripts/publish-hf-dataset.sh [--dry-run] [--repo <org/dataset>]"
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

HF_BIN="$(command -v hf || true)"
if [ -z "${HF_BIN}" ] && [ -x "${HOME}/.local/bin/hf" ]; then
  HF_BIN="${HOME}/.local/bin/hf"
fi
if [ -z "${HF_BIN}" ] || [ ! -x "${HF_BIN}" ]; then
  echo "Hugging Face CLI (hf) not found in PATH or \${HOME}/.local/bin/hf" >&2
  exit 1
fi

npm run build
npm run hf:export

echo "Checking Hugging Face authentication..."
"${HF_BIN}" auth whoami

REQUIRED_FILES=(
  "README.md"
  "LICENSE"
  "NOTICE"
  "metadata.json"
  "data/all.parquet"
  "data/fiches-fr.parquet"
  "data/fiches-en.parquet"
  "data/dossiers-fr.parquet"
  "data/dossiers-en.parquet"
)

for rel in "${REQUIRED_FILES[@]}"; do
  if [ ! -s "${STAGING_DIR}/${rel}" ]; then
    echo "Missing or empty staging artifact: ${STAGING_DIR}/${rel}" >&2
    exit 1
  fi
done

SHORT_SHA="$(git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
COMMIT_MSG="Sync Cognidamesh-NFM dataset from commit ${SHORT_SHA}"

if [ "${DRY_RUN}" -eq 1 ]; then
  echo "[DRY-RUN] Verified ${#REQUIRED_FILES[@]} staging artifacts in ${STAGING_DIR}/"
  echo "[DRY-RUN] Planned commands (no remote changes performed):"
  if "${HF_BIN}" datasets info "${REPO_ID}" >/dev/null 2>&1; then
    echo "  (dataset ${REPO_ID} already exists; skipping repos create)"
  else
    echo "  ${HF_BIN} repos create ${REPO_ID} --repo-type dataset --public --exist-ok"
  fi
  echo "  ${HF_BIN} upload ${REPO_ID} ${STAGING_DIR} . --repo-type dataset --delete \"*\" --commit-message \"${COMMIT_MSG}\""
  echo "  ${HF_BIN} datasets info ${REPO_ID}"
  echo "  ${HF_BIN} datasets ls ${REPO_ID} -R"
  exit 0
fi

if ! "${HF_BIN}" datasets info "${REPO_ID}" >/dev/null 2>&1; then
  "${HF_BIN}" repos create "${REPO_ID}" --repo-type dataset --public --exist-ok
fi
"${HF_BIN}" upload "${REPO_ID}" "${STAGING_DIR}" . --repo-type dataset --delete "*" --commit-message "${COMMIT_MSG}"

echo "Verifying live Hugging Face dataset..."
"${HF_BIN}" datasets info "${REPO_ID}"
"${HF_BIN}" datasets ls "${REPO_ID}" -R
