## gemfile
### A Gemfile.lock parser for Node.js represented with JSON.
#### Installation
```bash
$ npm install gemfile
```
#### API
```javascript
// Takes a path to a Gemfile.lock.
parse(filename) // String => Promise => String
parseSync(filename) // String => String

// Takes the Gemfile.lock in String format.
interpret(gemfile) // String => String

// Pass { warn } to route the "Are you sure this a Gemfile.lock?" warning
// somewhere other than console.warn (the default).
interpret(gemfile, extractMeta, { warn: message => debug(message) })
```

#### Dependency tree
`gemfileLockToDependencies(contents, options?)` turns Gemfile.lock contents into a nested tree keyed by gem name, each node `{ name, version, dependencies }`. This is the same tree the Snyk CLI rubygems plugin builds.

```javascript
const { gemfileLockToDependencies } = require('@snyk/gemfile');

const tree = gemfileLockToDependencies(fs.readFileSync('Gemfile.lock', 'utf8'), {
  warn: message => debug(message), // optional, defaults to console.warn
});
// { rails: { name: 'rails', version: '4.2.5', dependencies: { railties: { ... } } } }
```

- Gems missing from `specs`, such as `bundler`, are skipped.
- A `!` suffix on git dependencies (`rspec!`) is stripped.
- A gem reached through several paths shares one subtree object.
- A lockfile without a `DEPENDENCIES` section returns `{}`.
- A dependency cycle throws `Error('Cyclic dependency detected in lockfile')` with `code: 422` and `meta: { dep, chain }`.

TypeScript types ship in `gemfile.d.ts`.
#### Output Expectations
1. Anything that looks like a path will be identifiable by `.path`.
2. Anything that looks like a package version will be identifiable by `.version`.
3. Anything that uses a remote resource that is **not** [https://rubygems.org](https://rubygems.org) will be identifiable by `.outsourced`.
4. Anything that looks like a SHA-1 will be identifiable by `.sha`.
6. Everything other than "BUNDLED WITH" is an object.
5. "BUNDLED WITH" is _not_ an Object, but rather a String containing the version.

#### Tests
```bash
$ npm test
```

#### Contributions
Please feel free to improve the script and submit a [pull request](https://github.com/treycordova/gemfile/compare).
