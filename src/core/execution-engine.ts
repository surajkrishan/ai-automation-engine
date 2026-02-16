import path from "path";
import { TestStep } from "../types/test-step";
import { ExecutionReport, StepResult } from "../types/execution-result";
import { AppConfig } from "../types/config";
import { BrowserAutomation } from "./browser-automation";
import { PluginManager } from "../plugins/plugin-manager";
import { Logger } from "../utils/logger";

/**
 * Orchestrates the full test-run lifecycle:
 *   1. Launch browser
 *   2. Execute steps sequentially (with plugin hooks)
 *   3. Capture results & screenshots
 *   4. Tear down browser
 *   5. Return ExecutionReport
 */
export class ExecutionEngine {
  private browserAutomation: BrowserAutomation;
  private pluginManager: PluginManager;
  private logger: Logger;
  private config: AppConfig;

  constructor(
    config: AppConfig,
    pluginManager?: PluginManager,
    logger?: Logger,
  ) {
    this.config = config;
    this.logger = logger || new Logger();
    this.pluginManager = pluginManager || new PluginManager(this.logger);
    this.browserAutomation = new BrowserAutomation(config.browser, this.logger);
  }

  /** Provide access to the plugin manager so callers can register plugins. */
  getPluginManager(): PluginManager {
    return this.pluginManager;
  }

  /**
   * Execute an ordered list of test steps and return a full report.
   */
  async execute(steps: TestStep[]): Promise<ExecutionReport> {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();
    const stepResults: StepResult[] = [];
    const errors: string[] = [];

    this.logger.info(`Starting execution – ${steps.length} step(s)`);

    // Notify plugins
    await this.pluginManager.beforeExecution(steps);

    try {
      await this.browserAutomation.initialize();

      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        this.logger.info(`Step ${i + 1}/${steps.length}: ${step.action}`);

        const page = this.browserAutomation.getPage();

        // beforeStep hook
        if (page) await this.pluginManager.beforeStep(step, page);

        try {
          const result = await this.browserAutomation.executeStep(step);
          stepResults.push(result);

          // afterStep hook
          if (page) await this.pluginManager.afterStep(step, result, page);

          if (result.status === "failed") {
            errors.push(`Step ${i + 1} (${step.action}): ${result.error}`);

            if (page) {
              await this.pluginManager.onError(
                step,
                new Error(result.error || "unknown"),
                page,
              );
            }

            // Screenshot on failure
            if (this.config.execution.screenshotOnFailure) {
              const ssPath = path.join(
                this.config.logging.outputDir,
                `error-step-${i + 1}-${Date.now()}.png`,
              );
              await this.browserAutomation.takeScreenshot(ssPath);
              result.screenshot = ssPath;
            }

            // Retry classification (optional feature)
            result.retryClassification = this.classifyFailure(result);

            if (!this.config.execution.continueOnFailure) {
              this.logger.warn(
                "Stopping execution – continueOnFailure is false",
              );
              break;
            }
          }

          if (result.healed && result.healingDetails) {
            await this.pluginManager.onHealing(
              step,
              result.healingDetails.originalSelector,
              result.healingDetails.fallbackUsed,
            );
          }
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          errors.push(`Step ${i + 1} (${step.action}): ${msg}`);

          stepResults.push({
            action: step.action,
            status: "failed",
            duration: 0,
            healed: false,
            error: msg,
          });

          if (page) {
            await this.pluginManager.onError(
              step,
              error instanceof Error ? error : new Error(msg),
              page,
            );
          }

          if (!this.config.execution.continueOnFailure) break;
        }
      }
    } finally {
      await this.browserAutomation.close();
    }

    const duration = Date.now() - startTime;
    const allPassed = stepResults.every((r) => r.status === "passed");

    const report: ExecutionReport = {
      status: allPassed ? "passed" : "failed",
      duration,
      timestamp,
      steps: stepResults,
      errors,
      metadata: {
        browser: this.config.browser.type,
        viewport: this.config.browser.viewport,
      },
    };

    // afterExecution hook
    await this.pluginManager.afterExecution(report);

    this.logger.info(`Execution finished: ${report.status} (${duration}ms)`);
    return report;
  }

  // ── Retry classification (optional feature) ────────────────────

  /**
   * Simple heuristic to classify a failure as flaky or real.
   *   - Timeout / network errors → likely flaky
   *   - Assertion / element-not-found → likely real
   */
  private classifyFailure(result: StepResult): "flaky" | "real" {
    const err = (result.error || "").toLowerCase();
    const flakyPatterns = [
      "timeout",
      "net::",
      "econnrefused",
      "econnreset",
      "navigation",
    ];
    if (flakyPatterns.some((p) => err.includes(p))) return "flaky";
    return "real";
  }
}
