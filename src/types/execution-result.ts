/**
 * Details about a self-healing event that occurred during step execution.
 */
export interface HealingDetails {
  originalSelector: string;
  fallbackUsed: string;
  strategy: "text" | "role" | "css" | "xpath";
}

/**
 * Result of a single test step execution.
 */
export interface StepResult {
  action: string;
  status: "passed" | "failed";
  duration: number;
  healed: boolean;
  healingDetails?: HealingDetails;
  error?: string;
  screenshot?: string;
  retryClassification?: "flaky" | "real";
}

/**
 * Complete execution report for a test run.
 */
export interface ExecutionReport {
  status: "passed" | "failed";
  duration: number;
  timestamp: string;
  steps: StepResult[];
  errors: string[];
  metadata?: {
    browser: string;
    viewport: { width: number; height: number };
    url?: string;
  };
}
