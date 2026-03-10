"""
CareerCompass - ML Model Training Script
Dataset: Job Datsset.csv (100,000 rows)
Model: RandomForestClassifier
"""

import pandas as pd
import numpy as np
import pickle
import os
import sys
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MultiLabelBinarizer
from sklearn.metrics import classification_report, accuracy_score, confusion_matrix, roc_auc_score
import warnings
warnings.filterwarnings("ignore")

# ─────────────────────────────────────────────
# CONFIG - finds CSV automatically in scripts/
# ─────────────────────────────────────────────
_script_dir = os.path.dirname(os.path.abspath(__file__))

DATASET_PATH  = os.path.join(_script_dir, "Job Datsset.csv")
MODEL_DIR     = os.path.join(_script_dir, "..", "model")
MODEL_PATH    = os.path.join(MODEL_DIR, "career_model.pkl")
MLB_USER_PATH = os.path.join(MODEL_DIR, "mlb_user.pkl")
MLB_JOB_PATH  = os.path.join(MODEL_DIR, "mlb_job.pkl")
FEAT_PATH     = os.path.join(MODEL_DIR, "feature_columns.pkl")

ALL_SKILLS = [
    "Python", "Java", "JavaScript", "C++", "SQL",
    "HTML", "CSS", "Machine Learning", "AI", "Data Science"
]

# ─────────────────────────────────────────────
# STEP 1: LOAD DATA
# ─────────────────────────────────────────────
print("=" * 55)
print("  CareerCompass - Model Training")
print("=" * 55)
print("")
print("[1/6] Loading dataset...")
print("      Path: " + DATASET_PATH)

if not os.path.exists(DATASET_PATH):
    print("")
    print("ERROR: Job Datsset.csv not found.")
    print("Make sure Job Datsset.csv is inside the scripts folder.")
    sys.exit(1)

df = pd.read_csv(DATASET_PATH)
print("      Rows loaded: " + str(len(df)))
print("      Columns: " + str(df.columns.tolist()))
print("      Recommended=1 count: " + str(df["Recommended"].sum()))

# ─────────────────────────────────────────────
# STEP 2: FEATURE ENGINEERING
# ─────────────────────────────────────────────
print("")
print("[2/6] Engineering features...")

def parse_skills(skill_str):
    if pd.isna(skill_str) or str(skill_str).strip() == "":
        return []
    return [s.strip() for s in str(skill_str).split(",")]

df["user_skills_list"] = df["User_Skills"].apply(parse_skills)
df["job_skills_list"]  = df["Job_Requirements"].apply(parse_skills)

mlb_user = MultiLabelBinarizer(classes=ALL_SKILLS)
mlb_job  = MultiLabelBinarizer(classes=ALL_SKILLS)

user_matrix = mlb_user.fit_transform(df["user_skills_list"])
job_matrix  = mlb_job.fit_transform(df["job_skills_list"])

user_df = pd.DataFrame(user_matrix, columns=["user_" + s for s in mlb_user.classes_])
job_df  = pd.DataFrame(job_matrix,  columns=["job_"  + s for s in mlb_job.classes_])

df["user_skill_count"] = df["user_skills_list"].apply(len)
df["job_skill_count"]  = df["job_skills_list"].apply(len)

def overlap(row):
    u = set(row["user_skills_list"])
    j = set(row["job_skills_list"])
    if not j:
        return 0.0
    return len(u & j) / len(j)

df["skill_overlap_ratio"] = df.apply(overlap, axis=1)
df["match_score"]         = df["Match_Score"]

feature_df = pd.concat([
    user_df.reset_index(drop=True),
    job_df.reset_index(drop=True),
    df[["user_skill_count", "job_skill_count", "skill_overlap_ratio", "match_score"]].reset_index(drop=True)
], axis=1)

X = feature_df
y = df["Recommended"]
print("      Feature matrix: " + str(X.shape))

# ─────────────────────────────────────────────
# STEP 3: TRAIN / TEST SPLIT
# ─────────────────────────────────────────────
print("")
print("[3/6] Splitting data (80/20)...")
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)
print("      Train: " + str(len(X_train)) + "  |  Test: " + str(len(X_test)))

# ─────────────────────────────────────────────
# STEP 4: TRAIN MODEL
# ─────────────────────────────────────────────
print("")
print("[4/6] Training RandomForestClassifier (200 trees)...")
print("      This may take 1-2 minutes on 100k rows...")

model = RandomForestClassifier(
    n_estimators=200,
    max_depth=15,
    min_samples_split=5,
    min_samples_leaf=2,
    class_weight="balanced",
    random_state=42,
    n_jobs=-1
)
model.fit(X_train, y_train)
print("      Training complete!")

# ─────────────────────────────────────────────
# STEP 5: EVALUATE
# ─────────────────────────────────────────────
print("")
print("[5/6] Evaluating model...")

y_pred       = model.predict(X_test)
y_pred_proba = model.predict_proba(X_test)[:, 1]
acc          = accuracy_score(y_test, y_pred)
roc          = roc_auc_score(y_test, y_pred_proba)
cm           = confusion_matrix(y_test, y_pred)

print("      Accuracy : " + str(round(acc * 100, 2)) + "%")
print("      ROC-AUC  : " + str(round(roc, 4)))
print("      Confusion Matrix:")
print("        TN=" + str(cm[0][0]) + "  FP=" + str(cm[0][1]))
print("        FN=" + str(cm[1][0]) + "  TP=" + str(cm[1][1]))
print("")
print(classification_report(y_test, y_pred, target_names=["Not Recommended", "Recommended"]))

importances = pd.Series(model.feature_importances_, index=X.columns)
top10 = importances.nlargest(10)
print("      Top 10 Features:")
for feat, imp in top10.items():
    bar = "#" * int(imp * 200)
    print("        " + feat.ljust(35) + str(round(imp, 4)) + "  " + bar)

# ─────────────────────────────────────────────
# STEP 6: SAVE MODEL
# ─────────────────────────────────────────────
print("")
print("[6/6] Saving model to: " + MODEL_DIR)
os.makedirs(MODEL_DIR, exist_ok=True)

with open(MODEL_PATH,    "wb") as f: pickle.dump(model,    f)
with open(MLB_USER_PATH, "wb") as f: pickle.dump(mlb_user, f)
with open(MLB_JOB_PATH,  "wb") as f: pickle.dump(mlb_job,  f)
with open(FEAT_PATH,     "wb") as f: pickle.dump(list(X.columns), f)

print("      career_model.pkl    saved")
print("      mlb_user.pkl        saved")
print("      mlb_job.pkl         saved")
print("      feature_columns.pkl saved")
print("")
print("=" * 55)
print("  Training Complete! Model ready.")
print("=" * 55)