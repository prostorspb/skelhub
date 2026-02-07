import postgres from 'postgres';

const sql = postgres('postgresql://postgres:dMeRHDabZND0EMWZ@db.sozjrhdclneprpjzryja.supabase.co:5432/postgres', {
  ssl: 'require',
  connect_timeout: 10
});

try {
  const result = await sql`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'projects'`;
  console.log('Projects table exists:', result.length > 0);
  if (result.length > 0) {
    console.log('Table found!');
  }
} catch (e) {
  console.error('Error:', e.message);
} finally {
  await sql.end();
}
