"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { StepResume } from "@/components/onboarding/step-resume";
import { StepProjects } from "@/components/onboarding/step-projects";
import { StepPreferences } from "@/components/onboarding/step-preferences";

export type ExtractedProject = {
  id: string;
  title: string;
  summary: string;
  context: string;
  stack: string[];
  outcomes: string[];
};

export type BasicInfo = {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  education?: string;
  targetRoles?: string[];
};

export type PreferencesData = {
  targetRoles: string;
  cities: string;
  salaryMin: string;
  salaryMax: string;
  residence: string;
};

const STEPS = ["Upload", "Projects", "Preferences"] as const;
type Step = (typeof STEPS)[number];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("Upload");
  const [basicInfo, setBasicInfo] = useState<BasicInfo>({});
  const [projects, setProjects] = useState<ExtractedProject[]>([]);
  const [preferences, setPreferences] = useState<PreferencesData>({
    targetRoles: "",
    cities: "",
    salaryMin: "",
    salaryMax: "",
    residence: "",
  });
  const [saving, setSaving] = useState(false);

  const stepIndex = STEPS.indexOf(step);

  function handleExtracted(info: BasicInfo, extractedProjects: ExtractedProject[]) {
    setBasicInfo(info);
    setProjects(
      extractedProjects.map((p, i) => ({
        ...p,
        id: `proj-${Date.now()}-${i}`,
      })),
    );
    // Pre-fill preferences from extracted basic info
    setPreferences((prev) => ({
      ...prev,
      targetRoles: info.targetRoles?.join(", ") ?? prev.targetRoles,
      cities: info.city ?? prev.cities,
    }));
    setStep("Projects");
  }

  async function handleFinish() {
    setSaving(true);
    try {
      // Save projects to memory store
      for (const p of projects) {
        await fetch("/api/memory/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: p.title,
            summary: p.summary,
            context: p.context,
            stack: p.stack,
            outcomes: p.outcomes,
            metrics: [],
            tags: p.stack.slice(0, 3),
          }),
        });
      }

      // Save profile (so agent_loop.py can read targetRoles)
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          basicInfo,
          targetRoles: preferences.targetRoles,
          cities: preferences.cities,
          salaryMin: preferences.salaryMin,
          salaryMax: preferences.salaryMax,
          residence: preferences.residence,
        }),
      });

      // Fire-and-forget: start the background agent loop
      fetch("/api/agent/start", { method: "POST" }).catch(() => {});

      router.push("/");
    } catch {
      setSaving(false);
    }
  }

  return (
    <div className="onboarding">
      <div className="onboarding__progress">
        {STEPS.map((s, i) => (
          <React.Fragment key={s}>
            {i > 0 && <div className={`onboarding__progress-line ${i <= stepIndex ? "onboarding__progress-line--active" : ""}`} />}
            <div className={`onboarding__progress-dot ${i <= stepIndex ? "onboarding__progress-dot--active" : ""}`}>
              <span>{i + 1}</span>
            </div>
          </React.Fragment>
        ))}
      </div>

      {step === "Upload" && (
        <StepResume
          onExtracted={handleExtracted}
          onSkip={() => setStep("Projects")}
        />
      )}

      {step === "Projects" && (
        <StepProjects
          basicInfo={basicInfo}
          projects={projects}
          onChange={setProjects}
          onBack={() => setStep("Upload")}
          onNext={() => setStep("Preferences")}
        />
      )}

      {step === "Preferences" && (
        <StepPreferences
          data={preferences}
          onChange={setPreferences}
          onBack={() => setStep("Projects")}
          onFinish={handleFinish}
          saving={saving}
        />
      )}
    </div>
  );
}
