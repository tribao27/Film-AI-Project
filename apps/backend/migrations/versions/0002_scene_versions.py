"""Remember each scene's media independently of its position or removal."""

from alembic import op

revision = "0002_scene_versions"
down_revision = "0001_studio"


def upgrade():
    # Two scenes may temporarily have the same position during a swap.
    op.execute("""
        ALTER TABLE scenes
        DROP CONSTRAINT scenes_project_id_position_key,
        ADD CONSTRAINT scene_order UNIQUE (project_id, position)
            DEFERRABLE INITIALLY DEFERRED
    """)
    # A removed scene can be restored by undo. Its history belongs to the project,
    # so deleting a scene never cascades to its versions or their files.
    op.execute("""
        CREATE TABLE scene_versions (
            project_id uuid NOT NULL REFERENCES projects ON DELETE CASCADE,
            scene_id uuid NOT NULL,
            version integer NOT NULL CHECK (version > 0),
            asset_id uuid NOT NULL REFERENCES assets ON DELETE RESTRICT,
            created_at timestamptz DEFAULT now(),
            PRIMARY KEY (project_id, scene_id, version),
            UNIQUE (project_id, scene_id, asset_id)
        )
    """)
    op.execute("CREATE INDEX scene_versions_by_asset ON scene_versions(asset_id)")
    # The original attachment time was never stored. Leave it unknown.
    op.execute("""
        INSERT INTO scene_versions (project_id, scene_id, version, asset_id, created_at)
        SELECT project_id, id, 1, asset_id, NULL FROM scenes WHERE asset_id IS NOT NULL
    """)


def downgrade():
    op.drop_table("scene_versions")
    op.execute("""
        ALTER TABLE scenes DROP CONSTRAINT scene_order,
        ADD CONSTRAINT scenes_project_id_position_key UNIQUE (project_id, position)
    """)
