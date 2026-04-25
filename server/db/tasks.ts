import { execute, query, queryOne } from './postgres';

export interface TaskRunRow {
    id?: number;
    fakeid: string;
    type: 'crawl' | 'analyze';
    status: 'pending' | 'running' | 'completed' | 'failed';
    started_at: number;
    finished_at: number | null;
    result: string | null;
    error: string | null;
}

export async function createTaskRun(task: Omit<TaskRunRow, 'id'>): Promise<number> {
    const row = await queryOne<{ id: string }>(
        `INSERT INTO task_runs (fakeid, type, status, started_at, finished_at, result, error)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [task.fakeid, task.type, task.status, task.started_at, task.finished_at, task.result, task.error]
    );
    return Number(row?.id);
}

export async function updateTaskRun(
    id: number,
    updates: { status?: string; finished_at?: number; result?: string; error?: string }
): Promise<void> {
    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (updates.status !== undefined) {
        values.push(updates.status);
        setClauses.push(`status = $${values.length}`);
    }
    if (updates.finished_at !== undefined) {
        values.push(updates.finished_at);
        setClauses.push(`finished_at = $${values.length}`);
    }
    if (updates.result !== undefined) {
        values.push(updates.result);
        setClauses.push(`result = $${values.length}`);
    }
    if (updates.error !== undefined) {
        values.push(updates.error);
        setClauses.push(`error = $${values.length}`);
    }

    if (setClauses.length === 0) return;

    values.push(id);
    await execute(`UPDATE task_runs SET ${setClauses.join(', ')} WHERE id = $${values.length}`, values);
}

export async function getTaskRuns(options?: { fakeid?: string; type?: string; limit?: number }): Promise<TaskRunRow[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (options?.fakeid) {
        values.push(options.fakeid);
        conditions.push(`fakeid = $${values.length}`);
    }
    if (options?.type) {
        values.push(options.type);
        conditions.push(`type = $${values.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    values.push(options?.limit || 50);

    return query<TaskRunRow>(
        `SELECT * FROM task_runs ${where} ORDER BY started_at DESC LIMIT $${values.length}`,
        values
    );
}
