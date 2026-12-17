#!/usr/bin/env bash
# Restores the original working version (branch main, tag v1.0-original).
# Your local data/ folder and database files are not touched.
set -euo pipefail

cd "$(dirname "$0")/.."

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "This folder is not a git repository."
  echo "Use the archive backup instead: extract backups/upi-rakshak-v1.0-original.tar.gz"
  exit 1
fi

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "You have uncommitted changes. Commit or stash them first, then run this script again."
  exit 1
fi

if ! git show-ref --verify --quiet refs/heads/main; then
  echo "Branch main was not found. Restore it from tag v1.0-original."
  exit 1
fi

git switch main
echo "Original version restored on branch main."
echo "Your data/ folder, local database and .env files were not changed."
echo "To go back to the upgraded version, run: git switch upgrade-v2"
