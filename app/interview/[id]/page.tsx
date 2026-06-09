"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Send, Bot, User, Mic, Play, Pause, Square, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface Message {
  role: "assistant" | "user" | "feedback";
  content: string;
  evaluation?: {
    overallScore: number;
    feedbackText: string;
    idealAnswer: string;
  };
}

export default function InterviewRoom() {
  const { id: sessionId } = useParams() as { id: string };
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentQuestionId, setCurrentQuestionId] = useState<string | null>(null);
  const [waitingForNext, setWaitingForNext] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize Interview (Get First Question)
  useEffect(() => {
    const fetchFirstQuestion = async () => {
      try {
        const res = await fetch("/api/interview/next", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        
        const data = await res.json();
        
        if (data.error) {
          setError(data.error);
          return;
        }

        if (data.complete) {
          setMessages([{ role: "assistant", content: "Interview complete! Let's check your feedback on the dashboard." }]);
          return;
        }

        if (data.question) {
          setCurrentQuestionId(data.question.id);
          setMessages([{ role: "assistant", content: data.question.text }]);
        }
      } catch (err) {
        setError("Failed to connect to the interview engine.");
      } finally {
        setLoading(false);
      }
    };

    fetchFirstQuestion();
  }, [sessionId]);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || generating || waitingForNext || !currentQuestionId) return;

    const userText = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userText }]);
    setGenerating(true);

    try {
      // 1. Submit the answer to the evaluation endpoint
      const res = await fetch("/api/interview/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          sessionId, 
          questionId: currentQuestionId, 
          answerText: userText 
        }),
      });
      
      const data = await res.json();
      
      if (data.error) {
        throw new Error(data.error);
      }

      // 2. Display the feedback card
      setMessages(prev => [...prev, { 
        role: "feedback", 
        content: "Evaluation complete",
        evaluation: data.evaluation
      }]);
      
      // 3. Set state to wait for the user to click "Next Question"
      setWaitingForNext(true);
      
    } catch (err: any) {
      setError(err.message || "An error occurred while evaluating your answer");
    } finally {
      setGenerating(false);
    }
  };

  const handleNextQuestion = async () => {
    setWaitingForNext(false);
    setGenerating(true);
    
    try {
      const res = await fetch("/api/interview/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      
      const data = await res.json();
      
      if (data.complete) {
        setMessages(prev => [...prev, { role: "assistant", content: "Great job! That concludes our mock interview. You can view your detailed feedback on the dashboard." }]);
      } else if (data.question) {
        setCurrentQuestionId(data.question.id);
        setMessages(prev => [...prev, { role: "assistant", content: data.question.text }]);
      } else {
        throw new Error(data.error || "Failed to fetch next question");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-black">
        <div className="flex flex-col items-center">
          <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-white text-lg font-medium animate-pulse">AI is preparing your first question...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center bg-black">
        <div className="flex flex-col items-center text-center max-w-md bg-white/5 border border-white/10 p-8 rounded-2xl">
          <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Interview Error</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <Link href="/resumes" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors font-medium">
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-black text-white selection:bg-indigo-500/30">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 hover:bg-white/10 rounded-full transition-colors text-gray-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-lg leading-tight text-white">AI Interviewer</h1>
              <p className="text-xs text-indigo-400 font-medium">Session in progress</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button className="px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-lg transition-colors border border-red-500/20">
            End Session
          </button>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 scroll-smooth bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-black to-black">
        {messages.map((msg, idx) => {
          if (msg.role === "feedback" && msg.evaluation) {
            return (
              <div key={idx} className="flex justify-start w-full my-6">
                <div className="w-full max-w-3xl mx-auto bg-gradient-to-br from-indigo-900/40 to-purple-900/40 border border-indigo-500/30 rounded-2xl p-6 shadow-xl backdrop-blur-sm">
                  <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-4">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <Bot className="w-5 h-5 text-indigo-400" />
                      Instant Feedback
                    </h3>
                    <div className="flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full border border-white/5">
                      <span className="text-sm text-gray-400">Score:</span>
                      <span className={`font-bold ${msg.evaluation.overallScore >= 80 ? 'text-emerald-400' : msg.evaluation.overallScore >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {msg.evaluation.overallScore}/100
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-semibold text-indigo-300 uppercase tracking-wider mb-2">Feedback</h4>
                      <p className="text-gray-300 leading-relaxed text-sm">{msg.evaluation.feedbackText}</p>
                    </div>
                    
                    <div className="bg-black/30 rounded-xl p-4 border border-white/5">
                      <h4 className="text-sm font-semibold text-emerald-400 uppercase tracking-wider mb-2">Ideal Answer</h4>
                      <p className="text-gray-300 leading-relaxed text-sm italic">"{msg.evaluation.idealAnswer}"</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} w-full`}>
              <div className={`flex gap-4 max-w-[85%] sm:max-w-[75%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                {/* Avatar */}
                <div className="flex-shrink-0">
                  {msg.role === "assistant" ? (
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                      <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                      <User className="w-5 h-5 sm:w-6 sm:h-6 text-gray-300" />
                    </div>
                  )}
                </div>
                
                {/* Bubble */}
                <div className={`p-4 sm:p-5 rounded-2xl ${
                  msg.role === "assistant" 
                    ? "bg-white/5 border border-white/10 text-gray-200 rounded-tl-none shadow-sm backdrop-blur-sm leading-relaxed" 
                    : "bg-indigo-600 text-white rounded-tr-none shadow-md leading-relaxed"
                }`}>
                  {msg.content}
                </div>
              </div>
            </div>
          );
        })}
        
        {generating && (
          <div className="flex justify-start w-full">
            <div className="flex gap-4 max-w-[85%] flex-row">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center opacity-50">
                <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/10 text-gray-400 rounded-tl-none flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: "0ms" }}></span>
                <span className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: "150ms" }}></span>
                <span className="w-2 h-2 rounded-full bg-gray-500 animate-bounce" style={{ animationDelay: "300ms" }}></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} className="h-4" />
      </main>

      {/* Input Area */}
      <footer className="p-4 bg-black/80 backdrop-blur-xl border-t border-white/10">
        <div className="max-w-4xl mx-auto relative">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <button type="button" className="absolute left-3 p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-full transition-colors">
              <Mic className="w-5 h-5" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={generating ? "AI is typing..." : waitingForNext ? "Please review feedback and click Next Question" : "Type your answer..."}
              disabled={generating || waitingForNext}
              className="w-full bg-white/5 border border-white/10 text-white rounded-full py-4 pl-14 pr-32 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all placeholder-gray-500 disabled:opacity-50"
              autoFocus
            />
            {waitingForNext ? (
              <button 
                type="button" 
                onClick={handleNextQuestion}
                disabled={generating}
                className="absolute right-2 px-4 py-2 bg-emerald-600 text-white text-sm font-medium rounded-full hover:bg-emerald-500 transition-colors shadow-lg shadow-emerald-500/20"
              >
                Next Question
              </button>
            ) : (
              <button 
                type="submit" 
                disabled={!input.trim() || generating || waitingForNext}
                className="absolute right-2 p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors shadow-lg shadow-indigo-500/20"
              >
                <Send className="w-5 h-5 ml-0.5" />
              </button>
            )}
          </form>
          <div className="text-center mt-3 text-xs text-gray-600">
            Powered by Groq & Gemini AI Engines
          </div>
        </div>
      </footer>
    </div>
  );
}
