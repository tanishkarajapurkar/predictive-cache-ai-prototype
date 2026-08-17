"""
AI-Powered Predictive Caching — Model Training Script
Trains an ML Classifier to predict P(resource requested again within next 60 seconds)
"""

import os
import sys
import json
import numpy as np
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, roc_auc_score, precision_score, recall_score, f1_score

# Ensure UTF-8 output
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

# Feature column names
FEATURE_NAMES = [
    "frequency",        # Number of requests in sliding 120s window (0 - 120)
    "recency_sec",      # Seconds elapsed since last request (0 - 120)
    "avg_interval_sec", # Average seconds between successive requests (0.5 - 120)
    "traffic_rate",     # Instantaneous requests/second in last 10s (0 - 15.0)
    "hit_ratio",        # Historical cache hit ratio for this resource (0.0 - 1.0)
    "hour_of_day"       # Time of day 0-23
]

def generate_synthetic_dataset(num_samples=6000, random_state=42):
    """
    Generates realistic API access feature distributions based on temporal locality,
    burst dynamics, and Zipfian popularity distributions.
    """
    np.random.seed(random_state)
    
    # 1. Frequency (0 to 100 requests in last 2 mins)
    freq = np.random.exponential(scale=18, size=num_samples)
    freq = np.clip(freq, 0, 100)
    
    # 2. Recency in seconds (High frequency -> low recency)
    recency = np.random.exponential(scale=35, size=num_samples)
    recency = np.clip(recency / (1 + (freq * 0.08)), 0.2, 120.0)
    
    # 3. Average interval in seconds
    avg_interval = np.random.uniform(1.0, 60.0, size=num_samples)
    avg_interval = np.where(freq > 20, np.random.uniform(0.5, 4.0, size=num_samples), avg_interval)
    
    # 4. Traffic rate (req/sec in last 10 seconds)
    traffic_rate = np.random.exponential(scale=0.8, size=num_samples)
    traffic_rate = np.where(freq > 35, np.random.uniform(2.5, 9.5, size=num_samples), traffic_rate)
    traffic_rate = np.clip(traffic_rate, 0.0, 15.0)
    
    # 5. Hit ratio (0.0 to 1.0)
    hit_ratio = np.random.beta(a=5, b=2, size=num_samples)
    hit_ratio = np.clip(hit_ratio, 0.0, 1.0)
    
    # 6. Hour of day (0 to 23)
    hour = np.random.randint(0, 24, size=num_samples)
    
    # Target ground truth generation:
    # High frequency + low recency + high traffic velocity -> High likelihood of re-request
    logits = (
        (freq * 0.14)
        - (recency * 0.065)
        - (avg_interval * 0.035)
        + (traffic_rate * 1.8)
        + (hit_ratio * 0.75)
        + np.sin(hour / 24 * np.pi) * 0.3
        - 2.8 # base threshold intercept
    )
    
    # Add realistic stochastic noise
    noise = np.random.normal(0, 0.45, size=num_samples)
    probabilities = 1.0 / (1.0 + np.exp(-(logits + noise)))
    
    # Binary label: 1 if requested within next 60s, 0 otherwise
    labels = (probabilities >= 0.50).astype(int)
    
    X = np.column_stack([freq, recency, avg_interval, traffic_rate, hit_ratio, hour])
    return X, labels, probabilities

def train_and_export():
    print("=" * 60)
    print("[Predictive Caching AI] Generating Synthetic Access Logs...")
    X, y, true_probs = generate_synthetic_dataset(num_samples=7500)
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    print(f" Dataset size: {len(X)} samples ({len(X_train)} train, {len(X_test)} test)")
    print(f" Class balance: {np.mean(y) * 100:.1f}% positive re-request events")
    
    print("\n[Predictive Caching AI] Training Random Forest Classifier...")
    model = RandomForestClassifier(
        n_estimators=80,
        max_depth=8,
        min_samples_leaf=4,
        random_state=42,
        n_jobs=1
    )
    model.fit(X_train, y_train)
    
    # Evaluate
    preds = model.predict(X_test)
    pred_probs = model.predict_proba(X_test)[:, 1]
    
    acc = accuracy_score(y_test, preds)
    auc = roc_auc_score(y_test, pred_probs)
    prec = precision_score(y_test, preds)
    rec = recall_score(y_test, preds)
    f1 = f1_score(y_test, preds)
    
    print("-" * 60)
    print("[Model Evaluation Metrics]")
    print(f" Accuracy:  {acc * 100:.2f}%")
    print(f" ROC-AUC:   {auc:.4f}")
    print(f" Precision: {prec * 100:.2f}%")
    print(f" Recall:    {rec * 100:.2f}%")
    print(f" F1-Score:  {f1:.4f}")
    print("-" * 60)
    
    # Feature Importances
    importances = dict(zip(FEATURE_NAMES, [round(float(v), 4) for v in model.feature_importances_]))
    print("[Feature Importance Breakdown]:")
    for feat, imp in sorted(importances.items(), key=lambda x: x[1], reverse=True):
        bar = "#" * int(imp * 30)
        print(f"  * {feat:<18} : {imp:.4f} {bar}")
    
    # Save Model artifact
    current_dir = os.path.dirname(os.path.abspath(__file__))
    model_path = os.path.join(current_dir, "predictive_cache_model.joblib")
    meta_path = os.path.join(current_dir, "model_metadata.json")
    
    joblib.dump(model, model_path)
    print(f"\n Saved trained model to: {model_path}")
    
    metadata = {
        "model_type": "RandomForestClassifier",
        "features": FEATURE_NAMES,
        "metrics": {
            "accuracy": round(float(acc), 4),
            "roc_auc": round(float(auc), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(rec), 4),
            "f1_score": round(float(f1), 4)
        },
        "feature_importances": importances,
        "sample_count": len(X),
        "prediction_objective": "Probability that resource is re-requested within next 60 seconds"
    }
    
    with open(meta_path, "w") as f:
        json.dump(metadata, f, indent=2)
    print(f" Saved metadata to: {meta_path}")
    print("=" * 60)
    return model, metadata

if __name__ == "__main__":
    train_and_export()
