/**
 * Verify projects table exists via REST API
 */

const SUPABASE_URL = 'https://sozjrhdclneprpjzryja.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvempyaGRjbG5lcHJwanpyeWphIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODM4Nzc0NCwiZXhwIjoyMDgzOTYzNzQ0fQ.-0N6ocRarQI6bHHEMWJji1pyEHOaY0QbZGbm3a5aDVI';

async function main() {
  console.log('Verifying projects table...\n');

  const response = await fetch(`${SUPABASE_URL}/rest/v1/projects?limit=1`, {
    headers: {
      'apikey': SERVICE_ROLE_KEY,
      'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    },
  });

  console.log('Status:', response.status);

  if (response.status === 200) {
    const data = await response.json();
    console.log('✅ Projects table EXISTS!');
    console.log('Current rows:', data.length);
    console.log('\nCloud storage is ready to use!');
  } else if (response.status === 404) {
    console.log('❌ Projects table does NOT exist');
    console.log('Please run the SQL in Supabase Dashboard');
  } else {
    const text = await response.text();
    console.log('Response:', text);
  }
}

main().catch(console.error);
