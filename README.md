# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```
<!-- Trigger a fresh deployment and confirm the details panel now streams command-style logs without flashing.
I want near-real-time updates (sub-second), you can switch this from polling to authenticated SSE/WebSocket streaming next. -->

tomorrow we will  also complete other features and work on docker deployments , database deployment or integeration on a particular so user can connect database with their project or deploy new one okay, editing project, adding env that works in project/github/docker, metrices, deploy_on_push

settings page on left sidebar, to edit user information, workspace details
and other settings on project detail inside setting tab

for settings part in project, and logs like if users opens the website we can see what is happening which route is getting hit like vercel show, so if user encounter some error he can check in logs, i was thinking we should clone everything from vercel for these deployment so we will be closer to finsih this development 


RUN yarn build
2026-Mar-17 18:30:29.009517
20 |
2026-Mar-17 18:30:29.009517
21 |     FROM node:18-alpine AS runner
2026-Mar-17 18:30:29.009517
--------------------
2026-Mar-17 18:30:29.009517
ERROR: failed to build: failed to solve: process "/bin/sh -c yarn build" did not complete successfully: exit code: 1
2026-Mar-17 18:30:29.023815
exit status 1
2026-Mar-17 18:30:29.181615
========================================
2026-Mar-17 18:30:29.201334
Deployment failed: Command execution failed (exit code 1): docker exec k12e4qiue35mdltu5pbz2ako bash -c 'bash /artifacts/build.sh'
2026-Mar-17 18:30:29.201334
Error: #0 building with "default" instance using docker driver
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#1 [internal] load build definition from Dockerfile
2026-Mar-17 18:30:29.201334
#1 transferring dockerfile: 1.14kB done
2026-Mar-17 18:30:29.201334
#1 DONE 0.0s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#2 [internal] load metadata for docker.io/library/node:18-alpine
2026-Mar-17 18:30:29.201334
#2 DONE 1.4s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#3 [internal] load .dockerignore
2026-Mar-17 18:30:29.201334
#3 transferring context: 2B done
2026-Mar-17 18:30:29.201334
#3 DONE 0.0s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#4 [build 1/7] FROM docker.io/library/node:18-alpine@sha256:8d6421d663b4c28fd3ebc498332f249011d118945588d0a35cb9bc4b8ca09d9e
2026-Mar-17 18:30:29.201334
#4 resolve docker.io/library/node:18-alpine@sha256:8d6421d663b4c28fd3ebc498332f249011d118945588d0a35cb9bc4b8ca09d9e 0.0s done
2026-Mar-17 18:30:29.201334
#4 DONE 0.1s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#5 [internal] load build context
2026-Mar-17 18:30:29.201334
#5 transferring context: 4.01kB done
2026-Mar-17 18:30:29.201334
#5 DONE 0.1s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#6 [build 2/7] WORKDIR /app/
2026-Mar-17 18:30:29.201334
#6 DONE 0.0s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#7 [build 3/7] COPY . /app/.
2026-Mar-17 18:30:29.201334
#7 DONE 0.0s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#8 [build 4/7] RUN apk add --no-cache git
2026-Mar-17 18:30:29.201334
#8 0.202 fetch https://dl-cdn.alpinelinux.org/alpine/v3.21/main/x86_64/APKINDEX.tar.gz
2026-Mar-17 18:30:29.201334
#8 0.358 fetch https:<REDACTED>@1.22.22+sha512.a6b2f7906b721bba3d67d4aff083df04dad64c399707841b7acf00f6b133b7ac24255f2652fa22ae3534329dc6180534e98d17432037ff6fd140556e2bb3137e.
2026-Mar-17 18:30:29.201334
#10 1.033 ! For more details about this field, consult the documentation at https://nodejs.org/api/packages.html#packagemanager
2026-Mar-17 18:30:29.201334
#10 1.033
2026-Mar-17 18:30:29.201334
#10 1.423 yarn install v1.22.22
2026-Mar-17 18:30:29.201334
#10 1.618 [1/4] Resolving packages...
2026-Mar-17 18:30:29.201334
#10 2.848 [2/4] Fetching packages...
2026-Mar-17 18:30:29.201334
#10 42.20 [3/4] Linking dependencies...
2026-Mar-17 18:30:29.201334
#10 42.21 warning " > @testing-library/user-event@12.8.3" has unmet peer dependency "@testing-library/dom@>=7.21.4".
2026-Mar-17 18:30:29.201334
#10 42.21 warning " > react-mic@12.4.6" has unmet peer dependency "prop-types@^15.5.10".
2026-Mar-17 18:30:29.201334
#10 42.21 warning " > react-mic@12.4.6" has incorrect peer dependency "react@16.x".
2026-Mar-17 18:30:29.201334
#10 42.21 warning "react-mic > react-ga@2.7.0" has incorrect peer dependency "react@^15.6.2 || ^16.0".
2026-Mar-17 18:30:29.201334
#10 42.22 warning "react-scripts > @typescript-eslint/eslint-plugin > tsutils@3.20.0" has unmet peer dependency "typescript@>=2.8.0 || >= 3.2.0-dev || >= 3.3.0-dev || >= 3.4.0-dev || >= 3.5.0-dev || >= 3.6.0-dev || >= 3.6.0-beta || >= 3.7.0-dev || >= 3.7.0-beta".
2026-Mar-17 18:30:29.201334
#10 66.12 [4/4] Building fresh packages...
2026-Mar-17 18:30:29.201334
#10 69.02 Done in 67.60s.
2026-Mar-17 18:30:29.201334
#10 DONE 70.1s
2026-Mar-17 18:30:29.201334
2026-Mar-17 18:30:29.201334
#11 [build 7/7] RUN yarn build
2026-Mar-17 18:30:29.201334
#11 1.779 yarn run v1.22.22
2026-Mar-17 18:30:29.201334
#11 1.861 $ npx react-scripts build
2026-Mar-17 18:30:29.201334
#11 4.444 node:internal/modules/cjs/loader:597
2026-Mar-17 18:30:29.201334
#11 4.444       throw e;
2026-Mar-17 18:30:29.201334
#11 4.444       ^
2026-Mar-17 18:30:29.201334
#11 4.444
2026-Mar-17 18:30:29.201334
#11 4.444 Error [ERR_PACKAGE_PATH_NOT_EXPORTED]: Package subpath './lib/tokenize' is not defined by "exports" in /app/node_modules/postcss-safe-parser/node_modules/postcss/package.json
2026-Mar-17 18:30:29.201334
#11 4.444     at new NodeError (node:internal/errors:405:5)
2026-Mar-17 18:30:29.201334
#11 4.444     at exportsNotFound (node:internal/modules/esm/resolve:366:10)
2026-Mar-17 18:30:29.201334
#11 4.444     at packageExportsResolve (node:internal/modules/esm/resolve:713:9)
2026-Mar-17 18:30:29.201334
#11 4.444     at resolveExports (node:internal/modules/cjs/loader:590:36)
2026-Mar-17 18:30:29.201334
#11 4.444     at Module._findPath (node:internal/modules/cjs/loader:664:31)
2026-Mar-17 18:30:29.201334
#11 4.444     at Module._resolveFilename (node:internal/modules/cjs/loader:1126:27)
2026-Mar-17 18:30:29.201334
#11 4.444     at Module._load (node:internal/modules/cjs/loader:981:27)
2026-Mar-17 18:30:29.201334
#11 4.444     at Module.require (node:internal/modules/cjs/loader:1231:19)
2026-Mar-17 18:30:29.201334
#11 4.444     at require (node:internal/modules/helpers:177:18)
2026-Mar-17 18:30:29.201334
#11 4.444     at Object.<anonymous> (/app/node_modules/postcss-safe-parser/lib/safe-parser.js:1:17) {
2026-Mar-17 18:30:29.201334
#11 4.444   code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
2026-Mar-17 18:30:29.201334
#11 4.444 }
2026-Mar-17 18:30:29.201334
#11 4.444
2026-Mar-17 18:30:29.201334
#11 4.444 Node.js v18.20.8
2026-Mar-17 18:30:29.201334
#11 4.521 error Command failed with exit code 1.
2026-Mar-17 18:30:29.201334
#11 4.521 info Visit https://yarnpkg.com/en/docs/cli/run for documentation about this command.
2026-Mar-17 18:30:29.201334
#11 ERROR: process "/bin/sh -c yarn build" did not complete successfully: exit code: 1
2026-Mar-17 18:30:29.201334
------
2026-Mar-17 18:30:29.201334
> [build 7/7] RUN yarn build:
2026-Mar-17 18:30:29.201334
4.444     at Module._load (node:internal/modules/cjs/loader:981:27)
2026-Mar-17 18:30:29.201334
4.444     at Module.require (node:internal/modules/cjs/loader:1231:19)
2026-Mar-17 18:30:29.201334
4.444     at require (node:internal/modules/helpers:177:18)
2026-Mar-17 18:30:29.201334
4.444     at Object.<anonymous> (/app/node_modules/postcss-safe-parser/lib/safe-parser.js:1:17) {
2026-Mar-17 18:30:29.201334
4.444   code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
2026-Mar-17 18:30:29.201334
4.444 }
2026-Mar-17 18:30:29.201334
4.444
2026-Mar-17 18:30:29.201334
4.444 Node.js v18.20.8
2026-Mar-17 18:30:29.201334
4.521 error Command failed with exit code 1.
2026-Mar-17 18:30:29.201334
4.521 info Visit https://yarnpkg.com/en/docs/cli/run for documentation about this command.
2026-Mar-17 18:30:29.201334
------
2026-Mar-17 18:30:29.201334
Dockerfile:19
2026-Mar-17 18:30:29.201334
--------------------
2026-Mar-17 18:30:29.201334
17 |         fi
2026-Mar-17 18:30:29.201334
18 |     RUN corepack enable && yarn install --frozen-lockfile
2026-Mar-17 18:30:29.201334
19 | >>> RUN yarn build
2026-Mar-17 18:30:29.201334
20 |
2026-Mar-17 18:30:29.201334
21 |     FROM node:18-alpine AS runner
2026-Mar-17 18:30:29.201334
--------------------
2026-Mar-17 18:30:29.201334
ERROR: failed to build: failed to solve: process "/bin/sh -c yarn build" did not complete successfully: exit code: 1
2026-Mar-17 18:30:29.201334
exit status 1
2026-Mar-17 18:30:29.220433
Error type: RuntimeException
2026-Mar-17 18:30:29.233324
Error code: 0
2026-Mar-17 18:30:29.249522
Location: /var/www/html/app/Traits/ExecuteRemoteCommand.php:236