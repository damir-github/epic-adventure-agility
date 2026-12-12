import type { CourseDetail, SectionDetail } from "@eaa/api-contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { api, ApiError, call } from "../api";
import { Message } from "../auth/Message";
import { Icon } from "../components/Icon";
import { ConfirmDialog, Dialog, Menu } from "../components/Menu";
import { useDragOrder } from "../components/useDragOrder";
import { CourseDialog } from "./CourseDialog";
import { changeErrorText, COURSES_KEY, courseKey, exercisesText } from "./courses";
import { CoverThumb } from "./CoverThumb";

type SectionEdit = { section?: SectionDetail };

/**
 * Course page (FR-ADM-CONT-01): sections and their exercises, ordered by dragging; edit course,
 * add, rename and delete sections. Mockup: admin §3 "Course detail". The exercise editor (and
 * "+ Exercise") comes with M2-03, video status with M3-01, access and workout counts with M4-03
 * and M6-07.
 */
export function CoursePage() {
  const id = useParams().id ?? "";
  const queryClient = useQueryClient();
  const key = courseKey(id);
  const [editing, setEditing] = useState(false);
  const [sectionEdit, setSectionEdit] = useState<SectionEdit>();
  const [deleting, setDeleting] = useState<SectionDetail>();
  const [error, setError] = useState<string>();

  const course = useQuery({
    queryKey: key,
    queryFn: () => call(api.GET("/v1/admin/courses/{id}", { params: { path: { id } } })),
    retry: false,
  });

  /** Optimistic order change: shown at once, replaced by the server's answer. */
  const reorder = useMutation({
    mutationFn: ({ sectionId, ids }: { sectionId?: string; ids: string[] }) =>
      call(
        sectionId
          ? api.POST("/v1/admin/sections/{id}/exercises/reorder", {
              params: { path: { id: sectionId } },
              body: { ids },
            })
          : api.POST("/v1/admin/courses/{id}/sections/reorder", {
              params: { path: { id } },
              body: { ids },
            }),
      ),
    onMutate: async ({ sectionId, ids }) => {
      setError(undefined);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<CourseDetail>(key);
      if (previous) queryClient.setQueryData(key, reordered(previous, ids, sectionId));
      return previous;
    },
    onSuccess: (detail) => queryClient.setQueryData(key, detail),
    onError: async (e, _vars, previous) => {
      queryClient.setQueryData(key, previous);
      setError(changeErrorText(e, "The order could not be saved."));
      await queryClient.invalidateQueries({ queryKey: key });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: COURSES_KEY, exact: true }),
  });

  const removeSection = useMutation({
    mutationFn: (sectionId: string) =>
      call(api.DELETE("/v1/admin/sections/{id}", { params: { path: { id: sectionId } } })),
    onSuccess: async () => {
      setDeleting(undefined);
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY });
    },
  });

  const sections = course.data?.sections ?? [];
  const drag = useDragOrder(
    sections.map((s) => s.id),
    (ids) => reorder.mutate({ ids }),
  );

  if (course.isPending) return <Header />;
  if (course.isError) {
    const missing = course.error instanceof ApiError && course.error.status === 404;
    return (
      <>
        <Header />
        <div className="mbody">
          <div className="errbox" role="alert">
            <Icon name="warn" />
            <div>
              {missing
                ? "This course does not exist."
                : "Could not load the course. Reload the page."}
            </div>
          </div>
        </div>
      </>
    );
  }

  const data = course.data;
  const byId = new Map(sections.map((s) => [s.id, s]));
  return (
    <>
      <Header course={data}>
        <button type="button" className="btn line" onClick={() => setEditing(true)}>
          <Icon name="edit" size="sm" />
          Edit course
        </button>
        <button type="button" className="btn sec" onClick={() => setSectionEdit({})}>
          <Icon name="plus" size="sm" />
          New section
        </button>
      </Header>
      <div className="mbody">
        {error && (
          <div className="errbox" role="alert" style={{ marginBottom: 12 }}>
            <Icon name="warn" />
            <div>{error}</div>
          </div>
        )}
        <div className="row">
          <div style={{ flex: 1, minWidth: 0 }}>
            {drag.order.map((sectionId, index) => {
              const section = byId.get(sectionId);
              if (!section) return null;
              return (
                <Section
                  key={sectionId}
                  number={index + 1}
                  section={section}
                  rowProps={drag.rowProps(sectionId)}
                  handleProps={drag.handleProps(sectionId, section.title)}
                  onReorder={(ids) => reorder.mutate({ sectionId, ids })}
                  onRename={() => setSectionEdit({ section })}
                  onDelete={() => setDeleting(section)}
                />
              );
            })}
            {sections.length === 0 && (
              <div className="box">
                <div className="exrow empty">
                  No sections yet. Add the first one with New section.
                </div>
              </div>
            )}
          </div>
          <div className="card" style={{ width: 300, flex: "none" }}>
            <h3>Course details</h3>
            <CoverThumb url={data.coverImageUrl} big />
            <p
              style={{ margin: "0 0 12px", lineHeight: 1.45 }}
              className={data.description ? undefined : "muted"}
            >
              {data.description || "No description yet."}
            </p>
            <dl className="details-dl">
              <dt className="muted">Sections</dt>
              <dd>{data.sectionCount}</dd>
              <dt className="muted">Exercises</dt>
              <dd>
                {data.exerciseCount - data.draftExerciseCount} published, {data.draftExerciseCount}{" "}
                {data.draftExerciseCount === 1 ? "draft" : "drafts"}
              </dd>
            </dl>
          </div>
        </div>
      </div>
      {editing && (
        <CourseDialog
          course={data}
          onClose={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      )}
      {sectionEdit && (
        <SectionDialog
          courseId={id}
          section={sectionEdit.section}
          onClose={() => setSectionEdit(undefined)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete section “${deleting.title}”?`}
          confirm="Delete section"
          busy={removeSection.isPending}
          error={
            removeSection.isError
              ? changeErrorText(removeSection.error, "The section could not be deleted.")
              : undefined
          }
          onConfirm={() => removeSection.mutate(deleting.id)}
          onClose={() => {
            setDeleting(undefined);
            removeSection.reset();
          }}
        >
          <p>
            {deleting.exercises.length > 0
              ? `The section and its ${exercisesText(deleting.exercises.length, 0)} are removed from the admin and the app. Workouts that contain them show them as “not available”; past sessions are kept.`
              : "The empty section is removed."}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

function Header({ course, children }: { course?: CourseDetail; children?: React.ReactNode }) {
  const published = course?.status === "published";
  return (
    <header className="mhead">
      <div className="grow">
        <div className="crumb">
          <Link to="/courses">Courses</Link>
          {course && ` / ${course.title}`}
        </div>
        <h1>
          {course?.title ?? ""}
          {course && (
            <span
              className={published ? "pill pub" : "pill draft"}
              style={{ verticalAlign: "middle", marginLeft: 8, fontSize: 12 }}
            >
              {published ? "Published" : "Draft"}
            </span>
          )}
        </h1>
      </div>
      {children}
    </header>
  );
}

function Section({
  number,
  section,
  rowProps,
  handleProps,
  onReorder,
  onRename,
  onDelete,
}: {
  number: number;
  section: SectionDetail;
  rowProps: ReturnType<ReturnType<typeof useDragOrder>["rowProps"]>;
  handleProps: ReturnType<ReturnType<typeof useDragOrder>["handleProps"]>;
  onReorder: (ids: string[]) => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const drag = useDragOrder(
    section.exercises.map((e) => e.id),
    onReorder,
  );
  const byId = new Map(section.exercises.map((e) => [e.id, e]));
  const count = section.exercises.length;

  return (
    <section
      {...rowProps}
      className={`box${collapsed ? " collapsed" : ""}${rowProps.className ? ` ${rowProps.className}` : ""}`}
      aria-label={`Section ${number}: ${section.title}`}
    >
      <div className="secth">
        <button type="button" className="grip" {...handleProps}>
          <Icon name="grip" />
        </button>
        <span>
          {number} · {section.title}
        </span>
        <span className="s" style={{ fontWeight: 400 }}>
          {count} {count === 1 ? "exercise" : "exercises"}
        </span>
        <div className="grow" />
        <Menu
          label={`Actions for section ${section.title}`}
          items={[
            { label: "Rename", icon: "edit", onSelect: onRename },
            { label: "Delete", icon: "trash", danger: true, onSelect: onDelete },
          ]}
        />
        <button
          type="button"
          className="iconbtn dark muted"
          aria-label={collapsed ? `Show ${section.title}` : `Hide ${section.title}`}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
        >
          <Icon name={collapsed ? "chev-r" : "chev-d"} />
        </button>
      </div>
      {!collapsed && (
        <>
          {drag.order.map((exerciseId) => {
            const exercise = byId.get(exerciseId);
            if (!exercise) return null;
            const details = [exercise.skillCategory, exercise.equipment.join(", ")]
              .filter(Boolean)
              .join(" · ");
            const published = exercise.status === "published";
            return (
              <div
                key={exerciseId}
                {...drag.rowProps(exerciseId)}
                className={`exrow${drag.rowProps(exerciseId).className ? " dragging" : ""}`}
              >
                <button
                  type="button"
                  className="grip"
                  {...drag.handleProps(exerciseId, exercise.title)}
                >
                  <Icon name="grip" />
                </button>
                <div className="thumb">
                  <Icon name="video" />
                </div>
                <div className="grow">
                  <div className="t">{exercise.title}</div>
                  {details && <div className="s">{details}</div>}
                </div>
                <span className={exercise.level === "advanced" ? "chip adv" : "chip basic"}>
                  {exercise.level === "advanced" ? "Advanced" : "Basic"}
                </span>
                <span className={published ? "pill pub" : "pill draft"} style={{ width: 94 }}>
                  {published ? "Published" : "Draft"}
                </span>
              </div>
            );
          })}
          {count === 0 && <div className="exrow empty">No exercises in this section yet.</div>}
        </>
      )}
    </section>
  );
}

/** New section / rename section. */
function SectionDialog({
  courseId,
  section,
  onClose,
}: {
  courseId: string;
  section?: SectionDetail;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(section?.title ?? "");
  const save = useMutation({
    mutationFn: () =>
      call(
        section
          ? api.PATCH("/v1/admin/sections/{id}", {
              params: { path: { id: section.id } },
              body: { title },
            })
          : api.POST("/v1/admin/courses/{id}/sections", {
              params: { path: { id: courseId } },
              body: { title },
            }),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY });
      onClose();
    },
  });

  return (
    <Dialog labelledBy="section-title" onClose={onClose} onSubmit={() => save.mutate()}>
      <h3 id="section-title">{section ? "Rename section" : "New section"}</h3>
      {save.isError && (
        <Message text={changeErrorText(save.error, "The section could not be saved.")} />
      )}
      <div className="field">
        <label className="req" htmlFor="section-name">
          Title
        </label>
        <input
          id="section-name"
          className="input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={120}
          required
          autoFocus
        />
      </div>
      <div className="acts">
        <button type="button" className="btn line" onClick={onClose}>
          Cancel
        </button>
        <button className="btn" disabled={save.isPending}>
          {save.isPending ? "Saving…" : section ? "Save" : "Add section"}
        </button>
      </div>
    </Dialog>
  );
}

/** The course with sections (or one section's exercises) in a new order. */
function reordered(course: CourseDetail, ids: string[], sectionId?: string): CourseDetail {
  const sort = <T extends { id: string }>(items: T[]) =>
    ids.map((i) => items.find((item) => item.id === i)).filter((item): item is T => !!item);
  if (!sectionId) return { ...course, sections: sort(course.sections) };
  return {
    ...course,
    sections: course.sections.map((s) =>
      s.id === sectionId ? { ...s, exercises: sort(s.exercises) } : s,
    ),
  };
}
