/**
 * Advanced example – demonstrates:
 *   • Running pre-built steps (no AI call)
 *   • Plugin hooks (before/after step)
 *   • Self-healing in action
 *   • Retry classification
 *
 * Run:  npx ts-node examples/advanced-example.ts
 */
import { AutomationRunner, AutomationPlugin, TestStep } from "../src";

// ── Custom plugin: logs every step to the console ────────────────
const consolePlugin: AutomationPlugin = {
  name: "console-logger",

  beforeStep: async (step) => {
    console.log(`  ▶ [plugin] About to execute: ${step.action}`);
  },

  afterStep: async (step, result) => {
    const icon = result.status === "passed" ? "✅" : "❌";
    const heal = result.healed ? " (self-healed)" : "";
    console.log(
      `  ${icon} [plugin] ${step.action} → ${result.status}${heal} (${result.duration}ms)`,
    );
  },

  onHealing: async (_step, original, fallback) => {
    console.log(`  🩹 [plugin] Healing: "${original}" → "${fallback}"`);
  },

  onError: async (step, error) => {
    console.log(`  ⚠️  [plugin] Error in ${step.action}: ${error.message}`);
  },
};

async function main() {
  const runner = new AutomationRunner({
    browser: {
      type: "chromium",
      headless: true,
      timeout: 30000,
      viewport: { width: 1280, height: 720 },
    },
    execution: {
      maxRetries: 1,
      screenshotOnFailure: true,
      parallelExecution: false,
      continueOnFailure: true, // keep going after a failure
    },
    logging: {
      level: "debug",
      outputDir: "./output",
      console: true,
      file: true,
    },
  });

  // Register the custom plugin
  runner.registerPlugin(consolePlugin);

  // Pre-built steps – no AI call needed
  const steps: TestStep[] = [
    { action: "navigate", url: "https://example.com" },
    { action: "assertTextVisible", text: "Example Domain" },
    { action: "click", text: "Learn more" },
    { action: "assertTitleContains", value: "Example Domains" },
  ];

  try {
    const report = await runner.runSteps(steps);
    console.log("\nFinal status:", report.status);
    console.log(
      "Steps:",
      report.steps.map((s) => `${s.action}:${s.status}`).join(", "),
    );
    process.exit(report.status === "passed" ? 0 : 1);
  } catch (error) {
    console.error("Runner failed:", error);
    process.exit(1);
  }
}

main();
