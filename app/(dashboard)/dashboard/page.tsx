import { ArrowRight, FileText, PlayCircle } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white">Welcome back, Demo User!</h1>
        <p className="mt-2 text-gray-400">Here's an overview of your interview prep progress.</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {/* Stat Card 1 */}
        <div className="rounded-xl border border-white/5 bg-white/5 p-6 shadow-sm transition-all hover:bg-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-400">Resumes Uploaded</h3>
            <FileText className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-4 text-3xl font-semibold text-white">0</p>
        </div>

        {/* Stat Card 2 */}
        <div className="rounded-xl border border-white/5 bg-white/5 p-6 shadow-sm transition-all hover:bg-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-400">Mock Interviews</h3>
            <PlayCircle className="h-4 w-4 text-blue-400" />
          </div>
          <p className="mt-4 text-3xl font-semibold text-white">0</p>
        </div>
        
        {/* Stat Card 3 */}
        <div className="rounded-xl border border-white/5 bg-white/5 p-6 shadow-sm transition-all hover:bg-white/10 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-400">Avg. Score</h3>
            <svg className="h-4 w-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <p className="mt-4 text-3xl font-semibold text-white">- / 100</p>
        </div>
      </div>

      <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/20 blur-[100px] pointer-events-none" />
        <h2 className="text-xl font-semibold text-white relative z-10">Ready for your next interview?</h2>
        <p className="mt-2 text-indigo-200 max-w-2xl relative z-10">
          Upload your resume and a job description to generate a hyper-personalized mock interview session powered by AI.
        </p>
        <div className="mt-6 flex flex-wrap gap-4 relative z-10">
          <Link
            href="/resumes"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Upload Resume <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
