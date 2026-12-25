# AgentMatch

Find the right AI agent for each task.

## Current version

A static, credential-free prototype. Describe a task to rank sample agents by heuristic keyword fit, or import an agent directory as JSON. No backend, Rowboat connection, or build dependencies are required.

## Run

Open `index.html` in a browser, or serve this folder with a static file server.

## Publish with GitHub Pages

In **Settings → Pages**, select **Deploy from a branch**, choose `main` and `/(root)`, then Save.

## Import format

```json
{"agents":[{"id":"python-helper","name":"Python Helper","description":"Writes Python scripts","skills":["python","pandas"],"tools":["code execution"]}]}
```

The browser processes the selected JSON locally. It is not uploaded.

## Important limitations

- Sample agents are illustrative, not live Rowboat agents.
- Fit scores are heuristic estimates, not accuracy or benchmark results.
- This version does not connect to Rowboat or ask for credentials.
- Never place Rowboat tokens, private agent data, or `.env` files in this public repository or frontend.
- A future Rowboat integration needs a separate backend and must respect the permissions of the credential used.

## Roadmap

1. Verify account access to the Rowboat organization agent directory.
2. Add an opt-in server-side Rowboat connection.
3. Record task outcomes and user ratings.
4. Replace estimates with measured, task-specific performance when enough evaluation data exists.
