import { getActiveLocale } from "../i18n";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_DATA_LENGTH = 2 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function prepareImageUpload(file: File, allowPdf = false): Promise<string> {
  const am = getActiveLocale() === "am";
  const isPdf = allowPdf && file.type === "application/pdf";
  if (!IMAGE_TYPES.has(file.type) && !isPdf) {
    throw new Error(
      am
        ? `JPG፣ PNG፣ WebP ወይም GIF ምስል${allowPdf ? " ወይም PDF" : ""} ይምረጡ።`
        : `Choose a JPG, PNG, WebP or GIF image${allowPdf ? ", or a PDF" : ""}.`,
    );
  }
  if (!file.size || file.size > MAX_UPLOAD_BYTES) {
    throw new Error(am ? "ባዶ ያልሆነ እና ከ8 MB ያልበለጠ ፋይል ይምረጡ።" : "Choose a non-empty file no larger than 8 MB.");
  }
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    const readErr = () => new Error(am ? "ፋይሉን ማንበብ አልተቻለም፤ ደግመው ይሞክሩ።" : "The file could not be read. Try again.");
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result) : reject(readErr());
    reader.onerror = reader.onabort = () => reject(readErr());
    reader.readAsDataURL(file);
  });
  if (isPdf) return source;
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(am ? "ይህን ምስል መክፈት አልተቻለም፤ ሌላ ምስል ይምረጡ።" : "This image could not be opened. Choose another picture."));
    img.src = source;
  });
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error(am ? "ይህ ምስል ትክክለኛ መጠን የለውም፤ ሌላ ምስል ይምረጡ።" : "This image has no usable dimensions. Choose another picture.");
  }
  const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error(am ? "ምስል ማስተካከያ አገልግሎት የለም፤ እባክዎ ሌላ ብራውዘር ይሞክሩ።" : "Image processing is unavailable. Please try another browser.");
  // Preserve transparent product backgrounds instead of flattening them to black.
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const result = canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/webp", 0.85);
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(result) || result.length > MAX_IMAGE_DATA_LENGTH) {
    throw new Error(am ? "ይህ ምስል ከተዘጋጀ በኋላ በጣም ትልቅ ሆኗል፤ አነስተኛ ምስል ይምረጡ።" : "This picture is too large after processing. Choose a smaller image.");
  }
  return result;
}
