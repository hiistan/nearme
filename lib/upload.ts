"use client"

import { getCloudinaryConfig, getCloudinaryUploadUrl } from "@/lib/cloudinary-config"

/** Upload one image to Cloudinary (unsigned preset) and return its https URL. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files can be uploaded.")
  if (file.size > 10 * 1024 * 1024) throw new Error("That photo is over 10 MB. Choose a smaller one.")
  const { uploadPreset } = getCloudinaryConfig()
  const form = new FormData()
  form.append("file", file)
  form.append("upload_preset", uploadPreset)
  const res = await fetch(getCloudinaryUploadUrl(), { method: "POST", body: form })
  if (!res.ok) throw new Error("The photo didn’t upload. Check your connection and try again.")
  const data = await res.json()
  return data.secure_url as string
}
