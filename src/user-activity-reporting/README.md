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

### Publishing to npm

The [Publish User Activity Reporting Package workflow](../../.github/workflows/publish-user-activity-reporting.yml) runs when this package or its workflow changes on `main`. It publishes the version in `package.json` if it is new to npm. To retry a release, run the workflow manually from `main`.

Before the first automated release, an npm package maintainer must add a [GitHub Actions trusted publisher](https://docs.npmjs.com/trusted-publishers/#for-github-actions) in the settings for `@feedmob/user-activity-reporting`. Set the organization to `feed-mob`, the repository to `fm-mcp-servers`, and the workflow filename to `publish-user-activity-reporting.yml`. Enable **Allow npm publish** and leave the environment field empty. After saving the configuration, run the workflow from `main` if the initial run has already finished.

For the `0.0.5` security release, verify that `npm view @feedmob/user-activity-reporting@latest version` returns `0.0.5`. In an existing consumer project, install `@feedmob/user-activity-reporting@0.0.5` and run `npm ls express proxy-addr --all` to confirm Express 5.3 or later in the 5.x line and `proxy-addr` 2.0.8 or later in the 2.x line.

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
