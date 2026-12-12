import type { CourseList, CourseSummary } from "@eaa/api-contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "react-router";

import { api, call } from "../api";
import { Icon } from "../components/Icon";
import { ConfirmDialog, Menu } from "../components/Menu";
import { useDragOrder } from "../components/useDragOrder";
import { PageHeader } from "../layout/AdminLayout";
import { formatDate } from "../users/format";
import { CourseDialog } from "./CourseDialog";
import { changeErrorText, COURSES_KEY, courseKey, exercisesText } from "./courses";
import { CoverThumb } from "./CoverThumb";

type Pending = { kind: "unpublish" | "delete"; course: CourseSummary };

/**
 * Courses list (FR-ADM-CONT-01, 03): order by dragging, status, edit and delete. Mockup: admin §3
 * "Courses list, with unpublish confirmation". The "Users with access" column comes with M4-03,
 * the workout counts in the confirmations with M6-07.
 */
export function CoursesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string>();
  const [pending, setPending] = useState<Pending>();
  const [error, setError] = useState<string>();

  const courses = useQuery({
    queryKey: COURSES_KEY,
    queryFn: () => call(api.GET("/v1/admin/courses")),
  });
  const editingCourse = useQuery({
    queryKey: courseKey(editing ?? ""),
    queryFn: () =>
      call(api.GET("/v1/admin/courses/{id}", { params: { path: { id: editing ?? "" } } })),
    enabled: !!editing,
  });

  const reorder = useMutation({
    mutationFn: (ids: string[]) => call(api.POST("/v1/admin/courses/reorder", { body: { ids } })),
    onMutate: async (ids) => {
      setError(undefined);
      await queryClient.cancelQueries({ queryKey: COURSES_KEY, exact: true });
      const previous = queryClient.getQueryData<CourseList>(COURSES_KEY);
      if (previous) {
        const byId = new Map(previous.items.map((c) => [c.id, c]));
        queryClient.setQueryData<CourseList>(COURSES_KEY, {
          items: ids.map((id) => byId.get(id)!),
        });
      }
      return previous;
    },
    onSuccess: (list) => queryClient.setQueryData(COURSES_KEY, list),
    onError: async (e, _ids, previous) => {
      queryClient.setQueryData(COURSES_KEY, previous);
      setError(changeErrorText(e, "The order could not be saved."));
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY, exact: true });
    },
  });

  const setStatus = useMutation({
    mutationFn: ({ id, publish }: { id: string; publish: boolean }) =>
      call(
        publish
          ? api.POST("/v1/admin/courses/{id}/publish", { params: { path: { id } } })
          : api.POST("/v1/admin/courses/{id}/unpublish", { params: { path: { id } } }),
      ),
    onMutate: () => setError(undefined),
    onSuccess: async (course) => {
      setPending(undefined);
      queryClient.setQueryData(courseKey(course.id), course);
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY, exact: true });
    },
    onError: (e) => {
      if (!pending) setError(changeErrorText(e, "The status could not be changed."));
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      call(api.DELETE("/v1/admin/courses/{id}", { params: { path: { id } } })),
    onSuccess: async () => {
      setPending(undefined);
      await queryClient.invalidateQueries({ queryKey: COURSES_KEY });
    },
  });

  const items = courses.data?.items ?? [];
  const drag = useDragOrder(
    items.map((c) => c.id),
    (ids) => reorder.mutate(ids),
  );
  const byId = new Map(items.map((c) => [c.id, c]));

  return (
    <>
      <PageHeader title="Courses">
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          <Icon name="plus" size="sm" />
          New course
        </button>
      </PageHeader>
      <div className="mbody">
        {error && (
          <div className="errbox" role="alert" style={{ marginBottom: 12 }}>
            <Icon name="warn" />
            <div>{error}</div>
          </div>
        )}
        {courses.isError ? (
          <div className="errbox" role="alert">
            <Icon name="warn" />
            <div>Could not load the courses. Reload the page to try again.</div>
          </div>
        ) : (
          <>
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: 30 }} aria-label="Order" />
                  <th>Course</th>
                  <th>Status</th>
                  <th>Sections</th>
                  <th>Exercises</th>
                  <th>Updated</th>
                  <th style={{ width: 40 }} aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {drag.order.map((id) => {
                  const course = byId.get(id);
                  if (!course) return null;
                  const published = course.status === "published";
                  return (
                    <tr
                      key={id}
                      {...drag.rowProps(id)}
                      className={`link ${drag.rowProps(id).className ?? ""}`}
                      onClick={() => void navigate(`/courses/${id}`)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="grip"
                          {...drag.handleProps(id, course.title)}
                        >
                          <Icon name="grip" />
                        </button>
                      </td>
                      <td>
                        <div className="course-cell">
                          <CoverThumb url={course.coverImageUrl} />
                          <div>
                            <Link className="t plain" to={`/courses/${id}`}>
                              {course.title}
                            </Link>
                            {course.description && <div className="s">{course.description}</div>}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={published ? "pill pub" : "pill draft"}>
                          {published ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td>{course.sectionCount}</td>
                      <td>
                        {course.exerciseCount}
                        {course.draftExerciseCount > 0 && (
                          <span className="s"> ({course.draftExerciseCount} drafts)</span>
                        )}
                      </td>
                      <td>{formatDate(course.updatedAt)}</td>
                      <td>
                        <Menu
                          label={`Actions for ${course.title}`}
                          items={[
                            { label: "Edit", icon: "edit", onSelect: () => setEditing(id) },
                            published
                              ? {
                                  label: "Unpublish",
                                  onSelect: () => setPending({ kind: "unpublish", course }),
                                }
                              : {
                                  label: "Publish",
                                  onSelect: () => setStatus.mutate({ id, publish: true }),
                                },
                            {
                              label: "Delete",
                              icon: "trash",
                              danger: true,
                              onSelect: () => setPending({ kind: "delete", course }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })}
                {courses.isSuccess && items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="muted">
                      No courses yet. Create the first one with New course.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {items.length > 1 && (
              <p className="s" style={{ margin: "10px 4px" }}>
                Drag to change the order of courses in the app.
              </p>
            )}
          </>
        )}
      </div>
      {creating && (
        <CourseDialog
          onClose={() => setCreating(false)}
          onSaved={(course) => void navigate(`/courses/${course.id}`)}
        />
      )}
      {editing && editingCourse.data && (
        <CourseDialog
          course={editingCourse.data}
          onClose={() => setEditing(undefined)}
          onSaved={() => setEditing(undefined)}
        />
      )}
      {pending?.kind === "unpublish" && (
        <ConfirmDialog
          title={`Unpublish “${pending.course.title}”?`}
          confirm="Unpublish"
          busy={setStatus.isPending}
          error={
            setStatus.isError
              ? changeErrorText(setStatus.error, "The course could not be unpublished.")
              : undefined
          }
          onConfirm={() => setStatus.mutate({ id: pending.course.id, publish: false })}
          onClose={() => {
            setPending(undefined);
            setStatus.reset();
          }}
        >
          <p>
            {pending.course.exerciseCount > 0
              ? `The course and its ${exercisesText(pending.course.exerciseCount, 0)} disappear from the app the next time users load data.`
              : "The course disappears from the app the next time users load data."}
          </p>
          <div className="warnbox">
            <Icon name="warn" />
            <div>
              Workouts that contain exercises from this course show them as “not available” and skip
              them. They come back if you publish the course again. Past sessions are kept.
            </div>
          </div>
        </ConfirmDialog>
      )}
      {pending?.kind === "delete" && (
        <ConfirmDialog
          title={`Delete “${pending.course.title}”?`}
          confirm="Delete course"
          busy={remove.isPending}
          error={
            remove.isError
              ? changeErrorText(remove.error, "The course could not be deleted.")
              : undefined
          }
          onConfirm={() => remove.mutate(pending.course.id)}
          onClose={() => {
            setPending(undefined);
            remove.reset();
          }}
        >
          <p>
            {pending.course.exerciseCount > 0
              ? `The course, its sections and ${exercisesText(pending.course.exerciseCount, 0)} are removed from the admin and the app. Workouts that contain its exercises show them as “not available”; past sessions are kept.`
              : "The course and its sections are removed from the admin and the app."}
          </p>
          <div className="warnbox">
            <Icon name="warn" />
            <div>A deleted course cannot be restored in the admin.</div>
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}
