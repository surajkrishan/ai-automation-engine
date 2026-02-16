import { Page } from "playwright";
import { TestStep } from "../types/test-step";
import { StepResult, ExecutionReport } from "../types/execution-result";
import { AutomationPlugin } from "./hooks";
import { Logger } from "../utils/logger";

/**
 * Manages registered plugins and dispatches lifecycle hooks.
 */
export class PluginManager {
  private plugins: AutomationPlugin[] = [];
  private logger: Logger;

  constructor(logger?: Logger) {
    this.logger = logger || new Logger();
  }

  /** Register a plugin. */
  register(plugin: AutomationPlugin): void {
    this.plugins.push(plugin);
    this.logger.info(`Plugin registered: ${plugin.name}`);
  }

  /** Remove a plugin by name. */
  unregister(name: string): void {
    this.plugins = this.plugins.filter((p) => p.name !== name);
  }

  // ── Hook dispatchers ──────────────────────────────────────────

  async beforeExecution(steps: TestStep[]): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.beforeExecution) {
        try {
          await plugin.beforeExecution(steps);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} beforeExecution error`, err);
        }
      }
    }
  }

  async afterExecution(report: ExecutionReport): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.afterExecution) {
        try {
          await plugin.afterExecution(report);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} afterExecution error`, err);
        }
      }
    }
  }

  async beforeStep(step: TestStep, page: Page): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.beforeStep) {
        try {
          await plugin.beforeStep(step, page);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} beforeStep error`, err);
        }
      }
    }
  }

  async afterStep(
    step: TestStep,
    result: StepResult,
    page: Page,
  ): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.afterStep) {
        try {
          await plugin.afterStep(step, result, page);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} afterStep error`, err);
        }
      }
    }
  }

  async onError(step: TestStep, error: Error, page: Page): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.onError) {
        try {
          await plugin.onError(step, error, page);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} onError error`, err);
        }
      }
    }
  }

  async onHealing(
    step: TestStep,
    originalSelector: string,
    fallbackUsed: string,
  ): Promise<void> {
    for (const plugin of this.plugins) {
      if (plugin.onHealing) {
        try {
          await plugin.onHealing(step, originalSelector, fallbackUsed);
        } catch (err) {
          this.logger.error(`Plugin ${plugin.name} onHealing error`, err);
        }
      }
    }
  }
}
