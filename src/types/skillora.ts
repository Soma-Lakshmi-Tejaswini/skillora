export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type WorkMode = 'Remote' | 'Hybrid' | 'On-site' | 'Any';
export type ApplicationStatus =
  | 'Saved'
  | 'Applied'
  | 'Assessment'
  | 'Interview'
  | 'Selected'
  | 'Rejected';

export type SkillSource = 'Self-Reported' | 'AI-Assessed' | 'Project-Verified';

export interface SkillRecord {
  id: string;
  name: string;
  category: string;
  level: number; // 0 - 100
  proficiencyLabel: 'Foundational' | 'Intermediate' | 'Proficient' | 'Advanced';
  source: SkillSource;
  verifiedCount: number;
  lastUpdated: string;
}

export interface CertificationRecord {
  id: string;
  title: string;
  issuer: string;
  issueDate: string;
  credentialType: 'Official Certification';
  credentialId?: string;
}

export interface CareerRecommendation {
  role: string;
  matchScore: number;
  fitSummary: string;
  whyRecommended: string[];
  coreSkills: string[];
  entryOutlook: string;
  roadmapPhases?: {
    phase: string;
    focus: string;
    outcome: string;
  }[];
}

export interface DiscoveryQaTurn {
  role: 'ai' | 'user';
  content: string;
  quickOptions?: string[];
}

export interface DiscoveryInteractiveResponse {
  question: string;
  quickOptions: string[];
  questionNumber: number;
  readyToSynthesize: boolean;
}

export interface DiscoveryResult {
  completedAt: string;
  mode?: 'stuck-interactive' | 'clear-role-assessment';
  selectedRolesAnalyzed?: string[];
  personalityArchetype: string;
  strengths: string[];
  weaknesses?: string[];
  growthAreas: string[];
  interestClusters: string[];
  interestAptitudeAnalysis?: string;
  technicalAbilitySummary?: string;
  nonTechnicalAbilitySummary?: string;
  recommendations: CareerRecommendation[];
  resumeInsights?: string;
}

export interface SimulationPath {
  careerTitle: string;
  estimatedMonthsToReady: number;
  readinessDelta: number;
  requiredSkills: string[];
  missingSkills?: string[];
  learningEffortBreakdown?: string;
  alternativeCareers?: string[];
  milestones: {
    stage: string;
    timeframe: string;
    focus: string;
    outcome: string;
  }[];
  opportunities: string[];
  challenges: string[];
  outlookNote: string;
}

export interface SimulationResult {
  generatedAt: string;
  scenarioSummary: string;
  weeklyHoursAssumed: number;
  paths: SimulationPath[];
  disclaimer: string;
}

export interface SkillGapItem {
  skill: string;
  currentLevel: number;
  targetLevel: number;
  priority: 'Critical' | 'High' | 'Moderate';
  reason: string;
  recommendedAction: string;
}

export interface SkillGapReport {
  targetRole: string;
  generatedAt: string;
  coveragePercent: number;
  strongSkills: string[];
  weakSkills: SkillGapItem[];
  missingSkills: SkillGapItem[];
  summary: string;
}

export interface RoadmapMilestone {
  id: string;
  phase: string;
  title: string;
  targetSkills: string[];
  tasks: {
    id: string;
    title: string;
    durationHours: number;
    resourceHint: string;
    completed: boolean;
  }[];
}

export interface StudyScheduleBlock {
  day: string;
  focus: string;
  hours: number;
  activityType: 'Theory' | 'Coding Practice' | 'Project Lab' | 'Review';
}

export interface LearningVideoItem {
  id: string;
  title: string;
  channelOrPlatform: string;
  topic: string;
  phaseTitle: string;
  durationLabel: string;
  searchQuery: string;
  watched: boolean;
}

export interface RoadmapPracticeSession {
  id: string;
  phaseTitle: string;
  skillFocus: string;
  prompt: string;
  starterHint: string;
  keyConcepts: string[];
  lastAnswer?: string;
  lastScore?: number;
  lastPassed?: boolean;
  lastFeedback?: string;
  completed: boolean;
}

export interface LearningRoadmap {
  targetRole: string;
  horizonDays: number;
  weeklyHours: number;
  generatedAt: string;
  overview: string;
  milestones: RoadmapMilestone[];
  weeklySchedule: StudyScheduleBlock[];
  learningVideos?: LearningVideoItem[];
  practiceSession?: RoadmapPracticeSession | null;
  adaptiveNote?: string;
  lastAdaptedAt?: string;
  recommendedNextTopics?: string[];
}

export interface ChallengeItem {
  id: string;
  title: string;
  category: 'Coding' | 'Aptitude' | 'Technical' | 'Problem-Solving';
  difficulty: ExperienceLevel;
  targetSkill: string;
  prompt: string;
  starterHint: string;
  evaluationCriteria: string[];
  createdAt: string;
}

export interface ChallengeEvaluation {
  challengeId: string;
  challengeTitle: string;
  targetSkill: string;
  category: ChallengeItem['category'];
  difficulty: ExperienceLevel;
  submittedAnswer: string;
  score: number;
  passed: boolean;
  feedbackSummary: string;
  mistakeExplanations: string[];
  improvementSteps: string[];
  skillDelta: number;
  evaluatedAt: string;
}

export interface LabProject {
  id: string;
  title: string;
  level: ExperienceLevel;
  targetRole: string;
  description: string;
  objectives?: string[];
  technologies: string[];
  milestones: {
    id: string;
    title: string;
    guidance: string;
    completed: boolean;
  }[];
  status: 'Planned' | 'In Progress' | 'Submitted' | 'Evaluated';
  submissionNotes?: string;
  submissionCodeOrRepo?: string;
  aiFeedback?: {
    score: number;
    strengths: string[];
    improvements: string[];
    skillsDemonstrated: string[];
    evaluatedAt: string;
  };
  guideHistory?: ProjectGuideEntry[];
  addedToPortfolio: boolean;
  isCustom?: boolean;
  createdAt: string;
}

export interface ProjectSuggestionItem {
  id: string;
  title: string;
  level: ExperienceLevel;
  focusArea: string;
  summary: string;
  matchedInterests: string[];
  technologies: string[];
  estimatedDuration: string;
}

export interface ProjectGuideEntry {
  id: string;
  question: string;
  guidance: string;
  stepsOrCode: string[];
  createdAt: string;
}

export interface PortfolioProfile {
  headline: string;
  bio: string;
  featuredProjectIds: string[];
  highlights: string[];
  lastGeneratedAt: string;
}

export interface ResumeJobMatchResult {
  targetRole: string;
  companyName?: string;
  matchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  tailoringSuggestions: string[];
  analyzedAt: string;
}

export interface GeneratedResumeDraft {
  headline: string;
  summary: string;
  skillsSection: string[];
  educationLine: string;
  projectBullets: { title: string; bullets: string[] }[];
  certificationsLine: string;
  fullMarkdown: string;
  generatedAt: string;
}

export interface ResumeProfile {
  fileName?: string;
  rawText: string;
  extractedSkills: string[];
  extractedExperience: string[];
  atsScore: number;
  missingKeywords: string[];
  suggestions: string[];
  strengths: string[];
  jobMatch?: ResumeJobMatchResult | null;
  generatedDraft?: GeneratedResumeDraft | null;
  updatedAt: string;
}

export interface CoverLetterRecord {
  id: string;
  company: string;
  targetRole: string;
  jobDescriptionSnippet: string;
  content: string;
  tone: 'Professional' | 'Enthusiastic' | 'Concise';
  createdAt: string;
  updatedAt: string;
}

export interface GroundedSourceLink {
  title: string;
  uri: string;
}

export type OpportunityKind =
  | 'Internship'
  | 'Fresher Job'
  | 'Entry-Level Job'
  | 'Hackathon'
  | 'Competition'
  | 'Scholarship'
  | 'Workshop';

export interface OpportunityItem {
  id: string;
  title: string;
  organization: string;
  opportunityType: OpportunityKind;
  category: string;
  location: string;
  workMode: Exclude<WorkMode, 'Any'>;
  experienceLevel: ExperienceLevel;
  requiredSkills: string[];
  preferredSkills: string[];
  compensationOrRange: string;
  deadlineLabel: string;
  summary: string;
  eligibilityNote: string;
  sourceUrl?: string;
  sourceBoard?: string;
  sourceKind?: 'live-board' | 'web-search' | 'user-added' | 'sample-demo';
  isUserAdded?: boolean;
  groundedFromSearch?: boolean;
}

export interface OpportunityMatchAnalysis {
  opportunityId: string;
  matchScore: number;
  eligible: boolean;
  eligibilityVerdict: string;
  matchingReasons: string[];
  matchedSkills: string[];
  missingSkills: string[];
  resumeTips: string[];
  coverLetterDraft?: string;
  analyzedAt: string;
}

export interface ApplicationRecord {
  id: string;
  opportunityId: string;
  title: string;
  organization: string;
  opportunityType: OpportunityItem['opportunityType'];
  status: ApplicationStatus;
  matchScore: number;
  sourceUrl?: string;
  updatedAt: string;
  appliedAt?: string;
  deadlineDate?: string;
  interviewDate?: string;
  notes: string;
}

export type InterviewRoundType = 'Technical' | 'HR' | 'Behavioral';

export interface InterviewEvaluation {
  id?: string;
  sessionId?: string;
  questionNumber?: number;
  question: string;
  interviewType: InterviewRoundType;
  difficulty?: ExperienceLevel;
  targetRole: string;
  userAnswer: string;
  accuracyScore: number;
  relevanceScore?: number;
  communicationScore?: number;
  problemSolvingScore?: number;
  clarityScore: number;
  confidenceScore: number;
  overallScore: number;
  voiceTranscriptUsed?: boolean;
  strengths: string[];
  improvements: string[];
  modelAnswerOutline: string;
  prepPlan: string[];
  evaluatedAt: string;
}

export interface JourneyEvent {
  id: string;
  timestamp: string;
  dayLabel: string;
  pillar:
    | 'Discovery'
    | 'Simulation'
    | 'Assessment'
    | 'Learning'
    | 'Project Lab'
    | 'Portfolio'
    | 'Resume'
    | 'Opportunities'
    | 'Interview'
    | 'Peers'
    | 'Profile';
  title: string;
  description: string;
  readinessSnapshot: number;
}

export interface PeerProfile {
  id: string;
  name: string;
  degree: string;
  year: string;
  careerGoal: string;
  skills: string[];
  interests: string[];
  openToCollaborate?: boolean;
  contactShareConsent?: boolean;
  contactEmail?: string;
}

export interface TeamInvitation {
  id: string;
  direction: 'outgoing' | 'incoming';
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  projectTheme: string;
  proposedRole: string;
  message: string;
  status: 'Pending' | 'Accepted' | 'Declined';
  createdAt: string;
  respondedAt?: string;
}

export interface TeamFormationProposal {
  id: string;
  projectTheme: string;
  synergySummary: string;
  roleAssignments: {
    memberName: string;
    role: string;
    requiredSkills: string[];
    contribution: string;
  }[];
  createdAt: string;
}

export interface MentorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendedActions?: string[];
  timestamp: string;
}

export interface NextBestAction {
  title: string;
  rationale: string;
  targetPage: PageId;
  ctaLabel: string;
  priority: 'Immediate' | 'Recommended' | 'Growth';
  updatedAt: string;
}

export interface ReadinessHistoryEntry {
  timestamp: string;
  score: number;
  reason: string;
}

export interface ReadinessBreakdown {
  overallScore: number;
  previousScore: number;
  delta: number;
  changeReason: string;
  assessmentComponent: number;
  projectComponent: number;
  skillCoverageComponent: number;
  learningComponent: number;
  interviewComponent: number;
  resumeComponent: number;
  portfolioComponent: number;
  strengths: string[];
  weaknesses: string[];
  recommendedActions: string[];
  formulaDescription: string;
  disclaimer: string;
}

export type AlertCategory =
  | 'Opportunity Match'
  | 'Deadline Reminder'
  | 'Upcoming Interview'
  | 'Missing Qualification'
  | 'Learning Reminder'
  | 'Skill Improvement'
  | 'Readiness Milestone'
  | 'Team Collaboration';

export interface SmartAlert {
  id: string;
  key: string;
  category: AlertCategory;
  severity: 'High' | 'Medium' | 'Info';
  title: string;
  message: string;
  actionLabel?: string;
  targetPage?: PageId;
  read: boolean;
  dismissed: boolean;
  createdAt: string;
}

export interface AlertPreferences {
  opportunityMatches: boolean;
  deadlinesAndInterviews: boolean;
  learningReminders: boolean;
  readinessAndSkills: boolean;
}

export interface AgentExecutionRecord {
  agentId: string;
  number: number;
  name: string;
  pillar: string;
  responsibility: string;
  status: 'Idle' | 'Ready' | 'Completed';
  runCount: number;
  lastTask?: string;
  lastResultSummary?: string;
  lastRunAt?: string;
}

export type EducationStage =
  | 'Class 10'
  | 'Intermediate (11th-12th)'
  | 'Undergraduate'
  | 'Graduate';

export interface StreamPathOption {
  streamName: string;
  fitScore: number;
  summary: string;
  recommendedSubjects: string[];
  targetDegrees: string[];
  emergingCareers: string[];
  recommendedCertifications: string[];
}

export interface StreamExplorerResult {
  educationStage: EducationStage;
  favoriteSubjects: string[];
  careerAspiration: string;
  recommendations: StreamPathOption[];
  guidanceNote: string;
  generatedAt: string;
}

export interface LinkedInEnhancement {
  headline: string;
  aboutSummary: string;
  featuredSkills: string[];
  experienceBullets: string[];
  profileChecklist: string[];
  networkingTip: string;
  generatedAt: string;
}

export interface OpenSourceRepoSuggestion {
  repoName: string;
  focusArea: string;
  starterTask: string;
  techStack: string[];
  whyItFits: string;
}

export interface ProjectDocBundle {
  readmeMarkdown: string;
  openSourceMatches: OpenSourceRepoSuggestion[];
  generatedAt: string;
}

export interface CompanyInsightReport {
  companyOrSector: string;
  roleTitle: string;
  demandOutlook: string;
  keyTechStack: string[];
  interviewFocus: string[];
  preparationTips: string[];
  compensationBenchmark: string;
  generatedAt: string;
}

export interface WeeklyActionItem {
  id: string;
  category: 'Learning' | 'Project' | 'Opportunity' | 'Identity';
  title: string;
  durationLabel: string;
  targetPage: PageId;
  completed: boolean;
}

export interface WeeklyCareerActionPlan {
  weekLabel: string;
  focusSummary: string;
  items: WeeklyActionItem[];
  generatedAt: string;
}

export interface StudentTwin {
  id: string;
  email: string;
  name: string;
  onboarded: boolean;
  openToCollaborate: boolean;
  contactShareConsent?: boolean;
  education: string;
  educationStage?: EducationStage;
  degree: string;
  year: string;
  experienceLevel: ExperienceLevel;
  careerGoal: string;
  interests: string[];
  preferredLocation: string;
  preferredWorkMode: WorkMode;
  weeklyStudyHours: number;
  skills: SkillRecord[];
  officialCertifications: CertificationRecord[];
  discoveryResult: DiscoveryResult | null;
  streamExplorerResult?: StreamExplorerResult | null;
  simulationResult: SimulationResult | null;
  skillGapReport: SkillGapReport | null;
  roadmap: LearningRoadmap | null;
  activeChallenge: ChallengeItem | null;
  challengeHistory: ChallengeEvaluation[];
  projects: LabProject[];
  projectSuggestions?: ProjectSuggestionItem[];
  projectDocs?: Record<string, ProjectDocBundle>;
  portfolio: PortfolioProfile | null;
  resumeProfile?: ResumeProfile | null;
  linkedinProfile?: LinkedInEnhancement | null;
  coverLetters?: CoverLetterRecord[];
  shareSlug?: string;
  isPubliclyShared?: boolean;
  opportunities: OpportunityItem[];
  opportunitySearchRole?: string;
  opportunitySearchSources: GroundedSourceLink[];
  opportunityAnalyses: Record<string, OpportunityMatchAnalysis>;
  companyInsights?: Record<string, CompanyInsightReport>;
  applications: ApplicationRecord[];
  interviewHistory: InterviewEvaluation[];
  journeyLog: JourneyEvent[];
  teamProposals: TeamFormationProposal[];
  teamInvitations?: TeamInvitation[];
  mentorHistory: MentorMessage[];
  weeklyActionPlan?: WeeklyCareerActionPlan | null;
  notifications?: SmartAlert[];
  alertPreferences?: AlertPreferences;
  agentExecutionLogs?: AgentExecutionRecord[];
  nextBestAction: NextBestAction;
  readiness: ReadinessBreakdown;
  readinessHistory?: ReadinessHistoryEntry[];
  updatedAt: string;
}

export interface PublicSharedProfile {
  shareSlug: string;
  name: string;
  degree: string;
  year: string;
  experienceLevel: ExperienceLevel;
  careerGoal: string;
  interests: string[];
  preferredLocation: string;
  preferredWorkMode: WorkMode;
  readiness: ReadinessBreakdown;
  portfolio: PortfolioProfile | null;
  skills: SkillRecord[];
  officialCertifications: CertificationRecord[];
  projects: Array<{
    id: string;
    title: string;
    level: ExperienceLevel;
    targetRole: string;
    description: string;
    technologies: string[];
    status: LabProject['status'];
    aiFeedback?: LabProject['aiFeedback'];
  }>;
  challengeCount: number;
  recentChallenges: Array<{
    challengeTitle: string;
    targetSkill: string;
    category: ChallengeItem['category'];
    score: number;
    passed: boolean;
    evaluatedAt: string;
  }>;
  journeyHighlights: JourneyEvent[];
  updatedAt: string;
}

export type PageId =
  | 'landing'
  | 'auth'
  | 'onboarding'
  | 'dashboard'
  | 'discovery'
  | 'discovery-stuck'
  | 'discovery-clear'
  | 'simulator'
  | 'assessment'
  | 'roadmap'
  | 'project-lab'
  | 'passport'
  | 'portfolio'
  | 'resume'
  | 'journey'
  | 'opportunities'
  | 'applications'
  | 'interview'
  | 'peers'
  | 'alerts'
  | 'agents'
  | 'mentor'
  | 'settings';

export interface AgentDescriptor {
  id: string;
  number: number;
  name: string;
  pillar: string;
  responsibility: string;
  endpoint: string;
}
