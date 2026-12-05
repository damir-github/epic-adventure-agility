# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Project

**Epic Adventure Agility** — new project; the tech stack and structure are not decided yet.
Update this file as soon as the stack, build commands and layout are set.

- Remote: https://github.com/damir-github/epic-adventure-agility
- Default branch: `main`

## Commands

<!-- Fill in once the stack is chosen, e.g.:
- Install: `...`
- Build:   `...`
- Test:    `...`
- Run:     `...`
-->

## Git strategy

`main` is the development branch: it holds the latest integrated work and should always build.
There is no separate `develop` or release branch.

**Every feature gets its own branch**, cut from an up-to-date `main`:

```
git switch main
git pull
git switch -c feature/<short-name>
```

Branch names: lowercase kebab-case, with a prefix for the kind of work:

| Prefix      | Use for                          | Example                     |
|-------------|----------------------------------|-----------------------------|
| `feature/`  | new functionality                | `feature/player-movement`   |
| `fix/`      | bug fixes                        | `fix/jump-collision`        |
| `chore/`    | tooling, config, dependencies    | `chore/setup-ci`            |
| `docs/`     | documentation only               | `docs/readme-setup`         |

Workflow:

1. One branch = one feature. Don't mix unrelated changes; start a new branch instead.
2. Commit small, focused steps with imperative-mood messages ("Add player jump").
3. Keep the branch current: `git pull --rebase origin main` before pushing if `main` moved.
4. Push the branch and open a pull request into `main`.
5. Merge with **squash merge** once it builds and is reviewed, then delete the branch.

Rules for Claude:

- Never commit directly to `main`; when starting work on `main`, create the right branch first.
- Never force-push `main`. Force-push (`--force-with-lease`) only on your own feature branch.
- Don't merge pull requests unless explicitly asked.

## Conventions

- Never commit secrets (`.env`, keys, credentials); `.gitignore` covers the common ones.
- Development happens on Windows: prefer cross-platform scripts and paths.
