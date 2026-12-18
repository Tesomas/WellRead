# WellRead

A daily reading journal: pick the book you read today, note your progress, and answer two short
prompts about it.

- Spec: [SPEC.md](SPEC.md)
- Plan and tasks: [tasks/plan.md](tasks/plan.md), [tasks/todo.md](tasks/todo.md)

## Development

```bash
nvm use          # Node 24
npm ci
npm start        # http://localhost:4200
npm test         # Vitest, single run
npm run lint
npm run build    # production build for GitHub Pages (/WellRead/), plus 404.html
```
