module.exports = {
  transform: {
    '^.+\\.(ts|tsx)$': ['babel-jest', {configFile: './babel.config.cjs'}],
  },
  testEnvironment: 'node',
  testMatch: ['**/?(*.)+(spec|test).ts?(x)'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
};
