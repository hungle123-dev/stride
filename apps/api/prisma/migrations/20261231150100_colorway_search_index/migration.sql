CREATE INDEX CONCURRENTLY "colorways_search_text_idx" ON "colorways" USING GIN ("search_text" gin_trgm_ops);
