"""Durable job queue. Keep input file references even if a scene is edited."""

from alembic import op

revision = "0003_generation_jobs"
down_revision = "0002_scene_versions"


def upgrade():
    op.execute("""
        CREATE TABLE generation_jobs (
            id uuid PRIMARY KEY,
            project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
            scene_id uuid NOT NULL,
            asset_id uuid NOT NULL REFERENCES assets ON DELETE RESTRICT,
            kind text NOT NULL,
            request_key text NOT NULL,
            status text NOT NULL DEFAULT 'queued' CHECK (
                status IN ('queued','running','succeeded','failed','cancelled','needs_review')
            ),
            provider text NOT NULL DEFAULT 'local',
            provider_task_id text,
            retry_of uuid REFERENCES generation_jobs,
            input_json jsonb NOT NULL,
            result_json jsonb,
            error_message text,
            attempts integer NOT NULL DEFAULT 0,
            created_at timestamptz NOT NULL DEFAULT now(),
            started_at timestamptz,
            finished_at timestamptz,
            UNIQUE (project_id, request_key)
        )
    """)
    op.execute("""
        CREATE UNIQUE INDEX one_active_probe_per_clip
        ON generation_jobs(project_id,scene_id,asset_id)
        WHERE kind='probe' AND status IN ('queued','running')
    """)
    op.execute("CREATE INDEX queued_jobs ON generation_jobs(created_at,id) WHERE status='queued'")
    op.execute("CREATE INDEX project_jobs ON generation_jobs(project_id,created_at DESC)")
    op.execute("CREATE INDEX jobs_by_asset ON generation_jobs(asset_id)")


def downgrade():
    op.drop_table("generation_jobs")
