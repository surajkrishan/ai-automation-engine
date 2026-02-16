import Anthropic from "@anthropic-ai/sdk";
import { TestStep } from "../types/test-step";
import { Logger } from "../utils/logger";
import { Validator } from "../utils/validator";

const SYSTEM_PROMPT = `You are a test automation expert. Convert plain-English test descriptions into structured JSON steps.

Supported actions:
- navigate: { "action": "navigate", "url": "https://example.com" }
- click: { "action": "click", "text": "Button text" } or { "action": "click", "selector": "#id" }
- type: { "action": "type", "selector": "#input-id", "value": "text to type" } or { "action": "type", "text": "label text", "value": "text to type" }
- assertTitleContains: { "action": "assertTitleContains", "value": "expected title" }
- assertTextVisible: { "action": "assertTextVisible", "text": "expected text" }
- wait: { "action": "wait", "duration": 1000 } or { "action": "wait", "selector": "#element" }

Rules:
1. Return ONLY a valid JSON array of steps – no markdown fences, no explanations.
2. Use text-based selectors when possible (prefer "text" over "selector").
3. Be deterministic and precise.
4. Preserve exact URLs and text from the user's input.
5. Each step must have an "action" field.`;

/**
 * Converts plain-English test descriptions into structured TestStep[]
 * using the Anthropic Claude API.
 */
export class AIService {
  private client: Anthropic;
  private logger: Logger;
  private model: string;
  private maxTokens: number;

  constructor(
    apiKey: string,
    model: string = "claude-3-5-sonnet-20241022",
    logger?: Logger,
  ) {
    this.client = new Anthropic({ apiKey });
    this.model = model;
    this.maxTokens = 1024;
    this.logger = logger || new Logger();
  }

  /**
   * Send the plain-English description to the LLM and return validated steps.
   */
  async convertToSteps(plainEnglishTest: string): Promise<TestStep[]> {
    this.logger.info("Converting plain-English test to structured steps");

    try {
      const response = await this.client.messages.create({
        model: this.model,
        max_tokens: this.maxTokens,
        temperature: 0, // deterministic
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: plainEnglishTest }],
      });

      const content = response.content[0];
      if (content.type !== "text") {
        throw new Error("Unexpected response type from AI");
      }

      const jsonText = AIService.extractJSON(content.text);
      const parsed: unknown = JSON.parse(jsonText);
      const steps = Validator.validateTestSteps(parsed);

      this.logger.info(`Successfully converted to ${steps.length} steps`);
      return steps;
    } catch (error) {
      this.logger.error("Failed to convert test description", error);
      throw new Error(
        `AI conversion failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Extract a JSON array from potentially markdown-wrapped LLM output.
   */
  private static extractJSON(text: string): string {
    // Strip markdown code fences
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (fenceMatch) {
      return fenceMatch[1].trim();
    }

    // Find the outermost JSON array
    const arrayMatch = text.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      return arrayMatch[0];
    }

    return text.trim();
  }
}
