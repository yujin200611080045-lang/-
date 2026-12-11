-- Additive migration. Uses an isolated namespace; does not touch accounts or snapshots.
CREATE TABLE IF NOT EXISTS social_profiles (
 id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('player','role')),
 local_id TEXT NOT NULL, name TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '',
 discoverable INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
 UNIQUE(owner_id,kind,local_id)
);
CREATE INDEX IF NOT EXISTS social_profile_discovery ON social_profiles(discoverable,kind,name);
CREATE TABLE IF NOT EXISTS social_friends (
 a TEXT NOT NULL REFERENCES social_profiles(id), b TEXT NOT NULL REFERENCES social_profiles(id),
 requester TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined')),
 updated_at INTEGER NOT NULL, PRIMARY KEY(a,b), CHECK(a<b), CHECK(requester=a OR requester=b)
);
CREATE TABLE IF NOT EXISTS social_rooms (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('dm','group')), name TEXT NOT NULL,
 creator TEXT NOT NULL REFERENCES social_profiles(id), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS social_members (
 room_id TEXT NOT NULL REFERENCES social_rooms(id), profile_id TEXT NOT NULL REFERENCES social_profiles(id),
 status TEXT NOT NULL CHECK(status IN ('invited','active','left')),
 joined_at INTEGER NOT NULL, PRIMARY KEY(room_id,profile_id)
);
CREATE INDEX IF NOT EXISTS social_member_lookup ON social_members(profile_id,status,room_id);
CREATE TABLE IF NOT EXISTS social_messages (
 id TEXT PRIMARY KEY, room_id TEXT NOT NULL REFERENCES social_rooms(id),
 sender TEXT NOT NULL REFERENCES social_profiles(id), body TEXT NOT NULL, sent_at INTEGER NOT NULL,
 client_id TEXT NOT NULL, UNIQUE(room_id,sender,client_id)
);
CREATE INDEX IF NOT EXISTS social_room_messages ON social_messages(room_id,sent_at,id);

-- Ephemeral friend-only homestead visits. No persistent island save is shared.
CREATE TABLE IF NOT EXISTS home_visit_rooms (
 id TEXT PRIMARY KEY, host_id TEXT NOT NULL UNIQUE REFERENCES social_profiles(id),
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS home_visit_members (
 room_id TEXT NOT NULL REFERENCES home_visit_rooms(id) ON DELETE CASCADE,
 profile_id TEXT NOT NULL REFERENCES social_profiles(id),
 status TEXT NOT NULL CHECK(status IN ('invited','accepted','declined')),
 pose TEXT, seen_at INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(room_id,profile_id)
);
CREATE INDEX IF NOT EXISTS home_visit_member_lookup ON home_visit_members(profile_id,status);
