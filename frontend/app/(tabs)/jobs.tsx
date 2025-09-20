import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Alert,
  Modal,
  FlatList,
  Animated,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary_min?: number;
  salary_max?: number;
  job_type: string;
  industry: string;
  description: string;
  requirements: string[];
  created_at: string;
  is_active: boolean;
  posted_by: string;
}

interface FilterOptions {
  search: string;
  location: string;
  job_type: string;
  industry: string;
  salary_min?: number;
}

const JOB_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'full_time', label: 'Full Time' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'contract', label: 'Contract' },
  { value: 'internship', label: 'Internship' },
  { value: 'freelance', label: 'Freelance' }
];

const INDUSTRIES = [
  { value: '', label: 'All Industries' },
  { value: 'technology', label: 'Technology' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'finance', label: 'Finance' },
  { value: 'education', label: 'Education' },
  { value: 'retail', label: 'Retail' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'construction', label: 'Construction' },
  { value: 'hospitality', label: 'Hospitality' },
  { value: 'transportation', label: 'Transportation' },
  { value: 'other', label: 'Other' }
];

export default function JobsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filteredJobs, setFilteredJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const searchAnimation = useRef(new Animated.Value(0)).current;
  
  const [filters, setFilters] = useState<FilterOptions>({
    search: '',
    location: '',
    job_type: '',
    industry: '',
    salary_min: undefined
  });
  
  const [searchQuery, setSearchQuery] = useState('');

  const fetchJobs = async (appliedFilters?: FilterOptions) => {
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

      // Build query parameters
      const queryParams = new URLSearchParams();
      const filtersToUse = appliedFilters || filters;
      
      if (filtersToUse.search) queryParams.append('search', filtersToUse.search);
      if (filtersToUse.location) queryParams.append('location', filtersToUse.location);
      if (filtersToUse.job_type) queryParams.append('job_type', filtersToUse.job_type);
      if (filtersToUse.industry) queryParams.append('industry', filtersToUse.industry);
      if (filtersToUse.salary_min) queryParams.append('salary_min', filtersToUse.salary_min.toString());

      const url = `${BACKEND_URL}/api/jobs${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
      
      const response = await fetch(url, { headers });
      if (response.ok) {
        const jobsData = await response.json();
        setJobs(jobsData);
        setFilteredJobs(jobsData);
      } else if (response.status === 401) {
        await AsyncStorage.multiRemove(['session_token', 'user_data']);
        router.replace('/');
      }
    } catch (error) {
      console.error('Jobs fetch error:', error);
      Alert.alert(t('error'), 'Failed to load jobs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchJobs();
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    
    if (query.trim() === '') {
      setFilteredJobs(jobs);
      return;
    }

    const filtered = jobs.filter(job =>
      job.title.toLowerCase().includes(query.toLowerCase()) ||
      job.company.toLowerCase().includes(query.toLowerCase()) ||
      job.description.toLowerCase().includes(query.toLowerCase())
    );
    setFilteredJobs(filtered);
  };

  const applyFilters = () => {
    const newFilters = { ...filters, search: searchQuery };
    setFilters(newFilters);
    setShowFilter(false);
    setLoading(true);
    fetchJobs(newFilters);
  };

  const clearFilters = () => {
    const clearedFilters = {
      search: '',
      location: '',
      job_type: '',
      industry: '',
      salary_min: undefined
    };
    setFilters(clearedFilters);
    setSearchQuery('');
    setShowFilter(false);
    setLoading(true);
    fetchJobs(clearedFilters);
  };

  const formatSalary = (min?: number, max?: number) => {
    if (!min && !max) return null;
    if (min && max) return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
    if (min) return `From $${min.toLocaleString()}`;
    if (max) return `Up to $${max.toLocaleString()}`;
    return null;
  };

  const handleJobPress = (jobId: string) => {
    router.push(`/job-details/${jobId}`);
  };

  const renderJobCard = ({ item: job }: { item: Job }) => (
    <TouchableOpacity
      style={styles.jobCard}
      onPress={() => handleJobPress(job.id)}
      activeOpacity={0.7}
    >
      <View style={styles.jobHeader}>
        <Text style={styles.jobTitle} numberOfLines={2}>{job.title || "Untitled Job"}</Text>
        <View style={styles.jobMeta}>
          <Text style={styles.company}>{job.company || "Unknown Company"}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location" size={14} color="#666" />
            <Text style={styles.location}>(job.location || "N/A")</Text>
          </View>
        </View>
      </View>
      
      <Text style={styles.description} numberOfLines={3}>
        {job.description || "No description available"}
      </Text>
      
      <View style={styles.jobFooter}>
        <View style={styles.jobTags}>
          <View style={[styles.tag, styles.jobTypeTag]}>
            <Text style={styles.tagText}>{(job.job_type || "N/A").replace('_', ' ')}</Text>
          </View>
          <View style={[styles.tag, styles.industryTag]}>
            <Text style={styles.tagText}>{job.industry || "N/A"}</Text>
          </View>
        </View>
        
        {formatSalary(job.salary_min, job.salary_max) && (
          <Text style={styles.salary}>
            {formatSalary(job.salary_min, job.salary_max)}
          </Text>
        )}
      </View>
      
      <Text style={styles.postedDate}>
        Posted {new Date(job.created_at).toLocaleDateString()}
      </Text>
    </TouchableOpacity>
  );

  if (loading && !refreshing) {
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
        
        {/* Header with Search */}
        <View style={styles.header}>
          <View style={styles.searchContainer}>
            <View style={styles.searchInputContainer}>
              <Ionicons name="search" size={20} color="#666" />
              <TextInput
                style={styles.searchInput}
                placeholder={t('searchJobs')}
                placeholderTextColor="#666"
                value={searchQuery}
                onChangeText={handleSearch}
              />
            </View>
            <TouchableOpacity
              style={styles.filterButton}
              onPress={() => setShowFilter(true)}
            >
              <Ionicons name="options" size={20} color="#007AFF" />
              {(filters.location || filters.job_type || filters.industry || filters.salary_min) && (
                <View style={styles.filterIndicator} />
              )}
            </TouchableOpacity>
          </View>
          
          <View style={styles.resultInfo}>
            <Text style={styles.resultText}>
              {filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'} found
            </Text>
          </View>
        </View>

        {/* Jobs List */}
        <FlatList
          data={filteredJobs}
          renderItem={renderJobCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="briefcase-outline" size={64} color="#666" />
              <Text style={styles.emptyTitle}>No jobs found</Text>
              <Text style={styles.emptySubtext}>
                Try adjusting your search criteria or check back later for new opportunities
              </Text>
              <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
                <Text style={styles.clearFiltersText}>Clear filters</Text>
              </TouchableOpacity>
            </View>
          }
        />

        {/* Filter Modal */}
        <Modal
          visible={showFilter}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setShowFilter(false)}
        >
          <KeyboardAvoidingView 
            style={styles.modalContainer} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <SafeAreaView style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowFilter(false)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Filter Jobs</Text>
                <TouchableOpacity onPress={clearFilters}>
                  <Text style={styles.modalClearText}>Clear</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                {/* Location Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Location</Text>
                  <TextInput
                    style={styles.filterInput}
                    placeholder="Enter location"
                    placeholderTextColor="#666"
                    value={filters.location}
                    onChangeText={(text) => setFilters({ ...filters, location: text })}
                  />
                </View>

                {/* Job Type Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Job Type</Text>
                  <View style={styles.optionsGrid}>
                    {JOB_TYPES.map((type) => (
                      <TouchableOpacity
                        key={type.value}
                        style={[
                          styles.optionButton,
                          filters.job_type === type.value && styles.optionButtonSelected
                        ]}
                        onPress={() => setFilters({ ...filters, job_type: type.value })}
                      >
                        <Text style={[
                          styles.optionText,
                          filters.job_type === type.value && styles.optionTextSelected
                        ]}>
                          {type.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Industry Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Industry</Text>
                  <View style={styles.optionsGrid}>
                    {INDUSTRIES.map((industry) => (
                      <TouchableOpacity
                        key={industry.value}
                        style={[
                          styles.optionButton,
                          filters.industry === industry.value && styles.optionButtonSelected
                        ]}
                        onPress={() => setFilters({ ...filters, industry: industry.value })}
                      >
                        <Text style={[
                          styles.optionText,
                          filters.industry === industry.value && styles.optionTextSelected
                        ]}>
                          {industry.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Salary Filter */}
                <View style={styles.filterSection}>
                  <Text style={styles.filterLabel}>Minimum Salary</Text>
                  <TextInput
                    style={styles.filterInput}
                    placeholder="Enter minimum salary"
                    placeholderTextColor="#666"
                    keyboardType="numeric"
                    value={filters.salary_min?.toString() || ''}
                    onChangeText={(text) => setFilters({ 
                      ...filters, 
                      salary_min: text ? parseInt(text) : undefined 
                    })}
                  />
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.applyButton} onPress={applyFilters}>
                  <Text style={styles.applyButtonText}>Apply Filters</Text>
                </TouchableOpacity>
              </View>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </Modal>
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: 'white',
    fontSize: 16,
  },
  filterButton: {
    padding: 12,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    position: 'relative',
  },
  filterIndicator: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
  },
  resultInfo: {
    alignItems: 'center',
  },
  resultText: {
    color: '#ccc',
    fontSize: 14,
  },
  listContainer: {
    padding: 16,
  },
  jobCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  jobHeader: {
    marginBottom: 12,
  },
  jobTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
    lineHeight: 24,
  },
  jobMeta: {
    gap: 4,
  },
  company: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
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
  description: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  jobFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  jobTags: {
    flexDirection: 'row',
    gap: 8,
    flex: 1,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  jobTypeTag: {
    backgroundColor: '#001a33',
  },
  industryTag: {
    backgroundColor: '#1a1a00',
  },
  tagText: {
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
  postedDate: {
    color: '#666',
    fontSize: 12,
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
  clearFiltersButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
  },
  clearFiltersText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  modalContent: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  modalCancelText: {
    color: '#666',
    fontSize: 16,
  },
  modalClearText: {
    color: '#FF4444',
    fontSize: 16,
  },
  modalBody: {
    flex: 1,
    paddingHorizontal: 16,
  },
  filterSection: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  filterLabel: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  filterInput: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    color: 'white',
    fontSize: 16,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
  },
  optionButtonSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  optionText: {
    color: '#ccc',
    fontSize: 14,
    fontWeight: '500',
  },
  optionTextSelected: {
    color: 'white',
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  applyButton: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  applyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
