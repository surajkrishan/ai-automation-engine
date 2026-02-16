/**
 * Supported automation action types.
 */
export type ActionType =
  | "navigate"
  | "click"
  | "type"
  | "assertTitleContains"
  | "assertTextVisible"
  | "wait";

export interface BaseTestStep {
  action: ActionType;
}

export interface NavigateStep extends BaseTestStep {
  action: "navigate";
  url: string;
}

export interface ClickStep extends BaseTestStep {
  action: "click";
  text?: string;
  selector?: string;
}

export interface TypeStep extends BaseTestStep {
  action: "type";
  selector?: string;
  text?: string;
  value: string;
}

export interface AssertTitleContainsStep extends BaseTestStep {
  action: "assertTitleContains";
  value: string;
}

export interface AssertTextVisibleStep extends BaseTestStep {
  action: "assertTextVisible";
  text: string;
}

export interface WaitStep extends BaseTestStep {
  action: "wait";
  duration?: number;
  selector?: string;
}

export type TestStep =
  | NavigateStep
  | ClickStep
  | TypeStep
  | AssertTitleContainsStep
  | AssertTextVisibleStep
  | WaitStep;
