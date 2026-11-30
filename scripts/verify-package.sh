#!/usr/bin/env bash
set -euo pipefail

scripts=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
manager=$1
cd -- "$2"
package=${PWD##*/}
check=(node "$scripts/verify-dependencies.cjs")
smoke=(node "$scripts/verify-package-smoke.cjs")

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
