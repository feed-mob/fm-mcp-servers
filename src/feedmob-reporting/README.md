# Feedmob Spend MCP Server

## CSV exports

All CSV exports use the shared `saveDataToCsv` helper, which appends an
8-character random hexadecimal suffix before `.csv`. Combined with each report's
timestamp, this reduces filename collisions for repeated or concurrent queries.
The returned `csv_file_path` points to the generated file under `./tmp` in the
MCP server's working directory.

## Requester attribution

`create_direct_spend`, `update_direct_spend`, `create_campaign`, and
`update_click_url_prices` accept an optional positive integer
`on_behalf_of_user_id`. Agent callers must resolve it from trusted session
context and a verified FeedMob user mapping, never user-authored identity text.
Spend and price requests send it at the top level. Campaign creation sends it
inside the `campaign` envelope with the campaign fields.

Admin authorizes the API actor's write permission and attribution separately.
The actor must be allowed by `AI_ON_BEHALF_OF_ALLOWED_EMAILS` to attribute the
audit to the requester. Do not retry a rejected request without attribution.
Omitting the field preserves the API actor's default attribution.

Partner campaign mapping writes also accept top-level `on_behalf_of_user_id`,
with execution and delegation permissions stored in `AiToolPermission` as
described below.

## Install with Claude Desktop

```bash
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/main/scripts/install.sh | bash -s -- feedmob-reporting
```

Pin a specific release:

```bash
FM_MCP_INSTALL_REF=v1.0.0 \
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/v1.0.0/scripts/install.sh | bash -s -- feedmob-reporting
```


## Usage with Claude Desktop

1. Make sure you have installed and updated to the latest version of Claude for Desktop.
2. Open the Claude for Desktop configuration file:
- macOS: ~/Library/Application Support/Claude/claude_desktop_config.json
- Windows: %APPDATA%\Claude\claude_desktop_config.json
3. Add the Feedmob Spend MCP server to the configuration:

### NPX


```
cd src/feedmob-reporting && npm run build
```

```json
{
  "mcpServers": {
    "feedmob": {
      "type": "stdio",
      "command": "node",
      "args": [
        "/path/fm-mcp-servers/src/feedmob-reporting/dist/index.js"
      ],
      "env": {
        "FEEDMOB_KEY": "FEEDMOB_KEY",
        "FEEDMOB_SECRET": "FEEDMOB_SECRET",
        "FEEDMOB_API_BASE": "FEEDMOB_API_BASE"
      }
    }
  }
}

{
  "mcpServers": {
    "feedmob": {
      "type": "stdio",
      "command": "npx",
      "args": [ "-y", "@feedmob/feedmob-reporting" ],
      "env": {
        "FEEDMOB_KEY": "FEEDMOB_KEY",
        "FEEDMOB_SECRET": "FEEDMOB_SECRET",
        "FEEDMOB_API_BASE": "FEEDMOB_API_BASE"
      }
    }
  }
}
```

FeedMob Reporting stdio sends `X-FeedMob-Client: feedmob-reporting` on its
Admin AI API requests. Admin records it under **MCP server** in the AI Usage report.
Authentication and actor attribution continue to use the FeedMob API key.

## Campaign and event mappings

Version `0.0.35` adds five mapping tools matching the admin AI API:

| Tool | API | Channels |
| --- | --- | --- |
| `get_partner_campaign_mappings` | `GET /ai/api/partner_campaign_mappings` | amazon, appier, applovin, bidease, bigo, digital_turbine, freewheel, inmobi, ironsource, kayzen, lg, liftoff, mintegral, personaly, pubmatic, remerge, rtb_house, samsung, smadex, youappi |
| `get_mmp_campaign_mappings` | `GET /ai/api/mmp_campaign_mappings` | adjust, branch, impact, kochava, appsflyer |
| `get_mmp_event_mappings` | `GET /ai/api/mmp_event_mappings` | adjust, impact, kochava, appsflyer |
| `create_partner_campaign_mapping` | `POST /ai/api/partner_campaign_mappings` | bidease, freewheel, remerge |
| `update_partner_campaign_mapping` | `PATCH /ai/api/partner_campaign_mappings/:id` | bidease, freewheel, remerge |

### Query mappings

Each read requires `channel`. Campaign reads accept optional positive integer
`client_id`, `campaign_id`, `vendor_id`, and `click_url_id` filters. Partner
`liftoff` does not support `vendor_id`; MMP `click_url_id` filtering supports
only Impact, Kochava and AppsFlyer. AppsFlyer campaign rows are
`ClickUrlParamsMapping` records. Singular is unsupported by the MMP tools.

Event reads accept optional `client_id`, external string `app_id`, and `status`
(`active` or `paused`). `app_id` selects Adjust `app_id`, AppsFlyer `af_app_id`, or
Kochava `app_guid`; Impact does not support it. `status` supports only Adjust and
AppsFlyer. Unsupported filter/channel combinations return API tool errors.

```json
{"channel":"appier","campaign_id":123,"page":1,"per_page":25}
```

```json
{"channel":"adjust","client_id":12,"app_id":"id123","status":"active"}
```

Filters are intersected. Optional `page` and `per_page` are positive integers;
API defaults are 1 and 25, with page size capped at 100. Each call fetches one
page ordered by `created_at DESC, id DESC`. Read `meta.total_pages` and request
subsequent pages before treating results as complete. The full `status`, `data`
and `meta` envelope is returned, including empty results and zero totals.

Each nonempty query also saves the current page as CSV under `./tmp` in the MCP
server's working directory and adds an absolute `csv_file_path` to the JSON
response. Filenames include the mapping type, channel, API page number, timestamp
and an 8-character random suffix to keep repeated queries separate. Each CSV contains only
the returned page, not all matching records; subsequent pages require separate
calls. Nested objects and arrays (including `mapping`) are stored as JSON strings
inside CSV cells. Empty results, failed requests, and create/update operations do
not generate CSV files. These are local temporary files; the returned path is
usable only in environments with access to the MCP server's filesystem.

Campaign rows contain related client/campaign/vendor/Click URL IDs,
channel-specific `mapping` fields and timestamps; unavailable IDs are null.
Event rows contain client/app IDs, mapping fields and timestamps. Event objects
and malformed historical event strings are preserved as returned by the API.
Partner records follow each channel's existing deletion/discard scope. MMP
deleted/discarded records are excluded; paused records remain unless filtered.

### Create or update partner mappings

Supply top-level `channel` and a channel-specific `mapping` object. Updates also
require the mapping `id` within that channel's table and at least one mapping
field. IDs must be positive integers; mapping IDs, `click_url_id` and Bidease
advertiser IDs must fit a signed 32-bit integer.

| Channel | Required creation fields inside `mapping` | Optional fields |
| --- | --- | --- |
| bidease | `click_url_id`, `bidease_advertiser_id`, `bidease_campaign_id` | None |
| freewheel | `click_url_id`, `freewheel_campaign_id`, `freewheel_campaign_name` | `line_item_id`, `line_item_name`, `memo` |
| remerge | `click_url_id`, `remerge_campaign_name` | None |

Campaign IDs/names are nonblank strings; Bidease advertiser ID is an integer.
Freewheel line-item fields allow empty strings. `memo` is an object with optional
`allocation` (number or numeric string from 0 to 100, at most two decimal places)
and `note` (string up to 255 characters). Unknown/protected mapping fields,
other partners' fields and nulls are rejected before HTTP.

Example `create_partner_campaign_mapping` arguments:

```json
{
  "channel": "bidease",
  "mapping": {
    "click_url_id": 789,
    "bidease_advertiser_id": 123,
    "bidease_campaign_id": "654321"
  },
  "on_behalf_of_user_id": 42
}
```

Example `update_partner_campaign_mapping` arguments:

```json
{
  "channel": "freewheel",
  "id": 456,
  "mapping": {"line_item_name":"Updated","memo":{"allocation":12.34,"note":"Approved"}}
}
```

Omitted update fields are preserved. A supplied Freewheel memo replaces the
entire object; `{}` clears it. Freewheel duplicate campaign/line-item pairs are
allowed, matching the admin form. Bidease advertiser/campaign pairs and Remerge
campaign names retain their uniqueness rules. Discarded Bidease/Freewheel
mappings cannot be updated. No deletion or restoration tool is exposed.

Writes use `AiToolPermission` rows with `mcp_name=feedmob-reporting` and the
corresponding `tool_key` (`create_partner_campaign_mapping` or
`update_partner_campaign_mapping`). The API actor needs `allowed_emails` access
on that tool's row. Optional top-level `on_behalf_of_user_id` requires a verified
active, approved requester and actor access in `on_behalf_of_allowed_emails` on
the same row. `denied_emails` overrides both lists and applies to the requester.
Create/update permissions are independent; these writes do not use the older
TrackingConfig write allowlists. Bidease also requires the effective user's
QA/PM business role. Audits use the requester when supplied, otherwise the API
actor. Resolve attribution from trusted session identity and a verified FeedMob
user mapping; do not retry rejected requests without attribution.

Creation returns status 201 and updates return 200, including successful no-op
updates. The full response is preserved. API validation (400), authentication
(401), permissions (403), missing/discarded targets (404), model validation or
invalid requesters (422), and logging failures (503) return tool errors with the
API payload. Business errors in HTTP success responses also return tool errors.
Writes are never automatically retried.

All five tools use the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET` and
`FEEDMOB_API_BASE`; no new environment variables are required. `npm test` covers
MCP discovery, validation and mocked HTTP requests without live API writes.

## Bidease reports

Version `0.0.28` adds `get_bidease_reports`, calling `GET /ai/api/bidease_reports`.
Both dates are required, must be valid `YYYY-MM-DD` dates, and `start_date` must
not be after `end_date`. The date range is inclusive; no client ID is required.

```json
{
  "start_date": "2026-11-01",
  "end_date": "2026-11-10"
}
```

Returns daily rows grouped by Bidease advertiser and campaign, with `impressions`,
`clicks`, `conversions`, and `partner_net_spend`. Rows include
`bidease_advertiser_id`, `bidease_campaign_id`, `bidease_campaign_name`, and mapped
FeedMob `click_url_id`, `campaign_id`, `campaign_name`, `vendor_id`, `vendor_name`.
Unmatched rows are retained with `matched: false` and null FeedMob metadata.
Nonempty results are also saved as CSV under `./tmp`, with `csv_file_path` returned.
Empty results return an empty data array without creating a CSV.
API errors, including validation (400) and Bidease upstream failures (502),
are returned as tool errors with the API error message.
Uses the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` configuration.

## Creative reports and Beeswax creative details

Version `0.0.34` adds these read tools for the creative endpoints introduced in
feedmob_admin commit `cd3393fc5522cb3151480ca49e2ffde11dc559c1`:

| Tool | GET endpoint | Required arguments |
| --- | --- | --- |
| `get_beeswax_reports_creative` | `/ai/api/beeswax_reports/creative` | `start_date`, `end_date` |
| `get_bidease_reports_creative` | `/ai/api/bidease_reports/creative` | `start_date`, `end_date` |
| `get_beeswax_creative` | `/ai/api/beeswax_reports/creative/:creative_id` | `creative_id` |

Both report tools accept valid `YYYY-MM-DD` dates with an inclusive range and
`start_date <= end_date`; no client ID is required:

```json
{
  "start_date": "2026-11-01",
  "end_date": "2026-11-10"
}
```

Beeswax rows include `beeswax_campaign_id`, `beeswax_campaign_name`,
`beeswax_line_item_id`, `beeswax_line_item_name`, `beeswax_creative_id`,
`impressions`, `clicks`, `partner_net_spend`, and `apac_fee`.
`partner_net_spend` is media spend plus vendor fees, excluding bid shading fees.
`apac_fee` is separate and repeated across creative rows: count it only once per
Click URL and date when calculating totals.

Bidease rows include `bidease_advertiser_id`, `bidease_campaign_id`,
`bidease_campaign_name`, `bidease_creative_id`, `impressions`, `clicks`,
`conversions`, and `partner_net_spend`. Both providers retain mapped FeedMob
metadata and unmatched rows (`matched: false` with null FeedMob metadata).
Nonempty reports also return `csv_file_path` for a CSV saved under `./tmp`;
empty reports return `data: []` without creating a CSV.

Use the Beeswax creative ID from a report to retrieve its original REST JSON:

```json
{ "creative_id": "12345" }
```

`creative_id` must be a string containing a positive integer. The response keeps
the API's `{ "status": 200, "data": ... }` envelope and the original creative
JSON inside `data`, without CSV conversion. Validation, authentication, missing
creative, upstream and network failures return tool errors with API details.
Uses the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE`
configuration; no new environment variables are required.

## IronSource Aura reports

Version `0.0.35` adds two tools for the endpoints introduced in feedmob_admin
commit `cc1b02e340c5a163542e22e49005623d5c24e235`:

| Tool | GET endpoint |
| --- | --- |
| `get_ironsource_aura_reports` | `/ai/api/ironsource_aura_reports` |
| `get_ironsource_aura_reports_geo` | `/ai/api/ironsource_aura_reports/geo` |

Both tools require valid `YYYY-MM-DD` dates with an inclusive range and
`start_date <= end_date`; no client ID is required:

```json
{
  "start_date": "2026-11-01",
  "end_date": "2026-11-10"
}
```

Returns daily campaign rows with `date`, `ironsource_aura_campaign_name`,
`impressions`, `clicks`, `completions`, `installs`, `partner_net_spend`, `matched`,
and FeedMob `click_url_id`, `campaign_id`, `campaign_name`, `vendor_id`, `vendor_name`.
The geo tool also returns `country_code`, which may be null if the provider omits it.
Aura Click URLs (vendor 288) are matched by the trailing Click URL ID in campaign
names, or by campaign name when no trailing ID is present. Unmatched campaigns
remain in the response with `matched: false` and null FeedMob metadata.
Multiple matching Click URLs repeat campaign metrics: do not sum these across
Click URLs.

Nonempty results include `csv_file_path` for a CSV saved under `./tmp`; empty
results return `data: []` without a CSV. API and network failures return tool
errors with API details, including provider errors (429, 502, 503).
Uses the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE`
configuration; no additional MCP environment variables are required.

## List Click URLs

Use `get_click_urls` to call `GET /ai/api/click_urls`. All filters are optional;
pass `{}` to fetch the first page. Filters are intersected.

```json
{
  "client_id": 123,
  "vendor_id": [456, 457],
  "direct_spend_input": true,
  "page": 1,
  "per_page": 100
}
```

Supported filters: `client_id`, `campaign_id`, `vendor_id`, `parent_campaign_id`,
`click_url_id`, `direct_spend_input`, `stage_level`, `link_type`,
`client_paid_action`, and `vendor_paid_action`.
`campaign_id`, `vendor_id`, and `click_url_id` each accept a positive ID or a
nonempty array of positive IDs; numeric ID strings are also accepted. Arrays use
the API's singular query keys (`vendor_id[]`, `campaign_id[]`, `click_url_id[]`).
`direct_spend_input` accepts a boolean, including `false` as an explicit filter.
`stage_level` accepts 0 (regular FM link without direct spend), 1 (direct spend
without arbitrage), or 2 (arbitrage), including their string equivalents.
Link types and paid actions accept enum names or integer codes, including numeric
strings (for example `fm_link` or 1, `first_install` or 1, `multiple` or 0).

The tool returns the full `data` and `meta`, including `current_page`, `per_page`,
`total_count`, and `total_pages`. Results are ordered by descending ID; deleted
records follow the model default scope and are excluded. Rows include associated
client, campaign, vendor and tracker names, pricing, paid actions, tracking
settings, status and display status.

Pagination defaults to `page=1`, `per_page=100`; the API caps page size at 100.
Each call fetches one page. Read `meta.total_pages` and request subsequent pages
before treating the result as complete. Empty results retain pagination metadata.
Uses the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` credentials;
API validation, authentication and other failures return tool errors.

Use this tool to select `click_url_ids` for `create_direct_spend_request`, after
checking `get_direct_spend_request_options` for parameter guidance.

## Client report requests

Four tools support the Client Report Request API using the existing
`FEEDMOB_API_BASE`, `FEEDMOB_KEY`, and `FEEDMOB_SECRET` configuration:

| Tool | Endpoint |
| --- | --- |
| `get_client_report_requests` | `GET /ai/api/client_report_requests` |
| `get_client_report_request_options` | `GET /ai/api/client_report_requests/options` |
| `create_client_report_request` | `POST /ai/api/client_report_requests` |
| `update_client_report_request` | `PATCH /ai/api/client_report_requests/:id` |

Call `get_client_report_request_options` with `{}` before writing. It returns
the complete live `create`, `update`, and `fields` metadata, including defaults,
option labels and submitted values, active/paused Report Jobs, and lookup APIs.
Submit option values, and use verified IDs and assignee email strings. Options
are fetched on every call. Reads require API authentication; writes require
the separate `feedmob-reporting/create_client_report_request` or
`feedmob-reporting/update_client_report_request` permission.

Create with top-level fields; only a nonblank `report_name` is required:

```json
{
  "report_name": "Daily client report",
  "report_categories": ["client_report"],
  "client_ids": [123],
  "vendor_ids": [0],
  "delivery_methods": ["Email"],
  "pm": "pm@example.com"
}
```

Omitted fields keep model defaults (`status` defaults to `initialized`). The API
generates `report_number` and `report_code` when absent; `report_number` is not a
writable field. The legacy report type and category use the spelling
`internel_report`. For `client_ids` and `vendor_ids`, `[0]` selects all and `[]`
clears selections; do not combine 0 with specific IDs. `report_config_id` is a
Report Job selected from options; `schedule_export_id` is a verified positive
Schedule Export ID. `client_id` and `vendor_id` are legacy singular references;
prefer the plural selection fields.

Update with an existing `id` and at least one writable field:

```json
{
  "id": 78,
  "note": "Update delivery setup",
  "delivery_methods": ["S3"],
  "automation_start_date": null
}
```

Omitted fields, status, the original creator, and report number are preserved.
Arrays replace selections; `[]` clears them. `null` clears nullable references,
legacy type, scope, and automation date. The final report name must be nonblank.
Dates use valid `YYYY-MM-DD` strings. Updates never create a missing record.

Both writes accept optional top-level `on_behalf_of_user_id`. Resolve it from
trusted session identity and a verified FeedMob user mapping. The API actor needs
the action's execution and delegation permissions. The verified requester owns
new records and receives audit attribution on both writes; updates preserve the
original creator. Omit it to use the API key owner. Preserve attribution on
retries; do not retry a denied request without it.

List with `{}` for all non-deleted records, newest first, or intersect filters:

```json
{
  "creator_user_id": 90,
  "client_id": 123,
  "report_categories": ["client_report", "schedule_report"],
  "start_date": "2026-11-01",
  "end_date": "2026-11-24"
}
```

Supported filters: `id`, `creator_user_id`, `client_id`, `vendor_id`, `report_name`,
`report_code`, `status`, `report_type`, `scope`, `report_categories`, `start_date`,
`end_date`, `automation_start_date`, and `automation_end_date`. Client/vendor
filters also match all selections. `report_name` is a case-insensitive literal
substring; `report_code` is exact. Categories match any supplied value; `[]`
applies no category filter. Creation date bounds use the application time zone;
automation date bounds both filter `automation_start_date`. Bounds are inclusive
and each start must be on or before its end.

The list tool preserves the API's bare array (including empty results); options
and writes preserve the full response envelope. Validation, authorization,
missing records, and API failures return tool errors with API details. Calls
are not retried automatically. `npm test` covers HTTP and MCP behavior with
mocked requests and performs no live writes.

## Create a direct spend request

First call `get_direct_spend_request_options` with `{}`. It calls
`GET /ai/api/direct_spend_requests/options` and returns the API's current field
types, required fields, defaults, choice labels and submitted values, custom
source instructions, and lookup APIs. It uses the existing API credentials and
does not require write or delegation permission. The full `create`, `update` and `fields`
metadata is returned without filtering or caching.

Submit option **values**, not labels (for example, the status label
`initialized(waiting approve)` has value `initialized`). Use the lookup metadata
to find client/vendor/Click URL IDs, job IDs, assignee email strings and the
requester's `feedmob_user_id`. For custom spend sources, submit the actual source
string rather than `custom option`. The API does not run admin-page JavaScript
autofill; explicitly supply suggested values such as `Integrated Vendor API`
when appropriate.

Use `create_direct_spend_request` to call `POST /ai/api/direct_spend_requests`
with top-level admin-form fields. Required fields are `client_id` and seven
nonblank strings: `margin_source`, `margin_type`, `gross_spend_source`,
`margin_formula`, `gross_spend_formula`, `net_spend_formula`, `net_spend_source`.
`margin_type` accepts `dynamic` or `fixed`; `margin_source` accepts `click url`,
`formula`, or `other`. Formula fields use short admin-style phrases or expressions,
such as `Calculated from net and margin`, `Spend from vendor API`, `from click url`
or `=net spend / (1-margin)`. Source fields use existing option values or short
custom names, such as `Integrated Vendor API`, `Partner dashboard` or `Client Report`.
Choose wording that matches the actual calculation and source. Omit narrative,
repeated Click URL IDs and current rate snapshots from these fields. Keep `notes`
to necessary additional business context, or omit it. Missing,
empty, whitespace-only and non-string values are rejected before calling the API.
These required fields have no defaults. Other fields are optional.
The API defaults `status` to `initialized` and normalizes
`initialized(waiting approve)` to `initialized`.

```json
{
  "client_id": 123,
  "vendor_ids": [456],
  "click_url_ids": [789],
  "client_paid_actions": [0, 1],
  "vendor_paid_actions": [8],
  "margin_type": "fixed",
  "margin_source": "formula",
  "gross_spend_source": "calculated based on margin and net spend",
  "margin_formula": "1 - net / gross",
  "gross_spend_formula": "Calculated from net and margin",
  "net_spend_formula": "Spend from vendor API",
  "net_spend_source": "Integrated Vendor API",
  "schedule": "0 1 * * *",
  "automation_start_date": "2026-11-12"
}
```

Supported optional fields:

- Associations: `vendor_ids`, `click_url_ids`, `direct_spend_job_stat_id`.
- Paid actions: `client_paid_actions`, `vendor_paid_actions`. Both accept arrays of
  codes: 0 multiple, 1 first_install, 2 retained, 3 tutorial, 4 first_registration,
  5 first_purchase, 6 level, 7 open, 8 impression, 9 all_purchase, 10 click,
  100 all_event_a, 101 first_event_a, 102 all_event_b, 103 first_event_b,
  104 vendor_managed. ID arrays and paid action arrays accept numeric strings;
  scalar values and blank array entries are rejected by the tool.
- Calculations: `arbitrage_level_switch`.
- Workflow: `github_ticket`, `hubspot_ticket`, `notes`, `schedule`,
  `automation_start_date` (`YYYY-MM-DD`), `job`, `having_client_report`.
- Assignees: `marketing_rep`, `pm`, `pa`, `dev` (email strings, as in the admin form).
- Status: `initialized`, `initialized(waiting approve)`, `pm_manual`, `pa_manual`,
  `in_progress`, `auto_upload`, `pause`, `void`.
- Attribution: `on_behalf_of_user_id`, a verified active, approved FeedMob user's
  ID for business permissions, creator and audit attribution. The audit comment
  also records the API key user. Omit to use the API key user.

Uses the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` environment
variables. The API key owner must be allowlisted in
`AI_DIRECT_SPEND_CREATE_ALLOWED_EMAILS` on the API server. Supplying
`on_behalf_of_user_id` also requires that owner to be allowlisted in
`AI_ON_BEHALF_OF_ALLOWED_EMAILS`; these are server settings, not new MCP env vars.

HTTP 201 returns the created request, client/vendor names, `created_by_user_id`,
and notification `warnings`. Creation sends the same email and Slack notifications
as the admin form (skipped for a test client or vendor). Notification warnings
mean the request was saved successfully: inspect them without retrying creation.
Invalid or duplicate requests (400), authentication failures (401), permission
failures (403), and unknown requesting users (422) return tool errors with API
details. No automatic creation retry is performed.

Before creating with `status: "auto_upload"` or changing an existing request to
`auto_upload`, review `direct_spend_job_stat_id` (Direct spend job stat) and
`github_ticket` (Github ticket). If either is blank or cannot be verified, inform
the user **before submitting**:

> Before setting status to 'auto_upload', please remember to update 'Direct spend job stat' and 'Github ticket' if needed.

For updates, consider supplied values and known existing values; omitted fields
are preserved, not necessarily blank. Never invent a job ID or ticket. Both
fields remain optional; this guidance adds no confirmation requirement or
post-save warning. Both write tool descriptions and input schemas expose the
rule during tool discovery; `get_direct_spend_request_options` also returns it.

## Update a direct spend request

Use `update_direct_spend_request` to call
`PATCH /ai/api/direct_spend_requests/:id`. Call `get_direct_spend_request_options`
first for current field values. Supply the request `id` and at least one field to
change at the top level, using the same field names as creation:

```json
{
  "id": 5284,
  "gross_spend_formula": "Calculated from net and margin",
  "net_spend_formula": "Spend from vendor API",
  "net_spend_source": "Integrated Vendor API",
  "on_behalf_of_user_id": 123
}
```

All writable fields are optional on update. Omitted fields, including `status`,
are preserved; creation defaults do not apply. Supplied arrays replace existing
values, and `[]` clears them. False booleans and empty optional text such as
`notes: ""` are forwarded. Keep formulas, sources and notes concise as above.

The seven mandatory calculation/source fields cannot be cleared. The API checks
the final record, so legacy requests with missing required fields must have those
fields completed in the same update. Existing model status restrictions and
duplicate Click URL checks apply; the tool does not bypass them.

Uses the same credentials and server-side write permission as creation. Optional
`on_behalf_of_user_id` requires actor delegation permission and uses the verified
requester for business permissions and update audit attribution. The original
creator is preserved. Neither `id` alone nor `id` with only delegation metadata
is a valid update. Protected creator/audit metadata is not forwarded.

HTTP 200 returns the updated request. Validation failures (400), authentication
or permission failures (401/403), missing or deleted requests (404), and invalid
requesters (422) return tool errors with API details. Updates are not retried
automatically. No new environment variables are required.

## Create a direct spend

Use `create_direct_spend` to call `POST /ai/api/direct_spends` with top-level fields.
Required fields:

- `click_url_id`: Click URL ID.
- `spend_date`: valid `YYYY-MM-DD`, on or after the Click URL creation date (checked by the API).
- `net_spend`, `gross_spend`: both required, finite amounts >= 0; numeric strings accepted.
  Zero is valid; blank values are rejected.

Optional fields:

- `impression`, `clicks_count`, `installs_count`, `client_paid_action_count`,
  `partner_paid_action_count`: integers >= 0; integer strings accepted; supplied
  blanks, decimals, and negatives are rejected.
- `creative`: string; blank values are ignored by the API.
- `audit_comment`: string appended to the creation audit source description.

```json
{
  "click_url_id": 12345,
  "spend_date": "2026-11-05",
  "net_spend": "125.50",
  "gross_spend": "150.00",
  "impression": "10000",
  "clicks_count": 0,
  "installs_count": 10,
  "client_paid_action_count": "2",
  "partner_paid_action_count": 2,
  "creative": "Banner A",
  "audit_comment": "Initial spend import"
}
```

Campaign, vendor, and paid_action are derived from the Click URL.
This tool creates new records only; use `update_direct_spend` for existing records.
The API returns HTTP 200 on success and HTTP 400 for validation or duplicate failures;
error details are returned as tool errors. Use the existing `FEEDMOB_KEY`,
`FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` environment variables.

## Update a direct spend

Use `update_direct_spend` with either **NetSpend ID** or **`click_url_id` + `spend_date`**.
With `id`, the tool calls `PATCH /ai/api/direct_spends/:id`.
With `click_url_id` + `spend_date`, it directly calls
`PATCH /ai/api/direct_spends/by_click_url` with both selectors in the request body;
`id` is not sent to this endpoint. A failed lookup returns an error and creates no record.
Spend date and associations cannot be modified. `create_direct_spend` creates new records only.
The API user associated with `FEEDMOB_KEY` must have direct spend write permission.
Use the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` configuration.

```json
{
  "click_url_id": 12345,
  "spend_date": "2026-11-05",
  "net_spend": "125.50",
  "clicks_count": 0,
  "audit_comment": "Correct spend after reconciliation"
}
```

Provide either `id` or both `click_url_id` and `spend_date`, not both selectors.
`spend_date` is only used for lookup with `click_url_id`; do not supply it with `id`.
Omitted fields are preserved. Optional update fields:

- `net_spend`, `gross_spend`: finite amounts >= 0; numeric strings accepted; blank values rejected.
- `impression`, `clicks_count`, `installs_count`, `client_paid_action_count`,
  `partner_paid_action_count`: integers >= 0; integer strings accepted; blanks,
  decimals, and negatives rejected. Zero is sent as an explicit update.
- `creative`: string; blank values are ignored by the API.
- `audit_comment`: string appended to the update audit source description when fields change.

Gross spend cannot change in an invoiced month. API validation, duplicate,
not-found, and permission errors are returned as tool errors with the API details.

## Update past or today's Click URL prices

Use `update_click_url_prices` to call
`PATCH /ai/api/click_urls/:click_url_id/prices`. Version `0.0.27` adds this tool.
Version `0.0.29` supports today's prices and displays the notice about future rates.
The API key owner's email must be in `AI_DIRECT_SPEND_CREATE_ALLOWED_EMAILS`
on the API server, the same write permission as direct spend creation/updates.
Use the existing `FEEDMOB_KEY`, `FEEDMOB_SECRET`, and `FEEDMOB_API_BASE` configuration;
no new MCP environment variables are required.

```json
{
  "click_url_id": 12345,
  "prices": [
    { "spend_date": "2026-11-05", "net_cpi": "15", "gross_cpi": "25", "margin": "40" },
    { "spend_date": "2026-11-06", "net_cpi": "N/A", "gross_cpi": "N/A", "margin": "N/A" }
  ],
  "confirm": false
}
```

- `prices` must be nonempty, with unique valid `YYYY-MM-DD` dates and all three
  fields `net_cpi`, `gross_cpi`, and `margin` in each row.
- Rates accept finite nonnegative numbers or numeric strings. Margin accepts
  finite numbers or numeric strings, including negatives. `"N/A"` represents
  dynamic rates/margin (stored as `-1` for rates and `null` for margin).
  Historical arbitrage level 2 and today's arbitrage prices require margin `"N/A"`.
- Optional top-level `on_behalf_of_user_id`: positive integer identifying the
  user who requested the change. Admin checks the authenticated actor's write
  permission and `AI_ON_BEHALF_OF_ALLOWED_EMAILS` before attributing audits to
  the requester. The API credentials and actor's write permissions stay unchanged.
  Unknown users return
  HTTP 422 as a tool error before any price changes; this is not a confirmation
  warning.
- The API validates dates on or before today and on or after Click URL creation.
  Invoiced months cannot be changed, even with `confirm: true`.
- Before submitting today's prices, inform the user that the supplied NET rate,
  GROSS rate, and MARGIN apply to today and all future dates until the next rate
  change. Today's prices update the live Click URL rates while preserving its
  current paid actions, cap action, and direct spend input. This notice does not
  add a separate confirmation requirement.
- The entire batch is transactional. Past dates preserve historical paid actions,
  cap action, direct spend input, and other historical fields without updating
  live Click URL rates. Direct Spend amounts are unchanged.

Calculation or margin-type warnings return HTTP 422 with
`confirmation_required: true`. The tool returns this as a tool error with the
complete API response, including warning titles/content and the resubmission
message. **Nothing is saved at this step.** Show the warnings to the user and
resend the same prices and `on_behalf_of_user_id` (if supplied) with
`confirm: true` only after explicit acceptance,
or edit the values to resolve the warnings. The tool never automatically retries.
Confirmation accepts warnings only and cannot bypass other validation.

Success returns normalized stored prices and any accepted warnings. Batches
including today also return the API's `TODAY_RATE_NOTICE` in `message`, which the
tool displays in its success text and preserves in the full response. Past-only
batches omit this notice. Validation, authentication, permission, and save failures
return tool errors with API details.

Run `npm test` for mocked HTTP and MCP tool integration tests; no live API writes
are performed by the tests.

## License

MIT
