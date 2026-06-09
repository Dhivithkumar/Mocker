import { aiManager } from "./provider-manager";
import type { CandidateProfile } from "@/types/candidate";

interface GenerateQuestionParams {
  profile: CandidateProfile;
  category: string;
  difficulty: number; // 1-10
  previouslyAskedQuestions: string[];
  providerName?: string;
}

export interface GeneratedQuestion {
  questionText: string;
  expectedConcepts: string[];
  tips: string;
}

export async function generateInterviewQuestion({
  profile,
  category,
  difficulty,
  previouslyAskedQuestions,
  providerName,
}: GenerateQuestionParams): Promise<GeneratedQuestion> {
  // Convert the array of past questions into a formatted string for the prompt
  const exclusionList = previouslyAskedQuestions.length > 0
    ? `\nCRITICAL: DO NOT ASK ANY OF THESE PREVIOUSLY ASKED QUESTIONS:\n` +
      previouslyAskedQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n") +
      `\nMake sure the new question is distinctly different from the ones listed above.`
    : "";

  const prompt = `
You are an expert technical interviewer at a top tech company.
Your task is to generate ONE highly contextual interview question for the candidate based on their profile.

CANDIDATE CONTEXT:
- Experience Level: ${profile.estimatedExperienceLevel}
- Key Skills: ${[...profile.skills.languages, ...profile.skills.frameworks, ...profile.skills.databases].join(", ")}
- Top Focus Areas: ${profile.interviewFocusAreas.join(", ")}
- Summary: ${profile.summary}

QUESTION REQUIREMENTS:
- Category: ${category}
- Difficulty: ${difficulty}/10 (1=Beginner, 10=Expert)
- The question MUST be specific to their listed skills or experience. Avoid generic questions.
${exclusionList}

OUTPUT FORMAT:
Respond with ONLY a strict JSON object matching this schema exactly. No markdown, no explanation:
{
  "questionText": "The exact question to ask the candidate",
  "expectedConcepts": ["concept1", "concept2", "concept3"],
  "tips": "A short hint or tip if the candidate gets stuck"
}
`;

  try {
    const response = await aiManager.generateWithFailover({
      messages: [
        { role: "system", content: prompt },
      ],
      temperature: 0.7, // Higher temp for varied questions, but still returning JSON
      responseFormat: "json_object",
    }, providerName);

    let text = response.text;
    if (text.startsWith("```json")) {
      text = text.replace(/^```json\n/, "").replace(/\n```$/, "");
    }
    const parsed = JSON.parse(text) as GeneratedQuestion;
    return parsed;
  } catch (error) {
    console.warn("AI generation failed, likely due to network/firewall blocking API. Falling back to MOCK question.");
    return {
      questionText: "Can you explain the main differences between React's functional components and class components?",
      expectedConcepts: ["Hooks", "Lifecycle Methods", "State Management", "Syntax"],
      tips: "Think about how you manage state and side effects in both."
    };
  }
}
