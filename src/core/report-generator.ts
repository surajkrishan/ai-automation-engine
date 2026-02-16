import fs from "fs";
import path from "path";
import { ExecutionReport } from "../types/execution-result";
import { Logger } from "../utils/logger";

/**
 * Generates JSON and HTML execution reports and prints a console summary.
 */
export class ReportGenerator {
  private logger: Logger;
  private outputDir: string;

  constructor(outputDir: string = "./reports", logger?: Logger) {
    this.outputDir = outputDir;
    this.logger = logger || new Logger();

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  }

  // ── JSON report ────────────────────────────────────────────────

  generateJSON(report: ExecutionReport, filename?: string): string {
    const name = filename || `report-${Date.now()}.json`;
    const filePath = path.join(this.outputDir, name);
    fs.writeFileSync(filePath, JSON.stringify(report, null, 2));
    this.logger.info(`JSON report saved: ${filePath}`);
    return filePath;
  }

  // ── HTML report ────────────────────────────────────────────────

  generateHTML(report: ExecutionReport, filename?: string): string {
    const name = filename || `report-${Date.now()}.html`;
    const filePath = path.join(this.outputDir, name);
    fs.writeFileSync(filePath, this.buildHTML(report));
    this.logger.info(`HTML report saved: ${filePath}`);
    return filePath;
  }

  // ── Console summary ────────────────────────────────────────────

  printSummary(report: ExecutionReport): void {
    const passed = report.steps.filter((s) => s.status === "passed").length;
    const failed = report.steps.filter((s) => s.status === "failed").length;
    const healed = report.steps.filter((s) => s.healed).length;

    console.log("\n" + "═".repeat(60));
    console.log("  TEST EXECUTION SUMMARY");
    console.log("═".repeat(60));
    console.log(`  Status      : ${report.status.toUpperCase()}`);
    console.log(`  Duration    : ${(report.duration / 1000).toFixed(2)}s`);
    console.log(`  Total Steps : ${report.steps.length}`);
    console.log(`  Passed      : ${passed}`);
    console.log(`  Failed      : ${failed}`);
    console.log(`  Self-Healed : ${healed}`);
    if (report.errors.length > 0) {
      console.log("  Errors:");
      report.errors.forEach((e) => console.log(`    • ${e}`));
    }
    console.log("═".repeat(60) + "\n");
  }

  // ── Private ────────────────────────────────────────────────────

  private buildHTML(report: ExecutionReport): string {
    const statusColor = report.status === "passed" ? "#4caf50" : "#f44336";
    const passed = report.steps.filter((s) => s.status === "passed").length;
    const failed = report.steps.filter((s) => s.status === "failed").length;
    const healed = report.steps.filter((s) => s.healed).length;

    const stepsHTML = report.steps
      .map(
        (step, i) => `
      <div class="step ${step.status}${step.healed ? " healed" : ""}">
        <div class="step-header">
          <span class="step-action">Step ${i + 1}: ${step.action}</span>
          ${step.healed ? '<span class="badge heal">SELF-HEALED</span>' : ""}
          <span class="badge ${step.status}">${step.status.toUpperCase()}</span>
        </div>
        <div class="step-meta">Duration: ${step.duration}ms</div>
        ${step.error ? `<div class="error-box">${this.escapeHtml(step.error)}</div>` : ""}
        ${
          step.healingDetails
            ? `<div class="heal-box">
                <strong>Healing:</strong> original=<code>${this.escapeHtml(step.healingDetails.originalSelector)}</code>
                → fallback=<code>${this.escapeHtml(step.healingDetails.fallbackUsed)}</code>
                (${step.healingDetails.strategy})
              </div>`
            : ""
        }
      </div>`,
      )
      .join("");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Test Execution Report</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:system-ui,-apple-system,sans-serif;background:#f0f2f5;color:#333;padding:24px}
  .container{max-width:960px;margin:0 auto;background:#fff;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.08);overflow:hidden}
  .header{padding:24px 32px;border-bottom:3px solid ${statusColor}}
  .header h1{font-size:22px;margin-bottom:8px}
  .header .status{display:inline-block;padding:4px 14px;border-radius:6px;color:#fff;background:${statusColor};font-weight:600;font-size:14px}
  .header .ts{color:#888;font-size:13px;margin-top:6px}
  .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:24px 32px}
  .card{background:#f9fafb;border-radius:8px;padding:16px;text-align:center}
  .card h3{font-size:12px;text-transform:uppercase;color:#888;margin-bottom:6px}
  .card .val{font-size:26px;font-weight:700}
  .steps{padding:0 32px 32px}
  .steps h2{margin-bottom:16px;font-size:18px}
  .step{background:#f9fafb;border-left:4px solid #ccc;border-radius:6px;padding:14px 18px;margin-bottom:12px}
  .step.passed{border-left-color:#4caf50}
  .step.failed{border-left-color:#f44336}
  .step.healed{background:#fff8e1;border-left-color:#ff9800}
  .step-header{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .step-action{font-weight:600;font-size:15px}
  .badge{padding:2px 10px;border-radius:4px;font-size:11px;font-weight:600;color:#fff}
  .badge.passed{background:#4caf50}
  .badge.failed{background:#f44336}
  .badge.heal{background:#ff9800}
  .step-meta{font-size:13px;color:#888;margin-top:6px}
  .error-box{background:#ffebee;color:#c62828;padding:10px 14px;border-radius:6px;margin-top:8px;font-size:13px}
  .heal-box{background:#fff3cd;padding:10px 14px;border-radius:6px;margin-top:8px;font-size:13px}
  code{background:#eee;padding:2px 6px;border-radius:3px;font-size:12px}
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>Test Execution Report</h1>
    <span class="status">${report.status.toUpperCase()}</span>
    <div class="ts">${new Date(report.timestamp).toLocaleString()}</div>
  </div>
  <div class="summary">
    <div class="card"><h3>Total</h3><div class="val">${report.steps.length}</div></div>
    <div class="card"><h3>Passed</h3><div class="val" style="color:#4caf50">${passed}</div></div>
    <div class="card"><h3>Failed</h3><div class="val" style="color:#f44336">${failed}</div></div>
    <div class="card"><h3>Healed</h3><div class="val" style="color:#ff9800">${healed}</div></div>
  </div>
  <div class="summary">
    <div class="card"><h3>Duration</h3><div class="val" style="font-size:20px">${(report.duration / 1000).toFixed(2)}s</div></div>
    <div class="card"><h3>Browser</h3><div class="val" style="font-size:16px">${report.metadata?.browser ?? "N/A"}</div></div>
    <div class="card"><h3>Viewport</h3><div class="val" style="font-size:14px">${report.metadata?.viewport.width}×${report.metadata?.viewport.height}</div></div>
    <div class="card"><h3>Errors</h3><div class="val" style="color:#f44336">${report.errors.length}</div></div>
  </div>
  <div class="steps">
    <h2>Steps</h2>
    ${stepsHTML}
  </div>
</div>
</body>
</html>`;
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}
