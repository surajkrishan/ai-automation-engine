import { Page } from "playwright";
import { TestStep } from "../types/test-step";
import { StepResult, ExecutionReport } from "../types/execution-result";

/**
 * Plugin interface – implement any subset of these hooks.
 */
export interface AutomationPlugin {
  name: string;

  /** Fires before the entire test run starts. */
  beforeExecution?: (steps: TestStep[]) => Promise<void> | void;

  /** Fires after the entire test run completes. */
  afterExecution?: (report: ExecutionReport) => Promise<void> | void;

  /** Fires before each individual step. */
  beforeStep?: (step: TestStep, page: Page) => Promise<void> | void;

  /** Fires after each individual step. */
  afterStep?: (
    step: TestStep,
    result: StepResult,
    page: Page,
  ) => Promise<void> | void;

  /** Fires when an error occurs during step execution. */
  onError?: (step: TestStep, error: Error, page: Page) => Promise<void> | void;

  /** Fires when self-healing is triggered. */
  onHealing?: (
    step: TestStep,
    originalSelector: string,
    fallbackUsed: string,
  ) => Promise<void> | void;
}
