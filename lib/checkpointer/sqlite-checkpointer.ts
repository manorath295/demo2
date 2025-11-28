import { BaseCheckpointSaver, Checkpoint, CheckpointMetadata, CheckpointTuple } from '@langchain/langgraph';
import Database from 'better-sqlite3';
import path from 'path';

/**
 * SQLite Persistent Checkpointer for LangGraph
 * Stores conversation state in SQLite database for persistence across sessions
 */
export class SQLiteCheckpointer extends BaseCheckpointSaver {
    private db: Database.Database;

    constructor(dbPath?: string) {
        super();
        const finalPath = dbPath || path.join(process.cwd(), 'langgraph_checkpoints.db');
        this.db = new Database(finalPath);
        this.initDB();
        console.log(`✅ SQLite Checkpointer initialized at: ${finalPath}`);
    }

    private initDB() {
        // Create checkpoints table
        this.db.exec(`
      CREATE TABLE IF NOT EXISTS checkpoints (
        thread_id TEXT NOT NULL,
        checkpoint_id TEXT NOT NULL,
        parent_checkpoint_id TEXT,
        checkpoint_data TEXT NOT NULL,
        metadata TEXT,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (thread_id, checkpoint_id)
      )
    `);

        // Create index for faster lookups
        this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_thread_id ON checkpoints(thread_id);
      CREATE INDEX IF NOT EXISTS idx_created_at ON checkpoints(created_at);
    `);

        console.log('✅ Checkpoints table initialized');
    }

    async getTuple(config: { configurable?: { thread_id?: string; checkpoint_id?: string } }): Promise<CheckpointTuple | undefined> {
        const threadId = config.configurable?.thread_id;
        const checkpointId = config.configurable?.checkpoint_id;

        if (!threadId) {
            return undefined;
        }

        let query: string;
        let params: any[];

        if (checkpointId) {
            // Get specific checkpoint
            query = 'SELECT * FROM checkpoints WHERE thread_id = ? AND checkpoint_id = ?';
            params = [threadId, checkpointId];
        } else {
            // Get latest checkpoint for thread
            query = 'SELECT * FROM checkpoints WHERE thread_id = ? ORDER BY created_at DESC LIMIT 1';
            params = [threadId];
        }

        const row = this.db.prepare(query).get(...params) as any;

        if (!row) {
            return undefined;
        }

        return {
            config: {
                configurable: {
                    thread_id: row.thread_id,
                    checkpoint_id: row.checkpoint_id,
                },
            },
            checkpoint: JSON.parse(row.checkpoint_data),
            metadata: row.metadata ? JSON.parse(row.metadata) : {},
            parentConfig: row.parent_checkpoint_id
                ? {
                    configurable: {
                        thread_id: row.thread_id,
                        checkpoint_id: row.parent_checkpoint_id,
                    },
                }
                : undefined,
        };
    }

    async *list(config: { configurable?: { thread_id?: string } }, limit?: number): AsyncGenerator<CheckpointTuple> {
        const threadId = config.configurable?.thread_id;

        if (!threadId) {
            return;
        }

        const query = `
      SELECT * FROM checkpoints 
      WHERE thread_id = ? 
      ORDER BY created_at DESC 
      ${limit ? `LIMIT ${limit}` : ''}
    `;

        const rows = this.db.prepare(query).all(threadId) as any[];

        for (const row of rows) {
            yield {
                config: {
                    configurable: {
                        thread_id: row.thread_id,
                        checkpoint_id: row.checkpoint_id,
                    },
                },
                checkpoint: JSON.parse(row.checkpoint_data),
                metadata: row.metadata ? JSON.parse(row.metadata) : {},
                parentConfig: row.parent_checkpoint_id
                    ? {
                        configurable: {
                            thread_id: row.thread_id,
                            checkpoint_id: row.parent_checkpoint_id,
                        },
                    }
                    : undefined,
            };
        }
    }

    async put(config: { configurable?: { thread_id?: string; checkpoint_id?: string } }, checkpoint: Checkpoint, metadata?: CheckpointMetadata): Promise<{ configurable: { thread_id: string; checkpoint_id: string } }> {
        const threadId = config.configurable?.thread_id || `thread_${Date.now()}`;
        const checkpointId = config.configurable?.checkpoint_id || `checkpoint_${Date.now()}`;

        // Get parent checkpoint ID from metadata
        const parentCheckpointId = metadata?.parent_checkpoint_id || null;

        this.db
            .prepare(
                `INSERT OR REPLACE INTO checkpoints 
        (thread_id, checkpoint_id, parent_checkpoint_id, checkpoint_data, metadata, created_at) 
        VALUES (?, ?, ?, ?, ?, ?)`
            )
            .run(threadId, checkpointId, parentCheckpointId, JSON.stringify(checkpoint), metadata ? JSON.stringify(metadata) : null, Date.now());

        console.log(`[Checkpointer] 💾 Saved checkpoint: ${threadId}/${checkpointId}`);

        return {
            configurable: {
                thread_id: threadId,
                checkpoint_id: checkpointId,
            },
        };
    }

    /**
     * Delete all checkpoints for a thread (e.g., when user logs out)
     */
    deleteThread(threadId: string) {
        this.db.prepare('DELETE FROM checkpoints WHERE thread_id = ?').run(threadId);
        console.log(`[Checkpointer] 🗑️ Deleted all checkpoints for thread: ${threadId}`);
    }

    /**
     * Get conversation history for a thread
     */
    getThreadHistory(threadId: string, limit: number = 10): any[] {
        const rows = this.db
            .prepare(
                `SELECT checkpoint_data, created_at 
        FROM checkpoints 
        WHERE thread_id = ? 
        ORDER BY created_at DESC 
        LIMIT ?`
            )
            .all(threadId, limit) as any[];

        return rows.map((row) => ({
            checkpoint: JSON.parse(row.checkpoint_data),
            timestamp: new Date(row.created_at),
        }));
    }

    /**
     * Get stats
     */
    getStats() {
        const totalCheckpoints = (this.db.prepare('SELECT COUNT(*) as count FROM checkpoints').get() as any).count;
        const totalThreads = (this.db.prepare('SELECT COUNT(DISTINCT thread_id) as count FROM checkpoints').get() as any).count;

        return {
            totalCheckpoints,
            totalThreads,
        };
    }

    /**
     * Close database connection
     */
    close() {
        this.db.close();
        console.log('[Checkpointer] 🔒 Database closed');
    }
}
