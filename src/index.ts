import dotenv from "dotenv";
dotenv.config();

import { AIService } from "./core/ai-service";
import { ExecutionEngine } from "./core/execution-engine";
import { ReportGenerator } from "./core/report-generator";
import { PluginManager } from "./plugins/plugin-manager";
import { Logger } from "./utils/logger";
import { AppConfig } from "./types/config";
import { TestStep } from "./types/test-step";
import { ExecutionReport } from "./types/execution-result";
import { AutomationPlugin } from "./plugins/hooks";

/**
 * High-level runner that ties together the AI service, execution engine,
 * and report generator.
 *
 * Usage:
 * ```ts
 * const runner = new AutomationRunner();
 * const report = await runner.run('Go to https://example.com …');
 * ```
 */
export class AutomationRunner {
  private aiService: AIService;
  private executionEngine: ExecutionEngine;
  private reportGenerator: ReportGenerator;
  private pluginManager: PluginManager;
  private logger: Logger;
  private config: AppConfig;

  constructor(config?: Partial<AppConfig>) {
    this.config = AutomationRunner.buildConfig(config);
    this.logger = new Logger(
      this.config.logging.outputDir,
      this.config.logging.level,
    );
    this.pluginManager = new PluginManager(this.logger);

    this.aiService = new AIService(
      this.config.ai.apiKey,
      this.config.ai.model,
      this.logger,
    );

    this.executionEngine = new ExecutionEngine(
      this.config,
      this.pluginManager,
      this.logger,
    );

    this.reportGenerator = new ReportGenerator(
      this.config.logging.outputDir,
      this.logger,
    );
  }

  /** Register a plugin that will receive lifecycle hooks. */
  registerPlugin(plugin: AutomationPlugin): void {
    this.pluginManager.register(plugin);
  }

  /**
   * Full pipeline: AI conversion → browser execution → report generation.
   */
  async run(plainEnglishTest: string): Promise<ExecutionReport> {
    this.logger.info("AutomationRunner.run() started");

    // 1. Convert natural language → structured steps
    const steps = await this.aiService.convertToSteps(plainEnglishTest);
    this.logger.info(`AI generated ${steps.length} step(s)`, {
      steps: steps.map((s) => s.action),
    });

    // 2. Execute
    const report = await this.executionEngine.execute(steps);

    // 3. Reports
    this.reportGenerator.generateJSON(report);
    this.reportGenerator.generateHTML(report);
    this.reportGenerator.printSummary(report);

    return report;
  }

  /**
   * Execute pre-built steps (skip AI conversion).
   * Useful when you already have structured JSON.
   */
  async runSteps(steps: TestStep[]): Promise<ExecutionReport> {
    this.logger.info(`AutomationRunner.runSteps() – ${steps.length} step(s)`);

    const report = await this.executionEngine.execute(steps);

    this.reportGenerator.generateJSON(report);
    this.reportGenerator.generateHTML(report);
    this.reportGenerator.printSummary(report);

    return report;
  }

  // ── Config builder ─────────────────────────────────────────────

  private static buildConfig(partial?: Partial<AppConfig>): AppConfig {
    return {
      ai: {
        provider: "anthropic",
        apiKey: process.env.ANTHROPIC_API_KEY || "",
        model: process.env.AI_MODEL || "claude-3-5-sonnet-20241022",
        maxTokens: 1024,
        temperature: 0,
        ...partial?.ai,
      },
      browser: {
        type: "chromium",
        headless: process.env.HEADLESS !== "false",
        timeout: Number(process.env.BROWSER_TIMEOUT) || 30000,
        viewport: { width: 1280, height: 720 },
        ...partial?.browser,
      },
      execution: {
        maxRetries: 1,
        screenshotOnFailure: true,
        parallelExecution: false,
        continueOnFailure: false,
        ...partial?.execution,
      },
      logging: {
        level: "info",
        outputDir: "./output",
        console: true,
        file: true,
        ...partial?.logging,
      },
    };
  }
}

// ── Re-exports ─────────────────────────────────────────────────
export { AIService } from "./core/ai-service";
export { BrowserAutomation } from "./core/browser-automation";
export { ExecutionEngine } from "./core/execution-engine";
export { ReportGenerator } from "./core/report-generator";
export { SelfHealingModule } from "./core/self-healing";
export { PluginManager } from "./plugins/plugin-manager";
export type { AutomationPlugin } from "./plugins/hooks";
export type { TestStep, ActionType } from "./types/test-step";
export type {
  ExecutionReport,
  StepResult,
  HealingDetails,
} from "./types/execution-result";
export type {
  AppConfig,
  AIConfig,
  BrowserConfig,
  ExecutionConfig,
  LoggingConfig,
} from "./types/config";
