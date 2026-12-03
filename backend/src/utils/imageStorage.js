
const { cloudinary } = require("../config/cloudinary");

const uploadOriginalImage = async (filePath) => {
  if (!filePath) {
    throw new Error("Original image file is missing.");
  }

  return cloudinary.uploader.upload(filePath, {
    folder: "track-my-street/originals",
    resource_type: "image",
  });
};

const uploadAnnotatedImage = async (annotatedImagePath) => {
  const aiServiceUrl = process.env.AI_SERVICE_URL;

  if (!aiServiceUrl) {
    throw new Error("AI_SERVICE_URL is not configured.");
  }

  if (
    typeof annotatedImagePath !== "string" ||
    !annotatedImagePath.startsWith("/results/")
  ) {
    throw new Error("Invalid AI annotated image path.");
  }

  const imageUrl = new URL(annotatedImagePath, aiServiceUrl);
  const configuredOrigin = new URL(aiServiceUrl).origin;

  if (imageUrl.origin !== configuredOrigin) {
    throw new Error("Invalid AI image source.");
  }

  const response = await fetch(imageUrl, {
    signal: AbortSignal.timeout(20000),
  });

  if (!response.ok) {
    throw new Error(
      `Could not retrieve annotated image. Status: ${response.status}`
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const mimeType = contentType.split(";")[0].trim().toLowerCase();

  if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
    throw new Error("AI service did not return a valid image.");
  }

  const imageBuffer = Buffer.from(await response.arrayBuffer());

  if (!imageBuffer.length || imageBuffer.length > 10 * 1024 * 1024) {
    throw new Error("Annotated image is empty or too large.");
  }

  const imageData = `data:${mimeType};base64,${imageBuffer.toString("base64")}`;

  return cloudinary.uploader.upload(imageData, {
    folder: "track-my-street/annotated",
    resource_type: "image",
  });
};

module.exports = {
  uploadOriginalImage,
  uploadAnnotatedImage,
};
