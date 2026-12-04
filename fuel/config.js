'use strict';

// Where accounts and diaries are stored. Both values are safe to publish: the
// key only lets a signed-in person reach their own row (see supabase/schema.sql).
window.FUEL_CONFIG = {
  url: '',
  key: '',
};
