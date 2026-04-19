const { getDefaultConfig } = require('expo/metro-config');

// Standard Expo Metro config — Firebase Cloud Functions live outside
// this directory at ../coachai-functions/ so no exclusions are needed.
const config = getDefaultConfig(__dirname);

module.exports = config;
