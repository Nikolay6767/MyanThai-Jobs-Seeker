import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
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

interface User {
  id: string;
  email: string;
  name: string;
  picture: string;
  userType: 'job_seeker' | 'employer';
}

interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary_min?: number;
  salary_max?: number;
  job_type: string;
  created_at: string;
}

interface Application {
  id: string;
  status: string;
  applied_at: string;
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
  };
}

export default function SeekerDashboard() {
  const router = useRouter();
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null>(null);
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      const userDataStr = await AsyncStorage.getItem('user_data');
      
      if (!sessionToken || !userDataStr) {
        router.replace('/');
        return;
      }

      const userData = JSON.parse(userDataStr);
      setUser(userData);

      const headers = {
        'Authorization': `Bearer ${sessionToken}`,
        'Content-Type': 'application/json'
      };

      // Fetch recent jobs
      const jobsResponse = await fetch(`${BACKEND_URL}/api/jobs?limit=5`, {
        headers
      });
      if (jobsResponse.ok) {
        const jobsData = await jobsResponse.json();
        setRecentJobs(jobsData);
      }

      // Fetch user applications
      const applicationsResponse = await fetch(`${BACKEND_URL}/api/applications`, {
        headers
      });
      if (applicationsResponse.ok) {
        const applicationsData = await applicationsResponse.json();
        setApplications(applicationsData.slice(0, 3)); // Show only recent 3
      }

    } catch (error) {
      console.error('Dashboard data fetch error:', error);
      Alert.alert(t('error'), 'Failed to load dashboard data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleLogout = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (sessionToken) {
        await fetch(`${BACKEND_URL}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${sessionToken}`
          }
        });
      }
      
      await AsyncStorage.multiRemove(['session_token', 'user_data']);
      router.replace('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#FFA500';
      case 'viewed': return '#007AFF';
      case 'shortlisted': return '#32CD32';
      case 'interview': return '#9370DB';
      case 'rejected': return '#FF4444';
      case 'hired': return '#00FF00';
      default: return '#666';
    }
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
        
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.greeting}>{t('welcome')},</Text>
            <Text style={styles.userName}>{user?.name || 'User'}</Text>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out" size={24} color="#FF4444" />
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.quickActions}>
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/(tabs)/jobs')}
              >
                <Ionicons name="search" size={32} color="#007AFF" />
                <Text style={styles.actionText}>{t('searchJobs')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/seeker/resume')}
              >
                <Ionicons name="document-text" size={32} color="#007AFF" />
                <Text style={styles.actionText}>{t('resume')}</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/(tabs)/applications')}
              >
                <Ionicons name="paper-plane" size={32} color="#007AFF" />
                <Text style={styles.actionText}>{t('applications')}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Recent Applications */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Applications</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/applications')}>
                <Text style={styles.viewAllText}>{t('view')} All</Text>
              </TouchableOpacity>
            </View>
            
            {applications.length > 0 ? (
              applications.map((application) => (
                <TouchableOpacity key={application.id} style={styles.applicationCard}>
                  <View style={styles.applicationHeader}>
                    <Text style={styles.jobTitle}>{application.job.title}</Text>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: getStatusColor(application.status) }
                    ]}>
                      <Text style={styles.statusText}>{t(application.status)}</Text>
                    </View>
                  </View>
                  <Text style={styles.companyName}>{application.job.company}</Text>
                  <Text style={styles.location}>
                    <Ionicons name="location" size={14} color="#666" />
                    {' '}{application.job.location}
                  </Text>
                  <Text style={styles.appliedDate}>
                    Applied {new Date(application.applied_at).toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="document-outline" size={48} color="#666" />
                <Text style={styles.emptyText}>No applications yet</Text>
                <Text style={styles.emptySubtext}>Start applying to jobs to see your applications here</Text>
              </View>
            )}
          </View>

          {/* Recent Jobs */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent Jobs</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/jobs')}>
                <Text style={styles.viewAllText}>{t('view')} All</Text>
              </TouchableOpacity>
            </View>
            
            {recentJobs.length > 0 ? (
              recentJobs.map((job) => (
                <TouchableOpacity
                  key={job.id}
                  style={styles.jobCard}
                  onPress={() => router.push(`/job-details/${job.id}`)}
                >
                  <Text style={styles.jobTitle}>{job.title}</Text>
                  <Text style={styles.companyName}>{job.company}</Text>
                  <View style={styles.jobMeta}>
                    <Text style={styles.location}>
                      <Ionicons name="location" size={14} color="#666" />
                      {' '}{job.location}
                    </Text>
                    <Text style={styles.jobType}>{job.job_type}</Text>
                  </View>
                  {job.salary_min && job.salary_max && (
                    <Text style={styles.salary}>
                      ${job.salary_min?.toLocaleString()} - ${job.salary_max?.toLocaleString()}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="briefcase-outline" size={48} color="#666" />
                <Text style={styles.emptyText}>No jobs available</Text>
                <Text style={styles.emptySubtext}>Check back later for new opportunities</Text>
              </View>
            )}
          </View>
        </ScrollView>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    color: '#ccc',
    fontSize: 16,
  },
  userName: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logoutButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
  viewAllText: {
    color: '#007AFF',
    fontSize: 16,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  actionText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  applicationCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  applicationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  jobTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 12,
  },
  companyName: {
    color: '#ccc',
    fontSize: 14,
    marginBottom: 4,
  },
  location: {
    color: '#666',
    fontSize: 14,
    marginBottom: 8,
  },
  appliedDate: {
    color: '#666',
    fontSize: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  jobCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  jobMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  jobType: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '500',
  },
  salary: {
    color: '#32CD32',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    color: '#ccc',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});