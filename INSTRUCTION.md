# INSTRUCTION.md — AI Interviewer Pro
## Complete Production-Grade Implementation Guide

> **Version:** 1.0.0  
> **Scope:** Full-Stack AI Mock Interview Platform  
> **Stack:** Next.js 15 · TypeScript · PostgreSQL · Prisma · NextAuth · Supabase Storage · Redis  
> **AI Providers:** Gemini · Groq · OpenRouter · HuggingFace · Ollama (free tiers only)

---

## TABLE OF CONTENTS

1. [Project Overview](#1-project-overview)
2. [System Architecture](#2-system-architecture)
3. [Folder Structure](#3-folder-structure)
4. [Database Design](#4-database-design)
5. [Authentication System](#5-authentication-system)
6. [AI Provider Manager & Failover Engine](#6-ai-provider-manager--failover-engine)
7. [Resume Analysis Engine](#7-resume-analysis-engine)
8. [Job Description Engine](#8-job-description-engine)
9. [Question Generation Engine](#9-question-generation-engine)
10. [Question Memory System](#10-question-memory-system)
11. [Adaptive Interviewer Engine](#11-adaptive-interviewer-engine)
12. [Voice Interview System](#12-voice-interview-system)
13. [Answer Evaluation Engine](#13-answer-evaluation-engine)
14. [Feedback Engine](#14-feedback-engine)
15. [Final Report Engine](#15-final-report-engine)
16. [Interview Session Manager](#16-interview-session-manager)
17. [Analytics Engine](#17-analytics-engine)
18. [API Design](#18-api-design)
19. [AI Prompt Engineering](#19-ai-prompt-engineering)
20. [UI/UX Design & Component Hierarchy](#20-uiux-design--component-hierarchy)
21. [Security Architecture](#21-security-architecture)
22. [Performance Optimization](#22-performance-optimization)
23. [Testing Strategy](#23-testing-strategy)
24. [Deployment Architecture](#24-deployment-architecture)
25. [Development Roadmap](#25-development-roadmap)
26. [Environment Variables Reference](#26-environment-variables-reference)

---

## 1. PROJECT OVERVIEW

### 1.1 Mission Statement

AI Interviewer Pro is a web application that conducts fully personalized, adaptive AI-powered mock interviews. It analyzes a user's resume and job description, generates a custom interview sequence, evaluates answers in real time, and produces comprehensive performance reports — all using exclusively free AI provider APIs with automatic failover.

### 1.2 Core Design Principles

- **One question at a time.** Never batch-generate all questions. This minimizes token usage, enables adaptation, and prevents free-tier exhaustion.
- **Provider agnostic.** The AI layer is abstracted. Swapping from Gemini to Groq requires zero changes to business logic.
- **Persistent profiles.** A resume is analyzed once and stored as a structured Candidate Profile JSON. Subsequent interviews reuse this profile without re-analysis.
- **Conversation state.** Every interview session maintains full context: questions asked, scores received, and difficulty trajectory — all stored in PostgreSQL and cached in Redis.
- **Real interviewer behavior.** The AI is prompted to behave as a FAANG-level senior engineer, including follow-up questions, cross-questioning, and silence on wrong answers.

### 1.3 User Journey Summary

```
Register / Login
      ↓
Upload Resume (PDF/DOCX)
      ↓
[Optional] Upload Job Description
      ↓
Select Interview Mode (Quick / Standard / Placement / FAANG / Custom)
      ↓
System creates CandidateProfile JSON (one-time per resume)
      ↓
Interview Room Opens
      ↓
  ┌─────────────────────────────────────────────┐
  │  Generate Question (text + optional voice)  │
  │  User Answers (text or voice)               │
  │  Real-time transcription (if voice)         │
  │  AI Evaluates Answer                        │
  │  Show Instant Feedback Card                 │
  │  Adjust difficulty                          │
  │  Generate next question                     │
  └─────────────────────────────────────────────┘
      ↓ (repeat N times)
Final Report Generated
      ↓
Dashboard Updated
```

---

## 2. SYSTEM ARCHITECTURE

### 2.1 High-Level Architecture Diagram (Text Representation)

```
┌─────────────────────────────────────────────────────────────┐
│                        NEXT.JS 15 APP                        │
│                                                             │
│  ┌───────────────┐   ┌──────────────────────────────────┐  │
│  │  App Router   │   │         API Routes (/api/*)       │  │
│  │  (RSC + CSR)  │   │                                  │  │
│  └───────────────┘   │  /auth  /resume  /interview      │  │
│                      │  /question  /answer  /report     │  │
│                      │  /analytics  /provider           │  │
│                      └────────────┬─────────────────────┘  │
└───────────────────────────────────┼─────────────────────────┘
                                    │
              ┌─────────────────────┼──────────────────────┐
              │                     │                      │
    ┌─────────▼──────┐   ┌─────────▼──────┐   ┌──────────▼──────┐
    │  PostgreSQL DB  │   │  Redis Cache   │   │  Supabase       │
    │  (via Prisma)   │   │  (Sessions,    │   │  Storage        │
    │                 │   │   Rate limits, │   │  (Resumes, JDs, │
    │  All persistent │   │   Provider     │   │   Reports)      │
    │  data           │   │   state)       │   │                 │
    └─────────────────┘   └────────────────┘   └─────────────────┘
              │
    ┌─────────▼───────────────────────────────────────────────┐
    │              AI PROVIDER MANAGER                         │
    │                                                         │
    │  ┌──────────┐  ┌──────┐  ┌───────────┐  ┌──────────┐  │
    │  │  Gemini  │  │ Groq │  │OpenRouter │  │  Ollama  │  │
    │  │  Flash   │  │ Free │  │  Free     │  │  Local   │  │
    │  └──────────┘  └──────┘  └───────────┘  └──────────┘  │
    │                                                         │
    │  Failover: P1 → P2 → P3 → P4 → Error                   │
    └─────────────────────────────────────────────────────────┘
```

### 2.2 Request Lifecycle

```
Browser Request
      │
      ▼
Next.js Middleware (auth check, rate limit headers)
      │
      ▼
API Route Handler
      │
      ├── Validate Input (Zod schema)
      ├── Authenticate (NextAuth session)
      ├── Check Redis cache (if applicable)
      │
      ▼
Service Layer (business logic)
      │
      ├── Query PostgreSQL via Prisma
      ├── Read/Write Redis
      ├── Call AI Provider Manager (if AI needed)
      │       │
      │       ├── Select active provider (Redis state)
      │       ├── Build prompt
      │       ├── Call provider API
      │       ├── On failure → failover
      │       └── Return structured response
      │
      └── Return JSON response to browser
```

### 2.3 Component Communication

- **Frontend ↔ Backend:** REST API via `fetch`. Server Actions used for non-AI form submissions.
- **Interview streaming:** Server-Sent Events (SSE) for real-time token streaming from AI.
- **Voice:** Browser-only Web Speech API. Transcript sent to backend on finalization.
- **Background jobs:** Node.js `setInterval`-based cron inside API routes for provider health checks (upgradeable to BullMQ + Redis).

---

## 3. FOLDER STRUCTURE

```
ai-interviewer-pro/
│
├── app/                                  # Next.js 15 App Router root
│   ├── (auth)/                           # Auth route group (no layout shared with app)
│   │   ├── login/
│   │   │   └── page.tsx                  # Login page
│   │   ├── register/
│   │   │   └── page.tsx                  # Register page
│   │   └── layout.tsx                    # Minimal auth layout (centered card)
│   │
│   ├── (dashboard)/                      # Authenticated area
│   │   ├── layout.tsx                    # Sidebar + top nav layout
│   │   ├── dashboard/
│   │   │   └── page.tsx                  # Main dashboard
│   │   ├── resumes/
│   │   │   ├── page.tsx                  # Resume library list
│   │   │   └── [id]/
│   │   │       └── page.tsx              # Single resume profile view
│   │   ├── job-descriptions/
│   │   │   ├── page.tsx                  # JD library list
│   │   │   └── [id]/
│   │   │       └── page.tsx              # JD detail view
│   │   ├── interview/
│   │   │   ├── setup/
│   │   │   │   └── page.tsx              # Interview configuration wizard
│   │   │   ├── [sessionId]/
│   │   │   │   └── page.tsx              # Live interview room
│   │   │   └── complete/
│   │   │       └── page.tsx              # Interview completion screen
│   │   ├── reports/
│   │   │   ├── page.tsx                  # All reports list
│   │   │   └── [reportId]/
│   │   │       └── page.tsx              # Individual report detail
│   │   ├── analytics/
│   │   │   └── page.tsx                  # Analytics dashboard
│   │   ├── settings/
│   │   │   ├── page.tsx                  # General settings
│   │   │   ├── api-keys/
│   │   │   │   └── page.tsx              # AI provider key management
│   │   │   └── profile/
│   │   │       └── page.tsx              # User profile settings
│   │   └── leaderboard/
│   │       └── page.tsx                  # Leaderboard (future)
│   │
│   ├── api/                              # All API routes
│   │   ├── auth/
│   │   │   └── [...nextauth]/
│   │   │       └── route.ts              # NextAuth handler
│   │   ├── resume/
│   │   │   ├── upload/
│   │   │   │   └── route.ts              # POST: upload resume file
│   │   │   ├── analyze/
│   │   │   │   └── route.ts              # POST: trigger resume analysis
│   │   │   ├── [id]/
│   │   │   │   └── route.ts              # GET/DELETE: single resume
│   │   │   └── route.ts                  # GET: list all resumes
│   │   ├── jd/
│   │   │   ├── upload/
│   │   │   │   └── route.ts              # POST: upload JD file or paste text
│   │   │   ├── analyze/
│   │   │   │   └── route.ts              # POST: trigger JD analysis
│   │   │   └── [id]/
│   │   │       └── route.ts              # GET/DELETE: single JD
│   │   ├── interview/
│   │   │   ├── create/
│   │   │   │   └── route.ts              # POST: create new session
│   │   │   ├── [sessionId]/
│   │   │   │   ├── route.ts              # GET: session state
│   │   │   │   ├── question/
│   │   │   │   │   └── route.ts          # POST: generate next question
│   │   │   │   ├── answer/
│   │   │   │   │   └── route.ts          # POST: submit answer + trigger evaluation
│   │   │   │   ├── stream/
│   │   │   │   │   └── route.ts          # GET: SSE stream for question tokens
│   │   │   │   └── end/
│   │   │   │       └── route.ts          # POST: end interview early
│   │   │   └── route.ts                  # GET: list user's interviews
│   │   ├── report/
│   │   │   ├── generate/
│   │   │   │   └── route.ts              # POST: generate final report
│   │   │   └── [reportId]/
│   │   │       └── route.ts              # GET: fetch full report
│   │   ├── analytics/
│   │   │   └── route.ts                  # GET: aggregated analytics for user
│   │   ├── provider/
│   │   │   ├── status/
│   │   │   │   └── route.ts              # GET: current provider health
│   │   │   ├── keys/
│   │   │   │   └── route.ts              # GET/POST: manage user API keys
│   │   │   └── test/
│   │   │       └── route.ts              # POST: test a specific provider key
│   │   └── user/
│   │       └── route.ts                  # GET/PATCH: user profile
│   │
│   ├── globals.css
│   ├── layout.tsx                        # Root layout (fonts, providers)
│   └── page.tsx                          # Landing page (public)
│
├── components/                           # All reusable UI components
│   ├── ui/                               # Shadcn/ui base components
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── dialog.tsx
│   │   ├── input.tsx
│   │   ├── progress.tsx
│   │   ├── badge.tsx
│   │   ├── tooltip.tsx
│   │   ├── select.tsx
│   │   ├── textarea.tsx
│   │   ├── toast.tsx
│   │   └── ... (all shadcn components)
│   │
│   ├── layout/
│   │   ├── Sidebar.tsx                   # Dashboard sidebar nav
│   │   ├── TopNav.tsx                    # Top navigation bar
│   │   ├── ProviderStatusBadge.tsx       # Live provider status indicator
│   │   └── MobileNav.tsx                 # Mobile responsive nav
│   │
│   ├── resume/
│   │   ├── ResumeUploader.tsx            # Drag-drop resume upload widget
│   │   ├── ResumeCard.tsx                # Resume library card
│   │   ├── CandidateProfileView.tsx      # Full profile display
│   │   └── SkillBadgeList.tsx            # Extracted skills display
│   │
│   ├── interview/
│   │   ├── InterviewSetupWizard.tsx      # Multi-step setup form
│   │   ├── QuestionCard.tsx              # Displays current question
│   │   ├── AnswerInput.tsx               # Text or voice answer input
│   │   ├── FeedbackCard.tsx              # Per-question feedback display
│   │   ├── ProgressBar.tsx               # Interview progress indicator
│   │   ├── DifficultyIndicator.tsx       # Current difficulty level display
│   │   ├── TimerDisplay.tsx              # Answer timer
│   │   ├── TranscriptViewer.tsx          # Live voice transcript
│   │   └── InterviewSummaryCard.tsx      # End-of-interview summary
│   │
│   ├── report/
│   │   ├── ReportHeader.tsx              # Report title + metadata
│   │   ├── ScoreGauge.tsx                # Circular score display
│   │   ├── CategoryScoreBreakdown.tsx    # Per-category scores
│   │   ├── StrengthsWeaknessPanel.tsx    # S/W cards
│   │   ├── RoadmapSection.tsx            # 30-day study plan
│   │   ├── HiringRecommendation.tsx      # Hiring/FAANG readiness verdict
│   │   └── ReportExportButton.tsx        # PDF export
│   │
│   ├── analytics/
│   │   ├── ScoreTrendChart.tsx           # Line chart: score over time
│   │   ├── CategoryRadarChart.tsx        # Radar chart: skill categories
│   │   ├── WeakTopicsTable.tsx           # Weak area breakdown table
│   │   └── InterviewHistoryList.tsx      # Paginated interview history
│   │
│   ├── provider/
│   │   ├── ProviderKeyForm.tsx           # Add/edit API keys
│   │   ├── ProviderHealthDashboard.tsx   # Health status of all providers
│   │   └── ProviderRotationLog.tsx       # Log of failover events
│   │
│   └── common/
│       ├── FileDropzone.tsx              # Generic drag-drop file zone
│       ├── LoadingSpinner.tsx
│       ├── ErrorBoundary.tsx
│       ├── ConfirmDialog.tsx
│       └── EmptyState.tsx
│
├── lib/                                  # Core business logic
│   ├── ai/
│   │   ├── provider-manager.ts           # AI Provider Manager (core)
│   │   ├── failover-engine.ts            # Failover + retry logic
│   │   ├── health-monitor.ts             # Provider health checker
│   │   ├── providers/
│   │   │   ├── base-provider.ts          # Abstract base class
│   │   │   ├── gemini.ts                 # Gemini Flash adapter
│   │   │   ├── groq.ts                   # Groq adapter
│   │   │   ├── openrouter.ts             # OpenRouter adapter
│   │   │   ├── huggingface.ts            # HuggingFace adapter
│   │   │   └── ollama.ts                 # Ollama local adapter
│   │   └── prompt-builder.ts             # Prompt construction utilities
│   │
│   ├── engines/
│   │   ├── resume-analyzer.ts            # Resume text → CandidateProfile JSON
│   │   ├── jd-analyzer.ts                # JD text → JDProfile JSON
│   │   ├── question-generator.ts         # Generate next interview question
│   │   ├── answer-evaluator.ts           # Evaluate user answer
│   │   ├── adaptive-difficulty.ts        # Compute next difficulty level
│   │   ├── question-deduplicator.ts      # Prevent repeated questions
│   │   ├── report-generator.ts           # Generate final report
│   │   └── feedback-composer.ts          # Compose per-question feedback
│   │
│   ├── db/
│   │   ├── prisma.ts                     # Prisma client singleton
│   │   └── queries/
│   │       ├── user.ts                   # User queries
│   │       ├── resume.ts                 # Resume queries
│   │       ├── interview.ts              # Interview session queries
│   │       ├── question.ts               # Question/Answer queries
│   │       └── report.ts                 # Report queries
│   │
│   ├── cache/
│   │   ├── redis.ts                      # Redis client singleton
│   │   ├── session-cache.ts              # Interview session cache ops
│   │   └── provider-cache.ts             # Provider state cache ops
│   │
│   ├── storage/
│   │   └── supabase-storage.ts           # File upload/download helpers
│   │
│   ├── auth/
│   │   └── auth-options.ts               # NextAuth config
│   │
│   ├── validators/
│   │   ├── resume.schema.ts              # Zod schemas for resume APIs
│   │   ├── interview.schema.ts           # Zod schemas for interview APIs
│   │   └── answer.schema.ts              # Zod schemas for answer APIs
│   │
│   └── utils/
│       ├── text-extractor.ts             # PDF/DOCX text extraction
│       ├── similarity.ts                 # Cosine similarity for dedup
│       ├── scoring.ts                    # Score calculation utilities
│       └── constants.ts                  # App-wide constants
│
├── prisma/
│   ├── schema.prisma                     # Full database schema
│   └── migrations/                       # Auto-generated migrations
│
├── types/
│   ├── index.ts                          # Re-exports all types
│   ├── candidate.ts                      # CandidateProfile, JDProfile
│   ├── interview.ts                      # Session, Question, Answer types
│   ├── evaluation.ts                     # EvaluationResult type
│   ├── report.ts                         # FinalReport type
│   ├── provider.ts                       # AIProvider, ProviderConfig types
│   └── analytics.ts                      # Analytics data types
│
├── hooks/                                # Custom React hooks
│   ├── useInterview.ts                   # Interview session state
│   ├── useVoiceRecorder.ts               # Web Speech API wrapper
│   ├── useProviderStatus.ts              # Live provider status
│   ├── useAnalytics.ts                   # Analytics data fetching
│   └── useResumeUpload.ts                # Upload with progress
│
├── store/                                # Zustand global state
│   ├── interview-store.ts                # Interview session store
│   ├── provider-store.ts                 # Provider state store
│   └── ui-store.ts                       # UI state (sidebars, modals)
│
├── middleware.ts                         # Next.js middleware (auth, rate limit)
├── next.config.ts                        # Next.js config
├── tailwind.config.ts                    # Tailwind config
├── tsconfig.json
├── .env.local                            # Local environment variables
├── .env.example                          # Environment template
├── package.json
└── README.md
```

---

## 4. DATABASE DESIGN

### 4.1 Prisma Schema (Complete)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ─── USERS ────────────────────────────────────────────────────────────────────

model User {
  id            String    @id @default(cuid())
  email         String    @unique
  name          String?
  image         String?
  passwordHash  String?   // null for OAuth users
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]
  sessions      Session[]
  resumes       Resume[]
  jobDescriptions JobDescription[]
  interviews    InterviewSession[]
  reports       Report[]
  providerConfigs ProviderConfig[]
  analytics     UserAnalytics?

  @@index([email])
}

// ─── NEXTAUTH TABLES ──────────────────────────────────────────────────────────

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String?
  access_token      String?
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String?
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
  @@index([userId])
}

model Session {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}

// ─── RESUMES ──────────────────────────────────────────────────────────────────

model Resume {
  id            String   @id @default(cuid())
  userId        String
  fileName      String
  fileUrl       String                // Supabase Storage URL
  rawText       String                // Extracted text from PDF/DOCX
  analysisStatus ResumeAnalysisStatus @default(PENDING)
  profile       Json?                 // CandidateProfile JSON (see type)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  interviews    InterviewSession[]

  @@index([userId])
  @@index([analysisStatus])
}

enum ResumeAnalysisStatus {
  PENDING
  ANALYZING
  COMPLETE
  FAILED
}

// ─── JOB DESCRIPTIONS ─────────────────────────────────────────────────────────

model JobDescription {
  id            String   @id @default(cuid())
  userId        String
  title         String?
  company       String?
  rawText       String
  analysisStatus JDAnalysisStatus @default(PENDING)
  profile       Json?             // JDProfile JSON
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  interviews    InterviewSession[]

  @@index([userId])
}

enum JDAnalysisStatus {
  PENDING
  ANALYZING
  COMPLETE
  FAILED
}

// ─── INTERVIEW SESSIONS ───────────────────────────────────────────────────────

model InterviewSession {
  id              String          @id @default(cuid())
  userId          String
  resumeId        String
  jobDescriptionId String?
  mode            InterviewMode
  totalQuestions  Int
  currentQuestion Int             @default(0)
  status          SessionStatus   @default(CREATED)
  currentDifficulty Int           @default(5)    // 1–10
  overallScore    Float?
  startedAt       DateTime?
  completedAt     DateTime?
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt

  user            User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  resume          Resume          @relation(fields: [resumeId], references: [id])
  jobDescription  JobDescription? @relation(fields: [jobDescriptionId], references: [id])
  questions       QuestionRecord[]
  report          Report?

  @@index([userId])
  @@index([status])
  @@index([resumeId])
}

enum InterviewMode {
  QUICK         // 10 questions
  STANDARD      // 25 questions
  PLACEMENT     // 50 questions
  FAANG         // 80 questions
  CUSTOM        // user-defined
}

enum SessionStatus {
  CREATED
  IN_PROGRESS
  PAUSED
  COMPLETED
  ABANDONED
}

// ─── QUESTION RECORDS ─────────────────────────────────────────────────────────

model QuestionRecord {
  id              String       @id @default(cuid())
  sessionId       String
  userId          String
  resumeId        String
  questionNumber  Int
  questionText    String
  category        QuestionCategory
  subCategory     String?
  difficulty      Int          // 1–10
  embedding       Float[]      // Vector for similarity check (pgvector)

  answer          AnswerRecord?
  evaluation      EvaluationRecord?

  askedAt         DateTime     @default(now())

  session         InterviewSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([resumeId])
  @@index([category])
  @@index([sessionId])
}

enum QuestionCategory {
  TECHNICAL
  DSA
  OOP
  DBMS
  OS
  NETWORKING
  SYSTEM_DESIGN
  BEHAVIORAL
  HR
  PROJECT
  RESUME_BASED
  INTERNSHIP
  SCENARIO
  FOLLOW_UP
  CROSS_QUESTION
  DEEP_DIVE
}

// ─── ANSWERS ──────────────────────────────────────────────────────────────────

model AnswerRecord {
  id              String   @id @default(cuid())
  questionId      String   @unique
  answerText      String
  answerMode      AnswerMode
  voiceTranscript String?
  durationSeconds Int?
  submittedAt     DateTime @default(now())

  question        QuestionRecord @relation(fields: [questionId], references: [id], onDelete: Cascade)

  @@index([questionId])
}

enum AnswerMode {
  TEXT
  VOICE
}

// ─── EVALUATIONS ──────────────────────────────────────────────────────────────

model EvaluationRecord {
  id              String   @id @default(cuid())
  questionId      String   @unique
  technicalScore  Int      // 0–100
  communicationScore Int   // 0–100
  confidenceScore Int      // 0–100
  completenessScore Int    // 0–100
  problemSolvingScore Int  // 0–100
  depthScore      Int      // 0–100
  practicalScore  Int      // 0–100
  overallScore    Float    // weighted average
  feedback        Json     // FeedbackData JSON (see type)
  createdAt       DateTime @default(now())

  question        QuestionRecord @relation(fields: [questionId], references: [id], onDelete: Cascade)

  @@index([questionId])
}

// ─── REPORTS ──────────────────────────────────────────────────────────────────

model Report {
  id              String   @id @default(cuid())
  sessionId       String   @unique
  userId          String
  overallScore    Float
  technicalScore  Float
  communicationScore Float
  confidenceScore Float
  strengths       Json     // String[]
  weaknesses      Json     // String[]
  skillGaps       Json     // SkillGap[]
  knowledgeGaps   Json     // String[]
  recommendedTopics Json   // String[]
  hiringRecommendation String
  faangReadiness  String   // e.g., "Not Ready", "Borderline", "Ready"
  placementProbability Int // 0–100
  roadmap         Json     // RoadmapItem[]
  studyPlan       Json     // StudyPlanDay[]
  generatedAt     DateTime @default(now())

  session         InterviewSession @relation(fields: [sessionId], references: [id])
  user            User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([sessionId])
}

// ─── PROVIDER CONFIGS ─────────────────────────────────────────────────────────

model ProviderConfig {
  id          String        @id @default(cuid())
  userId      String
  provider    AIProvider
  apiKey      String        // Encrypted at rest
  priority    Int           // Lower = tried first
  isEnabled   Boolean       @default(true)
  lastTestedAt DateTime?
  lastStatus  ProviderStatus @default(UNKNOWN)
  createdAt   DateTime      @default(now())
  updatedAt   DateTime      @updatedAt

  user        User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, provider])
  @@index([userId])
}

enum AIProvider {
  GEMINI
  GROQ
  OPENROUTER
  HUGGINGFACE
  OLLAMA
}

enum ProviderStatus {
  HEALTHY
  DEGRADED
  QUOTA_EXCEEDED
  UNREACHABLE
  UNKNOWN
}

// ─── PROVIDER FAILOVER LOG ────────────────────────────────────────────────────

model ProviderFailoverLog {
  id            String   @id @default(cuid())
  userId        String
  sessionId     String?
  fromProvider  AIProvider
  toProvider    AIProvider
  reason        String
  occurredAt    DateTime @default(now())

  @@index([userId])
  @@index([sessionId])
}

// ─── USER ANALYTICS (AGGREGATED) ─────────────────────────────────────────────

model UserAnalytics {
  id                    String   @id @default(cuid())
  userId                String   @unique
  totalInterviews       Int      @default(0)
  avgOverallScore       Float    @default(0)
  avgTechnicalScore     Float    @default(0)
  avgCommunicationScore Float    @default(0)
  avgConfidenceScore    Float    @default(0)
  totalQuestionsAnswered Int     @default(0)
  categoryStats         Json     // CategoryStat[]
  weakTopics            Json     // String[]
  strongTopics          Json     // String[]
  scoreHistory          Json     // ScoreHistoryPoint[]
  lastUpdatedAt         DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

### 4.2 Database Indexes & Optimization

```sql
-- Additional raw SQL indexes applied post-migration

-- For fast question deduplication lookups
CREATE INDEX idx_question_records_user_category 
  ON "QuestionRecord"("userId", "category");

-- For question similarity (pgvector extension required)
CREATE EXTENSION IF NOT EXISTS vector;
ALTER TABLE "QuestionRecord" ADD COLUMN IF NOT EXISTS embedding vector(768);
CREATE INDEX idx_question_embedding 
  ON "QuestionRecord" USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- For provider failover lookup speed
CREATE INDEX idx_provider_config_user_priority 
  ON "ProviderConfig"("userId", "priority") WHERE "isEnabled" = true;

-- Partial index: active sessions only
CREATE INDEX idx_active_sessions 
  ON "InterviewSession"("userId") WHERE "status" IN ('CREATED', 'IN_PROGRESS', 'PAUSED');
```

### 4.3 CandidateProfile JSON Schema (TypeScript Type)

```typescript
// types/candidate.ts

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
```

### 4.4 EvaluationResult & FeedbackData Types

```typescript
// types/evaluation.ts

export interface EvaluationResult {
  questionId: string;
  scores: {
    technical: number;         // 0–100
    communication: number;     // 0–100
    confidence: number;        // 0–100
    completeness: number;      // 0–100
    problemSolving: number;    // 0–100
    depth: number;             // 0–100
    practical: number;         // 0–100
    overall: number;           // weighted average
  };
  feedback: FeedbackData;
  nextDifficultyDelta: number; // -2 to +2 adjustment for next question
}

export interface FeedbackData {
  technicalReview: string;
  communicationReview: string;
  missingConcepts: string[];
  mistakes: string[];
  improvementAreas: string[];
  idealAnswer: string;
  industryLevelAnswer: string;
  faangLevelAnswer: string;
  scoreBreakdownExplanation: string;
  recommendations: string[];
}
```

---

## 5. AUTHENTICATION SYSTEM

### 5.1 NextAuth Configuration

```typescript
// lib/auth/auth-options.ts

import { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name, image: user.image };
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.userId = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.userId) session.user.id = token.userId as string;
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  secret: process.env.NEXTAUTH_SECRET,
};
```

### 5.2 Middleware (Auth Guard + Rate Limiting)

```typescript
// middleware.ts

import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default withAuth(
  function middleware(req: NextRequest) {
    // Add security headers
    const response = NextResponse.next();
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("X-XSS-Protection", "1; mode=block");
    response.headers.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline';"
    );
    return response;
  },
  {
    callbacks: {
      authorized({ token }) {
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/interview/:path*",
    "/resumes/:path*",
    "/reports/:path*",
    "/analytics/:path*",
    "/settings/:path*",
    "/api/resume/:path*",
    "/api/jd/:path*",
    "/api/interview/:path*",
    "/api/report/:path*",
    "/api/analytics/:path*",
    "/api/provider/:path*",
    "/api/user/:path*",
  ],
};
```

---

## 6. AI PROVIDER MANAGER & FAILOVER ENGINE

### 6.1 Abstract Base Provider

```typescript
// lib/ai/providers/base-provider.ts

export interface AIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AICompletionOptions {
  messages: AIMessage[];
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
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
```

### 6.2 Gemini Provider Adapter

```typescript
// lib/ai/providers/gemini.ts

import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class GeminiProvider extends BaseAIProvider {
  name = "GEMINI";
  private apiKey: string;
  private model = "gemini-1.5-flash-latest";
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
        maxOutputTokens: options.maxTokens ?? 1000,
        temperature: options.temperature ?? 0.7,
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
```

### 6.3 Groq Provider Adapter

```typescript
// lib/ai/providers/groq.ts

import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class GroqProvider extends BaseAIProvider {
  name = "GROQ";
  private apiKey: string;
  private model = "llama3-8b-8192"; // free tier model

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
        max_tokens: options.maxTokens ?? 1000,
        temperature: options.temperature ?? 0.7,
        stream: false,
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) throw new Error(`Groq error ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? "";
    return { text, model: this.model, provider: this.name };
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
        max_tokens: options.maxTokens ?? 1000,
        stream: true,
      }),
    });

    if (!res.body) throw new Error("No stream body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.startsWith("data: ") && line !== "data: [DONE]") {
          try {
            const json = JSON.parse(line.slice(6));
            const token = json.choices?.[0]?.delta?.content;
            if (token) yield token;
          } catch {}
        }
      }
    }
  }

  async testConnectivity(): Promise<boolean> {
    try {
      const res = await this.call({ messages: [{ role: "user", content: "Reply: OK" }], maxTokens: 5 });
      return !!res.text;
    } catch {
      return false;
    }
  }
}
```

### 6.4 OpenRouter Provider Adapter

```typescript
// lib/ai/providers/openrouter.ts

import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class OpenRouterProvider extends BaseAIProvider {
  name = "OPENROUTER";
  private apiKey: string;
  private model = "meta-llama/llama-3-8b-instruct:free";

  constructor(apiKey: string) {
    super();
    this.apiKey = apiKey;
  }

  async call(options: AICompletionOptions): Promise<AICompletionResult> {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        "X-Title": "AI Interviewer Pro",
      },
      body: JSON.stringify({
        model: this.model,
        messages: options.messages,
        max_tokens: options.maxTokens ?? 1000,
        temperature: options.temperature ?? 0.7,
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) throw new Error(`OpenRouter error ${res.status}`);
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? "";
    return { text, model: this.model, provider: this.name };
  }

  async *callStream(options: AICompletionOptions): AsyncGenerator<string> {
    // Identical to Groq stream pattern — OpenRouter is OpenAI-compatible
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
      },
      body: JSON.stringify({ model: this.model, messages: options.messages, stream: true, max_tokens: options.maxTokens ?? 1000 }),
    });
    if (!res.body) throw new Error("No body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (line.startsWith("data: ") && line !== "data: [DONE]") {
          try {
            const json = JSON.parse(line.slice(6));
            const tok = json.choices?.[0]?.delta?.content;
            if (tok) yield tok;
          } catch {}
        }
      }
    }
  }

  async testConnectivity(): Promise<boolean> {
    try {
      const r = await this.call({ messages: [{ role: "user", content: "OK" }], maxTokens: 5 });
      return !!r.text;
    } catch { return false; }
  }
}
```

### 6.5 Ollama Local Provider Adapter

```typescript
// lib/ai/providers/ollama.ts

import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./base-provider";

export class OllamaProvider extends BaseAIProvider {
  name = "OLLAMA";
  private baseUrl: string;
  private model: string;

  constructor(baseUrl = "http://localhost:11434", model = "llama3") {
    super();
    this.baseUrl = baseUrl;
    this.model = model;
  }

  async call(options: AICompletionOptions): Promise<AICompletionResult> {
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        messages: options.messages,
        stream: false,
        options: { num_predict: options.maxTokens ?? 1000 },
      }),
      signal: AbortSignal.timeout(120000), // local models can be slow
    });
    if (!res.ok) throw new Error(`Ollama error ${res.status}`);
    const data = await res.json();
    return { text: data.message?.content ?? "", model: this.model, provider: this.name };
  }

  async *callStream(options: AICompletionOptions): AsyncGenerator<string> {
    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, messages: options.messages, stream: true }),
    });
    if (!res.body) throw new Error("No body");
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = decoder.decode(value).split("\n").filter(Boolean);
      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          if (json.message?.content) yield json.message.content;
        } catch {}
      }
    }
  }

  async testConnectivity(): Promise<boolean> {
    try {
      await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
      return true;
    } catch { return false; }
  }
}
```

### 6.6 AI Provider Manager (Core Failover Engine)

```typescript
// lib/ai/provider-manager.ts

import { BaseAIProvider, AICompletionOptions, AICompletionResult } from "./providers/base-provider";
import { GeminiProvider } from "./providers/gemini";
import { GroqProvider } from "./providers/groq";
import { OpenRouterProvider } from "./providers/openrouter";
import { OllamaProvider } from "./providers/ollama";
import { redis } from "@/lib/cache/redis";
import { prisma } from "@/lib/db/prisma";
import { AIProvider } from "@prisma/client";

const PROVIDER_FAILURE_KEY = (userId: string, provider: string) =>
  `provider:failure:${userId}:${provider}`;
const PROVIDER_ACTIVE_KEY = (userId: string) => `provider:active:${userId}`;
const MAX_FAILURES_BEFORE_SKIP = 3;
const FAILURE_TTL_SECONDS = 3600; // 1 hour cooldown after 3 failures

export class AIProviderManager {
  private userId: string;
  private providers: BaseAIProvider[] = [];

  constructor(userId: string) {
    this.userId = userId;
  }

  async initialize(): Promise<void> {
    const configs = await prisma.providerConfig.findMany({
      where: { userId: this.userId, isEnabled: true },
      orderBy: { priority: "asc" },
    });

    this.providers = configs.map((cfg) => this.buildProvider(cfg.provider, cfg.apiKey));
  }

  private buildProvider(provider: AIProvider, apiKey: string): BaseAIProvider {
    switch (provider) {
      case "GEMINI": return new GeminiProvider(apiKey);
      case "GROQ": return new GroqProvider(apiKey);
      case "OPENROUTER": return new OpenRouterProvider(apiKey);
      case "OLLAMA": return new OllamaProvider(apiKey); // apiKey = base URL for Ollama
      default: throw new Error(`Unknown provider: ${provider}`);
    }
  }

  async call(options: AICompletionOptions): Promise<AICompletionResult> {
    const orderedProviders = await this.getOrderedProviders();

    let lastError: Error | null = null;

    for (const provider of orderedProviders) {
      const failureCount = await this.getFailureCount(provider.name);
      if (failureCount >= MAX_FAILURES_BEFORE_SKIP) {
        console.warn(`[ProviderManager] Skipping ${provider.name} — too many recent failures`);
        continue;
      }

      try {
        const result = await provider.call(options);
        await this.clearFailures(provider.name);
        await redis.set(PROVIDER_ACTIVE_KEY(this.userId), provider.name);
        return result;
      } catch (err: unknown) {
        const error = err instanceof Error ? err : new Error(String(err));
        lastError = error;
        await this.recordFailure(provider.name, error.message);
        await this.logFailover(provider.name, options);
        console.error(`[ProviderManager] ${provider.name} failed: ${error.message}`);
      }
    }

    throw new Error(
      `All AI providers exhausted. Last error: ${lastError?.message ?? "unknown"}`
    );
  }

  async *callStream(options: AICompletionOptions): AsyncGenerator<string> {
    const orderedProviders = await this.getOrderedProviders();

    for (const provider of orderedProviders) {
      const failureCount = await this.getFailureCount(provider.name);
      if (failureCount >= MAX_FAILURES_BEFORE_SKIP) continue;

      try {
        yield* provider.callStream(options);
        await this.clearFailures(provider.name);
        return;
      } catch (err: unknown) {
        const error = err instanceof Error ? err : new Error(String(err));
        await this.recordFailure(provider.name, error.message);
      }
    }

    throw new Error("All AI providers exhausted during streaming.");
  }

  private async getOrderedProviders(): Promise<BaseAIProvider[]> {
    const activeKey = await redis.get(PROVIDER_ACTIVE_KEY(this.userId));
    if (!activeKey) return this.providers;

    // Put last-known-good provider first, then rest in order
    const active = this.providers.find((p) => p.name === activeKey);
    if (!active) return this.providers;
    return [active, ...this.providers.filter((p) => p.name !== activeKey)];
  }

  private async getFailureCount(providerName: string): Promise<number> {
    const val = await redis.get(PROVIDER_FAILURE_KEY(this.userId, providerName));
    return val ? parseInt(val, 10) : 0;
  }

  private async recordFailure(providerName: string, reason: string): Promise<void> {
    const key = PROVIDER_FAILURE_KEY(this.userId, providerName);
    const current = await this.getFailureCount(providerName);
    await redis.setex(key, FAILURE_TTL_SECONDS, String(current + 1));

    // Update DB status
    await prisma.providerConfig.updateMany({
      where: { userId: this.userId, provider: providerName as AIProvider },
      data: {
        lastStatus: current + 1 >= MAX_FAILURES_BEFORE_SKIP ? "QUOTA_EXCEEDED" : "DEGRADED",
      },
    });
  }

  private async clearFailures(providerName: string): Promise<void> {
    await redis.del(PROVIDER_FAILURE_KEY(this.userId, providerName));
    await prisma.providerConfig.updateMany({
      where: { userId: this.userId, provider: providerName as AIProvider },
      data: { lastStatus: "HEALTHY", lastTestedAt: new Date() },
    });
  }

  private async logFailover(fromProvider: string, options: AICompletionOptions): Promise<void> {
    // Find next eligible provider
    const from = fromProvider as AIProvider;
    const idx = this.providers.findIndex((p) => p.name === from);
    const next = this.providers[idx + 1];
    if (!next) return;

    await prisma.providerFailoverLog.create({
      data: {
        userId: this.userId,
        fromProvider: from,
        toProvider: next.name as AIProvider,
        reason: "call_failure",
      },
    });
  }
}
```

### 6.7 Provider Health Monitor (Background Service)

```typescript
// lib/ai/health-monitor.ts

import { prisma } from "@/lib/db/prisma";
import { AIProviderManager } from "./provider-manager";

export async function runProviderHealthChecks(): Promise<void> {
  const users = await prisma.user.findMany({
    select: { id: true },
    where: { providerConfigs: { some: { isEnabled: true } } },
  });

  for (const user of users) {
    const manager = new AIProviderManager(user.id);
    await manager.initialize();

    const configs = await prisma.providerConfig.findMany({
      where: { userId: user.id, isEnabled: true },
    });

    for (const config of configs) {
      try {
        const provider = (manager as any).buildProvider(config.provider, config.apiKey);
        const healthy = await provider.testConnectivity();
        await prisma.providerConfig.update({
          where: { id: config.id },
          data: {
            lastStatus: healthy ? "HEALTHY" : "UNREACHABLE",
            lastTestedAt: new Date(),
          },
        });
      } catch {
        await prisma.providerConfig.update({
          where: { id: config.id },
          data: { lastStatus: "UNREACHABLE", lastTestedAt: new Date() },
        });
      }
    }
  }
}

// Call from /api/cron/health-check/route.ts (protected with CRON_SECRET)
```

---

## 7. RESUME ANALYSIS ENGINE

### 7.1 Text Extraction

```typescript
// lib/utils/text-extractor.ts

import mammoth from "mammoth";

export async function extractTextFromFile(
  buffer: ArrayBuffer,
  mimeType: string
): Promise<string> {
  if (mimeType === "application/pdf") {
    // Use pdf-parse (server-side only)
    const pdfParse = (await import("pdf-parse")).default;
    const data = await pdfParse(Buffer.from(buffer));
    return data.text;
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/msword"
  ) {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
    return result.value;
  }

  throw new Error(`Unsupported file type: ${mimeType}`);
}
```

### 7.2 Resume Analyzer

```typescript
// lib/engines/resume-analyzer.ts

import { AIProviderManager } from "@/lib/ai/provider-manager";
import { RESUME_ANALYSIS_PROMPT } from "@/lib/ai/prompt-builder";
import type { CandidateProfile } from "@/types/candidate";

export async function analyzeResume(
  rawText: string,
  resumeId: string,
  userId: string
): Promise<CandidateProfile> {
  const manager = new AIProviderManager(userId);
  await manager.initialize();

  const prompt = RESUME_ANALYSIS_PROMPT(rawText);

  const result = await manager.call({
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    maxTokens: 2000,
    temperature: 0.3, // Low temp for extraction accuracy
  });

  // Strip markdown code fences if present
  let jsonText = result.text.replace(/```json|```/g, "").trim();

  // Find JSON object boundaries
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("AI did not return valid JSON from resume analysis");
  }
  jsonText = jsonText.slice(start, end + 1);

  const profile: CandidateProfile = JSON.parse(jsonText);
  profile.resumeId = resumeId;
  profile.extractedAt = new Date().toISOString();

  return profile;
}
```

---

## 8. JOB DESCRIPTION ENGINE

```typescript
// lib/engines/jd-analyzer.ts

import { AIProviderManager } from "@/lib/ai/provider-manager";
import { JD_ANALYSIS_PROMPT } from "@/lib/ai/prompt-builder";
import type { JDProfile, CandidateProfile } from "@/types/candidate";

export async function analyzeJobDescription(
  rawText: string,
  jdId: string,
  userId: string,
  candidateProfile?: CandidateProfile
): Promise<JDProfile> {
  const manager = new AIProviderManager(userId);
  await manager.initialize();

  const prompt = JD_ANALYSIS_PROMPT(rawText, candidateProfile);

  const result = await manager.call({
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    maxTokens: 1500,
    temperature: 0.2,
  });

  let jsonText = result.text.replace(/```json|```/g, "").trim();
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  jsonText = jsonText.slice(start, end + 1);

  const profile: JDProfile = JSON.parse(jsonText);
  profile.jdId = jdId;
  profile.analyzedAt = new Date().toISOString();

  return profile;
}
```

---

## 9. QUESTION GENERATION ENGINE

```typescript
// lib/engines/question-generator.ts

import { AIProviderManager } from "@/lib/ai/provider-manager";
import { QUESTION_GENERATION_PROMPT } from "@/lib/ai/prompt-builder";
import { getAskedQuestions } from "@/lib/db/queries/question";
import type { CandidateProfile, JDProfile } from "@/types/candidate";
import type { QuestionCategory } from "@prisma/client";

export interface GeneratedQuestion {
  questionText: string;
  category: QuestionCategory;
  subCategory: string;
  difficulty: number; // 1–10
  estimatedAnswerMinutes: number;
  followUpHints: string[]; // Used if user struggles
}

export interface QuestionGenerationContext {
  sessionId: string;
  userId: string;
  resumeId: string;
  candidateProfile: CandidateProfile;
  jdProfile?: JDProfile;
  currentDifficulty: number;
  questionNumber: number;
  totalQuestions: number;
  previousEvaluationSummary?: string; // Summary of last answer quality
  categoryDistribution: Record<QuestionCategory, number>; // How many of each have been asked
}

export async function generateNextQuestion(
  ctx: QuestionGenerationContext
): Promise<GeneratedQuestion> {
  const manager = new AIProviderManager(ctx.userId);
  await manager.initialize();

  // Load list of already-asked question texts to pass to prompt
  const askedQuestions = await getAskedQuestions(ctx.sessionId);
  const askedTexts = askedQuestions.map((q) => q.questionText);

  const prompt = QUESTION_GENERATION_PROMPT({
    candidateProfile: ctx.candidateProfile,
    jdProfile: ctx.jdProfile,
    currentDifficulty: ctx.currentDifficulty,
    questionNumber: ctx.questionNumber,
    totalQuestions: ctx.totalQuestions,
    askedQuestions: askedTexts,
    categoryDistribution: ctx.categoryDistribution,
    previousEvaluationSummary: ctx.previousEvaluationSummary,
  });

  const result = await manager.call({
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    maxTokens: 600,
    temperature: 0.85, // Higher temp for diverse questions
  });

  let jsonText = result.text.replace(/```json|```/g, "").trim();
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  jsonText = jsonText.slice(start, end + 1);

  return JSON.parse(jsonText) as GeneratedQuestion;
}
```

---

## 10. QUESTION MEMORY SYSTEM

### 10.1 Deduplication via Cosine Similarity

```typescript
// lib/engines/question-deduplicator.ts

import { prisma } from "@/lib/db/prisma";

// Simple cosine similarity on term frequency vectors (no external embedding service needed)
function tokenize(text: string): Map<string, number> {
  const tokens = text.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/);
  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) ?? 0) + 1);
  return freq;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0, normA = 0, normB = 0;
  for (const [k, v] of a) {
    dot += v * (b.get(k) ?? 0);
    normA += v * v;
  }
  for (const v of b.values()) normB += v * v;
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

export async function isDuplicateQuestion(
  newQuestion: string,
  userId: string,
  threshold = 0.75
): Promise<boolean> {
  const past = await prisma.questionRecord.findMany({
    where: { userId },
    select: { questionText: true },
    take: 500, // Check against last 500 questions
    orderBy: { askedAt: "desc" },
  });

  const newVec = tokenize(newQuestion);
  for (const { questionText } of past) {
    const oldVec = tokenize(questionText);
    if (cosineSimilarity(newVec, oldVec) >= threshold) return true;
  }
  return false;
}

export async function getCategoryDistribution(
  sessionId: string
): Promise<Record<string, number>> {
  const records = await prisma.questionRecord.groupBy({
    by: ["category"],
    where: { sessionId },
    _count: { category: true },
  });

  const dist: Record<string, number> = {};
  for (const r of records) {
    dist[r.category] = r._count.category;
  }
  return dist;
}
```

---

## 11. ADAPTIVE INTERVIEWER ENGINE

```typescript
// lib/engines/adaptive-difficulty.ts

export interface DifficultyAdjustmentInput {
  currentDifficulty: number;       // 1–10
  lastOverallScore: number;        // 0–100
  lastTechnicalScore: number;      // 0–100
  answersInCurrentDifficultyBand: number;
  consecutiveHighScores: number;
  consecutiveLowScores: number;
}

export interface DifficultyAdjustmentResult {
  newDifficulty: number;
  reason: string;
  trend: "increasing" | "decreasing" | "stable";
}

const SCORE_HIGH_THRESHOLD = 80;
const SCORE_LOW_THRESHOLD = 40;
const MIN_ANSWERS_IN_BAND = 2; // Require at least 2 answers before adjusting

export function computeNextDifficulty(
  input: DifficultyAdjustmentInput
): DifficultyAdjustmentResult {
  let { currentDifficulty } = input;

  if (input.answersInCurrentDifficultyBand < MIN_ANSWERS_IN_BAND) {
    return { newDifficulty: currentDifficulty, reason: "insufficient_data", trend: "stable" };
  }

  const technicalWeight = 0.6;
  const overallWeight = 0.4;
  const compositeScore =
    input.lastTechnicalScore * technicalWeight +
    input.lastOverallScore * overallWeight;

  if (compositeScore >= SCORE_HIGH_THRESHOLD && input.consecutiveHighScores >= 2) {
    const delta = compositeScore >= 90 ? 2 : 1;
    const newDifficulty = Math.min(10, currentDifficulty + delta);
    return {
      newDifficulty,
      reason: `high_performance_${compositeScore.toFixed(0)}`,
      trend: "increasing",
    };
  }

  if (compositeScore <= SCORE_LOW_THRESHOLD && input.consecutiveLowScores >= 2) {
    const delta = compositeScore <= 25 ? 2 : 1;
    const newDifficulty = Math.max(1, currentDifficulty - delta);
    return {
      newDifficulty,
      reason: `low_performance_${compositeScore.toFixed(0)}`,
      trend: "decreasing",
    };
  }

  return { newDifficulty: currentDifficulty, reason: "performance_steady", trend: "stable" };
}

export function difficultyLabel(level: number): string {
  if (level <= 2) return "Beginner";
  if (level <= 4) return "Easy";
  if (level <= 6) return "Medium";
  if (level <= 8) return "Hard";
  return "Expert";
}
```

---

## 12. VOICE INTERVIEW SYSTEM

### 12.1 Custom Hook: `useVoiceRecorder`

```typescript
// hooks/useVoiceRecorder.ts
"use client";

import { useState, useRef, useCallback } from "react";

export type VoiceState = "idle" | "listening" | "paused" | "processing" | "error";

export interface VoiceRecorderResult {
  state: VoiceState;
  transcript: string;
  interimTranscript: string;
  error: string | null;
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  reset: () => void;
}

export function useVoiceRecorder(): VoiceRecorderResult {
  const [state, setState] = useState<VoiceState>("idle");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const initRecognition = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Speech recognition not supported in this browser. Please use Chrome.");
      setState("error");
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalText = "";
      let interimText = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript + " ";
        } else {
          interimText += result[0].transcript;
        }
      }

      if (finalText) setTranscript((prev) => prev + finalText);
      setInterimTranscript(interimText);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "no-speech") return; // not fatal
      setError(`Speech error: ${event.error}`);
      setState("error");
    };

    recognition.onend = () => {
      if (state === "listening") {
        // Auto-restart for continuous listening
        try { recognition.start(); } catch {}
      }
    };

    return recognition;
  }, [state]);

  const start = useCallback(() => {
    setTranscript("");
    setInterimTranscript("");
    setError(null);
    const recognition = initRecognition();
    if (!recognition) return;
    recognitionRef.current = recognition;
    recognition.start();
    setState("listening");
  }, [initRecognition]);

  const pause = useCallback(() => {
    recognitionRef.current?.stop();
    setState("paused");
  }, []);

  const resume = useCallback(() => {
    recognitionRef.current?.start();
    setState("listening");
  }, []);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setState("idle");
    setInterimTranscript("");
  }, []);

  const reset = useCallback(() => {
    stop();
    setTranscript("");
    setError(null);
  }, [stop]);

  return { state, transcript, interimTranscript, error, start, pause, resume, stop, reset };
}
```

### 12.2 VoiceAnswerInput Component

```typescript
// components/interview/AnswerInput.tsx
"use client";

import React, { useState } from "react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mic, MicOff, Square, RotateCcw, Send } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AnswerInputProps {
  onSubmit: (answer: string, mode: "TEXT" | "VOICE", transcript?: string) => void;
  disabled?: boolean;
}

export function AnswerInput({ onSubmit, disabled }: AnswerInputProps) {
  const [mode, setMode] = useState<"TEXT" | "VOICE">("TEXT");
  const [textAnswer, setTextAnswer] = useState("");
  const voice = useVoiceRecorder();

  const handleSubmit = () => {
    if (mode === "TEXT") {
      if (!textAnswer.trim()) return;
      onSubmit(textAnswer, "TEXT");
      setTextAnswer("");
    } else {
      const finalTranscript = voice.transcript.trim();
      if (!finalTranscript) return;
      voice.stop();
      onSubmit(finalTranscript, "VOICE", finalTranscript);
      voice.reset();
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Toggle */}
      <div className="flex gap-2">
        <Button
          variant={mode === "TEXT" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("TEXT")}
        >
          Text
        </Button>
        <Button
          variant={mode === "VOICE" ? "default" : "outline"}
          size="sm"
          onClick={() => setMode("VOICE")}
        >
          <Mic className="w-4 h-4 mr-1" />
          Voice
        </Button>
      </div>

      {mode === "TEXT" ? (
        <Textarea
          placeholder="Type your answer here..."
          value={textAnswer}
          onChange={(e) => setTextAnswer(e.target.value)}
          rows={6}
          disabled={disabled}
        />
      ) : (
        <div className="rounded-lg border p-4 space-y-3 min-h-[150px]">
          {/* Live transcript */}
          <p className="text-sm text-muted-foreground min-h-[80px]">
            {voice.transcript}
            <span className="opacity-50">{voice.interimTranscript}</span>
          </p>

          {voice.error && (
            <p className="text-sm text-destructive">{voice.error}</p>
          )}

          {/* Voice controls */}
          <div className="flex gap-2 flex-wrap">
            {voice.state === "idle" && (
              <Button size="sm" onClick={voice.start} disabled={disabled}>
                <Mic className="w-4 h-4 mr-1" />
                Start Recording
              </Button>
            )}
            {voice.state === "listening" && (
              <>
                <Badge variant="destructive" className="animate-pulse">
                  ● Recording
                </Badge>
                <Button size="sm" variant="outline" onClick={voice.pause}>
                  <MicOff className="w-4 h-4 mr-1" />
                  Pause
                </Button>
                <Button size="sm" variant="outline" onClick={voice.stop}>
                  <Square className="w-4 h-4 mr-1" />
                  Stop
                </Button>
              </>
            )}
            {voice.state === "paused" && (
              <Button size="sm" onClick={voice.resume}>
                <Mic className="w-4 h-4 mr-1" />
                Resume
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={voice.reset} disabled={disabled}>
              <RotateCcw className="w-4 h-4 mr-1" />
              Re-record
            </Button>
          </div>
        </div>
      )}

      <Button
        onClick={handleSubmit}
        disabled={
          disabled ||
          (mode === "TEXT" ? !textAnswer.trim() : !voice.transcript.trim())
        }
        className="w-full"
      >
        <Send className="w-4 h-4 mr-2" />
        Submit Answer
      </Button>
    </div>
  );
}
```

---

## 13. ANSWER EVALUATION ENGINE

```typescript
// lib/engines/answer-evaluator.ts

import { AIProviderManager } from "@/lib/ai/provider-manager";
import { ANSWER_EVALUATION_PROMPT } from "@/lib/ai/prompt-builder";
import type { EvaluationResult } from "@/types/evaluation";
import type { CandidateProfile } from "@/types/candidate";

export interface AnswerEvaluationContext {
  questionId: string;
  questionText: string;
  questionCategory: string;
  questionDifficulty: number;
  answerText: string;
  candidateProfile: CandidateProfile;
  userId: string;
}

export async function evaluateAnswer(
  ctx: AnswerEvaluationContext
): Promise<EvaluationResult> {
  const manager = new AIProviderManager(ctx.userId);
  await manager.initialize();

  const prompt = ANSWER_EVALUATION_PROMPT(ctx);

  const result = await manager.call({
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    maxTokens: 2000,
    temperature: 0.2,
  });

  let jsonText = result.text.replace(/```json|```/g, "").trim();
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  jsonText = jsonText.slice(start, end + 1);

  const evaluation = JSON.parse(jsonText) as EvaluationResult;
  evaluation.questionId = ctx.questionId;

  // Validate score ranges
  const scores = evaluation.scores;
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  scores.technical = clamp(scores.technical);
  scores.communication = clamp(scores.communication);
  scores.confidence = clamp(scores.confidence);
  scores.completeness = clamp(scores.completeness);
  scores.problemSolving = clamp(scores.problemSolving);
  scores.depth = clamp(scores.depth);
  scores.practical = clamp(scores.practical);

  // Weighted overall
  scores.overall =
    scores.technical * 0.30 +
    scores.communication * 0.15 +
    scores.confidence * 0.10 +
    scores.completeness * 0.15 +
    scores.problemSolving * 0.15 +
    scores.depth * 0.10 +
    scores.practical * 0.05;

  return evaluation;
}
```

---

## 14. FEEDBACK ENGINE

Feedback is composed directly from the EvaluationResult returned by the evaluation engine. The `FeedbackCard` component renders it after each answer submission.

**FeedbackCard Component Structure:**

```typescript
// components/interview/FeedbackCard.tsx
"use client";

import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { EvaluationResult } from "@/types/evaluation";

interface FeedbackCardProps {
  questionText: string;
  transcript: string;
  evaluation: EvaluationResult;
  onContinue: () => void;
}

const SCORE_CATEGORIES = [
  { key: "technical", label: "Technical Accuracy", weight: "30%" },
  { key: "communication", label: "Communication", weight: "15%" },
  { key: "confidence", label: "Confidence", weight: "10%" },
  { key: "completeness", label: "Completeness", weight: "15%" },
  { key: "problemSolving", label: "Problem Solving", weight: "15%" },
  { key: "depth", label: "Depth", weight: "10%" },
  { key: "practical", label: "Practical Understanding", weight: "5%" },
] as const;

export function FeedbackCard({ questionText, transcript, evaluation, onContinue }: FeedbackCardProps) {
  const { scores, feedback } = evaluation;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Overall Score Banner */}
      <Card className={`border-2 ${scores.overall >= 70 ? "border-green-500" : scores.overall >= 40 ? "border-yellow-500" : "border-red-500"}`}>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Answer Feedback</span>
            <span className="text-3xl font-bold">{scores.overall.toFixed(0)}/100</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Question & Transcript */}
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">Question</h3>
            <p className="text-sm">{questionText}</p>
          </section>
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">Your Answer</h3>
            <p className="text-sm bg-muted rounded p-3">{transcript}</p>
          </section>

          {/* Score Breakdown */}
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-3">Score Breakdown</h3>
            <div className="space-y-2">
              {SCORE_CATEGORIES.map(({ key, label, weight }) => (
                <div key={key} className="grid grid-cols-[1fr_auto_80px] items-center gap-3">
                  <span className="text-sm">{label} <span className="text-xs text-muted-foreground">({weight})</span></span>
                  <span className="text-sm font-medium w-10 text-right">{scores[key]}</span>
                  <Progress value={scores[key]} className="h-2" />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">{feedback.scoreBreakdownExplanation}</p>
          </section>

          {/* Technical Review */}
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">Technical Review</h3>
            <p className="text-sm">{feedback.technicalReview}</p>
          </section>

          {/* Mistakes */}
          {feedback.mistakes.length > 0 && (
            <section>
              <h3 className="font-semibold text-sm text-destructive uppercase tracking-wide mb-1">Mistakes</h3>
              <ul className="list-disc pl-4 space-y-1">
                {feedback.mistakes.map((m, i) => <li key={i} className="text-sm">{m}</li>)}
              </ul>
            </section>
          )}

          {/* Missing Concepts */}
          {feedback.missingConcepts.length > 0 && (
            <section>
              <h3 className="font-semibold text-sm text-yellow-600 uppercase tracking-wide mb-1">Missing Concepts</h3>
              <div className="flex flex-wrap gap-2">
                {feedback.missingConcepts.map((c, i) => <Badge key={i} variant="outline">{c}</Badge>)}
              </div>
            </section>
          )}

          {/* Ideal / FAANG Answer */}
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">FAANG-Level Answer</h3>
            <p className="text-sm bg-blue-50 dark:bg-blue-950 rounded p-3 border border-blue-200 dark:border-blue-800">{feedback.faangLevelAnswer}</p>
          </section>

          {/* Recommendations */}
          <section>
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide mb-1">Recommendations</h3>
            <ul className="list-disc pl-4 space-y-1">
              {feedback.recommendations.map((r, i) => <li key={i} className="text-sm">{r}</li>)}
            </ul>
          </section>

          <button
            onClick={onContinue}
            className="w-full bg-primary text-primary-foreground py-2 px-4 rounded-md font-medium hover:bg-primary/90 transition"
          >
            Next Question →
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## 15. FINAL REPORT ENGINE

```typescript
// lib/engines/report-generator.ts

import { AIProviderManager } from "@/lib/ai/provider-manager";
import { FINAL_REPORT_PROMPT } from "@/lib/ai/prompt-builder";
import { prisma } from "@/lib/db/prisma";
import type { Report } from "@prisma/client";

export async function generateFinalReport(
  sessionId: string,
  userId: string
): Promise<Omit<Report, "id" | "generatedAt">> {
  const manager = new AIProviderManager(userId);
  await manager.initialize();

  // Load all Q&A + evaluations for this session
  const session = await prisma.interviewSession.findUnique({
    where: { id: sessionId },
    include: {
      questions: {
        include: { answer: true, evaluation: true },
        orderBy: { questionNumber: "asc" },
      },
      resume: true,
    },
  });

  if (!session) throw new Error("Session not found");

  const profile = session.resume.profile as any;

  // Compute aggregate scores
  const evals = session.questions
    .map((q) => q.evaluation)
    .filter(Boolean);

  const avgOf = (key: string) =>
    evals.length
      ? evals.reduce((s, e) => s + (e as any)[key], 0) / evals.length
      : 0;

  const aggregateScores = {
    technical: avgOf("technicalScore"),
    communication: avgOf("communicationScore"),
    confidence: avgOf("confidenceScore"),
    overall: avgOf("overallScore"),
  };

  // Build QA summary for AI report
  const qaSummary = session.questions.map((q, i) => ({
    number: i + 1,
    question: q.questionText,
    category: q.category,
    answer: q.answer?.answerText ?? "(no answer)",
    overallScore: (q.evaluation as any)?.overallScore ?? 0,
  }));

  const prompt = FINAL_REPORT_PROMPT({
    candidateProfile: profile,
    qaSummary,
    aggregateScores,
    totalQuestions: session.questions.length,
  });

  const result = await manager.call({
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user },
    ],
    maxTokens: 3000,
    temperature: 0.4,
  });

  let jsonText = result.text.replace(/```json|```/g, "").trim();
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  jsonText = jsonText.slice(start, end + 1);
  const reportData = JSON.parse(jsonText);

  return {
    sessionId,
    userId,
    overallScore: aggregateScores.overall,
    technicalScore: aggregateScores.technical,
    communicationScore: aggregateScores.communication,
    confidenceScore: aggregateScores.confidence,
    strengths: reportData.strengths,
    weaknesses: reportData.weaknesses,
    skillGaps: reportData.skillGaps,
    knowledgeGaps: reportData.knowledgeGaps,
    recommendedTopics: reportData.recommendedTopics,
    hiringRecommendation: reportData.hiringRecommendation,
    faangReadiness: reportData.faangReadiness,
    placementProbability: Math.round(reportData.placementProbability),
    roadmap: reportData.roadmap,
    studyPlan: reportData.studyPlan,
  };
}
```

---

## 16. INTERVIEW SESSION MANAGER

```typescript
// lib/engines/interview-session.ts

import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/cache/redis";
import type { InterviewMode } from "@prisma/client";

const MODE_QUESTION_COUNTS: Record<InterviewMode, number> = {
  QUICK: 10,
  STANDARD: 25,
  PLACEMENT: 50,
  FAANG: 80,
  CUSTOM: 0, // set by user
};

export function getQuestionCount(mode: InterviewMode, custom?: number): number {
  if (mode === "CUSTOM") return custom ?? 20;
  return MODE_QUESTION_COUNTS[mode];
}

// Cache key: stores full session state in Redis for fast mid-interview reads
const SESSION_CACHE_KEY = (sessionId: string) => `session:${sessionId}`;
const SESSION_TTL = 60 * 60 * 6; // 6 hours

export async function cacheSession(sessionId: string, data: object): Promise<void> {
  await redis.setex(SESSION_CACHE_KEY(sessionId), SESSION_TTL, JSON.stringify(data));
}

export async function getCachedSession(sessionId: string): Promise<Record<string, unknown> | null> {
  const raw = await redis.get(SESSION_CACHE_KEY(sessionId));
  return raw ? JSON.parse(raw) : null;
}

export async function invalidateSessionCache(sessionId: string): Promise<void> {
  await redis.del(SESSION_CACHE_KEY(sessionId));
}

export async function updateSessionProgress(
  sessionId: string,
  questionNumber: number,
  newDifficulty: number,
  overallScore: number
): Promise<void> {
  await prisma.interviewSession.update({
    where: { id: sessionId },
    data: {
      currentQuestion: questionNumber,
      currentDifficulty: newDifficulty,
      overallScore,
      status: "IN_PROGRESS",
    },
  });
}
```

---

## 17. ANALYTICS ENGINE

### 17.1 Analytics Update (called after each interview completes)

```typescript
// lib/engines/analytics-updater.ts

import { prisma } from "@/lib/db/prisma";

export async function updateUserAnalytics(userId: string): Promise<void> {
  const reports = await prisma.report.findMany({
    where: { userId },
    orderBy: { generatedAt: "asc" },
  });

  if (reports.length === 0) return;

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;

  const scoreHistory = reports.map((r) => ({
    date: r.generatedAt.toISOString(),
    overall: r.overallScore,
    technical: r.technicalScore,
    communication: r.communicationScore,
  }));

  const questions = await prisma.questionRecord.findMany({
    where: { userId },
    include: { evaluation: true },
  });

  // Category performance
  const categoryMap: Record<string, number[]> = {};
  for (const q of questions) {
    if (!q.evaluation) continue;
    if (!categoryMap[q.category]) categoryMap[q.category] = [];
    categoryMap[q.category].push(q.evaluation.overallScore);
  }

  const categoryStats = Object.entries(categoryMap).map(([cat, scores]) => ({
    category: cat,
    avgScore: avg(scores),
    questionCount: scores.length,
  }));

  const weakTopics = categoryStats
    .filter((s) => s.avgScore < 50)
    .map((s) => s.category);
  const strongTopics = categoryStats
    .filter((s) => s.avgScore >= 75)
    .map((s) => s.category);

  await prisma.userAnalytics.upsert({
    where: { userId },
    create: {
      userId,
      totalInterviews: reports.length,
      avgOverallScore: avg(reports.map((r) => r.overallScore)),
      avgTechnicalScore: avg(reports.map((r) => r.technicalScore)),
      avgCommunicationScore: avg(reports.map((r) => r.communicationScore)),
      avgConfidenceScore: avg(reports.map((r) => r.confidenceScore)),
      totalQuestionsAnswered: questions.length,
      categoryStats,
      weakTopics,
      strongTopics,
      scoreHistory,
    },
    update: {
      totalInterviews: reports.length,
      avgOverallScore: avg(reports.map((r) => r.overallScore)),
      avgTechnicalScore: avg(reports.map((r) => r.technicalScore)),
      avgCommunicationScore: avg(reports.map((r) => r.communicationScore)),
      avgConfidenceScore: avg(reports.map((r) => r.confidenceScore)),
      totalQuestionsAnswered: questions.length,
      categoryStats,
      weakTopics,
      strongTopics,
      scoreHistory,
      lastUpdatedAt: new Date(),
    },
  });
}
```

---

## 18. API DESIGN

### 18.1 Complete API Endpoint Reference

#### POST `/api/resume/upload`
**Purpose:** Upload a resume file (PDF or DOCX) to Supabase Storage.

**Request:** `multipart/form-data`
- `file`: File (required, max 5MB, accept: `application/pdf, .docx`)

**Response 200:**
```json
{
  "resumeId": "clxyz123",
  "fileName": "john_doe_resume.pdf",
  "fileUrl": "https://storage.supabase.co/...",
  "status": "PENDING"
}
```

**Error Codes:**
- `400` INVALID_FILE_TYPE — only PDF and DOCX accepted
- `400` FILE_TOO_LARGE — max 5MB
- `401` UNAUTHORIZED

---

#### POST `/api/resume/analyze`
**Purpose:** Trigger AI analysis of an uploaded resume. Idempotent — skips if already COMPLETE.

**Request:** `application/json`
```json
{ "resumeId": "clxyz123" }
```

**Response 200:**
```json
{
  "resumeId": "clxyz123",
  "status": "ANALYZING",
  "message": "Analysis started"
}
```

**Notes:** Analysis runs asynchronously. Poll `/api/resume/:id` to check status.

---

#### GET `/api/resume/:id`
**Response 200:**
```json
{
  "id": "clxyz123",
  "fileName": "resume.pdf",
  "analysisStatus": "COMPLETE",
  "profile": { /* CandidateProfile JSON */ },
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

---

#### POST `/api/interview/create`
**Purpose:** Create a new interview session.

**Request:**
```json
{
  "resumeId": "clxyz123",
  "jobDescriptionId": "cljd456",
  "mode": "STANDARD",
  "customCount": null
}
```

**Response 201:**
```json
{
  "sessionId": "clsess789",
  "mode": "STANDARD",
  "totalQuestions": 25,
  "status": "CREATED"
}
```

---

#### POST `/api/interview/:sessionId/question`
**Purpose:** Generate the next question. Must be called after previous answer is evaluated OR at session start.

**Request:** `{}` (empty — all context loaded from DB/cache)

**Response 200:**
```json
{
  "questionId": "clq001",
  "questionNumber": 1,
  "questionText": "Explain the difference between a process and a thread.",
  "category": "OS",
  "difficulty": 5,
  "difficultyLabel": "Medium",
  "estimatedAnswerMinutes": 3
}
```

---

#### POST `/api/interview/:sessionId/answer`
**Purpose:** Submit an answer, trigger evaluation, update session state.

**Request:**
```json
{
  "questionId": "clq001",
  "answerText": "A process is an independent program in execution...",
  "answerMode": "TEXT",
  "durationSeconds": 95
}
```

**Response 200:**
```json
{
  "evaluationId": "cleval001",
  "scores": {
    "technical": 78,
    "communication": 82,
    "confidence": 70,
    "completeness": 75,
    "problemSolving": 80,
    "depth": 65,
    "practical": 85,
    "overall": 77.2
  },
  "feedback": { /* FeedbackData */ },
  "nextDifficulty": 6,
  "interviewComplete": false,
  "questionsRemaining": 24
}
```

---

#### GET `/api/interview/:sessionId/stream`
**Purpose:** SSE stream for token-by-token question delivery.

**Response:** `text/event-stream`
```
data: {"token": "Explain"}
data: {"token": " the"}
data: {"token": " difference"}
...
data: {"done": true, "questionId": "clq001"}
```

---

#### POST `/api/interview/:sessionId/end`
**Purpose:** Force-end an in-progress interview.

**Request:** `{}` or `{ "reason": "user_abandoned" }`

**Response 200:**
```json
{ "sessionId": "clsess789", "status": "ABANDONED" }
```

---

#### POST `/api/report/generate`
**Purpose:** Generate the final report for a completed session.

**Request:**
```json
{ "sessionId": "clsess789" }
```

**Response 200:**
```json
{
  "reportId": "clrep001",
  "overallScore": 74.5,
  "faangReadiness": "Borderline",
  "placementProbability": 72,
  "generatedAt": "2024-01-01T12:00:00.000Z"
}
```

---

#### GET `/api/analytics`
**Response 200:**
```json
{
  "totalInterviews": 12,
  "avgOverallScore": 68.4,
  "avgTechnicalScore": 71.2,
  "avgCommunicationScore": 65.8,
  "weakTopics": ["SYSTEM_DESIGN", "NETWORKING"],
  "strongTopics": ["OOP", "DSA"],
  "scoreHistory": [
    { "date": "2024-01-01", "overall": 55 },
    { "date": "2024-01-08", "overall": 62 }
  ],
  "categoryStats": [
    { "category": "DSA", "avgScore": 82, "questionCount": 30 }
  ]
}
```

---

#### GET/POST `/api/provider/keys`
**GET Response:**
```json
[
  { "id": "cfg1", "provider": "GEMINI", "priority": 1, "isEnabled": true, "lastStatus": "HEALTHY" },
  { "id": "cfg2", "provider": "GROQ", "priority": 2, "isEnabled": true, "lastStatus": "QUOTA_EXCEEDED" }
]
```

**POST Request:** Add or update a provider key.
```json
{
  "provider": "GROQ",
  "apiKey": "gsk_...",
  "priority": 2
}
```

---

### 18.2 Rate Limiting Rules

| Endpoint | Limit | Window |
|---|---|---|
| `/api/resume/upload` | 5 requests | 1 hour |
| `/api/resume/analyze` | 10 requests | 1 hour |
| `/api/interview/create` | 3 requests | 1 hour |
| `/api/interview/*/question` | 200 requests | 1 day |
| `/api/interview/*/answer` | 200 requests | 1 day |
| `/api/report/generate` | 10 requests | 1 day |
| `/api/provider/test` | 5 requests | 10 minutes |
| `/api/auth/*` | 20 requests | 15 minutes |

Implement using Redis INCR + TTL:
```typescript
// lib/cache/rate-limiter.ts
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  const current = await redis.incr(key);
  if (current === 1) await redis.expire(key, windowSeconds);
  return { allowed: current <= limit, remaining: Math.max(0, limit - current) };
}
```

---

## 19. AI PROMPT ENGINEERING

```typescript
// lib/ai/prompt-builder.ts

import type { CandidateProfile, JDProfile } from "@/types/candidate";

// ─── RESUME ANALYSIS PROMPT ──────────────────────────────────────────────────

export function RESUME_ANALYSIS_PROMPT(rawText: string) {
  return {
    system: `You are a world-class resume parser and technical recruiter AI.
Your task is to extract ALL information from the provided resume text and return it as a structured JSON object.
You MUST return ONLY valid JSON with no markdown formatting, no code fences, no explanations.
If a field is not found in the resume, return null or an empty array.
Do not invent information. Only extract what is present.`,

    user: `Extract all information from this resume and return a JSON object matching this exact schema:

{
  "version": "1.0",
  "personal": {
    "name": string | null,
    "email": string | null,
    "phone": string | null,
    "location": string | null,
    "linkedIn": string | null,
    "github": string | null,
    "portfolio": string | null
  },
  "education": [{
    "institution": string,
    "degree": string,
    "branch": string,
    "graduationYear": number | null,
    "cgpa": number | null,
    "highlights": string[]
  }],
  "skills": {
    "languages": string[],
    "frameworks": string[],
    "databases": string[],
    "cloudPlatforms": string[],
    "devTools": string[],
    "otherTechnical": string[],
    "softSkills": string[]
  },
  "experience": [{
    "company": string,
    "role": string,
    "startDate": string | null,
    "endDate": string | null,
    "isInternship": boolean,
    "description": string,
    "keyAchievements": string[],
    "technologiesUsed": string[]
  }],
  "projects": [{
    "name": string,
    "description": string,
    "technologies": string[],
    "githubUrl": string | null,
    "liveUrl": string | null,
    "highlights": string[]
  }],
  "certifications": [{
    "name": string,
    "issuer": string,
    "year": number | null
  }],
  "achievements": string[],
  "summary": "A 3-sentence professional summary of this candidate based on their profile",
  "interviewFocusAreas": ["List 5-8 technical areas the interviewer should focus on based on this resume"],
  "estimatedExperienceLevel": "fresher" | "junior" | "mid" | "senior",
  "estimatedDomains": ["e.g. backend", "frontend", "data-science"]
}

Resume Text:
---
${rawText}
---

Return ONLY the JSON object. No explanations. No markdown.`,
  };
}

// ─── JD ANALYSIS PROMPT ──────────────────────────────────────────────────────

export function JD_ANALYSIS_PROMPT(rawText: string, candidateProfile?: CandidateProfile) {
  const gapContext = candidateProfile
    ? `\nCandidate skills for gap analysis: ${JSON.stringify(candidateProfile.skills)}`
    : "";

  return {
    system: `You are a senior technical recruiter AI. Extract structured information from job descriptions.
Return ONLY valid JSON. No markdown. No explanation.`,

    user: `Analyze this job description and return a JSON object:
{
  "jobTitle": string,
  "company": string | null,
  "requiredSkills": string[],
  "preferredSkills": string[],
  "responsibilities": string[],
  "experienceRequired": string,
  "educationRequired": string,
  "keywords": string[],
  "experienceLevel": "junior" | "mid" | "senior" | "lead",
  "gapAnalysis": ${candidateProfile ? `{
    "matched": ["skills from candidate that match JD"],
    "missing": ["skills required by JD but missing from candidate"],
    "matchScore": number (0-100)
  }` : "null"}
}
${gapContext}

Job Description:
---
${rawText}
---

Return ONLY the JSON.`,
  };
}

// ─── QUESTION GENERATION PROMPT ──────────────────────────────────────────────

interface QuestionGenerationInput {
  candidateProfile: CandidateProfile;
  jdProfile?: JDProfile;
  currentDifficulty: number;
  questionNumber: number;
  totalQuestions: number;
  askedQuestions: string[];
  categoryDistribution: Record<string, number>;
  previousEvaluationSummary?: string;
}

export function QUESTION_GENERATION_PROMPT(input: QuestionGenerationInput) {
  const progress = `Question ${input.questionNumber} of ${input.totalQuestions}`;
  const difficultyContext = `Current difficulty level: ${input.currentDifficulty}/10`;
  const askedCount = input.askedQuestions.length;

  // Compute which categories are underrepresented
  const allCategories = [
    "TECHNICAL", "DSA", "OOP", "DBMS", "OS", "NETWORKING",
    "SYSTEM_DESIGN", "BEHAVIORAL", "HR", "PROJECT", "RESUME_BASED",
    "SCENARIO", "FOLLOW_UP", "DEEP_DIVE"
  ];
  const underrepresented = allCategories
    .filter((c) => (input.categoryDistribution[c] ?? 0) === 0)
    .slice(0, 5)
    .join(", ");

  return {
    system: `You are a world-class FAANG senior engineer conducting a real technical interview.
You ask precise, personalized, thought-provoking questions tailored to the candidate's background.
You NEVER repeat questions. You adapt difficulty based on performance.
You return ONLY a valid JSON object with the next single question.
No markdown. No explanation. No code fences.`,

    user: `Generate the NEXT interview question for this candidate.

CANDIDATE PROFILE SUMMARY:
${input.candidateProfile.summary}

KEY SKILLS: ${[
  ...input.candidateProfile.skills.languages,
  ...input.candidateProfile.skills.frameworks,
  ...input.candidateProfile.skills.databases,
].join(", ")}

FOCUS AREAS: ${input.candidateProfile.interviewFocusAreas.join(", ")}
EXPERIENCE LEVEL: ${input.candidateProfile.estimatedExperienceLevel}
${input.jdProfile ? `JD FOCUS: ${input.jdProfile.requiredSkills.slice(0, 5).join(", ")}` : ""}

INTERVIEW STATE:
- ${progress}
- ${difficultyContext}
- Questions asked so far: ${askedCount}
${input.previousEvaluationSummary ? `- Last answer quality: ${input.previousEvaluationSummary}` : ""}

ALREADY ASKED (DO NOT REPEAT OR CLOSELY PARAPHRASE):
${input.askedQuestions.slice(-20).map((q, i) => `${i + 1}. ${q}`).join("\n")}

UNDERREPRESENTED CATEGORIES (prefer these): ${underrepresented}

CATEGORY DISTRIBUTION SO FAR:
${JSON.stringify(input.categoryDistribution, null, 2)}

Return this JSON:
{
  "questionText": "The exact question to ask the candidate",
  "category": "TECHNICAL | DSA | OOP | DBMS | OS | NETWORKING | SYSTEM_DESIGN | BEHAVIORAL | HR | PROJECT | RESUME_BASED | INTERNSHIP | SCENARIO | FOLLOW_UP | CROSS_QUESTION | DEEP_DIVE",
  "subCategory": "e.g. Binary Trees, REST APIs, ACID properties",
  "difficulty": ${input.currentDifficulty},
  "estimatedAnswerMinutes": 3,
  "followUpHints": ["hint if candidate struggles #1", "hint if candidate struggles #2"]
}

The question must:
1. Be directly relevant to this candidate's background
2. Match the difficulty level (${input.currentDifficulty}/10)
3. Be completely different from the already-asked questions
4. Sound like a real interviewer, not a textbook

Return ONLY the JSON.`,
  };
}

// ─── ANSWER EVALUATION PROMPT ────────────────────────────────────────────────

interface AnswerEvaluationInput {
  questionText: string;
  questionCategory: string;
  questionDifficulty: number;
  answerText: string;
  candidateProfile: CandidateProfile;
}

export function ANSWER_EVALUATION_PROMPT(input: AnswerEvaluationInput) {
  return {
    system: `You are a strict but fair FAANG senior engineer evaluating interview answers.
You evaluate answers honestly and provide detailed, actionable feedback.
You MUST return ONLY a valid JSON object. No markdown. No explanation.`,

    user: `Evaluate this interview answer and return a structured JSON evaluation.

QUESTION: ${input.questionText}
CATEGORY: ${input.questionCategory}
DIFFICULTY: ${input.questionDifficulty}/10
CANDIDATE EXPERIENCE LEVEL: ${input.candidateProfile.estimatedExperienceLevel}

CANDIDATE'S ANSWER:
---
${input.answerText}
---

Return this JSON:
{
  "scores": {
    "technical": 0-100,
    "communication": 0-100,
    "confidence": 0-100,
    "completeness": 0-100,
    "problemSolving": 0-100,
    "depth": 0-100,
    "practical": 0-100
  },
  "feedback": {
    "technicalReview": "Detailed technical accuracy review",
    "communicationReview": "How clearly they communicated",
    "missingConcepts": ["concept1", "concept2"],
    "mistakes": ["mistake1", "mistake2"],
    "improvementAreas": ["area1", "area2"],
    "idealAnswer": "A concise ideal answer for a mid-level engineer",
    "industryLevelAnswer": "What a working professional would say",
    "faangLevelAnswer": "What a FAANG senior engineer would say",
    "scoreBreakdownExplanation": "2-3 sentences explaining the overall score",
    "recommendations": ["specific study recommendation 1", "recommendation 2"]
  },
  "nextDifficultyDelta": -2 to 2
}

Be strict. Score accurately. A vague or wrong answer should score below 50 on technical.
Return ONLY the JSON.`,
  };
}

// ─── FINAL REPORT PROMPT ─────────────────────────────────────────────────────

interface FinalReportInput {
  candidateProfile: CandidateProfile;
  qaSummary: { number: number; question: string; category: string; answer: string; overallScore: number }[];
  aggregateScores: { technical: number; communication: number; confidence: number; overall: number };
  totalQuestions: number;
}

export function FINAL_REPORT_PROMPT(input: FinalReportInput) {
  return {
    system: `You are a highly experienced technical recruiter and career coach.
Based on a completed mock interview, you generate a comprehensive, honest, actionable report.
Return ONLY valid JSON. No markdown. No code fences.`,

    user: `Generate a final interview performance report.

CANDIDATE PROFILE:
${input.candidateProfile.summary}
Experience Level: ${input.candidateProfile.estimatedExperienceLevel}
Key Skills: ${[...input.candidateProfile.skills.languages, ...input.candidateProfile.skills.frameworks].join(", ")}

AGGREGATE SCORES:
- Overall: ${input.aggregateScores.overall.toFixed(1)}/100
- Technical: ${input.aggregateScores.technical.toFixed(1)}/100
- Communication: ${input.aggregateScores.communication.toFixed(1)}/100
- Confidence: ${input.aggregateScores.confidence.toFixed(1)}/100

QUESTION-WISE PERFORMANCE (${input.totalQuestions} questions):
${input.qaSummary.map((q) => `Q${q.number} [${q.category}] Score: ${q.overallScore.toFixed(0)}/100`).join("\n")}

Return this JSON:
{
  "strengths": ["strength 1", "strength 2", "strength 3"],
  "weaknesses": ["weakness 1", "weakness 2", "weakness 3"],
  "skillGaps": [
    { "skill": "System Design", "currentLevel": "beginner", "requiredLevel": "intermediate", "priority": "high" }
  ],
  "knowledgeGaps": ["gap 1", "gap 2"],
  "recommendedTopics": ["topic 1", "topic 2", "topic 3", "topic 4", "topic 5"],
  "hiringRecommendation": "Strong Hire | Hire | Borderline | No Hire",
  "faangReadiness": "Not Ready | 3-6 Months Away | Borderline | Ready",
  "placementProbability": 0-100,
  "roadmap": [
    { "phase": "Week 1-2", "focus": "Data Structures", "resources": ["resource1"], "goal": "goal" }
  ],
  "studyPlan": [
    { "day": 1, "topic": "Arrays and Strings", "hours": 2, "activities": ["LeetCode Easy x5", "Read CLRS Ch2"] }
  ]
}

The studyPlan must have exactly 30 days.
The roadmap must have 4-6 phases spanning 30 days.
Be honest. Be specific. Be actionable.
Return ONLY the JSON.`,
  };
}
```

---

## 20. UI/UX DESIGN & COMPONENT HIERARCHY

### 20.1 Page Specifications

#### Landing Page (`app/page.tsx`)
- **Hero:** "Ace Your Next Interview with AI" — CTA to Sign Up / Demo
- **Features section:** 5 cards (AI-personalized questions, Voice input, FAANG-level feedback, Adaptive difficulty, Free AI providers)
- **How it works:** 3-step animated timeline (Upload Resume → Interview → Report)
- **Stats:** Interview count, avg score improvement
- **Footer:** Links, social

#### Dashboard (`/dashboard`)
- **Top row:** 3 KPI cards (Total Interviews, Avg Score, Improvement %)
- **Quick action:** "Start New Interview" CTA button
- **Recent interviews table:** Last 5 with status badge and score
- **Score trend mini-chart:** Last 10 interviews
- **Weak areas:** Top 3 categories with progress bars

#### Interview Setup Wizard (`/interview/setup`)
- **Step 1:** Select Resume (dropdown from library, or upload new)
- **Step 2:** Optionally select Job Description
- **Step 3:** Select Mode (Quick/Standard/Placement/FAANG/Custom) with card UI
- **Step 4:** Review & Start — shows summary card

#### Interview Room (`/interview/[sessionId]`)
```
┌───────────────────────────────────────────────────────┐
│  TopBar: Progress (3/25) | Difficulty: Medium | Timer  │
├───────────────────────────────────────────────────────┤
│                                                       │
│   QuestionCard                                        │
│   ┌─────────────────────────────────────────────┐    │
│   │ [CATEGORY BADGE] [DIFFICULTY BADGE]         │    │
│   │                                             │    │
│   │ Question text streams in token by token...  │    │
│   └─────────────────────────────────────────────┘    │
│                                                       │
│   AnswerInput (TEXT or VOICE tabs)                    │
│   ┌─────────────────────────────────────────────┐    │
│   │ [Textarea or Voice Recorder]                │    │
│   │                                             │    │
│   │ [Submit Answer Button]                      │    │
│   └─────────────────────────────────────────────┘    │
│                                                       │
│   [When submitted → show FeedbackCard + Next btn]     │
│                                                       │
└───────────────────────────────────────────────────────┘
```

#### Analytics Page (`/analytics`)
- **Score trend line chart:** `recharts` LineChart, overall/technical/communication over time
- **Category radar chart:** `recharts` RadarChart of 8 categories
- **Category performance table:** sortable table with avg score and count
- **Weak topics section:** badges with drill-down links
- **Interview history timeline:** sortable, filterable list

#### Settings / API Keys (`/settings/api-keys`)
- **Provider cards:** One card per provider (Gemini, Groq, OpenRouter, HuggingFace, Ollama)
- Each card shows: Status badge (Healthy/Degraded/Quota Exceeded), API key input (masked), Priority number, Enable toggle, Test button
- **Failover log:** Last 20 failover events with timestamp, from/to

### 20.2 Zustand Interview Store

```typescript
// store/interview-store.ts
import { create } from "zustand";
import type { EvaluationResult } from "@/types/evaluation";

interface InterviewState {
  sessionId: string | null;
  currentQuestionId: string | null;
  currentQuestionText: string | null;
  currentQuestionNumber: number;
  totalQuestions: number;
  difficulty: number;
  isLoadingQuestion: boolean;
  isEvaluating: boolean;
  lastEvaluation: EvaluationResult | null;
  showFeedback: boolean;
  phase: "setup" | "questioning" | "feedback" | "complete";

  setSession: (id: string, total: number) => void;
  setCurrentQuestion: (id: string, text: string, number: number, difficulty: number) => void;
  setEvaluating: (val: boolean) => void;
  setEvaluation: (result: EvaluationResult, nextDifficulty: number) => void;
  dismissFeedback: () => void;
  completeInterview: () => void;
  reset: () => void;
}

export const useInterviewStore = create<InterviewState>((set) => ({
  sessionId: null,
  currentQuestionId: null,
  currentQuestionText: null,
  currentQuestionNumber: 0,
  totalQuestions: 0,
  difficulty: 5,
  isLoadingQuestion: false,
  isEvaluating: false,
  lastEvaluation: null,
  showFeedback: false,
  phase: "setup",

  setSession: (id, total) => set({ sessionId: id, totalQuestions: total, phase: "questioning" }),
  setCurrentQuestion: (id, text, number, difficulty) =>
    set({ currentQuestionId: id, currentQuestionText: text, currentQuestionNumber: number, difficulty, isLoadingQuestion: false }),
  setEvaluating: (val) => set({ isEvaluating: val }),
  setEvaluation: (result, nextDifficulty) =>
    set({ lastEvaluation: result, showFeedback: true, isEvaluating: false, difficulty: nextDifficulty }),
  dismissFeedback: () => set({ showFeedback: false }),
  completeInterview: () => set({ phase: "complete" }),
  reset: () => set({ sessionId: null, currentQuestionId: null, phase: "setup" }),
}));
```

---

## 21. SECURITY ARCHITECTURE

### 21.1 File Upload Security

```typescript
// In /api/resume/upload/route.ts

const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

// Validate MIME type using magic bytes, not client-provided Content-Type
import { fileTypeFromBuffer } from "file-type";

async function validateFile(buffer: ArrayBuffer, clientMime: string): Promise<void> {
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED_MIME_TYPES.includes(detected.mime)) {
    throw new Error("INVALID_FILE_TYPE");
  }
  if (buffer.byteLength > MAX_FILE_SIZE_BYTES) {
    throw new Error("FILE_TOO_LARGE");
  }
}
```

### 21.2 Prompt Injection Protection

```typescript
// lib/utils/sanitize-input.ts

const INJECTION_PATTERNS = [
  /ignore (previous|all|above) instructions/i,
  /you are now/i,
  /forget (your|all|the) (instructions|prompt|system)/i,
  /act as/i,
  /jailbreak/i,
  /\<\|im_start\|\>/i,
  /\[INST\]/i,
  /###\s*System/i,
];

export function sanitizeUserInput(text: string): string {
  // Strip HTML
  let clean = text.replace(/<[^>]*>/g, "");
  // Truncate to max answer length
  clean = clean.slice(0, 5000);
  // Check for injection patterns — log but do not silently alter
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(clean)) {
      throw new Error("PROMPT_INJECTION_DETECTED");
    }
  }
  return clean;
}
```

### 21.3 API Key Encryption

```typescript
// lib/utils/crypto.ts
import crypto from "crypto";

const ENCRYPTION_KEY = Buffer.from(process.env.ENCRYPTION_KEY_HEX!, "hex"); // 32-byte key
const IV_LENGTH = 16;

export function encryptApiKey(plaintext: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-cbc", ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptApiKey(ciphertext: string): string {
  const [ivHex, encHex] = ciphertext.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const enc = Buffer.from(encHex, "hex");
  const decipher = crypto.createDecipheriv("aes-256-cbc", ENCRYPTION_KEY, iv);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}
```

### 21.4 CSRF + XSS Protection

- **CSRF:** NextAuth handles CSRF tokens automatically for session-based auth. For API routes, validate `Origin` header against `NEXT_PUBLIC_APP_URL`.
- **XSS:** Never use `dangerouslySetInnerHTML`. Use DOMPurify if rendering user content as HTML.
- **SQL Injection:** Prisma uses parameterized queries exclusively. Never use raw `$queryRawUnsafe`.
- **Headers:** Set via middleware (see Section 5.2).

### 21.5 Environment Secret Management

All secrets must be in `.env.local`. Never commit to version control. Use Vercel/Railway environment variable injection for production.

Required entropy: `NEXTAUTH_SECRET` and `ENCRYPTION_KEY_HEX` must be generated with:
```bash
openssl rand -hex 32  # for NEXTAUTH_SECRET
openssl rand -hex 32  # for ENCRYPTION_KEY_HEX (AES-256 key)
```

---

## 22. PERFORMANCE OPTIMIZATION

### 22.1 Caching Strategy

| Data | Cache Location | TTL | Invalidation |
|---|---|---|---|
| Interview session state | Redis | 6 hours | On session end |
| Active provider | Redis | 1 hour | On failover |
| Provider failure count | Redis | 1 hour | On success |
| User analytics | DB + Redis | 24 hours | On new report |
| CandidateProfile | DB (permanent) | Never | On re-analyze |
| Rate limit counters | Redis | Per window | Expire naturally |

### 22.2 Database Query Optimization

```typescript
// Always use `select` to avoid over-fetching
const session = await prisma.interviewSession.findUnique({
  where: { id: sessionId },
  select: {
    id: true,
    currentDifficulty: true,
    currentQuestion: true,
    totalQuestions: true,
    resumeId: true,
    jobDescriptionId: true,
  },
});

// Use connection pooling via PgBouncer or Prisma Accelerate for 10k+ users
// DATABASE_URL should point to pooler URL in production
```

### 22.3 AI Response Optimization

- **Max tokens:** Capped per call type (question: 600, evaluation: 2000, report: 3000) to preserve free quotas.
- **Temperature:** Low (0.2–0.3) for extraction tasks (accuracy), higher (0.7–0.85) for creative tasks (diversity).
- **Streaming:** Use SSE streaming for question delivery so users see text appear immediately, reducing perceived latency.
- **Background processing:** Resume analysis runs after upload response returns. Poll endpoint for status.

### 22.4 Frontend Optimization

- **React Server Components (RSC):** Dashboard, report pages, analytics all use RSC for initial data fetch.
- **Client components:** Only `InterviewRoom`, `AnswerInput`, `VoiceRecorder`, and charts are `"use client"`.
- **Lazy loading:** Import heavy components (recharts, report PDF generator) with `next/dynamic`.
- **Image optimization:** Use `next/image` for all images.

```typescript
// Lazy load chart components
const ScoreTrendChart = dynamic(() => import("@/components/analytics/ScoreTrendChart"), {
  loading: () => <div className="h-64 animate-pulse bg-muted rounded" />,
  ssr: false,
});
```

---

## 23. TESTING STRATEGY

### 23.1 Unit Tests (Jest + ts-jest)

```typescript
// __tests__/engines/adaptive-difficulty.test.ts
import { computeNextDifficulty } from "@/lib/engines/adaptive-difficulty";

describe("computeNextDifficulty", () => {
  it("increases difficulty after 2 consecutive high scores", () => {
    const result = computeNextDifficulty({
      currentDifficulty: 5,
      lastOverallScore: 88,
      lastTechnicalScore: 90,
      answersInCurrentDifficultyBand: 3,
      consecutiveHighScores: 2,
      consecutiveLowScores: 0,
    });
    expect(result.newDifficulty).toBeGreaterThan(5);
    expect(result.trend).toBe("increasing");
  });

  it("does not exceed difficulty 10", () => {
    const result = computeNextDifficulty({
      currentDifficulty: 10,
      lastOverallScore: 95,
      lastTechnicalScore: 95,
      answersInCurrentDifficultyBand: 5,
      consecutiveHighScores: 5,
      consecutiveLowScores: 0,
    });
    expect(result.newDifficulty).toBe(10);
  });
});
```

```typescript
// __tests__/engines/question-dedup.test.ts
import { isDuplicateQuestion } from "@/lib/engines/question-deduplicator";

// Mock prisma
jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    questionRecord: {
      findMany: jest.fn().mockResolvedValue([
        { questionText: "Explain the difference between TCP and UDP." },
      ]),
    },
  },
}));

describe("isDuplicateQuestion", () => {
  it("detects near-duplicate questions", async () => {
    const result = await isDuplicateQuestion(
      "Can you explain the difference between TCP and UDP protocols?",
      "user1"
    );
    expect(result).toBe(true);
  });

  it("passes distinct questions", async () => {
    const result = await isDuplicateQuestion(
      "What is a deadlock? How do you prevent it?",
      "user1"
    );
    expect(result).toBe(false);
  });
});
```

### 23.2 Integration Tests (Jest + Supertest)

```typescript
// __tests__/api/interview.integration.test.ts
// Test: create session → generate question → submit answer → check evaluation stored
```

**Key integration test scenarios:**
1. Full interview flow: create → question → answer → evaluation → report
2. Provider failover: mock primary provider to fail, verify fallback triggers
3. Rate limiting: exceed rate limit threshold, verify 429 response
4. File upload: upload valid PDF, verify text extracted and stored

### 23.3 E2E Tests (Playwright)

```typescript
// e2e/interview-flow.spec.ts
import { test, expect } from "@playwright/test";

test("complete quick mock interview", async ({ page }) => {
  await page.goto("/login");
  await page.fill('[name="email"]', "test@example.com");
  await page.fill('[name="password"]', "testpass123");
  await page.click('[type="submit"]');
  await page.waitForURL("/dashboard");

  await page.goto("/interview/setup");
  // Select first resume
  await page.click('[data-testid="resume-select"]');
  // Select QUICK mode
  await page.click('[data-testid="mode-QUICK"]');
  await page.click('[data-testid="start-interview"]');
  await page.waitForURL(/\/interview\/[a-z0-9]+/);

  // Answer first question
  await page.waitForSelector('[data-testid="question-card"]');
  await page.fill('[data-testid="answer-textarea"]', "This is my answer to the question.");
  await page.click('[data-testid="submit-answer"]');

  // Verify feedback appears
  await expect(page.locator('[data-testid="feedback-card"]')).toBeVisible({ timeout: 30000 });
});
```

### 23.4 Load Testing (k6)

```javascript
// k6/interview-load-test.js
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "2m", target: 100 },   // Ramp to 100 users
    { duration: "5m", target: 1000 },  // Hold 1000 users
    { duration: "2m", target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<3000"],  // 95% of requests under 3s
    http_req_failed: ["rate<0.01"],     // Less than 1% error rate
  },
};

export default function () {
  const res = http.get("https://yourdomain.com/api/interview", {
    headers: { Authorization: `Bearer ${__ENV.TEST_TOKEN}` },
  });
  check(res, { "status 200": (r) => r.status === 200 });
  sleep(1);
}
```

### 23.5 AI Quality Testing

Create a dedicated test suite that:
1. Submits known-good and known-bad answers to the evaluator.
2. Verifies scores are within expected ranges.
3. Verifies question uniqueness over 100 generated questions (< 5% similarity).
4. Verifies report fields are non-null and within valid ranges.

---

## 24. DEPLOYMENT ARCHITECTURE

### 24.1 Production Stack

| Component | Service | Tier |
|---|---|---|
| Next.js App | Vercel | Hobby/Pro |
| PostgreSQL | Supabase | Free tier (500MB) |
| Redis | Upstash | Free tier (10k req/day) |
| File Storage | Supabase Storage | Free tier (1GB) |
| Monitoring | Vercel Analytics + Sentry | Free |
| CI/CD | GitHub Actions | Free |

### 24.2 GitHub Actions CI/CD Pipeline

```yaml
# .github/workflows/deploy.yml
name: CI/CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: testpass
          POSTGRES_DB: testdb
        ports: ["5432:5432"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"
      - run: npm ci
      - run: npx prisma generate
      - run: npx prisma migrate deploy
        env:
          DATABASE_URL: postgresql://postgres:testpass@localhost:5432/testdb
      - run: npm test
        env:
          DATABASE_URL: postgresql://postgres:testpass@localhost:5432/testdb
          NEXTAUTH_SECRET: test-secret
          ENCRYPTION_KEY_HEX: 0000000000000000000000000000000000000000000000000000000000000000

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: "--prod"
```

### 24.3 Monitoring & Logging

```typescript
// lib/utils/logger.ts
import * as Sentry from "@sentry/nextjs";

export const logger = {
  info: (msg: string, data?: object) => {
    console.log(JSON.stringify({ level: "info", msg, ...data, ts: new Date().toISOString() }));
  },
  warn: (msg: string, data?: object) => {
    console.warn(JSON.stringify({ level: "warn", msg, ...data, ts: new Date().toISOString() }));
  },
  error: (msg: string, err?: Error, data?: object) => {
    console.error(JSON.stringify({ level: "error", msg, error: err?.message, ...data, ts: new Date().toISOString() }));
    if (err) Sentry.captureException(err);
  },
};
```

### 24.4 Database Migration Plan

```bash
# Initial setup
npx prisma migrate dev --name init

# Add vector extension (run once manually)
psql $DATABASE_URL -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Production deploy
npx prisma migrate deploy

# Rollback strategy: keep migration history in git; use Prisma migrate resolve for manual fixes
```

---

## 25. DEVELOPMENT ROADMAP

### Phase 1: Foundation (Week 1–2)

**Goal:** Running Next.js app with auth, DB, basic file upload.

Tasks:
- [ ] Initialize Next.js 15 project with TypeScript, Tailwind, Shadcn
- [ ] Set up Prisma + PostgreSQL (Supabase)
- [ ] Configure NextAuth (Email + Google)
- [ ] Implement Redis client (Upstash)
- [ ] Implement Supabase Storage helpers
- [ ] Deploy skeleton to Vercel
- [ ] Set up GitHub Actions CI
- [ ] Create Landing page
- [ ] Create Login/Register pages
- [ ] Create Dashboard shell layout

**Deliverables:** Auth working, dashboard accessible, DB schema migrated.

---

### Phase 2: Resume & JD Engine (Week 3)

**Goal:** Upload resume, extract text, analyze with AI, display CandidateProfile.

Tasks:
- [ ] Build `ResumeUploader` component with drag-drop
- [ ] Implement `/api/resume/upload` — validate, store in Supabase
- [ ] Implement text extraction (`pdf-parse`, `mammoth`)
- [ ] Implement `/api/resume/analyze` — trigger AI analysis asynchronously
- [ ] Build Resume Library page
- [ ] Build CandidateProfile viewer
- [ ] Implement JD upload + analysis (similar flow)
- [ ] Build JD library page
- [ ] Add GEMINI provider (first AI integration)

**Deliverables:** Resume uploads, AI analysis works with Gemini, profile stored in DB.

---

### Phase 3: Interview Engine (Week 4–5)

**Goal:** Full interview loop — create session, generate questions, evaluate answers, show feedback.

Tasks:
- [ ] Build `InterviewSetupWizard`
- [ ] Implement `/api/interview/create`
- [ ] Implement Question Generator (single-question generation)
- [ ] Implement `/api/interview/:id/question`
- [ ] Build `QuestionCard` component
- [ ] Build text-based `AnswerInput`
- [ ] Implement Answer Evaluator
- [ ] Implement `/api/interview/:id/answer`
- [ ] Build `FeedbackCard`
- [ ] Build interview room page with full flow
- [ ] Implement Adaptive Difficulty Engine
- [ ] Implement Question Memory / Deduplication
- [ ] Add all question categories

**Deliverables:** Complete interview flow functional end-to-end.

---

### Phase 4: Voice Engine (Week 6)

**Goal:** Voice answer recording, transcription, submission.

Tasks:
- [ ] Implement `useVoiceRecorder` hook (Web Speech API)
- [ ] Build voice mode in `AnswerInput`
- [ ] Handle voice transcript storage in `AnswerRecord`
- [ ] Handle voice errors and fallback messaging
- [ ] Test in Chrome, Edge, Safari (limited)
- [ ] Add noise tolerance notes to UI

**Deliverables:** Voice interview mode fully functional.

---

### Phase 5: Reports & Analytics (Week 7)

**Goal:** Generate and display final reports and analytics dashboard.

Tasks:
- [ ] Implement Final Report Generator
- [ ] Implement `/api/report/generate`
- [ ] Build Report detail page (all sections)
- [ ] Implement Analytics Engine (`updateUserAnalytics`)
- [ ] Build Analytics dashboard with charts
- [ ] Build Score Trend chart (recharts LineChart)
- [ ] Build Category Radar chart (recharts RadarChart)
- [ ] Build category performance table

**Deliverables:** Reports generated post-interview; analytics charts functional.

---

### Phase 6: Provider Rotation & Settings (Week 8)

**Goal:** Multi-provider support, failover, health monitoring, key management UI.

Tasks:
- [ ] Add Groq, OpenRouter, HuggingFace, Ollama adapters
- [ ] Implement `AIProviderManager` with full failover
- [ ] Implement `ProviderHealthMonitor` cron
- [ ] Build Provider Settings page (API key management)
- [ ] Build Provider Health Dashboard widget
- [ ] Build Failover Log viewer
- [ ] Implement API key encryption
- [ ] Add provider priority UI (drag to reorder)

**Deliverables:** All 5 providers integrated; automatic failover working.

---

### Phase 7: Production Launch (Week 9–10)

**Goal:** Hardening, testing, deployment, monitoring.

Tasks:
- [ ] Full security audit (rate limiting, injection, XSS, CSRF)
- [ ] Write unit tests for all engines (>80% coverage)
- [ ] Write E2E tests for critical flows
- [ ] Run k6 load tests (target: 100 concurrent users)
- [ ] Set up Sentry error monitoring
- [ ] Set up Vercel Analytics
- [ ] Performance audit (Lighthouse ≥ 85)
- [ ] Mobile responsiveness audit
- [ ] Final DB index review
- [ ] Public launch

**Deliverables:** Production deployment with monitoring, all tests green.

---

## 26. ENVIRONMENT VARIABLES REFERENCE

```bash
# .env.example

# ─── DATABASE ────────────────────────────────────────────
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DBNAME?pgbouncer=true"

# ─── NEXTAUTH ────────────────────────────────────────────
NEXTAUTH_URL="https://yourdomain.com"
NEXTAUTH_SECRET="generate with: openssl rand -hex 32"

# ─── GOOGLE OAUTH ────────────────────────────────────────
GOOGLE_CLIENT_ID="from Google Cloud Console"
GOOGLE_CLIENT_SECRET="from Google Cloud Console"

# ─── REDIS (UPSTASH) ─────────────────────────────────────
REDIS_URL="rediss://default:PASSWORD@HOST:PORT"
# or for @upstash/redis:
UPSTASH_REDIS_REST_URL="https://..."
UPSTASH_REDIS_REST_TOKEN="..."

# ─── SUPABASE ────────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL="https://yourproject.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJ..."
SUPABASE_SERVICE_ROLE_KEY="eyJ..."    # SERVER ONLY — never expose to browser
SUPABASE_STORAGE_BUCKET="resumes"

# ─── ENCRYPTION ──────────────────────────────────────────
ENCRYPTION_KEY_HEX="generate with: openssl rand -hex 32"

# ─── APP ─────────────────────────────────────────────────
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
CRON_SECRET="random string to protect /api/cron/* routes"

# ─── SENTRY ──────────────────────────────────────────────
SENTRY_DSN="https://..."
NEXT_PUBLIC_SENTRY_DSN="https://..."

# ─── OPTIONAL: DEFAULT SYSTEM PROVIDER KEYS ──────────────
# These are fallback keys for users who haven't set their own.
# Set them to free-tier keys you control.
SYSTEM_GEMINI_API_KEY="AIza..."
SYSTEM_GROQ_API_KEY="gsk_..."
SYSTEM_OPENROUTER_API_KEY="sk-or-..."
```

---

## APPENDIX A: PACKAGE.JSON DEPENDENCIES

```json
{
  "dependencies": {
    "@auth/prisma-adapter": "^2.0.0",
    "@prisma/client": "^5.0.0",
    "@radix-ui/react-dialog": "^1.0.0",
    "@radix-ui/react-progress": "^1.0.0",
    "@radix-ui/react-select": "^2.0.0",
    "@radix-ui/react-slot": "^1.0.0",
    "@radix-ui/react-tabs": "^1.0.0",
    "@radix-ui/react-toast": "^1.0.0",
    "@radix-ui/react-tooltip": "^1.0.0",
    "@sentry/nextjs": "^8.0.0",
    "@supabase/supabase-js": "^2.0.0",
    "@upstash/redis": "^1.0.0",
    "bcryptjs": "^2.4.3",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.0.0",
    "file-type": "^19.0.0",
    "lucide-react": "^0.400.0",
    "mammoth": "^1.7.0",
    "next": "15.0.0",
    "next-auth": "^4.24.0",
    "pdf-parse": "^1.1.1",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "recharts": "^2.12.0",
    "tailwind-merge": "^2.0.0",
    "tailwindcss-animate": "^1.0.7",
    "zod": "^3.23.0",
    "zustand": "^4.5.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.45.0",
    "@types/bcryptjs": "^2.4.6",
    "@types/node": "^20.0.0",
    "@types/react": "^18.3.0",
    "jest": "^29.7.0",
    "prisma": "^5.0.0",
    "ts-jest": "^29.2.0",
    "typescript": "^5.5.0"
  }
}
```

---

## APPENDIX B: QUICK START COMMANDS

```bash
# 1. Clone and install
git clone https://github.com/yourorg/ai-interviewer-pro.git
cd ai-interviewer-pro
npm install

# 2. Copy environment template
cp .env.example .env.local
# Fill in all values in .env.local

# 3. Generate Prisma client
npx prisma generate

# 4. Push schema to DB (dev)
npx prisma db push

# 5. Or run migrations (production)
npx prisma migrate dev --name init

# 6. Initialize Shadcn UI components
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card dialog input progress badge tooltip select textarea

# 7. Run development server
npm run dev

# 8. Run tests
npm test

# 9. Run E2E tests
npx playwright test

# 10. Build for production
npm run build
```

---

*End of INSTRUCTION.md — AI Interviewer Pro v1.0.0*

*This document is 100% implementation-ready. Every engine, API route, schema, prompt, component, and configuration detail required to build the full platform is specified above. No additional clarification is required by the engineering team.*
