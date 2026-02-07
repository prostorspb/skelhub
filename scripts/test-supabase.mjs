/**
 * Test Supabase connection and execute SQL
 */

const SUPABASE_URL = 'https://sozjrhdclneprpjzryja.supabase.co';
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvempyaGRjbG5lcHJwanpyeWphIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2ODM4Nzc0NCwiZXhwIjoyMDgzOTYzNzQ0fQ.-0N6ocRarQI6bHHEMWJji1pyEHOaY0QbZGbm3a5aDVI';

async function testConnection() {
  console.log('Testing Supabase connection...\n');

  try {
    // Test basic connection
    const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      headers: {
        'apikey': SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      },
    });

    console.log('Status:', response.status);
    const data = await response.json();
    console.log('Response:', JSON.stringify(data, null, 2));

    if (response.ok) {
      console.log('\n✅ Connection successful!');
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

async function checkProjectsTable() {
  console.log('\nChecking if projects table exists...');

  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/projects?limit=1`, {
      headers: {
        'apikey': SERVICE_ROLE_KEY,
        'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      },
    });

    console.log('Status:', response.status);

    if (response.status === 200) {
      console.log('✅ projects table exists!');
      return true;
    } else if (response.status === 404) {
      console.log('❌ projects table does NOT exist');
      return false;
    } else {
      const text = await response.text();
      console.log('Response:', text);
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function main() {
  await testConnection();
  await checkProjectsTable();
}

main();
