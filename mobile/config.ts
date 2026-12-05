import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const googleMapsConfig = {
  apiKey: process.env.GOOGLE_KEY
};

// Default API URL: EXPO_PUBLIC_API_URL -> Expo config extra.API_URL -> production cmms.kelocode.com/api
const defaultApiUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.API_URL ||
  'https://cmms.kelocode.com/api';
export const IS_LOCALHOST = false;

export const getDefaultApiUrl = (): string =>
  defaultApiUrl.endsWith('/') ? defaultApiUrl : defaultApiUrl + '/';

// Function to get the API URL (either custom or default)
export const getApiUrl = async (): Promise<string> => {
  try {
    // Try to get custom URL from AsyncStorage
    const customUrl = await AsyncStorage.getItem('customApiUrl');

    // Use custom URL if available, otherwise use default
    const rawApiUrl = customUrl || defaultApiUrl;
    return rawApiUrl.endsWith('/') ? rawApiUrl : rawApiUrl + '/';
  } catch (error) {
    // Fallback to default URL if there's an error
    return getDefaultApiUrl();
  }
};
