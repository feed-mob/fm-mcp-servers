const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { basename, resolve } = require('node:path');
const { createInterface } = require('node:readline');

const fixtureEnv = {
  'applovin-reporting': ['APPLOVIN_API_KEY'],
  'appsamurai-reporting': ['APPSAMURAI_API_KEY'],
  'feedmob-ai-video-hub': ['FEEDMOB_ACCESS_TOKEN'],
  'feedmob-reporting': ['FEEDMOB_KEY', 'FEEDMOB_SECRET'],
  'femini-reporting': ['FEEDMOB_KEY', 'FEEDMOB_SECRET'],
  'impact-radius-reporting': ['IMPACT_RADIUS_SID', 'IMPACT_RADIUS_TOKEN', 'FEEDMOB_KEY', 'FEEDMOB_SECRET'],
  'inmobi-reporting': ['INMOBI_CLIENT_ID', 'INMOBI_CLIENT_SECRET'],
  iplocate: ['IPLOCATE_API_KEY'],
  'ironsource-aura-reporting': ['IRONSOURCE_AURA_API_KEY'],
  'ironsource-reporting': ['IRONSOURCE_SECRET_KEY', 'IRONSOURCE_REFRESH_TOKEN'],
  'jampp-reporting': ['JAMPP_CLIENT_ID', 'JAMPP_CLIENT_SECRET'],
  'liftoff-reporting': ['LIFTOFF_API_KEY', 'LIFTOFF_API_SECRET'],
  'mintegral-reporting': ['MINTEGRAL_ACCESS_KEY', 'MINTEGRAL_API_KEY'],
  'singular-reporting': ['SINGULAR_API_KEY', 'SINGULAR_API_BASE_URL'],
  'smadex-reporting': ['SMADEX_EMAIL', 'SMADEX_PASSWORD'],
  'tapjoy-reporting': ['TAPJOY_API_KEY'],
  'user-activity-reporting': ['FEEDMOB_KEY', 'FEEDMOB_SECRET'],
  'work-journals': ['API_URL', 'API_TOKEN'],
};

async function smokeMcp(bin, expectedVersion) {
  const env = { PATH: process.env.PATH };
  for (const key of fixtureEnv[process.argv[2] ?? basename(process.cwd())] ?? []) {
    env[key] = key.endsWith('_URL') ? 'https://example.invalid' : 'dependency-ci';
  }
  const child = spawn(process.execPath, [bin], { env, stdio: ['pipe', 'pipe', 'inherit'] });
  const output = createInterface({ input: child.stdout });
  const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);

  const timer = setTimeout(() => child.kill('SIGKILL'), 15_000);
  try {
    await new Promise((resolve, reject) => {
      child.once('spawn', resolve);
      child.once('error', reject);
    });
    child.stdin.on('error', (error) => {
      if (error.code !== 'EPIPE') throw error;
    });
    send({ id: 1, method: 'initialize', params: {
      protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'dependency-ci', version: '1.0.0' },
    } });
    for await (const line of output) {
      const response = JSON.parse(line);
      if (response.id === 1) {
        assert.ok(response.result?.serverInfo?.name, line);
        assert.equal(response.result.serverInfo.version, expectedVersion);
        send({ method: 'notifications/initialized' });
        send({ id: 2, method: 'tools/list' });
      } else if (response.id === 2) {
        assert.ok(response.result?.tools?.length > 0, line);
        console.log(`${bin}: initialized MCP and listed ${response.result.tools.length} tools`);
        return;
      }
    }
    throw new Error(`${bin} closed stdout or timed out before responding to tools/list`);
  } finally {
    clearTimeout(timer);
    output.close();
    child.kill('SIGKILL');
  }
}

async function main() {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
  if (manifest.n8n) {
    for (const entry of [...manifest.n8n.nodes, ...manifest.n8n.credentials]) {
      const definition = Object.values(require(resolve(entry))).find((value) => typeof value === 'function');
      assert.ok(definition, entry);
      const instance = new definition();
      assert.ok(instance.name || instance.description?.name, entry);
      console.log(`${entry}: loaded n8n definition`);
    }
  } else {
    const bins = typeof manifest.bin === 'string' ? [manifest.bin] : Object.values(manifest.bin ?? {});
    for (const bin of bins) await smokeMcp(bin, manifest.version);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
