import type { CourseDetail } from "@eaa/api-contract";

import { api, ApiError, call } from "../api";

/** Query key prefix of everything about courses; invalidated after changes. */
export const COURSES_KEY = ["courses"] as const;
export const courseKey = (id: string) => [...COURSES_KEY, id] as const;

/** Cover images the API accepts (checked here before uploading). */
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const COVER_MAX_BYTES = 5 * 1024 * 1024;

/** A message for a chosen cover file, or undefined if it can be uploaded. */
export function coverProblem(file: File): string | undefined {
  if (!COVER_TYPES.includes(file.type)) return "Choose a JPEG, PNG or WebP image.";
  if (file.size > COVER_MAX_BYTES) return "The image is larger than 5 MB. Choose a smaller one.";
  return undefined;
}

export function uploadCover(id: string, file: File): Promise<CourseDetail> {
  return call(
    api.PUT("/v1/admin/courses/{id}/cover", {
      params: { path: { id } },
      // The contract types the file as a string; the browser sends the File in a form.
      body: { file: "" },
      bodySerializer: () => {
        const form = new FormData();
        form.append("file", file);
        return form;
      },
    }),
  );
}

/** Text for a failed change. */
export function changeErrorText(error: Error, what: string): string {
  if (error instanceof ApiError) {
    if (error.code === "ORDER_OUTDATED") return "The list changed meanwhile and was reloaded.";
    if (error.code === "COURSE_NOT_FOUND") return "This course no longer exists.";
    if (error.code === "SECTION_NOT_FOUND") return "This section no longer exists.";
    if (error.code === "COVER_TYPE_UNSUPPORTED") return "Choose a JPEG, PNG or WebP image.";
    if (error.code === "PAYLOAD_TOO_LARGE") return "The image is larger than 5 MB.";
    if (error.code === "NETWORK_ERROR") return "Could not reach the server. Try again.";
  }
  return `${what} Try again.`;
}

export function exercisesText(count: number, drafts: number): string {
  const total = `${count} ${count === 1 ? "exercise" : "exercises"}`;
  return drafts ? `${total} (${drafts} ${drafts === 1 ? "draft" : "drafts"})` : total;
}
