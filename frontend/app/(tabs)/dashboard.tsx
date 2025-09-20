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
  applicant?: {
    id: string;
    name: string;
    email: string;
  };
}

export default function DashboardTab() {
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

      // Fetch data based on user type
      if (userData.userType === 'job_seeker') {
        // Fetch recent jobs for job seekers
        const jobsResponse = await fetch(`${BACKEND_URL}/api/jobs?limit=5`, { headers });
        if (jobsResponse.ok) {
          const jobsData = await jobsResponse.json();
          setRecentJobs(jobsData);
        }

        // Fetch user applications
        const applicationsResponse = await fetch(`${BACKEND_URL}/api/applications`, { headers });
        if (applicationsResponse.ok) {
          const applicationsData = await applicationsResponse.json();
          setApplications(applicationsData.slice(0, 3)); // Show only recent 3
        }
      } else {
        // For employers, fetch their posted jobs
        const jobsResponse = await fetch(`${BACKEND_URL}/api/employer/jobs`, { headers });
        if (jobsResponse.ok) {
          const jobsData = await jobsResponse.json();
          setRecentJobs(jobsData.slice(0, 5));
        }

        // Fetch applications for employer's jobs
        const applicationsResponse = await fetch(`${BACKEND_URL}/api/applications`, { headers });
        if (applicationsResponse.ok) {
          const applicationsData = await applicationsResponse.json();
          setApplications(applicationsData.slice(0, 5));
        }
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

  const formatSalary = (min?: number, max?: number) => {
    if (!min && !max) return null;
    if (min && max) return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
    if (min) return `From $${min.toLocaleString()}`;
    if (max) return `Up to $${max.toLocaleString()}`;
    return null;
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
          <TouchableOpacity 
            style={styles.profileButton}
            onPress={() => router.push('/(tabs)/profile')}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.name?.charAt(0).toUpperCase() || 'U'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
        >
          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.quickActions}>
              {user?.userType === 'job_seeker' ? (
                <>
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
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={styles.actionCard}
                    onPress={() => router.push('/employer/post-job')}
                  >
                    <Ionicons name="add-circle" size={32} color="#007AFF" />
                    <Text style={styles.actionText}>Post Job</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.actionCard}
                    onPress={() => router.push('/employer/jobs')}
                  >
                    <Ionicons name="briefcase" size={32} color="#007AFF" />
                    <Text style={styles.actionText}>My Jobs</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.actionCard}
                    onPress={() => router.push('/employer/applications')}
                  >
                    <Ionicons name="people" size={32} color="#007AFF" />
                    <Text style={styles.actionText}>Applications</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>

          {/* Applications Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {user?.userType === 'job_seeker' ? 'Recent Applications' : 'Recent Applications'}
              </Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/applications')}>
                <Text style={styles.viewAllText}>{t('view')} All</Text>
              </TouchableOpacity>
            </View>
            
            {applications.length > 0 ? (
              applications.map((application) => (
                <TouchableOpacity 
                  key={application.id} 
                  style={styles.applicationCard}
                  onPress={() => router.push(`/job-details/${application.job.id}`)}
                >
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
                  {user?.userType === 'employer' && application.applicant && (
                    <Text style={styles.applicantName}>
                      Applicant: {application.applicant.name}
                    </Text>
                  )}
                  <Text style={styles.appliedDate}>
                    Applied {new Date(application.applied_at).toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="document-outline" size={48} color="#666" />
                <Text style={styles.emptyText}>No applications yet</Text>
                <Text style={styles.emptySubtext}>
                  {user?.userType === 'job_seeker' 
                    ? 'Start applying to jobs to see your applications here'
                    : 'Post jobs to start receiving applications'
                  }
                </Text>
              </View>
            )}
          </View>

          {/* Jobs Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                {user?.userType === 'job_seeker' ? 'Recent Jobs' : 'My Recent Jobs'}
              </Text>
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
                  {formatSalary(job.salary_min, job.salary_max) && (
                    <Text style={styles.salary}>
                      {formatSalary(job.salary_min, job.salary_max)}
                    </Text>
                  )}
                  <Text style={styles.postedDate}>
                    Posted {new Date(job.created_at).toLocaleDateString()}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="briefcase-outline" size={48} color="#666" />
                <Text style={styles.emptyText}>
                  {user?.userType === 'job_seeker' ? 'No jobs available' : 'No jobs posted yet'}
                </Text>
                <Text style={styles.emptySubtext}>
                  {user?.userType === 'job_seeker' 
                    ? 'Check back later for new opportunities'
                    : 'Post your first job to attract candidates'
                  }
                </Text>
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
  profileButton: {
    padding: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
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
    borderWidth: 1,
    borderColor: '#333',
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
    borderWidth: 1,
    borderColor: '#333',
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
    marginBottom: 4,
  },
  applicantName: {
    color: '#007AFF',
    fontSize: 14,
    marginBottom: 4,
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
    borderWidth: 1,
    borderColor: '#333',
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
  postedDate: {
    color: '#666',
    fontSize: 12,
    marginTop: 4,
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
