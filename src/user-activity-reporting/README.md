# User Activity Reporting MCP

## Install with Claude Desktop

```bash
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/main/scripts/install.sh | bash -s -- user-activity-reporting
```

Pin a specific release:

```bash
FM_MCP_INSTALL_REF=v1.0.0 \
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/v1.0.0/scripts/install.sh | bash -s -- user-activity-reporting
```

MCP server for querying client contacts, Slack messages, and HubSpot tickets.

## Features

| Tool | Description |
|------|-------------|
| `get_all_client_contacts` | List all clients with team members |
| `get_client_team_members` | Get team (AA, AM, AE, PM, PA, AO) for a client |
| `get_clients_by_pod` | List clients in a POD team |
| `get_clients_by_name` | Find clients by person name |
| `get_user_slack_history` | Search Slack messages from a user |
| `get_hubspot_tickets` | Query HubSpot tickets |
| `get_hubspot_ticket_detail` | Get ticket details |
| `get_hubspot_tickets_by_user` | Find tickets by owner |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `FEEDMOB_API_BASE` | Yes | Feedmob Admin API URL (e.g., `https://admin.feedmob.com`) |
| `FEEDMOB_KEY` | Yes | Feedmob API key |
| `FEEDMOB_SECRET` | Yes | Feedmob API secret |
| `SLACK_BOT_TOKEN` | No | Slack Bot token for message search |
| `HUBSPOT_ACCESS_TOKEN` | No | HubSpot private app token |

## Setup

```bash
cd src/user-activity-reporting
npm install
npm run build
```

## Development

```bash
npm run dev      # Run with hot reload
npm run inspect  # Test tools interactively
npm run build    # Compile to dist/
```

## MCP Configuration

### Publishing the security release

Changes to this package on `main` trigger the shared Publish Reporting Packages workflow. To verify a release, compare the version on npm with the merged `package.json`.

```bash
npm view @feedmob/user-activity-reporting@latest version
```

In an existing consumer project, install the released version, run `npm ci`, and check `npm ls express proxy-addr cross-spawn --all`. The CLI uses Express 5.3 or later in the 5.x line, `proxy-addr` 2.0.8 or later in the 2.x line, and `cross-spawn` 7.1.2 or later in the 7.x line.

### Client setup

```json
{
  "mcpServers": {
    "user-activity-reporting": {
      "command": "npx",
      "args": ["-y", "@feedmob/user-activity-reporting"],
      "env": {
        "FEEDMOB_API_BASE": "https://admin.feedmob.com",
        "FEEDMOB_KEY": "your_key",
        "FEEDMOB_SECRET": "your_secret",
        "SLACK_BOT_TOKEN": "xoxb-xxx",
        "HUBSPOT_ACCESS_TOKEN": "pat-xxx"
      }
    }
  }
}
```

## Usage Examples

```
# Get team for a client
Tool: get_client_team_members
Args: { "client_name": "Uber" }

# Find clients by person
Tool: get_clients_by_name
Args: { "name": "John", "role": "am" }

# Search Slack messages
Tool: get_user_slack_history
Args: { "user_name": "John", "query": "budget" }
```
