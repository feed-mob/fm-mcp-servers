#!/usr/bin/env bash
set -euo pipefail

scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
manager=$1
cd -- "$2"
package=${PWD##*/}
check=(node "$scripts/verify-dependencies.cjs")
smoke=(node "$scripts/verify-package-smoke.cjs")

verify_consumer_upgrade() (
  local package_dir=$PWD
  local scratch
  scratch=$(mktemp -d)
  trap 'rm -rf -- "$scratch"' EXIT
  mkdir "$scratch/previous" "$scratch/consumer"

  node -p 'JSON.stringify({name: require("./package.json").name, version: "0.0.0", dependencies: {"@modelcontextprotocol/sdk": "1.10.2"}})' > "$scratch/previous/package.json"
  local previous current
  previous=$(cd "$scratch/previous" && npm pack --ignore-scripts --silent)
  current=$(npm pack --ignore-scripts --silent --pack-destination "$scratch" "$package_dir")
  cd "$scratch/consumer"
  printf '%s\n' '{"private":true,"overrides":{"express":"5.1.0","proxy-addr":"2.0.7"}}' > package.json
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund "../previous/$previous"
  node -e 'require("node:assert/strict").equal(require("./package-lock.json").packages["node_modules/proxy-addr"].version, "2.0.7")'
  npm pkg delete overrides
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund "../$current"
  "${check[@]}" npm-lock package-lock.json
  npm ci --ignore-scripts --no-audit --no-fund
  "${check[@]}" installed node_modules
)

case "$manager" in
  npm)
    "${check[@]}" npm-lock package-lock.json
    npm ci --include=dev --ignore-scripts --no-audit --no-fund
    "${check[@]}" installed node_modules
    case "$package" in
      civitai-records)
        npm run build
        npm test -- src/lib/__tests__/*.test.ts
        ;;
      feedmob-reporting) npm test ;;
      *) npm run build ;;
    esac
    if node -e 'process.exit(require("./package.json").bin ? 0 : 1)'; then
      verify_consumer_upgrade
    fi
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund
    "${check[@]}" installed node_modules
    if [[ "$package" == civitai-records ]]; then
      ./node_modules/.bin/prisma generate
    fi
    ;;
  yarn)
    "${check[@]}" yarn-lock yarn.lock
    lock_hash=$(sha256sum yarn.lock)
    yarn install --frozen-lockfile --ignore-scripts --non-interactive --production=false
    sha256sum --check <<< "$lock_hash"
    "${check[@]}" installed node_modules
    yarn build
    ;;
  *) echo "Unknown package manager: $manager" >&2; exit 1 ;;
esac

"${smoke[@]}"
