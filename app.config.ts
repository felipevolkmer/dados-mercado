import type { ExpoConfig } from 'expo/config';

// O login Google no Android/iOS usa @react-native-google-signin/google-signin,
// que precisa do "iOS URL scheme" do cliente OAuth iOS. Sem a variável, o plugin
// fica de fora e o app continua funcionando na web.
const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;

const config: ExpoConfig = {
  name: 'Dados Mercado',
  slug: 'dados-mercado',
  version: '1.0.0',
  scheme: 'dadosmercado',
  orientation: 'default',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: { supportsTablet: true, bundleIdentifier: 'br.com.dadosmercado.app' },
  android: {
    package: 'br.com.dadosmercado.app',
    adaptiveIcon: {
      backgroundColor: '#17324d',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  web: { favicon: './assets/favicon.png', output: 'single', bundler: 'metro' },
  plugins: [
    'expo-router',
    'expo-sharing',
    ...(iosUrlScheme ? [['@react-native-google-signin/google-signin', { iosUrlScheme }] as [string, any]] : []),
  ],
  // No GitHub Pages o app fica em /dados-mercado; localmente, na raiz.
  experiments: { typedRoutes: false, ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}) },
};

export default config;
