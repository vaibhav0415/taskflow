# Docker and DevOps: learning path (free)

Practise in **GitHub Codespaces** (repo page > Code > Codespaces). It is a Linux machine in the browser with Docker installed, so nothing is needed on your own computer. Personal accounts get a free monthly quota; stop the codespace when you finish.

## 1. Docker
```bash
docker compose up -d --build   # start mongo, api and web; open port 8080
docker compose ps              # what is running
docker compose logs -f api     # follow API logs
docker compose exec api sh     # shell inside a container
docker compose down            # stop (add -v to delete data)
```
Read `backend/Dockerfile`, then `frontend/Dockerfile` (two stages), then `docker-compose.yml`.

Exercise: change a line of code, rebuild, and see which layers come from cache.

## 2. CI
`.github/workflows/ci.yml` tests both apps, then builds and smoke-tests the containers. Exercise: break a test on a branch, open a pull request and read the failure.

## 3. CD
Render and Vercel already deploy every push to `main`. Exercise: protect `main` so it only accepts pull requests whose checks pass.

## 4. Next steps, one at a time
1. Publish images to GitHub Container Registry from Actions
2. Monitoring: a free uptime check on `/api/health`
3. Kubernetes basics with `kind` inside Codespaces
4. Terraform basics

## Resources
- https://docs.docker.com/get-started/
- https://docs.github.com/actions
- https://kubernetes.io/docs/tutorials/
