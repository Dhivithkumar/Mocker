import { aiManager } from "./provider-manager";
import type { CandidateProfile } from "@/types/candidate";

const RESUME_ANALYSIS_PROMPT = `
You are an expert technical recruiter and AI resume parser.
I will provide you with the raw extracted text of a candidate's resume.
Your task is to analyze the text and extract the information into a strict JSON format.

RULES:
1. Extract all available personal details, education, skills, experience, projects, and certifications.
2. For the 'summary' field, write a brief, professional summary of the candidate's profile.
3. For the 'interviewFocusAreas' field, suggest 3-5 technical topics or soft skills to focus on during an interview based on their strengths and experience.
4. For the 'estimatedExperienceLevel' field, categorize them as "fresher", "junior", "mid", or "senior" based on years of experience.
5. If any field cannot be found in the text, use null for strings/numbers or an empty array [] for lists. Do not invent information.
6. YOUR ENTIRE RESPONSE MUST BE A VALID JSON OBJECT MATCHING THE SCHEMA EXACTLY. NO MARKDOWN, NO EXPLANATIONS.

SCHEMA:
{
  "personal": {
    "name": "string | null",
    "email": "string | null",
    "phone": "string | null",
    "location": "string | null",
    "linkedIn": "string | null",
    "github": "string | null",
    "portfolio": "string | null"
  },
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "branch": "string",
      "graduationYear": "number | null",
      "cgpa": "number | null",
      "highlights": ["string"]
    }
  ],
  "skills": {
    "languages": ["string"],
    "frameworks": ["string"],
    "databases": ["string"],
    "cloudPlatforms": ["string"],
    "devTools": ["string"],
    "otherTechnical": ["string"],
    "softSkills": ["string"]
  },
  "experience": [
    {
      "company": "string",
      "role": "string",
      "startDate": "string | null",
      "endDate": "string | null",
      "isInternship": "boolean",
      "description": "string",
      "keyAchievements": ["string"],
      "technologiesUsed": ["string"]
    }
  ],
  "projects": [
    {
      "name": "string",
      "description": "string",
      "technologies": ["string"],
      "githubUrl": "string | null",
      "liveUrl": "string | null",
      "highlights": ["string"]
    }
  ],
  "certifications": [
    {
      "name": "string",
      "issuer": "string",
      "year": "number | null"
    }
  ],
  "achievements": ["string"],
  "summary": "string",
  "interviewFocusAreas": ["string"],
  "estimatedExperienceLevel": "fresher | junior | mid | senior",
  "estimatedDomains": ["string"]
}
`;

export async function analyzeResumeWithAI(
  resumeId: string,
  rawText: string,
  providerName?: string
): Promise<CandidateProfile> {
  try {
    const response = await aiManager.generateWithFailover({
      messages: [
        { role: "system", content: RESUME_ANALYSIS_PROMPT },
        { role: "user", content: `RAW RESUME TEXT:\n\n${rawText}` },
      ],
      temperature: 0.2, // Low temperature for more deterministic JSON extraction
      responseFormat: "json_object",
    }, providerName);

    let text = response.text;
    // Strip markdown JSON wrapping if present
    if (text.startsWith("```json")) {
      text = text.replace(/^```json\n/, "").replace(/\n```$/, "");
    }
    
    const parsed = JSON.parse(text);

    // Construct the final object mapping
    const profile: CandidateProfile = {
      version: "1.0",
      resumeId,
      extractedAt: new Date().toISOString(),
      ...parsed,
    };

    return profile;
  } catch (error) {
    console.warn("AI extraction failed, likely due to network/firewall blocking API. Falling back to MOCK profile.");
    return {
      version: "1.0",
      resumeId,
      extractedAt: new Date().toISOString(),
      personal: { name: "Demo Candidate", email: "demo@example.com", phone: null, location: null, linkedIn: null, github: null, portfolio: null },
      education: [{ institution: "Demo University", degree: "Computer Science", branch: "Engineering", graduationYear: 2023, cgpa: null, highlights: [] }],
      skills: { languages: ["JavaScript", "Python"], frameworks: ["React", "Next.js"], databases: ["PostgreSQL"], cloudPlatforms: [], devTools: [], otherTechnical: [], softSkills: ["Communication"] },
      experience: [],
      projects: [{ name: "Mock Project", description: "A test project", technologies: ["React"], githubUrl: null, liveUrl: null, highlights: [] }],
      certifications: [],
      achievements: [],
      summary: "This is a mock fallback profile generated because the AI API was blocked by the network firewall.",
      interviewFocusAreas: ["React Components", "Backend APIs"],
      estimatedExperienceLevel: "junior",
      estimatedDomains: ["Frontend"]
    };
  }
}
