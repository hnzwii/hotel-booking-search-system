import { test } from "node:test";
import assert from "node:assert/strict";
import kk from "../components/hotel/kk.json";
import ru from "../components/hotel/ru.json";
import { translateMessage } from "../components/hotel/translate";

test("Kazakh and Russian cover the same messages and retain template fields", () => {
  assert.deepEqual(Object.keys(kk).sort(), Object.keys(ru).sort());
  const fields = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const messages of [kk, ru]) {
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(value.trim(), key);
      assert.deepEqual(fields(value), fields(key), key);
    }
  }
});

test("localized dynamic labels preserve whitespace, IDs, dates and guest counts", () => {
  assert.equal(translateMessage("kk", " 3 guests "), " 3 қонақ ");
  assert.equal(translateMessage("ru", "22 guests"), "22 гостя");
  assert.equal(translateMessage("kk", "Deluxe — photo 2"), "Делюкс — 2-сурет");
  assert.equal(translateMessage("kk", "Choose 08/12/2026 or later."), "08/12/2026 күнін немесе одан кейінгі күнді таңдаңыз.");
  assert.equal(translateMessage("kk", "Booking {id}", { id: "BK-123" }), "BK-123 брондауы");
  assert.equal(translateMessage("en", "Booking {id}", { id: "BK-123" }), "Booking BK-123");
});
