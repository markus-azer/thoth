# Railway

`railway.ts` describes the whole project. Each service has a file in `services/`.

Needs the Railway CLI (`brew install railway`) and a linked project.

```sh
railway config plan   # preview
railway config apply  # apply after review
```

Secrets are `preserve()`, so their values live only in Railway. Pipe one in:

```sh
pbpaste | railway variable set KEY --service api --stdin
```
