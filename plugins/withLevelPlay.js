/**
 * Unity LevelPlay setup the React Native package leaves to the app (Yazan 2026-12-08, networks added 2026-12-20).
 * The LevelPlay core (ironSource Ads) comes with unity-levelplay-mediation 9.5.0: Android mediation-sdk 9.8.0,
 * iOS IronSourceSDK 9.8.0.0 (same core on both).
 *
 * Networks, each the newest adapter for core 9.x on its platform (LevelPlay numbers the Android and iOS adapters
 * separately, so the adapter numbers differ; the network SDK inside is what must match):
 *   Unity Ads  Android unityads-adapter 5.17.0 (+ unity-ads 4.22.0)  | iOS IronSourceUnityAdsAdapter 5.14.0.0 (UnityAds 4.22.0)
 *   Liftoff    Android vungle-adapter 5.19.0 (vungle-ads 7.8.1 inside) | iOS IronSourceVungleAdapter 5.17.0.0 (VungleAds 7.8.0)
 *   Mintegral  Android mintegral-adapter 5.26.0 (mbridge 17.2.31 inside) | iOS IronSourceMintegralAdapter 5.23.0.0 (MintegralAdSDK 8.1.9)
 * Liftoff and Mintegral each release their Android and iOS SDKs under their own numbers (Mintegral 17.x vs 8.x);
 * these are each platform's current release. Mintegral's Android SDK is only on Mintegral's own Maven repository.
 * iOS: the full SKAdNetwork list of all four networks (plugins/skadnetworks.json) goes into Info.plist.
 */
const { withAppBuildGradle, withProjectBuildGradle, withPodfile, withInfoPlist } = require('expo/config-plugins');
const SKAN = require('./skadnetworks.json').ids;

const ANDROID = [
  "implementation 'com.google.android.gms:play-services-appset:16.0.2'",
  "implementation 'com.google.android.gms:play-services-ads-identifier:18.0.1'",
  "implementation 'com.unity3d.ads-mediation:unityads-adapter:5.17.0'",
  "implementation 'com.unity3d.ads:unity-ads:4.22.0'",
  "implementation 'com.unity3d.ads-mediation:vungle-adapter:5.19.0'",
  "implementation 'com.unity3d.ads-mediation:mintegral-adapter:5.26.0'",
];
const MINTEGRAL_REPO = 'https://dl-maven-android.mintegral.com/repository/mbridge_android_sdk_oversea';
const IOS_PODS = [
  "  pod 'IronSourceUnityAdsAdapter', '5.14.0.0'",
  "  pod 'IronSourceVungleAdapter', '5.17.0.0'",
  "  pod 'IronSourceMintegralAdapter', '5.23.0.0'",
];

module.exports = function withLevelPlay(config) {
  config = withAppBuildGradle(config, (c) => {
    let s = c.modResults.contents;
    if (!s.includes('unityads-adapter')) {
      s = s.replace(/dependencies\s*\{/, (m) => `${m}\n    // Unity LevelPlay networks (plugins/withLevelPlay.js)\n    ${ANDROID.join('\n    ')}`);
    }
    c.modResults.contents = s;
    return c;
  });
  config = withProjectBuildGradle(config, (c) => {
    let s = c.modResults.contents;
    if (!s.includes(MINTEGRAL_REPO)) {
      s = s.replace(/allprojects\s*\{\s*repositories\s*\{/, (m) => `${m}\n        // Mintegral's Android SDK (plugins/withLevelPlay.js)\n        maven { url '${MINTEGRAL_REPO}' }`);
    }
    c.modResults.contents = s;
    return c;
  });
  config = withPodfile(config, (c) => {
    let s = c.modResults.contents;
    if (!s.includes('IronSourceUnityAdsAdapter')) {
      s = s.replace(/use_expo_modules!\s*\n/, (m) => `${m}${IOS_PODS.join('\n')}\n`);
    }
    c.modResults.contents = s;
    return c;
  });
  config = withInfoPlist(config, (c) => {
    const items = c.modResults.SKAdNetworkItems ?? [];
    const have = new Set(items.map((x) => String(x.SKAdNetworkIdentifier).toLowerCase()));
    for (const id of SKAN) if (!have.has(id)) items.push({ SKAdNetworkIdentifier: id });
    c.modResults.SKAdNetworkItems = items;
    return c;
  });
  return config;
};
