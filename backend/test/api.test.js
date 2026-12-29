import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongo, app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 90000 } });
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = mongo.getUri();
  process.env.JWT_SECRET_KEY = "test-only-secret";
  const { createApp } = await import("../src/app.js");
  app = createApp();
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
  assert.equal(res.status, 201, res.text);
  const projects = await agent.get("/api/projects");
  return { agent, user: res.body.user, project: projects.body.projects[0] };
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

  await owner.agent.delete(`${base}/members/${viewer.user._id}`);
  assert.equal((await viewer.agent.get(`${base}/tasks`)).status, 404);
});
