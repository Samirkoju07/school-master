-- EduOS PostgreSQL Initialization Script
-- Creates extensions and initial platform schema

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";        -- Trigram search
CREATE EXTENSION IF NOT EXISTS "btree_gin";       -- GIN index support
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements"; -- Query statistics

-- Set optimal defaults
ALTER DATABASE eduos SET timezone TO 'UTC';
ALTER DATABASE eduos SET default_text_search_config TO 'english';

-- Platform-level schema (shared across all tenants)
-- Tenant-specific schemas are created dynamically by the tenant engine

COMMENT ON DATABASE eduos IS 'EduOS — Multi-Tenant Education SaaS Platform';
