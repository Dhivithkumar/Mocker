export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
  responseFormat?: "json_object" | "text";
}

export interface AICompletionResult {
  text: string;
  tokensUsed?: number;
  model: string;
  provider: string;
}

export abstract class BaseAIProvider {
  abstract name: string;
  abstract call(options: AICompletionOptions): Promise<AICompletionResult>;
  abstract callStream(options: AICompletionOptions): AsyncGenerator<string>;
  abstract testConnectivity(): Promise<boolean>;
}
