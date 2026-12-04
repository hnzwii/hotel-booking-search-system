"use client";
import { useEffect, useState } from "react";
import { api, roles, type User } from "./types";
import { useI18n } from "./i18n";
type Account = Pick<User, "account_id" | "email" | "role"> & {
  is_active: boolean;
};
type CleaningRoom = {
  room_id: number;
  room_number: string;
  operational_status: string;
  cleaning_status: "dirty" | "cleaning" | "clean";
  occupied: boolean;
};
const staffRoles = ["manager", "reception", "housekeeping", "steward"] as const;
export function StaffPanel({
  user,
  mode,
}: {
  user: User;
  mode: "staff" | "housekeeping";
}) {
  const { t } = useI18n();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rooms, setRooms] = useState<CleaningRoom[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    api<{ accounts?: Account[]; rooms?: CleaningRoom[] }>(mode)
      .then((data) => {
        if (active) {
          setAccounts(data.accounts || []);
          setRooms(data.rooms || []);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [mode, revision]);
  async function save(
    path: string,
    method: string,
    data: unknown,
    done?: () => void,
  ) {
    setBusy(true);
    setError("");
    try {
      await api(path, method, data);
      done?.();
      setRevision((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }
  const next = { dirty: "cleaning", cleaning: "clean", clean: "dirty" };
  const labels = {
    dirty: "Start cleaning",
    cleaning: "Finish cleaning",
    clean: "Mark dirty",
  };
  return (
    <div className="stack">
      {error && (
        <div className="notice error" role="alert">
          {t(error)}
        </div>
      )}
      {loading && <p role="status">{t("Loading…")}</p>}
      {mode === "staff" ? (
        <>
          <form
            className="panel inline-form"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const data = new FormData(form);
              void save(
                "staff",
                "POST",
                {
                  email: data.get("email"),
                  password: data.get("password"),
                  role: data.get("role"),
                },
                () => form.reset(),
              );
            }}
          >
            <label>
              {t("Staff email")}
              <input name="email" type="email" maxLength={254} required />
            </label>
            <label>
              {t("Initial password")}
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <label>
              {t("Role")}
              <select name="role">
                {staffRoles.map((r) => (
                  <option key={r} value={r}>
                    {t(roles[r])}
                  </option>
                ))}
              </select>
            </label>
            <button className="button" disabled={busy}>
              {t("Create staff account")}
            </button>
          </form>
          {accounts.map((a) => (
            <form
              key={`${a.account_id}-${a.role}-${a.is_active}`}
              className="panel inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void save(`staff/${a.account_id}`, "PATCH", {
                  role: data.get("role"),
                  isActive: data.get("active") === "on",
                });
              }}
            >
              <strong>{a.email}</strong>
              {a.role === "admin" ? (
                <span>{t("Administrator")}</span>
              ) : (
                <>
                  <label>
                    {t("Role")}
                    <select name="role" defaultValue={a.role}>
                      {staffRoles.map((r) => (
                        <option key={r} value={r}>
                          {t(roles[r])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      name="active"
                      defaultChecked={a.is_active}
                    />
                    {t("Active")}
                  </label>
                  <button className="button secondary" disabled={busy}>
                    {t("Save")}
                  </button>
                </>
              )}
            </form>
          ))}
        </>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("Room")}</th>
                <th>{t("Occupancy")}</th>
                <th>{t("Condition")}</th>
                <th>{t("Cleaning")}</th>
                <th>{t("Action")}</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r.room_id}>
                  <td>{r.room_number}</td>
                  <td>{t(r.occupied ? "Occupied" : "Vacant")}</td>
                  <td>{t(r.operational_status)}</td>
                  <td>{t(r.cleaning_status)}</td>
                  <td>
                    {user.role !== "reception" && (
                      <button
                        className="text-button"
                        disabled={busy || r.operational_status !== "ready"}
                        onClick={() =>
                          void save(`housekeeping/${r.room_id}`, "PATCH", {
                            status: next[r.cleaning_status],
                          })
                        }
                      >
                        {t(labels[r.cleaning_status])}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
