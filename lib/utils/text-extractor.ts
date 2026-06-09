// Polyfills for pdf-parse in Next.js 15 / Node environment
if (typeof global.DOMMatrix === "undefined") {
  (global as any).DOMMatrix = class DOMMatrix {};
}
if (typeof global.ImageData === "undefined") {
  (global as any).ImageData = class ImageData {};
}
if (typeof global.Path2D === "undefined") {
  (global as any).Path2D = class Path2D {};
}

const pdfParse = require("pdf-parse/lib/pdf-parse.js");
import mammoth from "mammoth";

/**
 * Extracts raw text from a PDF or DOCX file buffer.
 * @param buffer The file buffer
 * @param fileType The MIME type of the file
 * @returns Extracted text as a string
 */
export async function extractTextFromFile(buffer: Buffer, fileType: string): Promise<string> {
  try {
    if (fileType === "application/pdf") {
      const data = await pdfParse(buffer);
      return data.text;
    } 
    
    if (fileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }

    throw new Error("Unsupported file type");
  } catch (error) {
    console.error("Text extraction failed:", error);
    throw new Error("Failed to extract text from file");
  }
}
