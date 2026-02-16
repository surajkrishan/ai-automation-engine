# AI-Assisted Browser Automation Engine

A lightweight, TypeScript-based browser automation engine that converts **plain-English test descriptions** into executable browser steps using an LLM, runs them with Playwright, and **self-heals** when element locators fail.

---

## Features

| Feature                  | Description                                                                 |
| ------------------------ | --------------------------------------------------------------------------- |
| **AI-Powered**           | Converts natural language → structured JSON steps via Anthropic Claude      |
| **Self-Healing**         | 4-level fallback chain (text → role → CSS → XPath) with single-retry policy |
| **Playwright**           | Cross-browser support (Chromium / Firefox / WebKit)                         |
| **Plugin Hooks**         | `beforeStep`, `afterStep`, `onError`, `onHealing` extensibility             |
| **Retry Classification** | Heuristic tagging of failures as _flaky_ vs _real_                          |
| **Reports**              | JSON + HTML execution reports with healing details                          |

---

## Quick Start

### Prerequisites

- **Node.js 18+**
- An **Anthropic API key** (or skip AI by using `runSteps()` with pre-built JSON)

### Install

```bash
cd ai-automation-engine
npm install
npx playwright install chromium   # download browser binary
```

### Configure

```bash
cp .env.example .env
# edit .env → set ANTHROPIC_API_KEY
```

### Run the advanced example (no API key needed)

```bash
npx ts-node examples/advanced-example.ts
```

This example uses pre-built steps so it works without an API key.

### Run the basic example (requires API key)

```bash
npx ts-node examples/basic-example.ts
```

Reports are written to `./output/`.

---

## Architecture

```
Plain-English ──► AIService ──► TestStep[] ──► ExecutionEngine ──► BrowserAutomation
                                                     │                    │
                                                PluginManager      SelfHealingModule
                                                     │
                                               ReportGenerator ──► JSON / HTML
```

### Core Modules

| Module                                                             | Responsibility                                                |
| ------------------------------------------------------------------ | ------------------------------------------------------------- |
| [`src/core/ai-service.ts`](src/core/ai-service.ts)                 | LLM integration – converts text to `TestStep[]`               |
| [`src/core/browser-automation.ts`](src/core/browser-automation.ts) | Playwright wrapper – executes individual steps                |
| [`src/core/self-healing.ts`](src/core/self-healing.ts)             | Fallback selector strategies when primary locator fails       |
| [`src/core/execution-engine.ts`](src/core/execution-engine.ts)     | Orchestrates run lifecycle, invokes plugins, captures results |
| [`src/core/report-generator.ts`](src/core/report-generator.ts)     | Produces JSON & HTML reports, prints console summary          |
| [`src/plugins/plugin-manager.ts`](src/plugins/plugin-manager.ts)   | Registers plugins and dispatches lifecycle hooks              |

### Type Definitions

| File                                                             | Contents                                          |
| ---------------------------------------------------------------- | ------------------------------------------------- |
| [`src/types/test-step.ts`](src/types/test-step.ts)               | `TestStep` union type and per-action interfaces   |
| [`src/types/execution-result.ts`](src/types/execution-result.ts) | `StepResult`, `ExecutionReport`, `HealingDetails` |
| [`src/types/config.ts`](src/types/config.ts)                     | `AppConfig` and sub-configs                       |

---

## Self-Healing Strategy

When a click or type action fails to locate its target element, the self-healing module tries **one** retry cycle through the following chain:

1. **Text match** – `page.getByText(text)`
2. **Role-based** – `page.getByRole(role, { name })` across common ARIA roles
3. **CSS fallback** – partial ID / class matching
4. **XPath** – `contains(text(), …)`, `@aria-label`, `@placeholder`

Each healing event is logged with:

- Original selector
- Fallback strategy used
- Whether it succeeded

Only **one retry** is performed per step to balance reliability with speed.

---

## Supported Actions

| Action                | Required Fields                  | Description                       |
| --------------------- | -------------------------------- | --------------------------------- |
| `navigate`            | `url`                            | Navigate to a URL                 |
| `click`               | `text` or `selector`             | Click an element                  |
| `type`                | `value` + (`text` or `selector`) | Fill an input field               |
| `assertTitleContains` | `value`                          | Assert page title contains string |
| `assertTextVisible`   | `text`                           | Assert text is visible on page    |
| `wait`                | `duration` or `selector`         | Wait for time or element          |

---

## Plugin System

Register plugins to hook into the execution lifecycle:

```typescript
import { AutomationRunner, AutomationPlugin } from "./src";

const myPlugin: AutomationPlugin = {
  name: "my-plugin",
  beforeStep: async (step, page) => {
    /* … */
  },
  afterStep: async (step, result, page) => {
    /* … */
  },
  onError: async (step, error, page) => {
    /* … */
  },
  onHealing: async (step, original, fallback) => {
    /* … */
  },
};

const runner = new AutomationRunner();
runner.registerPlugin(myPlugin);
```

Available hooks: `beforeExecution`, `afterExecution`, `beforeStep`, `afterStep`, `onError`, `onHealing`.

---

## Configuration

All settings can be passed programmatically or read from environment variables:

```typescript
const runner = new AutomationRunner({
  ai: { apiKey: "…", model: "claude-3-5-sonnet-20241022" },
  browser: {
    type: "chromium",
    headless: true,
    timeout: 30000,
    viewport: { width: 1280, height: 720 },
  },
  execution: {
    maxRetries: 1,
    screenshotOnFailure: true,
    continueOnFailure: false,
  },
  logging: { level: "info", outputDir: "./output", console: true, file: true },
});
```

| Env Variable        | Default                      | Description          |
| ------------------- | ---------------------------- | -------------------- |
| `ANTHROPIC_API_KEY` | –                            | Anthropic API key    |
| `AI_MODEL`          | `claude-3-5-sonnet-20241022` | Model to use         |
| `HEADLESS`          | `true`                       | Run browser headless |
| `BROWSER_TIMEOUT`   | `30000`                      | Default timeout (ms) |

---

## Project Structure

```
ai-automation-engine/
├── src/
│   ├── core/           # AI service, browser, self-healing, engine, reports
│   ├── types/          # TypeScript interfaces
│   ├── utils/          # Logger, validator
│   ├── plugins/        # Plugin manager & hook definitions
│   └── index.ts        # Public API & AutomationRunner
├── examples/
│   ├── basic-example.ts      # AI-powered end-to-end
│   └── advanced-example.ts   # Pre-built steps + plugin demo
├── .env.example
├── tsconfig.json
├── package.json
└── README.md
```

---

## Architecture Decisions

| Decision                      | Rationale                                                       |
| ----------------------------- | --------------------------------------------------------------- |
| **TypeScript (strict)**       | Type safety catches bugs at compile time; better IDE experience |
| **Playwright over Puppeteer** | Cross-browser, better auto-waiting, richer locator API          |
| **Single retry**              | Prevents infinite loops; keeps execution fast and logs clean    |
| **Sequential by default**     | Predictable ordering; easier to debug; parallel is opt-in       |
| **Text-first selectors**      | Most resilient to UI changes; human-readable                    |
| **Plugin system**             | Extensibility without touching core code                        |
| **Separate AI interface**     | Allows mocking for offline dev; swappable providers             |

---

## Trade-offs

| Trade-off                   | Chosen         | Alternative                                                         |
| --------------------------- | -------------- | ------------------------------------------------------------------- |
| Single retry vs multi-retry | Single         | Multi-retry could recover more failures but risks masking real bugs |
| Real AI vs mock             | Both supported | `runSteps()` bypasses AI entirely for deterministic testing         |
| New browser per run         | Yes            | Reusing contexts is faster but risks state leakage                  |
| Continue on failure         | Configurable   | Default is stop-on-fail for fast feedback                           |

---

## What I'd Improve Next

1. **Visual regression testing** – screenshot diffing between runs
2. **Parallel step execution** – for independent steps using `Promise.all`
3. **AI-powered healing** – send the page DOM to the LLM to find the right element
4. **Test recording** – capture user interactions and replay them
5. **Cloud execution** – distribute tests across remote browsers
6. **Persistent healing cache** – remember successful fallbacks for future runs
7. **OpenAI provider** – add a second AI adapter behind the same interface
8. **CI/CD integration** – GitHub Actions workflow with artifact upload

---

## License

MIT
