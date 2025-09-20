import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

export default function UserTypeSelection() {
  const router = useRouter();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [selectedType, setSelectedType] = useState<'job_seeker' | 'employer' | null>(null);

  const handleUserTypeSelection = async () => {
    if (!selectedType) {
      Alert.alert(t('error'), 'Please select a user type');
      return;
    }

    try {
      setLoading(true);
      
      // Get temp user data
      const tempUserDataStr = await AsyncStorage.getItem('temp_user_data');
      if (!tempUserDataStr) {
        Alert.alert(t('error'), 'Session expired. Please login again.');
        router.replace('/');
        return;
      }

      const tempUserData = JSON.parse(tempUserDataStr);
      
      // Send user type to backend
      const response = await fetch(`${BACKEND_URL}/api/auth/user-type`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': tempUserData.session_token
        },
        body: JSON.stringify({
          user_type: selectedType
        })
      });

      if (response.ok) {
        const userData = await response.json();
        
        // Store user data and session
        await AsyncStorage.setItem('session_token', tempUserData.session_token);
        await AsyncStorage.setItem('user_data', JSON.stringify(userData));
        await AsyncStorage.removeItem('temp_user_data');

        // Navigate based on user type
        if (selectedType === 'employer') {
          router.replace('/employer/dashboard');
        } else {
          router.replace('/seeker/dashboard');
        }
      } else {
        const errorData = await response.json();
        Alert.alert(t('error'), errorData.detail || 'Failed to set user type');
      }
    } catch (error) {
      console.error('User type selection error:', error);
      Alert.alert(t('error'), 'An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        <View style={styles.content}>
          <View style={styles.header}>
            <Ionicons name="person-circle" size={80} color="#007AFF" />
            <Text style={styles.title}>{t('selectUserType')}</Text>
          </View>

          <View style={styles.options}>
            {/* Job Seeker Option */}
            <TouchableOpacity
              style={[
                styles.option,
                selectedType === 'job_seeker' && styles.optionSelected
              ]}
              onPress={() => setSelectedType('job_seeker')}
            >
              <View style={styles.optionIcon}>
                <Ionicons 
                  name="search" 
                  size={32} 
                  color={selectedType === 'job_seeker' ? '#007AFF' : '#666'} 
                />
              </View>
              <View style={styles.optionContent}>
                <Text style={[
                  styles.optionTitle,
                  selectedType === 'job_seeker' && styles.optionTitleSelected
                ]}>
                  {t('jobSeeker')}
                </Text>
                <Text style={styles.optionDescription}>
                  {t('jobSeekerDesc')}
                </Text>
              </View>
              {selectedType === 'job_seeker' && (
                <Ionicons name="checkmark-circle" size={24} color="#007AFF" />
              )}
            </TouchableOpacity>

            {/* Employer Option */}
            <TouchableOpacity
              style={[
                styles.option,
                selectedType === 'employer' && styles.optionSelected
              ]}
              onPress={() => setSelectedType('employer')}
            >
              <View style={styles.optionIcon}>
                <Ionicons 
                  name="briefcase" 
                  size={32} 
                  color={selectedType === 'employer' ? '#007AFF' : '#666'} 
                />
              </View>
              <View style={styles.optionContent}>
                <Text style={[
                  styles.optionTitle,
                  selectedType === 'employer' && styles.optionTitleSelected
                ]}>
                  {t('employer')}
                </Text>
                <Text style={styles.optionDescription}>
                  {t('employerDesc')}
                </Text>
              </View>
              {selectedType === 'employer' && (
                <Ionicons name="checkmark-circle" size={24} color="#007AFF" />
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.continueButton,
              !selectedType && styles.continueButtonDisabled
            ]}
            onPress={handleUserTypeSelection}
            disabled={!selectedType || loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Text style={styles.continueButtonText}>{t('continue')}</Text>
                <Ionicons name="arrow-forward" size={20} color="white" />
              </>
            )}
          </TouchableOpacity>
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
    fontSize: 28,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
    marginTop: 16,
  },
  options: {
    marginBottom: 48,
    gap: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    borderRadius: 16,
    backgroundColor: '#1a1a1a',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    borderColor: '#007AFF',
    backgroundColor: '#001a33',
  },
  optionIcon: {
    marginRight: 16,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: 'white',
    marginBottom: 4,
  },
  optionTitleSelected: {
    color: '#007AFF',
  },
  optionDescription: {
    fontSize: 14,
    color: '#ccc',
  },
  continueButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  continueButtonDisabled: {
    backgroundColor: '#333',
  },
  continueButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
});