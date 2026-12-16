import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("Beeswax reports forward only supported time zones to the Admin API", async (t) => {
  const requests: URL[] = [];
  const api = createServer((req, res) => {
    requests.push(new URL(req.url!, "http://localhost"));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: 200, data: [] }));
  });
  api.listen(0, "127.0.0.1");
  await once(api, "listening");
  t.after(() => { api.close(); });
  const address = api.address();
  assert.ok(address && typeof address === "object");

  const client = new Client({ name: "test-client", version: "1.0.0" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../../index.js", import.meta.url))],
    env: {
      FEEDMOB_API_BASE: `http://127.0.0.1:${address.port}`,
      FEEDMOB_KEY: "test-key",
      FEEDMOB_SECRET: "test-secret",
    },
  }));
  const pkg = JSON.parse(readFileSync(new URL("../../../package.json", import.meta.url), "utf8"));
  assert.equal(client.getServerVersion()?.version, pkg.version);

  const name = "get_beeswax_reports";
  const tool = (await client.listTools()).tools.find((entry) => entry.name === name);
  assert.ok(tool);
  assert.deepEqual(tool.inputSchema.required, ["start_date", "end_date"]);
  const zone = tool.inputSchema.properties?.query_timezone;
  assert.ok(zone && typeof zone === "object" && "enum" in zone);
  assert.deepEqual(zone.enum, ["UTC", "America/New_York"]);

  const dates = { start_date: "2026-11-01", end_date: "2026-11-01" };
  for (const args of [dates, { ...dates, query_timezone: "UTC" }, { ...dates, query_timezone: "America/New_York" }]) {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, undefined);
    const request = requests.at(-1)!;
    assert.equal(request.pathname, "/ai/api/beeswax_reports");
    assert.deepEqual(Object.fromEntries(request.searchParams), args);
  }

  await assert.rejects(client.callTool({ name, arguments: { ...dates, query_timezone: "EST" } }), /Invalid arguments/);
  assert.equal(requests.length, 3);
});
