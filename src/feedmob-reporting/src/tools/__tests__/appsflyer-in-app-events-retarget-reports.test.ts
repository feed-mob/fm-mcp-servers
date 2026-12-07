import assert from "node:assert/strict";
import { test } from "node:test";
import axios, { AxiosError } from "axios";

Object.assign(process.env, {
  FEEDMOB_API_BASE: "https://feedmob.test",
  FEEDMOB_KEY: "test-key",
  FEEDMOB_SECRET: "test-secret",
});
const { getAppsflyerInAppEventsRetargetReports } = await import("../../api.js");

const badRequest = "FeedMob API request failed: Bad Request";
const supportedClientsError = "Only client_id 197 (ZipRecruiter) and 216 (DiDi) are supported currently";
const reversedDatesError = "start_date cannot be after end_date";

for (const { name, clientId, startDate, body, message } of [
  {
    name: "preserves Admin's unsupported client message",
    clientId: 189,
    startDate: "2026-06-01",
    body: { status: 400, error: supportedClientsError },
    message: `${badRequest}: ${supportedClientsError}`,
  },
  {
    name: "preserves Admin's reversed date range message",
    clientId: 197,
    startDate: "2026-06-03",
    body: { status: 400, error: reversedDatesError },
    message: `${badRequest}: ${reversedDatesError}`,
  },
  {
    name: "falls back to Bad Request when Admin omits the error message",
    clientId: 197,
    startDate: "2026-06-01",
    body: { status: 400 },
    message: badRequest,
  },
]) {
  test(`AppsFlyer retarget reports: ${name}`, async (context) => {
    const originalAdapter = axios.defaults.adapter;
    context.after(() => { axios.defaults.adapter = originalAdapter; });
    axios.defaults.adapter = async (config) => {
      throw new AxiosError("Request failed", "ERR_BAD_REQUEST", config, undefined, {
        status: 400, statusText: "Bad Request", headers: {}, config, data: body,
      });
    };

    await assert.rejects(getAppsflyerInAppEventsRetargetReports(clientId, startDate, "2026-06-02"), { message });
  });
}
