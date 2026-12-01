# Model Context Protocol (MCP) Servers

This repository contains a collection of [MCP](https://modelcontextprotocol.io) servers developed and maintained by the FeedMob Development Team.

## 📚 Overview

MCP (Model Context Protocol) servers provide structured data and context to AI models, enabling them to better understand and interact with specific domains and data sources.

## 🚀 Available Servers (27)

### 📊 Advertising Platform Reporting

- **[Applovin Reporting](src/applovin-reporting)** - AppLovin Reporting API integration
  - Retrieves spend data for active advertiser ad sets
  - Date range filtering support

- **[AppSamurai Reporting](src/appsamurai-reporting)** - AppSamurai Campaign Spend API integration
  - Campaign spend data retrieval
  - Active advertiser tracking

- **[FeedMob Reporting](src/feedmob-reporting)** - FeedMob direct spend management and campaign tracking
  - Central hub for direct spend operations
  - JWT token authentication support
  - Multiple vendor API integrations

- **[Femini Reporting](src/femini-reporting)** - Flexible campaign data querying with rich metrics
  - Customized FeedMob ad spend analysis
  - Rich performance metrics

- **[Impact Radius Reporting](src/impact-radius-reporting)** - Impact Radius affiliate marketing reporting
  - Campaign mapping support
  - Affiliate performance tracking

- **[Inmobi Reporting](src/inmobi-reporting)** - Inmobi API integration
  - Spend data for active advertiser ad sets
  - Date range filtering

- **[IronSource Reporting](src/ironsource-reporting)** - IronSource Reporting API integration
  - Advertising campaign data retrieval
  - Active ad set tracking

- **[IronSource Aura Reporting](src/ironsource-aura-reporting)** - IronSource Aura platform advertiser reporting
  - Detailed performance metrics
  - Aura-specific campaign data

- **[Jampp Reporting](src/jampp-reporting)** - Jampp API integration
  - Campaign spend tracking
  - Performance metrics
  - Daily statistics

- **[Kayzen Reporting](src/kayzen-reporting)** - Kayzen API integration
  - List all reports
  - Retrieve report data

- **[Liftoff Reporting](src/liftoff-reporting)** - Liftoff Reporting API integration
  - Create, check status, and download reports
  - Campaign name enrichment
  - CSV and JSON format support

- **[Mintegral Reporting](src/mintegral-reporting)** - Mintegral Reporting API integration
  - Spend data for active advertiser ad sets
  - Date range filtering

- **[RTB House Reporting](src/rtb-house-reporting)** - RTB House API integration
  - Fetch reporting data
  - Advertiser filtering support

- **[Samsung Reporting](src/samsung-reporting)** - Samsung API integration
  - Content metrics tracking
  - Installs, revenue, and ratings data

- **[Sensor Tower Reporting](src/sensor-tower-reporting)** - Deprecated; use the hosted SensorTower MCP at https://insights-mcp.feedmob.com/sensortower
  - 10 comprehensive tools for app analytics
  - App metadata, sales estimates, active users, retention data
  - Category rankings and advertising intelligence

- **[Singular Reporting](src/singular-reporting)** - Singular Reporting API integration
  - Campaign reporting data
  - Async report generation

- **[Smadex Reporting](src/smadex-reporting)** - Smadex API integration
  - Report creation and status checking
  - Data download support

- **[TapJoy Reporting](src/tapjoy-reporting)** - TapJoy API integration
  - Spend data for active advertiser ad sets
  - Date range filtering

### 🛠️ Internal Operations & Team Tools

- **[GitHub Issues](src/github-issues)** - Search, create, and update GitHub issues with FeedMob team customization
  - FeedMob API integration for issue search
  - Team-based filtering (Star, Mighty teams)
  - Issue creation, updates, and comments

- **[User Activity Reporting](src/user-activity-reporting)** - Client contacts, Slack messages, and HubSpot tickets
  - Client team member management (AA, AM, AE, PM, PA, AO roles)
  - Slack message history search
  - HubSpot ticket querying and details

- **[Work Journals](src/work-journals)** - Query, create, and update work journals
  - Team member filtering
  - Date-based journal management

### 🔒 Security & Infrastructure

- **[IPLocate](src/iplocate)** - IP geolocation and fraud detection API integration
  - Single and batch IP geolocation lookup (up to 100 IPs)
  - Single and batch fraud/reputation checks (up to 50 IPs)
  - Fraud score (0-100) with risk assessment
  - Proxy/VPN/Tor detection
  - API quota monitoring and management

### 🎨 Content & Media Management

- **[Civitai Records](src/civitai-records)** - Manage content workflows including prompts, assets, and publication records
  - Full content lifecycle from generation to publication
  - Many-to-many associations between posts, assets, and prompts
  - PostgreSQL database integration via Prisma
  - Civitai Images API integration for engagement stats

- **[ImageKit](src/imagekit)** - Image cropping, watermarking, and upload automation
  - Crop images to supported aspect ratios
  - Watermark application
  - Upload files to ImageKit from base64, filesystem, or remote URLs
  - Comet Images API integration for image generation

### 🔄 Workflow Automation

- **[n8n Direct Spend Visualizer](src/n8n-nodes-feedmob-direct-spend-visualizer)** - FeedMob direct spend insights via Claude Agent SDK
  - Wraps FeedMob Claude Agent plugin for n8n workflows
  - AWS Bedrock integration for Claude models
  - ASCII chart visualization of spend data
  - Requires FeedMob MCP credentials and AWS Bedrock access

- **[n8n Sensor Tower](src/n8n-nodes-sensor-tower)** - Mobile app intelligence workflows for n8n
  - n8n wrapper for Sensor Tower MCP server
  - Mobile app analytics in workflow automation context

## 📖 Documentation
Each server implementation includes its own detailed documentation in its respective directory.

## ⚡ Installation

Each MCP server README now includes its own dedicated install command, for example:

```bash
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/main/scripts/install.sh | bash -s -- sensor-tower-reporting
```

To discover available server keys from this repository:

```bash
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/main/scripts/install.sh | bash -s -- --list
```

For pinned installs:

```bash
FM_MCP_INSTALL_REF=v1.0.0 \
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/v1.0.0/scripts/install.sh | bash -s -- sensor-tower-reporting
```

If you want to review the installer before running it:

```bash
curl -fsSL https://raw.githubusercontent.com/feed-mob/fm-mcp-servers/main/scripts/install.sh | less
```


### Upgrading an existing npm or Yarn Classic installation

Install the new CLI version in the consumer project and commit its updated lockfile. The CLIs require Express 5.3 or later in the 5.x line because Express 5.3 requires `proxy-addr@^2.0.8`. Check the resolved tree after the upgrade, especially when the host also depends on Express or defines npm overrides.

```bash
npm ls express proxy-addr cross-spawn --all
```

If a vulnerable copy remains, `npm explain proxy-addr` identifies its parent. Update that parent or the consumer's conflicting pin, regenerate the consumer lock, and verify with `npm ci`. For an `npx` deployment, check the package version and dependency tree in the cache or image that launches the CLI.

Yarn Classic can retain separate Express versions after a CLI upgrade. Run `yarn why proxy-addr` in the consumer project. If its CLI still resolves `2.0.7`, add a resolution for the installed CLI to the consumer's `package.json`. For Impact Radius, use the following entry.

```json
{
  "resolutions": {
    "@feedmob/impact-radius-reporting/**/proxy-addr": "^2.0.8"
  }
}
```

Run `yarn install` and inspect `yarn why proxy-addr` again. The CLI-scoped resolution covers the CLI's dependency tree. A host with its own `express@4.22.3` can still retain `proxy-addr@2.0.7` under Express 4. Its `~2.0.7` range accepts `2.0.8`.

If another parent retains `2.0.7`, check its declared range. When every parent accepts `2.0.8`, replace the CLI-scoped entry with `"proxy-addr": "2.0.8"` in the consumer's `resolutions`. If a parent requires an incompatible version, upgrade that parent before applying a consumer-wide resolution.

Run `yarn install` to update the lock. Verify a clean install with `yarn install --frozen-lockfile` and run `yarn why proxy-addr` to confirm every affected path resolves to a patched version. Commit the consumer's `package.json` and `yarn.lock` together.

For IPLocate and GitHub Issues, also run `yarn why form-data`. If the old Axios dependency still resolves `form-data@4.0.5`, add `"@feedmob/iplocate/**/form-data": "4.0.6"` or `"@feedmob/github-issues/**/form-data": "4.0.6"` for the affected CLI. Update the lock, verify a frozen install, and check `yarn why form-data` again. If a different package owns a remaining vulnerable copy, update that parent separately.

For `cross-spawn`, check every copy used by the CLI. Yarn Classic can keep `7.0.6` for the MCP SDK alongside the CLI’s patched copy. For Impact Radius, add `"@feedmob/impact-radius-reporting/**/cross-spawn": "^7.1.2"` to the consumer’s `resolutions` if this happens. Substitute the installed package name for other CLIs. Run `yarn install`, commit the updated manifest and lock, and confirm `yarn install --frozen-lockfile` and `yarn why cross-spawn` show a patched tree. For npm, use `npm explain cross-spawn` to identify any host dependency or override that still selects an affected version. [GitHub advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)

## 🤝 Contributing

We welcome contributions! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

Developed and maintained with ❤️ by FeedMob Development Team
