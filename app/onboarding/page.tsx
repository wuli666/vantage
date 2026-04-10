import React from "react";
import { OnboardingWizard } from "@/components/onboarding/wizard";

export default function OnboardingPage() {
  return (
    <div className="welcome">
      <header className="welcome__topbar">
        <span className="welcome__logo">Vantage</span>
      </header>
      <OnboardingWizard />
    </div>
  );
}
