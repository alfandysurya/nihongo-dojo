# Contributing to Nihongo Dojo

Thanks for wanting to help. Bug reports, ideas and pull requests are all welcome.
By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Report a bug or suggest an idea
Open an [issue](https://github.com/alfandysurya/nihongo-dojo/issues/new/choose) and pick the bug report or feature request form.
For a security problem, don't open an issue: see [SECURITY.md](SECURITY.md).

## Set up
```sh
npm install
npm run dev        # http://localhost:5173
```

## Before you open a pull request
Run the checks:
```sh
npm run typecheck
npm run lint
npm test
npm run build
```

- `public/content/` is generated. Change the scripts in `scripts/content/` and rebuild with `npm run content` rather than editing the JSON by hand. Grammar is separate: edit `curated/grammar/*.txt` (the format is explained in `scripts/content/grammarLib.ts`) and run `npm run grammar`, which also checks every sentence.
- Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for anything a user would notice.
- CI runs typecheck, tests and build on every pull request; it must pass before merge.

## Pull requests
1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one change, and explain what it does and why.
3. `main` is protected: every change goes through a pull request, and the checks must pass before it is merged.

## Versioning
The project uses [semantic versioning](https://semver.org). The maintainer picks the version number when releasing,
moves the **Unreleased** entries in CHANGELOG.md under it, and publishes a GitHub release.

## License
By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
