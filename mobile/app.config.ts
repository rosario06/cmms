import 'dotenv/config';
import { ExpoConfig, ConfigContext } from 'expo/config';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const apiUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  process.env.API_URL ||
  'https://cmms.kelocode.com/api';
const clarityId = process.env.CLARITY_ID;
const googleServicesPlist = process.env.GOOGLE_SERVICES_PLIST;
const sentryDsn = process.env.SENTRY_DSN;
const sentryEnvironment = process.env.SENTRY_ENVIRONMENT || 'production';
let gitHash = 'dev';
try {
  gitHash = execSync('git rev-parse --short HEAD').toString().trim();
} catch {
  gitHash = 'dev';
}
const sentryRelease = process.env.SENTRY_RELEASE || gitHash;

const androidGoogleServicesPath = path.resolve(
  __dirname,
  'android/app/google-services.json'
);
if (process.env.GOOGLE_SERVICES_BASE64) {
  fs.writeFileSync(
    androidGoogleServicesPath,
    Buffer.from(process.env.GOOGLE_SERVICES_BASE64, 'base64').toString('utf-8')
  );
}

const hasAndroidGoogleServices = fs.existsSync(androidGoogleServicesPath);

const plugins: ExpoConfig['plugins'] = [
  'react-native-nfc-manager',
  'expo-font',
  'expo-notifications',
  '@react-native-community/datetimepicker',
  ...(hasAndroidGoogleServices ? ['@react-native-firebase/app'] : []),
  './plugins/ios/withFmtXcode26Fix',
  [
    'expo-camera',
    {
      cameraPermission: 'Permitir que Mainta CMMS acceda a la cámara para escanear códigos QR y tomar evidencias.'
    }
  ],
  [
    'expo-location',
    {
      locationAlwaysAndWhenInUsePermission:
        'Permitir que Mainta CMMS acceda a tu ubicación para check-in QR y seguimiento GPS en ruta.',
      locationWhenInUsePermission:
        'Permitir que Mainta CMMS acceda a tu ubicación para check-in QR y seguimiento GPS en ruta.'
    }
  ],
  [
    'expo-build-properties',
    {
      ios: {
        useFrameworks: 'static',
        deploymentTarget: '15.1'
      },
      android: {
        compileSdkVersion: 36,
        targetSdkVersion: 36
      }
    }
  ]
];

if (process.env.SENTRY_AUTH_TOKEN) {
  plugins.push([
    '@sentry/react-native/expo',
    {
      url: 'https://sentry.io/',
      organization: process.env.SENTRY_ORG,
      project: 'mobile',
      authToken: process.env.SENTRY_AUTH_TOKEN
    }
  ]);
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Mainta CMMS',
  slug: 'mainta-cmms',
  version: '1.0.48',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'maintacmms',
  userInterfaceStyle: 'automatic',
  newArchEnabled: false,
  notification: {
    icon: './assets/images/notification.png'
  },
  splash: {
    image: './assets/images/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#F8FAFC'
  },
  updates: {
    fallbackToCacheTimeout: 0,
    url: 'https://u.expo.dev/803b5007-0c60-4030-ac3a-c7630b223b92',
    assetPatternsToBeBundled: ['**/*']
  },
  ios: {
    bundleIdentifier: 'com.cmms.atlas',
    buildNumber: '2',
    jsEngine: 'hermes',
    supportsTablet: false,
    runtimeVersion: 'appVersion',
    googleServicesFile: googleServicesPlist ?? './GoogleService-Info.plist',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false
    }
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: '#ffffff'
    },
    versionCode: 31,
    package: 'com.atlas.cmms',
    jsEngine: 'hermes',
    edgeToEdgeEnabled: true,
    ...(hasAndroidGoogleServices
      ? { googleServicesFile: androidGoogleServicesPath }
      : {}),
    runtimeVersion: 'appVersion' // Changed from policy object to fixed string
  },
  web: {
    favicon: './assets/images/favicon.png'
  },
  extra: {
    API_URL: apiUrl,
    CLARITY_ID: clarityId,
    SENTRY_DSN: sentryDsn,
    SENTRY_ENVIRONMENT: sentryEnvironment,
    SENTRY_RELEASE: sentryRelease,
    eas: {
      projectId: '803b5007-0c60-4030-ac3a-c7630b223b92'
    }
  },
  plugins
});
