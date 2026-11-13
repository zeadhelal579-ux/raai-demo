module.exports = {
  root: true,
  // require.resolve bypasses ESLint 8's shareable-config name-mangling,
  // which otherwise misparses scoped subpath configs like
  // "@raai/config/eslint-preset.cjs" that don't follow the
  // "eslint-config-*" naming convention.
  extends: [require.resolve("@raai/config/eslint-preset.cjs")],
};
