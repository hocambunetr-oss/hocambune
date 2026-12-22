/* hocambune auth settings — Supabase Auth (Email/Password + Google provider).
   Public publishable key only; never put a secret / service_role key here. */
window.HOCAMBUNE_AUTH = {
  GOOGLE_CLIENT_ID: "",
  SUPABASE_URL: "https://ogayiyypyljdswjfrncu.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_YSfK5xQnVL3G_lSQQOlI0w_dbDTMnVt"
};
window.HOCAMBUNE_AUTH.ready = function () {
  var c = window.HOCAMBUNE_AUTH;
  return !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY);
};
