/**
 * Unity LevelPlay setup the React Native package leaves to the app (Yazan 2026-12-08).
 * Android: the Play Services ids LevelPlay needs + the Unity Ads network (adapter + SDK).
 * iOS: the Unity Ads network pod. The LevelPlay core (ironSource Ads) comes with unity-levelplay-mediation.
 * Versions: adapter 5.17.0 pairs with unity-ads 4.22.0 (its pom), LevelPlay core 9.8.0 (the package).
 */
const { withAppBuildGradle, withPodfile } = require('expo/config-plugins');

const ANDROID = [
  "implementation 'com.google.android.gms:play-services-appset:16.0.2'",
  "implementation 'com.google.android.gms:play-services-ads-identifier:18.0.1'",
  "implementation 'com.unity3d.ads-mediation:unityads-adapter:5.17.0'",
  "implementation 'com.unity3d.ads:unity-ads:4.22.0'",
];
const IOS_POD = "  pod 'IronSourceUnityAdsAdapter', '5.14.0.0'";

module.exports = function withLevelPlay(config) {
  config = withAppBuildGradle(config, (c) => {
    let s = c.modResults.contents;
    if (!s.includes('unityads-adapter')) {
      s = s.replace(/dependencies\s*\{/, (m) => `${m}\n    // Unity LevelPlay (plugins/withLevelPlay.js)\n    ${ANDROID.join('\n    ')}`);
    }
    c.modResults.contents = s;
    return c;
  });
  config = withPodfile(config, (c) => {
    let s = c.modResults.contents;
    if (!s.includes('IronSourceUnityAdsAdapter')) {
      s = s.replace(/use_expo_modules!\s*\n/, (m) => `${m}${IOS_POD}\n`);
    }
    c.modResults.contents = s;
    return c;
  });
  return config;
};
