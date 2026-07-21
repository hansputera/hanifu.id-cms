-- CMS Schema v1
-- Content Types
CREATE TABLE IF NOT EXISTS content_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  slug_pattern TEXT NOT NULL DEFAULT '{title}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

-- Field Definitions
CREATE TABLE IF NOT EXISTS field_definitions (
  id TEXT PRIMARY KEY,
  content_type_id TEXT NOT NULL REFERENCES content_types(id),
  field_key TEXT NOT NULL,
  field_type TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  required INTEGER NOT NULL DEFAULT 0,
  default_value TEXT,
  options TEXT,
  validation TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(content_type_id, field_key)
);

-- Entries
CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  content_type_id TEXT NOT NULL REFERENCES content_types(id),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  locale TEXT NOT NULL DEFAULT 'en',
  author_id TEXT,
  cover_image TEXT,
  excerpt TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  UNIQUE(content_type_id, slug, locale)
);

CREATE INDEX IF NOT EXISTS idx_entries_type ON entries(content_type_id);
CREATE INDEX IF NOT EXISTS idx_entries_status ON entries(status);
CREATE INDEX IF NOT EXISTS idx_entries_published ON entries(published_at DESC);

-- Entry Data (JSON column for dynamic fields)
CREATE TABLE IF NOT EXISTS entry_data (
  entry_id TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  data TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Revisions
CREATE TABLE IF NOT EXISTS revisions (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  data TEXT NOT NULL,
  status TEXT NOT NULL,
  author_id TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(entry_id, revision_number)
);

CREATE INDEX IF NOT EXISTS idx_revisions_entry ON revisions(entry_id, revision_number DESC);

-- Tags
CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  parent_id TEXT REFERENCES categories(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Junction Tables
CREATE TABLE IF NOT EXISTS entry_tags (
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, tag_id)
);

CREATE TABLE IF NOT EXISTS entry_categories (
  entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, category_id)
);

-- Media
CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  r2_key TEXT NOT NULL,
  r2_url TEXT NOT NULL,
  alt_text TEXT,
  uploaded_by TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_media_mime ON media(mime_type);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'admin',
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- API Keys
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  prefix TEXT NOT NULL,
  permissions TEXT NOT NULL DEFAULT '["read"]',
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT
);

-- Seed default content types
INSERT OR IGNORE INTO content_types (id, name, description, icon) VALUES
  ('post', 'Blog Post', 'Standard blog post with tags and categories', 'file-text'),
  ('page', 'Page', 'Static page like About, Contact', 'file'),
  ('portfolio', 'Portfolio Item', 'Showcase project or work', 'briefcase'),
  ('license', 'License / Open Source', 'Open source project or license entry', 'code');

-- Seed default fields for post type
INSERT OR IGNORE INTO field_definitions (id, content_type_id, field_key, field_type, label, required, sort_order) VALUES
  ('f-title-post',    'post', 'title',       'text',     'Title',        1, 0),
  ('f-desc-post',     'post', 'description', 'text',     'Description',  0, 1),
  ('f-pub-post',      'post', 'published',   'date',     'Published At', 1, 2),
  ('f-updated-post',  'post', 'updated',     'date',     'Updated At',   0, 3),
  ('f-draft-post',    'post', 'draft',       'boolean',  'Draft',        0, 4),
  ('f-cover-post',    'post', 'cover_image', 'image',    'Cover Image',  0, 5),
  ('f-tags-post',     'post', 'tags',        'tags',     'Tags',         0, 6),
  ('f-category-post', 'post', 'category',    'select',   'Category',     0, 7),
  ('f-lang-post',     'post', 'lang',        'text',     'Language',     0, 8);

-- Seed default fields for page type
INSERT OR IGNORE INTO field_definitions (id, content_type_id, field_key, field_type, label, required, sort_order) VALUES
  ('f-title-page',  'page', 'title',    'text',     'Title',    1, 0),
  ('f-desc-page',   'page', 'description', 'text',  'Description', 0, 1),
  ('f-draft-page',  'page', 'draft',    'boolean',  'Draft',    0, 2),
  ('f-cover-page',  'page', 'cover_image', 'image', 'Cover Image', 0, 3);

-- Seed default fields for portfolio type
INSERT OR IGNORE INTO field_definitions (id, content_type_id, field_key, field_type, label, required, sort_order) VALUES
  ('f-title-portfolio',  'portfolio', 'title',          'text',     'Title',        1, 0),
  ('f-desc-portfolio',   'portfolio', 'description',    'textarea', 'Description',  0, 1),
  ('f-url-portfolio',    'portfolio', 'project_url',    'text',     'Project URL',  0, 2),
  ('f-github-portfolio', 'portfolio', 'github_url',     'text',     'GitHub URL',   0, 3),
  ('f-cover-portfolio',  'portfolio', 'cover_image',    'image',    'Cover Image',  0, 4),
  ('f-tech-portfolio',   'portfolio', 'technologies',   'tags',     'Technologies', 0, 5),
  ('f-status-portfolio', 'portfolio', 'status',         'select',   'Status',       0, 6),
  ('f-pub-portfolio',    'portfolio', 'published_at',   'date',     'Published At', 0, 7),
  ('f-featured-portfolio', 'portfolio', 'featured',     'boolean',  'Featured',     0, 8);

-- Seed default fields for license type
INSERT OR IGNORE INTO field_definitions (id, content_type_id, field_key, field_type, label, required, sort_order) VALUES
  ('f-title-license',   'license', 'title',        'text',     'Project Name',  1, 0),
  ('f-desc-license',    'license', 'description',  'textarea', 'Description',   0, 1),
  ('f-url-license',     'license', 'project_url',  'text',     'Project URL',   0, 2),
  ('f-github-license',  'license', 'github_url',   'text',     'GitHub URL',    0, 3),
  ('f-license-license', 'license', 'license_type', 'text',     'License Type',  0, 4),
  ('f-cover-license',   'license', 'cover_image',  'image',    'Cover Image',   0, 5),
  ('f-pub-license',     'license', 'published_at', 'date',     'Published At',  0, 6);

-- FTS5 for search
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
  title,
  excerpt,
  content='entries',
  content_rowid='rowid'
);
