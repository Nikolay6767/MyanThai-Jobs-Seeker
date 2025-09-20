import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import './i18n';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface User {
  id: string;
  email: string;
  name: string;
  picture: string;
  userType: 'job_seeker' | 'employer';
}

export default function Index() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedLanguage, setSelectedLanguage] = useState('en');

  // Language options
  const languages = [
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'my', name: 'မြန်မာ', flag: '🇲🇲' },
    { code: 'th', name: 'ไทย', flag: '🇹🇭' }
  ];

  const checkSession = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      const userDataStr = await AsyncStorage.getItem('user_data');
      
      if (sessionToken && userDataStr) {
        const userData = JSON.parse(userDataStr);
        setUser(userData);
        
        // Navigate based on user type
        if (userData.userType === 'employer') {
          router.replace('/employer/dashboard');
        } else {
          router.replace('/seeker/dashboard');
        }
      }
    } catch (error) {
      console.error('Session check error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = async (languageCode: string) => {
    setSelectedLanguage(languageCode);
    await i18n.changeLanguage(languageCode);
    await AsyncStorage.setItem('selected_language', languageCode);
  };

  useFocusEffect(
    React.useCallback(() => {
      // Check for session_id in URL fragment for OAuth callback
      const handleOAuthCallback = async () => {
        const fragment = window.location.hash;
        if (fragment.includes('session_id=')) {
          const sessionId = fragment.split('session_id=')[1]?.split('&')[0];
          if (sessionId) {
            try {
              setLoading(true);
              const response = await fetch('https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data', {
                headers: {
                  'X-Session-ID': sessionId
                }
              });
              
              const userData = await response.json();
              if (userData.session_token) {
                await AsyncStorage.setItem('session_token', userData.session_token);
                
                // Check if user already exists in our system
                const userResponse = await fetch(`${BACKEND_URL}/api/users/profile`, {
                  headers: {
                    'Authorization': `Bearer ${userData.session_token}`
                  }
                });
                
                if (userResponse.ok) {
                  const existingUser = await userResponse.json();
                  await AsyncStorage.setItem('user_data', JSON.stringify(existingUser));
                  setUser(existingUser);
                  
                  // Navigate based on user type
                  if (existingUser.userType === 'employer') {
                    router.replace('/employer/dashboard');
                  } else {
                    router.replace('/seeker/dashboard');
                  }
                } else {
                  // New user, redirect to user type selection
                  await AsyncStorage.setItem('temp_user_data', JSON.stringify(userData));
                  router.replace('/auth/user-type');
                }
                
                // Clean URL fragment
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            } catch (error) {
              console.error('OAuth callback error:', error);
              Alert.alert(t('error'), t('authError'));
            } finally {
              setLoading(false);
            }
          }
        } else {
          checkSession();
        }
      };

      handleOAuthCallback();
    }, [])
  );

  useEffect(() => {
    // Load saved language
    const loadLanguage = async () => {
      const savedLanguage = await AsyncStorage.getItem('selected_language');
      if (savedLanguage) {
        setSelectedLanguage(savedLanguage);
        await i18n.changeLanguage(savedLanguage);
      }
    };
    loadLanguage();
  }, []);

  const handleLogin = () => {
    const redirectUrl = `${window.location.origin}/`;
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    window.location.href = authUrl;
  };

  if (loading) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.container}>
          <StatusBar style="light" />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#007AFF" />
            <Text style={styles.loadingText}>{t('loading')}</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        {/* Language Selector */}
        <View style={styles.languageContainer}>
          <Text style={styles.languageLabel}>{t('language')}</Text>
          <View style={styles.languageButtons}>
            {languages.map((lang) => (
              <TouchableOpacity
                key={lang.code}
                style={[
                  styles.languageButton,
                  selectedLanguage === lang.code && styles.languageButtonActive
                ]}
                onPress={() => handleLanguageChange(lang.code)}
              >
                <Text style={styles.languageFlag}>{lang.flag}</Text>
                <Text style={[
                  styles.languageText,
                  selectedLanguage === lang.code && styles.languageTextActive
                ]}>
                  {lang.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.content}>
          <View style={styles.header}>
            <Ionicons name="briefcase" size={80} color="#007AFF" />
            <Text style={styles.title}>{t('appName')}</Text>
            <Text style={styles.subtitle}>{t('appTagline')}</Text>
          </View>

          <View style={styles.features}>
            <View style={styles.feature}>
              <Ionicons name="search" size={24} color="#007AFF" />
              <Text style={styles.featureText}>{t('feature1')}</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="document-text" size={24} color="#007AFF" />
              <Text style={styles.featureText}>{t('feature2')}</Text>
            </View>
            <View style={styles.feature}>
              <Ionicons name="people" size={24} color="#007AFF" />
              <Text style={styles.featureText}>{t('feature3')}</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
            <Ionicons name="log-in" size={24} color="white" />
            <Text style={styles.loginButtonText}>{t('getStarted')}</Text>
          </TouchableOpacity>

          <Text style={styles.footerText}>{t('footerText')}</Text>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: 'white',
    marginTop: 16,
    fontSize: 16,
  },
  languageContainer: {
    padding: 20,
    alignItems: 'center',
  },
  languageLabel: {
    color: 'white',
    fontSize: 16,
    marginBottom: 12,
    fontWeight: '600',
  },
  languageButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  languageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    gap: 6,
  },
  languageButtonActive: {
    backgroundColor: '#007AFF',
  },
  languageFlag: {
    fontSize: 16,
  },
  languageText: {
    color: '#ccc',
    fontSize: 14,
    fontWeight: '500',
  },
  languageTextActive: {
    color: 'white',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 18,
    color: '#ccc',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 24,
  },
  features: {
    marginBottom: 48,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  featureText: {
    color: 'white',
    fontSize: 16,
    marginLeft: 16,
    flex: 1,
  },
  loginButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 24,
    gap: 8,
  },
  loginButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  footerText: {
    color: '#666',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 20,
  },
});