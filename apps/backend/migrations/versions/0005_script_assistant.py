"""Reviewable script edits, scoped conversations and local AI spending ledger."""
from alembic import op

revision = "0005_script_assistant"
down_revision = "0004_mp4_exports"


def upgrade():
    op.execute("""
        ALTER TABLE script_versions ADD COLUMN shots jsonb,
            ADD COLUMN reason text NOT NULL DEFAULT 'story'
    """)
    op.execute("""
        CREATE TABLE conversations (
            project_id uuid REFERENCES projects ON DELETE CASCADE,
            id uuid DEFAULT gen_random_uuid(),
            scene_id uuid,
            PRIMARY KEY(project_id,id),
            UNIQUE NULLS NOT DISTINCT (project_id,scene_id)
        )
    """)
    op.execute("""
        INSERT INTO conversations(project_id,scene_id)
        SELECT DISTINCT project_id,scene_id FROM messages
    """)
    op.execute("ALTER TABLE messages ADD COLUMN conversation_id uuid")
    op.execute("""
        UPDATE messages m SET conversation_id=c.id FROM conversations c
        WHERE m.project_id=c.project_id AND m.scene_id IS NOT DISTINCT FROM c.scene_id
    """)
    op.execute("""
        ALTER TABLE messages ALTER COLUMN conversation_id SET NOT NULL,
            ADD CONSTRAINT message_thread FOREIGN KEY(project_id,conversation_id)
            REFERENCES conversations(project_id,id) ON DELETE CASCADE
    """)
    op.execute("""
        CREATE TABLE script_proposals (
            id uuid PRIMARY KEY, project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
            revision integer NOT NULL, scene_id uuid, operation text NOT NULL, model text NOT NULL,
            instruction text NOT NULL, reply text NOT NULL,
            options jsonb NOT NULL CHECK (jsonb_array_length(options) BETWEEN 1 AND 2),
            status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','applied','rejected')),
            selected integer, created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz
        )
    """)
    op.execute("CREATE UNIQUE INDEX pending_script ON script_proposals(project_id) WHERE status='pending'")
    op.execute("""
        CREATE TABLE ai_settings (
            id boolean PRIMARY KEY DEFAULT true CHECK(id), preferences jsonb NOT NULL DEFAULT '{}',
            key_id text, revision integer NOT NULL DEFAULT 0
        )
    """)
    op.execute("INSERT INTO ai_settings DEFAULT VALUES")
    op.execute("""
        CREATE TABLE usage_logs (
            id uuid PRIMARY KEY, provider text NOT NULL, key_id text NOT NULL, model text NOT NULL,
            project_id uuid REFERENCES projects ON DELETE SET NULL, operation text NOT NULL,
            status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','succeeded','failed','uncertain')),
            estimated_usd numeric(16,8) NOT NULL CHECK (estimated_usd >= 0),
            confirmed_usd numeric(16,8) CHECK (confirmed_usd >= 0),
            input_tokens integer, output_tokens integer, provider_id text,
            created_at timestamptz NOT NULL DEFAULT now(), finished_at timestamptz,
            confirmed_at timestamptz
        )
    """)
    op.execute("CREATE INDEX usage_by_time ON usage_logs(created_at DESC)")


def downgrade():
    op.drop_table("usage_logs")
    op.drop_table("ai_settings")
    op.drop_table("script_proposals")
    op.execute("ALTER TABLE messages DROP COLUMN conversation_id")
    op.drop_table("conversations")
    op.execute("ALTER TABLE script_versions DROP COLUMN shots, DROP COLUMN reason")
