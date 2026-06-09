"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { useRouter } from "next/navigation";

export function StartInterviewButton({ resumeId }: { resumeId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleStart = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeId }),
      });
      const data = await res.json();
      
      if (data.sessionId) {
        router.push(`/interview/${data.sessionId}`);
      } else {
        alert(data.error || "Failed to start interview");
        setLoading(false);
      }
    } catch (error) {
      console.error(error);
      alert("An error occurred");
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleStart}
      disabled={loading}
      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-500 transition-colors disabled:opacity-50"
    >
      <Play className="w-4 h-4" />
      {loading ? "Starting..." : "Start Interview"}
    </button>
  );
}
