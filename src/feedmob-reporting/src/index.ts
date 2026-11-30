#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { registerClickUrlPricesTool } from "./tools/click-url-prices.js";
import { registerBideaseReportsTool } from "./tools/bidease-reports.js";
import { registerCreativeReportsTools } from "./tools/creative-reports.js";
import { registerIronsourceAuraReportsTools } from "./tools/ironsource-aura-reports.js";
import { registerDirectSpendRequestsTool } from "./tools/direct-spend-requests.js";
import { registerClickUrlsTool } from "./tools/click-urls.js";
import { registerClientReportRequestsTools } from "./tools/client-report-requests.js";
import { registerMappingsTools } from "./tools/mappings.js";
import { fetchDirectSpendsData, getInmobiReportIds, checkInmobiReportStatus, getInmobiReports, createDirectSpend, updateDirectSpend, getAppsflyerReports, getKochavaReports, getAppsflyerInAppEventsRetargetReports, getAdopsReports, getAgencyConversionMetrics, getClickUrlHistories, getPossibleFinanceSingularReports, getUserInfos, searchUserInfos, getDirectSpendRequests, getHubspotTickets, getPrivacyHawkSingularReports, getKohoFinancialSingularReports, getTextnowAdjustReports, getClients, getCampaigns, getVendors, getJamppReports, getJamppReportsGeo, getDirectSpendJobStats, previewCampaign, createCampaign, getApps, getAdopsSpendCheckReports, getAgencyConversionRecords, getSmadexReportIds, checkSmadexReportStatus, getSmadexReports, getYouappiReports, getYouappiReportsGeo, getKayzenReports, getLiftoffReportIds, checkLiftoffReportStatus, getLiftoffReports, getSamsungReports, getBeeswaxReports, getRemergeReports, getRemergeReportsGeo, getClientReportSpendReportNames, getClientReportSpends, getPubmaticReports, getPubmaticReportsGeo, getAppsflyerCohortRevenues, getAppsflyerCohortRevenuesGeo } from "./api.js";

// Create server instance
const server = new McpServer({
  name: "feedmob-reporting",
  version: "0.0.35",
  capabilities: {
    tools: {},
    prompts: {},
  },
});

registerClickUrlPricesTool(server);
registerBideaseReportsTool(server);
registerCreativeReportsTools(server);
registerIronsourceAuraReportsTools(server);
registerDirectSpendRequestsTool(server);
registerClickUrlsTool(server);
registerClientReportRequestsTools(server);
registerMappingsTools(server);

// Tool Definition for Creating Direct Spend
server.tool(
  "create_direct_spend",
  "Create a new direct spend via POST /ai/api/direct_spends. Requires click_url_id, spend_date, net_spend and gross_spend. Campaign, vendor and paid_action are derived from the Click URL. Creates new records only; use update_direct_spend with a NetSpend ID or click_url_id + spend_date to change an existing record.",
  {
    click_url_id: z.number().int().positive().describe("Click URL ID"),
    spend_date: z.string().date().describe("Spend date in YYYY-MM-DD format, on or after the Click URL creation date (validated by the API)"),
    net_spend: z.union([z.number().finite().nonnegative(), z.string().trim().regex(/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/).refine((value) => Number.isFinite(Number(value)), "Amount must be finite")]).describe("Required finite net spend >= 0; numeric strings accepted"),
    gross_spend: z.union([z.number().finite().nonnegative(), z.string().trim().regex(/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/).refine((value) => Number.isFinite(Number(value)), "Amount must be finite")]).describe("Required finite gross spend >= 0; numeric strings accepted"),
    impression: z.union([z.number().finite().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/).refine((value) => Number.isFinite(Number(value)), "Count must be finite")]).optional().describe("Impressions: integer >= 0; integer strings accepted; blanks and decimals rejected"),
    clicks_count: z.union([z.number().finite().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/).refine((value) => Number.isFinite(Number(value)), "Count must be finite")]).optional().describe("Clicks: integer >= 0; integer strings accepted; blanks and decimals rejected"),
    installs_count: z.union([z.number().finite().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/).refine((value) => Number.isFinite(Number(value)), "Count must be finite")]).optional().describe("Installs: integer >= 0; integer strings accepted; blanks and decimals rejected"),
    client_paid_action_count: z.union([z.number().finite().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/).refine((value) => Number.isFinite(Number(value)), "Count must be finite")]).optional().describe("Client paid actions: integer >= 0; integer strings accepted; blanks and decimals rejected"),
    partner_paid_action_count: z.union([z.number().finite().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/).refine((value) => Number.isFinite(Number(value)), "Count must be finite")]).optional().describe("Partner paid actions: integer >= 0; integer strings accepted; blanks and decimals rejected"),
    creative: z.string().optional().describe("Creative; blank values are ignored by the API"),
    audit_comment: z.string().optional().describe("Appended to the creation audit source description"),
    on_behalf_of_user_id: z.number().int().positive().optional().describe("Optional FeedMob user ID of the person requesting this change, used for audit attribution. Resolve from trusted session identity and a verified FeedMob user mapping. The authenticated API actor must have write permission and authorization to attribute changes to the requester. Omitting this field uses the API actor's default attribution. Preserve the requester ID on retries."),
  },
  async (params) => {
    try {
      const result = await createDirectSpend(params);
      const formattedData = JSON.stringify(result, null, 2);
      return {
        content: [{
          type: "text",
          text: `Direct spend created successfully:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while creating direct spend.";
      console.error("Error in create_direct_spend tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error creating direct spend: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Updating Direct Spend
server.tool(
  "update_direct_spend",
  "Update an existing direct spend using either a NetSpend ID (PATCH /ai/api/direct_spends/:id) or click_url_id + spend_date (PATCH /ai/api/direct_spends/by_click_url). Spend date and associations cannot be modified. Omitted fields are preserved; no record is created if not found. Gross spend cannot change in an invoiced month. Requires direct spend write permission.",
  {
    id: z.number().int().positive().optional().describe("Existing NetSpend ID; omit when using click_url_id + spend_date"),
    click_url_id: z.number().int().positive().optional().describe("Click URL ID used with spend_date to find the existing record; cannot be updated"),
    spend_date: z.string().date().optional().describe("Existing spend date in YYYY-MM-DD format; required with click_url_id for lookup only; cannot be updated or supplied with id"),
    net_spend: z.union([z.number().finite().nonnegative(), z.string().trim().min(1)]).optional().describe("Finite net spend >= 0; numeric strings accepted; cannot be blank"),
    gross_spend: z.union([z.number().finite().nonnegative(), z.string().trim().min(1)]).optional().describe("Finite gross spend >= 0; numeric strings accepted; cannot change in an invoiced month"),
    impression: z.union([z.number().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/)]).optional().describe("Impressions: integer >= 0; integer strings accepted"),
    clicks_count: z.union([z.number().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/)]).optional().describe("Clicks: integer >= 0; integer strings accepted"),
    installs_count: z.union([z.number().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/)]).optional().describe("Installs: integer >= 0; integer strings accepted"),
    client_paid_action_count: z.union([z.number().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/)]).optional().describe("Client paid actions: integer >= 0; integer strings accepted"),
    partner_paid_action_count: z.union([z.number().int().nonnegative(), z.string().trim().regex(/^[+]?\d+$/)]).optional().describe("Partner paid actions: integer >= 0; integer strings accepted"),
    creative: z.string().optional().describe("Creative; blank values are ignored by the API"),
    audit_comment: z.string().optional().describe("Appended to the update audit source description when fields change"),
    on_behalf_of_user_id: z.number().int().positive().optional().describe("Optional FeedMob user ID of the person requesting this change, used for audit attribution. Resolve from trusted session identity and a verified FeedMob user mapping. The authenticated API actor must have write permission and authorization to attribute changes to the requester. Omitting this field uses the API actor's default attribution. Preserve the requester ID on retries."),
  },
  async (params) => {
    try {
      const { id, click_url_id, spend_date, ...fields } = params;
      let target: number | { click_url_id: number; spend_date: string };
      if (id !== undefined) {
        if (click_url_id !== undefined || spend_date !== undefined) {
          throw new Error("Provide id alone or click_url_id + spend_date. Spend date and associations cannot be modified.");
        }
        target = id;
      } else {
        if (click_url_id === undefined || spend_date === undefined) {
          throw new Error("Provide id or both click_url_id and spend_date.");
        }
        target = { click_url_id, spend_date };
      }
      const result = await updateDirectSpend(target, fields);
      const formattedData = JSON.stringify(result, null, 2);
      return {
        content: [{
          type: "text",
          text: `Direct spend updated successfully:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while updating direct spend.";
      console.error("Error in update_direct_spend tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error updating direct spend: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Direct Spends
server.tool(
  "get_direct_spends",
  "Get direct spends data via FeedMob API. Can filter by click_url_ids and/or client_id. ⚠️ Use 'feedmob-reporting-skills' skill for spend comparison workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    click_url_ids: z.array(z.string()).optional().describe("Array of click URL IDs (optional)"),
    client_id: z.number().optional().describe("Client ID (optional)"),
  },
  async (params) => {
    try {
      const spendData = await fetchDirectSpendsData(
        params.start_date,
        params.end_date,
        params.click_url_ids,
        params.client_id
      );
      const formattedData = JSON.stringify(spendData, null, 2);

      let responseText = `Direct spends data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (spendData.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${spendData.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching direct spends data.";
      console.error("Error in get_direct_spends tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching direct spends data: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Agency Conversion Metrics
server.tool(
  "get_agency_conversion_metrics",
  "Get agency_conversion_records metrics for one or more click URL IDs. ⚠️ Use 'feedmob-reporting-skills' skill for conversion analysis workflows.",
  {
    click_url_ids: z.array(z.number()).describe("Array of click URL IDs"),
    date: z.string().optional().describe("Optional date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getAgencyConversionMetrics(params.click_url_ids, params.date);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Agency conversion metrics data:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching agency conversion metrics.";
      console.error("Error in get_agency_conversion_metrics tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching agency conversion metrics: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Click URL Histories
server.tool(
  "get_click_url_histories",
  "Get historical CPI/gross rates for click URL IDs. ⚠️ CRITICAL: Use 'feedmob-reporting-skills' skill - this data is required to calculate expected gross spend.",
  {
    click_url_ids: z.array(z.number()).describe("Array of click URL IDs"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getClickUrlHistories(params.click_url_ids, params.start_date, params.end_date);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Click URL histories data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching click URL histories.";
      console.error("Error in get_click_url_histories tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching click URL histories: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Inmobi Report IDs
server.tool(
  "get_inmobi_report_ids",
  "Get Inmobi report IDs for a date range. ⚠️ Use 'feedmob-reporting-skills' skill for complete InMobi workflow. Next: check_inmobi_report_status → get_inmobi_reports → get_direct_spends.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getInmobiReportIds(params.start_date, params.end_date);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Inmobi report IDs:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Inmobi report IDs.";
      console.error("Error in get_inmobi_report_ids tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Inmobi report IDs: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Checking Report Status
server.tool(
  "check_inmobi_report_status",
  "Check the status of an Inmobi report. ⚠️ Use 'feedmob-reporting-skills' skill for proper InMobi workflow sequence.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    report_id: z.string().describe("Report ID to check status for"),
  },
  async (params) => {
    try {
      const data = await checkInmobiReportStatus(params.start_date, params.end_date, params.report_id);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Inmobi report status:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while checking Inmobi report status.";
      console.error("Error in check_inmobi_report_status tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error checking Inmobi report status: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Reports
server.tool(
  "get_inmobi_reports",
  "Get Inmobi reports data. ⚠️ Use 'feedmob-reporting-skills' skill for complete analysis. Next: compare with get_direct_spends.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    skan_report_id: z.string().describe("SKAN report ID"),
    non_skan_report_id: z.string().describe("Non-SKAN report ID"),
  },
  async (params) => {
    try {
      const data = await getInmobiReports(
        params.start_date,
        params.end_date,
        params.skan_report_id,
        params.non_skan_report_id
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Inmobi reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Inmobi reports.";
      console.error("Error in get_inmobi_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Inmobi reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting AppsFlyer Reports
server.tool(
  "get_appsflyer_reports",
  "Get AppsFlyer reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    click_url_ids: z.array(z.string()).optional().describe("Array of click URL IDs (optional)"),
    af_app_ids: z.array(z.string()).optional().describe("Array of AppsFlyer app IDs (optional)"),
    client_ids: z.array(z.string()).optional().describe("Array of client IDs (optional)"),
    campaign_ids: z.array(z.string()).optional().describe("Array of campaign IDs (optional)"),
  },
  async (params) => {
    try {
      const data = await getAppsflyerReports(
        params.start_date,
        params.end_date,
        params.click_url_ids,
        params.af_app_ids,
        params.client_ids,
        params.campaign_ids
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `AppsFlyer reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AppsFlyer reports.";
      console.error("Error in get_appsflyer_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AppsFlyer reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Kochava Reports
server.tool(
  "get_kochava_reports",
  "Get Kochava agency and non-agency reports by date range. Optionally filter by FeedMob click URL IDs or client IDs; click URL IDs take precedence when both are supplied. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    click_url_ids: z.array(z.number()).optional().describe("Click URL IDs to filter by (optional; takes precedence over client_ids)"),
    client_ids: z.array(z.number()).optional().describe("Client IDs to filter by (optional)"),
  },
  async (params) => {
    try {
      const data = await getKochavaReports(
        params.start_date,
        params.end_date,
        params.click_url_ids,
        params.client_ids
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Kochava reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Kochava reports.";
      console.error("Error in get_kochava_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Kochava reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting AppsFlyer In-App Events Retarget Reports
server.tool(
  "get_appsflyer_in_app_events_retarget_reports",
  "Get AppsFlyer in-app events retarget reports by date range. Requires client_id. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    client_id: z.number().describe("Client ID (required)"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getAppsflyerInAppEventsRetargetReports(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `AppsFlyer in-app events retarget reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AppsFlyer in-app events retarget reports.";
      console.error("Error in get_appsflyer_in_app_events_retarget_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AppsFlyer in-app events retarget reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting AdOps Reports
server.tool(
  "get_adops_reports",
  "Get AdOps reports data via FeedMob API.",
  {
    month: z.string().describe("Month in YYYY-MM format"),
  },
  async (params) => {
    try {
      const data = await getAdopsReports(params.month);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `AdOps reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AdOps reports.";
      console.error("Error in get_adops_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AdOps reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Possible Finance Singular Reports
server.tool(
  "get_possible_finance_singular_reports",
  "Get Possible Finance Singular API reports. ⚠️ IMPORTANT: Use 'feedmob-reporting-skills' skill for structured workflows - this is part of a 5-step spend verification process.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getPossibleFinanceSingularReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Possible Finance Singular reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Possible Finance Singular reports.";
      console.error("Error in get_possible_finance_singular_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Possible Finance Singular reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting User Infos
server.tool(
  "get_user_infos",
  "Get all user_infos information via FeedMob API. Returns user information including: email, feedmob_user_id, feedmob_username, hubspot_user_id, hubspot_firstname, hubspot_lastname, github_name, github_username, slack_user_id, slack_username, slack_user_realname.",
  {},
  async () =>
  {
    try {
      const data = await getUserInfos();
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `User infos data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching user_infos.";
      console.error("Error in get_user_infos tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching user_infos: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Searching User Infos
server.tool(
  "search_user_infos",
  "Search user_infos by username via FeedMob API. Returns user information including: email, feedmob_user_id, feedmob_username, hubspot_user_id, hubspot_firstname, hubspot_lastname, github_name, github_username, slack_user_id, slack_username, slack_user_realname.",
  {
    username: z.string().describe("Username to search for"),
  },
  async (params) =>
  {
    try {
      const data = await searchUserInfos(params.username);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `User info search results for username '${params.username}':\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while searching user_infos.";
      console.error("Error in search_user_infos tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error searching user_infos: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Direct Spend Requests
server.tool(
  "get_direct_spend_requests",
  "Get direct spend requests via FeedMob API. At least one of the following parameters must be provided: feedmob_user_id, client_id, vendor_id, or click_url_id.",
  {
    feedmob_user_id: z.number().optional().describe("FeedMob user ID"),
    client_id: z.number().optional().describe("Client ID"),
    vendor_id: z.number().optional().describe("Vendor ID"),
    click_url_id: z.number().optional().describe("Click URL ID"),
    start_date: z.string().optional().describe("Start date in YYYY-MM-DD format"),
  },
  async (params) =>
  {
    try {
      // Validate at least one parameter is provided
      if (params.feedmob_user_id === undefined &&
          params.client_id === undefined &&
          params.vendor_id === undefined &&
          params.click_url_id === undefined) {
        throw new Error("至少需要提供一个参数：feedmob_user_id, client_id, vendor_id 或 click_url_id");
      }

      const data = await getDirectSpendRequests(
        params.feedmob_user_id,
        params.client_id,
        params.vendor_id,
        params.click_url_id,
        params.start_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Direct spend requests data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching direct spend requests.";
      console.error("Error in get_direct_spend_requests tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching direct spend requests: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting HubSpot Tickets
server.tool(
  "get_hubspot_tickets",
  "Get HubSpot tickets via FeedMob API. Can filter by hubspot_user_id and/or createdate_start. At least one parameter must be provided.",
  {
    hubspot_user_id: z.number().optional().describe("HubSpot user ID"),
    createdate_start: z.string().optional().describe("Creation date start in YYYY-MM-DD format"),
  },
  async (params) =>
  {
    try {
      // Validate at least one parameter is provided
      if (params.hubspot_user_id === undefined && params.createdate_start === undefined) {
        throw new Error("至少需要提供一个参数：hubspot_user_id 或 createdate_start");
      }

      const data = await getHubspotTickets(
        params.hubspot_user_id,
        params.createdate_start
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `HubSpot tickets data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching HubSpot tickets.";
      console.error("Error in get_hubspot_tickets tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching HubSpot tickets: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Privacy Hawk Singular Reports
server.tool(
  "get_privacy_hawk_singular_reports",
  "Get Privacy Hawk Singular API reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getPrivacyHawkSingularReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Privacy Hawk Singular reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Privacy Hawk Singular reports.";
      console.error("Error in get_privacy_hawk_singular_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Privacy Hawk Singular reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Koho Financial Singular Reports
server.tool(
  "get_koho_financial_singular_reports",
  "Get Koho Financial Singular API reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getKohoFinancialSingularReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Koho Financial Singular reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Koho Financial Singular reports.";
      console.error("Error in get_koho_financial_singular_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Koho Financial Singular reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting TextNow Adjust Reports
server.tool(
  "get_textnow_adjust_reports",
  "Get TextNow Adjust reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getTextnowAdjustReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `TextNow Adjust reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching TextNow Adjust reports.";
      console.error("Error in get_textnow_adjust_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching TextNow Adjust reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Clients
server.tool(
  "get_clients",
  "Get clients information via FeedMob API. Can filter by client_name (optional), if search client = Uber means client_name = Uber Technologies.",
  {
    client_name: z.string().optional().describe("Client name to search for (optional)"),
  },
  async (params) => {
    try {
      const data = await getClients(params.client_name);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Clients data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching clients.";
      console.error("Error in get_clients tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching clients: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Campaigns
server.tool(
  "get_campaigns",
  "Get campaigns information via FeedMob API. Can filter by client_id (optional).",
  {
    client_id: z.number().optional().describe("Client ID to filter campaigns (optional)"),
  },
  async (params) => {
    try {
      const data = await getCampaigns(params.client_id);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Campaigns data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching campaigns.";
      console.error("Error in get_campaigns tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching campaigns: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Vendors
server.tool(
  "get_vendors",
  "Get vendors information via FeedMob API. Can filter by vendor_name (optional).",
  {
    vendor_name: z.string().optional().describe("Vendor name to search for (optional)"),
  },
  async (params) => {
    try {
      const data = await getVendors(params.vendor_name);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Vendors data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching vendors.";
      console.error("Error in get_vendors tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching vendors: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Jampp Reports
server.tool(
  "get_jampp_reports",
  "Get Jampp reports data via FeedMob API. Requires a client that has a Jampp campaign mapping. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    client_id: z.number().describe("Client ID. The client must have a Jampp campaign mapping."),
    start_date: z.string().describe("Start date in YYYY-MM-DD format (required)"),
    end_date: z.string().describe("End date in YYYY-MM-DD format (required)"),
  },
  async (params) => {
    try {
      const data = await getJamppReports(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Jampp reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Jampp reports.";
      console.error("Error in get_jampp_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Jampp reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Jampp Reports Geo
server.tool(
  "get_jampp_reports_geo",
  "Get Jampp geo-level reports data via FeedMob API. Returns country breakdown including impressions, clicks, installs, and spend. Requires a client that has a Jampp campaign mapping. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    client_id: z.number().describe("Client ID. The client must have a Jampp campaign mapping."),
    start_date: z.string().describe("Start date in YYYY-MM-DD format (required)"),
    end_date: z.string().describe("End date in YYYY-MM-DD format (required)"),
  },
  async (params) => {
    try {
      const data = await getJamppReportsGeo(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Jampp geo reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Jampp geo reports.";
      console.error("Error in get_jampp_reports_geo tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Jampp geo reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Direct Spend Job Stats
server.tool(
  "get_direct_spend_job_stats",
  "Get direct spend job stats via FeedMob API. At least one of the following parameters must be provided: client_id, vendor_id, or click_url_id.",
  {
    client_id: z.number().optional().describe("Client ID"),
    vendor_id: z.number().optional().describe("Vendor ID"),
    click_url_id: z.number().optional().describe("Click URL ID"),
  },
  async (params) => {
    try {
      // Validate at least one parameter is provided
      if (params.client_id === undefined &&
          params.vendor_id === undefined &&
          params.click_url_id === undefined) {
        throw new Error("至少需要提供一个参数：client_id, vendor_id 或 click_url_id");
      }

      const data = await getDirectSpendJobStats(
        params.client_id,
        params.vendor_id,
        params.click_url_id
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Direct spend job stats data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching direct spend job stats.";
      console.error("Error in get_direct_spend_job_stats tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching direct spend job stats: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Previewing Campaign
server.tool(
  "preview_campaign",
  "Preview a campaign before creation via FeedMob API. Returns campaign details including estimated click URLs and settings that will be created.",
  {
    campaign_name: z.string().describe("Campaign name"),
    app_info_id: z.number().describe("App info ID"),
    os: z.string().describe("Operating system: 'Android', 'iOS', or 'Universal'"),
    client_uuid: z.string().describe("Client UUID"),
  },
  async (params) => {
    try {
      const data = await previewCampaign(
        params.campaign_name,
        params.app_info_id,
        params.os,
        params.client_uuid
      );
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Campaign preview:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while previewing campaign.";
      console.error("Error in preview_campaign tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error previewing campaign: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Creating Campaign
server.tool(
  "create_campaign",
  "Create a new campaign via FeedMob API. This will generate click URLs and campaign structure based on the provided parameters.",
  {
    campaign_name: z.string().describe("Campaign name"),
    app_info_id: z.number().describe("App info ID"),
    os: z.string().describe("Operating system: 'Android', 'iOS', or 'Universal'"),
    client_id: z.number().describe("Client ID"),
    client_uuid: z.string().describe("Client UUID"),
    on_behalf_of_user_id: z.number().int().positive().optional().describe("Optional FeedMob user ID of the person requesting this change, used for audit attribution. Resolve from trusted session identity and a verified FeedMob user mapping. The authenticated API actor must have write permission and authorization to attribute changes to the requester. Omitting this field uses the API actor's default attribution. Preserve the requester ID on retries."),
  },
  async (params) => {
    try {
      const data = await createCampaign(
        params.campaign_name,
        params.app_info_id,
        params.os,
        params.client_id,
        params.client_uuid,
        params.on_behalf_of_user_id
      );
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Campaign created successfully:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while creating campaign.";
      console.error("Error in create_campaign tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error creating campaign: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Apps
server.tool(
  "get_apps",
  "Get apps information for a specific client via FeedMob API.",
  {
    client_id: z.number().describe("Client ID (required)"),
  },
  async (params) => {
    try {
      const data = await getApps(params.client_id);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Apps data:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching apps.";
      console.error("Error in get_apps tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching apps: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting AdOps Spend Check Reports
server.tool(
  "get_adops_spend_check_reports",
  "Get AdOps spend check reports for a specific month via FeedMob API. Can optionally filter by client_id.",
  {
    month: z.string().describe("Month in YYYY-MM format (required)"),
    client_id: z.number().optional().describe("Client ID (optional)"),
  },
  async (params) => {
    try {
      const data = await getAdopsSpendCheckReports(params.month, params.client_id);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `AdOps spend check reports data:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AdOps spend check reports.";
      console.error("Error in get_adops_spend_check_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AdOps spend check reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Agency Conversion Records
server.tool(
  "get_agency_conversion_records",
  "Get agency_conversion_records data via FeedMob API. Can filter by client_id and/or click_url_ids array. ⚠️ Use 'feedmob-reporting-skills' skill for conversion analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    client_id: z.number().optional().describe("Client ID (optional)"),
    click_url_ids: z.array(z.number()).optional().describe("Array of click URL IDs (optional)"),
  },
  async (params) => {
    try {
      const data = await getAgencyConversionRecords(
        params.start_date,
        params.end_date,
        params.client_id,
        params.click_url_ids
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Agency conversion records data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching agency conversion records.";
      console.error("Error in get_agency_conversion_records tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching agency conversion records: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Smadex Report IDs
server.tool(
  "get_smadex_report_ids",
  "Get Smadex report IDs for a date range. ⚠️ Use 'feedmob-reporting-skills' skill for complete Smadex workflow. Next: check_smadex_report_status → get_smadex_reports → get_direct_spends.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getSmadexReportIds(params.start_date, params.end_date);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Smadex report IDs:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Smadex report IDs.";
      console.error("Error in get_smadex_report_ids tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Smadex report IDs: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Checking Smadex Report Status
server.tool(
  "check_smadex_report_status",
  "Check the status of a Smadex report. ⚠️ Use 'feedmob-reporting-skills' skill for proper Smadex workflow sequence.",
  {
    report_id: z.string().describe("Report ID to check status for"),
  },
  async (params) => {
    try {
      const data = await checkSmadexReportStatus(params.report_id);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Smadex report status:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while checking Smadex report status.";
      console.error("Error in check_smadex_report_status tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error checking Smadex report status: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Smadex Reports
server.tool(
  "get_smadex_reports",
  "Get Smadex reports data. ⚠️ Use 'feedmob-reporting-skills' skill for complete analysis. Next: compare with get_direct_spends.",
  {
    report_id: z.string().describe("Report ID"),
  },
  async (params) => {
    try {
      const data = await getSmadexReports(params.report_id);
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Smadex reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Smadex reports.";
      console.error("Error in get_smadex_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Smadex reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting YouAppi Reports
server.tool(
  "get_youappi_reports",
  "Get YouAppi reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getYouappiReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `YouAppi reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching YouAppi reports.";
      console.error("Error in get_youappi_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching YouAppi reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting YouAppi Reports Geo
server.tool(
  "get_youappi_reports_geo",
  "Get YouAppi geo-level reports data via FeedMob API. Returns country breakdown including impressions, clicks, and spend.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getYouappiReportsGeo(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `YouAppi geo reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching YouAppi geo reports.";
      console.error("Error in get_youappi_reports_geo tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching YouAppi geo reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Kayzen Reports
server.tool(
  "get_kayzen_reports",
  "Get Kayzen reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getKayzenReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Kayzen reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Kayzen reports.";
      console.error("Error in get_kayzen_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Kayzen reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Liftoff Report IDs
server.tool(
  "get_liftoff_report_ids",
  "Get Liftoff report IDs for a date range. ⚠️ Use 'feedmob-reporting-skills' skill for complete Liftoff workflow. Next: check_liftoff_report_status → get_liftoff_reports → get_direct_spends.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getLiftoffReportIds(params.start_date, params.end_date);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Liftoff report IDs:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Liftoff report IDs.";
      console.error("Error in get_liftoff_report_ids tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Liftoff report IDs: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Checking Liftoff Report Status
server.tool(
  "check_liftoff_report_status",
  "Check the status of Liftoff reports. ⚠️ Use 'feedmob-reporting-skills' skill for proper Liftoff workflow sequence.",
  {
    possible_finance_report_id: z.string().describe("Possible Finance report ID"),
    stash_report_id: z.string().describe("Stash report ID"),
  },
  async (params) => {
    try {
      const data = await checkLiftoffReportStatus(params.possible_finance_report_id, params.stash_report_id);
      const formattedData = JSON.stringify(data, null, 2);
      return {
        content: [{
          type: "text",
          text: `Liftoff report status:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while checking Liftoff report status.";
      console.error("Error in check_liftoff_report_status tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error checking Liftoff report status: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Liftoff Reports
server.tool(
  "get_liftoff_reports",
  "Get Liftoff reports data. ⚠️ Use 'feedmob-reporting-skills' skill for complete analysis. Next: compare with get_direct_spends.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    possible_finance_report_id: z.string().describe("Possible Finance report ID"),
    stash_report_id: z.string().describe("Stash report ID"),
  },
  async (params) => {
    try {
      const data = await getLiftoffReports(
        params.start_date,
        params.end_date,
        params.possible_finance_report_id,
        params.stash_report_id
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Liftoff reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Liftoff reports.";
      console.error("Error in get_liftoff_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Liftoff reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Samsung Reports
server.tool(
  "get_samsung_reports",
  "Get Samsung reports data via FeedMob API. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getSamsungReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Samsung reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Samsung reports.";
      console.error("Error in get_samsung_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Samsung reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Beeswax Reports
server.tool(
  "get_beeswax_reports",
  "Get Beeswax spend reports by date range and compare API spend against FeedMob direct net spend. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getBeeswaxReports(
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Beeswax reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Beeswax reports.";
      console.error("Error in get_beeswax_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Beeswax reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Remerge Reports
server.tool(
  "get_remerge_reports",
  "Get Remerge spend reports by date range, including partner net spend and mapped FeedMob click URL metadata when available. Requires client_id. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    client_id: z.number().describe("Client ID (required)"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getRemergeReports(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Remerge reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Remerge reports.";
      console.error("Error in get_remerge_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Remerge reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Remerge Geo Reports
server.tool(
  "get_remerge_reports_geo",
  "Get country-level Remerge spend reports by date range. Requires client_id. ⚠️ Use 'feedmob-reporting-skills' skill for cross-platform analysis workflows.",
  {
    client_id: z.number().describe("Client ID (required)"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getRemergeReportsGeo(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Remerge geo reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Remerge geo reports.";
      console.error("Error in get_remerge_reports_geo tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Remerge geo reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Client Report Spend Report Names
server.tool(
  "get_client_report_spend_report_names",
  "Get available report names for client report spends via FeedMob API. Returns a list of report names that can be used with get_client_report_spends.",
  {},
  async () => {
    try {
      const data = await getClientReportSpendReportNames();
      const formattedData = JSON.stringify(data, null, 2);

      return {
        content: [{
          type: "text",
          text: `Client report spend report names:\n\`\`\`json\n${formattedData}\n\`\`\``,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching client report spend report names.";
      console.error("Error in get_client_report_spend_report_names tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching client report spend report names: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Getting Client Report Spends
server.tool(
  "get_client_report_spends",
  "Get client report spends data via FeedMob API. Returns spend data aggregated by click URL with raw log rows from attribution reports.",
  {
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
    report_name: z.string().describe("Report name to filter by (use get_client_report_spend_report_names to see available names)"),
  },
  async (params) => {
    try {
      const data = await getClientReportSpends(
        params.start_date,
        params.end_date,
        params.report_name
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Client report spends data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching client report spends.";
      console.error("Error in get_client_report_spends tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching client report spends: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Pubmatic Reports
server.tool(
  "get_pubmatic_reports",
  "Get Pubmatic reports data via FeedMob API.",
  {
    client_id: z.number().describe("Client ID"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getPubmaticReports(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Pubmatic reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Pubmatic reports.";
      console.error("Error in get_pubmatic_reports tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Pubmatic reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for Pubmatic Geo Reports
server.tool(
  "get_pubmatic_reports_geo",
  "Get Pubmatic geo reports data via FeedMob API.",
  {
    client_id: z.number().describe("Client ID"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getPubmaticReportsGeo(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `Pubmatic geo reports data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching Pubmatic geo reports.";
      console.error("Error in get_pubmatic_reports_geo tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching Pubmatic geo reports: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for AppsFlyer Cohort Revenues
server.tool(
  "get_appsflyer_cohort_revenues",
  "Get AppsFlyer cohort revenue data via FeedMob API.",
  {
    client_id: z.number().describe("Client ID"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getAppsflyerCohortRevenues(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `AppsFlyer cohort revenues data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AppsFlyer cohort revenues.";
      console.error("Error in get_appsflyer_cohort_revenues tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AppsFlyer cohort revenues: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Tool Definition for AppsFlyer Cohort Revenues Geo
server.tool(
  "get_appsflyer_cohort_revenues_geo",
  "Get AppsFlyer cohort revenue geo data via FeedMob API.",
  {
    client_id: z.number().describe("Client ID"),
    start_date: z.string().describe("Start date in YYYY-MM-DD format"),
    end_date: z.string().describe("End date in YYYY-MM-DD format"),
  },
  async (params) => {
    try {
      const data = await getAppsflyerCohortRevenuesGeo(
        params.client_id,
        params.start_date,
        params.end_date
      );
      const formattedData = JSON.stringify(data, null, 2);

      let responseText = `AppsFlyer cohort revenues geo data:\n\`\`\`json\n${formattedData}\n\`\`\``;

      if (data.csv_file_path) {
        responseText += `\n\nCSV file saved to: ${data.csv_file_path}`;
      }

      return {
        content: [{
          type: "text",
          text: responseText,
        }],
      };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred while fetching AppsFlyer cohort revenues geo.";
      console.error("Error in get_appsflyer_cohort_revenues_geo tool:", errorMessage);
      return {
        content: [{ type: "text", text: `Error fetching AppsFlyer cohort revenues geo: ${errorMessage}` }],
        isError: true,
      };
    }
  }
);

// Prompt Definition
server.prompt(
  "get_inmobi_reports",
  {},
  () => {
    return {
      messages: [{
        role: "user",
        content: {
          type: "text",
          text: "next step should check direct spend from feedmob",
        }
      }],
    };
  }
);

// Run the Server
async function main() {
  const transport = new StdioServerTransport();
  try {
    await server.connect(transport);
    console.error("FeedMob Spend MCP Server running on stdio...");
  } catch (error) {
    console.error("Failed to start FeedMob Spend MCP Server:", error);
    process.exit(1);
  }
}

main();
