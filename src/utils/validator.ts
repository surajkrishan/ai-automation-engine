import { TestStep } from "../types/test-step";

/**
 * Validates structured test step data coming from the AI service.
 */
export class Validator {
  /**
   * Validate and cast an array of raw objects into typed TestStep[].
   * Throws descriptive errors when required fields are missing.
   */
  static validateTestSteps(steps: unknown): TestStep[] {
    if (!Array.isArray(steps)) {
      throw new Error("Test steps must be an array");
    }

    if (steps.length === 0) {
      throw new Error("Test steps array cannot be empty");
    }

    return steps.map((step, index) => {
      if (!step || typeof step !== "object") {
        throw new Error(`Step ${index} is not a valid object`);
      }

      const s = step as Record<string, unknown>;

      if (!s.action || typeof s.action !== "string") {
        throw new Error(`Step ${index} missing required 'action' field`);
      }

      switch (s.action) {
        case "navigate":
          if (!s.url || typeof s.url !== "string") {
            throw new Error(`Navigate step ${index} missing 'url' field`);
          }
          if (!Validator.isValidUrl(s.url)) {
            throw new Error(`Navigate step ${index} has invalid URL: ${s.url}`);
          }
          break;

        case "click":
          if (!s.text && !s.selector) {
            throw new Error(
              `Click step ${index} missing 'text' or 'selector' field`,
            );
          }
          break;

        case "type":
          if (s.value === undefined || s.value === null) {
            throw new Error(`Type step ${index} missing 'value' field`);
          }
          break;

        case "assertTitleContains":
          if (!s.value || typeof s.value !== "string") {
            throw new Error(
              `AssertTitleContains step ${index} missing 'value' field`,
            );
          }
          break;

        case "assertTextVisible":
          if (!s.text || typeof s.text !== "string") {
            throw new Error(
              `AssertTextVisible step ${index} missing 'text' field`,
            );
          }
          break;

        case "wait":
          // Both duration and selector are optional; at least one should be present
          break;

        default:
          throw new Error(`Step ${index} has unsupported action: ${s.action}`);
      }

      return step as TestStep;
    });
  }

  /**
   * Check whether a string is a valid URL.
   */
  static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
}
