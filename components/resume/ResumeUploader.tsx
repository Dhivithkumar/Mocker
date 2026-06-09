"use client";

import { useState, useCallback } from "react";
import { UploadCloud, FileText, CheckCircle2, AlertCircle } from "lucide-react";

export function ResumeUploader() {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setError(null);
    setSuccess(false);

    const droppedFile = e.dataTransfer.files[0];
    if (validateFile(droppedFile)) {
      setFile(droppedFile);
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccess(false);
    const selectedFile = e.target.files?.[0];
    if (selectedFile && validateFile(selectedFile)) {
      setFile(selectedFile);
    }
  };

  const validateFile = (file: File) => {
    const validTypes = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!validTypes.includes(file.type)) {
      setError("Please upload a PDF or DOCX file.");
      return false;
    }
    if (file.size > 5 * 1024 * 1024) { // 5MB
      setError("File size must be less than 5MB.");
      return false;
    }
    return true;
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    
    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to upload resume");
      }

      setSuccess(true);
      setFile(null); // Reset after success
    } catch (err: any) {
      setError(err.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="w-full">
      {!file && !success && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative flex flex-col items-center justify-center w-full h-48 px-4 py-6 border-2 border-dashed rounded-xl transition-colors cursor-pointer bg-black/50 hover:bg-white/5 ${
            isDragging ? "border-indigo-500 bg-indigo-500/10" : "border-white/20"
          }`}
        >
          <input
            type="file"
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            onChange={handleFileChange}
            accept=".pdf,.docx"
          />
          <UploadCloud className={`h-10 w-10 mb-3 ${isDragging ? "text-indigo-400" : "text-gray-500"}`} />
          <p className="mb-2 text-sm text-gray-400">
            <span className="font-semibold text-indigo-400">Click to upload</span> or drag and drop
          </p>
          <p className="text-xs text-gray-500">PDF or DOCX (MAX. 5MB)</p>
        </div>
      )}

      {file && !success && (
        <div className="flex items-center justify-between p-4 border border-white/10 rounded-lg bg-black/50">
          <div className="flex items-center space-x-3 overflow-hidden">
            <FileText className="h-8 w-8 text-indigo-400 flex-shrink-0" />
            <div className="truncate">
              <p className="text-sm font-medium text-white truncate">{file.name}</p>
              <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setFile(null)}
              className="text-sm font-medium text-gray-400 hover:text-white px-3 py-1 transition-colors"
              disabled={uploading}
            >
              Cancel
            </button>
            <button
              onClick={handleUpload}
              disabled={uploading}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 bg-indigo-600 text-white hover:bg-indigo-500 h-9 px-4 disabled:opacity-50"
            >
              {uploading ? "Uploading..." : "Upload"}
            </button>
          </div>
        </div>
      )}

      {success && (
        <div className="flex flex-col items-center justify-center p-6 border border-emerald-500/20 bg-emerald-500/10 rounded-lg">
          <CheckCircle2 className="h-10 w-10 text-emerald-400 mb-3" />
          <h3 className="text-sm font-medium text-emerald-300">Upload Successful!</h3>
          <p className="text-xs text-emerald-200/70 mt-1 mb-4 text-center max-w-xs">
            Your resume has been uploaded and queued for AI analysis.
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="text-sm font-medium text-emerald-400 hover:text-emerald-300 underline underline-offset-2"
          >
            Upload another
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center mt-3 text-sm text-red-400 bg-red-500/10 p-3 rounded-md border border-red-500/20">
          <AlertCircle className="h-4 w-4 mr-2 flex-shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
