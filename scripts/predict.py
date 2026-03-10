"""
CareerCompass - Enhanced Career Prediction
Input: stream, subjects+marks, personality, overall percentage
Output: pipe-separated career recommendation
"""

import sys
import os
import pickle
import json
import warnings
warnings.filterwarnings("ignore")

# ── Career Knowledge Base ────────────────────────────
# stream + personality → career recommendation
CAREER_DB = {
    # SCIENCE stream
    ("science", "analytical"): {
        "degree": "B.Tech Computer Science / B.Sc. Mathematics",
        "specialization": "Data Science & Machine Learning",
        "jobs": ["Data Scientist", "ML Engineer", "Research Analyst", "Quantitative Analyst"],
        "url": "https://www.coursera.org/professional-certificates/ibm-data-science"
    },
    ("science", "technical"): {
        "degree": "B.Tech Computer Science / B.Tech Electronics",
        "specialization": "Software Engineering or Embedded Systems",
        "jobs": ["Software Engineer", "Systems Analyst", "Embedded Engineer", "DevOps Engineer"],
        "url": "https://www.freecodecamp.org/learn"
    },
    ("science", "creative"): {
        "degree": "B.Sc. Computer Science / B.Des",
        "specialization": "UI/UX Design & Frontend Development",
        "jobs": ["UI/UX Designer", "Frontend Developer", "Product Designer", "Creative Technologist"],
        "url": "https://www.coursera.org/learn/ux-design"
    },
    ("science", "social"): {
        "degree": "MBBS / B.Sc. Nursing / B.Pharm",
        "specialization": "Healthcare & Medical Sciences",
        "jobs": ["Doctor", "Nurse", "Pharmacist", "Health Educator", "Medical Researcher"],
        "url": "https://www.coursera.org/learn/introduction-to-healthcare"
    },
    ("science", "entrepreneurial"): {
        "degree": "B.Tech + MBA / B.Sc. + MBA",
        "specialization": "Technology Entrepreneurship",
        "jobs": ["Tech Startup Founder", "Product Manager", "Business Analyst", "Venture Analyst"],
        "url": "https://www.coursera.org/learn/wharton-entrepreneurship"
    },

    # COMMERCE stream
    ("commerce", "analytical"): {
        "degree": "B.Com / BBA / B.Sc. Statistics",
        "specialization": "Financial Analytics & Accounting",
        "jobs": ["Financial Analyst", "Chartered Accountant", "Auditor", "Tax Consultant"],
        "url": "https://www.coursera.org/learn/financial-accounting"
    },
    ("commerce", "entrepreneurial"): {
        "degree": "BBA / B.Com + MBA",
        "specialization": "Business Management & Entrepreneurship",
        "jobs": ["Business Owner", "Marketing Manager", "Sales Director", "Business Consultant"],
        "url": "https://www.coursera.org/learn/wharton-entrepreneurship"
    },
    ("commerce", "social"): {
        "degree": "BBA / BA Economics",
        "specialization": "Human Resources & Public Relations",
        "jobs": ["HR Manager", "PR Specialist", "Social Worker", "NGO Manager"],
        "url": "https://www.coursera.org/learn/managing-human-resources"
    },
    ("commerce", "creative"): {
        "degree": "BBA Marketing / B.Des",
        "specialization": "Digital Marketing & Brand Management",
        "jobs": ["Digital Marketer", "Brand Manager", "Content Strategist", "Advertising Creative"],
        "url": "https://www.coursera.org/professional-certificates/google-digital-marketing-ecommerce"
    },
    ("commerce", "technical"): {
        "degree": "B.Com Computer Applications / BCA",
        "specialization": "FinTech & Business Technology",
        "jobs": ["FinTech Analyst", "ERP Consultant", "Business Systems Analyst", "IT Auditor"],
        "url": "https://www.coursera.org/learn/financial-technology"
    },

    # ARTS stream
    ("arts", "creative"): {
        "degree": "BA Fine Arts / B.Des / BA Mass Communication",
        "specialization": "Creative Arts & Media Production",
        "jobs": ["Graphic Designer", "Filmmaker", "Journalist", "Content Creator", "Art Director"],
        "url": "https://www.coursera.org/learn/graphic-design"
    },
    ("arts", "social"): {
        "degree": "BA Psychology / BA Social Work / BA Education",
        "specialization": "Counselling & Social Sciences",
        "jobs": ["Psychologist", "Counsellor", "Social Worker", "Teacher", "NGO Professional"],
        "url": "https://www.coursera.org/learn/introduction-psychology"
    },
    ("arts", "analytical"): {
        "degree": "BA Economics / BA Political Science / LLB",
        "specialization": "Law, Policy & Research",
        "jobs": ["Lawyer", "Policy Analyst", "Economist", "Civil Services Officer", "Researcher"],
        "url": "https://www.coursera.org/learn/microeconomics-part1"
    },
    ("arts", "entrepreneurial"): {
        "degree": "BA + MBA / BA Mass Communication",
        "specialization": "Media Entrepreneurship & Management",
        "jobs": ["Media Entrepreneur", "Event Manager", "PR Consultant", "Business Developer"],
        "url": "https://www.coursera.org/learn/wharton-entrepreneurship"
    },
    ("arts", "technical"): {
        "degree": "BA Digital Media / BCA / B.Sc. Animation",
        "specialization": "Digital Arts & Technology",
        "jobs": ["Web Designer", "Animator", "Game Designer", "Digital Artist", "UX Researcher"],
        "url": "https://www.freecodecamp.org/learn"
    },

    # ENGINEERING stream
    ("engineering", "technical"): {
        "degree": "B.Tech Computer Science / B.Tech Mechanical",
        "specialization": "Core Engineering & Software Development",
        "jobs": ["Software Engineer", "Mechanical Engineer", "Civil Engineer", "Systems Engineer"],
        "url": "https://www.coursera.org/professional-certificates/ibm-full-stack-cloud-developer"
    },
    ("engineering", "analytical"): {
        "degree": "B.Tech + M.Tech / B.Tech + MBA",
        "specialization": "AI, Data Science & Research Engineering",
        "jobs": ["AI Engineer", "Research Engineer", "Data Engineer", "R&D Specialist"],
        "url": "https://www.coursera.org/specializations/deep-learning"
    },
    ("engineering", "entrepreneurial"): {
        "degree": "B.Tech + MBA / B.Tech + PG Diploma",
        "specialization": "Technology Product Management",
        "jobs": ["Product Manager", "Tech Entrepreneur", "Startup CTO", "Business Analyst"],
        "url": "https://www.coursera.org/professional-certificates/google-project-management"
    },
    ("engineering", "creative"): {
        "degree": "B.Tech + B.Des / B.Tech Computer Science",
        "specialization": "UI/UX Engineering & Product Design",
        "jobs": ["Product Designer", "UX Engineer", "Creative Technologist", "Game Developer"],
        "url": "https://www.coursera.org/learn/ux-design"
    },
    ("engineering", "social"): {
        "degree": "B.Tech + MBA / B.Tech Environmental",
        "specialization": "Social Impact Technology & Sustainability",
        "jobs": ["CSR Manager", "Environmental Engineer", "NGO Tech Lead", "Policy Engineer"],
        "url": "https://www.coursera.org/learn/sustainability"
    },
}

# ── Default fallback ─────────────────────────────────
DEFAULT = {
    "degree": "B.Tech / BBA / B.Sc.",
    "specialization": "General Professional Development",
    "jobs": ["Software Developer", "Business Analyst", "Project Manager", "Consultant"],
    "url": "https://www.coursera.org"
}

def get_career(stream, personality, percentage):
    key = (stream.lower().strip(), personality.lower().strip())
    career = CAREER_DB.get(key, DEFAULT)

    # Adjust confidence based on marks
    if percentage >= 90:   confidence = 92
    elif percentage >= 80: confidence = 85
    elif percentage >= 70: confidence = 76
    elif percentage >= 60: confidence = 67
    else:                  confidence = 58

    return career, confidence

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("ERROR: Usage: python predict.py <percentage> <stream> <personality>")
        sys.exit(1)

    percentage  = float(sys.argv[1])
    stream      = sys.argv[2]
    personality = sys.argv[3]

    career, confidence = get_career(stream, personality, percentage)

    # Output: degree|specialization|url|confidence|job1,job2,job3
    print(
        career["degree"] + "|" +
        career["specialization"] + "|" +
        career["url"] + "|" +
        str(confidence) + "|" +
        ",".join(career["jobs"])
    )