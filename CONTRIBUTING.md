# Contributing to Stellar Raise SDK

Thank you for contributing to `@stellar-raise/sdk`!

## Development Setup

```bash
git clone https://github.com/stellar-raise/stellar-raise-sdk.git
cd stellar-raise-sdk
npm install
```

## Verification Before Opening a PR

```bash
npm run typecheck
npm test
npm run build
```

## Commit Messages

This repository follows [Conventional Commits](https://www.conventionalcommits.org/) as configured in `.commitlintrc.json`:

- `feat:` new SDK capabilities or contract bindings
- `fix:` bug fixes
- `test:` unit or integration tests
- `docs:` documentation updates
- `ci:` CI/CD workflow changes
- `chore:` maintenance and tooling updates
