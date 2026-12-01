"use client";
import { DataTable } from "./data-table";
import { useEffect, useState } from "react";
import { Dialog } from "./dialog";
import { api, roles, type Room, type User } from "./types";
type Account = Pick<User, "account_id" | "email" | "role"> & {
  is_active: boolean;
};
type CleaningRoom = Pick<Room, "room_id" | "room_number" | "floor"> & {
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
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [rooms, setRooms] = useState<CleaningRoom[]>([]);
  const [taskRoomId, setTaskRoomId] = useState<number | null>(null);
  const task = rooms.find((room) => room.room_id === taskRoomId);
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
          {error}
        </div>
      )}
      {loading && <p role="status">Loading…</p>}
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
              Staff email
              <input name="email" type="email" maxLength={254} required />
            </label>
            <label>
              Initial password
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
              Role
              <select name="role">
                {staffRoles.map((r) => (
                  <option key={r} value={r}>
                    {roles[r]}
                  </option>
                ))}
              </select>
            </label>
            <button className="button" disabled={busy}>
              Create staff account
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
                <span>Administrator</span>
              ) : (
                <>
                  <label>
                    Role
                    <select name="role" defaultValue={a.role}>
                      {staffRoles.map((r) => (
                        <option key={r} value={r}>
                          {roles[r]}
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
                    Active
                  </label>
                  <button className="button secondary" disabled={busy}>
                    Save
                  </button>
                </>
              )}
            </form>
          ))}
        </>
      ) : (
        <DataTable
          label="Housekeeping rooms"
          rows={rooms}
          searchValues={(r) => [r.room_number]}
          filters={{
            Floor: (r) => String(r.floor ?? "Not recorded"),
            Occupancy: (r) => (r.occupied ? "Occupied" : "Vacant"),
            Condition: (r) => r.operational_status,
            Cleaning: (r) => r.cleaning_status,
          }}
          header={
            <tr>
              <th>Room number</th>
              <th>Floor</th>
              <th>Occupancy</th>
              <th>Condition</th>
              <th>Cleaning</th>
              <th>Action</th>
            </tr>
          }
        >
          {(r) => (
            <tr key={r.room_id}>
              <td>
                <button
                  className="text-button"
                  aria-label={`Room ${r.room_number}`}
                  onClick={() => setTaskRoomId(r.room_id)}
                >
                  {r.room_number}
                </button>
              </td>
              <td>{r.floor ?? "Not recorded"}</td>
              <td>{r.occupied ? "Occupied" : "Vacant"}</td>
              <td>{r.operational_status}</td>
              <td>{r.cleaning_status}</td>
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
                    {labels[r.cleaning_status]}
                  </button>
                )}
              </td>
            </tr>
          )}
        </DataTable>
      )}
      {mode === "housekeeping" && task && (
        <Dialog title="Cleaning task" onClose={() => setTaskRoomId(null)}>
          <dl className="profile-details stay-details">
            <div>
              <dt>Room number</dt>
              <dd>{task.room_number}</dd>
            </div>
            <div>
              <dt>Floor</dt>
              <dd>{task.floor ?? "Not recorded"}</dd>
            </div>
            <div>
              <dt>Occupancy</dt>
              <dd>{task.occupied ? "Occupied" : "Vacant"}</dd>
            </div>
            <div>
              <dt>Condition</dt>
              <dd>{task.operational_status}</dd>
            </div>
            <div>
              <dt>Cleaning</dt>
              <dd>{task.cleaning_status}</dd>
            </div>
          </dl>
        </Dialog>
      )}
    </div>
  );
}
