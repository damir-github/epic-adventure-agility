import type { CourseDetail } from "@eaa/api-contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { api, call } from "../api";
import { Message } from "../auth/Message";
import { Icon } from "../components/Icon";
import { Dialog } from "../components/Menu";
import { changeErrorText, COURSES_KEY, courseKey, coverProblem, uploadCover } from "./courses";
import { CoverThumb } from "./CoverThumb";

/**
 * New course / edit course (FR-ADM-CONT-01): title, description and cover image. A new course
 * starts as a draft.
 */
export function CourseDialog({
  course,
  onClose,
  onSaved,
}: {
  course?: CourseDetail;
  onClose: () => void;
  onSaved: (course: CourseDetail) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(course?.title ?? "");
  const [description, setDescription] = useState(course?.description ?? "");
  const [file, setFile] = useState<File>();
  const [removeCover, setRemoveCover] = useState(false);
  const [fileError, setFileError] = useState<string>();
  const preview = usePreview(file);
  // Set once a new course is created, so a retry after a failed cover upload edits it instead
  // of creating a second course.
  const createdId = useRef<string>(undefined);

  const save = useMutation({
    mutationFn: async () => {
      const body = { title, description };
      const id = course?.id ?? createdId.current;
      let saved = id
        ? await call(api.PATCH("/v1/admin/courses/{id}", { params: { path: { id } }, body }))
        : await call(api.POST("/v1/admin/courses", { body }));
      createdId.current ??= saved.id;
      if (file) saved = await uploadCover(saved.id, file);
      else if (removeCover && saved.coverImageUrl) {
        saved = await call(
          api.DELETE("/v1/admin/courses/{id}/cover", { params: { path: { id: saved.id } } }),
        );
      }
      return saved;
    },
    onSuccess: async (saved) => {
      queryClient.setQueryData(courseKey(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY });
      onSaved(saved);
    },
  });

  const shownCover = preview ?? (removeCover ? null : (course?.coverImageUrl ?? null));
  const prefix = course ? "edit-course" : "new-course";

  return (
    <Dialog labelledBy={`${prefix}-title`} onClose={onClose} onSubmit={() => save.mutate()}>
      <h3 id={`${prefix}-title`}>{course ? "Edit course" : "New course"}</h3>
      {!course && (
        <p className="s" style={{ margin: "0 0 14px" }}>
          The course starts as a draft: users see it only after you publish it.
        </p>
      )}
      {save.isError && (
        <Message text={changeErrorText(save.error, "The course could not be saved.")} />
      )}
      <div className="field">
        <label className="req" htmlFor={`${prefix}-name`}>
          Title
        </label>
        <input
          id={`${prefix}-name`}
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-description`}>Short description</label>
        <textarea
          id={`${prefix}-description`}
          className="input"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />
      </div>
      <div className="field">
        <label htmlFor={`${prefix}-cover`}>Cover image (JPEG, PNG or WebP, up to 5 MB)</label>
        <div className="cover-field">
          <CoverThumb url={shownCover} />
          <label className="btn line sm" htmlFor={`${prefix}-cover`}>
            <Icon name="plus" size="sm" />
            {shownCover ? "Replace" : "Choose image"}
          </label>
          <input
            id={`${prefix}-cover`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              if (!chosen) return;
              const problem = coverProblem(chosen);
              setFileError(problem);
              if (!problem) {
                setFile(chosen);
                setRemoveCover(false);
              }
            }}
          />
          {shownCover && (
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => {
                setFile(undefined);
                setRemoveCover(true);
              }}
            >
              Remove
            </button>
          )}
        </div>
        {fileError && (
          <p className="s" role="alert" style={{ color: "var(--danger)", margin: "6px 0 0" }}>
            {fileError}
          </p>
        )}
      </div>
      <div className="acts">
        <button type="button" className="btn line" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={save.isPending}>
          {save.isPending ? "Saving…" : course ? "Save" : "Create course"}
        </button>
      </div>
    </Dialog>
  );
}

/** An object URL for a chosen file, released when it changes. */
function usePreview(file: File | undefined): string | undefined {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return url;
}
