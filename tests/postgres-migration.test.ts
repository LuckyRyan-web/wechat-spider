import assert from 'node:assert/strict';
import { normalizeJsonValue, sqliteBooleanToPostgres } from '../scripts/sqlite-to-postgres-utils';
import { postgresMigrations } from '../server/db/postgres-migrations';

assert.equal(postgresMigrations[0]?.version, 5);
assert.match(postgresMigrations[0]?.description ?? '', /PostgreSQL/i);

const initSql = postgresMigrations[0]?.sql.join('\n') ?? '';

for (const tableName of [
    'articles',
    'article_html',
    'watch_accounts',
    'task_runs',
    'article_analysis',
    'article_comments',
    'article_comment_replies',
    'app_settings',
    'article_candidates',
]) {
    assert.match(initSql, new RegExp(`CREATE TABLE IF NOT EXISTS ${tableName}`));
}

for (const jsonbColumn of ['raw_json JSONB', 'result JSONB', 'data_json JSONB']) {
    assert.match(initSql, new RegExp(jsonbColumn));
}

assert.deepEqual(normalizeJsonValue('{"ok":true}'), { ok: true });
assert.deepEqual(normalizeJsonValue('[1,2,3]'), [1, 2, 3]);
assert.deepEqual(normalizeJsonValue('not json'), { _raw: 'not json' });
assert.deepEqual(normalizeJsonValue(''), {});
assert.equal(sqliteBooleanToPostgres(1), true);
assert.equal(sqliteBooleanToPostgres(0), false);
assert.equal(sqliteBooleanToPostgres(null), false);

console.log('postgres migration helpers ok');
