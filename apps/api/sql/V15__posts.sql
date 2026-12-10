CREATE TABLE posts (
    id           uuid PRIMARY KEY,
    user_id      text NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
    slug         text NOT NULL,
    title        text NOT NULL,
    summary      text NOT NULL,
    body         text NOT NULL,
    cover_url    text,
    tags         text[] NOT NULL DEFAULT '{}',
    status       text NOT NULL CHECK (status IN ('draft', 'published', 'unlisted')),
    published_at timestamptz,
    created_at   timestamptz NOT NULL,
    updated_at   timestamptz NOT NULL,
    CONSTRAINT posts_user_slug_key UNIQUE (user_id, slug),
    CHECK (status = 'draft' OR published_at IS NOT NULL)
);

CREATE INDEX posts_user_published_idx ON posts (user_id, published_at DESC);
