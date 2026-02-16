/**
 * AI provider configuration.
 */
export interface AIConfig {
  provider: "anthropic" | "openai";
  apiKey: string;
  model: string;
  maxTokens: number;
  temperature: number;
}

/**
 * Browser automation configuration.
 */
export interface BrowserConfig {
  type: "chromium" | "firefox" | "webkit";
  headless: boolean;
  timeout: number;
  viewport: {
    width: number;
    height: number;
  };
  slowMo?: number;
}

/**
 * Execution behaviour configuration.
 */
export interface ExecutionConfig {
  maxRetries: number;
  screenshotOnFailure: boolean;
  parallelExecution: boolean;
  continueOnFailure: boolean;
}

/**
 * Logging configuration.
 */
export interface LoggingConfig {
  level: "debug" | "info" | "warn" | "error";
  outputDir: string;
  console: boolean;
  file: boolean;
}

/**
 * Top-level application configuration.
 */
export interface AppConfig {
  ai: AIConfig;
  browser: BrowserConfig;
  execution: ExecutionConfig;
  logging: LoggingConfig;
}
