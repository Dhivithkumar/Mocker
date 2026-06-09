import Link from "next/link";
import { ArrowRight, BrainCircuit, Code2, LineChart } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-indigo-500/30">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between p-6 bg-black/50 backdrop-blur-md border-b border-white/5">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-8 h-8 text-indigo-500" />
          <span className="text-xl font-bold tracking-tight">MockAI</span>
        </div>
        <div>
          <Link
            href="/dashboard"
            className="px-6 py-2 text-sm font-medium text-white transition-all bg-indigo-600 rounded-full hover:bg-indigo-500 hover:shadow-[0_0_20px_rgba(99,102,241,0.4)]"
          >
            Go to Dashboard
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <main className="relative flex flex-col items-center justify-center min-h-screen px-4 pt-24 overflow-hidden text-center">
        {/* Background glow effects */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-purple-600/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 mb-8 text-sm font-medium text-indigo-300 border rounded-full bg-indigo-500/10 border-indigo-500/20">
            <span className="relative flex w-2 h-2">
              <span className="absolute inline-flex w-full h-full rounded-full opacity-75 animate-ping bg-indigo-400"></span>
              <span className="relative inline-flex w-2 h-2 rounded-full bg-indigo-500"></span>
            </span>
            Powered by Groq & Gemini
          </div>

          <h1 className="mb-6 text-6xl font-extrabold tracking-tight md:text-8xl">
            Ace your next{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
              tech interview.
            </span>
          </h1>

          <p className="max-w-2xl mx-auto mb-10 text-lg text-gray-400 md:text-xl">
            Upload your resume. Our AI instantly analyzes your profile and generates highly contextual, non-repeating technical questions to prepare you for the real deal.
          </p>

          <div className="flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/dashboard"
              className="group relative inline-flex items-center gap-2 px-8 py-4 text-base font-semibold text-white bg-white/5 border border-white/10 rounded-full overflow-hidden transition-all hover:bg-white/10 hover:border-white/20"
            >
              <div className="absolute inset-0 flex h-full w-full justify-center [transform:skew(-12deg)_translateX(-100%)] group-hover:duration-1000 group-hover:[transform:skew(-12deg)_translateX(100%)]">
                <div className="relative h-full w-8 bg-white/10" />
              </div>
              Start Mock Interview
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Feature grid */}
        <div className="relative z-10 grid max-w-5xl gap-8 mx-auto mt-32 md:grid-cols-3">
          {[
            {
              title: "Contextual Parsing",
              description: "AI extracts skills and experience directly from your PDF.",
              icon: <Code2 className="w-6 h-6 text-indigo-400" />,
            },
            {
              title: "Adaptive Difficulty",
              description: "Questions get harder as you prove your expertise.",
              icon: <LineChart className="w-6 h-6 text-purple-400" />,
            },
            {
              title: "Zero Repetition",
              description: "Our engine remembers past sessions so you never get the same question twice.",
              icon: <BrainCircuit className="w-6 h-6 text-blue-400" />,
            },
          ].map((feature, i) => (
            <div
              key={i}
              className="p-6 text-left transition-colors border rounded-2xl bg-white/5 border-white/5 hover:bg-white/10"
            >
              <div className="p-3 mb-4 rounded-xl bg-black/50 inline-block">
                {feature.icon}
              </div>
              <h3 className="mb-2 text-xl font-semibold">{feature.title}</h3>
              <p className="text-gray-400 leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
