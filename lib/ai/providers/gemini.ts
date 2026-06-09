import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class GeminiProvider extends BaseAIProvider {
  name = "GEMINI";
  private apiKey: string;
  private model = "gemini-1.5-flash"; // updated to latest model name
  private baseUrl = "https://generativelanguage.googleapis.com/v1beta/models";

  constructor(apiKey: string) {
    super();
    this.apiKey = apiKey;
  }

  async call(options: AICompletionOptions): Promise<AICompletionResult> {
    const systemMsg = options.messages.find((m) => m.role === "system");
    const userMsgs = options.messages.filter((m) => m.role !== "system");

    const contents = userMsgs.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        maxOutputTokens: options.maxTokens ?? 2000,
        temperature: options.temperature ?? 0.7,
        responseMimeType: options.responseFormat === "json_object" ? "application/json" : "text/plain",
      },
    };

    if (systemMsg) {
      body.systemInstruction = { parts: [{ text: systemMsg.content }] };
    }

    const res = await fetch(
      `${this.baseUrl}/${this.model}:generateContent?key=${this.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!res.ok) {
      const err = await res.json();
      throw new Error(`Gemini error ${res.status}: ${JSON.stringify(err)}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    return { text, model: this.model, provider: this.name };
  }

  async *callStream(options: AICompletionOptions): AsyncGenerator<string> {
    // Gemini streaming via SSE
    const systemMsg = options.messages.find((m) => m.role === "system");
    const userMsgs = options.messages.filter((m) => m.role !== "system");
    const contents = userMsgs.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
    const body: Record<string, unknown> = {
      contents,
      generationConfig: { maxOutputTokens: options.maxTokens ?? 1000 },
    };
    if (systemMsg) body.systemInstruction = { parts: [{ text: systemMsg.content }] };

    const res = await fetch(
      `${this.baseUrl}/${this.model}:streamGenerateContent?key=${this.apiKey}&alt=sse`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    );

    if (!res.body) throw new Error("No stream body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      const lines = chunk.split("\n").filter((l) => l.startsWith("data:"));
      for (const line of lines) {
        try {
          const json = JSON.parse(line.slice(5));
          const token = json.candidates?.[0]?.content?.parts?.[0]?.text;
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
