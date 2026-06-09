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
  } catch (error: any) {
    console.warn("AI generation failed, falling back to MOCK question.", error.message);
    
    // Provide a variety of fallback questions to prevent infinite loops of the same question
    const fallbacks: GeneratedQuestion[] = [
      {
        questionText: "Can you explain the main differences between React's functional components and class components?",
        expectedConcepts: ["Hooks", "Lifecycle Methods", "State Management", "Syntax"],
        tips: "Think about how you manage state and side effects in both."
      },
      {
        questionText: "What is the event loop in JavaScript, and how does it handle asynchronous operations?",
        expectedConcepts: ["Call Stack", "Task Queue", "Microtasks", "Promises"],
        tips: "Consider how setTimeout and Promises are executed relative to synchronous code."
      },
      {
        questionText: "How would you design a scalable database schema for a social media application like Twitter?",
        expectedConcepts: ["Normalization", "NoSQL vs SQL", "Sharding", "Indexes"],
        tips: "Think about read vs write heavy operations and eventual consistency."
      },
      {
        questionText: "Describe a time when you had to debug a difficult performance issue. What was your approach?",
        expectedConcepts: ["Profiling", "Bottlenecks", "Memory Leaks", "Optimization"],
        tips: "Focus on the systematic steps you took to identify and resolve the problem."
      },
      {
        questionText: "What are the key principles of RESTful APIs, and how do they compare to GraphQL?",
        expectedConcepts: ["Endpoints", "Statelessness", "Over-fetching", "Under-fetching"],
        tips: "Think about how a client requests specific data structures in both paradigms."
      }
    ];

    // Filter out questions that have already been asked
    const availableFallbacks = fallbacks.filter(
      (f) => !previouslyAskedQuestions.includes(f.questionText)
    );

    // If all fallbacks have been used, just return the first one as a last resort
    if (availableFallbacks.length === 0) {
      return fallbacks[0];
    }

    // Pick a random fallback
    const randomIndex = Math.floor(Math.random() * availableFallbacks.length);
    return availableFallbacks[randomIndex];
  }
}
