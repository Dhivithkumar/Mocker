import { ResumeUploader } from "@/components/resume/ResumeUploader";
import { FileText, Play, Clock, CheckCircle2, AlertCircle } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { StartInterviewButton } from "./StartInterviewButton";

export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  
  const resumes = await prisma.resume.findMany({
    orderBy: { createdAt: 'desc' },
  });
  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">Resume Library</h1>
        <p className="mt-2 text-gray-400">Upload and manage your resumes for personalized interviews.</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-white/5 bg-white/5 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Upload New Resume</h2>
            <ResumeUploader />
          </div>
          
          {/* Map over uploaded resumes */}
          <div className="rounded-xl border border-white/5 bg-white/5 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-white mb-4">Your Resumes</h2>
            
            {resumes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center bg-black/50 rounded-lg border border-dashed border-white/10">
                <FileText className="h-10 w-10 text-gray-600 mb-3" />
                <h3 className="text-sm font-medium text-gray-300">No resumes uploaded</h3>
                <p className="text-sm text-gray-500 mt-1">Upload a PDF or DOCX file to get started.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {resumes.map((resume) => (
                  <div key={resume.id} className="flex items-center justify-between p-4 bg-black/40 border border-white/5 rounded-lg hover:border-white/10 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="p-2 bg-indigo-500/10 rounded-md border border-indigo-500/20">
                        <FileText className="h-6 w-6 text-indigo-400" />
                      </div>
                      <div>
                        <p className="font-medium text-white">{resume.fileName}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {resume.analysisStatus === 'COMPLETE' && (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                              <CheckCircle2 className="h-3 w-3" /> Analyzed
                            </span>
                          )}
                          {resume.analysisStatus === 'ANALYZING' && (
                            <span className="inline-flex items-center gap-1 text-xs text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-full border border-blue-500/20">
                              <Clock className="h-3 w-3 animate-spin" /> Analyzing...
                            </span>
                          )}
                          {resume.analysisStatus === 'FAILED' && (
                            <span className="inline-flex items-center gap-1 text-xs text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full border border-red-500/20">
                              <AlertCircle className="h-3 w-3" /> Failed
                            </span>
                          )}
                          <span className="text-xs text-gray-500">
                            {new Date(resume.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {resume.analysisStatus === 'COMPLETE' ? (
                        <StartInterviewButton resumeId={resume.id} />
                      ) : (
                        <button disabled className="px-4 py-2 text-sm font-medium text-gray-500 bg-white/5 rounded-lg cursor-not-allowed border border-white/5">
                          Processing
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-white p-6 shadow-sm">
            <h3 className="font-semibold text-indigo-300 mb-2">Why upload a resume?</h3>
            <p className="text-sm text-indigo-200/70 leading-relaxed">
              Our AI analyzes your resume to extract your skills, experience, and projects. 
              This allows us to generate hyper-personalized interview questions tailored exactly to your profile, just like a real recruiter would.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
