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
  local scratch name current previous
  scratch=$(mktemp -d)
  trap 'rm -rf -- "$scratch"' EXIT
  mkdir "$scratch/previous" "$scratch/consumer"
  name=$(node -p 'require("./package.json").name')
  current=$(npm pack --ignore-scripts --silent --pack-destination "$scratch" "$package_dir")
  cd "$scratch/consumer"
  node -p 'JSON.stringify({private: true, allowScripts: {[`file:../${process.argv[1]}`]: true}})' "$current" > package.json
  if node -e 'process.exit(require(process.argv[1]).bin ? 0 : 1)' "$package_dir/package.json"; then
    npm pkg set overrides.express=5.1.0 overrides.proxy-addr=2.0.7 overrides.cross-spawn=7.0.6
    case "$package" in
      iplocate)
        previous="$name@0.0.4"
        npm pkg set overrides.axios=1.13.3 overrides.form-data=4.0.5
        ;;
      github-issues)
        previous="$name@1.0.3"
        npm pkg set overrides.mcp-proxy=6.4.0 overrides.pipenet=1.4.0 overrides.axios=1.13.5 overrides.form-data=4.0.5
        ;;
      *)
        node -p 'JSON.stringify({name: process.argv[1], version: "0.0.0", dependencies: {"@modelcontextprotocol/sdk": "1.10.2"}})' "$name" > "$scratch/previous/package.json"
        previous="../previous/$(cd "$scratch/previous" && npm pack --ignore-scripts --silent)"
        ;;
    esac
    npm install --package-lock-only --ignore-scripts --no-audit --no-fund "$previous"
    node -e 'const lock = require("./package-lock.json").packages; for (const [dep, version] of Object.entries(require("./package.json").overrides)) require("node:assert/strict").equal(lock[`node_modules/${dep}`].version, version, dep)'
    npm pkg delete overrides
  fi
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund "../$current"
  "${check[@]}" npm-lock package-lock.json
  npm ci --no-audit --no-fund
  "${check[@]}" installed node_modules
  cd "node_modules/$name"
  if [[ "$package" == n8n-nodes-feedmob-direct-spend-visualizer ]]; then
    test -s dist/vendor/claude-code-marketplace/plugins/direct-spend-visualizer/.mcp.json
    test -s dist/vendor/claude-code-marketplace/plugins/direct-spend-visualizer/skills/SKILL.md
  fi
  "${smoke[@]}" "$package"
)

verify_yarn_consumer_upgrade() (
  local package_dir=$PWD
  local scratch archive
  scratch=$(mktemp -d)
  trap 'rm -rf -- "$scratch"' EXIT
  archive=$(npm pack --ignore-scripts --silent --pack-destination "$scratch" "$package_dir")
  cd "$scratch"
  export YARN_CACHE_FOLDER="$scratch/cache"
  echo '{"private":true,"dependencies":{"@feedmob/impact-radius-reporting":"0.0.4"},"resolutions":{"cross-spawn":"7.0.6"}}' > package.json
  yarn install --ignore-scripts --non-interactive
  node -e 'require("node:assert/strict").equal(require("cross-spawn/package.json").version, "7.0.6")'
  npm pkg delete resolutions
  npm pkg set "dependencies.@feedmob/impact-radius-reporting=file:./$archive" 'resolutions.@feedmob/impact-radius-reporting/**/cross-spawn=^7.1.2'
  yarn install --ignore-scripts --non-interactive
  "${check[@]}" yarn-lock yarn.lock
  rm -rf -- "$scratch/node_modules"
  yarn install --frozen-lockfile --ignore-scripts --non-interactive
  "${check[@]}" installed node_modules
  cd node_modules/@feedmob/impact-radius-reporting
  "${smoke[@]}" "$package"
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
    verify_consumer_upgrade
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
    if [[ "$package" == impact-radius-reporting ]]; then verify_yarn_consumer_upgrade; fi
    ;;
  *) echo "Unknown package manager: $manager" >&2; exit 1 ;;
esac

"${smoke[@]}"
