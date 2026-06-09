import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { generateInterviewQuestion } from "@/lib/ai/question-generator";
import type { CandidateProfile } from "@/types/candidate";

// Helper to decide the next category randomly or sequentially
const CATEGORIES: string[] = [
  "TECHNICAL", "TECHNICAL", "TECHNICAL", // Weighted towards technical
  "BEHAVIORAL",
  "SCENARIO",
  "PROJECT"
];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { sessionId } = body;

    if (!sessionId) {
      return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
    }

    const session = await prisma.interviewSession.findUnique({
      where: { id: sessionId },
      include: {
        resume: true,
      },
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (session.currentQuestion >= session.totalQuestions) {
      return NextResponse.json({ success: true, complete: true });
    }

    const profileStr = session.resume.profile;
    if (!profileStr) {
      return NextResponse.json({ error: "Resume profile is missing" }, { status: 400 });
    }
    
    let profile: CandidateProfile;
    try {
      profile = JSON.parse(profileStr as string);
    } catch (e) {
      return NextResponse.json({ error: "Invalid profile format" }, { status: 500 });
    }

    // --- ANTI-REPETITION LOGIC ---
    // Fetch ALL previous questions ever asked to avoid repetition
    const pastQuestions = await prisma.questionRecord.findMany({
      select: { questionText: true },
    });

    const previouslyAskedQuestions = pastQuestions.map(q => q.questionText);

    // Pick a random category for the next question
    const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];

    console.log(`Generating question... Excluded ${previouslyAskedQuestions.length} past questions to prevent repetition.`);

    // Generate the question via AI
    const generated = await generateInterviewQuestion({
      profile,
      category,
      difficulty: session.currentDifficulty,
      previouslyAskedQuestions,
    });

    // Save the new question to the database
    const newQuestionNum = session.currentQuestion + 1;
    
    // Update session status if this is the first question
    if (session.status === "CREATED") {
      await prisma.interviewSession.update({
        where: { id: session.id },
        data: { status: "IN_PROGRESS", startedAt: new Date() },
      });
    }

    const questionRecord = await prisma.questionRecord.create({
      data: {
        sessionId: session.id,
        resumeId: session.resumeId,
        questionNumber: newQuestionNum,
        questionText: generated.questionText,
        category: category,
        difficulty: session.currentDifficulty,
        // we can store the expected concepts and tips somewhere, perhaps in a separate field or json if the schema supported it. 
        // For now, the schema only has 'questionText'. In a real app we'd add 'metadata: Json' to QuestionRecord.
      },
    });

    // Increment current question count
    await prisma.interviewSession.update({
      where: { id: session.id },
      data: { currentQuestion: newQuestionNum },
    });

    return NextResponse.json({
      success: true,
      question: {
        id: questionRecord.id,
        number: newQuestionNum,
        text: generated.questionText,
        category: category,
        expectedConcepts: generated.expectedConcepts,
        tips: generated.tips,
      }
    }, { status: 201 });

  } catch (error: any) {
    console.error("Next question error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate next question" },
      { status: 500 }
    );
  }
}
