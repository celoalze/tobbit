module.exports = function (api) {
  api.cache(true);

  // Always remove console.* statements during bundling to avoid performance issues on Android
  const plugins = ['transform-remove-console'];

  return {
    presets: [
      [
        'babel-preset-expo',
        {
          reactCompiler: true,
        },
      ],
    ],
    plugins,
  };
};