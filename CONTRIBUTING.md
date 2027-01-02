# Contributing to The 40 Thieves

These are the org-wide defaults. A repository's own `CONTRIBUTING.md` adds to them and wins where they differ.

## Before you start

- Open an issue first for anything larger than a typo or a one-line fix, so the shape is agreed before the work is done. The issue forms (bug, feature, question) are the same in every repository.
- Check the repository's `AGENTS.md` or `CLAUDE.md` when present. They describe the gates a change has to pass and are written for humans and coding agents alike.

## Licensing

Each repository states its license in its `LICENSE` file. Your contribution is licensed to the public under that license.

**Contributor License Agreement.** Before your first pull request can merge, sign [The 40 Thieves Contributor License Agreement](CLA.md). It gives the maintainer a permanent copyright and patent license to your contribution, including the right to license it under other terms, open source or commercial, in the future. You keep the copyright. CLA Assistant comments on your first pull request with a link: sign in with GitHub there and accept the agreement. One signature covers every repository in the organization. If you contribute as part of your job, your employer also signs the [Corporate CLA](CLA-CORPORATE.md).

Repositories that also require a DCO sign-off (`Signed-off-by:` on every commit) say so in their own `CONTRIBUTING.md`.

## Pull requests

- One change per pull request. Keep refactors separate from behaviour changes.
- Every pull request fills in the template: what changed, why, and how it was tested.
- Tests accompany behaviour changes. A bug fix comes with the test that would have caught it.
- Commits are signed where the repository's ruleset requires it (SSH or GPG signing both work).
- Continuous integration must be green. Maintainers do not merge around a failing check.

## Releases

Every repository that people install, or that another repository depends on, tags its releases. Websites and other projects that only deploy from `main` do not need to.

- **One tag per version.** The tag is `vX.Y.Z` ([semver](https://semver.org)), on the commit in `main` whose manifest says `X.Y.Z`. Tag it as soon as the version change is merged.
- **A tag never moves.** To fix a bad release, make a new version.
- **One GitHub Release per tag.** Its body is that version's section of `CHANGELOG.md`. The product pages on [the40thieves.dev](https://the40thieves.dev) read the latest GitHub Release, so a tag without a Release is invisible there.
- **Breaking changes say how to upgrade.** The changelog section has an `### Upgrading` part: what stops working, what to write instead, and the test or command that shows the new way works.

This lets a person or an agent fetch the exact source of any version, compare two of them, and read what to change.

A repository that publishes releases has a `RELEASING.md` with its own steps. In some of them pushing a tag publishes a package, so read it first. One that holds several packages may use another tag name, such as `packages-vX.Y.Z`, and says so there.

The [release-check](.github/workflows/release-check.yml) workflow looks at every public repository each Monday. It fails when a released project has a version with no tag, or its newest tag has no Release.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).

## Conduct

Everyone participating in this organization's projects agrees to the [Code of Conduct](CODE_OF_CONDUCT.md).
