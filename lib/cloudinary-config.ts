// Cloudinary configuration for browser uploads.
// Only the cloud name and the UNSIGNED upload preset belong here: this file ships to every visitor.
// Never put the API key or API secret in client code. If they were ever committed, rotate them in
// the Cloudinary dashboard (Settings > API Keys).

export const cloudinaryConfig = {
  cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dhcdhsgax",
  uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "unsigned_preset",
}

export const getCloudinaryUploadUrl = () => `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`

export const getCloudinaryConfig = () => ({
  cloudName: cloudinaryConfig.cloudName,
  uploadPreset: cloudinaryConfig.uploadPreset,
})
