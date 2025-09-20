#!/usr/bin/env python3
"""
Setup test data for backend testing
Creates test users, jobs, and applications in MongoDB
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv('/app/backend/.env')

async def setup_test_data():
    # Connect to MongoDB
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("Setting up test data...")
    
    # Clear existing test data
    await db.users.delete_many({"email": {"$regex": "test.*@example.com"}})
    await db.jobs.delete_many({"company": {"$regex": "Test.*"}})
    await db.applications.delete_many({})
    await db.user_sessions.delete_many({"session_token": {"$regex": "test-.*"}})
    
    # Create test users
    job_seeker_id = ObjectId()
    employer_id = ObjectId()
    
    # Job seeker user
    job_seeker = {
        "_id": job_seeker_id,
        "email": "jobseeker@example.com",
        "name": "John Doe",
        "picture": "https://example.com/avatar.jpg",
        "user_type": "job_seeker",
        "created_at": datetime.now(timezone.utc),
        "profile_completed": True
    }
    
    # Employer user
    employer = {
        "_id": employer_id,
        "email": "employer@example.com",
        "name": "Jane Smith",
        "picture": "https://example.com/employer.jpg",
        "user_type": "employer",
        "created_at": datetime.now(timezone.utc),
        "profile_completed": True
    }
    
    await db.users.insert_many([job_seeker, employer])
    print("Created test users")
    
    # Create test sessions
    job_seeker_session = {
        "user_id": str(job_seeker_id),
        "session_token": "test-job-seeker-token-123",
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    
    employer_session = {
        "user_id": str(employer_id),
        "session_token": "test-employer-token-456",
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.user_sessions.insert_many([job_seeker_session, employer_session])
    print("Created test sessions")
    
    # Create test jobs
    job1_id = ObjectId()
    job2_id = ObjectId()
    
    job1 = {
        "_id": job1_id,
        "title": "Senior Software Developer",
        "company": "Test Tech Solutions",
        "description": "We are looking for an experienced software developer to join our team.",
        "requirements": "5+ years experience in Python/JavaScript, Bachelor's degree",
        "salary_min": 800000,
        "salary_max": 1200000,
        "location": "Yangon",
        "country": "myanmar",
        "job_type": "full_time",
        "industry": "technology",
        "deadline": datetime.now(timezone.utc) + timedelta(days=30),
        "employer_id": str(employer_id),
        "created_at": datetime.now(timezone.utc),
        "is_active": True
    }
    
    job2 = {
        "_id": job2_id,
        "title": "Marketing Manager",
        "company": "Test Marketing Co",
        "description": "Looking for a creative marketing manager to lead our campaigns.",
        "requirements": "3+ years marketing experience, MBA preferred",
        "salary_min": 600000,
        "salary_max": 900000,
        "location": "Bangkok",
        "country": "thailand",
        "job_type": "full_time",
        "industry": "marketing",
        "deadline": datetime.now(timezone.utc) + timedelta(days=45),
        "employer_id": str(employer_id),
        "created_at": datetime.now(timezone.utc),
        "is_active": True
    }
    
    await db.jobs.insert_many([job1, job2])
    print("Created test jobs")
    
    # Create test application
    application = {
        "_id": ObjectId(),
        "job_id": str(job1_id),
        "applicant_id": str(job_seeker_id),
        "status": "pending",
        "cover_letter": "I am very interested in this position and believe my skills align well with your requirements.",
        "resume_content": "Sm9obiBEb2UKU29mdHdhcmUgRGV2ZWxvcGVyCjUgeWVhcnMgZXhwZXJpZW5jZSBpbiBQeXRob24gYW5kIEphdmFTY3JpcHQ=",  # base64 encoded
        "resume_filename": "john_doe_resume.txt",
        "applied_at": datetime.now(timezone.utc)
    }
    
    await db.applications.insert_one(application)
    print("Created test application")
    
    # Create test resume
    resume = {
        "_id": ObjectId(),
        "user_id": str(job_seeker_id),
        "content": "Sm9obiBEb2UKU29mdHdhcmUgRGV2ZWxvcGVyCjUgeWVhcnMgZXhwZXJpZW5jZSBpbiBQeXRob24gYW5kIEphdmFTY3JpcHQ=",
        "filename": "john_doe_resume.pdf",
        "personal_info": {
            "name": "John Doe",
            "email": "jobseeker@example.com",
            "phone": "+95-9-123456789"
        },
        "work_experience": [
            {
                "company": "Previous Tech Company",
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
        "skills": ["Python", "JavaScript", "React", "FastAPI", "MongoDB"],
        "languages": ["English", "Myanmar"],
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.resumes.insert_one(resume)
    print("Created test resume")
    
    print("\nTest data setup complete!")
    print(f"Job Seeker Token: test-job-seeker-token-123")
    print(f"Employer Token: test-employer-token-456")
    print(f"Job 1 ID: {job1_id}")
    print(f"Job 2 ID: {job2_id}")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(setup_test_data())