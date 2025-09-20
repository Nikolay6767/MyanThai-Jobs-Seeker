#!/usr/bin/env python3
"""
Backend API Testing for MyanThai Jobs Seeker
Tests all core API endpoints including authentication, jobs, applications, and resume features.
"""

import requests
import json
import base64
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/frontend/.env')

# Get backend URL from environment
BACKEND_URL = os.getenv('EXPO_PUBLIC_BACKEND_URL', 'http://localhost:8001')
API_BASE = f"{BACKEND_URL}/api"

print(f"Testing backend at: {API_BASE}")

class BackendTester:
    def __init__(self):
        self.session = requests.Session()
        # Use the test tokens created by setup_test_data.py
        self.job_seeker_token = "test-job-seeker-token-123"
        self.employer_token = "test-employer-token-456"
        self.test_job_id = None
        self.test_application_id = None
        
    def test_root_endpoint(self):
        """Test GET /api/ (root endpoint)"""
        print("\n=== Testing Root Endpoint ===")
        try:
            response = self.session.get(f"{API_BASE}/")
            print(f"Status: {response.status_code}")
            if response.status_code == 200:
                print(f"Response: {response.json()}")
                return True
            else:
                print(f"Error: {response.text}")
                return False
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_user_type_selection(self):
        """Test POST /api/auth/user-type with mock session"""
        print("\n=== Testing User Type Selection ===")
        
        # Test job seeker registration
        print("Testing job seeker registration...")
        try:
            headers = {
                "X-Session-ID": "mock-session-job-seeker-123",
                "Content-Type": "application/json"
            }
            data = {"user_type": "job_seeker"}
            
            response = self.session.post(
                f"{API_BASE}/auth/user-type",
                json=data,
                headers=headers
            )
            
            print(f"Job Seeker Registration - Status: {response.status_code}")
            if response.status_code == 200:
                result = response.json()
                print(f"Response: {result}")
                # Extract session token if available
                if 'session_token' in result:
                    self.job_seeker_token = result['session_token']
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_employer_registration(self):
        """Test employer registration"""
        print("\nTesting employer registration...")
        try:
            headers = {
                "X-Session-ID": "mock-session-employer-456",
                "Content-Type": "application/json"
            }
            data = {"user_type": "employer"}
            
            response = self.session.post(
                f"{API_BASE}/auth/user-type",
                json=data,
                headers=headers
            )
            
            print(f"Employer Registration - Status: {response.status_code}")
            if response.status_code == 200:
                result = response.json()
                print(f"Response: {result}")
                if 'session_token' in result:
                    self.employer_token = result['session_token']
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_job_listings(self):
        """Test GET /api/jobs (public job listings)"""
        print("\n=== Testing Job Listings ===")
        try:
            # Test without filters
            response = self.session.get(f"{API_BASE}/jobs")
            print(f"Job Listings - Status: {response.status_code}")
            
            if response.status_code == 200:
                jobs = response.json()
                print(f"Found {len(jobs)} jobs")
                if jobs:
                    print(f"Sample job: {jobs[0]}")
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_job_listings_with_filters(self):
        """Test job listings with search filters"""
        print("\nTesting job listings with filters...")
        try:
            params = {
                "search": "developer",
                "country": "thailand",
                "job_type": "full_time",
                "limit": 10
            }
            
            response = self.session.get(f"{API_BASE}/jobs", params=params)
            print(f"Filtered Job Listings - Status: {response.status_code}")
            
            if response.status_code == 200:
                jobs = response.json()
                print(f"Found {len(jobs)} filtered jobs")
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_job_creation(self):
        """Test POST /api/jobs (job creation for employers)"""
        print("\n=== Testing Job Creation ===")
        
        if not self.employer_token:
            print("No employer token available, skipping job creation test")
            return False
            
        try:
            headers = {
                "Authorization": f"Bearer {self.employer_token}",
                "Content-Type": "application/json"
            }
            
            job_data = {
                "title": "Senior Software Developer",
                "company": "Tech Solutions Myanmar",
                "description": "We are looking for an experienced software developer to join our growing team in Yangon.",
                "requirements": "5+ years experience in Python/JavaScript, Bachelor's degree in Computer Science",
                "salary_min": 800000,
                "salary_max": 1200000,
                "location": "Yangon",
                "country": "myanmar",
                "job_type": "full_time",
                "industry": "technology",
                "deadline": (datetime.now() + timedelta(days=30)).isoformat()
            }
            
            response = self.session.post(
                f"{API_BASE}/jobs",
                json=job_data,
                headers=headers
            )
            
            print(f"Job Creation - Status: {response.status_code}")
            if response.status_code == 200:
                job = response.json()
                print(f"Created job: {job.get('title')} (ID: {job.get('id')})")
                self.test_job_id = job.get('id')
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_employer_jobs(self):
        """Test GET /api/employer/jobs"""
        print("\n=== Testing Employer Jobs ===")
        
        if not self.employer_token:
            print("No employer token available, skipping employer jobs test")
            return False
            
        try:
            headers = {
                "Authorization": f"Bearer {self.employer_token}"
            }
            
            response = self.session.get(
                f"{API_BASE}/employer/jobs",
                headers=headers
            )
            
            print(f"Employer Jobs - Status: {response.status_code}")
            if response.status_code == 200:
                jobs = response.json()
                print(f"Employer has {len(jobs)} jobs")
                if jobs:
                    print(f"Sample job: {jobs[0].get('title')}")
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_job_application(self):
        """Test POST /api/jobs/{job_id}/apply"""
        print("\n=== Testing Job Application ===")
        
        if not self.job_seeker_token:
            print("No job seeker token available, skipping job application test")
            return False
            
        if not self.test_job_id:
            print("No test job ID available, skipping job application test")
            return False
            
        try:
            headers = {
                "Authorization": f"Bearer {self.job_seeker_token}",
                "Content-Type": "application/json"
            }
            
            # Create sample resume content (base64 encoded)
            resume_text = "John Doe\nSoftware Developer\n5 years experience in Python and JavaScript"
            resume_base64 = base64.b64encode(resume_text.encode()).decode()
            
            application_data = {
                "cover_letter": "I am very interested in this position and believe my skills align well with your requirements.",
                "resume_content": resume_base64,
                "resume_filename": "john_doe_resume.txt"
            }
            
            response = self.session.post(
                f"{API_BASE}/jobs/{self.test_job_id}/apply",
                json=application_data,
                headers=headers
            )
            
            print(f"Job Application - Status: {response.status_code}")
            if response.status_code == 200:
                application = response.json()
                print(f"Application submitted: {application.get('id')}")
                self.test_application_id = application.get('id')
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_get_applications(self):
        """Test GET /api/applications"""
        print("\n=== Testing Get Applications ===")
        
        # Test for job seeker
        if self.job_seeker_token:
            print("Testing job seeker applications...")
            try:
                headers = {
                    "Authorization": f"Bearer {self.job_seeker_token}"
                }
                
                response = self.session.get(
                    f"{API_BASE}/applications",
                    headers=headers
                )
                
                print(f"Job Seeker Applications - Status: {response.status_code}")
                if response.status_code == 200:
                    applications = response.json()
                    print(f"Job seeker has {len(applications)} applications")
                    if applications:
                        print(f"Sample application: {applications[0].get('id')}")
                else:
                    print(f"Error: {response.text}")
                    
            except Exception as e:
                print(f"Exception: {e}")
        
        # Test for employer
        if self.employer_token:
            print("Testing employer applications...")
            try:
                headers = {
                    "Authorization": f"Bearer {self.employer_token}"
                }
                
                response = self.session.get(
                    f"{API_BASE}/applications",
                    headers=headers
                )
                
                print(f"Employer Applications - Status: {response.status_code}")
                if response.status_code == 200:
                    applications = response.json()
                    print(f"Employer received {len(applications)} applications")
                    if applications:
                        print(f"Sample application: {applications[0].get('id')}")
                    return True
                else:
                    print(f"Error: {response.text}")
                    return False
                    
            except Exception as e:
                print(f"Exception: {e}")
                return False
        
        return True
    
    def test_resume_analysis(self):
        """Test POST /api/resume/analyze"""
        print("\n=== Testing Resume Analysis ===")
        
        if not self.job_seeker_token:
            print("No job seeker token available, skipping resume analysis test")
            return False
            
        try:
            headers = {
                "Authorization": f"Bearer {self.job_seeker_token}",
                "Content-Type": "application/json"
            }
            
            resume_data = {
                "content": "John Doe - Software Developer with 5 years experience",
                "personal_info": {
                    "name": "John Doe",
                    "email": "john.doe@email.com",
                    "phone": "+95-9-123456789"
                },
                "work_experience": [
                    {
                        "company": "Tech Company",
                        "position": "Software Developer",
                        "duration": "2019-2024",
                        "description": "Developed web applications using Python and JavaScript"
                    }
                ],
                "education": [
                    {
                        "institution": "University of Computer Studies",
                        "degree": "Bachelor of Computer Science",
                        "year": "2019"
                    }
                ],
                "skills": ["Python", "JavaScript", "React", "FastAPI", "MongoDB"]
            }
            
            response = self.session.post(
                f"{API_BASE}/resume/analyze",
                json=resume_data,
                headers=headers
            )
            
            print(f"Resume Analysis - Status: {response.status_code}")
            if response.status_code == 200:
                analysis = response.json()
                print(f"Analysis score: {analysis.get('score', 'N/A')}")
                print(f"Analysis: {analysis.get('analysis', 'N/A')[:100]}...")
                return True
            else:
                print(f"Error: {response.text}")
                return False
                
        except Exception as e:
            print(f"Exception: {e}")
            return False
    
    def test_user_profile(self):
        """Test GET /api/users/profile"""
        print("\n=== Testing User Profile ===")
        
        # Test job seeker profile
        if self.job_seeker_token:
            print("Testing job seeker profile...")
            try:
                headers = {
                    "Authorization": f"Bearer {self.job_seeker_token}"
                }
                
                response = self.session.get(
                    f"{API_BASE}/users/profile",
                    headers=headers
                )
                
                print(f"Job Seeker Profile - Status: {response.status_code}")
                if response.status_code == 200:
                    profile = response.json()
                    print(f"Profile: {profile.get('name')} ({profile.get('userType')})")
                else:
                    print(f"Error: {response.text}")
                    
            except Exception as e:
                print(f"Exception: {e}")
        
        # Test employer profile
        if self.employer_token:
            print("Testing employer profile...")
            try:
                headers = {
                    "Authorization": f"Bearer {self.employer_token}"
                }
                
                response = self.session.get(
                    f"{API_BASE}/users/profile",
                    headers=headers
                )
                
                print(f"Employer Profile - Status: {response.status_code}")
                if response.status_code == 200:
                    profile = response.json()
                    print(f"Profile: {profile.get('name')} ({profile.get('userType')})")
                    return True
                else:
                    print(f"Error: {response.text}")
                    return False
                    
            except Exception as e:
                print(f"Exception: {e}")
                return False
        
        return True
    
    def test_unauthorized_access(self):
        """Test unauthorized access to protected endpoints"""
        print("\n=== Testing Unauthorized Access ===")
        
        protected_endpoints = [
            ("GET", "/users/profile"),
            ("POST", "/jobs"),
            ("GET", "/employer/jobs"),
            ("GET", "/applications"),
            ("POST", "/resume/analyze")
        ]
        
        all_passed = True
        
        for method, endpoint in protected_endpoints:
            try:
                if method == "GET":
                    response = self.session.get(f"{API_BASE}{endpoint}")
                elif method == "POST":
                    response = self.session.post(f"{API_BASE}{endpoint}", json={})
                
                print(f"{method} {endpoint} - Status: {response.status_code}")
                
                if response.status_code != 401:
                    print(f"WARNING: Expected 401 but got {response.status_code}")
                    all_passed = False
                    
            except Exception as e:
                print(f"Exception testing {method} {endpoint}: {e}")
                all_passed = False
        
        return all_passed
    
    def run_all_tests(self):
        """Run all backend tests"""
        print("=" * 60)
        print("STARTING BACKEND API TESTS")
        print("=" * 60)
        
        test_results = {}
        
        # Basic connectivity
        test_results['root_endpoint'] = self.test_root_endpoint()
        
        # Authentication flow
        test_results['job_seeker_registration'] = self.test_user_type_selection()
        test_results['employer_registration'] = self.test_employer_registration()
        
        # Job operations
        test_results['job_listings'] = self.test_job_listings()
        test_results['job_listings_filtered'] = self.test_job_listings_with_filters()
        test_results['job_creation'] = self.test_job_creation()
        test_results['employer_jobs'] = self.test_employer_jobs()
        
        # Application system
        test_results['job_application'] = self.test_job_application()
        test_results['get_applications'] = self.test_get_applications()
        
        # Resume features
        test_results['resume_analysis'] = self.test_resume_analysis()
        
        # User profile
        test_results['user_profile'] = self.test_user_profile()
        
        # Security
        test_results['unauthorized_access'] = self.test_unauthorized_access()
        
        # Summary
        print("\n" + "=" * 60)
        print("TEST RESULTS SUMMARY")
        print("=" * 60)
        
        passed = 0
        failed = 0
        
        for test_name, result in test_results.items():
            status = "✅ PASS" if result else "❌ FAIL"
            print(f"{test_name}: {status}")
            if result:
                passed += 1
            else:
                failed += 1
        
        print(f"\nTotal: {passed + failed} tests")
        print(f"Passed: {passed}")
        print(f"Failed: {failed}")
        
        return test_results

if __name__ == "__main__":
    tester = BackendTester()
    results = tester.run_all_tests()