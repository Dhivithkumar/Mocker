import { NextResponse } from "next/server";
import { uploadResume } from "@/lib/storage/supabase-storage";
import { prisma } from "@/lib/db/prisma";
import { extractTextFromFile } from "@/lib/utils/text-extractor";
import { analyzeResumeWithAI } from "@/lib/ai/resume-analyzer";


export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // 1. Upload the file to Supabase Storage
    const fileUrl = await uploadResume(file);

    // 2. Extract text from the file for AI analysis
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const rawText = await extractTextFromFile(buffer, file.type);

    // 3. Create Resume record in PostgreSQL
    const resume = await prisma.resume.create({
      data: {
        fileName: file.name,
        fileUrl: fileUrl,
        rawText: rawText,
        analysisStatus: "PENDING",
      },
    });

    // 5. Trigger AI Analysis asynchronously
    Promise.resolve().then(async () => {
      try {
        await prisma.resume.update({
          where: { id: resume.id },
          data: { analysisStatus: "ANALYZING" },
        });

        const profile = await analyzeResumeWithAI(resume.id, rawText);

        await prisma.resume.update({
          where: { id: resume.id },
          data: {
            profile: JSON.stringify(profile),
            analysisStatus: "COMPLETE",
          },
        });
      } catch (error) {
        console.error("Async Resume Analysis Error:", error);
        await prisma.resume.update({
          where: { id: resume.id },
          data: { analysisStatus: "FAILED" },
        });
      }
    });
    
    return NextResponse.json({ success: true, resume }, { status: 201 });
  } catch (error: any) {
    console.error("Resume upload error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to upload resume" },
      { status: 500 }
    );
  }
}
