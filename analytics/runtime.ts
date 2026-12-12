import { randomUUID } from "node:crypto";
import { deriveAlertCandidates, processAlertCycle } from "./alerts/engine";
import { collectOperations } from "./collectors/operations";
import { collectProductMetrics } from "./collectors/product";
import {
  collectSystemHealth,
  defaultCheckHttp,
  defaultGetBackupAgeHours,
  defaultGetDiskUsedPercent,
  defaultGetLoadRatio,
  defaultGetMemoryUsedPercent,
  defaultIsServiceActive
} from "./collectors/system";
import type { AnalyticsConfig } from "./config";
import { AnalyticsDatabase } from "./database";
import { buildAnalyticsPeriods, getReportDate, getScheduledReportEnd, reportTimezone } from "./periods";
import { renderOperationsReport } from "./reports/operations";
import { renderStatus } from "./reports/telegram";
import { evaluateRules } from "./rules/engine";
import { TelegramClient } from "./telegram/client";
import { TelegramCommandRouter } from "./telegram/commands";

type Runtime = {
  config: AnalyticsConfig;
  database: AnalyticsDatabase;
  telegram: TelegramClient;
};

function log(event: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), event, ...details }));
}

export function createRuntime(config: AnalyticsConfig): Runtime {
  const database = new AnalyticsDatabase(config.databaseUrl);
  return {
    config,
    database,
    telegram: new TelegramClient(config.telegramBotToken)
  };
}

async function collectBase(runtime: Runtime, reportAt: Date, timezone = runtime.config.timezone) {
  const { config, database } = runtime;
  const periods = buildAnalyticsPeriods(reportAt, timezone, config.baselineDays);
  const gatewayHealthUrl = config.aiGatewayHealthUrl
    || (config.aiGatewayUrl ? new URL("/health", config.aiGatewayUrl).toString() : undefined);
  const [metrics, health] = await Promise.all([
    collectProductMetrics(database.query, periods, config.minimumRetentionSample),
    collectSystemHealth({
      backendHealthUrl: config.backendHealthUrl,
      aiGatewayHealthUrl: gatewayHealthUrl,
      backupDirectory: config.backupDirectory,
      diskPath: config.diskPath,
      productionService: config.productionService,
      nginxService: config.nginxService,
      aiGatewayService: config.aiGatewayService,
      thresholds: config.systemThresholds
    }, {
      checkHttp: defaultCheckHttp,
      query: database.query,
      getBackupAgeHours: defaultGetBackupAgeHours,
      getDiskUsedPercent: defaultGetDiskUsedPercent,
      getMemoryUsedPercent: defaultGetMemoryUsedPercent,
      getLoadRatio: defaultGetLoadRatio,
      isServiceActive: defaultIsServiceActive,
      now: () => new Date()
    })
  ]);
  return { metrics, health };
}

export async function generateToday(runtime: Runtime, reportAt = new Date()) {
  const { current } = buildAnalyticsPeriods(reportAt, reportTimezone);
  const operations = await collectOperations(runtime.database.query, current);
  return renderOperationsReport(current, reportTimezone, operations);
}

async function sendToReportChats(runtime: Runtime, text: string) {
  for (const chatId of runtime.config.reportChatIds) {
    await runtime.telegram.sendMessage(chatId, text);
  }
}

export async function runDailyReport(runtime: Runtime, now = new Date()) {
  const startedAt = Date.now();
  const reportId = randomUUID();
  const reportAt = getScheduledReportEnd(now);
  const chatIds = runtime.config.reportChatIds.filter((chatId) => /^[1-9]\d*$/.test(chatId));
  if (chatIds.length === 0) throw new Error("TELEGRAM_PRIVATE_REPORT_CHAT_REQUIRED");
  log("daily_report_started", { reportId });
  const [messages, base] = await Promise.all([
    generateToday(runtime, reportAt),
    collectBase(runtime, reportAt, reportTimezone)
  ]);
  const rules = evaluateRules(base.metrics, base.health, runtime.config.ruleConfig);
  let delivery = "failed";
  try {
    for (const chatId of chatIds) {
      for (const message of messages) {
        await runtime.telegram.sendMessage(chatId, message, true);
      }
    }
    delivery = "sent";
  } finally {
    await runtime.database.saveSnapshot({
      reportDate: getReportDate(reportAt, reportTimezone),
      ...base,
      rules,
      ai: null,
      metadata: {
        reportId,
        trigger: "scheduled",
        telegramDelivery: delivery,
        aiAnalysis: "disabled",
        executionTimeMs: Date.now() - startedAt
      }
    });
  }
  log("daily_report_completed", {
    reportId,
    delivery,
    aiAnalysis: "disabled",
    executionTimeMs: Date.now() - startedAt
  });
}

export async function getStatus(runtime: Runtime) {
  const { health } = await collectBase(runtime, new Date());
  return renderStatus(health);
}

export async function runAlerts(runtime: Runtime, now = new Date()) {
  const { metrics, health } = await collectBase(runtime, now);
  const states = await runtime.database.getAlertStates();
  const cycle = processAlertCycle({
    candidates: deriveAlertCandidates(metrics, health),
    states,
    now,
    cooldownMinutes: runtime.config.alertCooldownMinutes
  });
  for (const message of cycle.messages) {
    await sendToReportChats(runtime, message);
  }
  await runtime.database.saveAlertStates(cycle.mutations);
  log("alert_check_completed", {
    activeAlerts: cycle.mutations.filter((item) => item.status === "open").length,
    messagesSent: cycle.messages.length
  });
}

export async function runBot(runtime: Runtime) {
  let offset: number | undefined;
  const router = new TelegramCommandRouter({
    allowedChatIds: new Set(runtime.config.allowedChatIds),
    sendMessage: (chatId, text, protectContent) => runtime.telegram.sendMessage(chatId, text, protectContent),
    generateToday: () => generateToday(runtime),
    getStatus: () => getStatus(runtime),
    now: () => Date.now()
  });
  log("telegram_bot_started");
  while (true) {
    try {
      const updates = await runtime.telegram.getUpdates(offset);
      for (const update of updates) {
        offset = Math.max(offset ?? 0, update.update_id + 1);
        try {
          await router.handle(update);
        } catch (error) {
          log("telegram_command_failed", {
            message: error instanceof Error ? error.message : "UNKNOWN"
          });
        }
      }
    } catch (error) {
      log("telegram_poll_failed", {
        message: error instanceof Error ? error.message : "UNKNOWN"
      });
      await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  }
}
