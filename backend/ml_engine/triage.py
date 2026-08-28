def calculate_triage_score(report_data: dict, visual_pred: dict = None) -> dict:
    score = 0
    factors = []
    
    # 1. Mortality Weight (0-20 points)
    mortality = int(report_data.get("mortality_count", 0))
    if mortality > 0:
        score += 20
        factors.append(f"Recorded mortality ({mortality} animal death)")
        
    # 2. Affected Proportion / Herd Spread (0-20 points)
    affected = int(report_data.get("affected_count", 1))
    if affected >= 10:
        score += 20
        factors.append(f"Severe herd spread ({affected}+ animals sick)")
    elif affected >= 3:
        score += 12
        factors.append(f"Multiple animals showing signs ({affected} affected)")
    else:
        score += 5

    # 3. Duration Urgency (0-10 points)
    duration = report_data.get("duration_days", "Today")
    if duration in ["More than 3 days", ">3 days"]:
        score += 10
        factors.append("Extended illness duration (>3 days)")
    elif duration in ["2-3 days"]:
        score += 5

    # 4. Visual AI Evidence (0-25 points)
    if visual_pred and visual_pred.get("confidence", 0) > 0.60:
        score += int(visual_pred["confidence"] * 25)
        factors.append(f"Visual AI match: {visual_pred['label']} ({int(visual_pred['confidence']*100)}% conf)")

    # 5. Symptom Pattern Urgency (0-25 points)
    symptoms = report_data.get("symptoms_list", [])
    critical_symptoms = {"mouth blisters", "hoof lesions", "nodules", "rapid breathing", "throat swelling"}
    matched_critical = [s for s in symptoms if s.lower() in critical_symptoms]
    if matched_critical:
        score += 20
        factors.append(f"High-priority symptoms detected: {', '.join(matched_critical)}")

    # Classify Risk Tier
    score = min(score, 100)
    if score >= 70:
        risk_level = "CRITICAL"
    elif score >= 45:
        risk_level = "HIGH"
    elif score >= 25:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"
        
    return {
        "risk_score": score,
        "risk_level": risk_level,
        "risk_factors": factors
    }