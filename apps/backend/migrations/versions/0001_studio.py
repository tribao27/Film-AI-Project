"""Single-user studio, multimedia library and project history."""

from alembic import op

revision = "0001_studio"
down_revision = None


def upgrade():
    op.execute("""
    CREATE TABLE assets (
        id uuid PRIMARY KEY, name text NOT NULL,
        kind text NOT NULL CHECK (kind IN ('image','video','audio')),
        mime text NOT NULL, size_bytes bigint NOT NULL CHECK(size_bytes>0),
        storage_key text NOT NULL UNIQUE,
        created_at timestamptz NOT NULL DEFAULT now()
    )""")
    op.execute("""
    CREATE TABLE projects (
        id uuid PRIMARY KEY, title text NOT NULL, story text NOT NULL,
        style text NOT NULL, ratio text NOT NULL, model text NOT NULL,
        favorite boolean NOT NULL DEFAULT false,
        revision integer NOT NULL DEFAULT 1, deleted_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
    )""")
    op.execute("CREATE INDEX recent_projects ON projects(updated_at DESC)")
    op.execute("""
    CREATE TABLE characters (
        project_id uuid REFERENCES projects ON DELETE CASCADE,
        id uuid NOT NULL, name text NOT NULL, role text NOT NULL,
        description text NOT NULL, portrait uuid REFERENCES assets,
        position integer NOT NULL, PRIMARY KEY(project_id,id)
    )""")
    op.execute("""
    CREATE TABLE scenes (
        project_id uuid REFERENCES projects ON DELETE CASCADE,
        id uuid NOT NULL, position integer NOT NULL,
        title text NOT NULL, text text NOT NULL, camera text NOT NULL,
        duration integer NOT NULL CHECK(duration BETWEEN 1 AND 60),
        asset_id uuid REFERENCES assets,
        locked boolean NOT NULL DEFAULT false,
        PRIMARY KEY(project_id,id), UNIQUE(project_id,position)
    )""")
    op.execute("""
    CREATE TABLE scene_characters (
        project_id uuid NOT NULL, scene_id uuid NOT NULL, character_id uuid NOT NULL,
        PRIMARY KEY(project_id,scene_id,character_id),
        FOREIGN KEY(project_id,scene_id) REFERENCES scenes ON DELETE CASCADE,
        FOREIGN KEY(project_id,character_id) REFERENCES characters ON DELETE CASCADE
    )""")
    op.execute("""
    CREATE TABLE messages (
        project_id uuid REFERENCES projects ON DELETE CASCADE,
        position integer NOT NULL, who text NOT NULL CHECK(who IN ('ai','user')),
        text text NOT NULL, model text NOT NULL, scene_id uuid,
        PRIMARY KEY(project_id,position)
    )""")
    op.execute("""
    CREATE TABLE script_versions (
        project_id uuid REFERENCES projects ON DELETE CASCADE, revision integer NOT NULL,
        story text NOT NULL, created_at timestamptz DEFAULT now() NOT NULL,
        PRIMARY KEY(project_id, revision)
    )""")
    op.execute("""
    CREATE TABLE studio_settings (
        id boolean PRIMARY KEY DEFAULT true CHECK (id),
        model text NOT NULL, style text NOT NULL, ratio text NOT NULL,
        seconds integer NOT NULL
    )""")


def downgrade():
    for table in ("studio_settings","script_versions","messages","scene_characters",
                  "scenes","characters","projects","assets"):
        op.drop_table(table)
