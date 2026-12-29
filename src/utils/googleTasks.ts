export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  status: 'needsAction' | 'completed';
  due?: string;
  updated?: string;
}

const BASE = 'https://tasks.googleapis.com/tasks/v1';

async function apiFetch<T>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  if (res.status === 401) {
    const err = new Error('Your Google Tasks session expired. Please sign in again.');
    (err as Error & { status?: number }).status = 401;
    throw err;
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(body || `Google Tasks request failed (${res.status})`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function listTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const data = await apiFetch<{ items?: GoogleTaskList[] }>(`${BASE}/users/@me/lists`, accessToken);
  return data.items || [];
}

export async function listTasks(accessToken: string, taskListId: string): Promise<GoogleTaskItem[]> {
  const data = await apiFetch<{ items?: GoogleTaskItem[] }>(
    `${BASE}/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&showHidden=false&maxResults=100`,
    accessToken
  );
  return data.items || [];
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  title: string,
  notes?: string
): Promise<GoogleTaskItem> {
  return apiFetch<GoogleTaskItem>(`${BASE}/lists/${encodeURIComponent(taskListId)}/tasks`, accessToken, {
    method: 'POST',
    body: JSON.stringify({ title, notes: notes || undefined }),
  });
}

export async function toggleTaskCompleted(
  accessToken: string,
  taskListId: string,
  task: GoogleTaskItem
): Promise<GoogleTaskItem> {
  const nextStatus = task.status === 'completed' ? 'needsAction' : 'completed';
  return apiFetch<GoogleTaskItem>(
    `${BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(task.id)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    }
  );
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await apiFetch<void>(
    `${BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    { method: 'DELETE' }
  );
}
