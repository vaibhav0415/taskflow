import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongo, app, outbox;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = mongo.getUri();
  process.env.JWT_SECRET_KEY = "test-only-secret";
  const { createApp } = await import("../src/app.js");
  app = createApp();
  ({ outbox } = await import("../src/utils/mailer.js"));
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

async function signup(name) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/signup")
    .send({ username: name, email: `${name}@example.com`, password: "password123" });
  assert.equal(res.status, 202, res.text);
  const verified = await agent
    .post("/api/auth/verify")
    .send({ email: `${name}@example.com`, code: outbox.at(-1).code, token: res.body.token });
  assert.equal(verified.status, 201, verified.text);
  const projects = await agent.get("/api/projects");
  return { agent, user: verified.body.user, project: projects.body.projects[0] };
}

test("auth never exposes password data and logout revokes the token", async () => {
  const { agent, user } = await signup("alice");
  assert.deepEqual(Object.keys(user).sort(), ["_id", "email", "username"]);

  const login = await agent
    .post("/api/auth/login")
    .send({ email: "alice@example.com", password: "password123" });
  assert.equal(login.body.user.password, undefined);
  const stolen = login.headers["set-cookie"][0].split(";")[0];

  assert.equal((await agent.post("/api/auth/logout")).status, 204);
  assert.equal((await request(app).get("/api/auth/me").set("Cookie", stolen)).status, 401);
});

test("outsiders cannot read or change another project's tasks", async () => {
  const bob = await signup("bobby");
  const eve = await signup("evelyn");
  const created = await bob.agent
    .post(`/api/projects/${bob.project._id}/tasks`)
    .send({ title: "private" });
  const id = created.body.task._id;

  assert.equal((await eve.agent.get(`/api/projects/${bob.project._id}/tasks`)).status, 404);
  const viaOwnProject = `/api/projects/${eve.project._id}/tasks/${id}`;
  assert.equal((await eve.agent.patch(viaOwnProject).send({ title: "hacked" })).status, 404);
  assert.equal((await eve.agent.delete(viaOwnProject)).status, 404);
});

test("roles, activity, comments and stats", async () => {
  const owner = await signup("owner1");
  const viewer = await signup("viewer1");
  const base = `/api/projects/${owner.project._id}`;

  await owner.agent.post(`${base}/members`).send({ email: viewer.user.email, role: "viewer" });
  // An invite alone gives no access.
  assert.equal((await viewer.agent.get(`${base}/tasks`)).status, 404);
  const [invite] = (await viewer.agent.get("/api/invites")).body.invites;
  assert.equal((await owner.agent.post(`/api/invites/${invite._id}/accept`)).status, 404);
  assert.equal((await viewer.agent.post(`/api/invites/${invite._id}/accept`)).status, 204);
  assert.equal((await viewer.agent.post(`${base}/tasks`).send({ title: "x" })).status, 403);

  const { body } = await owner.agent
    .post(`${base}/tasks`)
    .send({ title: "Ship it", dueDate: null, assignee: viewer.user._id });
  assert.equal(body.task.dueDate, null);

  const moved = await owner.agent.patch(`${base}/tasks/${body.task._id}`).send({ status: "done" });
  assert.ok(moved.body.task.completedAt);
  assert.equal(moved.body.task.title, "Ship it");

  await owner.agent.post(`${base}/tasks/${body.task._id}/comments`).send({ message: "nice" });
  const activity = await viewer.agent.get(`${base}/tasks/${body.task._id}/activity`);
  assert.equal(activity.body.activity.length, 3);

  const stats = await viewer.agent.get(`${base}/tasks/stats`);
  assert.equal(stats.body.stats.done, 1);

  const history = async () => (await owner.agent.get(`${base}/invites`)).body.invites.map((i) => i.status);
  assert.deepEqual(await history(), ["accepted"]);

  await owner.agent.delete(`${base}/members/${viewer.user._id}`);
  assert.equal((await viewer.agent.get(`${base}/tasks`)).status, 404);
  assert.deepEqual(await history(), ["removed"]);

  // A removed person can be invited again, and a cancelled invite cannot be accepted.
  await owner.agent.post(`${base}/members`).send({ email: viewer.user.email, role: "member" });
  const [again] = (await viewer.agent.get("/api/invites")).body.invites;
  assert.equal((await owner.agent.delete(`${base}/invites/${again._id}`)).status, 204);
  assert.equal((await viewer.agent.post(`/api/invites/${again._id}/accept`)).status, 404);
  assert.deepEqual(await history(), ["cancelled"]);
});

test("finishing a repeating task schedules exactly one next occurrence", async () => {
  const { agent, project } = await signup("repeater");
  const base = `/api/projects/${project._id}/tasks`;
  const { body } = await agent
    .post(base)
    .send({ title: "Rent", repeat: "monthly", dueDate: "2026-01-31T10:00:00.000Z" });

  for (const status of ["done", "todo", "done"]) {
    await agent.patch(`${base}/${body.task._id}`).send({ status });
  }

  const tasks = (await agent.get(base)).body.tasks;
  assert.equal(tasks.length, 2);
  const next = tasks.find((t) => t._id !== body.task._id);
  assert.equal(next.dueDate, "2026-02-28T10:00:00.000Z");

  await agent.patch(`${base}/${next._id}`).send({ status: "done" });
  const third = (await agent.get(base)).body.tasks.at(-1);
  assert.equal(third.dueDate, "2026-03-31T10:00:00.000Z");
  assert.equal((await agent.get(`${base}/stats?timeZone=Asia/Kolkata`)).status, 200);
  assert.equal((await agent.get(`${base}/stats?timeZone=Nope/Zone`)).status, 400);
});

test("changing the password signs out old sessions", async () => {
  const { agent, user } = await signup("changer");
  const old = (await agent.post("/api/auth/login").send({ email: user.email, password: "password123" }))
    .headers["set-cookie"][0].split(";")[0];

  const wrong = await agent.post("/api/auth/password").send({ currentPassword: "nope", newPassword: "newpassword1" });
  assert.equal(wrong.status, 400);
  const ok = await agent.post("/api/auth/password").send({ currentPassword: "password123", newPassword: "newpassword1" });
  assert.equal(ok.status, 204);

  assert.equal((await agent.get("/api/auth/me")).status, 200);
  assert.equal((await request(app).get("/api/auth/me").set("Cookie", old)).status, 401);
});

test("no account exists until the emailed code is entered, and guesses are limited", async () => {
  const email = "otp@example.com";
  const agent = request.agent(app);
  const started = await agent.post("/api/auth/signup").send({ username: "otp user", email, password: "password123" });
  const { token } = started.body;
  const { code } = outbox.at(-1);
  const wrong = code === "000000" ? "111111" : "000000";

  assert.equal((await agent.post("/api/auth/login").send({ email, password: "password123" })).status, 401);
  for (let i = 0; i < 5; i++) {
    assert.equal((await agent.post("/api/auth/verify").send({ email, code: wrong, token })).status, 400);
  }
  assert.equal((await agent.post("/api/auth/verify").send({ email, code, token })).status, 400);
});

test("a code only works for the browser that asked, and parallel requests send one mail", async () => {
  const email = "race@example.com";
  const body = { username: "racer", email, password: "password123" };
  const sentBefore = outbox.length;
  const results = await Promise.all(Array.from({ length: 5 }, () => request(app).post("/api/auth/signup").send(body)));

  assert.deepEqual(results.map((r) => r.status).sort(), [202, 429, 429, 429, 429]);
  assert.equal(outbox.length, sentBefore + 1);
  const { code } = outbox.at(-1);
  const other = await request(app).post("/api/auth/verify").send({ email, code, token: "someone-else" });
  assert.equal(other.status, 400);
  const { token } = results.find((r) => r.status === 202).body;
  assert.equal((await request(app).post("/api/auth/verify").send({ email, code, token })).status, 201);
});

test("a stale checklist cannot overwrite a newer one", async () => {
  const { agent, project } = await signup("listowner");
  const base = `/api/projects/${project._id}/tasks`;
  const { body } = await agent.post(base).send({ title: "t", checklist: [{ text: "a", done: false }] });
  const url = `${base}/${body.task._id}`;
  const was = [{ text: "a", done: false }];

  const first = await agent.patch(url).send({ checklist: [{ text: "a", done: true }], checklistWas: was });
  assert.equal(first.status, 200);
  const stale = await agent.patch(url).send({ checklist: [...was, { text: "b", done: false }], checklistWas: was });
  assert.equal(stale.status, 409);
});
