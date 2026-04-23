import { getDb } from './index';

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

export function createTaskRun(task: Omit<TaskRunRow, 'id'>): number {
    const db = getDb();
    const info = db
        .prepare(
            `INSERT INTO task_runs (fakeid, type, status, started_at, finished_at, result, error)
       VALUES (@fakeid, @type, @status, @started_at, @finished_at, @result, @error)`
        )
        .run(task);
    return Number(info.lastInsertRowid);
}

export function updateTaskRun(
    id: number,
    updates: { status?: string; finished_at?: number; result?: string; error?: string }
): void {
    const db = getDb();
    const setClauses: string[] = [];
    const values: any[] = [];

    if (updates.status !== undefined) {
        setClauses.push('status = ?');
        values.push(updates.status);
    }
    if (updates.finished_at !== undefined) {
        setClauses.push('finished_at = ?');
        values.push(updates.finished_at);
    }
    if (updates.result !== undefined) {
        setClauses.push('result = ?');
        values.push(updates.result);
    }
    if (updates.error !== undefined) {
        setClauses.push('error = ?');
        values.push(updates.error);
    }

    if (setClauses.length === 0) return;

    values.push(id);
    db.prepare(`UPDATE task_runs SET ${setClauses.join(', ')} WHERE id = ?`).run(...values);
}

export function getTaskRuns(options?: { fakeid?: string; type?: string; limit?: number }): TaskRunRow[] {
    const db = getDb();
    const conditions: string[] = [];
    const values: any[] = [];

    if (options?.fakeid) {
        conditions.push('fakeid = ?');
        values.push(options.fakeid);
    }
    if (options?.type) {
        conditions.push('type = ?');
        values.push(options.type);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = options?.limit || 50;
    values.push(limit);

    return db
        .prepare(`SELECT * FROM task_runs ${where} ORDER BY started_at DESC LIMIT ?`)
        .all(...values) as TaskRunRow[];
}
