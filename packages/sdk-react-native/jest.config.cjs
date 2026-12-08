module.exports = {
  preset: "react-native",
  testMatch: ["<rootDir>/test/**/*.spec.{ts,tsx}"],
  moduleNameMapper: { "^(\\.{1,2}/.*)\\.js$": "$1" },
  transformIgnorePatterns: [
    "node_modules/(?!(\\.pnpm|((jest-)?react-native|@react-native(-community)?|@toggle-ctrl)))",
  ],
};
