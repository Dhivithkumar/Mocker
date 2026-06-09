import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class GroqProvider extends BaseAIProvider {
  name = "GROQ";
  private apiKey: string;
  private model = "llama3-8b-8192";

  constructor(apiKey: string) {
    super();
    this.apiKey = apiKey;
  }

  async call(options: AICompletionOptions): Promise<AICompletionResult> {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: options.messages,
        max_tokens: options.maxTokens ?? 2000,
        temperature: options.temperature ?? 0.7,
        stream: false,
        response_format: options.responseFormat === "json_object" ? { type: "json_object" } : undefined,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(`Groq error ${res.status}: ${JSON.stringify(err)}`);
    }

    const data = await res.json();
    return {
      text: data.choices?.[0]?.message?.content ?? "",
      tokensUsed: data.usage?.total_tokens,
      model: this.model,
      provider: this.name,
    };
  }

  async *callStream(options: AICompletionOptions): AsyncGenerator<string> {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: options.messages,
        max_tokens: options.maxTokens ?? 2000,
        temperature: options.temperature ?? 0.7,
        stream: true,
      }),
    });

    if (!res.body) throw new Error("No stream body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      const lines = chunk.split("\n").filter((l) => l.startsWith("data: ") && !l.includes("[DONE]"));
      for (const line of lines) {
        try {
          const json = JSON.parse(line.slice(6));
          const token = json.choices?.[0]?.delta?.content;
          if (token) yield token;
        } catch {}
      }
    }
  }

  async testConnectivity(): Promise<boolean> {
    try {
      const res = await this.call({
        messages: [{ role: "user", content: "Reply with: OK" }],
        maxTokens: 5,
      });
      return res.text.includes("OK");
    } catch {
      return false;
    }
  }
}
