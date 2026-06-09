import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { evaluateAnswerWithAI } from "@/lib/ai/answer-evaluator";

export async function POST(req: Request) {
  try {
    const { sessionId, questionId, answerText } = await req.json();

    if (!sessionId || !questionId || !answerText) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // 1. Fetch the session and the question to evaluate against
    const session = await prisma.interviewSession.findUnique({
      where: { id: sessionId },
    });

    const question = await prisma.questionRecord.findUnique({
      where: { id: questionId },
    });

    if (!session || !question) {
      return NextResponse.json({ error: "Session or question not found" }, { status: 404 });
    }

    // Ensure this question belongs to this session
    if (question.sessionId !== session.id) {
      return NextResponse.json({ error: "Question does not belong to this session" }, { status: 400 });
    }

    // 2. Save the AnswerRecord
    const answerRecord = await prisma.answerRecord.create({
      data: {
        questionId: question.id,
        answerText: answerText,
        answerMode: "TEXT", // We assume text for now. Audio handling can be added later.
      },
    });

    // We don't have expectedConcepts in the QuestionRecord schema directly!
    // But wait, we can pass generic expectedConcepts if we didn't save them.
    // In our question generator, we returned them. If we want to evaluate properly, we need to know them.
    // Since our schema doesn't have metadata yet, we'll extract them dynamically or just ask the AI to evaluate the answer based on the question text alone.
    // Let's pass an empty array for now and let the AI figure it out based on the question text.
    const expectedConcepts: string[] = [];

    // 3. Evaluate the answer using AI
    const evaluation = await evaluateAnswerWithAI({
      question: question.questionText,
      expectedConcepts: expectedConcepts,
      userAnswer: answerText,
      difficulty: session.currentDifficulty,
    });

    // 4. Save the EvaluationRecord
    const evaluationRecord = await prisma.evaluationRecord.create({
      data: {
        questionId: question.id,
        technicalScore: evaluation.technicalScore,
        communicationScore: evaluation.communicationScore,
        confidenceScore: evaluation.confidenceScore,
        completenessScore: evaluation.completenessScore,
        problemSolvingScore: evaluation.problemSolvingScore,
        depthScore: evaluation.depthScore,
        practicalScore: evaluation.practicalScore,
        overallScore: evaluation.overallScore,
        feedback: JSON.stringify({
          feedbackText: evaluation.feedbackText,
          idealAnswer: evaluation.idealAnswer,
        }),
      },
    });

    // 5. Adjust Difficulty Dynamically
    let newDifficulty = session.currentDifficulty;
    if (evaluation.overallScore >= 80 && newDifficulty < 10) {
      newDifficulty += 1;
    } else if (evaluation.overallScore <= 50 && newDifficulty > 1) {
      newDifficulty -= 1;
    }

    await prisma.interviewSession.update({
      where: { id: session.id },
      data: { currentDifficulty: newDifficulty },
    });

    // 6. Return the feedback to the user
    return NextResponse.json({
      success: true,
      evaluation: {
        overallScore: evaluation.overallScore,
        feedbackText: evaluation.feedbackText,
        idealAnswer: evaluation.idealAnswer,
        newDifficulty: newDifficulty,
      }
    }, { status: 201 });

  } catch (error: any) {
    console.error("Answer submission error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process answer" },
      { status: 500 }
    );
  }
}
