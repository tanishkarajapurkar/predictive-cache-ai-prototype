"""
FastAPI Microservice for AI-Powered Predictive Caching
Provides real-time ML inference for resource re-request probabilities and cache decisions.
"""

import os
import sys
import json
import numpy as np
from typing import List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import joblib

# Ensure UTF-8 output
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

from train_model import train_and_export, FEATURE_NAMES

app = FastAPI(
    title="AI Predictive Cache Engine",
    description="ML Inference Engine for Dynamic Caching and Proactive Prefetching",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_FILE = os.path.join(os.path.dirname(__file__), "predictive_cache_model.joblib")
META_FILE = os.path.join(os.path.dirname(__file__), "model_metadata.json")

model = None
model_metadata = {}

def load_or_train_model():
    global model, model_metadata
    if not os.path.exists(MODEL_FILE):
        print("[AI Service] Model not found. Initiating automated training...")
        model, model_metadata = train_and_export()
    else:
        try:
            model = joblib.load(MODEL_FILE)
            if os.path.exists(META_FILE):
                with open(META_FILE, "r") as f:
                    model_metadata = json.load(f)
            print("[AI Service] Pre-trained ML model successfully loaded.")
        except Exception as e:
            print(f"[AI Service] Error loading model ({e}). Retraining...")
            model, model_metadata = train_and_export()

@app.on_event("startup")
async def startup_event():
    load_or_train_model()

class ResourceFeature(BaseModel):
    resource: str
    frequency: float = Field(..., description="Requests in last 120 seconds")
    recency_sec: float = Field(..., description="Seconds since last request")
    avg_interval_sec: float = Field(..., description="Average seconds between requests")
    traffic_rate: float = Field(..., description="Requests per second in last 10s")
    hit_ratio: float = Field(..., description="Historical cache hit ratio 0.0 - 1.0")
    hour_of_day: Optional[int] = Field(12, description="Hour of day 0 - 23")

class BatchRequest(BaseModel):
    items: List[ResourceFeature]

def compute_prediction(feat: ResourceFeature):
    # Vector: [frequency, recency_sec, avg_interval_sec, traffic_rate, hit_ratio, hour_of_day]
    x = np.array([[
        feat.frequency,
        feat.recency_sec,
        feat.avg_interval_sec,
        feat.traffic_rate,
        feat.hit_ratio,
        feat.hour_of_day or 12
    ]])
    
    if model is not None:
        prob = float(model.predict_proba(x)[0, 1])
    else:
        # Fallback calibrated formula
        z = -2.5 + (feat.frequency * 0.18) - (feat.recency_sec * 0.05) - (feat.avg_interval_sec * 0.03) + (feat.traffic_rate * 1.5) + (feat.hit_ratio * 0.8)
        prob = float(1.0 / (1.0 + np.exp(-z)))
        
    prob = round(min(0.99, max(0.05, prob)), 4)
    
    # Priority & Dynamic TTL Policies
    if prob >= 0.75:
        priority = "HIGH"
        recommended_ttl = 300
        should_precache = (prob >= 0.90)
        action_summary = "Pre-cache & Keep in Cache (High Priority)" if should_precache else "Keep in Cache (High Priority)"
    elif prob >= 0.30:
        priority = "MEDIUM"
        recommended_ttl = 120
        should_precache = False
        action_summary = "Normal Cache Retention (Medium Priority)"
    else:
        priority = "LOW"
        recommended_ttl = 30
        should_precache = False
        action_summary = "Short TTL / Early Eviction Candidate (Low Priority)"
        
    return {
        "resource": feat.resource,
        "probability": prob,
        "probability_percent": round(prob * 100, 1),
        "priority": priority,
        "recommended_ttl_seconds": recommended_ttl,
        "should_precache": should_precache,
        "action_summary": action_summary,
        "features": {
            "frequency": feat.frequency,
            "recency_sec": feat.recency_sec,
            "avg_interval_sec": feat.avg_interval_sec,
            "traffic_rate": feat.traffic_rate,
            "hit_ratio": feat.hit_ratio
        }
    }

@app.get("/health")
def health():
    return {
        "status": "online",
        "service": "AI-Predictive-Cache-Inference-Engine",
        "model_loaded": model is not None,
        "features_tracked": FEATURE_NAMES
    }

@app.get("/metrics")
def get_model_metrics():
    return {
        "metadata": model_metadata,
        "features": FEATURE_NAMES,
        "decision_rules": {
            "high_priority_threshold": ">= 0.75 (TTL: 300s, Pre-cache if >= 0.90)",
            "medium_priority_threshold": "0.30 - 0.74 (TTL: 120s)",
            "low_priority_threshold": "< 0.30 (TTL: 30s, Early Eviction Candidate)"
        }
    }

@app.post("/predict")
def predict_single(item: ResourceFeature):
    return compute_prediction(item)

@app.post("/predict-batch")
def predict_batch(req: BatchRequest):
    results = [compute_prediction(item) for item in req.items]
    return {
        "count": len(results),
        "predictions": results
    }

@app.post("/train")
def trigger_retraining():
    global model, model_metadata
    model, model_metadata = train_and_export()
    return {
        "status": "success",
        "message": "Model retrained successfully",
        "metadata": model_metadata
    }

if __name__ == "__main__":
    import uvicorn
    print("[AI Microservice] Starting FastAPI Server on http://127.0.0.1:5000 ...")
    uvicorn.run(app, host="127.0.0.1", port=5000, log_level="info")
