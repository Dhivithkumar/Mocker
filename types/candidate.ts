export interface CandidateProfile {
  version: "1.0";
  resumeId: string;
  extractedAt: string; // ISO timestamp
  personal: {
    name: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    linkedIn: string | null;
    github: string | null;
    portfolio: string | null;
  };
  education: {
    institution: string;
    degree: string;
    branch: string;
    graduationYear: number | null;
    cgpa: number | null;
    highlights: string[];
  }[];
  skills: {
    languages: string[];
    frameworks: string[];
    databases: string[];
    cloudPlatforms: string[];
    devTools: string[];
    otherTechnical: string[];
    softSkills: string[];
  };
  experience: {
    company: string;
    role: string;
    startDate: string | null;
    endDate: string | null;
    isInternship: boolean;
    description: string;
    keyAchievements: string[];
    technologiesUsed: string[];
  }[];
  projects: {
    name: string;
    description: string;
    technologies: string[];
    githubUrl: string | null;
    liveUrl: string | null;
    highlights: string[];
  }[];
  certifications: {
    name: string;
    issuer: string;
    year: number | null;
  }[];
  achievements: string[];
  summary: string; // AI-generated summary for prompt injection
  interviewFocusAreas: string[]; // Top areas the AI should focus on
  estimatedExperienceLevel: "fresher" | "junior" | "mid" | "senior";
  estimatedDomains: string[]; // e.g., ["backend", "machine-learning"]
}

export interface JDProfile {
  version: "1.0";
  jdId: string;
  analyzedAt: string;
  jobTitle: string;
  company: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  responsibilities: string[];
  experienceRequired: string;
  educationRequired: string;
  keywords: string[];
  experienceLevel: "junior" | "mid" | "senior" | "lead";
  gapAnalysis: {
    matched: string[];
    missing: string[];
    matchScore: number; // 0–100
  } | null; // populated after matching with CandidateProfile
}
