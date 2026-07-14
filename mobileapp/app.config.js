const appJson = require('./app.json');

const PRODUCTION_PROFILES = new Set(['preview', 'production']);

module.exports = ({ config }) => {
  const profile = process.env.EAS_BUILD_PROFILE;
  const isProductionLike =
    PRODUCTION_PROFILES.has(profile) || process.env.EXPO_RELEASE_BUILD === '1';

  const plugins = (appJson.expo.plugins || []).filter((plugin) => {
    if (!isProductionLike) return true;
    return plugin !== 'expo-dev-client';
  });

  return {
    ...appJson.expo,
    ...config,
    plugins,
  };
};
