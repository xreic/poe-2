# [PoE 2 Campaign Guide](https://xreic.github.io/poe-2/campaign-guide/)

A static, act-by-act guide to the Path of Exile 2 campaign. Acts 1 to 4 are written; Acts 5 and 6 are placeholders.

## Documentation

- [Architecture](docs/architecture.md): how the code fits together
- [Content guide](docs/content-guide.md): editing the act files in `src/content/`
- [Gem catalog](docs/gem-catalog.md): refreshing `gems.json`
- [Sources and licensing](docs/sources-and-licensing.md)
- [Decision records](docs/adr/README.md): why things are the way they are

## Development

Requires Node.js 22.22.1 or later. Install the dependencies once:

```
npm install
```

Then run one of these dev servers and open <http://localhost:8080/campaign-guide/> (use the port it prints if 8080 is taken):

```
npm start          # view the site, with hot reload
npm run edit       # the same, plus on-page editing (saves to src/content/)
```

Before pushing:

```
npm test           # all tests, including content validation
npm run build      # writes the site to _site/
```

Pushing to `main` tests, builds and publishes the site to GitHub Pages at `/poe-2/campaign-guide/`. The workflow sets the `/poe-2` prefix. To build with it locally:

```
PATH_PREFIX=/poe-2/ npm run build                  # bash
$env:PATH_PREFIX="/poe-2/"; npm run build          # PowerShell (stays set for the session)
```

## AI usage

Claude, an AI assistant by Anthropic, was used to make this app, including its code, content and documentation. The content is vetted by the maintainers.

## Credits

Unofficial fan project. Not affiliated with or endorsed by Grinding Gear Games. Path of Exile 2 and related names and content belong to Grinding Gear Games.

Gem, area and quest data adapted from [PoE2DB](https://poe2db.tw/), licensed under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/).

Route, reward and layout information also drawn from guides by [Maxroll](https://maxroll.gg/poe2) and [Mobalytics](https://mobalytics.gg/poe-2). Not affiliated with or endorsed by either.
