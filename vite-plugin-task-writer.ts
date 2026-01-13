/**
 * Vite plugin for writing tasks to DEVELOPMENT_PLAN.md
 * Only active in development mode
 */
import type { Plugin } from 'vite';
import fs from 'fs';
import path from 'path';

export function taskWriterPlugin(): Plugin {
  const planFile = path.resolve(__dirname, 'DEVELOPMENT_PLAN.md');

  return {
    name: 'task-writer',
    apply: 'serve', // Only in dev mode

    configureServer(server) {
      server.middlewares.use('/__dev/add-task', (req, res) => {
        if (req.method === 'OPTIONS') {
          res.writeHead(200);
          res.end();
          return;
        }

        if (req.method !== 'POST') {
          res.writeHead(405, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          try {
            const { task } = JSON.parse(body);
            if (!task || !task.trim()) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Empty task' }));
              return;
            }

            // Read file
            let content = fs.readFileSync(planFile, 'utf-8');

            // Format task
            const timestamp = new Date().toISOString().split('T')[0];
            const taskLine = `- [ ] ${task.trim()} _(${timestamp})_\n`;

            if (content.includes('## Quick Tasks')) {
              // Add after header
              content = content.replace(
                '## Quick Tasks\n',
                `## Quick Tasks\n${taskLine}`
              );
            } else {
              // Create section before ## Notes
              if (content.includes('## Notes')) {
                content = content.replace(
                  '## Notes',
                  `## Quick Tasks\n${taskLine}\n---\n\n## Notes`
                );
              } else {
                // Add at end
                content += `\n## Quick Tasks\n${taskLine}`;
              }
            }

            fs.writeFileSync(planFile, content, 'utf-8');

            console.log(`[TaskWriter] Added: ${task.trim()}`);

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true }));
          } catch (err) {
            console.error('[TaskWriter] Error:', err);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: String(err) }));
          }
        });
      });
    },
  };
}
