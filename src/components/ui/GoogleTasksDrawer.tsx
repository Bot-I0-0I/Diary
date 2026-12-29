import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { type User } from 'firebase/auth';
import { CheckCircle2, Circle, LogOut, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import {
  getGoogleAccessToken,
  initGoogleAuth,
  signInWithGoogleForTasks,
  signOutGoogleTasks,
} from '../../utils/googleAuth';
import {
  createTask,
  deleteTask,
  listTaskLists,
  listTasks,
  toggleTaskCompleted,
  type GoogleTaskItem,
  type GoogleTaskList,
} from '../../utils/googleTasks';

interface GoogleTasksDrawerProps {
  onClose: () => void;
}

interface PendingConfirm {
  type: 'toggle' | 'delete';
  task: GoogleTaskItem;
}

export function GoogleTasksDrawer({ onClose }: GoogleTasksDrawerProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [lists, setLists] = useState<GoogleTaskList[]>([]);
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<GoogleTaskItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const loadTasksData = useCallback(async (accessToken: string, preferredListId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const fetchedLists = await listTaskLists(accessToken);
      setLists(fetchedLists);
      const chosenId =
        (preferredListId && fetchedLists.some((l) => l.id === preferredListId)
          ? preferredListId
          : fetchedLists[0]?.id) || null;
      setActiveListId(chosenId);
      if (chosenId) {
        const fetchedTasks = await listTasks(accessToken, chosenId);
        setTasks(fetchedTasks);
      } else {
        setTasks([]);
      }
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        setToken(null);
        setUser(null);
        setAuthNotice('Your Google Tasks session expired. Please sign in again.');
      } else {
        setError(e.message || 'Could not load Google Tasks.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setIsCheckingAuth(false);
        void loadTasksData(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsub;
  }, [loadTasksData]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setError(null);
    try {
      const res = await signInWithGoogleForTasks();
      setUser(res.user);
      setToken(res.accessToken);
      await loadTasksData(res.accessToken);
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleTasks();
    setUser(null);
    setToken(null);
    setLists([]);
    setTasks([]);
    setActiveListId(null);
  };

  const handleSelectList = async (listId: string) => {
    setActiveListId(listId);
    const activeToken = getGoogleAccessToken() || token;
    if (!activeToken) return;
    setLoading(true);
    setError(null);
    try {
      const fetched = await listTasks(activeToken, listId);
      setTasks(fetched);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load tasks for this list.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddTask = async (e: FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    const activeToken = getGoogleAccessToken() || token;
    if (!title || !activeToken || !activeListId) return;
    setLoading(true);
    setError(null);
    try {
      const created = await createTask(activeToken, activeListId, title);
      setTasks((prev) => [created, ...prev]);
      setNewTaskTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create task.');
    } finally {
      setLoading(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || !activeListId) return;
    const activeToken = getGoogleAccessToken() || token;
    if (!activeToken) return;
    const { type, task } = pendingConfirm;
    setPendingConfirm(null);
    setLoading(true);
    setError(null);
    try {
      if (type === 'toggle') {
        const updated = await toggleTaskCompleted(activeToken, activeListId, task);
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } else {
        await deleteTask(activeToken, activeListId, task.id);
        setTasks((prev) => prev.filter((t) => t.id !== task.id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update Google Task.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#24201C]/35"
      role="dialog"
      aria-modal="true"
      aria-label="Google Tasks"
    >
      <div className="w-full max-w-md h-full bg-[#FAF7F2] border-l border-[#DFD8CD] shadow-2xl flex flex-col">
        <div className="p-5 border-b border-[#E5DDD0] flex items-center justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#24201C]">Google Tasks</h2>
            <p className="mt-0.5 text-xs text-[#6B6258]">
              Optional sync · Journal entries remain 100% local
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Tasks"
            className="w-9 h-9 rounded-lg hover:bg-[#ECE6DA] flex items-center justify-center text-[#5C544B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col">
          {isCheckingAuth ? (
            <div className="py-12 text-center text-sm text-[#6B6258]">Checking connection…</div>
          ) : !user || !token ? (
            <div className="my-auto py-8 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-xl bg-[#E7EDE8] text-[#3F5B4B] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="font-editorial text-xl font-semibold text-[#24201C]">
                Connect Google Tasks
              </h3>
              <p className="text-xs text-[#5C544B] max-w-xs mx-auto leading-relaxed">
                Sign in with Google to view, add, complete, and organize your personal task lists right alongside your journal. Nothing from your diary is ever uploaded.
              </p>

              {authNotice && (
                <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
                  {authNotice}
                </p>
              )}

              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleSignIn()}
                className="gsi-material-button mx-auto"
              >
                <div className="gsi-material-button-icon">
                  <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                </div>
                <span>{isSigningIn ? 'Signing in…' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#5C544B]">
                <span className="truncate">{user.email || user.displayName}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void loadTasksData(token, activeListId)}
                    aria-label="Refresh tasks"
                    className="p-1.5 rounded-lg hover:bg-[#ECE6DA]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="flex items-center gap-1 text-[#8E3C24] hover:underline"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              </div>

              {lists.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => void handleSelectList(l.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                        activeListId === l.id
                          ? 'bg-[#3F5B4B] text-[#FAF7F2]'
                          : 'bg-[#EDE7DC] text-[#5C544B] hover:bg-[#E2DACB]'
                      }`}
                    >
                      {l.title}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddTask} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a task to this list…"
                  aria-label="New task title"
                  className="flex-1 h-10 px-3 rounded-lg border border-[#D4CCC0] text-xs bg-white focus:outline-none focus:border-[#3F5B4B]"
                />
                <button
                  type="submit"
                  disabled={loading || !newTaskTitle.trim() || !activeListId}
                  className="h-10 px-3 rounded-lg bg-[#3F5B4B] text-[#FAF7F2] text-xs font-medium flex items-center gap-1 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#7B3422] bg-[#F6EBE6] border border-[#E3C8BC] px-3 py-2 rounded-lg">
                  {error}
                </p>
              )}

              {loading && tasks.length === 0 ? (
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-11 rounded-lg bg-[#EDE7DC]" />
                  ))}
                </div>
              ) : tasks.length === 0 ? (
                <p className="text-xs text-[#7A7166] py-6 text-center">
                  No tasks in this list yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {tasks.map((task) => {
                    const done = task.status === 'completed';
                    return (
                      <li
                        key={task.id}
                        className="flex items-start justify-between gap-2 p-3 rounded-lg bg-white border border-[#E5DDD0]"
                      >
                        <button
                          type="button"
                          onClick={() => setPendingConfirm({ type: 'toggle', task })}
                          aria-label={done ? `Mark '${task.title}' incomplete` : `Mark '${task.title}' complete`}
                          className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[#3F5B4B] mt-0.5 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#9C9285] mt-0.5 shrink-0" />
                          )}
                          <span className={`text-xs leading-relaxed ${done ? 'line-through text-[#8D8377]' : 'text-[#24201C]'}`}>
                            {task.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingConfirm({ type: 'delete', task })}
                          aria-label={`Delete task '${task.title}'`}
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[#8D8377] hover:bg-[#F6EBE6] hover:text-[#8E3C24] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {pendingConfirm && (
          <div className="p-4 border-t border-[#E3C8BC] bg-[#F6EBE6] space-y-2.5">
            <p className="text-xs font-medium text-[#6D3725]">
              {pendingConfirm.type === 'delete'
                ? `Delete “${pendingConfirm.task.title}” from Google Tasks?`
                : pendingConfirm.task.status === 'completed'
                ? `Reopen “${pendingConfirm.task.title}” in Google Tasks?`
                : `Mark “${pendingConfirm.task.title}” as completed in Google Tasks?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="h-8 px-3 rounded-md bg-white border border-[#E3C8BC] text-xs text-[#4D453D]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void executeConfirmedAction()}
                className="h-8 px-3 rounded-md bg-[#8E3C24] text-white text-xs font-medium"
              >
                Confirm
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
