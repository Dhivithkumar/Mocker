import { BaseAIProvider } from "./providers/base-provider";
import { GeminiProvider } from "./providers/gemini";
import { GroqProvider } from "./providers/groq";

export class ProviderManager {
  private providers: Map<string, BaseAIProvider> = new Map();

  private initializeProviders() {
    if (this.providers.size > 0) return; // already initialized

    const geminiKey = process.env.SYSTEM_GEMINI_API_KEY;
    if (geminiKey) {
      this.providers.set("GEMINI", new GeminiProvider(geminiKey));
    }

    const groqKey = process.env.SYSTEM_GROQ_API_KEY;
    if (groqKey) {
      this.providers.set("GROQ", new GroqProvider(groqKey));
    }
  }

  /**
   * Get a specific provider or the default one.
   * Prioritize Gemini if no provider is specified, fallback to Groq.
   */
  getProvider(preferredName?: string): BaseAIProvider {
    this.initializeProviders();
    
    if (preferredName && this.providers.has(preferredName)) {
      return this.providers.get(preferredName)!;
    }

    // Default fallbacks
    if (this.providers.has("GEMINI")) return this.providers.get("GEMINI")!;
    if (this.providers.has("GROQ")) return this.providers.get("GROQ")!;

    throw new Error("No AI providers configured. Please check your .env file.");
  }

  /**
   * Execute a completion request with automatic failover to the next available provider
   * if the current one fails (e.g. rate limit, quota exceeded, 500 error).
   */
  async generateWithFailover(
    options: import("./providers/base-provider").AICompletionOptions,
    preferredName?: string
  ): Promise<import("./providers/base-provider").AICompletionResult> {
    this.initializeProviders();

    if (this.providers.size === 0) {
      throw new Error("No AI providers configured. Please check your .env file.");
    }

    // Determine the order of providers to try
    let order: BaseAIProvider[] = [];
    
    if (preferredName && this.providers.has(preferredName)) {
      order.push(this.providers.get(preferredName)!);
    }
    
    // Add the rest of the providers to the queue
    for (const provider of this.providers.values()) {
      if (!order.includes(provider)) {
        order.push(provider);
      }
    }

    let lastError: any;

    for (const provider of order) {
      try {
        console.log(`[AI] Attempting completion with provider: ${provider.name}`);
        const result = await provider.call(options);
        return result; // Success!
      } catch (error: any) {
        console.warn(`[AI] Provider ${provider.name} failed:`, error.message);
        lastError = error;
        // Continue to the next provider in the loop
      }
    }

    console.error("[AI] All available AI providers failed.");
    throw new Error(`AI Failover exhausted. Last error: ${lastError.message}`);
  }
}

export const aiManager = new ProviderManager();
