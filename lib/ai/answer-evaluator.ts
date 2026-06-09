import { aiManager } from "./provider-manager";
import type { GeneratedQuestion } from "./question-generator";

interface EvaluateAnswerParams {
  question: string;
  expectedConcepts: string[];
  userAnswer: string;
  difficulty: number;
  providerName?: string;
}

export interface AnswerEvaluation {
  technicalScore: number;      // 0-100
  communicationScore: number;  // 0-100
  confidenceScore: number;     // 0-100
  completenessScore: number;   // 0-100
  problemSolvingScore: number; // 0-100
  depthScore: number;          // 0-100
  practicalScore: number;      // 0-100
  overallScore: number;        // 0-100
  feedbackText: string;
  idealAnswer: string;
}

export async function evaluateAnswerWithAI({
  question,
  expectedConcepts,
  userAnswer,
  difficulty,
  providerName,
}: EvaluateAnswerParams): Promise<AnswerEvaluation> {
  const prompt = `
You are an expert technical interviewer evaluating a candidate's answer.
QUESTION LEVEL: ${difficulty}/10
QUESTION: "${question}"
EXPECTED CONCEPTS: ${expectedConcepts.join(", ")}

CANDIDATE'S ANSWER:
"${userAnswer}"

INSTRUCTIONS:
1. Evaluate the answer based on the expected concepts and the difficulty level.
2. Score various dimensions from 0 to 100.
3. Provide constructive feedback (what was good, what was missing).
4. Provide an "ideal answer" that is concise, accurate, and clearly covers all expected concepts.

OUTPUT FORMAT:
Respond with ONLY a strict JSON object matching this schema exactly. No markdown formatting outside of the JSON block.
{
  "technicalScore": number,
  "communicationScore": number,
  "confidenceScore": number,
  "completenessScore": number,
  "problemSolvingScore": number,
  "depthScore": number,
  "practicalScore": number,
  "overallScore": number,
  "feedbackText": "Detailed constructive feedback",
  "idealAnswer": "The ideal, correct version of the answer"
}
`;

  try {
    const response = await aiManager.generateWithFailover({
      messages: [{ role: "system", content: prompt }],
      temperature: 0.2, // Low temperature for consistent grading
      responseFormat: "json_object",
    }, providerName);

    let text = response.text;
    if (text.startsWith("\`\`\`json")) {
      text = text.replace(/^\`\`\`json\n/, "").replace(/\n\`\`\`$/, "");
    }
    const parsed = JSON.parse(text) as AnswerEvaluation;
    return parsed;
  } catch (error: any) {
    console.warn("AI answer evaluation failed. Returning fallback evaluation.", error.message);
    // Fallback if AI fails to parse or rate limits
    return {
      technicalScore: 50,
      communicationScore: 50,
      confidenceScore: 50,
      completenessScore: 50,
      problemSolvingScore: 50,
      depthScore: 50,
      practicalScore: 50,
      overallScore: 50,
      feedbackText: "Our AI engine is currently unavailable to evaluate your answer properly. Please review the ideal answer to self-evaluate.",
      idealAnswer: "A complete answer would discuss: " + expectedConcepts.join(", ") + ".",
    };
  }
}
