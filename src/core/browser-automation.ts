import {
  Browser,
  BrowserContext,
  Page,
  chromium,
  firefox,
  webkit,
} from "playwright";
import { TestStep } from "../types/test-step";
import { StepResult } from "../types/execution-result";
import { BrowserConfig } from "../types/config";
import { Logger } from "../utils/logger";
import { SelfHealingModule } from "./self-healing";

/**
 * Thin wrapper around Playwright that knows how to execute each TestStep
 * and delegates element location to the SelfHealingModule.
 */
export class BrowserAutomation {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private logger: Logger;
  private selfHealing: SelfHealingModule;
  private config: BrowserConfig;

  constructor(config: BrowserConfig, logger?: Logger) {
    this.config = config;
    this.logger = logger || new Logger();
    this.selfHealing = new SelfHealingModule(this.logger);
  }

  // ── Lifecycle ──────────────────────────────────────────────────

  async initialize(): Promise<void> {
    this.logger.info(
      `Launching ${this.config.type} browser (headless=${this.config.headless})`,
    );

    const launcher = { chromium, firefox, webkit }[this.config.type];

    this.browser = await launcher.launch({
      headless: this.config.headless,
      slowMo: this.config.slowMo,
    });

    this.context = await this.browser.newContext({
      viewport: this.config.viewport,
    });

    this.page = await this.context.newPage();
    this.page.setDefaultTimeout(this.config.timeout);
  }

  async close(): Promise<void> {
    if (this.context) await this.context.close();
    if (this.browser) await this.browser.close();
    this.page = null;
    this.context = null;
    this.browser = null;
    this.logger.info("Browser closed");
  }

  getPage(): Page | null {
    return this.page;
  }

  async takeScreenshot(filePath: string): Promise<void> {
    if (this.page) {
      await this.page.screenshot({ path: filePath, fullPage: true });
      this.logger.debug(`Screenshot saved: ${filePath}`);
    }
  }

  // ── Step execution ─────────────────────────────────────────────

  async executeStep(step: TestStep): Promise<StepResult> {
    if (!this.page)
      throw new Error("Browser not initialised – call initialize() first");

    const start = Date.now();
    this.logger.info(`Executing step: ${step.action}`);

    try {
      switch (step.action) {
        case "navigate":
          return await this.execNavigate(step.url, start);

        case "click":
          return await this.execClick(step.text, step.selector, start);

        case "type":
          return await this.execType(
            step.selector,
            step.text,
            step.value,
            start,
          );

        case "assertTitleContains":
          return await this.execAssertTitle(step.value, start);

        case "assertTextVisible":
          return await this.execAssertTextVisible(step.text, start);

        case "wait":
          return await this.execWait(step.duration, step.selector, start);

        default:
          throw new Error(
            `Unsupported action: ${(step as { action: string }).action}`,
          );
      }
    } catch (error) {
      const duration = Date.now() - start;
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Step "${step.action}" failed: ${message}`);
      return {
        action: step.action,
        status: "failed",
        duration,
        healed: false,
        error: message,
      };
    }
  }

  // ── Private action handlers ────────────────────────────────────

  private async execNavigate(url: string, start: number): Promise<StepResult> {
    await this.page!.goto(url, { waitUntil: "domcontentloaded" });
    this.logger.debug(`Navigated to ${url}`);
    return {
      action: "navigate",
      status: "passed",
      duration: Date.now() - start,
      healed: false,
    };
  }

  private async execClick(
    text: string | undefined,
    selector: string | undefined,
    start: number,
  ): Promise<StepResult> {
    const result = await this.selfHealing.findElementWithHealing(
      this.page!,
      text,
      selector,
    );
    await result.locator.click();
    this.logger.debug("Clicked element");
    return {
      action: "click",
      status: "passed",
      duration: Date.now() - start,
      healed: result.healed,
      healingDetails: result.healingDetails,
    };
  }

  private async execType(
    selector: string | undefined,
    text: string | undefined,
    value: string,
    start: number,
  ): Promise<StepResult> {
    const result = await this.selfHealing.findElementWithHealing(
      this.page!,
      text,
      selector,
    );
    await result.locator.fill(value);
    this.logger.debug(`Typed "${value}" into element`);
    return {
      action: "type",
      status: "passed",
      duration: Date.now() - start,
      healed: result.healed,
      healingDetails: result.healingDetails,
    };
  }

  private async execAssertTitle(
    expected: string,
    start: number,
  ): Promise<StepResult> {
    const title = await this.page!.title();
    if (!title.toLowerCase().includes(expected.toLowerCase())) {
      throw new Error(`Title "${title}" does not contain "${expected}"`);
    }
    this.logger.debug(`Title assertion passed – title contains "${expected}"`);
    return {
      action: "assertTitleContains",
      status: "passed",
      duration: Date.now() - start,
      healed: false,
    };
  }

  private async execAssertTextVisible(
    text: string,
    start: number,
  ): Promise<StepResult> {
    const locator = this.page!.getByText(text, { exact: false });
    await locator.first().waitFor({ state: "visible", timeout: 5000 });
    this.logger.debug(`Text visible assertion passed: "${text}"`);
    return {
      action: "assertTextVisible",
      status: "passed",
      duration: Date.now() - start,
      healed: false,
    };
  }

  private async execWait(
    duration: number | undefined,
    selector: string | undefined,
    start: number,
  ): Promise<StepResult> {
    if (selector) {
      await this.page!.locator(selector).waitFor({
        timeout: this.config.timeout,
      });
      this.logger.debug(`Waited for selector: ${selector}`);
    } else {
      await this.page!.waitForTimeout(duration || 1000);
      this.logger.debug(`Waited ${duration ?? 1000}ms`);
    }
    return {
      action: "wait",
      status: "passed",
      duration: Date.now() - start,
      healed: false,
    };
  }
}
