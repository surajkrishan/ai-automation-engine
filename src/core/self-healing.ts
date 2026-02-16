import { Page, Locator } from "playwright";
import { Logger } from "../utils/logger";
import { HealingDetails } from "../types/execution-result";

export type SelectorStrategy = "text" | "role" | "css" | "xpath";

export interface HealingResult {
  locator: Locator;
  healed: boolean;
  healingDetails?: HealingDetails;
}

/**
 * Self-healing module that attempts multiple selector strategies
 * when the primary locator fails.
 *
 * Strategy chain (single retry):
 *   1. Text match  (getByText)
 *   2. Role-based  (getByRole)
 *   3. CSS fallback
 *   4. XPath with text content
 */
export class SelfHealingModule {
  private logger: Logger;

  constructor(logger?: Logger) {
    this.logger = logger || new Logger();
  }

  /**
   * Try to locate an element using the primary selector, then fall back
   * through the healing chain if it fails.  Only one retry cycle is performed.
   */
  async findElementWithHealing(
    page: Page,
    text?: string,
    selector?: string,
  ): Promise<HealingResult> {
    // ── Primary attempt ──────────────────────────────────────────
    if (text) {
      try {
        const locator = page.getByText(text, { exact: false });
        await locator.first().waitFor({ timeout: 5000 });
        this.logger.debug(`Found element using primary text: "${text}"`);
        return { locator: locator.first(), healed: false };
      } catch {
        this.logger.debug(`Primary text selector failed: "${text}"`);
      }
    }

    if (selector) {
      try {
        const locator = page.locator(selector);
        await locator.first().waitFor({ timeout: 5000 });
        this.logger.debug(`Found element using primary selector: ${selector}`);
        return { locator: locator.first(), healed: false };
      } catch {
        this.logger.debug(`Primary CSS selector failed: ${selector}`);
      }
    }

    // ── Healing chain ────────────────────────────────────────────
    const originalSelector = text || selector || "unknown";
    this.logger.info(`Starting self-healing for: "${originalSelector}"`);

    // Strategy 1 – role-based
    if (text) {
      const roleResult = await this.tryRoleSelector(page, text);
      if (roleResult) {
        const details: HealingDetails = {
          originalSelector,
          fallbackUsed: `role-based selector for "${text}"`,
          strategy: "role",
        };
        this.logger.info(
          "Healed via role-based selector",
          details as unknown as Record<string, unknown>,
        );
        return { locator: roleResult, healed: true, healingDetails: details };
      }
    }

    // Strategy 2 – CSS fallback
    if (selector) {
      const cssResult = await this.tryCssFallback(page, selector);
      if (cssResult) {
        const details: HealingDetails = {
          originalSelector,
          fallbackUsed: "CSS fallback pattern",
          strategy: "css",
        };
        this.logger.info(
          "Healed via CSS fallback",
          details as unknown as Record<string, unknown>,
        );
        return { locator: cssResult, healed: true, healingDetails: details };
      }
    }

    // Strategy 3 – XPath with text content
    if (text) {
      const xpathResult = await this.tryXPathWithText(page, text);
      if (xpathResult) {
        const details: HealingDetails = {
          originalSelector,
          fallbackUsed: `XPath with text "${text}"`,
          strategy: "xpath",
        };
        this.logger.info(
          "Healed via XPath",
          details as unknown as Record<string, unknown>,
        );
        return { locator: xpathResult, healed: true, healingDetails: details };
      }
    }

    throw new Error(
      `Self-healing failed – could not locate element: "${originalSelector}"`,
    );
  }

  // ── Private helpers ──────────────────────────────────────────

  private async tryRoleSelector(
    page: Page,
    text: string,
  ): Promise<Locator | null> {
    const roles: Array<
      | "button"
      | "link"
      | "textbox"
      | "heading"
      | "listitem"
      | "menuitem"
      | "tab"
      | "checkbox"
    > = [
      "button",
      "link",
      "textbox",
      "heading",
      "listitem",
      "menuitem",
      "tab",
      "checkbox",
    ];

    for (const role of roles) {
      try {
        const locator = page.getByRole(role, { name: new RegExp(text, "i") });
        await locator.first().waitFor({ timeout: 2000 });
        this.logger.debug(
          `Healed: found element via role="${role}" name~="${text}"`,
        );
        return locator.first();
      } catch {
        // try next role
      }
    }
    return null;
  }

  private async tryCssFallback(
    page: Page,
    selector: string,
  ): Promise<Locator | null> {
    const patterns: string[] = [];

    if (selector.startsWith("#")) {
      const id = selector.slice(1);
      patterns.push(`[id*="${id}"]`);
    } else if (selector.startsWith(".")) {
      const cls = selector.slice(1);
      patterns.push(`[class*="${cls}"]`);
    }

    // Generic: try the selector with a descendant wildcard
    patterns.push(`${selector} *`);

    for (const pattern of patterns) {
      try {
        const locator = page.locator(pattern);
        await locator.first().waitFor({ timeout: 2000 });
        this.logger.debug(
          `Healed: found element via CSS fallback "${pattern}"`,
        );
        return locator.first();
      } catch {
        // try next pattern
      }
    }
    return null;
  }

  private async tryXPathWithText(
    page: Page,
    text: string,
  ): Promise<Locator | null> {
    const escaped = text.replace(/"/g, '\\"');
    const xpaths = [
      `//*[contains(text(), "${escaped}")]`,
      `//*[contains(@value, "${escaped}")]`,
      `//*[contains(@placeholder, "${escaped}")]`,
      `//*[@aria-label="${escaped}"]`,
    ];

    for (const xpath of xpaths) {
      try {
        const locator = page.locator(xpath);
        await locator.first().waitFor({ timeout: 2000 });
        this.logger.debug(`Healed: found element via XPath "${xpath}"`);
        return locator.first();
      } catch {
        // try next xpath
      }
    }
    return null;
  }
}
