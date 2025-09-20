import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface ResumeAnalysis {
  score: number;
  strengths: string[];
  suggestions: string[];
  keywords: string[];
  overall_feedback: string;
}

interface Resume {
  id?: string;
  content: string;
  filename?: string;
  upload_date?: string;
  analysis?: ResumeAnalysis;
}

export default function ResumeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  
  const [resume, setResume] = useState<Resume | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showTextModal, setShowTextModal] = useState(false);
  const [resumeText, setResumeText] = useState('');

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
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

      const response = await fetch(`${BACKEND_URL}/api/users/profile`, { headers });
      if (response.ok) {
        const userData = await response.json();
        if (userData.resume_text) {
          setResume({
            content: userData.resume_text,
            analysis: userData.resume_analysis
          });
        }
      } else if (response.status === 401) {
        await AsyncStorage.multiRemove(['session_token', 'user_data']);
        router.replace('/');
      }
    } catch (error) {
      console.error('Profile fetch error:', error);
      Alert.alert(t('error'), 'Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentPick = async () => {
    try {
      setUploading(true);
      
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets[0]) {
        const file = result.assets[0];
        
        // For now, we'll ask the user to copy/paste the text content
        // In a production app, you'd implement proper file parsing
        Alert.alert(
          'Resume Upload',
          'Please copy and paste your resume content in text format for the best analysis results.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Enter Text', onPress: () => setShowTextModal(true) }
          ]
        );
      }
    } catch (error) {
      console.error('Document picker error:', error);
      Alert.alert('Error', 'Failed to pick document');
    } finally {
      setUploading(false);
    }
  };

  const handleTextResume = () => {
    setResumeText(resume?.content || '');
    setShowTextModal(true);
  };

  const saveResumeText = async () => {
    if (!resumeText.trim()) {
      Alert.alert('Error', 'Please enter your resume content');
      return;
    }

    try {
      setUploading(true);
      const sessionToken = await AsyncStorage.getItem('session_token');
      
      const response = await fetch(`${BACKEND_URL}/api/users/profile`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          resume_text: resumeText.trim()
        })
      });

      if (response.ok) {
        setResume({
          content: resumeText.trim(),
          upload_date: new Date().toISOString()
        });
        setShowTextModal(false);
        Alert.alert('Success', 'Resume saved successfully!');
      } else {
        Alert.alert('Error', 'Failed to save resume');
      }
    } catch (error) {
      console.error('Resume save error:', error);
      Alert.alert('Error', 'Failed to save resume');
    } finally {
      setUploading(false);
    }
  };

  const analyzeResume = async () => {
    if (!resume?.content) {
      Alert.alert('Error', 'Please add your resume content first');
      return;
    }

    try {
      setAnalyzing(true);
      const sessionToken = await AsyncStorage.getItem('session_token');
      
      const response = await fetch(`${BACKEND_URL}/api/resume/analyze`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          resume_text: resume.content
        })
      });

      if (response.ok) {
        const analysisData = await response.json();
        setResume(prev => ({
          ...prev!,
          analysis: analysisData
        }));
        
        // Update user profile with analysis
        await fetch(`${BACKEND_URL}/api/users/profile`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${sessionToken}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            resume_analysis: analysisData
          })
        });
      } else {
        Alert.alert('Error', 'Failed to analyze resume');
      }
    } catch (error) {
      console.error('Resume analysis error:', error);
      Alert.alert('Error', 'Failed to analyze resume');
    } finally {
      setAnalyzing(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#00FF00';
    if (score >= 60) return '#32CD32';
    if (score >= 40) return '#FFA500';
    return '#FF4444';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Good';
    if (score >= 40) return 'Fair';
    return 'Needs Improvement';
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
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Resume Manager</Text>
          <View style={styles.placeholder} />
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {/* Resume Status */}
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <Ionicons 
                name={resume ? "document-text" : "document-outline"} 
                size={32} 
                color={resume ? "#007AFF" : "#666"} 
              />
              <View style={styles.statusText}>
                <Text style={styles.statusTitle}>
                  {resume ? 'Resume Added' : 'No Resume'}
                </Text>
                <Text style={styles.statusSubtitle}>
                  {resume ? 'Ready for analysis and job applications' : 'Add your resume to get started'}
                </Text>
              </View>
            </View>
            
            {resume?.upload_date && (
              <Text style={styles.uploadDate}>
                Last updated: {new Date(resume.upload_date).toLocaleDateString()}
              </Text>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity 
              style={styles.actionButton} 
              onPress={handleDocumentPick}
              disabled={uploading}
            >
              <Ionicons name="cloud-upload" size={24} color="white" />
              <Text style={styles.actionButtonText}>
                {uploading ? 'Uploading...' : 'Upload Document'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.actionButton} 
              onPress={handleTextResume}
            >
              <Ionicons name="create" size={24} color="white" />
              <Text style={styles.actionButtonText}>
                {resume ? 'Edit Text' : 'Enter Text'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* AI Analysis Section */}
          {resume && (
            <View style={styles.analysisContainer}>
              <View style={styles.analysisHeader}>
                <Text style={styles.analysisTitle}>AI Resume Analysis</Text>
                <TouchableOpacity 
                  style={styles.analyzeButton} 
                  onPress={analyzeResume}
                  disabled={analyzing}
                >
                  {analyzing ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <>
                      <Ionicons name="analytics" size={20} color="white" />
                      <Text style={styles.analyzeButtonText}>
                        {resume.analysis ? 'Re-analyze' : 'Analyze'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>

              {resume.analysis && (
                <View style={styles.analysisResults}>
                  {/* Score */}
                  <View style={styles.scoreContainer}>
                    <View style={styles.scoreCircle}>
                      <Text style={[styles.scoreNumber, { color: getScoreColor(resume.analysis.score) }]}>
                        {resume.analysis.score}
                      </Text>
                      <Text style={styles.scoreMax}>/100</Text>
                    </View>
                    <View style={styles.scoreInfo}>
                      <Text style={styles.scoreLabel}>Resume Score</Text>
                      <Text style={[styles.scoreStatus, { color: getScoreColor(resume.analysis.score) }]}>
                        {getScoreLabel(resume.analysis.score)}
                      </Text>
                    </View>
                  </View>

                  {/* Overall Feedback */}
                  <View style={styles.feedbackSection}>
                    <Text style={styles.sectionTitle}>Overall Feedback</Text>
                    <Text style={styles.feedbackText}>{resume.analysis.overall_feedback}</Text>
                  </View>

                  {/* Strengths */}
                  {resume.analysis.strengths.length > 0 && (
                    <View style={styles.feedbackSection}>
                      <Text style={styles.sectionTitle}>
                        <Ionicons name="checkmark-circle" size={16} color="#32CD32" /> Strengths
                      </Text>
                      {resume.analysis.strengths.map((strength, index) => (
                        <View key={index} style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>{strength}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Suggestions */}
                  {resume.analysis.suggestions.length > 0 && (
                    <View style={styles.feedbackSection}>
                      <Text style={styles.sectionTitle}>
                        <Ionicons name="bulb" size={16} color="#FFA500" /> Suggestions for Improvement
                      </Text>
                      {resume.analysis.suggestions.map((suggestion, index) => (
                        <View key={index} style={styles.bulletPoint}>
                          <Text style={styles.bullet}>•</Text>
                          <Text style={styles.bulletText}>{suggestion}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Keywords */}
                  {resume.analysis.keywords.length > 0 && (
                    <View style={styles.feedbackSection}>
                      <Text style={styles.sectionTitle}>
                        <Ionicons name="pricetags" size={16} color="#007AFF" /> Key Skills Detected
                      </Text>
                      <View style={styles.keywordsContainer}>
                        {resume.analysis.keywords.map((keyword, index) => (
                          <View key={index} style={styles.keywordTag}>
                            <Text style={styles.keywordText}>{keyword}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}

          {/* Resume Preview */}
          {resume && (
            <View style={styles.previewContainer}>
              <Text style={styles.previewTitle}>Resume Content Preview</Text>
              <View style={styles.previewBox}>
                <Text style={styles.previewText} numberOfLines={10}>
                  {resume.content}
                </Text>
                <TouchableOpacity 
                  style={styles.expandButton}
                  onPress={handleTextResume}
                >
                  <Text style={styles.expandButtonText}>View Full Content</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Text Resume Modal */}
        <Modal
          visible={showTextModal}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setShowTextModal(false)}
        >
          <SafeAreaView style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowTextModal(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Resume Content</Text>
              <TouchableOpacity onPress={saveResumeText} disabled={uploading}>
                {uploading ? (
                  <ActivityIndicator size="small" color="#007AFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <TextInput
                style={styles.textArea}
                placeholder="Paste or type your resume content here..."
                placeholderTextColor="#666"
                multiline
                value={resumeText}
                onChangeText={setResumeText}
                textAlignVertical="top"
              />
            </View>
          </SafeAreaView>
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
  placeholder: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  statusCard: {
    margin: 16,
    padding: 20,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusText: {
    marginLeft: 16,
    flex: 1,
  },
  statusTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  statusSubtitle: {
    color: '#ccc',
    fontSize: 14,
    marginTop: 4,
  },
  uploadDate: {
    color: '#666',
    fontSize: 12,
    textAlign: 'center',
  },
  actionsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  analysisContainer: {
    margin: 16,
    padding: 20,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  analysisHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  analysisTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  analyzeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  analyzeButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  analysisResults: {
    gap: 20,
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f0f0f',
    padding: 20,
    borderRadius: 12,
  },
  scoreCircle: {
    alignItems: 'center',
    marginRight: 20,
  },
  scoreNumber: {
    fontSize: 32,
    fontWeight: 'bold',
  },
  scoreMax: {
    color: '#666',
    fontSize: 14,
  },
  scoreInfo: {
    flex: 1,
  },
  scoreLabel: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  scoreStatus: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 4,
  },
  feedbackSection: {
    marginBottom: 16,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  feedbackText: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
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
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  keywordsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  keywordTag: {
    backgroundColor: '#001a33',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  keywordText: {
    color: '#007AFF',
    fontSize: 12,
    fontWeight: '500',
  },
  previewContainer: {
    margin: 16,
    marginBottom: 32,
  },
  previewTitle: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  previewBox: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  previewText: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  expandButton: {
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#007AFF',
    borderRadius: 20,
  },
  expandButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#0a0a0a',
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
  modalSaveText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  modalBody: {
    flex: 1,
    padding: 16,
  },
  textArea: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    color: 'white',
    fontSize: 16,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#333',
  },
});
