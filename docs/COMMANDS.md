# Git, GitHub and Linux commands

The commands this project uses day to day, with what each one does.

## Git: set up once

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
git clone https://github.com/MDTHA-X/rosetta-for-all.git   # copy the repository
cd rosetta-for-all
```

## Git: everyday work

| Command | What it does |
|---|---|
| `git status` | Which files changed, which are staged |
| `git switch -c feature/sign-up` | Make a branch for one piece of work and move to it |
| `git switch main` | Go back to `main` |
| `git pull` | Get the latest commits from GitHub for this branch |
| `git add server/controllers/authController.js` | Stage one file for the next commit (`git add -A` stages everything) |
| `git diff` / `git diff --staged` | See unstaged / staged changes |
| `git commit -m "Add sign-up endpoint"` | Save the staged changes as a commit |
| `git push -u origin feature/sign-up` | Send the branch to GitHub (first time; later just `git push`) |
| `git log --oneline --graph -15` | The last 15 commits as a tree |
| `git merge main` | Bring `main`'s new commits into your branch |
| `git stash` / `git stash pop` | Put unfinished changes aside, and bring them back |
| `git restore file.js` | Throw away unstaged changes to a file |
| `git revert <commit>` | Undo a pushed commit with a new commit (safe on shared branches) |
| `git tag v1.0.0 && git push --tags` | Mark a release |

Team rules: never commit `.env` files or keys (they're in `.gitignore`), keep `main` working, and merge through pull requests so CI runs first.

## GitHub (website and `gh` CLI)

| Command | What it does |
|---|---|
| `gh auth login` | Log the CLI in to GitHub |
| `gh repo view --web` | Open the repository in the browser |
| `gh pr create --base main --fill` | Open a pull request from the current branch |
| `gh pr list` / `gh pr view 12` | See pull requests |
| `gh pr checks` | CI status of this branch's pull request |
| `gh run list` / `gh run watch` | GitHub Actions runs; follow the current one |
| `gh run download <id> -n jmeter-report` | Download a run's artifact (test or load test reports) |
| `gh issue create --title "..." --body "..."` | Report a bug or plan a task |

On the website: **Settings → Collaborators** adds team members. **Settings → Branches** can require CI to pass before merging into `main`. **Settings → Secrets → Actions** holds the deploy secrets.

## Linux basics

| Command | What it does |
|---|---|
| `pwd`, `ls -la`, `cd dir`, `cd ..` | Where am I, list files (with hidden ones), move around |
| `mkdir -p a/b`, `touch f.txt` | Make folders, make an empty file |
| `cp a b`, `mv a b`, `rm f`, `rm -r dir` | Copy, move/rename, delete a file, delete a folder |
| `cat f`, `less f`, `head -20 f`, `tail -f log` | Show a file, page through it, first lines, follow a log |
| `nano f` | Edit a file in the terminal |
| `grep -rn "JWT_SECRET" server/` | Find text in files |
| `find . -name "*.js" -not -path "*/node_modules/*"` | Find files |
| `chmod 600 .env`, `chmod +x run.sh` | Only the owner may read `.env`; make a script runnable |
| `chown deploy:deploy f` | Change who owns a file |
| `sudo apt update && sudo apt install -y git` | Install software (Ubuntu) |
| `ps aux \| grep node`, `kill <pid>` | Find and stop a process |
| `ss -tlnp` | Which programs listen on which ports |
| `curl -i http://localhost:5001/api/health` | Call the API and show headers |
| `df -h`, `free -h`, `top` | Disk, memory, live processes |
| `systemctl status nginx`, `sudo systemctl restart nginx` | Check and restart a service |
| `journalctl -u nginx -f` | Follow a service's log |
| `ssh deploy@server`, `scp file deploy@server:~/` | Log in to a server, copy a file to it |
| `ufw status` | Firewall rules |
| `tar -czf backup.tgz dir`, `tar -xzf backup.tgz` | Pack and unpack an archive |
| `export NAME=value`, `echo $NAME` | Set and read an environment variable |

## Running this project

| Command | What it does |
|---|---|
| `cd server && npm ci` | Install the API's exact dependency versions |
| `npm start` | Start the API on http://localhost:5001 (MySQL, or SQLite with `NODE_ENV=test`) |
| `npm run test:newman` | Postman collection through Newman, plus the rate-limit check |
| `npm run test:security` | All security checks (HTTPS, headers, CORS, tokens, roles, injection) |
| `npm run certs` | Self-signed certificate for local HTTPS |
| `JWT_SECRET=$(openssl rand -hex 32) docker compose up --build` | MySQL, API and web client in Docker |
| `docker compose logs -f server`, `docker compose down` | Follow the API log, stop everything |
| `JMETER=jmeter ./loadtest/run.sh` | Load test at 10, 50 and 100 users (see [LOAD_TEST.md](LOAD_TEST.md)) |
