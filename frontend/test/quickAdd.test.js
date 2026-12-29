import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuickAdd } from "../src/utils/quickAdd.js";

const now = new Date(2026, 0, 5, 10, 0);

test("extracts date, priority and labels", () => {
  const task = parseQuickAdd("Send report tomorrow 5pm !high #work", now);
  assert.equal(task.title, "Send report");
  assert.equal(task.priority, "high");
  assert.deepEqual(task.labels, ["work"]);
  assert.equal(new Date(task.dueDate).getTime(), new Date(2026, 0, 6, 17, 0).getTime());
});

test("plain text stays a title", () => {
  assert.deepEqual(parseQuickAdd("Refactor login page", now), { title: "Refactor login page" });
});

test("a date without time is due at end of day", () => {
  const due = new Date(parseQuickAdd("Pay rent tomorrow", now).dueDate);
  assert.deepEqual([due.getDate(), due.getHours(), due.getMinutes()], [6, 23, 59]);
});

test("ordinary words are not treated as dates", () => {
  for (const title of ["Fix sat nav bug", "Sit in the sun", "Update 2 sec timeout"]) {
    assert.deepEqual(parseQuickAdd(title, now), { title });
  }
});

test("drops the preposition before a date", () => {
  assert.equal(parseQuickAdd("Submit report by friday", now).title, "Submit report");
});
