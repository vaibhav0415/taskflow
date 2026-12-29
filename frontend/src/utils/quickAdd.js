import * as chrono from "chrono-node";

// "Send report tomorrow 5pm !high #work" -> task fields. Runs fully in the browser.
export function parseQuickAdd(input, now = new Date()) {
  let text = input;
  const task = {};

  text = text.replace(/(^|\s)!(low|medium|high|urgent)\b/i, (_, space, priority) => {
    task.priority = priority.toLowerCase();
    return space;
  });

  const labels = [];
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]{1,30})/gu, (_, space, label) => {
    labels.push(label);
    return space;
  });
  if (labels.length) task.labels = labels.slice(0, 10);

  const [match] = chrono.parse(text, now, { forwardDate: true });
  if (match) {
    const due = match.start.date();
    // A date without a time means "by the end of that day".
    if (!match.start.isCertain("hour")) due.setHours(23, 59, 0, 0);
    task.dueDate = due.toISOString();
    text = text.slice(0, match.index) + text.slice(match.index + match.text.length);
  }

  task.title = text.replace(/\s+/g, " ").trim();
  return task;
}
