/**
 * Basic example – uses the AI service to convert a plain-English test
 * description and then executes it against https://example.com.
 *
 * Run:  npx ts-node examples/basic-example.ts
 */
import { AutomationRunner } from "../src";

async function main() {
  const runner = new AutomationRunner({
    browser: {
      type: "chromium",
      headless: true,
      timeout: 30000,
      viewport: { width: 1280, height: 720 },
    },
    logging: {
      level: "info",
      outputDir: "./output",
      console: true,
      file: true,
    },
  });

  const testDescription = `
    Go to https://example.com
    Click the "Learn more" link
    Verify the page title contains "Example Domains"
  `;

  try {
    const report = await runner.run(testDescription);
    console.log("\nFinal status:", report.status);
    process.exit(report.status === "passed" ? 0 : 1);
  } catch (error) {
    console.error("Runner failed:", error);
    process.exit(1);
  }
}

main();
