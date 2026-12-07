'use strict';

let fs = require('fs');
let assert = require('chai').assert;
let sinon = require('sinon');
let gemfile = require('../gemfile');
let file = fs.readFileSync('test/Gemfile.lock', 'utf8');

describe('gemfile', function() {
  describe('interpret', function() {
    it('throws when given an argument that isn\'t a String', function() {
      assert.throws(function() {
        gemfile.interpret([]);
      });
    });

    it('warns when the input doesn\'t look like a Gemfile.lock', function() {
      let warn = sinon.stub(console, 'warn');

      gemfile.interpret('hello');

      try {
        assert.isTrue(warn.called);
        assert.isTrue(warn.calledWithMatch(/^Are you sure/));
      } finally {
        warn.restore();
      }
    });

    it('sends the warning to options.warn instead of console.warn', function() {
      let consoleWarn = sinon.stub(console, 'warn');
      let customWarn = sinon.spy();

      try {
        gemfile.interpret('hello', false, {warn: customWarn});

        assert.isTrue(customWarn.calledOnce);
        assert.isTrue(customWarn.calledWithMatch(/^Are you sure/));
        assert.isFalse(consoleWarn.called);
      } finally {
        consoleWarn.restore();
      }
    });

    describe('reads a Gemfile.lock', function() {
      it('outputs a JavaScript Object', function() {
        assert.isObject(
          gemfile.interpret(file)
        );
      });

      it('outputs an Object with three mandatory keys', function() {
        let output = gemfile.interpret(file);

        assert.property(output, 'GEM');
        assert.property(output, 'DEPENDENCIES');
        assert.property(output, 'PLATFORMS');
      });

      it('adjusts "BUNDLED WITH" by changing it to a String indicating version', function() {
        let output = gemfile.interpret(file);
        assert.property(output, 'BUNDLED WITH');
        assert.match(output['BUNDLED WITH'], /\d{1,3}\.\d{1,3}\.\d{1,3}/);
      });

      describe('identifies', function() {
        it('paths', function() {
          assert.deepEqual(
            gemfile.interpret('test: some/path'),
            {test: {path: 'some/path'}}
          );
        });

        it('versions', function() {
          assert.deepEqual(
            gemfile.interpret('test (1.0.0)'),
            {test: {version: '1.0.0'}}
          );
        });

        it('outsourced versions', function() {
          assert.deepEqual(
            gemfile.interpret('test (1.0.0)!'),
            {test: {version: '1.0.0', outsourced: true}}
          );
        });

        it('SHAs', function() {
          assert.deepEqual(
            gemfile.interpret('test: abcdefa'),
            {test: {sha: 'abcdefa'}}
          );
        });
      });
    });
  });

  describe('parseSync', function() {
    it('parses a Gemfile.lock with a default location', function() {
      assert.throws(function() {
        gemfile.parseSync();
      }, new RegExp(`${process.cwd()}\/Gemfile\.lock`));
    });

    it('throws if given location does not exist', function() {
      assert.throws(function() {
        gemfile.parseSync('this/is/made/up')
      });
    });

    it('parses a Gemfile.lock with a given location', function() {
      assert.isObject(
        gemfile.parseSync('./test/Gemfile.lock')
      );
    });
  });

  describe('parse', function() {
    it('parses a Gemfile.lock with a default location', function(done) {
      gemfile.parse().then(function() {
        done();
      }, function(error) {
        throw error;
      }, function() {
      }).catch(function() {
        assert.throws(function() {
          gemfile.parseSync();
        }, new RegExp(`${process.cwd()}\/Gemfile\.lock`));
        done();
      });
    });

    it('throws if given location does not exist', function(done) {
      gemfile.parse('this/is/made/up').then(function() {
        throw 'A file was loaded unexpected. Whaa? Magic, I guess.';
      }, function(error) {
        assert.match(error, /Couldn't find a Gemfile/);
        done();
      });
    });

    it('parses a Gemfile.lock with a given location', function(done) {
      gemfile.parse('./test/Gemfile.lock').then(function(data) {
        assert.isObject(data);
        done();
      }).catch(function(error) {
        throw error;
      });
    });
  });

  describe('meta analysis', function () {
    const file = fs.readFileSync('test/Gemfile2.lock', 'utf8');
    it('outputs an Object with three mandatory keys', function() {
      let output = gemfile.interpret(file);

      assert.property(output, 'GEM');
      assert.property(output, 'GIT');
      assert.property(output, 'DEPENDENCIES');
      assert.property(output, 'PLATFORMS');
    });

    it('has a good meta specs', function () {
      let output = gemfile.interpret(file, true);
      assert.property(output.specs, 'rspec');
      assert.property(output.specs, 'nokogiri');
      assert.property(output.specs, 'activemodel');
    });

    it('has actual metadata', function () {
      let output = gemfile.interpret(file, true);
      assert.deepEqual(output.rubyVersion, '2.3.1p0');
      assert.property(output.specs.rspec, 'revision');
    });

    ['Gemfile', 'Gemfile2'].forEach(function(filename) {
      it('returns exactly what we expect for ' + filename, function() {
        let file = fs.readFileSync('test/' + filename + '.lock', 'utf8');
        let expected = JSON.parse(
          fs.readFileSync('test/' + filename + '.json', 'utf8'));
        let output = gemfile.interpret(file, true);
        assert.deepEqual(output, expected, 'deep equals');
      });
    });
  });

  describe('gemfileLockToDependencies', function() {
    const lockfile = [
      'GEM',
      '  remote: https://rubygems.org/',
      '  specs:',
    ];
    const footer = [
      '',
      'PLATFORMS',
      '  ruby',
      '',
    ];
    function lock(specs, dependencies) {
      return lockfile.concat(specs.map(l => '    ' + l), ['', 'DEPENDENCIES'],
        dependencies.map(d => '  ' + d), footer).join('\n');
    }

    it('builds the dependency tree for a real Gemfile.lock', function() {
      let tree = gemfile.gemfileLockToDependencies(file);

      assert.lengthOf(Object.keys(tree), 48);
      assert.deepEqual(tree.capybara.dependencies['rack-test'], {
        name: 'rack-test',
        version: '0.6.3',
        dependencies: {
          rack: {name: 'rack', version: '1.6.4', dependencies: {}},
        },
      });
      assert.equal(tree.capybara.version, '2.4.4');
      assert.equal(tree.capybara.dependencies['mime-types'].version, '2.99');
    });

    it('skips dependencies that are missing from specs, such as bundler', function() {
      let tree = gemfile.gemfileLockToDependencies(file);

      assert.equal(tree.rails.version, '4.2.5');
      assert.property(tree.rails.dependencies, 'railties');
      assert.notProperty(tree.rails.dependencies, 'bundler');
    });

    it('skips a top-level dependency that is missing from specs', function() {
      let tree = gemfile.gemfileLockToDependencies(
        lock(['rake (13.0.0)'], ['rake', 'not-in-specs']));

      assert.deepEqual(tree, {
        rake: {name: 'rake', version: '13.0.0', dependencies: {}},
      });
    });

    it('strips the ! suffix from git dependencies', function() {
      let tree = gemfile.gemfileLockToDependencies(
        fs.readFileSync('test/Gemfile2.lock', 'utf8'));

      assert.sameMembers(Object.keys(tree),
        ['fastreader', 'nokogiri', 'pdfkit', 'rack', 'rspec']);
      assert.equal(tree.rspec.name, 'rspec');
      assert.equal(tree.rspec.version, '3.6.0.beta1');
      assert.sameMembers(Object.keys(tree.rspec.dependencies),
        ['rspec-core', 'rspec-expectations', 'rspec-mocks']);
      assert.equal(tree.nokogiri.version, '1.0.0');
    });

    it('returns an empty tree when DEPENDENCIES is missing', function() {
      let lockWithoutDeps = lockfile.concat(['    rake (13.0.0)'], footer).join('\n');
      let tree = gemfile.gemfileLockToDependencies(lockWithoutDeps, {warn: function() {}});

      assert.deepEqual(tree, {});
    });

    it('shares the subtree object of a gem reached through several paths', function() {
      let tree = gemfile.gemfileLockToDependencies(lock([
        'a (1.0.0)',
        '  c (= 3.0.0)',
        'b (2.0.0)',
        '  c (= 3.0.0)',
        'c (3.0.0)',
        '  d (>= 0)',
        'd (4.0.0)',
      ], ['a', 'b', 'c']));

      assert.strictEqual(tree.a.dependencies.c, tree.b.dependencies.c);
      assert.strictEqual(tree.a.dependencies.c, tree.c);
      assert.deepEqual(tree.c, {
        name: 'c',
        version: '3.0.0',
        dependencies: {d: {name: 'd', version: '4.0.0', dependencies: {}}},
      });
    });

    it('throws a 422 error with the chain on a cyclic dependency', function() {
      let cyclic = lock([
        'a (1.0.0)',
        '  b (= 2.0.0)',
        'b (2.0.0)',
        '  a (= 1.0.0)',
      ], ['a']);

      let error;
      try {
        gemfile.gemfileLockToDependencies(cyclic);
      } catch (e) {
        error = e;
      }

      assert.instanceOf(error, Error);
      assert.equal(error.message, 'Cyclic dependency detected in lockfile');
      assert.equal(error.code, 422);
      assert.deepEqual(error.meta, {dep: 'a', chain: ['a', 'b']});
    });

    it('passes options.warn through to interpret', function() {
      let consoleWarn = sinon.stub(console, 'warn');
      let customWarn = sinon.spy();

      try {
        let tree = gemfile.gemfileLockToDependencies('hello', {warn: customWarn});

        assert.deepEqual(tree, {});
        assert.isTrue(customWarn.calledOnce);
        assert.isTrue(customWarn.calledWithMatch(/^Are you sure/));
        assert.isFalse(consoleWarn.called);
      } finally {
        consoleWarn.restore();
      }
    });
  });
});
