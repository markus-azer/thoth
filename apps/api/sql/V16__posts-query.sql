GRANT SELECT ON posts TO llm_reader;

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts FORCE ROW LEVEL SECURITY;
CREATE POLICY owner_reads ON posts FOR SELECT TO llm_reader
    USING (user_id = current_setting('app.user_id', true));
CREATE POLICY api_manages ON posts FOR ALL TO api USING (true) WITH CHECK (true);
