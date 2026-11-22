import { supabase } from "@/integrations/supabase/client";
import { imageFileProblem } from "./images";

/**
 * Uploads a picture to the private media library and records it there. Returns the
 * portal address that is served publicly once published content references it.
 */
export async function uploadImage(file: File, folder = "Uploaded images"): Promise<string> {
  const problem = imageFileProblem(file);
  if (problem) throw new Error(problem);
  let size: { width: number; height: number } | null = null;
  try { const bmp = await createImageBitmap(file); size = { width: bmp.width, height: bmp.height }; bmp.close(); }
  catch { throw new Error(`"${file.name}" could not be read as an image`); }
  const path = crypto.randomUUID() + "-" + file.name.replace(/[^a-z0-9._-]/gi, "_").slice(-80);
  const up = await supabase.storage.from("cms-media").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
  if (up.error) throw new Error(/row-level|policy|unauthor/i.test(up.error.message) ? "You don't have permission to upload pictures." : `Upload failed: ${up.error.message}`);
  const url = `/api/public/cms-media/${path}`;
  const { data: { user } } = await supabase.auth.getUser();
  const r = await supabase.from("cms_media").insert({ name: file.name, url, storage_path: path, width: size.width, height: size.height, size: file.size, mime_type: file.type, folder, created_by: user?.id ?? null });
  if (r.error) throw new Error("The picture was uploaded but could not be added to the media library.");
  return url;
}

/** Uploads several pictures one after another, reporting progress. */
export async function uploadImages(files: File[], folder: string, onProgress?: (done: number, total: number) => void) {
  for (const f of files) { const p = imageFileProblem(f); if (p) throw new Error(p); }
  const urls: string[] = [];
  for (const f of files) { onProgress?.(urls.length, files.length); urls.push(await uploadImage(f, folder)); }
  onProgress?.(urls.length, files.length);
  return urls;
}
