# NodePrint Testing Troubleshooting Guide

Solutions for common testing issues.

---

## Test Bridge Issues

### "Bridge not ready" or "Cannot read properties of undefined"

**Cause:** Test bridge not enabled or not initialized.

**Solutions:**

1. Enable test bridge in `.env`:
   ```env
   VITE_ENABLE_TEST_BRIDGE=true
   ```

2. Restart dev server after changing `.env`

3. Wait for bridge initialization in tests:
   ```typescript
   await page.waitForFunction(() => window.__NODEPRINT_TEST__?.isReady());
   ```

4. Check browser console for errors:
   ```javascript
   console.log(window.__NODEPRINT_TEST__);
   ```

### Bridge actions not working

**Cause:** Store not connected to bridge.

**Solutions:**

1. Verify ViewportBridge component is mounted
2. Check that stores export actions correctly
3. Restart dev server

---

## Playwright Issues

### Tests timeout waiting for page

**Cause:** Dev server not running or wrong URL.

**Solutions:**

1. Start dev server first:
   ```bash
   pnpm dev
   ```

2. Check `playwright.config.ts` baseURL:
   ```typescript
   use: {
     baseURL: 'http://localhost:5173',
   }
   ```

3. Verify server is accessible in browser

### WebGL/Canvas errors in headless mode

**Cause:** No GPU available in headless environment.

**Solutions:**

1. Use SwiftShader (software rendering):
   ```typescript
   // playwright.config.ts
   use: {
     launchOptions: {
       args: [
         '--use-gl=angle',
         '--use-angle=swiftshader',
         '--disable-gpu',
       ],
     },
   },
   ```

2. For CI, ensure chromium is installed with deps:
   ```bash
   pnpm exec playwright install --with-deps chromium
   ```

### Tests pass locally but fail in CI

**Cause:** Timing differences, missing dependencies.

**Solutions:**

1. Add explicit waits:
   ```typescript
   await bridge.waitForIdle();
   await page.waitForTimeout(500);
   ```

2. Use CI-specific settings:
   ```typescript
   // playwright.config.ts
   timeout: process.env.CI ? 60000 : 30000,
   ```

3. Check CI logs for specific errors

---

## Visual Regression Issues

### Screenshots always different

**Cause:** Animations, timestamps, random elements.

**Solutions:**

1. Wait for idle state:
   ```yaml
   - action: waitIdle
   - action: wait
     ms: 500
   - action: snapshot
     name: my-test
   ```

2. Increase tolerance:
   ```yaml
   - action: snapshot
     name: my-test
     maxDiffPixels: 500
     threshold: 0.2
   ```

3. Disable animations before screenshot

4. Use consistent viewport size:
   ```typescript
   use: {
     viewport: { width: 1280, height: 720 },
   }
   ```

### Baseline screenshots missing

**Cause:** First run or baselines not committed.

**Solutions:**

1. Run tests to generate baselines:
   ```bash
   pnpm test:e2e
   ```

2. Commit baseline screenshots:
   ```bash
   git add tests/e2e/**/*.png
   git commit -m "Add visual baselines"
   ```

3. Check `.gitignore` isn't excluding them

### Different results across machines

**Cause:** Font rendering, OS differences.

**Solutions:**

1. Use Docker for consistent environment
2. Update baselines from CI
3. Increase `maxDiffPixels` for cross-platform
4. Use `--update-snapshots` in CI periodically:
   ```bash
   pnpm test:e2e:update -- tests/e2e/visual/
   ```

---

## Scenario Issues

### "Unknown action" error

**Cause:** Typo in action name or unsupported action.

**Solutions:**

1. Check spelling against supported actions:
   - addNode, deleteNode, moveNode, selectNode
   - addEdge, deleteEdge, selectEdge
   - setTool, setView, setPlane, setGridSnap
   - click3D, drag3D, dragNode
   - clickUI, pressKey, typeText
   - undo, redo
   - wait, waitIdle, waitRender
   - assertNodeCount, assertEdgeCount, etc.
   - snapshot, narrate, log

2. Check action parameters are correct

### Variable not found ($nodeA)

**Cause:** Variable not stored or typo.

**Solutions:**

1. Ensure `as:` is used to store:
   ```yaml
   - action: addNode
     position: [0, 0, 0]
     as: nodeA           # Stores ID
   ```

2. Reference with $ prefix:
   ```yaml
   - action: selectNode
     id: $nodeA          # Uses stored ID
   ```

3. Check variable name matches exactly (case-sensitive)

4. Ensure storing step runs before reference

### Scenario hangs or times out

**Cause:** Infinite loop, missing sync, or slow action.

**Solutions:**

1. Add explicit waits between steps:
   ```yaml
   - action: addEdge
     from: $n1
     to: $n2

   - action: waitIdle
   ```

2. Check for loops in scenario logic

3. Increase timeout:
   ```bash
   pnpm scenario:run my-scenario.yaml --timeout 60000
   ```

4. Run with verbose output:
   ```bash
   pnpm scenario:run my-scenario.yaml --verbose
   ```

### YAML parsing error

**Cause:** Invalid YAML syntax.

**Solutions:**

1. Check indentation (use spaces, not tabs)

2. Quote strings with special characters:
   ```yaml
   - action: narrate
     text: "Welcome to NodePrint!"  # Quotes for safety
   ```

3. Use proper array syntax:
   ```yaml
   position: [100, 0, 100]   # Correct
   position: 100, 0, 100     # Wrong
   ```

4. Validate YAML online: https://yaml-online-parser.appspot.com/

---

## Video Generation Issues

### Video not recording

**Cause:** Playwright video disabled or path issue.

**Solutions:**

1. Enable video recording:
   ```typescript
   // playwright.config.ts
   use: {
     video: 'on',
   }
   ```

2. Check output directory exists:
   ```bash
   mkdir -p test-results/videos
   ```

3. Run with headed mode for debugging:
   ```bash
   pnpm video:generate my-tutorial.yaml --headed
   ```

### Video has no content (blank)

**Cause:** Canvas not captured or timing issue.

**Solutions:**

1. Add delays for rendering:
   ```yaml
   - action: wait
     ms: 1000

   - action: addNode
     position: [0, 0, 0]
     delay: 500
   ```

2. Ensure viewport is visible

3. Check WebGL initialization

### Narration not showing

**Cause:** Overlay injection failed.

**Solutions:**

1. Check browser console for errors

2. Verify narration syntax:
   ```yaml
   - action: narrate
     text: "Hello world"
     duration: 3000
     position: center
   ```

3. Ensure duration is in milliseconds

### Video quality issues

**Cause:** Wrong quality setting or encoding.

**Solutions:**

1. Use higher quality:
   ```bash
   pnpm video:generate my-tutorial.yaml --quality high
   ```

2. Check available quality presets:
   - low: 1280x720
   - medium: 1920x1080
   - high: 2560x1440
   - 4k: 3840x2160

---

## CI/CD Issues

### GitHub Actions failing

**Cause:** Missing dependencies, timeout, or config.

**Solutions:**

1. Check workflow logs for specific error

2. Ensure Playwright browsers installed:
   ```yaml
   - run: pnpm exec playwright install --with-deps chromium
   ```

3. Set proper environment:
   ```yaml
   env:
     VITE_ENABLE_TEST_BRIDGE: true
   ```

4. Increase timeout for slow CI:
   ```yaml
   - run: pnpm test:e2e
     timeout-minutes: 30
   ```

### Artifacts not uploading

**Cause:** Path mismatch or workflow error.

**Solutions:**

1. Check artifact paths match output:
   ```yaml
   - uses: actions/upload-artifact@v4
     with:
       name: test-results
       path: |
         test-results/
         playwright-report/
   ```

2. Ensure tests actually produce output

3. Run with `if: always()` to capture on failure:
   ```yaml
   - uses: actions/upload-artifact@v4
     if: always()
     with:
       name: test-results
       path: test-results/
   ```

---

## Node/Edge Operations

### Node not created at expected position

**Cause:** Grid snap or plane affecting position.

**Solutions:**

1. Disable grid snap:
   ```yaml
   setup:
     gridSnap: 0
   ```

2. Set correct plane:
   ```yaml
   setup:
     plane: XZ
   ```

3. Use exact positions:
   ```yaml
   - action: addNode
     position: [100, 0, 100]  # Exact coordinates
   ```

### Edge creation fails

**Cause:** Invalid node IDs or duplicate edge.

**Solutions:**

1. Use variables for node IDs:
   ```yaml
   - action: addNode
     position: [0, 0, 0]
     as: n1

   - action: addNode
     position: [100, 0, 0]
     as: n2

   - action: addEdge
     from: $n1
     to: $n2
   ```

2. Check nodes exist before creating edge

3. Verify edge doesn't already exist

### Selection not working

**Cause:** Tool not set or element not selectable.

**Solutions:**

1. Set select tool first:
   ```yaml
   - action: setTool
     tool: select

   - action: selectNode
     id: $n1
   ```

2. Wait for render:
   ```yaml
   - action: waitRender
   - action: selectNode
     id: $n1
   ```

---

## Common Error Messages

| Error | Cause | Solution |
|-------|-------|----------|
| `Bridge not ready` | Test bridge disabled | Add `VITE_ENABLE_TEST_BRIDGE=true` to .env |
| `Unknown action: xxx` | Invalid action name | Check spelling in scenario file |
| `Variable not found: $xxx` | Missing `as:` clause | Store ID with `as: xxx` before referencing |
| `Timeout waiting for idle` | App not reaching idle state | Add explicit waits, check for loops |
| `Screenshot comparison failed` | Visual difference | Increase maxDiffPixels or update baseline |
| `YAML parse error` | Invalid syntax | Check indentation and quoting |
| `Cannot find module` | Missing dependency | Run `pnpm install` |
| `WebGL context lost` | GPU/driver issue | Use SwiftShader in CI |

---

## Debug Techniques

### Browser Console

```javascript
// Check bridge
window.__NODEPRINT_TEST__

// Get state
bridge.state.project()
bridge.state.ui()

// Manual test
bridge.actions.addNode([0, 0, 0])
```

### Playwright Debug Mode

```bash
# Step through test
pnpm test:e2e:debug

# Interactive UI
pnpm test:e2e:ui
```

### Verbose Scenario Output

```bash
pnpm scenario:run my-test.yaml --verbose
```

### Screenshots on Failure

```typescript
test.afterEach(async ({ page }, testInfo) => {
  if (testInfo.status !== 'passed') {
    await page.screenshot({ path: `failure-${testInfo.title}.png` });
  }
});
```

---

## Getting Help

1. Check this guide first
2. Review `docs/TESTING_MANUAL.md` for detailed info
3. Use `/test` agent commands for quick access
4. Run with `--verbose` or `--debug` for more info
5. Check browser console for errors
6. Review Playwright documentation: https://playwright.dev/docs
