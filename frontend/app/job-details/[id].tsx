import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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
  benefits?: string[];
  created_at: string;
  is_active: boolean;
  posted_by: string;
  company_description?: string;
  application_deadline?: string;
}

interface User {
  id: string;
  email: string;
  name: string;
  userType: 'job_seeker' | 'employer';
}

export default function JobDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const { t } = useTranslation();
  
  const [job, setJob] = useState<Job | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);
  
  const [coverLetter, setCoverLetter] = useState('');
  const [resumeText, setResumeText] = useState('');

  useEffect(() => {
    fetchJobDetails();
    checkUserData();
  }, [id]);

  const checkUserData = async () => {
    try {
      const userDataStr = await AsyncStorage.getItem('user_data');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        setUser(userData);
      }
    } catch (error) {
      console.error('User data fetch error:', error);
    }
  };

  const fetchJobDetails = async () => {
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

      // Fetch job details
      const jobResponse = await fetch(`${BACKEND_URL}/api/jobs/${id}`, { headers });
      if (jobResponse.ok) {
        const jobData = await jobResponse.json();
        setJob(jobData);
      } else if (jobResponse.status === 404) {
        Alert.alert('Error', 'Job not found');
        router.back();
        return;
      } else if (jobResponse.status === 401) {
        await AsyncStorage.multiRemove(['session_token', 'user_data']);
        router.replace('/');
        return;
      }

      // Check if user has already applied
      const applicationsResponse = await fetch(`${BACKEND_URL}/api/applications`, { headers });
      if (applicationsResponse.ok) {
        const applications = await applicationsResponse.json();
        const hasAppliedToJob = applications.some((app: any) => app.job.id === id);
        setHasApplied(hasAppliedToJob);
      }

    } catch (error) {
      console.error('Job details fetch error:', error);
      Alert.alert(t('error'), 'Failed to load job details');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!job || hasApplied) return;
    
    if (!coverLetter.trim()) {
      Alert.alert('Required Field', 'Please write a cover letter to apply for this job.');
      return;
    }

    try {
      setApplying(true);
      const sessionToken = await AsyncStorage.getItem('session_token');
      
      const response = await fetch(`${BACKEND_URL}/api/jobs/${job.id}/apply`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          cover_letter: coverLetter.trim(),
          resume_text: resumeText.trim() || undefined
        })
      });

      if (response.ok) {
        setHasApplied(true);
        setShowApplyModal(false);
        Alert.alert(
          'Application Sent!', 
          'Your application has been submitted successfully. You can track its status in your applications tab.',
          [
            { text: 'View Applications', onPress: () => router.push('/(tabs)/applications') },
            { text: 'OK' }
          ]
        );
      } else {
        const errorData = await response.json();
        Alert.alert('Application Failed', errorData.detail || 'Failed to submit application');
      }
    } catch (error) {
      console.error('Application error:', error);
      Alert.alert(t('error'), 'Failed to submit application');
    } finally {
      setApplying(false);
    }
  };

  const handleShare = async () => {
    if (!job) return;
    
    try {
      await Share.share({
        message: `Check out this job: ${job.title || "Untitled Job"} at ${job.company || "Unknown Company"}`,
        title: job.title
      });
    } catch (error) {
      console.error('Share error:', error);
    }
  };

  const formatSalary = (min?: number, max?: number) => {
    if (!min && !max) return 'Salary not specified';
    if (min && max) return `$${min.toLocaleString()} - $${max.toLocaleString()}`;
    if (min) return `From $${min.toLocaleString()}`;
    if (max) return `Up to $${max.toLocaleString()}`;
    return 'Salary not specified';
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

  if (!job) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.container}>
          <StatusBar style="light" />
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={64} color="#FF4444" />
            <Text style={styles.errorText}>Job not found</Text>
            <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
              <Text style={styles.backButtonText}>Go Back</Text>
            </TouchableOpacity>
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
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Job Details</Text>
          <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
            <Ionicons name="share" size={24} color="white" />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Job Header */}
          <View style={styles.jobHeader}>
            <Text style={styles.jobTitle}>{job.title || "Untitled Job"}</Text>
            <Text style={styles.company}>{job.company || "Unknown Company"}</Text>
            
            <View style={styles.jobMeta}>
              <View style={styles.metaRow}>
                <Ionicons name="location" size={16} color="#666" />
                <Text style={styles.metaText}>{job.location || "N/A"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="time" size={16} color="#666" />
                <Text style={styles.metaText}>{(job.job_type || "N/A").replace('_', ' ')}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="business" size={16} color="#666" />
                <Text style={styles.metaText}>{job.industry || "N/A"}</Text>
              </View>
            </View>

            <Text style={styles.salary}>{formatSalary(job.salary_min, job.salary_max)}</Text>
            
            <View style={styles.tagsContainer}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{(job.job_type || "N/A").replace('_', ' ')}</Text>
              </View>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{job.industry || "N/A"}</Text>
              </View>
            </View>
          </View>

          {/* Job Description */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Job Description</Text>
            <Text style={styles.sectionContent}>{job.description}</Text>
          </View>

          {/* Requirements */}
          {job.requirements && job.requirements.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Requirements</Text>
              {job.requirements.map((req, index) => (
                <View key={index} style={styles.bulletPoint}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{req}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Benefits */}
          {job.benefits && job.benefits.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Benefits</Text>
              {job.benefits.map((benefit, index) => (
                <View key={index} style={styles.bulletPoint}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={styles.bulletText}>{benefit}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Company Description */}
          {job.company_description && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About {job.company || "Unknown Company"}</Text>
              <Text style={styles.sectionContent}>{job.company_description}</Text>
            </View>
          )}

          {/* Application Deadline */}
          {job.application_deadline && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Application Deadline</Text>
              <Text style={styles.deadlineText}>
                {new Date(job.application_deadline).toLocaleDateString()}
              </Text>
            </View>
          )}

          {/* Posted Date */}
          <View style={styles.section}>
            <Text style={styles.postedDate}>
              Posted on {new Date(job.created_at).toLocaleDateString()}
            </Text>
          </View>
        </ScrollView>

        {/* Apply Button - Only show for job seekers */}
        {user?.userType === 'job_seeker' && (
          <View style={styles.applyContainer}>
            {hasApplied ? (
              <View style={styles.appliedButton}>
                <Ionicons name="checkmark-circle" size={24} color="#32CD32" />
                <Text style={styles.appliedText}>Applied</Text>
              </View>
            ) : (
              <TouchableOpacity 
                style={styles.applyButton} 
                onPress={() => setShowApplyModal(true)}
              >
                <Text style={styles.applyButtonText}>Apply Now</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Apply Modal */}
        <Modal
          visible={showApplyModal}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setShowApplyModal(false)}
        >
          <KeyboardAvoidingView 
            style={styles.modalContainer} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <SafeAreaView style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <TouchableOpacity onPress={() => setShowApplyModal(false)}>
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Apply for Job</Text>
                <TouchableOpacity 
                  onPress={handleApply}
                  disabled={applying || !coverLetter.trim()}
                >
                  {applying ? (
                    <ActivityIndicator size="small" color="#007AFF" />
                  ) : (
                    <Text style={[
                      styles.modalApplyText,
                      (!coverLetter.trim()) && styles.modalApplyTextDisabled
                    ]}>
                      Apply
                    </Text>
                  )}
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <Text style={styles.jobSummary}>
                  Applying for: {job.title || "Untitled Job"} at {job.company || "Unknown Company"}
                </Text>

                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Cover Letter *</Text>
                  <TextInput
                    style={styles.textArea}
                    placeholder="Write a compelling cover letter explaining why you're the perfect fit for this role..."
                    placeholderTextColor="#666"
                    multiline
                    numberOfLines={6}
                    value={coverLetter}
                    onChangeText={setCoverLetter}
                    textAlignVertical="top"
                  />
                </View>

                <View style={styles.inputSection}>
                  <Text style={styles.inputLabel}>Additional Resume Text (Optional)</Text>
                  <TextInput
                    style={styles.textArea}
                    placeholder="Add any additional information about your experience, skills, or achievements..."
                    placeholderTextColor="#666"
                    multiline
                    numberOfLines={4}
                    value={resumeText}
                    onChangeText={setResumeText}
                    textAlignVertical="top"
                  />
                </View>
              </ScrollView>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  shareButton: {
    padding: 8,
  },
  content: {
    flex: 1,
  },
  jobHeader: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  jobTitle: {
    color: 'white',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 32,
  },
  company: {
    color: '#007AFF',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  jobMeta: {
    marginBottom: 16,
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    color: '#ccc',
    fontSize: 16,
    textTransform: 'capitalize',
  },
  salary: {
    color: '#32CD32',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  tagsContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  tag: {
    backgroundColor: '#1a1a1a',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    textTransform: 'capitalize',
  },
  section: {
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  sectionTitle: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  sectionContent: {
    color: '#ccc',
    fontSize: 16,
    lineHeight: 24,
  },
  bulletPoint: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  bullet: {
    color: '#007AFF',
    fontSize: 16,
    marginRight: 8,
    marginTop: 2,
  },
  bulletText: {
    color: '#ccc',
    fontSize: 16,
    lineHeight: 24,
    flex: 1,
  },
  deadlineText: {
    color: '#FFA500',
    fontSize: 16,
    fontWeight: '600',
  },
  postedDate: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
  },
  applyContainer: {
    padding: 24,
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
    fontSize: 18,
    fontWeight: '600',
  },
  appliedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingVertical: 16,
    gap: 8,
  },
  appliedText: {
    color: '#32CD32',
    fontSize: 18,
    fontWeight: '600',
  },
  backButtonText: {
    color: '#007AFF',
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
  modalApplyText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalApplyTextDisabled: {
    color: '#333',
  },
  modalBody: {
    flex: 1,
    padding: 16,
  },
  jobSummary: {
    color: '#ccc',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
  },
  inputSection: {
    marginBottom: 24,
  },
  inputLabel: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  textArea: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    color: 'white',
    fontSize: 16,
    minHeight: 120,
    borderWidth: 1,
    borderColor: '#333',
  },
});
