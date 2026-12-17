'use strict';
// إعدادات المشروع — املأ القيم من Supabase: Settings → API
// متحطّش هنا أي مفتاح سري (service_role). ده مفتاح عام بس.
window.DAWAH_CONFIG = {
  supabaseUrl: 'https://penxgeupkmamztejolrz.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlbnhnZXVwa21hbXp0ZWpvbHJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOj',
  bucket: 'lectures',
  signedUrlSeconds: 300,
  maxUploadMB: 25
};
