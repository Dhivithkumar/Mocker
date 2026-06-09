import { createClient } from "@supabase/supabase-js";

// Make sure to set these in your .env.local file
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// We export a singleton instance of the Supabase client
export const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Uploads a file to Supabase Storage and returns the public URL.
 */
export async function uploadResume(file: File): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${Math.random().toString(36).substring(2)}.${fileExt}`;
  const filePath = `resumes/${fileName}`;
  const bucketName = process.env.SUPABASE_STORAGE_BUCKET || "resumes";

  let { error } = await supabase.storage
    .from(bucketName)
    .upload(filePath, file);

  // If the bucket doesn't exist, try to create it first
  if (error && error.message.toLowerCase().includes("bucket not found") || error?.name === "StorageApiError") {
    console.log(`[Storage] Bucket '${bucketName}' might not exist. Attempting to create it...`);
    await supabase.storage.createBucket(bucketName, {
      public: true,
      allowedMimeTypes: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    });
    
    // Retry upload
    const retry = await supabase.storage.from(bucketName).upload(filePath, file);
    error = retry.error;
  }

  if (error) {
    console.error("Supabase upload error:", error);
    throw new Error(`Storage Error: ${error.message}`);
  }

  const { data } = supabase.storage
    .from(bucketName)
    .getPublicUrl(filePath);

  return data.publicUrl;
}
