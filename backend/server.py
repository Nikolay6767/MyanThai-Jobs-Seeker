from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, Request, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from bson import ObjectId
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer(auto_error=False)

# Authentication dependency
async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    """Get current user from session token (cookie or header)"""
    session_token = None
    
    # Try to get from cookie first
    if 'session_token' in request.cookies:
        session_token = request.cookies['session_token']
    # Fallback to Authorization header
    elif credentials:
        session_token = credentials.credentials
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Authentication required")
    
    # Check session in database
    session = await db.user_sessions.find_one({"session_token": session_token})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    # Handle timezone-aware/naive datetime comparison
    expires_at = session['expires_at']
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    # Get user data
    user = await db.users.find_one({"_id": ObjectId(session['user_id'])})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

# Models
class UserType(BaseModel):
    user_type: str  # 'job_seeker' or 'employer'

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    picture: str
    user_type: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    profile_completed: bool = False

class Job(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    company: str
    description: str
    requirements: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    location: str
    country: str  # 'thailand' or 'myanmar'
    job_type: str  # 'full_time', 'part_time', 'freelance'
    industry: str
    deadline: datetime
    employer_id: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class JobCreate(BaseModel):
    title: str
    company: str
    description: str
    requirements: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    location: str
    country: str
    job_type: str
    industry: str
    deadline: datetime

class Application(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    job_id: str
    applicant_id: str
    status: str = "pending"  # 'pending', 'viewed', 'shortlisted', 'interview', 'rejected', 'hired'
    cover_letter: Optional[str] = None
    resume_content: str  # base64 encoded
    resume_filename: str
    applied_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class JobApplication(BaseModel):
    cover_letter: Optional[str] = None
    resume_content: str
    resume_filename: str

class Resume(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    content: str  # base64 encoded
    filename: str
    personal_info: Optional[Dict[str, Any]] = None
    work_experience: Optional[List[Dict[str, Any]]] = None
    education: Optional[List[Dict[str, Any]]] = None
    skills: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ResumeAnalysis(BaseModel):
    analysis: str
    suggestions: List[str]
    score: int  # 1-100

# Root endpoint
@api_router.get("/")
async def root():
    """Root endpoint for basic connectivity test"""
    return {"message": "MyanThai Jobs Seeker API", "status": "running", "version": "1.0"}

# Auth Routes
@api_router.post("/auth/user-type")
async def set_user_type(
    user_type_data: UserType,
    x_session_id: str = Header(..., alias="X-Session-ID")
):
    """Set user type after OAuth login"""
    try:
        # Get user data from Emergent OAuth
        import requests
        response = requests.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": x_session_id}
        )
        
        if response.status_code != 200:
            raise HTTPException(status_code=400, detail="Invalid session ID")
        
        oauth_data = response.json()
        
        # Check if user already exists
        existing_user = await db.users.find_one({"email": oauth_data['email']})
        if existing_user:
            raise HTTPException(status_code=400, detail="User already exists")
        
        # Create new user
        user_data = {
            "_id": ObjectId(),
            "email": oauth_data['email'],
            "name": oauth_data['name'],
            "picture": oauth_data['picture'],
            "user_type": user_type_data.user_type,
            "created_at": datetime.now(timezone.utc),
            "profile_completed": False
        }
        
        result = await db.users.insert_one(user_data)
        
        # Create session
        session_data = {
            "user_id": str(result.inserted_id),
            "session_token": oauth_data['session_token'],
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
            "created_at": datetime.now(timezone.utc)
        }
        
        await db.user_sessions.insert_one(session_data)
        
        # Return user data
        user_data["id"] = str(result.inserted_id)
        user_data["userType"] = user_data["user_type"]
        del user_data["_id"]
        del user_data["user_type"]
        
        return user_data
        
    except Exception as e:
        logging.error(f"User type setting error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")

# User Routes
@api_router.get("/users/profile")
async def get_user_profile(current_user: dict = Depends(get_current_user)):
    """Get current user profile"""
    user_data = {
        "id": str(current_user["_id"]),
        "email": current_user["email"],
        "name": current_user["name"],
        "picture": current_user["picture"],
        "userType": current_user["user_type"],
        "profileCompleted": current_user.get("profile_completed", False),
        "createdAt": current_user["created_at"]
    }
    return user_data

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get('session_token')
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
        response.delete_cookie("session_token")
    
    return {"message": "Logged out successfully"}

# Job Routes
@api_router.get("/jobs")
async def get_jobs(
    search: Optional[str] = None,
    location: Optional[str] = None,
    country: Optional[str] = None,
    job_type: Optional[str] = None,
    industry: Optional[str] = None,
    skip: int = 0,
    limit: int = 20
):
    """Get jobs with filters"""
    query = {"is_active": True}
    
    if search:
        query["$or"] = [
            {"title": {"$regex": search, "$options": "i"}},
            {"company": {"$regex": search, "$options": "i"}},
            {"description": {"$regex": search, "$options": "i"}}
        ]
    
    if location:
        query["location"] = {"$regex": location, "$options": "i"}
    
    if country:
        query["country"] = country
    
    if job_type:
        query["job_type"] = job_type
    
    if industry:
        query["industry"] = industry
    
    jobs = await db.jobs.find(query).skip(skip).limit(limit).to_list(length=limit)
    
    # Convert ObjectId to string
    for job in jobs:
        job["id"] = str(job["_id"])
        del job["_id"]
    
    return jobs

@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str):
    """Get specific job"""
    job = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    job["id"] = str(job["_id"])
    del job["_id"]
    return job

@api_router.post("/jobs")
async def create_job(
    job_data: JobCreate,
    current_user: dict = Depends(get_current_user)
):
    """Create new job (employers only)"""
    if current_user["user_type"] != "employer":
        raise HTTPException(status_code=403, detail="Only employers can create jobs")
    
    job = {
        "_id": ObjectId(),
        **job_data.dict(),
        "employer_id": str(current_user["_id"]),
        "created_at": datetime.now(timezone.utc),
        "is_active": True
    }
    
    result = await db.jobs.insert_one(job)
    job["id"] = str(result.inserted_id)
    del job["_id"]
    
    return job

@api_router.get("/employer/jobs")
async def get_employer_jobs(current_user: dict = Depends(get_current_user)):
    """Get jobs posted by current employer"""
    if current_user["user_type"] != "employer":
        raise HTTPException(status_code=403, detail="Only employers can access this")
    
    jobs = await db.jobs.find({"employer_id": str(current_user["_id"])}).to_list(length=100)
    
    for job in jobs:
        job["id"] = str(job["_id"])
        del job["_id"]
    
    return jobs

# Application Routes
@api_router.post("/jobs/{job_id}/apply")
async def apply_for_job(
    job_id: str,
    application_data: JobApplication,
    current_user: dict = Depends(get_current_user)
):
    """Apply for a job"""
    if current_user["user_type"] != "job_seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can apply")
    
    # Check if job exists
    job = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    # Check if already applied
    existing_application = await db.applications.find_one({
        "job_id": job_id,
        "applicant_id": str(current_user["_id"])
    })
    
    if existing_application:
        raise HTTPException(status_code=400, detail="Already applied for this job")
    
    application = {
        "_id": ObjectId(),
        "job_id": job_id,
        "applicant_id": str(current_user["_id"]),
        "status": "pending",
        "cover_letter": application_data.cover_letter,
        "resume_content": application_data.resume_content,
        "resume_filename": application_data.resume_filename,
        "applied_at": datetime.now(timezone.utc)
    }
    
    result = await db.applications.insert_one(application)
    application["id"] = str(result.inserted_id)
    del application["_id"]
    
    return application

@api_router.get("/applications")
async def get_applications(current_user: dict = Depends(get_current_user)):
    """Get applications (job seeker: their applications, employer: applications to their jobs)"""
    if current_user["user_type"] == "job_seeker":
        applications = await db.applications.find({"applicant_id": str(current_user["_id"])}).to_list(length=100)
        
        # Add job details
        for app in applications:
            job = await db.jobs.find_one({"_id": ObjectId(app["job_id"])})
            if job:
                app["job"] = {
                    "id": str(job["_id"]),
                    "title": job["title"],
                    "company": job["company"],
                    "location": job["location"]
                }
            app["id"] = str(app["_id"])
            del app["_id"]
        
        return applications
    
    elif current_user["user_type"] == "employer":
        # Get applications for employer's jobs
        employer_jobs = await db.jobs.find({"employer_id": str(current_user["_id"])}).to_list(length=100)
        job_ids = [str(job["_id"]) for job in employer_jobs]
        
        applications = await db.applications.find({"job_id": {"$in": job_ids}}).to_list(length=100)
        
        # Add job and applicant details
        for app in applications:
            job = await db.jobs.find_one({"_id": ObjectId(app["job_id"])})
            applicant = await db.users.find_one({"_id": ObjectId(app["applicant_id"])})
            
            if job:
                app["job"] = {
                    "id": str(job["_id"]),
                    "title": job["title"],
                    "company": job["company"]
                }
            
            if applicant:
                app["applicant"] = {
                    "id": str(applicant["_id"]),
                    "name": applicant["name"],
                    "email": applicant["email"],
                    "picture": applicant.get("picture", "")
                }
            
            app["id"] = str(app["_id"])
            del app["_id"]
        
        return applications

@api_router.put("/applications/{application_id}/status")
async def update_application_status(
    application_id: str,
    status_data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Update application status (employers only)"""
    if current_user["user_type"] != "employer":
        raise HTTPException(status_code=403, detail="Only employers can update application status")
    
    application = await db.applications.find_one({"_id": ObjectId(application_id)})
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")
    
    # Verify employer owns the job
    job = await db.jobs.find_one({"_id": ObjectId(application["job_id"])})
    if not job or job["employer_id"] != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.applications.update_one(
        {"_id": ObjectId(application_id)},
        {"$set": {"status": status_data["status"]}}
    )
    
    return {"message": "Status updated successfully"}

# Resume Routes
@api_router.post("/resume/analyze")
async def analyze_resume(
    resume_data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Analyze resume with AI"""
    if current_user["user_type"] != "job_seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can analyze resumes")
    
    try:
        # Initialize LLM chat
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=f"resume_analysis_{current_user['_id']}_{datetime.now().timestamp()}",
            system_message="You are an expert resume reviewer and career coach. Analyze resumes and provide constructive feedback to help job seekers improve their applications."
        ).with_model("openai", "gpt-4o-mini")
        
        # Create analysis prompt
        prompt = f"""
        Please analyze this resume content and provide:
        1. Overall assessment and score (1-100)
        2. Specific strengths
        3. Areas for improvement
        4. Actionable suggestions for enhancement
        5. Industry-specific recommendations

        Resume Content: {resume_data.get('content', 'No content provided')}
        Personal Info: {resume_data.get('personal_info', {})}
        Work Experience: {resume_data.get('work_experience', [])}
        Education: {resume_data.get('education', [])}
        Skills: {resume_data.get('skills', [])}
        
        Format your response as JSON with fields: analysis, suggestions (array), score (number)
        """
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        # Try to parse JSON response, fallback to structured text
        try:
            import json
            analysis_result = json.loads(response)
        except:
            # Fallback: create structured response
            analysis_result = {
                "analysis": response,
                "suggestions": [
                    "Review and update your resume format",
                    "Add quantifiable achievements",
                    "Include relevant keywords for your industry",
                    "Ensure consistent formatting throughout"
                ],
                "score": 75
            }
        
        return analysis_result
        
    except Exception as e:
        logging.error(f"Resume analysis error: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze resume")

@api_router.post("/resume")
async def create_resume(
    resume_data: dict,
    current_user: dict = Depends(get_current_user)
):
    """Create or update resume"""
    if current_user["user_type"] != "job_seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can create resumes")
    
    # Check if resume already exists
    existing_resume = await db.resumes.find_one({"user_id": str(current_user["_id"])})
    
    if existing_resume:
        # Update existing resume
        await db.resumes.update_one(
            {"user_id": str(current_user["_id"])},
            {"$set": {
                **resume_data,
                "updated_at": datetime.now(timezone.utc)
            }}
        )
        resume_id = str(existing_resume["_id"])
    else:
        # Create new resume
        resume = {
            "_id": ObjectId(),
            "user_id": str(current_user["_id"]),
            **resume_data,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        
        result = await db.resumes.insert_one(resume)
        resume_id = str(result.inserted_id)
    
    return {"id": resume_id, "message": "Resume saved successfully"}

@api_router.get("/resume")
async def get_resume(current_user: dict = Depends(get_current_user)):
    """Get user's resume"""
    if current_user["user_type"] != "job_seeker":
        raise HTTPException(status_code=403, detail="Only job seekers can access resumes")
    
    resume = await db.resumes.find_one({"user_id": str(current_user["_id"])})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    resume["id"] = str(resume["_id"])
    del resume["_id"]
    return resume

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()