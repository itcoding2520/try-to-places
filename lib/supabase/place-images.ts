"use client";

import { createClient } from "@/lib/supabase/client";

export type PlaceImageType = "place" | "menu";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type UploadPlaceImagesResult = { success: true } | { success: false; error: string };

export function withoutPlaceImageFiles(formData: FormData): FormData {
  const cleanFormData = new FormData();
  for (const [key, value] of formData.entries()) {
    if (key !== "place_images" && key !== "menu_images") cleanFormData.append(key, value);
  }
  return cleanFormData;
}

export async function uploadPlaceImages(
  placeId: string,
  images: File[],
  menuImages: File[],
): Promise<UploadPlaceImagesResult> {
  const files = [
    ...images.map((file) => ({ file, imageType: "place" as const })),
    ...menuImages.map((file) => ({ file, imageType: "menu" as const })),
  ];

  if (files.length === 0) return { success: true };

  for (const { file } of files) {
    if (!MIME_EXTENSIONS[file.type]) {
      return { success: false, error: "Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP." };
    }
    if (file.size > MAX_FILE_SIZE) {
      return { success: false, error: "Mỗi ảnh cần có dung lượng không quá 10 MB." };
    }
  }

  const supabase = createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return { success: false, error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." };
  }

  const uploadedPaths: string[] = [];
  const metadata: {
    user_id: string;
    place_id: string;
    storage_path: string;
    image_type: PlaceImageType;
    sort_order: number;
  }[] = [];
  const nextOrderByType: Partial<Record<PlaceImageType, number>> = {};
  async function cleanUpUploadedFiles() {
    if (!uploadedPaths.length) return;
    await supabase.storage.from("place-images").remove(uploadedPaths);
  }

  try {
    for (const { file, imageType } of files) {
      if (nextOrderByType[imageType] === undefined) {
        const { data: lastImage, error: lookupError } = await supabase
          .from("place_images")
          .select("sort_order")
          .eq("place_id", placeId)
          .eq("image_type", imageType)
          .order("sort_order", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (lookupError) {
          await cleanUpUploadedFiles();
          return { success: false, error: "Không thể tải danh sách ảnh hiện có. Vui lòng thử lại." };
        }
        nextOrderByType[imageType] = (lastImage?.sort_order ?? -1) + 1;
      }

      const storagePath = `${user.id}/${placeId}/${imageType}/${crypto.randomUUID()}.${MIME_EXTENSIONS[file.type]}`;
      const { error: uploadError } = await supabase.storage
        .from("place-images")
        .upload(storagePath, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        await cleanUpUploadedFiles();
        return { success: false, error: "Tải ảnh lên thất bại. Kiểm tra kết nối rồi thử lại." };
      }

      uploadedPaths.push(storagePath);
      metadata.push({
        user_id: user.id,
        place_id: placeId,
        storage_path: storagePath,
        image_type: imageType,
        sort_order: nextOrderByType[imageType]!,
      });
      nextOrderByType[imageType]! += 1;
    }

    const { error: metadataError } = await supabase.from("place_images").insert(metadata);
    if (metadataError) {
      await cleanUpUploadedFiles();
      return { success: false, error: "Ảnh đã tải lên nhưng không thể lưu vào quán. Vui lòng thử lại." };
    }

    return { success: true };
  } catch {
    try {
      await cleanUpUploadedFiles();
    } catch {
      // Keep the upload failure visible even if cleanup also cannot reach Storage.
    }
    return { success: false, error: "Không thể kết nối để tải ảnh. Kiểm tra mạng rồi thử lại." };
  }
}
