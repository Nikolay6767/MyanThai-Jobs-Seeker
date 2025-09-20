import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  FlatList
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Application {
  id: string;
  status: 'pending' | 'viewed' | 'shortlisted' | 'interview' | 'rejected' | 'hired';
  applied_at: string;
  cover_letter: string;
  resume_text?: string;
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    job_type: string;
    salary_min?: number;
    salary_max?: number;
  };
}

interface StatusFilter {
  value: string;
  label: string;
  color: string;
}

const STATUS_FILTERS: StatusFilter[] = [
  { value: '', label: 'All', color: '#666' },
  { value: 'pending', label: 'Pending', color: '#FFA500' },
  { value: 'viewed', label: 'Viewed', color: '#007AFF' },
  { value: 'shortlisted', label: 'Shortlisted', color: '#32CD32' },
  { value: 'interview', label: 'Interview', color: '#9370DB' },
  { value: 'rejected', label: 'Rejected', color: '#FF4444' },
  { value: 'hired', label: 'Hired', color: '#00FF00' }
];

export default function ApplicationsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [applications, setApplications] = useState<Application[]>([]);
  const [filteredApplications, setFilteredApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('');

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, selectedFilter]);

  const fetchApplications = async () => {
    try {
      const sessionToken = await AsyncStorage.getItem('session_token');
      if (!sessionToken) {
        router.replace('/');
        return;
      }

      const headers = {
        'Authorization': `Bearer ${sessionToken}`,
        'Content-Type': 'application/json'
      };

      const response = await fetch(`${BACKEND_URL}/api/applications`, { headers });
      if (response.ok) {
        const applicationsData = await response.json();
        setApplications(applicationsData);
      } else if (response.status === 401) {
        await AsyncStorage.multiRemove(['session_token', 'user_data']);
        router.replace('/');
      }
    } catch (error) {
      console.error('Applications fetch error:', error);
      Alert.alert(t('error'), 'Failed to load applications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filterApplications = () => {
    if (selectedFilter === '') {
      setFilteredApplications(applications);
    } else {
      const filtered = applications.filter(app => app.status === selectedFilter);
      setFilteredApplications(filtered);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchApplications();
  };

  const getStatusColor = (status: string) => {
    const statusFilter = STATUS_FILTERS.find(filter => filter.value === status);
    return statusFilter?.color || '#666';
  };

  const getStatusLabel = (status: string) => {
    const statusFilter = STATUS_FILTERS.find(filter => filter.value === status);
    return statusFilter?.label || status;
  };

  const formatSalary = (min?: number, max?: number) => {
    if (!min && !max) return null;
    if (min && max) return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
    if (min) return `From $${min.toLocaleString()}`;
    if (max) return `Up to $${max.toLocaleString()}`;
    return null;
  };

  const getApplicationStats = () => {
    const stats = {
      total: applications.length,
      pending: applications.filter(app => app.status === 'pending').length,
      shortlisted: applications.filter(app => app.status === 'shortlisted').length,
      interview: applications.filter(app => app.status === 'interview').length,
      hired: applications.filter(app => app.status === 'hired').length,
      rejected: applications.filter(app => app.status === 'rejected').length,
    };
    return stats;
  };

  const handleApplicationPress = (application: Application) => {
    router.push(`/job-details/${application.job.id}`);
  };

  const renderApplicationCard = ({ item: application }: { item: Application }) => (
    <TouchableOpacity
      style={styles.applicationCard}
      onPress={() => handleApplicationPress(application)}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.jobInfo}>
          <Text style={styles.jobTitle} numberOfLines={2}>{application.job.title}</Text>
          <Text style={styles.company}>{application.job.company}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location" size={14} color="#666" />
            <Text style={styles.location}>{application.job.location}</Text>
          </View>
        </View>
        
        <View style={[
          styles.statusBadge,
          { backgroundColor: getStatusColor(application.status) }
        ]}>
          <Text style={styles.statusText}>{getStatusLabel(application.status)}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.jobMeta}>
          <View style={styles.jobTypeTag}>
            <Text style={styles.jobTypeText}>{(application.job.job_type || 'N/A').replace('_', ' ')}</Text>
          </View>
          {formatSalary(application.job.salary_min, application.job.salary_max) && (
            <Text style={styles.salary}>
              {formatSalary(application.job.salary_min, application.job.salary_max)}
            </Text>
          )}
        </View>

        <Text style={styles.appliedDate}>
          Applied {new Date(application.applied_at).toLocaleDateString()}
        </Text>

        {application.cover_letter && (
          <Text style={styles.coverLetterPreview} numberOfLines={2}>
            "{application.cover_letter}"
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );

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

  const stats = getApplicationStats();

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <StatusBar style="light" />
        
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Applications</Text>
          <Text style={styles.headerSubtitle}>
            {applications.length} {applications.length === 1 ? 'application' : 'applications'}
          </Text>
        </View>

        {/* Stats Overview */}
        {applications.length > 0 && (
          <View style={styles.statsContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statsScroll}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{stats.pending}</Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#32CD32' }]}>{stats.shortlisted}</Text>
                <Text style={styles.statLabel}>Shortlisted</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#9370DB' }]}>{stats.interview}</Text>
                <Text style={styles.statLabel}>Interview</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#00FF00' }]}>{stats.hired}</Text>
                <Text style={styles.statLabel}>Hired</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, { color: '#FF4444' }]}>{stats.rejected}</Text>
                <Text style={styles.statLabel}>Rejected</Text>
              </View>
            </ScrollView>
          </View>
        )}

        {/* Status Filters */}
        {applications.length > 0 && (
          <View style={styles.filtersContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filtersScroll}>
              {STATUS_FILTERS.map((filter) => (
                <TouchableOpacity
                  key={filter.value}
                  style={[
                    styles.filterButton,
                    selectedFilter === filter.value && styles.filterButtonActive,
                    selectedFilter === filter.value && { borderColor: filter.color }
                  ]}
                  onPress={() => setSelectedFilter(filter.value)}
                >
                  <Text style={[
                    styles.filterButtonText,
                    selectedFilter === filter.value && { color: filter.color }
                  ]}>
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Applications List */}
        <FlatList
          data={filteredApplications}
          renderItem={renderApplicationCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="document-outline" size={64} color="#666" />
              <Text style={styles.emptyTitle}>
                {selectedFilter === '' ? 'No applications yet' : `No ${getStatusLabel(selectedFilter).toLowerCase()} applications`}
              </Text>
              <Text style={styles.emptySubtext}>
                {selectedFilter === '' 
                  ? 'Start applying to jobs to see your applications here'
                  : `You don't have any ${getStatusLabel(selectedFilter).toLowerCase()} applications`
                }
              </Text>
              {selectedFilter === '' ? (
                <TouchableOpacity 
                  style={styles.browseJobsButton} 
                  onPress={() => router.push('/(tabs)/jobs')}
                >
                  <Text style={styles.browseJobsText}>Browse Jobs</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity 
                  style={styles.clearFilterButton} 
                  onPress={() => setSelectedFilter('')}
                >
                  <Text style={styles.clearFilterText}>Show All Applications</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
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
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    color: '#ccc',
    fontSize: 16,
    marginTop: 4,
  },
  statsContainer: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  statsScroll: {
    paddingHorizontal: 24,
    gap: 16,
  },
  statCard: {
    alignItems: 'center',
    minWidth: 70,
  },
  statNumber: {
    color: '#007AFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    color: '#ccc',
    fontSize: 12,
    marginTop: 4,
  },
  filtersContainer: {
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  filtersScroll: {
    paddingHorizontal: 24,
    gap: 12,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  filterButtonActive: {
    backgroundColor: '#001a33',
  },
  filterButtonText: {
    color: '#ccc',
    fontSize: 14,
    fontWeight: '500',
  },
  listContainer: {
    padding: 16,
  },
  applicationCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  jobInfo: {
    flex: 1,
    marginRight: 16,
  },
  jobTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
    lineHeight: 24,
  },
  company: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  location: {
    color: '#666',
    fontSize: 14,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  cardBody: {
    gap: 8,
  },
  jobMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jobTypeTag: {
    backgroundColor: '#001a33',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  jobTypeText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  salary: {
    color: '#32CD32',
    fontSize: 14,
    fontWeight: '600',
  },
  appliedDate: {
    color: '#666',
    fontSize: 12,
  },
  coverLetterPreview: {
    color: '#ccc',
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
    marginTop: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  browseJobsButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  browseJobsText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  clearFilterButton: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#333',
  },
  clearFilterText: {
    color: '#ccc',
    fontSize: 16,
    fontWeight: '600',
  },
});
