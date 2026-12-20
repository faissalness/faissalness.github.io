-- Copyright (c) 2026 FJ. All Rights Reserved.
-- JimYass 06 Futuristic Car Marketplace Schema

CREATE TABLE IF NOT EXISTS car_listings (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL,
  price INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'EUR', 'SEK', 'GBP')),
  mileage INTEGER NOT NULL DEFAULT 0,
  drivetrain TEXT NOT NULL DEFAULT '',
  fuel_type TEXT NOT NULL DEFAULT '',
  transmission TEXT NOT NULL DEFAULT '',
  horsepower INTEGER,
  exterior_color TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  specs_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'sold', 'archived')),
  featured INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER
);
CREATE INDEX IF NOT EXISTS car_listings_status_created ON car_listings(status, created_at DESC);
CREATE INDEX IF NOT EXISTS car_listings_owner ON car_listings(owner_uid, updated_at DESC);

CREATE TABLE IF NOT EXISTS car_photos (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES car_listings(id) ON DELETE CASCADE,
  owner_uid TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  caption TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_data BLOB NOT NULL,
  size INTEGER NOT NULL CHECK (size > 0 AND size <= 524288),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS car_photos_listing ON car_photos(listing_id, sort_order ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS car_comments (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES car_listings(id) ON DELETE CASCADE,
  author_uid TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS car_comments_listing ON car_comments(listing_id, created_at ASC);

CREATE TABLE IF NOT EXISTS car_inquiries (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES car_listings(id) ON DELETE CASCADE,
  owner_uid TEXT NOT NULL,
  requester_uid TEXT NOT NULL,
  requester_name TEXT NOT NULL DEFAULT '',
  requester_email TEXT NOT NULL DEFAULT '',
  inquiry_type TEXT NOT NULL CHECK (inquiry_type IN ('quote', 'buy', 'viewing')),
  offer_price INTEGER,
  preferred_contact TEXT NOT NULL DEFAULT 'email',
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'recorded' CHECK (delivery_status IN ('sent', 'recorded', 'failed')),
  delivery_error TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'replied', 'closed')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS car_inquiries_owner ON car_inquiries(owner_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS car_inquiries_requester ON car_inquiries(requester_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS car_inquiries_listing ON car_inquiries(listing_id, created_at DESC);
