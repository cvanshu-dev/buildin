"use client";

import { useCallback, useEffect, useState } from "react";

type Task = { id: string; title: string; description?: string | null; status: string; priority: string; dueAt?: string | null; assignee?: { name: string } | null };
const priorities = ["LOW", "NORMAL", "HIGH", "URGENT"];
const statuses = ["TODO", "IN_PROGRESS", "BLOCKED", "COMPLETED"];

export function CollaborationTaskManager({ collaborationId }: { collaborationId: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [dueAt, setDueAt] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/collaborations/${collaborationId}/tasks`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load tasks.");
      setTasks(result.tasks ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load tasks.");
    } finally {
      setLoading(false);
    }
  }, [collaborationId]);

  useEffect(() => { void load(); }, [load]);

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim().length < 3) return;
    setBusy("create");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/collaborations/${collaborationId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), description: description.trim() || undefined, priority, dueAt: dueAt ? new Date(dueAt).toISOString() : undefined }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not create task.");
      setTitle(""); setDescription(""); setPriority("NORMAL"); setDueAt("");
      setMessage("Task added to the collaboration.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create task.");
    } finally {
      setBusy("");
    }
  }

  async function updateTask(task: Task, status: string) {
    setBusy(task.id);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/collaborations/${collaborationId}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update task.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update task.");
    } finally {
      setBusy("");
    }
  }

  return <section className="rounded-2xl border border-slate-200 bg-white p-5">
    <div className="flex items-center justify-between gap-3"><div><h2 className="font-semibold text-slate-950">Execution tasks</h2><p className="mt-1 text-xs text-slate-500">Internal checklist for Buildin staff. Tasks do not change brand or creator dashboard controls.</p></div><button onClick={() => void load()} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold">Refresh</button></div>
    {message && <p role="status" className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{message}</p>}
    <form onSubmit={createTask} className="mt-4 grid gap-3 md:grid-cols-2">
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Task title<input value={title} onChange={e => setTitle(e.target.value)} minLength={3} maxLength={180} required placeholder="e.g. Call creator to confirm shoot schedule" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"/></label>
      <label className="text-xs font-semibold text-slate-600">Priority<select value={priority} onChange={e => setPriority(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">{priorities.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="text-xs font-semibold text-slate-600">Due date<input type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
      <label className="text-xs font-semibold text-slate-600 md:col-span-2">Description<textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={2000} rows={2} placeholder="Internal instructions and context" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal"/></label>
      <div className="md:col-span-2"><button disabled={busy === "create" || title.trim().length < 3} className="rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{busy === "create" ? "Adding…" : "Add task"}</button></div>
    </form>
    <div className="mt-5 divide-y divide-slate-100">
      {tasks.map(task => <div key={task.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><p className="font-medium text-slate-900">{task.title}</p>{task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{task.description}</p>}<p className="mt-1 text-xs text-slate-500">{task.assignee?.name ?? "Unassigned"} · {task.priority} · {task.dueAt ? new Date(task.dueAt).toLocaleString("en-IN") : "No due date"}</p></div>
        <select aria-label={`Status for ${task.title}`} value={task.status} disabled={busy === task.id} onChange={e => void updateTask(task, e.target.value)} className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold"><option value={task.status}>{task.status.replaceAll("_", " ")}</option>{statuses.filter(value => value !== task.status).map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select>
      </div>)}
      {!tasks.length && !loading && <p className="py-6 text-center text-sm text-slate-500">No execution tasks yet. Add the first task above.</p>}
    </div>
    {loading && <p className="py-3 text-sm text-slate-500">Loading tasks…</p>}
  </section>;
}
