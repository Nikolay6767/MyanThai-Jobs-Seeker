#!/usr/bin/env python3
"""
Job Seeker Core Features Testing
Focused testing for the specific features mentioned in the review request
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

print(f"Testing Job Seeker Core Features at: {API_BASE}")

class JobSeekerCoreTester:
    def __init__(self):
        self.session = requests.Session()
        # Use existing test tokens from setup
        self.job_seeker_token = "test-job-seeker-token-123"
        self.employer_token = "test-employer-token-456"
        self.test_job_id = None
        self.test_results = []
        
    def log_test(self, name, success, details="", error=None):
        """Log test result"""
        result = {
            "test": name,
            "success": success,
            "details": details,
            "error": str(error) if error else None
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {name}: {details}")
        if error:
            print(f"   Error: {error}")
    
    def test_job_search_filtering_comprehensive(self):
        """Test Job Search & Filtering API with comprehensive scenarios"""
        print("\n=== Job Search & Filtering API Tests ===")
        
        # Test 1: Basic job search
        try:
            response = self.session.get(f"{API_BASE}/jobs")
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Basic", True, f"Retrieved {len(jobs)} jobs")
                if jobs:
                    self.test_job_id = jobs[0]['id']
            else:
                self.log_test("Job Search - Basic", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Basic", False, error=e)
        
        # Test 2: Search with text query
        try:
            response = self.session.get(f"{API_BASE}/jobs", params={"search": "software"})
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Text Query", True, f"Found {len(jobs)} software jobs")
            else:
                self.log_test("Job Search - Text Query", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Text Query", False, error=e)
        
        # Test 3: Location filter
        try:
            response = self.session.get(f"{API_BASE}/jobs", params={"location": "Yangon"})
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Location Filter", True, f"Found {len(jobs)} jobs in Yangon")
            else:
                self.log_test("Job Search - Location Filter", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Location Filter", False, error=e)
        
        # Test 4: Job type filter
        try:
            response = self.session.get(f"{API_BASE}/jobs", params={"job_type": "full_time"})
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Job Type Filter", True, f"Found {len(jobs)} full-time jobs")
            else:
                self.log_test("Job Search - Job Type Filter", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Job Type Filter", False, error=e)
        
        # Test 5: Industry filter
        try:
            response = self.session.get(f"{API_BASE}/jobs", params={"industry": "technology"})
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Industry Filter", True, f"Found {len(jobs)} technology jobs")
            else:
                self.log_test("Job Search - Industry Filter", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Industry Filter", False, error=e)
        
        # Test 6: Combined filters
        try:
            params = {
                "search": "developer",
                "location": "Yangon",
                "job_type": "full_time",
                "industry": "technology"
            }
            response = self.session.get(f"{API_BASE}/jobs", params=params)
            if response.status_code == 200:
                jobs = response.json()
                self.log_test("Job Search - Combined Filters", True, f"Found {len(jobs)} jobs with all filters")
            else:
                self.log_test("Job Search - Combined Filters", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Job Search - Combined Filters", False, error=e)
    
    def test_job_details_api(self):
        """Test Job Details API"""
        print("\n=== Job Details API Tests ===")
        
        if not self.test_job_id:
            # Get a job ID first
            try:
                response = self.session.get(f"{API_BASE}/jobs", params={"limit": 1})
                if response.status_code == 200:
                    jobs = response.json()
                    if jobs:
                        self.test_job_id = jobs[0]['id']
            except:
                pass
        
        if self.test_job_id:
            # Test valid job details
            try:
                response = self.session.get(f"{API_BASE}/jobs/{self.test_job_id}")
                if response.status_code == 200:
                    job = response.json()
                    required_fields = ['id', 'title', 'company', 'description', 'requirements', 'location', 'job_type', 'industry']
                    missing_fields = [field for field in required_fields if field not in job]
                    
                    if not missing_fields:
                        self.log_test("Job Details - Valid Job", True, f"Retrieved job: {job['title']}")
                    else:
                        self.log_test("Job Details - Valid Job", False, f"Missing fields: {missing_fields}")
                else:
                    self.log_test("Job Details - Valid Job", False, f"Status: {response.status_code}")
            except Exception as e:
                self.log_test("Job Details - Valid Job", False, error=e)
        
        # Test invalid job ID
        try:
            response = self.session.get(f"{API_BASE}/jobs/invalid_job_id_123")
            if response.status_code == 404:
                self.log_test("Job Details - Invalid ID", True, "Correctly returns 404 for invalid job ID")
            else:
                self.log_test("Job Details - Invalid ID", False, f"Expected 404, got {response.status_code}")
        except Exception as e:
            self.log_test("Job Details - Invalid ID", False, error=e)
    
    def test_job_application_api(self):
        """Test Job Application API"""
        print("\n=== Job Application API Tests ===")
        
        if not self.test_job_id:
            self.log_test("Job Application - No Job ID", False, "No job ID available for testing")
            return
        
        # Test application without authentication
        try:
            application_data = {
                "cover_letter": "I am excited to apply for this position. My experience in software development makes me a perfect fit.",
                "resume_content": "Thant Zin Oo\nSenior Software Engineer\n\nExperience:\n- 6 years in full-stack development\n- Expert in Python, JavaScript, React\n- Led multiple successful projects\n\nEducation:\n- Computer Science, University of Yangon\n- Graduated 2018",
                "resume_filename": "thant_zin_oo_resume.txt"
            }
            
            response = self.session.post(f"{API_BASE}/jobs/{self.test_job_id}/apply", json=application_data)
            if response.status_code == 401:
                self.log_test("Job Application - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("Job Application - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Job Application - No Auth", False, error=e)
        
        # Test application with authentication
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            response = self.session.post(f"{API_BASE}/jobs/{self.test_job_id}/apply", json=application_data, headers=headers)
            
            if response.status_code == 200:
                application = response.json()
                required_fields = ['id', 'job_id', 'applicant_id', 'status', 'applied_at']
                missing_fields = [field for field in required_fields if field not in application]
                
                if not missing_fields:
                    self.log_test("Job Application - With Auth", True, f"Application submitted: {application['id']}")
                else:
                    self.log_test("Job Application - With Auth", False, f"Missing fields: {missing_fields}")
            elif response.status_code == 400 and "Already applied" in response.text:
                self.log_test("Job Application - With Auth", True, "Correctly prevents duplicate applications")
            else:
                self.log_test("Job Application - With Auth", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_test("Job Application - With Auth", False, error=e)
    
    def test_applications_tracking_api(self):
        """Test Applications Tracking API"""
        print("\n=== Applications Tracking API Tests ===")
        
        # Test without authentication
        try:
            response = self.session.get(f"{API_BASE}/applications")
            if response.status_code == 401:
                self.log_test("Applications Tracking - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("Applications Tracking - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Applications Tracking - No Auth", False, error=e)
        
        # Test job seeker applications
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            response = self.session.get(f"{API_BASE}/applications", headers=headers)
            
            if response.status_code == 200:
                applications = response.json()
                self.log_test("Applications Tracking - Job Seeker", True, f"Retrieved {len(applications)} applications")
                
                # Validate application structure
                if applications:
                    app = applications[0]
                    required_fields = ['id', 'job_id', 'status', 'applied_at']
                    missing_fields = [field for field in required_fields if field not in app]
                    
                    if not missing_fields:
                        self.log_test("Applications Tracking - Data Structure", True, "Application data structure is valid")
                        
                        # Check if job details are included
                        if 'job' in app and 'title' in app['job']:
                            self.log_test("Applications Tracking - Job Details", True, "Job details included in response")
                        else:
                            self.log_test("Applications Tracking - Job Details", False, "Job details missing from response")
                    else:
                        self.log_test("Applications Tracking - Data Structure", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Applications Tracking - Job Seeker", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Applications Tracking - Job Seeker", False, error=e)
        
        # Test employer applications
        try:
            headers = {"Authorization": f"Bearer {self.employer_token}"}
            response = self.session.get(f"{API_BASE}/applications", headers=headers)
            
            if response.status_code == 200:
                applications = response.json()
                self.log_test("Applications Tracking - Employer", True, f"Retrieved {len(applications)} applications for employer")
                
                # Check if applicant details are included
                if applications:
                    app = applications[0]
                    if 'applicant' in app and 'name' in app['applicant']:
                        self.log_test("Applications Tracking - Applicant Details", True, "Applicant details included in employer view")
                    else:
                        self.log_test("Applications Tracking - Applicant Details", False, "Applicant details missing from employer view")
            else:
                self.log_test("Applications Tracking - Employer", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Applications Tracking - Employer", False, error=e)
    
    def test_resume_analysis_api(self):
        """Test Resume Analysis API"""
        print("\n=== Resume Analysis API Tests ===")
        
        # Test without authentication
        try:
            resume_data = {"content": "Test resume"}
            response = self.session.post(f"{API_BASE}/resume/analyze", json=resume_data)
            if response.status_code == 401:
                self.log_test("Resume Analysis - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("Resume Analysis - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Resume Analysis - No Auth", False, error=e)
        
        # Test with comprehensive resume data
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            resume_data = {
                "content": "Khin Maung Aye\nSenior Full-Stack Developer\n\nProfessional Summary:\nExperienced software developer with 7 years in web development, specializing in Python, JavaScript, and modern frameworks. Proven track record of leading development teams and delivering high-quality applications.\n\nTechnical Skills:\n- Programming Languages: Python, JavaScript, TypeScript, Java\n- Frontend: React, Vue.js, HTML5, CSS3, Tailwind CSS\n- Backend: FastAPI, Django, Node.js, Express\n- Databases: PostgreSQL, MongoDB, MySQL\n- Cloud: AWS, Docker, Kubernetes\n- Tools: Git, Jenkins, Jira\n\nWork Experience:\n\nSenior Developer - Myanmar Tech Solutions (2020-Present)\n- Led a team of 5 developers in building e-commerce platforms\n- Implemented microservices architecture reducing system downtime by 40%\n- Mentored junior developers and conducted code reviews\n- Technologies: Python, React, PostgreSQL, AWS\n\nSoftware Developer - Digital Myanmar (2018-2020)\n- Developed and maintained web applications for local businesses\n- Collaborated with cross-functional teams to deliver projects on time\n- Improved application performance by 30% through optimization\n- Technologies: JavaScript, Node.js, MongoDB\n\nEducation:\nBachelor of Computer Science\nUniversity of Computer Studies, Yangon\nGraduated: 2017\nGPA: 3.8/4.0\n\nCertifications:\n- AWS Certified Solutions Architect\n- MongoDB Certified Developer\n- Scrum Master Certification\n\nLanguages:\n- Myanmar (Native)\n- English (Fluent)\n- Thai (Conversational)",
                "personal_info": {
                    "name": "Khin Maung Aye",
                    "title": "Senior Full-Stack Developer",
                    "email": "khin.maung.aye@email.com",
                    "phone": "+95-9-987654321",
                    "location": "Yangon, Myanmar"
                },
                "work_experience": [
                    {
                        "company": "Myanmar Tech Solutions",
                        "position": "Senior Developer",
                        "duration": "2020-Present",
                        "description": "Led development team, built e-commerce platforms, implemented microservices"
                    },
                    {
                        "company": "Digital Myanmar",
                        "position": "Software Developer",
                        "duration": "2018-2020",
                        "description": "Developed web applications, improved performance by 30%"
                    }
                ],
                "education": [
                    {
                        "institution": "University of Computer Studies, Yangon",
                        "degree": "Bachelor of Computer Science",
                        "year": "2017",
                        "gpa": "3.8/4.0"
                    }
                ],
                "skills": [
                    "Python", "JavaScript", "TypeScript", "React", "Vue.js", 
                    "FastAPI", "Django", "Node.js", "PostgreSQL", "MongoDB", 
                    "AWS", "Docker", "Kubernetes"
                ]
            }
            
            response = self.session.post(f"{API_BASE}/resume/analyze", json=resume_data, headers=headers)
            
            if response.status_code == 200:
                analysis = response.json()
                required_fields = ['analysis', 'suggestions', 'score']
                missing_fields = [field for field in required_fields if field not in analysis]
                
                if not missing_fields:
                    score = analysis.get('score', 0)
                    suggestions_count = len(analysis.get('suggestions', []))
                    analysis_text = analysis.get('analysis', '')
                    
                    self.log_test("Resume Analysis - Success", True, f"Analysis completed - Score: {score}/100, Suggestions: {suggestions_count}")
                    
                    # Validate score range
                    if 0 <= score <= 100:
                        self.log_test("Resume Analysis - Score Range", True, f"Score {score} is within valid range")
                    else:
                        self.log_test("Resume Analysis - Score Range", False, f"Score {score} is outside valid range (0-100)")
                    
                    # Validate suggestions
                    if suggestions_count > 0:
                        self.log_test("Resume Analysis - Suggestions", True, f"Provided {suggestions_count} improvement suggestions")
                    else:
                        self.log_test("Resume Analysis - Suggestions", False, "No suggestions provided")
                    
                    # Validate analysis content
                    if len(analysis_text) > 50:
                        self.log_test("Resume Analysis - Content Quality", True, "Detailed analysis provided")
                    else:
                        self.log_test("Resume Analysis - Content Quality", False, "Analysis content too brief")
                        
                else:
                    self.log_test("Resume Analysis - Success", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Resume Analysis - Success", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_test("Resume Analysis - Success", False, error=e)
        
        # Test with empty resume
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            empty_resume = {"content": ""}
            response = self.session.post(f"{API_BASE}/resume/analyze", json=empty_resume, headers=headers)
            
            if response.status_code in [400, 422]:
                self.log_test("Resume Analysis - Empty Content", True, "Correctly handles empty resume content")
            elif response.status_code == 200:
                # If it processes empty content, check if it provides appropriate feedback
                analysis = response.json()
                if analysis.get('score', 100) < 50:  # Should give low score for empty content
                    self.log_test("Resume Analysis - Empty Content", True, "Correctly gives low score for empty content")
                else:
                    self.log_test("Resume Analysis - Empty Content", False, "Should give low score for empty content")
            else:
                self.log_test("Resume Analysis - Empty Content", False, f"Unexpected status: {response.status_code}")
        except Exception as e:
            self.log_test("Resume Analysis - Empty Content", False, error=e)
    
    def test_user_profile_api(self):
        """Test User Profile API"""
        print("\n=== User Profile API Tests ===")
        
        # Test GET profile without authentication
        try:
            response = self.session.get(f"{API_BASE}/users/profile")
            if response.status_code == 401:
                self.log_test("User Profile GET - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("User Profile GET - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("User Profile GET - No Auth", False, error=e)
        
        # Test GET profile with job seeker authentication
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            response = self.session.get(f"{API_BASE}/users/profile", headers=headers)
            
            if response.status_code == 200:
                profile = response.json()
                required_fields = ['id', 'email', 'name', 'userType']
                missing_fields = [field for field in required_fields if field not in profile]
                
                if not missing_fields:
                    user_type = profile.get('userType')
                    name = profile.get('name')
                    self.log_test("User Profile GET - Job Seeker", True, f"Retrieved profile: {name} ({user_type})")
                    
                    # Validate user type
                    if user_type == 'job_seeker':
                        self.log_test("User Profile - User Type", True, "Correct user type returned")
                    else:
                        self.log_test("User Profile - User Type", False, f"Expected 'job_seeker', got '{user_type}'")
                else:
                    self.log_test("User Profile GET - Job Seeker", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("User Profile GET - Job Seeker", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("User Profile GET - Job Seeker", False, error=e)
        
        # Test GET profile with employer authentication
        try:
            headers = {"Authorization": f"Bearer {self.employer_token}"}
            response = self.session.get(f"{API_BASE}/users/profile", headers=headers)
            
            if response.status_code == 200:
                profile = response.json()
                user_type = profile.get('userType')
                name = profile.get('name')
                self.log_test("User Profile GET - Employer", True, f"Retrieved profile: {name} ({user_type})")
                
                # Validate user type
                if user_type == 'employer':
                    self.log_test("User Profile - Employer Type", True, "Correct employer type returned")
                else:
                    self.log_test("User Profile - Employer Type", False, f"Expected 'employer', got '{user_type}'")
            else:
                self.log_test("User Profile GET - Employer", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("User Profile GET - Employer", False, error=e)
    
    def test_resume_crud_operations(self):
        """Test Resume CRUD operations"""
        print("\n=== Resume CRUD Operations Tests ===")
        
        # Test GET resume without authentication
        try:
            response = self.session.get(f"{API_BASE}/resume")
            if response.status_code == 401:
                self.log_test("Resume GET - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("Resume GET - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Resume GET - No Auth", False, error=e)
        
        # Test POST resume without authentication
        try:
            resume_data = {"content": "test", "filename": "test.txt"}
            response = self.session.post(f"{API_BASE}/resume", json=resume_data)
            if response.status_code == 401:
                self.log_test("Resume POST - No Auth", True, "Correctly requires authentication")
            else:
                self.log_test("Resume POST - No Auth", False, f"Expected 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Resume POST - No Auth", False, error=e)
        
        # Test POST resume with authentication
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            resume_data = {
                "content": base64.b64encode("Sample resume content for testing".encode()).decode(),
                "filename": "test_resume.pdf",
                "personal_info": {
                    "name": "Test User",
                    "email": "test@example.com",
                    "phone": "+95-9-123456789"
                },
                "skills": ["Python", "JavaScript", "React", "FastAPI"],
                "work_experience": [
                    {
                        "company": "Test Company",
                        "position": "Developer",
                        "duration": "2020-2023",
                        "description": "Developed web applications"
                    }
                ],
                "education": [
                    {
                        "institution": "Test University",
                        "degree": "Computer Science",
                        "year": "2020"
                    }
                ]
            }
            
            response = self.session.post(f"{API_BASE}/resume", json=resume_data, headers=headers)
            
            if response.status_code == 200:
                result = response.json()
                if 'id' in result and 'message' in result:
                    self.log_test("Resume POST - Success", True, f"Resume saved: {result['message']}")
                else:
                    self.log_test("Resume POST - Success", False, "Missing id or message in response")
            else:
                self.log_test("Resume POST - Success", False, f"Status: {response.status_code}, Response: {response.text}")
        except Exception as e:
            self.log_test("Resume POST - Success", False, error=e)
        
        # Test GET resume with authentication
        try:
            headers = {"Authorization": f"Bearer {self.job_seeker_token}"}
            response = self.session.get(f"{API_BASE}/resume", headers=headers)
            
            if response.status_code == 200:
                resume = response.json()
                required_fields = ['id', 'user_id', 'filename']
                missing_fields = [field for field in required_fields if field not in resume]
                
                if not missing_fields:
                    filename = resume.get('filename', 'Unknown')
                    self.log_test("Resume GET - Success", True, f"Retrieved resume: {filename}")
                else:
                    self.log_test("Resume GET - Success", False, f"Missing fields: {missing_fields}")
            elif response.status_code == 404:
                self.log_test("Resume GET - Not Found", True, "Correctly returns 404 when no resume exists")
            else:
                self.log_test("Resume GET - Success", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_test("Resume GET - Success", False, error=e)
    
    def run_all_tests(self):
        """Run all Job Seeker Core Features tests"""
        print("=" * 70)
        print("JOB SEEKER CORE FEATURES TESTING")
        print("=" * 70)
        print(f"Backend URL: {API_BASE}")
        print(f"Test Started: {datetime.now().isoformat()}")
        print()
        
        # Run focused tests
        self.test_job_search_filtering_comprehensive()
        self.test_job_details_api()
        self.test_job_application_api()
        self.test_applications_tracking_api()
        self.test_resume_analysis_api()
        self.test_user_profile_api()
        self.test_resume_crud_operations()
        
        # Summary
        print("\n" + "=" * 70)
        print("JOB SEEKER CORE FEATURES TEST SUMMARY")
        print("=" * 70)
        
        total_tests = len(self.test_results)
        passed_tests = len([r for r in self.test_results if r['success']])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        # Group results by category
        categories = {}
        for result in self.test_results:
            category = result['test'].split(' - ')[0]
            if category not in categories:
                categories[category] = {'passed': 0, 'failed': 0, 'tests': []}
            
            categories[category]['tests'].append(result)
            if result['success']:
                categories[category]['passed'] += 1
            else:
                categories[category]['failed'] += 1
        
        print("\nResults by Category:")
        for category, data in categories.items():
            total = data['passed'] + data['failed']
            success_rate = (data['passed'] / total) * 100 if total > 0 else 0
            print(f"  {category}: {data['passed']}/{total} ({success_rate:.1f}%)")
        
        if failed_tests > 0:
            print("\nFAILED TESTS:")
            for result in self.test_results:
                if not result['success']:
                    print(f"❌ {result['test']}: {result['details']}")
                    if result['error']:
                        print(f"   Error: {result['error']}")
        
        print(f"\nTest Completed: {datetime.now().isoformat()}")
        return self.test_results

if __name__ == "__main__":
    tester = JobSeekerCoreTester()
    results = tester.run_all_tests()