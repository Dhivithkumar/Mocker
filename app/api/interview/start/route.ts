import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export async function POST(req: Request) {
  try {
    const { resumeId } = await req.json();

    if (!resumeId) {
      return NextResponse.json({ error: "Missing resumeId" }, { status: 400 });
    }

    // Verify the resume exists and is analyzed
    const resume = await prisma.resume.findUnique({
      where: { id: resumeId },
    });

    if (!resume || resume.analysisStatus !== "COMPLETE") {
      return NextResponse.json(
        { error: "Resume not found or not fully analyzed yet." },
        { status: 400 }
      );
    }

    // Create a new interview session
    const session = await prisma.interviewSession.create({
      data: {
        resumeId: resume.id,
        status: "CREATED",
        mode: "STANDARD",
        totalQuestions: 5, // We can make this configurable later
        currentDifficulty: 5, // Starts at 5/10
      },
    });

    return NextResponse.json({ success: true, sessionId: session.id }, { status: 201 });
  } catch (error: any) {
    console.error("Failed to start interview:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
