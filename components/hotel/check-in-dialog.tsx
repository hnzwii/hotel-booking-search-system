"use client";

import { useEffect, useState } from "react";
import { isDuringStay } from "@/lib/stays";
import { Dialog } from "./dialog";
import { api, dateLabel, type Room } from "./types";

type CheckInBooking = {
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
  check_in: string;
  check_out: string;
  type_name: string;
  floors: (number | null)[];
};

type CheckInDetails = {
  booking: CheckInBooking;
  rooms: Pick<Room, "room_id" | "room_number" | "floor">[];
};
const floorKey = (floor: number | null) =>
  floor === null ? "unknown" : String(floor);

export function CheckInDialog({
  bookingId,
  today,
  onClose,
  onConfirmed,
}: {
  bookingId: string;
  today: string;
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const endpoint = `bookings/${encodeURIComponent(bookingId)}/check-in`;
  const [details, setDetails] = useState<CheckInDetails | null>(null);
  const [revision, setRevision] = useState(0);
  const [floor, setFloor] = useState("");
  const [roomId, setRoomId] = useState("");
  const booking = details?.booking;
  const rooms = details?.rooms ?? [];
  const floorRooms = rooms.filter((room) => floorKey(room.floor) === floor);
  const selectedRoom = floorRooms.find(
    (room) => String(room.room_id) === roomId,
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    api<CheckInDetails>(endpoint)
      .then((data) => {
        if (active) setDetails(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [endpoint, revision]);

  async function confirm() {
    if (!selectedRoom) return;
    setSaving(true);
    setError("");
    try {
      await api(endpoint, "POST", {
        roomId: selectedRoom.room_id,
        floor: selectedRoom.floor,
      });
      onConfirmed();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check-in failed");
      setDetails(null);
      setFloor("");
      setRoomId("");
      setRevision((value) => value + 1);
    } finally {
      setSaving(false);
    }
  }

  const duringStay = booking && isDuringStay(booking, today);
  return (
    <Dialog
      title={`Check in · ${bookingId}`}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <div className="stack">
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {!booking && !error && <p role="status">Loading booking…</p>}
        {booking && (
          <>
            <dl className="profile-details stay-details">
              {booking.first_name && booking.last_name ? (
                <>
                  <div>
                    <dt>First name</dt>
                    <dd>{booking.first_name}</dd>
                  </div>
                  <div>
                    <dt>Last name</dt>
                    <dd>{booking.last_name}</dd>
                  </div>
                </>
              ) : (
                <div>
                  <dt>Full name</dt>
                  <dd>{booking.full_name}</dd>
                </div>
              )}
              {booking.email && (
                <div>
                  <dt>Contact email</dt>
                  <dd>{booking.email}</dd>
                </div>
              )}
              {booking.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>{booking.phone}</dd>
                </div>
              )}
              {booking.country && (
                <div>
                  <dt>Country</dt>
                  <dd>{booking.country}</dd>
                </div>
              )}
              <div>
                <dt>Check-in</dt>
                <dd>{dateLabel(booking.check_in)}</dd>
              </div>
              <div>
                <dt>Check-out</dt>
                <dd>{dateLabel(booking.check_out)}</dd>
              </div>
              <div>
                <dt>Room type</dt>
                <dd>{booking.type_name}</dd>
              </div>
            </dl>
            {duringStay &&
              (rooms.length ? (
                <>
                  <label>
                    Floor
                    <select
                      value={floor}
                      disabled={saving}
                      onChange={(e) => {
                        setFloor(e.target.value);
                        setRoomId("");
                      }}
                    >
                      <option value="">Select a floor</option>
                      {booking.floors.map((value) => (
                        <option key={floorKey(value)} value={floorKey(value)}>
                          {value ?? "Floor not recorded"}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Room number
                    <select
                      value={roomId}
                      disabled={!floorRooms.length || saving}
                      onChange={(e) => setRoomId(e.target.value)}
                    >
                      <option value="">Select a room</option>
                      {floorRooms.map((room) => (
                        <option key={room.room_id} value={room.room_id}>
                          {room.room_number}
                        </option>
                      ))}
                    </select>
                  </label>
                  {floor && !floorRooms.length && (
                    <p role="status">
                      No rooms available on this floor. Choose another floor.
                    </p>
                  )}
                </>
              ) : (
                <p role="status">
                  No clean rooms of this type are available for this stay.
                </p>
              ))}
            {!duringStay && (
              <p className="muted">
                Check-in is available during the booked stay.
              </p>
            )}
            <button
              className="button"
              disabled={!duringStay || !selectedRoom || saving}
              onClick={confirm}
            >
              {saving ? "Checking in…" : "Confirm check-in"}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
