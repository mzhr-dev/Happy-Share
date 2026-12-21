const fs = require("fs");
const path = require("path");

/**
 * app.json holds the settings. This adds Firebase's google-services.json
 * (needed for phone alerts) when the file is present, so the app still builds
 * without it.
 */
module.exports = ({ config }) => {
  const file = path.join(__dirname, "google-services.json");
  if (!fs.existsSync(file)) return config;
  return { ...config, android: { ...config.android, googleServicesFile: "./google-services.json" } };
};
