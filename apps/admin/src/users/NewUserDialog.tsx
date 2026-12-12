import type { UserSummary } from "@eaa/api-contract";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useEffect, useState } from "react";

import { api, ApiError, call } from "../api";
import { Message } from "../auth/Message";
import { Icon } from "../components/Icon";
import { USERS_KEY } from "./keys";

/**
 * New user dialog (FR-ADM-USER-02): name and email; the invitation email goes out at once.
 * Mockup: admin §5 "Users list, with new user". Enabling courses comes with M4-03.
 */
export function NewUserDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (user: UserSummary) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  const create = useMutation({
    mutationFn: () => call(api.POST("/v1/admin/users", { body: { name, email } })),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: USERS_KEY });
      onCreated(user);
    },
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <form
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-user-title"
        onSubmit={submit}
      >
        <h3 id="new-user-title">New user</h3>
        <p className="s" style={{ margin: "0 0 14px" }}>
          An invitation email with a link to set a password is sent. The link is valid for 7 days.
        </p>
        {create.isError && <Message text={createErrorText(create.error)} />}
        <div className="cols2">
          <div className="field">
            <label className="req" htmlFor="new-user-name">
              Name
            </label>
            <input
              id="new-user-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label className="req" htmlFor="new-user-email">
              Email
            </label>
            <input
              id="new-user-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
            />
          </div>
        </div>
        <div className="acts">
          <button type="button" className="btn line" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" disabled={create.isPending}>
            <Icon name="mail" size="sm" />
            {create.isPending ? "Creating…" : "Create and send invitation"}
          </button>
        </div>
      </form>
    </>
  );
}

function createErrorText(error: Error): string {
  if (error instanceof ApiError) {
    if (error.code === "EMAIL_ALREADY_USED") return "A user with this email already exists.";
    if (error.status === 400) return "Check the name and the email address.";
    if (error.code === "NETWORK_ERROR") return "Could not reach the server. Try again.";
  }
  return "The user could not be created. Try again.";
}
