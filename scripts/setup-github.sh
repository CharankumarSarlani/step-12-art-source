#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
repository_name="${1:-step-12-art}"
if [[ ! "$repository_name" =~ ^[A-Za-z0-9_.-]+$ ]]; then
  echo 'Use a repository name such as step-12-art (without an owner prefix).' >&2
  exit 1
fi

# Check login and connectivity before creating or changing anything remotely.
gh auth status
github_owner="$(gh api user --jq .login)"
repository="${github_owner}/${repository_name}"
origin_url="$(git remote get-url origin 2>/dev/null || true)"

if [[ -n "$(git status --porcelain)" ]]; then
  echo 'Commit your local changes before running this setup.' >&2
  exit 1
fi
if [[ "$(git branch --show-current)" != main ]]; then
  echo 'Switch to the main branch before running this setup.' >&2
  exit 1
fi

if [[ -n "$origin_url" ]]; then
  case "$origin_url" in
    "https://github.com/${repository}"|"https://github.com/${repository}.git"|"git@github.com:${repository}.git") ;;
    *) echo 'origin points to a different repository. Setup stopped.' >&2; exit 1 ;;
  esac
  echo "Resuming setup for ${repository}."
else
  if gh repo view "$repository" --json nameWithOwner >/dev/null 2>&1; then
    echo "${repository} already exists. Choose a new name: npm run setup:github -- another-name" >&2
    exit 1
  fi
  gh repo create "$repository" --public --source . --remote origin --description 'Artwork by STEP–12 interns'
fi

gh repo edit "$repository" --enable-issues
gh label create artwork --repo "$repository" --color 24553c --description 'Intern artwork submission' --force
gh label create publish-artwork --repo "$repository" --color 879438 --description 'Approved for gallery publication' --force
gh api --method PUT "repos/${repository}/actions/permissions/workflow" --field default_workflow_permissions=write --field can_approve_pull_request_reviews=false
git push -u origin main

if gh api "repos/${repository}/pages" >/dev/null 2>&1; then
  gh api --method PUT "repos/${repository}/pages" --field build_type=workflow
else
  gh api --method POST "repos/${repository}/pages" --field build_type=workflow
fi

gh workflow run publish-artwork.yml --repo "$repository" --ref main
echo "Deployment started. Repository: https://github.com/${repository}"
echo "Follow its progress: gh run list --repo ${repository} --workflow publish-artwork.yml"
