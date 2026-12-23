"""Project-level MP4 jobs, their immutable sources and verified outputs."""
from alembic import op

revision = "0004_mp4_exports"
down_revision = "0003_generation_jobs"


def upgrade():
    op.execute("""
        ALTER TABLE generation_jobs
            ALTER COLUMN scene_id DROP NOT NULL,
            ALTER COLUMN asset_id DROP NOT NULL,
            ADD CONSTRAINT job_scope CHECK (
                (kind='export' AND scene_id IS NULL AND asset_id IS NULL) OR
                (kind<>'export' AND scene_id IS NOT NULL AND asset_id IS NOT NULL)
            )
    """)
    op.execute("""
        CREATE UNIQUE INDEX one_active_export ON generation_jobs(project_id)
        WHERE kind='export' AND status IN ('queued','running')
    """)
    op.execute("""
        CREATE TABLE export_inputs (
            job_id uuid REFERENCES generation_jobs ON DELETE CASCADE,
            position integer CHECK (position >= 0),
            asset_id uuid NOT NULL REFERENCES assets ON DELETE RESTRICT,
            PRIMARY KEY (job_id, position)
        )
    """)
    op.execute("CREATE INDEX export_sources ON export_inputs(asset_id)")
    op.execute("""
        CREATE TABLE exports (
            id uuid PRIMARY KEY,
            project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
            job_id uuid NOT NULL UNIQUE REFERENCES generation_jobs ON DELETE CASCADE,
            asset_id uuid NOT NULL UNIQUE REFERENCES assets ON DELETE RESTRICT,
            width integer NOT NULL CHECK (width > 0),
            height integer NOT NULL CHECK (height > 0),
            duration_ms integer NOT NULL CHECK (duration_ms > 0),
            created_at timestamptz NOT NULL DEFAULT now()
        )
    """)
    op.execute("CREATE INDEX project_exports ON exports(project_id, created_at DESC)")


def downgrade():
    # Refuse to silently discard the export history during a downgrade.
    op.execute("ALTER TABLE generation_jobs ALTER COLUMN scene_id SET NOT NULL, ALTER COLUMN asset_id SET NOT NULL")
    op.execute("ALTER TABLE generation_jobs DROP CONSTRAINT job_scope")
    op.drop_table("exports")
    op.drop_table("export_inputs")
    op.drop_index("one_active_export", table_name="generation_jobs")
