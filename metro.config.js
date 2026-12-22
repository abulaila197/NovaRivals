// Metro config: Expo's default, with Sentry's debug ids so crash reports point at the real lines of code
// (source maps are uploaded during EAS builds with the SENTRY_AUTH_TOKEN secret).
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
