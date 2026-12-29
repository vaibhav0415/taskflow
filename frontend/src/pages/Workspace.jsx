import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import api, { errorMessage } from "../utils/api.js";
import { useAuth } from "../context/auth.js";
import { parseQuickAdd } from "../utils/quickAdd.js";
import { isDueToday, isOverdue, PRIORITIES } from "../utils/constants.js";
import Board from "../components/Board.jsx";
import Dashboard from "../components/Dashboard.jsx";
import Invites from "../components/Invites.jsx";
import Members from "../components/Members.jsx";
import PasswordModal from "../components/PasswordModal.jsx";
import TaskModal from "../components/TaskModal.jsx";

const TABS = ["board", "dashboard", "members"];

const fail = (error) => toast.error(errorMessage(error));

export default function Workspace() {
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState([]);
  const [invites, setInvites] = useState([]);
  const [projectId, setProjectId] = useState("");
  const [tasks, setTasks] = useState([]);
  const [tab, setTab] = useState("board");
  const [openId, setOpenId] = useState(null);
  const [quick, setQuick] = useState("");
  const adding = useRef(false);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("");
  const [mine, setMine] = useState(false);
  const [dueOnly, setDueOnly] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const project = projects.find((p) => p._id === projectId);
  const role = project?.members.find((m) => m.user._id === user._id)?.role;
  const canEdit = Boolean(role) && role !== "viewer";
  const canManage = role === "admin" || role === "owner";
  
  // Remembers the selected project so a slow response for another one is ignored.
  const activeId = useRef("");
  // Bumped on every local change, so a refresh that started earlier cannot undo it.
  const version = useRef(0);

  const selectProject = useCallback((id) => {
    // Re-selecting would clear the board without triggering a reload.
    if (id === activeId.current) return;
    activeId.current = id;
    setProjectId(id);
    setTasks([]);
    setOpenId(null);
  }, []);

  // Also picks another project if the selected one is gone (deleted or access removed).
  const loadProjects = useCallback(() => {
    api
      .get("/invites")
      .then(({ data }) => setInvites(data.invites))
      .catch(fail);
    api
      .get("/projects")
      .then(({ data }) => {
        setProjects(data.projects);
        if (!data.projects.some((p) => p._id === activeId.current)) {
          selectProject(data.projects[0]?._id ?? "");
        }
      })
      .catch(fail);
  }, [selectProject]);

  useEffect(() => loadProjects(), [loadProjects]);

  const loadTasks = useCallback(() => {
    if (!projectId) return;
    const startedAt = version.current;
    api
      .get(`/projects/${projectId}/tasks`)
      .then(({ data }) => {
        if (activeId.current === projectId && version.current === startedAt) setTasks(data.tasks);
      })
      .catch((error) => (error.response?.status === 404 ? loadProjects() : fail(error)));
  }, [projectId, loadProjects]);

  // Poll while visible (and on focus) so teammates' changes show up.
  useEffect(() => {
    loadTasks();
    const refresh = () => {
      loadProjects();
      loadTasks();
    };
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), 15000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [loadTasks, loadProjects]);

  const answerInvite = async (id, accept) => {
    try {
      await (accept ? api.post(`/invites/${id}/accept`) : api.delete(`/invites/${id}`));
    } catch (error) {
      fail(error);
    }
    loadProjects();
  };

  const createProject = async () => {
    const name = window.prompt("Project name")?.trim();
    if (!name) return;
    try {
      const { data } = await api.post("/projects", { name });
      setProjects((current) => [...current, data.project]);
      selectProject(data.project._id);
    } catch (error) {
      fail(error);
    }
  };

  const createTask = async (event) => {
    event.preventDefault();
    if (adding.current) return;
    const fields = parseQuickAdd(quick);
    if (!fields.title) return toast.error("Task needs a title");
    adding.current = true;
    try {
      const { data } = await api.post(`/projects/${projectId}/tasks`, fields);
      setQuick("");
      if (activeId.current !== projectId) return;
      version.current += 1;
      setTasks((current) => [...current, data.task]);
    } catch (error) {
      fail(error);
    } finally {
      adding.current = false;
    }
  };

  const updateTask = async (id, changes) => {
    version.current += 1;
    try {
      const { data } = await api.patch(`/projects/${projectId}/tasks/${id}`, changes);
      version.current += 1;
      setTasks((current) => current.map((t) => (t._id === id ? data.task : t)));
      // Finishing a repeating task creates the next one on the server.
      if (changes.status === "done" && data.task.repeat !== "none") loadTasks();
      return true;
    } catch (error) {
      fail(error);
      return false;
    }
  };

  // Move the card immediately, save in the background, reload if the save fails.
  const moveTask = async (id, changes) => {
    setTasks((current) => current.map((t) => (t._id === id ? { ...t, ...changes } : t)));
    if (!(await updateTask(id, changes))) loadTasks();
  };

  const deleteTask = async (id) => {
    try {
      await api.delete(`/projects/${projectId}/tasks/${id}`);
      version.current += 1;
      setTasks((current) => current.filter((t) => t._id !== id));
      setOpenId(null);
    } catch (error) {
      fail(error);
    }
  };

  const term = search.toLowerCase();
  const visible = tasks.filter(
    (t) =>
      (!term || [t.title, t.description, ...t.labels].join(" ").toLowerCase().includes(term)) &&
      (!priority || t.priority === priority) &&
      (!mine || t.assignee === user._id) &&
      (!dueOnly || isOverdue(t) || isDueToday(t))
  );
  const open = tasks.find((t) => t._id === openId);
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const overdue = tasks.filter(isOverdue).length;
  const dueToday = tasks.filter((t) => isDueToday(t) && !isOverdue(t)).length;
  const progress = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-1 bg-slate-900 p-4 text-slate-300 md:sticky md:top-0 md:h-screen md:w-60">
        <div className="mb-5 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">T</span>
          <h1 className="text-lg font-bold text-white">TaskFlow</h1>
        </div>
        <p className="px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Projects</p>
        <nav className="space-y-1 overflow-y-auto">
          {projects.map((p) => (
            <button
              key={p._id}
              onClick={() => selectProject(p._id)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${p._id === projectId ? "bg-slate-800 font-medium text-white" : "hover:bg-slate-800/60"}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-700 text-xs uppercase text-white">
                {p.name[0]}
              </span>
              <span className="truncate">{p.name}</span>
            </button>
          ))}
        </nav>
        <button onClick={createProject} className="rounded-lg px-2 py-2 text-left text-sm text-slate-400 hover:bg-slate-800/60 hover:text-white">
          + New project
        </button>
        <div className="mt-auto flex items-center gap-2 border-t border-slate-800 pt-3 text-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 font-semibold uppercase text-white">
            {user.username[0]}
          </span>
          <span className="min-w-0 flex-1 truncate text-white">{user.username}</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => setChangingPassword(true)} title="Change password" className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-2 py-2 text-xs font-medium text-slate-200 hover:border-brand-500 hover:bg-brand-500/10">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z" />
            </svg>
            Password
          </button>
          <button onClick={logout} className="flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-2 py-2 text-xs font-medium text-slate-200 hover:border-red-500 hover:bg-red-500/10 hover:text-red-300">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 md:p-6">
        <Invites invites={invites} onAnswer={answerInvite} />
        {!project ? (
          <p className="text-slate-500">Create a project to get started.</p>
        ) : (
          <>
            <header className="mb-4 flex flex-wrap items-center gap-2">
              <div className="mr-auto">
                <h2 className="text-2xl font-bold">{project.name}</h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <div className="h-1.5 w-40 rounded-full bg-slate-200">
                    <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${progress}%` }} />
                  </div>
                  {doneCount} of {tasks.length} done
                </div>
              </div>
              {TABS.map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`capitalize ${tab === t ? "btn" : "btn-ghost"}`}>
                  {t}
                </button>
              ))}
            </header>

            {tab === "board" && (
              <>
                {(overdue > 0 || dueToday > 0 || dueOnly) && (
                  <button
                    onClick={() => setDueOnly(!dueOnly)}
                    className="mb-3 w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-sm text-amber-900"
                  >
                    ⏰ {overdue} overdue, {dueToday} due today · {dueOnly ? "show all tasks" : "show only these"}
                  </button>
                )}
                {canEdit && (
                  <form onSubmit={createTask} className="mb-3 flex gap-2">
                    <input
                      className="field"
                      aria-label="Quick add task"
                      placeholder="Quick add: Send report tomorrow 5pm !high #work"
                      value={quick}
                      onChange={(e) => setQuick(e.target.value)}
                    />
                    <button className="btn">Add</button>
                  </form>
                )}
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <input className="field max-w-xs" placeholder="Search tasks" value={search} onChange={(e) => setSearch(e.target.value)} />
                  <select className="field w-40 capitalize" aria-label="Filter by priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="">All priorities</option>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1 text-sm">
                    <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />
                    Assigned to me
                  </label>
                </div>
                <Board tasks={visible} members={project.members} canEdit={canEdit} onMove={moveTask} onOpen={setOpenId} />
              </>
            )}
            {tab === "dashboard" && <Dashboard key={projectId} projectId={projectId} tasks={tasks} />}
            {tab === "members" && (
              <Members
                key={projectId}
                project={project}
                canManage={canManage}
                onChange={(updated) => {
                  setProjects((current) => current.map((p) => (p._id === updated._id ? updated : p)));
                  loadTasks();
                }}
              />
            )}
          </>
        )}
      </main>

      {changingPassword && <PasswordModal onClose={() => setChangingPassword(false)} />}

      {open && (
        <TaskModal
          key={open._id}
          projectId={projectId}
          task={open}
          members={project.members}
          canEdit={canEdit}
          onClose={() => setOpenId(null)}
          onSave={updateTask}
          onDelete={deleteTask}
        />
      )}
    </div>
  );
}
