import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ApplicantScheduling } from "./ApplicantScheduling";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, MessageSquare, Pencil, ChevronsUpDown, Check, Calendar as CalendarIcon, Video, Clock, Loader2, Smartphone, RefreshCw, X, FileText, History, RotateCcw, Lock, CheckCircle2, AlertCircle, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
// import { Button } from "@/components/ui/button";
// import { Badge } from "@/components/ui/badge";
// import { Edit, MessageSquare, Pencil, ChevronsUpDown, Check } from "lucide-react";
// import { StatusBadge } from "./StatusBadge";
import { InlineEditModal } from "./InlineEditModal";
import { TransitionsModal } from "./TransitionsModal";
import { InterviewDetailsModal } from "./InterviewDetailsModal";
import { CfrFeedbackModal, computeCfrAnswerStatus, type CfrAnswerStatus } from "./CfrFeedbackModal";
// import { ApplicantCommentsModal } from "./ApplicantCommentsModal";
// import { Calendar } from "lucide-react";
// import {
//   Popover,
//   PopoverContent,
//   PopoverTrigger,
// } from "@/components/ui/popover";
// import {
//   Command,
//   CommandEmpty,
//   CommandGroup,
//   CommandInput,
//   CommandItem,
//   CommandList,
// } from "@/components/ui/command";
import { EditableCell } from "./applicant-table/EditableCell";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { getFriendlyErrorMessage } from "@/utils/errorUtils";
import {
  updateStudent,
  getStudentById,
  API_MAP,
  submitFinalDecision,
  getBlocksByDistrict,
  getDistrictsByState,
  getPartnerById,
  getDonorById,
  getAllCasts,
  getAllQualification,
  getAllStatus,
  getAllSchools,
  getCampusesApi,
  getAllQuestionSets,
  getAllStages,
  getStatusesByStageId,
  getAllPartners,
  getAllDonors,
  getAllStates,
  getFeedbacks,
  scheduleInterview,
  getMyAvailableSlots,
  getInterviewByStudentId,
  getAllSlots,
  getQuestionsBySetType,
  cancelScheduledInterview,
  updateScheduledInterview,
  getStudentDataByEmail,
  getStudentDataByPhone,
  getAvailableTemplates,
  resetStudentData,
  getInterviewQuestions,
  getSchedulingHistory,
  type CompleteStudentData,
} from "@/utils/api";
import { InlineSubform } from "@/components/Subform";
import { ContextualHelpWidget } from "@/components/onboarding/ContextualHelpWidget";
// import { Input } from "@/components/ui/input";
// import { cn } from "@/lib/utils";
// import StageDropdown, {
//   STAGE_STATUS_MAP,
// } from "./applicant-table/StageDropdown";
// import { Value } from "@radix-ui/react-select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  initClient,
  signIn,
  isSignedIn,
  createCalendarEvent,
  deleteCalendarEvent,
  formatDateTimeForCalendar,
} from "@/utils/googleCalendar";
import { useReferenceData } from "@/hooks/useReferenceData";
import { ScheduleInterviewModal } from "@/components/ScheduleInterviewModal";

const normalizeCfrQna = (value: any): any[] => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const getCfrQnaFromRound = (round: any): any[] => {
  const candidates = [
    round?.qna,
    round?.detailed_feedback?.qna,
    round?.cfr_feedback?.qna,
  ];
  return candidates.map(normalizeCfrQna).find((qna) => qna.length > 0) || [];
};

const HistoryCommentCell = ({ comments }: { comments?: string | null }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const comment = comments?.trim() || "—";
  // Keep the toggle visible for comments that can be clipped by the two-line
  // preview. Sentence parsing is intentionally avoided here because numbered
  // comments (for example, "1. ...") can be mistaken for a complete sentence.
  const isLong = comment !== "—" && (comment.length > 60 || comment.includes("\n"));

  return (
    <div className="min-w-[220px] max-w-[280px] whitespace-normal break-words">
      <div className={isExpanded ? "" : "line-clamp-2"}>
        {comment}
      </div>
      {isLong && (
        <button
          type="button"
          className="mt-1 text-xs font-medium text-blue-600 hover:text-blue-800"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((expanded) => !expanded)}
        >
          {isExpanded ? "Read less" : "Read more"}
        </button>
      )}
    </div>
  );
};

const getCfrQnaFromSchedule = (schedule: any): any[] => {
  const candidates = [
    schedule?.qna,
    schedule?.cfr_qna,
    schedule?.cultural_fit_qna,
    schedule?.cultural_fit_round?.qna,
    schedule?.interview_cultural_fit_round?.qna,
    Array.isArray(schedule?.interview_cultural_fit_round)
      ? schedule.interview_cultural_fit_round.find((round: any) => Array.isArray(round?.qna))?.qna
      : undefined,
  ];
  return candidates.map(normalizeCfrQna).find((qna) => qna.length > 0) || [];
};

// Component to display schedule information in compact format (similar to audit info)
const ScheduleInfoDisplay = ({ row }: any) => {
  const schedules = row.schedule_info;

  // If no schedule info, display a message
  if (!schedules || schedules === "—" || schedules === "No schedule available") {
    return <div className="text-xs text-muted-foreground">—</div>;
  }

  // If schedules is an empty array
  if (Array.isArray(schedules) && schedules.length === 0) {
    return <div className="text-xs text-muted-foreground">—</div>;
  }

  // Ensure schedules is an array
  const scheduleArray = Array.isArray(schedules) ? schedules : [schedules];

  return (
    <div className="text-xs leading-tight space-y-2">
      {scheduleArray.map((schedule: any, index: number) => {
        // The API returns fields directly on the schedule object (not nested in slot_details)
        const date = schedule.date || "—";
        const startTime = schedule.start_time || "—";
        const endTime = schedule.end_time || "—";
        const createdBy = schedule.created_by || "—";
        const studentName = schedule.student_name || "—";
        const interviewerName = schedule.interviewer_name || "—";
        const interviewerEmail = schedule.interviewer_email || "—";
        const meetingLink = schedule.meeting_link || "";
        // const status = schedule.status || "—";

        return (
          <div key={index} className={index > 0 ? "pt-2 border-t border-gray-200" : ""}>
            <div className="mb-0.5">
              <span className="font-semibold">Student:</span> {studentName}
            </div>
            <div className="mb-0.5">
              <span className="font-semibold">Date:</span> {date} ({startTime} - {endTime})
            </div>
            <div className="mb-0.5">
              <span className="font-semibold">Scheduled By:</span> {createdBy}
            </div>
            <div className="mb-0.5">
              <span className="font-semibold">Interviewer:</span> {interviewerName} ({interviewerEmail})
            </div>
            {/* <div className="mb-0.5">
              <span className="font-semibold">Status:</span> {status}
            </div> */}
            {meetingLink && (
              <div>
                <span className="font-semibold">Meet Link:</span>{" "}
                <a
                  href={meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  Join Meeting
                </a>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Component to handle the Final Note UI
const FinalNoteSection = ({ currentApplicant, canEditApplicantDetails, handleFinalDecisionUpdate }: any) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const initialNote = currentApplicant?.final_decisions?.[0]?.final_notes || "";

  const handleEdit = () => {
    setDraft(initialNote);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const handleSave = async () => {
    setIsUpdating(true);
    const saved = await handleFinalDecisionUpdate("final_notes", draft);
    setIsUpdating(false);
    if (saved) {
      setIsEditing(false);
    }
  };

  // Truncate logic
  const maxLength = 100;
  const shouldTruncate = initialNote.length > maxLength;
  const displayNote = (shouldTruncate && !isExpanded) 
    ? initialNote.slice(0, maxLength) + "..."
    : initialNote;

  return (
    <div className="lg:col-span-2 sm:col-span-2 col-span-1 w-full min-w-0 overflow-hidden">
      <div className="flex justify-between items-center mb-1">
        <label className="text-sm font-medium text-muted-foreground block">Final Note</label>
        {!isEditing && canEditApplicantDetails && (
          <Button variant="ghost" size="icon" onClick={handleEdit} disabled={isUpdating} className="h-8 w-8 text-blue-600 hover:text-blue-800 hover:bg-blue-50" title="Edit note">
            {isUpdating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
          </Button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2 mt-1">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            className="w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
            placeholder="Enter final notes here..."
          />
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={handleCancel} disabled={isUpdating}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={isUpdating}>
              Save
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-1 text-sm text-gray-700">
          {initialNote ? (
            <div>
              <p className="whitespace-pre-wrap break-words">{displayNote}</p>
              {shouldTruncate && (
                <button 
                  onClick={() => setIsExpanded(!isExpanded)} 
                  className="text-blue-600 hover:underline mt-2 p-0 h-auto font-medium"
                >
                  {isExpanded ? "Show less" : "Read more"}
                </button>
              )}
            </div>
          ) : (
            <p className="text-gray-400 italic">No final note</p>
          )}
        </div>
      )}
    </div>
  );
};


interface ApplicantModalProps {
  applicant: any;
  isOpen: boolean;
  onClose: () => void;
}

export function ApplicantModal({
  applicant,
  isOpen,
  onClose,
}: ApplicantModalProps) {
  const { toast } = useToast();
  const { hasEditAccess, isAdmin, user } = usePermissions();
  const isTeamUser = useMemo(() => {
    const roleName = String(user?.role_name || "").trim().toLowerCase();
    return Number(user?.user_role_id) === 3 || roleName === "team";
  }, [user?.role_name, user?.user_role_id]);
  const canEditApplicantDetails = hasEditAccess && !isTeamUser;
  const [currentApplicant, setCurrentApplicant] = useState(applicant);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showTransitionsModal, setShowTransitionsModal] = useState(false);
  const [transitionsData, setTransitionsData] = useState<any>(null);
  // const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeSchedulingAccordion, setActiveSchedulingAccordion] = useState<string>("");
  const [joiningDate, setJoiningDate] = useState("");
  const [districtOptions, setDistrictOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [blockOptions, setBlockOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [isLoadingDistricts, setIsLoadingDistricts] = useState(false);
  const [isLoadingBlocks, setIsLoadingBlocks] = useState(false);

  // Schedule interview states
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleRoundType, setScheduleRoundType] = useState<"LR" | "CFR" | null>(null);
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [schedulingInProgress, setSchedulingInProgress] = useState(false);
  const [isGoogleSignedIn, setIsGoogleSignedIn] = useState(false);
  const [rescheduleData, setRescheduleData] = useState<{
    scheduleId: number;
    roundType: "LR" | "CFR";
    googleEventId?: string;
    oldSlotId?: number;
  } | null>(null);

  const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
  const [showTemplatesInfo, setShowTemplatesInfo] = useState(false);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  // Reset student data states
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // History modal states
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [historyTab, setHistoryTab] = useState<"round-results" | "schedule-activity">("round-results");
  const [archivedSchedulingHistory, setArchivedSchedulingHistory] = useState<any[]>([]);
  const [isLoadingArchivedSchedulingHistory, setIsLoadingArchivedSchedulingHistory] = useState(false);
  const [schedulingHistoryError, setSchedulingHistoryError] = useState(false);
  const [expandedScheduleRemarks, setExpandedScheduleRemarks] = useState<Set<string>>(new Set());


  // Interview details modal states
  const [showInterviewDetailsModal, setShowInterviewDetailsModal] = useState(false);
  const [interviewDetailsRoundType, setInterviewDetailsRoundType] = useState<"LR" | "CFR" | null>(null);
  const [liveScheduleData, setLiveScheduleData] = useState<any[]>([]);
  const [isLoadingSchedules, setIsLoadingSchedules] = useState(false);
  const [hasLoadedScheduleData, setHasLoadedScheduleData] = useState(false);
  const [studentViewPhone, setStudentViewPhone] = useState("");
  const [studentViewData, setStudentViewData] = useState<CompleteStudentData | null>(null);
  const [showStudentPreviewDialog, setShowStudentPreviewDialog] = useState(false);
  const [showEmbeddedStudent, setShowEmbeddedStudent] = useState(false);
  const [iframeSrc, setIframeSrc] = useState("");
  const [isCfrFeedbackModalOpen, setIsCfrFeedbackModalOpen] = useState(false);
  const [selectedCfrRow, setSelectedCfrRow] = useState<any>(null);
  const [cfrApiQuestions, setCfrApiQuestions] = useState<any[]>([]);
  const [isLoadingCfrQuestions, setIsLoadingCfrQuestions] = useState(false);
  const cfrQuestionsFetchAttemptedRef = useRef(false);
  const cfrQuestionsLoadedRef = useRef(false);
  const cfrQuestionsStudentRef = useRef<number | null>(null);
  const [isPendingQuestionsExpanded, setIsPendingQuestionsExpanded] = useState(true);
  const studentPreviewStorageKeys = useMemo(() => [] as string[], []);
  const studentPreviewStorageBackupRef = useRef<Record<string, string | null> | null>(null);
  const isExamSessionCompleted = useCallback((session: any) => {
    const status = String(session?.status || "").toLowerCase();
    return Boolean(
      session?.is_passed === true ||
      session?.submitted_at ||
      session?.completed_at ||
      status.includes("pass") ||
      status.includes("complete"),
    );
  }, []);

  const clearStudentPreviewLocalStorage = useCallback(() => {
    try {
      const backup = studentPreviewStorageBackupRef.current;

      if (backup) {
        studentPreviewStorageKeys.forEach((key) => {
          const value = backup[key];
          if (value === null) {
            localStorage.removeItem(key);
          } else {
            localStorage.setItem(key, value);
          }
        });
        studentPreviewStorageBackupRef.current = null;
        return;
      }

      // Fallback when backup is unavailable.
      studentPreviewStorageKeys.forEach((k) => localStorage.removeItem(k));
    } catch (err) {
      // swallow errors — localStorage may be unavailable in some environments
      console.warn("Failed to clear student preview localStorage", err);
    }
  }, [studentPreviewStorageKeys]);

  // ✅ OPTIMIZATION: Use useReferenceData hook for cached reference data
  const {
    campusList,
    schoolList,
    currentstatusList,
    religionList,
    questionSetList,
    qualificationList,
    castList,
    partnerList,
    donorList,
    stateList: globalStateList,
    fetchAllReferenceData,
    // Individual fetch functions for on-demand loading
    fetchCampuses,
    fetchSchools,
    fetchCurrentStatuses,
    fetchStages: fetchStagesFromHook,
    fetchReligions,
    fetchQualifications,
    fetchCasts,
    fetchPartners,
    fetchDonors,
    fetchStates,
    fetchQuestionSets,
  } = useReferenceData();

  // Additional lists needed by ApplicantModal
  const [stageList, setStageList] = useState<any[]>([]);
  const [lrCfrStatusOptions, setLrCfrStatusOptions] = useState<string[]>([]);

  // LR and CFR share the backend Interview stage. Load its statuses from the
  // reference endpoint so the round dropdowns stay in sync with backend values.
  useEffect(() => {
    let cancelled = false;
    getStatusesByStageId(4)
      .then((statuses: any[]) => {
        if (cancelled) return;
        const names = statuses
          .map((status: any) => String(status?.status_name || status?.current_status_name || status?.name || "").trim())
          .filter(Boolean);
        setLrCfrStatusOptions([...new Set(names)]);
      })
      .catch((error) => {
        console.error("Failed to fetch Learning/Cultural Fit statuses:", error);
        if (!cancelled) setLrCfrStatusOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const getRoundStatusOptions = (round: "learning" | "cultural") => {
    return lrCfrStatusOptions
      .filter((status) => {
        const normalized = status.toLowerCase();
        if (normalized === "call booked") return false;
        if (round === "learning") {
          return !normalized.includes("culture") && !normalized.includes("fit") && !normalized.includes("cfr");
        }
        return !normalized.includes("learning");
      })
      .map((status) => ({ value: status, label: status }));
  };

  // State for fetched partner and donor names (fallback when backend doesn't provide them)
  const [partnerName, setPartnerName] = useState<string | null>(null);
  const [donorName, setDonorName] = useState<string | null>(null);

  // Refs to track previous values and prevent unnecessary API calls
  const prevStateRef = useRef<string | null>(null);
  const prevDistrictRef = useRef<string | null>(null)

  const [openComboboxes, setOpenComboboxes] = useState({
    state: false,
    district: false,
    block: false,
  });

  // Email validation states
  const [emailExists, setEmailExists] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [emailError, setEmailError] = useState<string>("");

  // ✅ Transform globalStateList to stateList format (MUST be before stateOptions)
  const stateList = useMemo(() => {
    if (!Array.isArray(globalStateList)) return [];
    return globalStateList;
  }, [globalStateList]);

  // Transform props data to the format expected by the component
  const castes = useMemo(() =>
    (castList || []).map((c: any) => ({
      value: c.id?.toString(),
      label: c.category_name || c.cast_name,
    })), [castList]);

  const qualifications = useMemo(() =>
    (qualificationList || []).map((q: any) => ({
      value: q.id?.toString(),
      label: q.qualification_name,
    })), [qualificationList]);

  const currentWorks = useMemo(() =>
    (currentstatusList || []).map((w: any) => ({
      value: w.id?.toString(),
      label: w.current_status_name,
    })), [currentstatusList]);

  const schools = useMemo(() =>
    (schoolList || []).map((c: any) => ({
      value: c.id?.toString(),
      label: c.school_name,
    })), [schoolList]);

  const campus = useMemo(() =>
    (campusList || []).map((c: any) => ({
      value: c.id?.toString(),
      label: c.campus_name,
    })), [campusList]);

  const preferredCampusDisplay = useMemo(() => {
    const pc =
      currentApplicant?.preferred_campus ??
      currentApplicant?.preferred_campus_name ??
      currentApplicant?.preferred_campus_id ??
      currentApplicant?.preferredCampus;

    if (!pc && pc !== 0) return "—";

    if (typeof pc === "object" && pc !== null) {
      return pc.campus_name || pc.name || "—";
    }

    const pcStr = String(pc).trim();
    if (
      !pcStr ||
      pcStr === "—" ||
      pcStr.toLowerCase() === "null" ||
      pcStr.toLowerCase() === "undefined"
    ) {
      return "—";
    }

    // Check if it matches an id in campus list
    const matchedById = campus.find((c: any) => String(c.value) === pcStr);
    if (matchedById?.label) return matchedById.label;

    // Check if it matches a name in campus list
    const matchedByName = campus.find(
      (c: any) => c.label?.toLowerCase() === pcStr.toLowerCase()
    );
    if (matchedByName?.label) return matchedByName.label;

    return pcStr;
  }, [
    currentApplicant?.preferred_campus,
    currentApplicant?.preferred_campus_name,
    currentApplicant?.preferred_campus_id,
    currentApplicant?.preferredCampus,
    campus,
  ]);

  const questionSets = useMemo(() =>
    (questionSetList || []).map((qs: any) => ({
      value: qs.id?.toString(),
      label: qs.name,
    })), [questionSetList]);

  const stages = useMemo(() =>
    (stageList || []).map((s: any) => ({
      id: s.id,
      name: s.stage_name || s.name,
    })), [stageList]);

  const partners = useMemo(() =>
    (partnerList || []).map((p: any) => ({
      value: p.id?.toString(),
      label: p.partner_name,
    })), [partnerList]);

  const donors = useMemo(() =>
    (donorList || []).map((d: any) => ({
      value: d.id?.toString(),
      label: d.donor_name,
    })), [donorList]);

  const stateOptions = useMemo(() => {
    if (!Array.isArray(stateList)) return [];
    return stateList;
  }, [stateList]);

  const graduationYearOptions = useMemo(() => [
    { value: "1", label: "1st Year" },
    { value: "2", label: "2nd Year" },
    { value: "3", label: "3rd Year" },
    { value: "4", label: "4th Year" },
    { value: "final", label: "Final Year" },
  ], []);

  const graduationModeOptions = useMemo(() => [
    { value: "Regular", label: "Regular" },
    { value: "Distance", label: "Distance" },
  ], []);

  const graduationYearDisplay = useMemo(() => {
    const value = String(currentApplicant?.graduation_year ?? "").trim().toLowerCase();
    const legacyValues: Record<string, string> = {
      "1st year": "1st Year",
      "2nd year": "2nd Year",
      "3rd year": "3rd Year",
      "4th year": "4th Year",
      "final year": "Final Year",
    };

    return graduationYearOptions.find((option) => option.value === value)?.label
      || legacyValues[value]
      || currentApplicant?.graduation_year
      || "—";
  }, [currentApplicant?.graduation_year, graduationYearOptions]);

  const graduationModeDisplay = useMemo(() => {
    const value = String(currentApplicant?.graduation_mode ?? "").trim().toLowerCase();
    if (value === "distance" || value === "only exam") return "Only Exam";
    if (value === "regular") return "Regular";
    return currentApplicant?.graduation_mode || "—";
  }, [currentApplicant?.graduation_mode]);

  const [datePickerOpen, setDatePickerOpen] = useState(false);

  // Confirmation dialog state for "Offer Sent"
  const [showOfferSentConfirmation, setShowOfferSentConfirmation] = useState(false);
  const [pendingOfferLetterValue, setPendingOfferLetterValue] = useState<string | null>(null);

  // ✅ OPTIMIZATION: Load reference data on-demand (only when user clicks edit on specific field)
  const ensureFieldDataLoaded = useCallback(async (field: string) => {
    switch (field) {
      case 'campus_id':
        if (campusList.length === 0) {
          await fetchCampuses();
        }
        break;
      case 'current_status_id':
        if (currentstatusList.length === 0) {
          await fetchCurrentStatuses();
        }
        break;
      case 'stage_id':
        if (stageList.length === 0) {
          try {
            const stagesData = await getAllStages();
            setStageList(stagesData || []);
          } catch (error) {
            console.error("Failed to fetch stages:", error);
            setStageList([]);
          }
        }
        break;
      case 'category_id':
      case 'cast_id':
        if (castList.length === 0) {
          await fetchCasts();
        }
        break;
      case 'qualification_id':
        if (qualificationList.length === 0) {
          await fetchQualifications();
        }
        break;
      case 'religion_id':
        if (religionList.length === 0) {
          await fetchReligions();
        }
        break;
      case 'partner_id':
        if (partnerList.length === 0) {
          await fetchPartners();
        }
        break;
      case 'donor_id':
        if (donorList.length === 0) {
          await fetchDonors();
        }
        break;
      case 'school_id':
        if (schoolList.length === 0) {
          await fetchSchools();
        }
        break;
      case 'state':
        if (globalStateList.length === 0) {
          await fetchStates();
        }
        break;
      case 'question_set_id':
        if (questionSetList.length === 0) {
          await fetchQuestionSets();
        }
        break;
      default:
        break;
    }
  }, [
    campusList.length,
    currentstatusList.length,
    stageList.length,
    castList.length,
    qualificationList.length,
    religionList.length,
    partnerList.length,
    donorList.length,
    schoolList.length,
    globalStateList.length,
    questionSetList.length,
    fetchCampuses,
    fetchCurrentStatuses,
    fetchCasts,
    fetchQualifications,
    fetchReligions,
    fetchPartners,
    fetchDonors,
    fetchSchools,
    fetchStates,
    fetchQuestionSets,
  ]);

  const buildStudentPreviewUrl = useCallback((
    route: string,
    identifiers: {
      phone?: string;
      email?: string;
      firstName?: string;
    },
  ) => {
    const params = new URLSearchParams({
      preview: "1",
    });

    if (identifiers.phone) {
      params.set("phone", identifiers.phone);
    }
    if (identifiers.email) {
      params.set("email", identifiers.email);
    }
    if (identifiers.firstName) {
      params.set("firstName", identifiers.firstName);
    }

    return `${route}?${params.toString()}`;
  }, []);

  // Check Google sign-in status
  useEffect(() => {
    const checkSignInStatus = async () => {
      try {
        await initClient();
        const signedIn = await isSignedIn();
        setIsGoogleSignedIn(signedIn);
      } catch (error) {
        console.error("Failed to check Google sign-in status:", error);
        setIsGoogleSignedIn(false);
      }
    };
    checkSignInStatus();
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const nextPhone =
      currentApplicant?.phone_number ||
      currentApplicant?.whatsapp_number ||
      applicant?.phone_number ||
      applicant?.whatsapp_number ||
      "";

    setStudentViewPhone(String(nextPhone || ""));
  }, [isOpen, currentApplicant?.phone_number, currentApplicant?.whatsapp_number, applicant?.phone_number, applicant?.whatsapp_number]);

  // Fetch schedule data from API
  const fetchScheduleData = useCallback(async () => {
    if (!currentApplicant?.id) {
      setLiveScheduleData([]);
      setHasLoadedScheduleData(true);
      return;
    }

    try {
      // Clear old data first to prevent stale data flash
      setLiveScheduleData([]);
      setIsLoadingSchedules(true);
      setHasLoadedScheduleData(false);
      const scheduleData = await getInterviewByStudentId(currentApplicant.id);
      setLiveScheduleData(scheduleData || []);
    } catch (error) {
      console.error("Failed to fetch schedule data:", error);
      setLiveScheduleData([]);
    } finally {
      setIsLoadingSchedules(false);
      setHasLoadedScheduleData(true);
    }
  }, [currentApplicant?.id]);

  // Fetch schedule data when modal opens or after scheduling
  useEffect(() => {
    if (isOpen && currentApplicant?.id) {
      fetchScheduleData();
    } else if (!isOpen) {
      // Reset schedule data when modal closes to prevent showing stale data
      setLiveScheduleData([]);
      setHasLoadedScheduleData(false);
    }
  }, [isOpen, currentApplicant?.id, refreshKey, fetchScheduleData]);

  // Fetch CFR interview questions to check unanswered status
  useEffect(() => {
    let isMounted = true;
    if (!isOpen) {
      return () => {
        isMounted = false;
      };
    }
    const studentId = currentApplicant?.id ?? null;
    const activeCfrRounds = (currentApplicant?.interview_cultural_fit_round || []).filter(
      (round: any) => round?.is_archived !== true
    );
    const hasExistingQna = activeCfrRounds.some(
      (round: any) => getCfrQnaFromRound(round).length > 0
    );

    if (cfrQuestionsStudentRef.current !== studentId) {
      cfrQuestionsStudentRef.current = studentId;
      cfrQuestionsFetchAttemptedRef.current = false;
      cfrQuestionsLoadedRef.current = false;
      setCfrApiQuestions([]);
    }

    // Fresh student: load the stage-4 catalog. Existing student: use only the
    // saved qna from the student API and do not mix in fresh questions.
    if (!hasExistingQna && !cfrQuestionsFetchAttemptedRef.current) {
      cfrQuestionsFetchAttemptedRef.current = true;
      setIsLoadingCfrQuestions(true);
      getInterviewQuestions(4)
        .then((res: any) => {
          if (!isMounted) return;
          const rawData = res?.data ?? res;
          const data = Array.isArray(rawData)
            ? rawData
            : Array.isArray(rawData?.questions)
              ? rawData.questions
              : Array.isArray(rawData?.data)
                ? rawData.data
                : Array.isArray(rawData?.interview_questions)
                  ? rawData.interview_questions
                  : [];
          setCfrApiQuestions(Array.isArray(data) ? data : []);
          cfrQuestionsLoadedRef.current = true;
        })
        .catch((err: any) => {
          console.error("Failed to load CFR questions:", err);
        })
        .finally(() => {
          if (isMounted) setIsLoadingCfrQuestions(false);
        });
    } else if (hasExistingQna) {
      setCfrApiQuestions([]);
      setIsLoadingCfrQuestions(false);
    }
    return () => {
      isMounted = false;
      // If the modal closes before the request completes, allow the next open
      // to retry instead of waiting for a full page refresh.
      if (!cfrQuestionsLoadedRef.current) {
        cfrQuestionsFetchAttemptedRef.current = false;
      }
    };
  }, [isOpen, currentApplicant?.id]);

  // ✅ Load QuestionSets API when modal opens
  // Always load if questionSetList is empty, as we may need it for display or editing
  useEffect(() => {
    const loadQuestionSets = async () => {
      if (isOpen && questionSetList.length === 0) {
        try {
          await fetchQuestionSets();
        } catch (error) {
          console.error('❌ Failed to load QuestionSets:', error);
        }
      }
    };
    loadQuestionSets();
  }, [isOpen, questionSetList.length, fetchQuestionSets]);

  // ✅ Load Schools API when modal opens
  // Always load if schools list is empty, as we may need it for display or editing
  useEffect(() => {
    const loadSchools = async () => {
      if (isOpen && schools.length === 0) {
        try {
          await fetchSchools();
        } catch (error) {
          console.error('❌ Failed to load Schools:', error);
        }
      }
    };
    loadSchools();
  }, [isOpen, schools.length, fetchSchools]);

  // ✅ Load Campuses API when modal opens
  // Always load if campusList is empty, as we need it for preferred campus and campus selection
  useEffect(() => {
    const loadCampuses = async () => {
      if (isOpen && campusList.length === 0) {
        try {
          await fetchCampuses();
        } catch (error) {
          console.error('❌ Failed to load Campuses:', error);
        }
      }
    };
    loadCampuses();
  }, [isOpen, campusList.length, fetchCampuses]);

  // Fetch available templates
  useEffect(() => {
    const fetchTemplates = async () => {
      if (isOpen) {
        setIsLoadingTemplates(true);
        try {
          const data = await getAvailableTemplates();
          setAvailableTemplates(data?.data || data || []);
        } catch (error) {
          console.error("Failed to fetch available templates:", error);
        } finally {
          setIsLoadingTemplates(false);
        }
      }
    };
    fetchTemplates();
  }, [isOpen]);


  // Fetch available slots when schedule modal opens
  const fetchAvailableSlots = useCallback(async (roundType: "LR" | "CFR") => {
    try {
      setSchedulingInProgress(true);

      // Allow all users to see all available slots
      const response = await getAllSlots({ slot_type: roundType, pageSize: 1000 });
      const allSlots = response.data || [];

      // Filter to show only available slots with future dates
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let slots = allSlots.filter((slot: any) => {
        const slotDate = new Date(slot.date);
        slotDate.setHours(0, 0, 0, 0);
        return slot.status === "Available" && slotDate >= today;
      });

      setAvailableSlots(slots);
    } catch (error) {
      console.error("Failed to fetch available slots:", error);
      toast({
        title: "Error",
        description: "Failed to load available slots",
        variant: "destructive",
      });
      setAvailableSlots([]);
    } finally {
      setSchedulingInProgress(false);
    }
  }, [toast]);

  // Handle opening schedule modal
  const handleOpenScheduleModal = useCallback(async (roundType: "LR" | "CFR") => {
    setScheduleRoundType(roundType);
    setIsScheduleModalOpen(true);
    await fetchAvailableSlots(roundType);
  }, [fetchAvailableSlots, currentApplicant]);

  // Handle schedule interview with Google Calendar integration
  const handleScheduleInterview = useCallback(async (
    slotId: number,
    studentId: number,
    studentEmail: string,
    studentName: string,
    interviewerEmail: string,
    interviewerName: string,
    date: string,
    startTime: string,
    endTime: string,
    topicName: string,
    adminEmail: string,
    adminName: string
  ) => {
    if (!currentApplicant) return;

    try {
      setSchedulingInProgress(true);

      // Check Google sign-in status
      if (!isGoogleSignedIn) {
        const signInSuccess = await signIn();
        if (!signInSuccess) {
          toast({
            title: "Google Sign-in Required",
            description: "Please sign in to Google to create calendar events",
            variant: "destructive",
          });
          return;
        }
        setIsGoogleSignedIn(true);
      }

      // Create Google Calendar event
      const eventTitle = `${topicName || scheduleRoundType} - Interview`;
      const eventDescription = `Interview for ${studentName}
Round: ${scheduleRoundType === "LR" ? "Learning Round" : "Cultural Fit Round"}
Student ID: ${studentId}
Topic: ${topicName}
Interviewer: ${interviewerName}`;

      const startDateTime = formatDateTimeForCalendar(date, startTime);
      const endDateTime = formatDateTimeForCalendar(date, endTime);

      // If rescheduling, delete the old calendar event first
      if (rescheduleData && rescheduleData.googleEventId) {
        try {
          await deleteCalendarEvent(rescheduleData.googleEventId);
        } catch (error) {
          console.error("Error deleting old calendar event:", error);
          // Show warning but continue with rescheduling
          toast({
            title: "Warning",
            description: "Could not remove old calendar event. Creating new event...",
            variant: "default",
          });
        }
      }

      const calendarEvent = await createCalendarEvent({
        summary: eventTitle,
        description: eventDescription,
        startDateTime,
        endDateTime,
        attendeeEmail: studentEmail || currentApplicant.email || "",
        studentName: studentName || `${currentApplicant.first_name} ${currentApplicant.last_name}`,
        attendees: [adminEmail, studentEmail, interviewerEmail].filter(Boolean),
      });

      if (!calendarEvent || !calendarEvent.success) {
        throw new Error("Failed to create calendar event");
      }

      if (!calendarEvent.meetLink) {
        throw new Error("Google Meet link was not created. Please reconnect Google Calendar and try again.");
      }

      // Check if this is a reschedule or new schedule
      if (rescheduleData) {
        // Reschedule existing interview
        await updateScheduledInterview(rescheduleData.scheduleId, {
          slot_id: slotId,
          title: eventTitle,
          description: eventDescription,
          meeting_link: calendarEvent.meetLink || "",
          google_event_id: calendarEvent.eventId,
        });

        toast({
          title: "Interview Rescheduled",
          description: `${scheduleRoundType} interview rescheduled successfully`,
        });
      } else {
        // Schedule new interview
        await scheduleInterview({
          slot_id: slotId,
          student_id: studentId,
          title: eventTitle,
          description: eventDescription,
          meeting_link: calendarEvent.meetLink || "",
          google_event_id: calendarEvent.eventId,
          created_by: "Admin" as const,
        });

        toast({
          title: "Interview Scheduled",
          description: `${scheduleRoundType} interview scheduled successfully`,
        });
      }

      // Close modal and refresh schedule data
      setIsScheduleModalOpen(false);
      setRescheduleData(null); // Clear reschedule data
      setRefreshKey(prev => prev + 1);
      
      // Fetch fresh schedule data
      await fetchScheduleData();
    } catch (error) {
      console.error("Failed to schedule interview:", error);
      toast({
        title: "Error",
        description:
          error instanceof Error && error.message
            ? error.message
            : rescheduleData
              ? "Failed to reschedule interview"
              : "Failed to schedule interview",
        variant: "destructive",
      });
    } finally {
      setSchedulingInProgress(false);
    }
  }, [currentApplicant, scheduleRoundType, isGoogleSignedIn, toast, fetchScheduleData, rescheduleData]);

  // Handle cancel schedule
  const handleCancelSchedule = useCallback(async (scheduleId: number) => {
    try {
      // Find the schedule to get google_event_id
      const scheduleToCancel = liveScheduleData.find(
        (s) => s.id === scheduleId || s.schedule_id === scheduleId
      );

      // Check Google sign-in status
      if (!isGoogleSignedIn) {
        const signInSuccess = await signIn();
        if (!signInSuccess) {
          toast({
            title: "Google Sign-in Required",
            description: "Please sign in to Google to remove calendar event",
            variant: "destructive",
          });
          return;
        }
        setIsGoogleSignedIn(true);
      }

      // Delete the calendar event first if google_event_id exists
      if (scheduleToCancel?.google_event_id) {
        try {
          await deleteCalendarEvent(scheduleToCancel.google_event_id);
        } catch (error) {
          console.error("Error deleting calendar event:", error);
          // Show warning but continue with cancellation
          toast({
            title: "⚠️ Warning",
            description: "Could not remove calendar event, but will cancel the interview.",
            variant: "default",
            className: "border-orange-500 bg-orange-50 text-orange-900",
          });
        }
      }

      // Cancel the interview in the backend
      await cancelScheduledInterview(scheduleId, "Cancelled by admin");
      
      toast({
        title: "✅ Interview Cancelled",
        description: "The interview has been successfully cancelled and removed from calendar.",
        variant: "default",
        className: "border-green-500 bg-green-50 text-green-900",
      });

      // Refresh data
      setRefreshKey(prev => prev + 1);
      await fetchScheduleData();
    } catch (error) {
      console.error("Failed to cancel interview:", error);
      toast({
        title: "❌ Failed to Cancel",
        description: getFriendlyErrorMessage(error),
        variant: "destructive",
      });
    }
  }, [toast, fetchScheduleData, liveScheduleData, isGoogleSignedIn]);

  // Handle reschedule click - open schedule modal with reschedule data
  const handleRescheduleClick = useCallback((scheduleId: number) => {
    // Find the schedule details from liveScheduleData
    const scheduleToReschedule = liveScheduleData.find(
      (s) => s.id === scheduleId || s.schedule_id === scheduleId
    );
    
    if (!scheduleToReschedule) {
      toast({
        title: "Error",
        description: "Schedule not found",
        variant: "destructive",
      });
      return;
    }

    // Determine round type from interviewDetailsRoundType (current round being viewed)
    const roundType = interviewDetailsRoundType;
    
    if (!roundType) {
      toast({
        title: "Error",
        description: "Round type not specified",
        variant: "destructive",
      });
      return;
    }

    // Set reschedule data with google_event_id for calendar deletion
    setRescheduleData({
      scheduleId: scheduleToReschedule.id || scheduleId,
      roundType,
      googleEventId: scheduleToReschedule.google_event_id,
      oldSlotId: scheduleToReschedule.slot_id,
    });
    setScheduleRoundType(roundType);
    setShowInterviewDetailsModal(false);
    
    // Fetch available slots and open schedule modal
    fetchAvailableSlots(roundType).then(() => {
      setIsScheduleModalOpen(true);
    });
  }, [toast, liveScheduleData, interviewDetailsRoundType, fetchAvailableSlots]);

  // Handle opening interview details modal
  const handleOpenInterviewDetails = useCallback((roundType: "LR" | "CFR") => {
    setInterviewDetailsRoundType(roundType);
    setShowInterviewDetailsModal(true);
  }, []);

  // Helper function to check if student has passed a specific round
  // Only considers NON-archived rounds
  const hasPassedRound = useCallback((applicant: any, roundType: "LR" | "CFR"): boolean => {
    if (!applicant) return false;
    
    if (roundType === "LR") {
      return (applicant.interview_learner_round || []).some((round: any) => 
        round?.is_archived !== true &&
        round.learning_round_status?.toLowerCase().includes("pass")
      ) || false;
    } else if (roundType === "CFR") {
      return (applicant.interview_cultural_fit_round || []).some((round: any) => 
        round?.is_archived !== true &&
        round.cultural_fit_round_status?.toLowerCase().includes("pass")
      ) || false;
    }
    
    return false;
  }, []);

  // Handle schedule new from interview details modal
  const handleScheduleNewFromDetails = useCallback(() => {
    setShowInterviewDetailsModal(false);
    // The roundType is already set from when we opened the details modal
    if (interviewDetailsRoundType) {
      handleOpenScheduleModal(interviewDetailsRoundType);
    }
  }, [interviewDetailsRoundType, handleOpenScheduleModal]);

  const format = (date: Date, formatStr: string) => {
    if (formatStr === "PPP") {
      return date.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    }
    if (formatStr === "yyyy-MM-dd") {
      return date.toISOString().split("T")[0];
    }
    return date.toLocaleDateString();
  };

  // Helper to convert state name to state code (if needed)
  const getStateCodeFromNameOrCode = (value: string) => {
    if (!value) return null;

    // Try to find by matching the code first (exact match)
    const byCode = stateOptions.find((opt) => opt.value === value);
    if (byCode) return value;

    // Try to find the state_code by matching the name (case-insensitive)
    const byName = stateOptions.find(
      (opt) => opt.label.toUpperCase() === value.toUpperCase()
    );

    return byName ? byName.value : value;
  };

  // Helper to convert district name to district code (if needed)
  const getDistrictCodeFromNameOrCode = (value: string) => {
    if (!value) return null;

    // Try to find by matching the code first (exact match)
    const byCode = districtOptions.find((opt) => opt.value === value);
    if (byCode) return value;

    // Try to find the district_code by matching the name (case-insensitive)
    const byName = districtOptions.find(
      (opt) => opt.label.toUpperCase() === value.toUpperCase()
    );

    return byName ? byName.value : value;
  };

  // Initialize selected state and district from applicant data
  // Wait for states to be loaded before trying to set selectedState
  useEffect(() => {
    if (!applicant?.id) {
      return;
    }

    // Clear any view-specific state immediately so the previous applicant
    setLiveScheduleData([]);
    setStudentViewData(null);
    setShowEmbeddedStudent(false);
    setIframeSrc("");

    setCurrentApplicant(applicant);
    setStudentViewPhone(
      String(
        applicant.phone_number ||
        applicant.whatsapp_number ||
        "",
      ),
    );

    if (applicant.state && stateList.length > 0) {
      const stateCode = getStateCodeFromNameOrCode(applicant.state);
      if (stateCode) {
        setSelectedState(stateCode);
      }
    }
  }, [applicant, stateList.length]);

  // Initialize district after districts are loaded
  useEffect(() => {
    if (applicant?.district && districtOptions.length > 0 && !selectedDistrict) {
      const districtCode = getDistrictCodeFromNameOrCode(applicant.district);
      if (districtCode) {
        setSelectedDistrict(districtCode);
      }
    }
  }, [applicant?.district, districtOptions.length]);

  // Fetch student data on modal open
  useEffect(() => {
    if (isOpen && applicant?.id) {
      const fetchStudent = async () => {
        try {
          const response = await getStudentById(applicant.id);
          let updated: any = response;
          if (response && typeof response === "object" && "data" in response) {
            updated = (response as any).data;
          }
          if (updated?.id) {
            setCurrentApplicant(updated);

            // Only set state if stateList is already loaded
            if (updated.state && stateList.length > 0) {
              const stateCode = getStateCodeFromNameOrCode(updated.state);
              if (stateCode) {
                setSelectedState(stateCode);
              }
            }

            // District will be set after districts are loaded
          } else {
            // console.error("Invalid response - no ID found:", response);
          }
        } catch (err) {
          // console.error("Failed to fetch student data", err);
        }
      };
      fetchStudent();
    }
  }, [isOpen, applicant?.id, refreshKey, stateList.length]);

  // Fetch partner name by ID if not provided in the applicant data
  useEffect(() => {
    const fetchPartnerName = async () => {
      // Only fetch if partner_id exists but partner_name is not provided
      if (currentApplicant?.partner_id && !currentApplicant?.partner_name) {
        try {
          const response = await getPartnerById(currentApplicant.partner_id);
          if (response?.data?.partner_name) {
            setPartnerName(response.data.partner_name);
          }
        } catch (err) {
          console.error("Failed to fetch partner name", err);
        }
      } else {
        setPartnerName(null);
      }
    };
    fetchPartnerName();
  }, [currentApplicant?.partner_id, currentApplicant?.partner_name]);

  // Fetch donor name by ID if not provided in the applicant data
  useEffect(() => {
    const fetchDonorName = async () => {
      // Only fetch if donor_id exists but donor_name is not provided
      if (currentApplicant?.donor_id && !currentApplicant?.donor_name) {
        try {
          const response = await getDonorById(currentApplicant.donor_id);
          if (response?.data?.donor_name) {
            setDonorName(response.data.donor_name);
          }
        } catch (err) {
          console.error("Failed to fetch donor name", err);
        }
      } else {
        setDonorName(null);
      }
    };
    fetchDonorName();
  }, [currentApplicant?.donor_id, currentApplicant?.donor_name]);

  // Set joining date from current applicant
  // useEffect(() => {
  //   if (currentApplicant?.joining_date) {
  //     setJoiningDate(currentApplicant.joining_date.split("T")[0]);
  //   }
  // }, [currentApplicant?.joining_date]);

  // Fix: Load joining date from nested final_decisions if available
  useEffect(() => {
    const jd =
      currentApplicant?.final_decisions?.[0]?.joining_date ||
      currentApplicant?.joining_date ||
      "";
    setJoiningDate(jd ? jd.split("T")[0] : "");
  }, [currentApplicant]);

  // Fetch districts when state changes
  useEffect(() => {
    if (!selectedState) {
      setDistrictOptions([]);
      setBlockOptions([]);
      prevStateRef.current = null;
      return;
    }

    // Skip if state hasn't actually changed (prevents duplicate calls)
    if (prevStateRef.current === selectedState) {
      return;
    }
    prevStateRef.current = selectedState;

    const fetchDistricts = async () => {
      setIsLoadingDistricts(true);
      try {
        const districtsRes = await getDistrictsByState(selectedState);
        const districts = districtsRes?.data || districtsRes || [];
        const mappedDistricts = districts.map((d: any) => ({
          value: d.district_code,
          label: d.district_name,
        }));
        setDistrictOptions(mappedDistricts);
      } catch (err) {
        // console.error("Failed to fetch districts:", err);
        setDistrictOptions([]);
      } finally {
        setIsLoadingDistricts(false);
      }
    };

    fetchDistricts();
  }, [selectedState]);

  // Fetch blocks when district changes
  useEffect(() => {
    if (!selectedDistrict) {
      setBlockOptions([]);
      prevDistrictRef.current = null;
      return;
    }

    // Skip if district hasn't actually changed (prevents duplicate calls)
    if (prevDistrictRef.current === selectedDistrict) {
      return;
    }
    prevDistrictRef.current = selectedDistrict;

    const fetchBlocks = async () => {
      setIsLoadingBlocks(true);
      try {
        const blocksRes = await getBlocksByDistrict(selectedDistrict);
        const blocks = blocksRes?.data || blocksRes || [];

        // Use id as value and block_name as label
        const mappedBlocks = blocks.map((b: any) => ({
          value: String(b.id), // Use id as value since block_code is not available
          label: b.block_name, // Use block_name for display
        }));

        setBlockOptions(mappedBlocks);
      } catch (err) {
        // console.error("Failed to fetch blocks:", err);
        setBlockOptions([]);
      } finally {
        setIsLoadingBlocks(false);
      }
    };

    fetchBlocks();
  }, [selectedDistrict]);

  // Handler for "Offer Sent" confirmation
  const handleOfferLetterStatusChange = async (value: any) => {
    // Get current offer letter status
    const currentOfferStatus =
      currentApplicant.final_decisions?.[0]?.offer_letter_status;

    if (!currentApplicant.campus_id) {
      toast({
        title: "⚠️ Campus Required",
        description: "Please select a campus before proceeding with the admission letter status.",
        variant: "destructive",
        className: "border-orange-500 bg-orange-50 text-orange-900",
      });
      return;
    }

    // Prevent changing back to "Offer Pending" if already sent or beyond
    if (value === "Admission Letter Pending" && currentOfferStatus && currentOfferStatus !== "Admission Letter Pending") {
      toast({
        title: "❌ Action Not Allowed",
        description: `Cannot change status back to "Admission Letter Pending" from "${currentOfferStatus}". Once an Admission Letter has progressed beyond pending status, it cannot be reverted to pending.`,
        variant: "destructive",
        className: "border-red-500 bg-red-50 text-red-900",
        duration: 6000,
      });
      return; // Don't proceed with the update
    }

    if (value === "manually_sent") {
      // Manually Sent (e.g., via WhatsApp) - no email check needed, proceed directly
      await handleFinalDecisionUpdate("offer_letter_status", value);
      return;
    }

    if (value === "Admission Letter Sent") {
      // Check if template exists for selected campus and school
      const selectedCampusId = currentApplicant.campus_id;
      const selectedCampusName = campus.find(c => c.value === selectedCampusId?.toString())?.label;
      
      // Determine school - use the one from the most recent passed round
      const learningRoundSchoolId = (currentApplicant.interview_learner_round || []).find((r: any) => 
        r?.is_archived !== true &&
        r.learning_round_status?.toLowerCase().includes("pass")
      )?.school_id;
      
      const screeningSchoolId = (currentApplicant.exam_sessions || []).find((s: any) => 
        s?.is_archived !== true &&
        s.status?.toLowerCase().includes("pass")
      )?.school_id;

      const schoolId = learningRoundSchoolId || screeningSchoolId;
      const schoolName = schools.find(s => s.value === schoolId?.toString())?.label;

      const campusTemplate = availableTemplates.find(t => 
        t.campus_name?.toLowerCase() === selectedCampusName?.toLowerCase()
      );


      // Prevent sending offer again if already sent
      if (currentOfferStatus === "Admission Letter Sent") {
        toast({
          title: "ℹ️ Already Sent",
          description: "Admission Letter has already been sent to this student. No need to send again.",
          variant: "default",
          className: "border-blue-500 bg-blue-50 text-blue-900",
          duration: 4000,
        });
        return;
      }

      const latestEmail = currentApplicant?.email?.trim();
      if (!latestEmail) {
        try {
          const response = await getStudentById(currentApplicant.id);
          const studentData =
            response && typeof response === "object" && "data" in response
              ? (response as any).data
              : response;

          if (studentData?.email?.trim()) {
            setCurrentApplicant((prev: any) => ({
              ...prev,
              email: studentData.email,
            }));
          } else {
            toast({
              title: "Unable to Send Admission Letter",
              description: "This student does not have an email address. Please add an email address before sending the admission letter.",
              variant: "destructive",
              className: "border-red-500 bg-red-50 text-red-900",
            });
            return;
          }
        } catch (error) {
          console.error("Failed to verify student email before showing offer confirmation", error);
          toast({
            title: "Unable to Send Admission Letter",
            description: "This student does not have an email address. Please add an email address before sending the admission letter.",
            variant: "destructive",
            className: "border-red-500 bg-red-50 text-red-900",
          });
          return;
        }
      }

      // Show confirmation dialog before proceeding
      setPendingOfferLetterValue(value);
      setShowOfferSentConfirmation(true);
      return;
    }
    // For other values, proceed directly
    await handleFinalDecisionUpdate("offer_letter_status", value);
  };

  // Confirm "Offer Sent" selection
  const confirmOfferSent = async () => {
    if (pendingOfferLetterValue) {
      await handleFinalDecisionUpdate("offer_letter_status", pendingOfferLetterValue);
    }
    setShowOfferSentConfirmation(false);
    setPendingOfferLetterValue(null);
  };

  // Cancel "Offer Sent" selection
  const cancelOfferSent = () => {
    setShowOfferSentConfirmation(false);
    setPendingOfferLetterValue(null);
  };

  const handleFinalDecisionUpdate = async (field: string, value: any): Promise<boolean> => {
    if (!currentApplicant?.id) return false;
    try {
      // Use existing local state instead of fetching again
      const existingDecision = currentApplicant?.final_decisions?.[0] || {};

      // Get the current joining_date - prioritize the state value
      let currentJoiningDate = joiningDate;
      if (!currentJoiningDate && existingDecision.joining_date) {
        currentJoiningDate = existingDecision.joining_date.split("T")[0];
      }

      const isFinalNotesOnly = field === "final_notes";
      const isStatusField = field === "offer_letter_status" || field === "onboarded_status";

      // Create payload with ALL existing values preserved (except notes-only edits,
      // which only send final_notes so they never trigger stage prerequisite checks)
      const payload: Record<string, any> = isFinalNotesOnly
        ? {
            student_id: currentApplicant.id,
            id: existingDecision.id,
            final_notes: value,
          }
        : {
            student_id: currentApplicant.id,
            id: existingDecision.id,
            // Preserve ALL existing values
            offer_letter_status: existingDecision.offer_letter_status ?? null,
            onboarded_status: existingDecision.onboarded_status ?? null,
            final_notes: existingDecision.final_notes ?? null,
            joining_date: currentJoiningDate || null,
            stage_id: existingDecision.stage_id ?? null,
          };

      if (!isFinalNotesOnly) {
        // Override with the new value being updated
        if (field === "joining_date") {
          payload.joining_date = value !== "" ? value : null;
        } else {
          payload[field] = value;
        }
      }

      // Determine stage_id based on offer_letter_status and onboarded_status
      const offerLetterStatus = isFinalNotesOnly
        ? existingDecision.offer_letter_status ?? null
        : payload.offer_letter_status;
      const onboardedStatus = isFinalNotesOnly
        ? existingDecision.onboarded_status ?? null
        : payload.onboarded_status;

      // Find stage IDs by name
      const finalDecisionStage = stages.find(
        (s) => s.name === "Final Decision"
      );
      const onboardedStage = stages.find((s) => s.name === "Onboarded");

      let newStageId = existingDecision.stage_id ?? null; // Keep existing stage by default

      if (!isFinalNotesOnly) {
        if (offerLetterStatus != null && onboardedStatus != null) {
          // Both offer letter and onboarded exist -> stage 5 (Onboarded)
          newStageId = onboardedStage?.id || 5;
        } else if (offerLetterStatus != null && onboardedStatus == null) {
          // Only offer letter exists -> stage 4 (Final Decision)
          newStageId = finalDecisionStage?.id || 4;
        } else if (onboardedStatus != null) {
          // Only onboarded exists -> stage 5 (Onboarded)
          newStageId = onboardedStage?.id || 5;
        }
        payload.stage_id = newStageId;
      }

      const response = await submitFinalDecision(payload, {
        skipStatusSync: !isStatusField,
      });
      
      let responseData: any = null;
      try {
        responseData = await response.clone().json();
      } catch (e) {}

      // Update local state immediately - no need for extra API call
      setCurrentApplicant((prev) => ({
        ...prev,
        final_decisions: [
          {
            ...existingDecision,
            [field]: value,
            joining_date: field === "joining_date" ? value : currentJoiningDate,
            stage_id: newStageId,
          },
        ],
      }));

      // Also update joiningDate state if that's what was changed
      if (field === "joining_date") {
        setJoiningDate(value);
      }
      
      // Fetch fresh data from backend to ensure all timestamps and generated fields are updated
      await handleUpdate();

      let toastDescription = "Final decision updated successfully.";
      const emailStatus = responseData?.email_status || responseData?.data?.email_status;
      if (emailStatus) {
        if (emailStatus.success) {
          toastDescription = `${emailStatus.message} to ${emailStatus.email}`;
        } else if (emailStatus.attempted) {
          toastDescription = `Decision updated, but email failed: ${emailStatus.message}`;
        }
      }

      toast({
        title: "Success",
        description: toastDescription,
        variant: "default",
        className: "border-green-400 bg-green-50 text-green-900",
      });
      return true;
    } catch (err) {
      console.error("Failed to update final decision", err);
      toast({
        title: "❌ Unable to Update Final Decision",
        description: getFriendlyErrorMessage(err),
        variant: "destructive",
        className: "border-red-500 bg-red-50 text-red-900",
      });
      return false;
    }
  };

  const handleEditClick = () => {
    setShowEditModal(true);
  };

  // const handleCommentsClick = () => {
  //   setShowCommentsModal(true);
  // };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setRefreshKey((prev) => prev + 1);
  };

  // Email validation handler
  const handleEmailValidation = async (newEmail: string): Promise<boolean> => {
    // Reset email error
    setEmailError("");
    setEmailExists(false);

    // If email hasn't changed, allow update
    if (newEmail === currentApplicant?.email) {
      return true;
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      setEmailError("Please enter a valid email address");
      // toast({
      //   title: "❌ Invalid Email",
      //   description: "Please enter a valid email address",
      //   variant: "destructive",
      //   className: "border-red-500 bg-red-50 text-red-900",
      // });
      return false;
    }

    // Check if email already exists
    setIsCheckingEmail(true);
    try {
      const existingStudent = await getStudentDataByEmail(newEmail);
      const existingStudentId = (existingStudent as any)?.student_id ?? (existingStudent as any)?.id ?? (existingStudent as any)?.studentId ?? null;
      const currentStudentId = (currentApplicant as any)?.student_id ?? (currentApplicant as any)?.studentId ?? null;

      if (existingStudent && existingStudentId !== currentStudentId) {
        setEmailError("This email already exists, please use another email");
        setEmailExists(true);
        return false;
      }

      // Email is valid and available
      return true;
    } catch (err) {
      // Error means email NOT found - which is valid for new email
      setEmailExists(false);
      setEmailError("");
      return true;
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const handleUpdate = async () => {
    if (!currentApplicant?.id) return;
    try {
      const response = await getStudentById(currentApplicant.id);

      let updated: any = response;
      if (response && typeof response === "object" && "data" in response) {
        updated = (response as any).data;
      }

      if (updated?.id) {
        setCurrentApplicant(updated);
      } else {
        // console.error("Invalid response - no ID found:", response);
      }
    } catch (err) {
      // console.error("Failed to refresh applicant", err);
    }
  };

  const handleTransitions = async () => {
    setShowTransitionsModal(true);
  };

  const handleOpenStudentPreview = useCallback(async () => {
    try {
      const normalizedPhone = (studentViewPhone || "").trim();
      const normalizedEmail = (currentApplicant?.email || "").trim();
      const normalizedFirstName = String(
        currentApplicant?.first_name ||
        currentApplicant?.firstName ||
        currentApplicant?.name?.split(" ")?.[0] ||
        applicant?.first_name ||
        applicant?.firstName ||
        applicant?.name?.split(" ")?.[0] ||
        "",
      ).trim();

      // Use phone if available, otherwise use email
      const identifier = normalizedPhone || normalizedEmail;

      if (!identifier) {
        toast({ title: "Error", description: "No phone number or email available", variant: "destructive" });
        return;
      }

      // Use phone API if phone available, otherwise use email API
      let resp;
      if (normalizedPhone) {
        resp = await getStudentDataByPhone(
          normalizedPhone,
          normalizedFirstName || undefined,
        );
      } else {
        resp = await getStudentDataByEmail(
          normalizedEmail
        );
      }

      const payload = (resp as any)?.data ?? resp ?? null;

      if (!payload) {
        toast({ title: "Error", description: "No student data available", variant: "destructive" });
        return;
      }

      const profile = payload?.student ?? payload ?? null;
      const mergedPayload: any = {
        ...payload,
        student: profile,
      };
      setStudentViewData(mergedPayload as any);

      const previewUrl = buildStudentPreviewUrl("/students/final-result", {
        phone:
          normalizedPhone ||
          profile?.phone_number ||
          profile?.whatsapp_number ||
          undefined,
        email: normalizedEmail || profile?.email || undefined,
        firstName:
          normalizedFirstName ||
          profile?.first_name ||
          profile?.firstName ||
          undefined,
      });

      setIframeSrc(previewUrl);
      setShowEmbeddedStudent(true);
      setShowStudentPreviewDialog(true);
    } catch (err) {
      console.error("Failed to open student page:", err);
      toast({ title: "Error", description: "Failed to open student page", variant: "destructive" });
    }
  }, [
    applicant?.firstName,
    // applicant?.first_name,
    applicant?.name,
    currentApplicant?.email,
    currentApplicant?.firstName,
    // currentApplicant?.first_name,
    currentApplicant?.name,
    studentViewPhone,
    toast,
    buildStudentPreviewUrl,
  ]);

  const getLabel = (
    options: { value: string; label: string }[],
    id: any,
    defaultLabel = "",
    nameField?: string
  ) => {
    // ✅ OPTIMIZATION: First try to get name from currentApplicant data (backend provides it)
    if (nameField && currentApplicant[nameField]) {
      return currentApplicant[nameField];
    }

    // If no id provided, return default
    if (!id) return defaultLabel;

    // Try to find matching option (only if options are loaded)
    if (options && options.length > 0) {
      const matchedOption = options.find((o) => o.value === id?.toString());
      if (matchedOption?.label) return matchedOption.label;
    }

    // Otherwise return the id itself as fallback
    return id?.toString() || defaultLabel;
  };

  // Helper to convert name back to code (for dropdown value matching)
  const getCode = (options: Array<{ value: string; label: string }>, name: string | null | undefined): string | null => {
    if (!name) return null;
    if (!Array.isArray(options) || options.length === 0) return null;
    const normalized = String(name).trim().toLowerCase();

    // If the incoming value is already a code.
    const byValue = options.find((o) => String(o.value).trim().toLowerCase() === normalized);
    if (byValue) return byValue.value;

    //  resolve by label/name.
    const byLabel = options.find((o) => String(o.label).trim().toLowerCase() === normalized);
    return byLabel?.value || null;
  };

  const handleStateChange = async (value: string) => {
    setSelectedState(value);
    setSelectedDistrict(null);
    setDistrictOptions([]);
    setBlockOptions([]);

    // Convert state code to name before sending to API
    // const stateName = stateOptions.find((opt) => opt.value === value)?.label || value;

    if (currentApplicant?.id) {
      await updateStudent(currentApplicant.id, {
        // Send state code (e.g. "TR"), not state name.
        state: value,
        district: null,
        block: null
      });
    }

    await handleUpdate();
  };

  const handleDistrictChange = async (value: string) => {
    setSelectedDistrict(value);
    setBlockOptions([]);

    // Convert district code to name before sending to API
    const districtName = districtOptions.find((opt) => opt.value === value)?.label || value;

    if (currentApplicant?.id) {
      await updateStudent(currentApplicant.id, {
        district: districtName,  // Send NAME to API (e.g., "North District")
        block: null
      });
    }

    await handleUpdate();
  };

  const handleBlockChange = async (value: string) => {
    if (!currentApplicant?.id) return;

    try {
      // Convert block id to name before sending to API
      const blockName = blockOptions.find((opt) => opt.value === value)?.label || value;

      await updateStudent(currentApplicant.id, {
        block: blockName  // Send NAME to API (e.g., "Block A")
      });

      // Refresh applicant data
      await handleUpdate();

      toast({
        title: "✅ Block Updated",
        description: "Block has been updated successfully",
        variant: "default",
        className: "border-green-500 bg-green-50 text-green-900",
      });
    } catch (error) {
      console.error("Failed to update block:", error);
      toast({
        title: "❌ Unable to Update Block",
        description: getFriendlyErrorMessage(error),
        variant: "destructive",
        className: "border-red-500 bg-red-50 text-red-900",
      });
    }
  };

  const examSession = (currentApplicant?.exam_sessions || []).find((s: any) => !s.is_archived) ?? null;

  // Logic to determine if screening is passed (needed before screeningFields definition)
  // Only consider NON-archived sessions
  const isScreeningPassed = (currentApplicant?.exam_sessions || []).some((session: any) => {
    if (session?.is_archived === true) return false;
    const status = session?.status || "";
    return (
      status.toLowerCase().includes("pass") ||
      status === "Created Student Without Exam"
    );
  });

  const [isQuestionSetPreviewOpen, setIsQuestionSetPreviewOpen] = useState(false);
  const [previewSetName, setPreviewSetName] = useState<string>("");
  const [previewSetQuestions, setPreviewSetQuestions] = useState<any[]>([]);
  const [isLoadingQuestionSetPreview, setIsLoadingQuestionSetPreview] = useState(false);

  const handleOpenQuestionSetPreview = useCallback(async (setName?: string) => {
    const nextSetName = setName?.trim();
    if (!nextSetName) return;

    try {
      setIsLoadingQuestionSetPreview(true);
      const response = await getQuestionsBySetType(nextSetName);
      const questions = response?.data || response?.questions || [];
      setPreviewSetName(nextSetName);
      setPreviewSetQuestions(questions);
      setIsQuestionSetPreviewOpen(true);
    } catch (error) {
      console.error("Failed to load question set preview:", error);
      toast({
        title: "Unable to open set",
        description: "This question set could not be loaded right now.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingQuestionSetPreview(false);
    }
  }, [toast]);

  const screeningFields = [
    {
      name: "status",
      label: "Status",
      type: "select" as const,
      disabled: isScreeningPassed,
      options: [
        { value: "Screening Test Pass", label: "Screening Test Pass" },
        { value: "Screening Test Fail", label: "Screening Test Fail" },
        // {
        //   value: "Created Student Without Exam",
        //   label: "Created Student Without Exam",
        // },
      ],
    },
    {
      name: "question_set_id",
      label: "Set Name *",
      type: "component" as const,
      component: ({ row, updateRow, disabled }: any) => {
        // Read-only mode (no updateRow passed)
        if (!updateRow) {
          const rowId = row?.question_set_id?.toString();
          const set = questionSets.find(s => s.value === rowId);
          const setName = set?.label || row?.set_name || "";

          if (setName) {
            return (
              <button
                type="button"
                className="text-left text-gray-900 underline-offset-2 hover:underline focus:outline-none focus:ring-2 focus:ring-blue-500 rounded px-1 py-0.5"
                title={setName}
                onClick={() => handleOpenQuestionSetPreview(setName)}
              >
                {setName}
              </button>
            );
          }

          return <span className="text-gray-500">{rowId || "—"}</span>;
        }
        
        // Edit mode: Show dropdown
        return (
          <select
            value={row?.question_set_id || ""}
            onChange={(e) => updateRow("question_set_id", e.target.value)}
            className={`border p-1 rounded w-full ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
            disabled={!!disabled}
          >
            <option value="">Select Set</option>
            {questionSets.map((set) => (
              <option key={set.value} value={set.value}>
                {set.label}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      name: "obtained_marks",
      label: "Obtained Marks * (Max: 32)",
      type: "component" as const,
      component: ({ row, updateRow, disabled }: any) => {
        const maxMarks = 32;
        
        // Read-only mode (no updateRow passed)
        if (!updateRow) {
          return (
            <span className="text-gray-900">
              {row?.obtained_marks !== null && row?.obtained_marks !== undefined 
                ? row.obtained_marks 
                : "—"}
            </span>
          );
        }
        
        // Edit mode: Show input
        return (
          <div className="w-full">
            <input
              type="number"
              value={row?.obtained_marks || ""}
              onChange={(e) => {
                const value = e.target.value;
                const numValue = Number(value);

                // Only allow if value is empty, or within valid range (0 to maxMarks)
                if (value === "" || (numValue >= 0 && numValue <= maxMarks)) {
                  updateRow("obtained_marks", value);
                }
                // If value exceeds max, don't update (block the input)
              }}
              className={`border p-1 rounded w-full ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
              disabled={!!disabled}
              min="0"
              max={maxMarks}
              placeholder="0-32"
            />
          </div>
        );
      },
    },
    {
      name: "school_id",
      label: "Qualifying School",
      type: "component" as const,
      component: ({ row, updateRow, disabled }: any) => {
        // Read-only mode (no updateRow passed)
        if (!updateRow) {
          // Try to find school name from schools list by ID
          const school = schools.find(s => s.value === row?.school_id?.toString());
          if (school) {
            return (
              <span className="text-gray-900" title={school.label}>
                {school.label}
              </span>
            );
          }
          // If school_name field exists in row, use it
          if (row?.school_name && row.school_name.trim() !== "") {
            return (
              <span className="text-gray-900" title={row.school_name}>
                {row.school_name}
              </span>
            );
          }
          // Fallback: show ID or dash
          return <span className="text-gray-500">{row?.school_id || "—"}</span>;
        }
        
        // Edit mode: Show dropdown
        return (
          <select
            value={row?.school_id || ""}
            onChange={(e) => updateRow("school_id", e.target.value)}
            className={`border p-1 rounded w-full ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
            disabled={!!disabled}
          >
            <option value="">Select School</option>
            {schools.map((school) => (
              <option key={school.value} value={school.value}>
                {school.label}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      name: "exam_centre",
      label: "Exam Centre *",
      type: "readonly" as const,
    },
    {
      name: "date_of_test",
      label: "Date of Test *",
      type: "component" as const,
      component: ({ row, updateRow, disabled }: any) => {
        // Read-only mode (no updateRow passed)
        if (!updateRow) {
          return (
            <span className="text-gray-900">
              {row?.date_of_test || "—"}
            </span>
          );
        }
        
        // Edit mode: Show date input
        const today = new Date().toISOString().split('T')[0];
        return (
          <input
            type="date"
            value={row?.date_of_test || ""}
            onChange={(e) => updateRow("date_of_test", e.target.value)}
            className="border p-1 rounded w-full"
            disabled={!!disabled}
            max={today}
          />
        );
      },
    },
    {
      name: "audit_info",
      label: "Audit Info",
      type: "readonly" as const,
    },
  ];

  const initialScreeningData = useMemo(
    () =>
      (currentApplicant?.exam_sessions || [])
        .filter((session: any) => session?.is_archived !== true) // hide archived
        .map((session: any) => ({
          id: session.id,
          status: session.status ?? currentApplicant.status ?? "",
          question_set_id: session.question_set_id?.toString() || "",
          set_name: session.set_name || "",
          obtained_marks:
            session.obtained_marks !== null && session.obtained_marks !== undefined
              ? session.obtained_marks.toString()
              : "",
          school_id:
            session.school_id !== null && session.school_id !== undefined
              ? session.school_id.toString()
              : "",
          school_name: session.school_name || "",
          exam_centre: session.exam_centre || "",
          date_of_test: session.date_of_test?.split("T")[0] || "",
          audit_info: {
            created_at: session.created_at || "",
            updated_at: session.updated_at || "",
            last_updated_by: session.last_updated_by || "",
          },
        })),
    [currentApplicant]
  );

  // Map learning round data with audit info and schedule info from API
  const initialLearningData = useMemo(
    () => {
      // Only show NON-archived learning rounds in the main UI
      const learningRounds = (currentApplicant?.interview_learner_round || []).filter(
        (r: any) => r?.is_archived !== true
      );
      
      // Get schedule info for learning round from live API data - ONLY LR schedules
      const schedules = liveScheduleData
        .filter((schedule: any) => 
          schedule.slot_type === "LR" || 
          (schedule.slot_details && schedule.slot_details.slot_type === "LR")
        )
        .sort((a: any, b: any) => {
          // Sort by date and time (oldest first, most recent last)
          const dateA = new Date(`${a.date} ${a.start_time}`);
          const dateB = new Date(`${b.date} ${b.start_time}`);
          return dateA.getTime() - dateB.getTime();
        });

      // If no learning rounds exist but schedules do, create placeholder rows (one per schedule)
      if (learningRounds.length === 0 && schedules.length > 0) {
        return schedules.map((schedule: any) => ({
          id: null, // No ID means it's a placeholder
          learning_round_status: "",
          comments: "",
          schedule_info: [schedule], // Pass single schedule as array
          audit_info: {
            created_at: "",
            updated_at: "",
            last_updated_by: "",
          },
        }));
      }

      // Map existing learning rounds with schedule info - ONE schedule per row
      // Match schedules to rows chronologically (oldest schedule to oldest feedback)
      return learningRounds.map((round: any, index: number) => {
        // Each row gets its corresponding schedule (if available)
        const scheduleForThisRow = index < schedules.length ? [schedules[index]] : "—";
        
        return {
          ...round,
          schedule_info: scheduleForThisRow,
          audit_info: {
            created_at: round.created_at || "",
            updated_at: round.updated_at || "",
            last_updated_by: round.last_updated_by || "",
          },
        };
      });
    },
    [currentApplicant, liveScheduleData]
  );

  // Map cultural fit round data with audit info and schedule info from API
  const initialCulturalData = useMemo(
    () => {
      // Only show NON-archived cultural fit rounds in the main UI
      const culturalRounds = (currentApplicant?.interview_cultural_fit_round || []).filter(
        (r: any) => r?.is_archived !== true
      );
      
      // Get schedule info for cultural fit round from live API data - ONLY CFR schedules
      const schedules = liveScheduleData
        .filter((schedule: any) => 
          schedule.slot_type === "CFR" || 
          (schedule.slot_details && schedule.slot_details.slot_type === "CFR")
        )
        .sort((a: any, b: any) => {
          // Sort by date and time (oldest first, most recent last)
          const dateA = new Date(`${a.date} ${a.start_time}`);
          const dateB = new Date(`${b.date} ${b.start_time}`);
          return dateA.getTime() - dateB.getTime();
        });

      // If no cultural fit rounds exist but schedules do, create placeholder rows (one per schedule)
      if (culturalRounds.length === 0 && schedules.length > 0) {
        return schedules.map((schedule: any) => ({
          id: null, // No ID means it's a placeholder
          cultural_fit_status: "",
          comments: "",
          qna: getCfrQnaFromSchedule(schedule),
          schedule_info: [schedule], // Pass single schedule as array
          audit_info: {
            created_at: "",
            updated_at: "",
            last_updated_by: "",
          },
        }));
      }

      // Map existing cultural fit rounds with schedule info - ONE schedule per row
      // Match schedules to rows chronologically (oldest schedule to oldest feedback)
      return culturalRounds.map((round: any, index: number) => {
        // Each row gets its corresponding schedule (if available)
        const scheduleForThisRow = index < schedules.length ? [schedules[index]] : "—";
        const scheduleQna = Array.isArray(scheduleForThisRow)
          ? getCfrQnaFromSchedule(scheduleForThisRow[0])
          : [];
        
        return {
          ...round,
          qna: getCfrQnaFromRound(round).length > 0 ? getCfrQnaFromRound(round) : scheduleQna,
          schedule_info: scheduleForThisRow,
          audit_info: {
            created_at: round.created_at || "",
            updated_at: round.updated_at || "",
            last_updated_by: round.last_updated_by || "",
          },
        };
      });
    },
    [currentApplicant, liveScheduleData]
  );

  // Compute CFR Detailed Feedback questions answer status
  const cfrAnswerStatus: CfrAnswerStatus = useMemo(() => {
    const nonArchivedRounds = (currentApplicant?.interview_cultural_fit_round || []).filter(
      (r: any) => r?.is_archived !== true
    );
    const activeCulturalRound =
      nonArchivedRounds.slice().reverse().find((r: any) => getCfrQnaFromRound(r).length > 0) ||
      nonArchivedRounds[nonArchivedRounds.length - 1];
    const roundQna = getCfrQnaFromRound(activeCulturalRound);
    const existingQna = roundQna.length > 0
      ? roundQna
      : liveScheduleData
          .map((schedule: any) => getCfrQnaFromSchedule(schedule))
          .find((qna: any[]) => qna.length > 0);
    return computeCfrAnswerStatus(cfrApiQuestions, existingQna);
  }, [cfrApiQuestions, currentApplicant?.interview_cultural_fit_round, liveScheduleData, refreshKey]);

  // CFR status options that depend on completion of Detailed Feedback.
  // Pass, Fail, and Review must not be selectable until every question is answered.
  const isCfrDetailedFeedbackComplete =
    !isLoadingCfrQuestions &&
    cfrAnswerStatus.totalQuestions > 0 &&
    cfrAnswerStatus.isAllAnswered;
  const fallbackCfrStatusOptions = [
    { value: "CFR Feedback Pending", label: "CFR Feedback Pending" },
    { value: "CFR Pending", label: "CFR Pending" },
    { value: "CFR No Show", label: "CFR No Show" },
    { value: "CFR Disinterested", label: "CFR Disinterested" },
    { value: "CFR Not Eligible", label: "CFR Not Eligible" },
    { value: "Not Eligible", label: "Not Eligible" },
    { value: "Disinterested", label: "Disinterested" },
    { value: "Reschedule", label: "Reschedule" },
    { value: "No Show", label: "No Show" },
  ];
  const backendCfrStatusOptions = getRoundStatusOptions("cultural");
  const gatedCfrStatuses = new Set([
    "culture fit round pass",
    "culture fit round fail",
    "cfr review",
    // "cfr pass",
    // "cfr fail",
    // "review",
  ]);
  const cfrStatusOptions = [
    ...(isCfrDetailedFeedbackComplete
      ? [
          { value: "Culture Fit Round Pass", label: "Culture Fit Round Pass" },
          { value: "Culture Fit Round Fail", label: "Culture Fit Round Fail" },
          { value: "CFR Review", label: "CFR Review" },
        ]
      : []),
    ...(backendCfrStatusOptions.length > 0 ? backendCfrStatusOptions : fallbackCfrStatusOptions),
  ].filter(
    (option, index, options) => {
      const normalizedValue = option.value.trim().toLowerCase();
      const shouldHideUntilComplete =
        !isCfrDetailedFeedbackComplete && gatedCfrStatuses.has(normalizedValue);

      return (
        normalizedValue !== "call booked" &&
        !shouldHideUntilComplete &&
        options.findIndex((candidate) => candidate.value === option.value) === index
      );
    }
  );

  const applicantDetailsGuideSteps = useMemo(
    () => [
      {
        id: "modal-overview",
        target: '[data-onboarding="applicant-details-title"]',
        text: "Review applicant details here.",
      },
      {
        id: "transitions",
        target: '[data-onboarding="applicant-details-transitions"]',
        text: "Check applicant transitions here.",
      },
      {
        id: "personal-information",
        target: '[data-onboarding="applicant-details-personal"]',
        text: "Review personal information here.",
      },
      {
        id: "timestamps",
        target: '[data-onboarding="applicant-details-timestamps"]',
        text: "See latest audit history here.",
      },
      {
        id: "screening-round",
        target: '[data-onboarding="applicant-round-screening"]',
        text: "Track screening round results here.",
      },
      {
        id: "learning-round",
        target: '[data-onboarding="applicant-round-learning"]',
        text: "Manage learning round updates.",
      },
      {
        id: "learning-schedules",
        target: '[data-onboarding="applicant-details-learning-action"]',
        text: "Open learning round schedules here.",
      },
      {
        id: "cultural-round",
        target: '[data-onboarding="applicant-round-cultural"]',
        text: "Manage cultural fit round updates.",
      },
      {
        id: "cultural-schedules",
        target: '[data-onboarding="applicant-details-cultural-action"]',
        text: "Open cultural schedules here.",
      },
      {
        id: "offer-status",
        target: '[data-onboarding="applicant-details-offer"]',
        text: "Finish with final status.",
      },
    ],
    [],
  );

  // ── Archived history helpers (MUST be before early return — Rules of Hooks) ──
  const archivedExamSessions = useMemo(
    () => (currentApplicant?.exam_sessions || []).filter((s: any) => s.is_archived === true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentApplicant?.exam_sessions]
  );
  const archivedLearnerRounds = useMemo(
    () => (currentApplicant?.interview_learner_round || []).filter((r: any) => r.is_archived === true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentApplicant?.interview_learner_round]
  );
  const archivedCulturalRounds = useMemo(
    () => (currentApplicant?.interview_cultural_fit_round || []).filter((r: any) => r.is_archived === true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentApplicant?.interview_cultural_fit_round]
  );

  // ── Group archived records into attempts ──────────────────────────────────
  // Priority:
  // 1. If backend sends reset_attempt field → group by that number
  // 2. If backend sends archived_at field → group by same archived_at timestamp (same reset event)
  // 3. Fallback: treat ALL archived records as one attempt per reset
  //    (since all records from a single reset share the same archived_at time)
  const groupedAttempts = useMemo(() => {
    // ── Strategy 0: Backend provides attempts_history directly ────────────────
    if (currentApplicant?.attempts_history) {
      const history = currentApplicant.attempts_history;

      // Case A: It's an array of grouped attempt objects
      if (Array.isArray(history) && history.length > 0) {
        if (history[0].attempt_number !== undefined || history[0].exam_sessions !== undefined || history[0].screening !== undefined) {
          return history.map((attempt: any, index: number) => ({
            attemptNumber: attempt.attempt_number || attempt.attemptNumber || (history.length - index),
            screening: (attempt.exam_sessions || attempt.screening || []).filter((r: any) => r.is_archived === true),
            learning: (attempt.interview_learner_round || attempt.learning || []).filter((r: any) => r.is_archived === true),
            cultural: (attempt.interview_cultural_fit_round || attempt.cultural || []).filter((r: any) => r.is_archived === true)
          }))
          .filter((a: any) => a.screening.length > 0 || a.learning.length > 0 || a.cultural.length > 0)
          .sort((a: any, b: any) => b.attemptNumber - a.attemptNumber);
        }
      } 
      
      // Case B: It's an object with keys { exam_sessions: [], interview_learner_round: [], ... }
      if (typeof history === 'object' && !Array.isArray(history)) {
        const allArchived = [
          ...(history.exam_sessions || []).filter((r: any) => r.is_archived === true).map((r: any) => ({ type: "screening" as const, record: r })),
          ...(history.interview_learner_round || []).filter((r: any) => r.is_archived === true).map((r: any) => ({ type: "learning" as const, record: r })),
          ...(history.interview_cultural_fit_round || []).filter((r: any) => r.is_archived === true).map((r: any) => ({ type: "cultural" as const, record: r })),
        ];

        if (allArchived.length > 0) {
          const map = new Map<number, { screening: any[]; learning: any[]; cultural: any[] }>();
          const ensure = (n: number) => {
            if (!map.has(n)) map.set(n, { screening: [], learning: [], cultural: [] });
            return map.get(n)!;
          };
          allArchived.forEach(({ type, record }) => {
            ensure(record.attempt_number ?? 0)[type].push(record);
          });
          return Array.from(map.entries())
            .sort((a, b) => b[0] - a[0]) // sort descending, latest first
            .map(([attemptNumber, data]) => ({ attemptNumber, ...data }));
        }
      }
    }

    // ── Fallback: Extracting from top level fields where is_archived === true ──
    const allArchived = [
      ...archivedExamSessions.map((r: any) => ({ type: "screening" as const, record: r })),
      ...archivedLearnerRounds.map((r: any) => ({ type: "learning" as const, record: r })),
      ...archivedCulturalRounds.map((r: any) => ({ type: "cultural" as const, record: r })),
    ];

    if (allArchived.length === 0) return [];

    // ── Strategy 1: attempt_number field ──────────────────────────────────
    const hasAttemptNumberField = allArchived.some((x) => x.record?.attempt_number !== undefined);
    if (hasAttemptNumberField) {
      const map = new Map<number, { screening: any[]; learning: any[]; cultural: any[] }>();
      const ensure = (n: number) => {
        if (!map.has(n)) map.set(n, { screening: [], learning: [], cultural: [] });
        return map.get(n)!;
      };
      allArchived.forEach(({ type, record }) => {
        ensure(record.attempt_number ?? 0)[type].push(record);
      });
      return Array.from(map.entries())
        .sort((a, b) => b[0] - a[0]) // sort descending, latest first
        .map(([attemptNumber, data]) => ({ attemptNumber, ...data }));
    }

    // ── Strategy 2: archived_at field (same timestamp = same reset event) ─
    const hasArchivedAt = allArchived.some((x) => x.record?.archived_at);
    if (hasArchivedAt) {
      // Round timestamps to nearest minute to group records archived together
      const getKey = (r: any) => {
        if (!r.archived_at) return "unknown";
        const d = new Date(r.archived_at);
        d.setSeconds(0, 0);
        return d.toISOString();
      };
      const map = new Map<string, { screening: any[]; learning: any[]; cultural: any[] }>();
      const ensure = (k: string) => {
        if (!map.has(k)) map.set(k, { screening: [], learning: [], cultural: [] });
        return map.get(k)!;
      };
      allArchived.forEach(({ type, record }) => {
        ensure(getKey(record))[type].push(record);
      });
      // Sort buckets by the archived_at key (chronological)
      return Array.from(map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([, data], i) => ({ attemptNumber: i + 1, ...data }));
    }

    // ── Strategy 3: No grouping field — use updated_at proximity (5 min window) ─
    // Sort everything by updated_at or created_at, then bucket by 5-minute windows
    const getTs = (r: any) =>
      r?.updated_at ? new Date(r.updated_at).getTime()
      : r?.created_at ? new Date(r.created_at).getTime()
      : 0;

    const sorted = [...allArchived].sort((a, b) => getTs(a.record) - getTs(b.record));
    const WINDOW_MS = 5 * 60 * 1000; // 5 minutes — records reset together are very close
    const buckets: Array<{ anchorTs: number; screening: any[]; learning: any[]; cultural: any[] }> = [];

    sorted.forEach(({ type, record }) => {
      const ts = getTs(record);
      const existing = buckets.find((b) => Math.abs(ts - b.anchorTs) <= WINDOW_MS);
      if (existing) {
        existing[type].push(record);
        // Expand anchor to latest ts in the bucket
        if (ts > existing.anchorTs) existing.anchorTs = ts;
      } else {
        const bucket = { anchorTs: ts, screening: [] as any[], learning: [] as any[], cultural: [] as any[] };
        bucket[type].push(record);
        buckets.push(bucket);
      }
    });

    return buckets.map((b, i) => ({
      attemptNumber: i + 1,
      screening: b.screening,
      learning: b.learning,
      cultural: b.cultural,
    }));
  }, [archivedExamSessions, archivedLearnerRounds, archivedCulturalRounds]);

  useEffect(() => {
    if (!showHistoryModal || !currentApplicant?.id) return;
    let cancelled = false;
    setIsLoadingArchivedSchedulingHistory(true);
    setSchedulingHistoryError(false);

    Promise.allSettled([
      getSchedulingHistory("LR", currentApplicant.id, true),
      getSchedulingHistory("CFR", currentApplicant.id, true),
    ])
      .then((results) => {
        if (cancelled) return;
        const rows: any[] = [];
        let hadError = false;
        results.forEach((result) => {
          if (result.status === "rejected") {
            hadError = true;
            console.error("Failed to load archived scheduling history", result.reason);
            return;
          }
          const response: any = result.value;
          const data = Array.isArray(response?.data)
            ? response.data
            : Array.isArray(response?.history)
              ? response.history
              : Array.isArray(response)
                ? response
                : [];
          rows.push(...data.filter((row: any) => row.is_archived === true));
        });
        setArchivedSchedulingHistory(rows);
        setSchedulingHistoryError(hadError);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingArchivedSchedulingHistory(false);
      });

    return () => { cancelled = true; };
  }, [showHistoryModal, currentApplicant?.id]);

  const historyAttemptNumbers = useMemo(() => {
    const numbers = new Set<number>(groupedAttempts.map((attempt: any) => Number(attempt.attemptNumber)));
    archivedSchedulingHistory.forEach((row: any) => {
      const attemptNumber = Number(row.attempt_number);
      if (Number.isInteger(attemptNumber) && attemptNumber > 0) numbers.add(attemptNumber);
    });
    return Array.from(numbers).filter((number) => Number.isInteger(number) && number > 0).sort((a, b) => b - a);
  }, [groupedAttempts, archivedSchedulingHistory]);
  const archivedSchedulingRowsWithoutAttempt = archivedSchedulingHistory.filter((row: any) => {
    const attemptNumber = Number(row.attempt_number);
    return !Number.isInteger(attemptNumber) || attemptNumber <= 0;
  }).length;

  // Early return AFTER all hooks
  if (!applicant || !currentApplicant) return null;

  const screeningSubmit =
    API_MAP?.screening?.submit ??
    (async (payload: any) => {
      // console.error("API_MAP.screening.submit is not available", payload);
      throw new Error("screening submit API not available");
    });

  const screeningUpdate =
    API_MAP?.screening?.update ??
    (async (id: any, payload: any) => {
      // console.error("API_MAP.screening.update is not available", id, payload);
      throw new Error("screening update API not available");
    });

  const isStageDisabled = (applicant: any, stage: string) => {
    // Reuse isScreeningPassed logic - already defined earlier (filters archived)
    const screeningPassed = isScreeningPassed;

    // Check if learning round passed — only NON-archived
    const learnerRounds = (applicant?.interview_learner_round || []).filter((r: any) => r?.is_archived !== true);
    const learningPassed = learnerRounds.some((round: any) => {
      const status = round?.learning_round_status || "";
      return status.toLowerCase().includes("pass");
    });

    // Check if CFR passed — only NON-archived
    const cfrRounds = (applicant?.interview_cultural_fit_round || []).filter((r: any) => r?.is_archived !== true);
    const cfrPassed = cfrRounds.some((round: any) => {
      const status = round?.cultural_fit_status || "";
      return status.toLowerCase().includes("pass");
    });

    if (stage === "LR") {
      // Learning Round is disabled if Screening did NOT pass
      return !screeningPassed;
    }

    if (stage === "CFR") {
      // CFR is disabled if Screening did NOT pass OR Learning Round did NOT pass
      return !screeningPassed || !learningPassed;
    }

    if (stage === "OFFER") {
      // Offer Letter is disabled if any of the stages did NOT pass
      return !screeningPassed || !learningPassed || !cfrPassed;
    }

    return false;
  };

  // Logic to determine if learning and cultural rounds are passed (to disable editing)
  // Only consider NON-archived rounds
  const isLearningPassed = (currentApplicant?.interview_learner_round || []).some((round: any) => {
    if (round?.is_archived === true) return false;
    const status = round?.learning_round_status || "";
    return status.toLowerCase().includes("pass");
  });

  const isCulturalPassed = (currentApplicant?.interview_cultural_fit_round || []).some((round: any) => {
    if (round?.is_archived === true) return false;
    const status = round?.cultural_fit_status || "";
    return status.toLowerCase().includes("pass");
  });

  const isCfrFeedbackRequiredStatus = (status: any) => {
    const normalizedStatus = String(status || "").trim().toLowerCase();
    return [
      "cfr no show",
      "no show",
      "cfr disinterested",
      "disinterested",
      "cfr not eligible",
      "not eligible",
      "cfr pending",
      "cfr feedback pending",
    ].includes(normalizedStatus);
  };

  // Require CFR feedback only for the non-pass statuses that need review.
  const isCfrFeedbackPending =
    (currentApplicant?.interview_cultural_fit_round || []).some((round: any) =>
      round?.is_archived !== true && isCfrFeedbackRequiredStatus(round?.cultural_fit_status)
    ) &&
    !isLoadingCfrQuestions &&
    cfrAnswerStatus.totalQuestions > 0 &&
    cfrAnswerStatus.unansweredCount > 0;

  const isOfferStageDisabled = isStageDisabled(currentApplicant, "OFFER") || isCfrFeedbackPending;
  const isOfferLetterDisabled =
    isCfrFeedbackPending ||
    (isStageDisabled(currentApplicant, "OFFER") && !currentApplicant.final_decisions?.[0]?.offer_letter_status);
  const isOnboardedDisabled =
    isCfrFeedbackPending ||
    (isStageDisabled(currentApplicant, "OFFER") && !currentApplicant.final_decisions?.[0]?.onboarded_status);
  const isJoiningDateDisabled =
    isCfrFeedbackPending ||
    (isStageDisabled(currentApplicant, "OFFER") && !currentApplicant.final_decisions?.[0]?.joining_date);

  const offerDisabledReason = isCfrFeedbackPending
    ? "All questions in Cultural Fit Round (Detailed Feedback) must have an answer filled before Campus, Admission Letter, or Final Status fields are accessible."
    : "All rounds should be passed";

  // Check if student has started next rounds (to disable deletion of previous rounds)
  // Only count NON-archived records
  const hasLearningRoundData = (currentApplicant?.interview_learner_round || []).filter((r: any) => r?.is_archived !== true).length > 0;
  const hasCulturalRoundData = (currentApplicant?.interview_cultural_fit_round || []).filter((r: any) => r?.is_archived !== true).length > 0;
  const hasOfferData = !!currentApplicant?.campus_id || (currentApplicant?.final_decisions || []).length > 0;

  // ── Reset button visibility ──────────────────────────────────────────────
  // "After CFR" = student has final_decisions with offer_letter_status OR onboarded_status set
  const finalDecision = currentApplicant?.final_decisions?.[0];
  const isAfterCFR = !!(
    (finalDecision?.offer_letter_status) ||
    (finalDecision?.onboarded_status)
  );

  // Reset button enable hoga sirf jab student ke paas active (non-archived)
  // screening ya learning round ka koi data ho
  const hasActiveScreeningData = (currentApplicant?.exam_sessions || [])
    .some((s: any) => s?.is_archived !== true);
  const hasActiveLearningData = (currentApplicant?.interview_learner_round || [])
    .some((r: any) => r?.is_archived !== true);
  const hasEnoughDataToReset = hasActiveScreeningData || hasActiveLearningData;

  // Show for Admin (role 1) and role 3 — hidden for role 2 (Staff/Team without edit)
  const canShowResetButton = hasEditAccess && !isTeamUser && !isAfterCFR;
  // Disabled when no active screening/learning data exists
  const isResetButtonDisabled = !hasEnoughDataToReset;

  const hasHistory = archivedExamSessions.length > 0 || archivedLearnerRounds.length > 0 || archivedCulturalRounds.length > 0;

  // ── Handle Reset ─────────────────────────────────────────────────────────
  const handleResetStudent = async () => {
    if (!currentApplicant?.id) return;
    try {
      setIsResetting(true);
      await resetStudentData(currentApplicant.id);
      toast({
        title: "✅ Student Reset Successful",
        description: "Student has been moved back to Sourcing stage. Previous data is saved in history.",
        variant: "default",
        className: "border-green-500 bg-green-50 text-green-900",
      });
      setShowResetConfirm(false);
      // Refresh applicant data
      const fresh = await getStudentById(currentApplicant.id);
      const freshData = (fresh as any)?.data ?? fresh;
      if (freshData) setCurrentApplicant(freshData);
      setRefreshKey((prev) => prev + 1);
    } catch (error: any) {
      toast({
        title: "❌ Reset Failed",
        description: error?.message || "Could not reset student data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent
          className="max-w-[95vw] sm:max-w-[90vw] md:max-w-6xl max-h-[86vh] overflow-y-auto p-0 flex flex-col"
          data-onboarding="applicant-details-modal"
          data-onboarding-portal-root="true"
          onPointerDownOutside={(event) => {
            event.preventDefault();
          }}
          onInteractOutside={(event) => {
            event.preventDefault();
          }}
          onFocusOutside={(event) => {
            event.preventDefault();
          }}
        >
          <DialogHeader className="sticky top-0 z-50 flex w-full flex-col gap-3 bg-white p-4 px-6 sm:flex-row sm:items-center sm:justify-between border-b shadow-sm">
            <div className="min-w-0 flex-1">
              <DialogTitle
                className="text-xl font-bold text-gray-900"
                data-onboarding="applicant-details-title"
              >
                Applicant Details
              </DialogTitle>
              <DialogDescription className="sr-only">
                Review applicant information, round progress, and final status actions.
              </DialogDescription>
            </div>
            <div
              className="flex flex-shrink-0 items-center justify-end gap-3 pr-4"
              data-onboarding="applicant-details-actions"
            >
              <ContextualHelpWidget
                sectionId="applicant-details-rounds"
                sectionTitle="Applicant Details Guide"
                steps={applicantDetailsGuideSteps}
                demo={{
                  title: "Applicant details demo",
                  embedUrl: "https://www.youtube.com/embed/VIDEO_ID_APPLICANT_ROUNDS",
                  note: "Use a short under-60-second applicant details walkthrough here.",
                }}
                faqs={[
                  {
                    question: "How do I review round progress?",
                    answer: "Open the applicant details modal and follow Screening, Learning, and Cultural Fit sections in order.",
                  },
                  {
                    question: "Where can I view interview schedules?",
                    answer: "Use the View Schedules button inside Learning Round or Cultural Fit Round.",
                  },
                  {
                    question: "When do I update final status?",
                    answer: "After rounds are complete, use Admission Letter & Final Status to save the applicant outcome.",
                  },
                ]}
                showInlineButtons={false}
                showFloatingButton={
                  !showInterviewDetailsModal &&
                  !isScheduleModalOpen &&
                  !showTransitionsModal &&
                  !showStudentPreviewDialog
                }
                floatingContainer="body"
                showDemoButton={false}
                autoStartOnFirstVisit={false}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenStudentPreview}
                className="flex items-center gap-2 hover:bg-pink-50 shadow-sm transition-all"
                data-onboarding="applicant-details-student-preview"
              >
                Student Preview
              </Button>
              {/* History Button – always visible to admins */}
              {hasEditAccess && !isTeamUser && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowHistoryModal(true)}
                  className="flex items-center gap-2 hover:bg-blue-50 text-blue-700 border-blue-300 shadow-sm transition-all"
                >
                  <History className="h-4 w-4" />
                  History
                </Button>
              )}
              {/* Reset Button – only visible for Admin when student is at CFR or before */}
              {canShowResetButton && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowResetConfirm(true)}
                  disabled={isResetButtonDisabled}
                  title={isResetButtonDisabled ? "Reset ke liye pehle Screening ya Learning Round data hona zaroori hai" : "Reset Student Data"}
                  className="flex items-center gap-2 hover:bg-red-50 text-red-600 border-red-300 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset Data
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleTransitions}
                className="flex items-center gap-2 hover:bg-pink-50 shadow-sm transition-all"
                data-onboarding="applicant-details-transitions"
              >
                Transitions
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 w-8 p-0 flex items-center justify-center"
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Close</span>
              </Button>
            </div>
          </DialogHeader>

          <div className="w-full px-3 sm:px-4 py-3 sm:py-4 overflow-y-auto">
            <div className="grid grid-cols-1 gap-4 sm:gap-6">
            {/* Personal Information */}
            <div className="space-y-4" data-onboarding="applicant-details-personal">
              <h3 className="text-base sm:text-lg font-semibold">Personal Information</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    First Name
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="first_name"
                    displayValue={
                      currentApplicant?.first_name || ""
                    }
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Middle Name
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="middle_name"
                    displayValue={
                      currentApplicant?.middle_name || ""
                    }
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Last Name
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="last_name"
                    displayValue={currentApplicant?.last_name || ""}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Email
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="email"
                    displayValue={currentApplicant.email || ""}
                    onBeforeUpdate={handleEmailValidation}
                    onUpdate={handleUpdate}
                    onEditStart={() => setEmailError("")}
                    error={emailError}
                    disabled={!canEditApplicantDetails || isCheckingEmail}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Mobile Number
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="phone_number"
                    displayValue={currentApplicant.phone_number}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Date of Birth
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="dob"
                    displayValue={
                      currentApplicant.dob &&
                      currentApplicant.dob !== "N/A" &&
                      !isNaN(new Date(currentApplicant.dob).getTime())
                        ? String(currentApplicant.dob).slice(0, 10)
                        : currentApplicant.dob || ""
                    }
                    value={currentApplicant.dob || ""}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    WhatsApp Number
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="whatsapp_number"
                    displayValue={
                      currentApplicant.whatsapp_number || ""
                    }
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Gender
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="gender"
                    displayValue={currentApplicant.gender || ""}
                    options={[
                      { value: "male", label: "Male" },
                      { value: "female", label: "Female" },
                      { value: "other", label: "Other" },
                    ]}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Category
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="category_id"
                    value={currentApplicant.category_id ?? currentApplicant.cast_id}
                    displayValue={getLabel(castes, currentApplicant.category_id ?? currentApplicant.cast_id, "", "category_name")}
                    onUpdate={handleUpdate}
                    options={castes}
                    onEditStart={() => ensureFieldDataLoaded('category_id')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Qualification
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="qualification_id"
                    value={currentApplicant.qualification_id}
                    displayValue={getLabel(
                      qualifications,
                      currentApplicant.qualification_id,
                      "",
                      "qualification_name"
                    )}
                    onUpdate={handleUpdate}
                    options={qualifications}
                    onEditStart={() => ensureFieldDataLoaded('qualification_id')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    School / College Name
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="school_college_name"
                    displayValue={currentApplicant.school_college_name || ""}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                    placeholder="Enter school or college name"
                  />
                </div>

                {/* Conditional Graduation Fields */}
                {(currentApplicant.qualification_name?.toLowerCase().includes('pursuing') || 
                  qualifications.find(q => q.value === currentApplicant.qualification_id?.toString())?.label?.toLowerCase().includes('pursuing')) && (
                  <>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">
                        Graduation Year
                      </label>
                      <EditableCell
                        applicant={currentApplicant}
                        field="graduation_year"
                        value={currentApplicant.graduation_year}
                        displayValue={graduationYearDisplay}
                        onUpdate={handleUpdate}
                        options={graduationYearOptions}
                        disabled={!canEditApplicantDetails}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">
                        Graduation Mode
                      </label>
                      <EditableCell
                        applicant={currentApplicant}
                        field="graduation_mode"
                        value={currentApplicant.graduation_mode}
                        displayValue={graduationModeDisplay}
                        onUpdate={handleUpdate}
                        options={graduationModeOptions}
                        disabled={!canEditApplicantDetails}
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Current Work
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="current_status_id"
                    displayValue={
                      currentWorks.find(
                        (w) =>
                          w.value ===
                          currentApplicant.current_status_id?.toString()
                      )?.label || currentApplicant.current_status_name || ""
                    }
                    onUpdate={handleUpdate}
                    options={currentWorks}
                    onEditStart={() => ensureFieldDataLoaded('current_status_id')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    State
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="state"
                    displayValue={getLabel(stateOptions, currentApplicant.state, currentApplicant.state || "", "state_name")}
                    value={getStateCodeFromNameOrCode(currentApplicant.state) || ""}
                    onUpdate={handleStateChange}
                    options={stateOptions}
                    onEditStart={() => ensureFieldDataLoaded('state')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                {/* <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    City
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="city"
                    displayValue={currentApplicant.city || "Not provided"}
                    onUpdate={handleUpdate}
                  />
                </div> */}
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    District
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="district"
                    displayValue={currentApplicant.district || ""}
                    value={getCode(districtOptions, currentApplicant.district) || ""}
                    onUpdate={handleDistrictChange}
                    options={districtOptions}
                    disabled={
                      !canEditApplicantDetails || !selectedState || isLoadingDistricts
                    }
                    placeholder={!selectedState ? "Select state first" : "Select district"}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Block
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="block"
                    displayValue={currentApplicant.block || ""}
                    value={getCode(blockOptions, currentApplicant.block) || ""}
                    onUpdate={handleBlockChange}
                    options={blockOptions}
                    disabled={
                      !canEditApplicantDetails || !selectedDistrict || isLoadingBlocks
                    }
                    placeholder={!selectedDistrict ? "Select district first" : "Select block"}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Pincode
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="pin_code"
                    displayValue={currentApplicant.pin_code || ""}
                    onUpdate={handleUpdate}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Partner
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="partner_id"
                    value={currentApplicant.partner_id}
                    displayValue={currentApplicant.partner_name || partnerName || ""}
                    onUpdate={handleUpdate}
                    options={partners}
                    onEditStart={() => ensureFieldDataLoaded('partner_id')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Donor
                  </label>
                  <EditableCell
                    applicant={currentApplicant}
                    field="donor_id"
                    value={currentApplicant.donor_id}
                    displayValue={currentApplicant.donor_name || donorName || ""}
                    onUpdate={handleUpdate}
                    options={donors}
                    onEditStart={() => ensureFieldDataLoaded('donor_id')}
                    disabled={!canEditApplicantDetails}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Prefered school
                  </label>
                  <div className="text-sm">
                    {getLabel(schools, currentApplicant.initial_school_id, "—", "school_name")}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Prefered campus
                  </label>
                  <div className="text-sm">
                    {preferredCampusDisplay}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Mode
                  </label>
                  <div className="text-sm py-2">
                    {currentApplicant.mode === "Offline" ? "Offline" : "Online"}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Exam Centre
                  </label>
                  <div className="text-sm py-2">
                    {currentApplicant.exam_sessions?.[0]?.exam_centre || currentApplicant.exam_centre || "—"}
                  </div>
                </div>
              </div>
            </div>

            {/* Timestamps for Personal Details */}
            <div className="space-y-3 pt-4" data-onboarding="applicant-details-timestamps">
              <h4 className="text-base font-bold text-gray-900">Timestamps for Personal Details</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Created At
                  </label>
                  <p className="text-[13px] text-gray-500 mt-1">
                    {currentApplicant.created_at
                      ? new Date(currentApplicant.created_at).toLocaleString('sv-SE').substring(0, 16)
                      : "Not available"}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Last Updated
                  </label>
                  <div className="mt-1">
                    {currentApplicant.last_updated_by || currentApplicant.updated_at ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-gray-700">
                        {currentApplicant.last_updated_by && (
                          <span>
                            by {currentApplicant.last_updated_by}
                          </span>
                        )}
                        {currentApplicant.last_updated_by && currentApplicant.updated_at && (
                          <span>at</span>
                        )}
                        {currentApplicant.updated_at && (
                          <span className="whitespace-nowrap">
                            {new Date(currentApplicant.updated_at).toLocaleString('sv-SE').substring(0, 16)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[13px] text-gray-500 block">—</span>
                    )}
                  </div>
                </div>
                {currentApplicant.mode === "Offline" && currentApplicant.imported_at && (
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">
                      Imported At
                    </label>
                    <p className="text-[13px] text-gray-500 mt-1">
                      {new Date(currentApplicant.imported_at).toLocaleString('sv-SE').substring(0, 16)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <InlineSubform
            title="Screening Round"
            studentId={currentApplicant.id}
            initialData={initialScreeningData}
            containerId="applicant-round-screening"
            fields={screeningFields}
            submitApi={screeningSubmit}
            updateApi={screeningUpdate}
            deleteApi={API_MAP.screening.delete}
            canDelete={isAdmin && !isTeamUser}
            disableDelete={hasLearningRoundData}
            onSave={handleUpdate}
            disableAdd={isScreeningPassed}
            hideActions={isTeamUser}
            disabled={!canEditApplicantDetails}
          // disabledReason={!hasEditAccess ? "You do not have edit access" : undefined}
          />

          {/* LR Scheduling Accordion */}
          <Accordion type="single" collapsible value={activeSchedulingAccordion} onValueChange={setActiveSchedulingAccordion} className="w-full mb-2">
            <AccordionItem value="lr-scheduling" className="border-none">
              <AccordionTrigger className="w-fit flex-none inline-flex items-center gap-2 bg-pink-50 border border-pink-200 text-pink-700 hover:text-pink-800 hover:bg-pink-100 hover:no-underline py-2 px-4 rounded-md shadow-sm transition-colors">
                <CalendarIcon className="h-4 w-4" />
                <span className="font-semibold text-sm">LR Schedule Activity</span>
              </AccordionTrigger>
              <AccordionContent className="pt-2 pb-4">
                <ApplicantScheduling 
                  student={currentApplicant} 
                  targetRound="LR"
                  active={activeSchedulingAccordion === "lr-scheduling"}
                  onProfileUpdate={() => setRefreshKey(prev => prev + 1)}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>

          {/* Learning & Cultural Fit Rounds */}
          <div className="grid grid-cols-1 gap-4 sm:gap-6">
            <div className="col-span-full w-full">
              <InlineSubform
                key={`learning-${currentApplicant.id}-${liveScheduleData.length}`}
                title="Learning Round"
                studentId={currentApplicant.id}
                initialData={initialLearningData}
                containerId="applicant-round-learning"
                customActions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenInterviewDetails("LR")}
                    className="flex items-center gap-2"
                    data-onboarding="applicant-details-learning-action"
                  >
                    <CalendarIcon className="h-4 w-4" />
                    View Schedules
                  </Button>
                }
                fields={[
                  {
                    name: "learning_round_status",
                    label: "Status *",
                    type: "select" as const,
                    disabled: isStageDisabled(currentApplicant, "LR") || isLearningPassed,
                    options: getRoundStatusOptions("learning"),
                  },
                  {
                    name: "school_id",
                    label: "Qualifying School",
                    type: "component" as const,
                    component: ({ row, updateRow, disabled }: any) => {
                      // Read-only mode (no updateRow passed)
                      if (!updateRow) {
                        // Try to find school name from schools list by ID
                        const school = schools.find(s => s.value === row?.school_id?.toString());
                        if (school) {
                          return (
                            <span className="text-gray-900" title={school.label}>
                              {school.label}
                            </span>
                          );
                        }
                        // If school_name field exists in row, use it
                        if (row?.school_name && row.school_name.trim() !== "") {
                          return (
                            <span className="text-gray-900" title={row.school_name}>
                              {row.school_name}
                            </span>
                          );
                        }
                        // Fallback: show ID or dash
                        return <span className="text-gray-500">{row?.school_id || "—"}</span>;
                      }
                      
                      // Edit mode: Show dropdown with better styling
                      return (
                        <select
                          value={row?.school_id || ""}
                          onChange={(e) => updateRow("school_id", e.target.value)}
                          className={`border rounded px-3 py-2 min-w-[200px] bg-white hover:border-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                          disabled={!!disabled}
                        >
                          <option value="">Select School</option>
                          {schools.map((school) => (
                            <option key={school.value} value={school.value}>
                              {school.label}
                            </option>
                          ))}
                        </select>
                      );
                    },
                  },
                  {
                    name: "comments",
                    label: "Comments *",
                    type: "text" as const,
                    disabled: isStageDisabled(currentApplicant, "LR"),
                  },
                  {
                    name: "audit_info",
                    label: "Audit Info",
                    type: "readonly" as const,
                  },
                ]}
                submitApi={API_MAP.learning.submit}
                updateApi={API_MAP.learning.update}
                deleteApi={API_MAP.learning.delete}
                canDelete={isAdmin && !isTeamUser}
                disableDelete={hasCulturalRoundData}
                onSave={handleUpdate}
                disableAdd={isLearningPassed}
                hideActions={isTeamUser}
                disabled={isTeamUser || isStageDisabled(currentApplicant, "LR")}
                disabledReason={
                  isStageDisabled(currentApplicant, "LR")
                    ? "Student need to pass Screening Round"
                    : undefined
                }
              />
            </div>
            {/* CFR Scheduling Accordion */}
            <div className="col-span-full w-full mt-4">
              <Accordion type="single" collapsible value={activeSchedulingAccordion} onValueChange={setActiveSchedulingAccordion} className="w-full">
                <AccordionItem value="cfr-scheduling" className="border-none">
                  <AccordionTrigger className="w-fit flex-none inline-flex items-center gap-2 bg-pink-50 border border-pink-200 text-pink-700 hover:text-pink-800 hover:bg-pink-100 hover:no-underline py-2 px-4 rounded-md shadow-sm transition-colors">
                    <CalendarIcon className="h-4 w-4" />
                    <span className="font-semibold text-sm">CFR Schedule Activity</span>
                  </AccordionTrigger>
                  <AccordionContent className="pt-2 pb-4">
                    <ApplicantScheduling 
                      student={currentApplicant} 
                      targetRound="CFR"
                      active={activeSchedulingAccordion === "cfr-scheduling"}
                      onProfileUpdate={() => setRefreshKey(prev => prev + 1)}
                    />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>

            <div className="col-span-full w-full">
              <InlineSubform
                key={`cultural-${currentApplicant.id}-${liveScheduleData.length}-${refreshKey}`}
                title="Cultural Fit Round"
                studentId={currentApplicant.id}
                initialData={initialCulturalData}
                containerId="applicant-round-cultural"
                customActions={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleOpenInterviewDetails("CFR")}
                    className="flex items-center gap-2"
                    data-onboarding="applicant-details-cultural-action"
                  >
                    <CalendarIcon className="h-4 w-4" />
                    View Schedules
                  </Button>
                }
                fields={[
                  {
                    name: "cultural_fit_status",
                    label: "Status *",
                    type: "select" as const,
                    disabled: isStageDisabled(currentApplicant, "CFR") || isCulturalPassed,
                    options: cfrStatusOptions,
                  },
                  {
                    name: "comments",
                    label: "Feedback",
                    type: "component" as const,
                    disabled: isStageDisabled(currentApplicant, "CFR"),
                    component: ({ row, disabled }: any) => {
                      const isSaved = !!row?.id;
                      const rowQna = getCfrQnaFromRound(row);
                      const rowAnswerStatus = rowQna.length > 0
                        ? computeCfrAnswerStatus(cfrApiQuestions, rowQna)
                        : cfrAnswerStatus;
                      const isRowCfrFeedbackPending =
                        !isLoadingCfrQuestions &&
                        isCfrFeedbackRequiredStatus(row?.cultural_fit_status) &&
                        rowAnswerStatus.totalQuestions > 0 &&
                        rowAnswerStatus.unansweredCount > 0;
                      // Explicitly set read-only if it's a saved row and not currently being edited
                      const isReadOnly = !isRowCfrFeedbackPending && isSaved && !row?.isEditing;
                      
                      return (
                        <Button
                          size="sm"
                          variant={isRowCfrFeedbackPending ? "default" : "outline"}
                          disabled={isStageDisabled(currentApplicant, "CFR") && !isSaved}
                          className={`w-full text-xs font-medium ${
                            isRowCfrFeedbackPending
                              ? "bg-amber-600 hover:bg-amber-700 text-white border-amber-600 shadow-2xs"
                              : ""
                          }`}
                          onClick={async () => {
                            let feedbackApplicant = currentApplicant;
                            let latestApplicantFetched = false;
                            try {
                              const response = await getStudentById(String(currentApplicant.id));
                              const latestApplicant = response && typeof response === "object" && "data" in response
                                ? (response as any).data
                                : response;
                              if (latestApplicant?.id) {
                                feedbackApplicant = latestApplicant;
                                latestApplicantFetched = true;
                                setCurrentApplicant(latestApplicant);
                              }
                            } catch (error) {
                              console.error("Failed to refresh CFR feedback:", error);
                            }
                            setRefreshKey((prev) => prev + 1);

                            const apiRounds = (feedbackApplicant?.interview_cultural_fit_round || [])
                              .filter((round: any) => round?.is_archived !== true);
                            const apiRound = apiRounds.find(
                              (round: any) => row?.id && String(round?.id) === String(row.id)
                            );
                            const rowScheduleQna = Array.isArray(row?.schedule_info)
                              ? getCfrQnaFromSchedule(row.schedule_info[0])
                              : [];
                            const latestApiQna = apiRounds
                              .slice()
                              .reverse()
                              .map((round: any) => getCfrQnaFromRound(round))
                              .find((qna: any[]) => qna.length > 0) || [];
                            const apiQna = getCfrQnaFromRound(apiRound);
                            const qnaFromLatestData = latestApplicantFetched
                              ? (apiRound ? apiQna : latestApiQna)
                              : rowQna.length > 0
                                ? rowQna
                                : rowScheduleQna;
                            setSelectedCfrRow({
                              ...(apiRound || {}),
                              ...row,
                              cultural_fit_status:
                                apiRound?.cultural_fit_status ||
                                apiRound?.cultural_fit_round_status ||
                                row?.cultural_fit_status ||
                                row?.cultural_fit_round_status ||
                                row?.status ||
                                "",
                              qna: qnaFromLatestData,
                              _isReadOnly: isReadOnly,
                            });
                            setIsCfrFeedbackModalOpen(true);
                          }}
                        >
                          <Pencil className="h-3 w-3 mr-1" />
                          {isRowCfrFeedbackPending
                            ? `Answer Questions (${rowAnswerStatus.unansweredCount} pending)`
                            : (isSaved ? (row?.isEditing ? "View" : "View") : "Add")}
                        </Button>
                      );
                    },
                  },
                  {
                    name: "audit_info",
                    label: "Audit Info",
                    type: "readonly" as const,
                  }
                ]}
                submitApi={API_MAP.cultural.submit}
                updateApi={API_MAP.cultural.update}
                deleteApi={API_MAP.cultural.delete}
                canDelete={isAdmin && !isTeamUser}
                disableDelete={hasOfferData}
                onSave={handleUpdate}
                disableAdd={isCulturalPassed}
                hideActions={isTeamUser}
                disabled={isTeamUser || isStageDisabled(currentApplicant, "CFR")}
                disabledReason={
                  isStageDisabled(currentApplicant, "CFR")
                    ? "Student need to pass Learning Round"
                    : undefined
                }
              />
            </div>

            {/* Offer and Final Status */}
            <div className="space-y-4" data-onboarding="applicant-details-offer">
              <div className="rounded-lg border border-border p-4 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-semibold">Admission Letter & Final Status</h3>
                  <div className="flex items-center gap-2">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="h-7 px-3 text-[11px] font-bold border-pink-200 bg-pink-50 text-pink-600 hover:bg-pink-100 hover:text-pink-700 hover:border-pink-300 transition-all shadow-sm whitespace-nowrap"
                            onClick={() => setShowTemplatesInfo(true)}
                          >
                            <FileText className="h-3.5 w-3.5 mr-1.5" />
                            Available Admission Letter Templates
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>View available admission letter templates</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {isCfrFeedbackPending && (
                      <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-800 flex items-center gap-1 text-xs font-medium">
                        <Lock className="h-3 w-3" /> Locked (Pending CFR Feedback)
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <label className="text-sm font-medium text-muted-foreground whitespace-nowrap">
                      Campus <span className="text-red-500">*</span>
                    </label>
                  </div>

                  {isOfferStageDisabled ? (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <EditableCell
                              applicant={currentApplicant}
                              field="campus_id"
                              value={currentApplicant.campus_id}
                              displayValue=""
                              onUpdate={handleUpdate}
                              options={campus}
                              onEditStart={() => ensureFieldDataLoaded('campus_id')}
                              disabled={true}
                              placeholder="Select campus"
                            />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm text-center">
                          <p>{offerDisabledReason}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    <div className={!currentApplicant.campus_id && (currentApplicant.final_decisions?.[0]?.offer_letter_status || currentApplicant.final_decisions?.[0]?.onboarded_status) ? "border-2 border-red-500 rounded" : ""}>
                      <EditableCell
                        applicant={currentApplicant}
                        field="campus_id"
                        value={currentApplicant.campus_id}
                        displayValue={getLabel(
                          campus,
                          currentApplicant.campus_id,
                          "",
                          "campus_name"
                        )}
                        onUpdate={handleUpdate}
                        options={campus}
                        onEditStart={() => ensureFieldDataLoaded('campus_id')}
                        disabled={!canEditApplicantDetails}
                        placeholder="Select campus"
                      />
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Admission Letter Status
                  </label>
                  {isOfferLetterDisabled ? (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <EditableCell
                              applicant={currentApplicant}
                              field="offer_letter_status"
                              value={
                                currentApplicant.final_decisions?.[0]
                                  ?.offer_letter_status
                              }
                              displayValue={
                                currentApplicant.final_decisions?.[0]
                                  ?.offer_letter_status || ""
                              }
                              options={[
                                {
                                  value: "Admission Letter Pending",
                                  label: "Admission Letter Pending",
                                },
                                { value: "Admission Letter Sent", label: "Admission Letter Sent" },
                                {
                                  value: "manually_sent",
                                  label: "Manually Sent (e.g., via WhatsApp)",
                                },
                                {
                                  value: "Admission Letter Accepted",
                                  label: "Admission Letter Accepted",
                                },
                                {
                                  value: "Admission Letter Declined",
                                  label: "Admission Letter Declined",
                                },
                                { value: "Waitlisted", label: "Waitlisted" },
                                {
                                  value: "Selected but not joined",
                                  label: "Selected but not joined",
                                },
                              ]}
                              disabled={true}
                              placeholder="Select admission letter status"
                              onUpdate={async (value) => {
                                await handleOfferLetterStatusChange(value);
                              }}
                            />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm text-center">
                          <p>{offerDisabledReason}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    <EditableCell
                      applicant={currentApplicant}
                      field="offer_letter_status"
                      value={
                        currentApplicant.final_decisions?.[0]
                          ?.offer_letter_status
                      }
                      displayValue={
                        currentApplicant.final_decisions?.[0]
                          ?.offer_letter_status || ""
                      }
                      options={[
                        { value: "Admission Letter Pending", label: "Admission Letter Pending" },
                        { value: "Admission Letter Sent", label: "Admission Letter Sent" },
                        { value: "manually_sent", label: "Manually Sent (e.g., via WhatsApp)" },
                        { value: "Admission Letter Accepted", label: "Admission Letter Accepted" },
                        { value: "Admission Letter Declined", label: "Admission Letter Declined" },
                        { value: "Waitlisted", label: "Waitlisted" },
                        {
                          value: "Selected but not joined",
                          label: "Selected but not joined",
                        },
                      ]}
                      disabled={!canEditApplicantDetails}
                      placeholder="Select admission letter status"
                      onUpdate={async (value) => {
                        await handleOfferLetterStatusChange(value);
                      }}
                    />
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Admission letter sent
                  </label>
                  <div className="mt-1">
                    {currentApplicant.final_decisions?.[0]?.offer_letter_sent_by || currentApplicant.final_decisions?.[0]?.offer_letter_sent_at ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[13px] pt-1 text-gray-700">
                        {currentApplicant.final_decisions?.[0]?.offer_letter_sent_by && (
                          <span>
                            by {currentApplicant.final_decisions[0].offer_letter_sent_by}
                          </span>
                        )}
                        {currentApplicant.final_decisions?.[0]?.offer_letter_sent_by && currentApplicant.final_decisions?.[0]?.offer_letter_sent_at && (
                          <span>at</span>
                        )}
                        {currentApplicant.final_decisions?.[0]?.offer_letter_sent_at && (
                          <span className="whitespace-nowrap">
                            {new Date(currentApplicant.final_decisions[0].offer_letter_sent_at).toLocaleString('sv-SE').substring(0, 16)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[13px] text-gray-500 block pt-1">—</span>
                    )}
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Onboarded Status
                  </label>
                  {isOnboardedDisabled ? (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div>
                            <EditableCell
                              applicant={currentApplicant}
                              field="onboarded_status"
                              value={
                                currentApplicant.final_decisions?.[0]
                                  ?.onboarded_status
                              }
                              displayValue={
                                currentApplicant.final_decisions?.[0]
                                  ?.onboarded_status || ""
                              }
                              options={[
                                { value: "Onboarded", label: "Onboarded" },
                              ]}
                              disabled={true}
                              placeholder="Select onboarded status"
                              onUpdate={async (value) => {
                                await handleFinalDecisionUpdate(
                                  "onboarded_status",
                                  value
                                );
                              }}
                            />
                          </div>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-sm text-center">
                          <p>{offerDisabledReason}</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ) : (
                    <EditableCell
                      applicant={currentApplicant}
                      field="onboarded_status"
                      value={
                        currentApplicant.final_decisions?.[0]
                          ?.onboarded_status
                      }
                      displayValue={
                        currentApplicant.final_decisions?.[0]
                          ?.onboarded_status || ""
                      }
                      options={[{ value: "Onboarded", label: "Onboarded" }]}
                      disabled={!canEditApplicantDetails}
                      placeholder="Select onboarded status"
                      onUpdate={async (value) => {
                        await handleFinalDecisionUpdate(
                          "onboarded_status",
                          value
                        );
                      }}
                    />
                  )}
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Joining Date
                </label>
                {isJoiningDateDisabled ? (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div>
                          <input
                            type="date"
                            className="border-0 bg-transparent px-1 py-1 w-full block cursor-not-allowed opacity-60 text-sm text-gray-500"
                            value=""
                            disabled={true}
                          />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-sm text-center">
                        <p>{offerDisabledReason}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ) : (
                  <input
                    type="date"
                    className="border border-transparent hover:border-gray-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded px-2 py-1 w-full block text-sm transition-all bg-transparent hover:bg-gray-50 cursor-pointer text-gray-700"
                    value={
                      joiningDate ||
                      currentApplicant.final_decisions?.[0]?.joining_date?.split(
                        "T"
                      )[0] ||
                      ""
                    }
                    disabled={!canEditApplicantDetails}
                    onChange={async (e) => {
                      const selectedDate = e.target.value;
                      setJoiningDate(selectedDate);

                      try {
                        // Call API immediately when date changes
                        await handleFinalDecisionUpdate(
                          "joining_date",
                          selectedDate || null
                        );

                        // Immediately sync
                        setCurrentApplicant((prev) => ({
                          ...prev,
                          final_decisions: [
                            {
                              ...(prev.final_decisions?.[0] || {}),
                              joining_date: selectedDate,
                            },
                          ],
                        }));
                      } catch (err) {
                        // console.error("Failed to update joining date:", err);
                      }
                    }}
                  />
                )}
                </div>
                
                {/* Final Note - Inside Grid */}
                <FinalNoteSection 
                  currentApplicant={currentApplicant}
                  canEditApplicantDetails={canEditApplicantDetails}
                  handleFinalDecisionUpdate={handleFinalDecisionUpdate}
                />
              </div>
              </div>
            </div>

            {/* Audit Information */}
            <div className="space-y-4">
              <div className="space-y-3 pt-4">
                <h4 className="text-sm font-semibold text-muted-foreground">Timestamps for Final Status</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Final Status Created At
                    </label>
                    <p className="text-[13px] text-gray-500 mt-1 pt-1">
                      {currentApplicant.final_decisions?.[0]?.created_at
                        ? new Date(currentApplicant.final_decisions[0].created_at).toLocaleString('sv-SE').substring(0, 16)
                        : "Not available"}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Final Status Updated
                    </label>
                    <div className="mt-1 pt-1">
                      {currentApplicant.final_decisions?.[0]?.last_status_updated_by || currentApplicant.final_decisions?.[0]?.updated_at ? (
                        <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-gray-700">
                          {currentApplicant.final_decisions?.[0]?.last_status_updated_by && (
                            <span>
                              by {currentApplicant.final_decisions[0].last_status_updated_by}
                            </span>
                          )}
                          {currentApplicant.final_decisions?.[0]?.last_status_updated_by && currentApplicant.final_decisions?.[0]?.updated_at && (
                            <span>at</span>
                          )}
                          {currentApplicant.final_decisions?.[0]?.updated_at && (
                            <span className="whitespace-nowrap">
                              {new Date(currentApplicant.final_decisions[0].updated_at).toLocaleString('sv-SE').substring(0, 16)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[13px] text-gray-500 block">—</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog
      open={showStudentPreviewDialog}
      onOpenChange={(open) => {
        setShowStudentPreviewDialog(open);
        if (!open) {
          setShowEmbeddedStudent(false);
          setIframeSrc("");
          setStudentViewData(null);
          setStudentViewPhone("");
        }
      }}
    >
      <DialogContent className="max-w-[98vw] sm:max-w-6xl max-h-[95vh] overflow-y-auto p-3 sm:p-4">
        <DialogHeader className="space-y-1">
          <DialogTitle>Student View Preview</DialogTitle>
          <DialogDescription>
            Student page preview inside this modal.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">

          {showEmbeddedStudent && (
            <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <div className="flex-1">
                  {/* Header section intentionally minimal */}
                </div>
                <div className="flex items-center gap-2">
                 
                  <Button size="sm" className="h-8 px-3 text-xs" onClick={() => window.open(iframeSrc || "/students/final-result", "_blank")}>
                    Open in new tab
                  </Button>
                </div>
              </div>
              <div className="h-[72vh] w-full">
                <iframe
                  src={iframeSrc || "/students/final-result"}
                  className="h-full w-full border-0"
                  title="Student View Preview"
                />
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>

      <Dialog
        open={isQuestionSetPreviewOpen}
        onOpenChange={(open) => {
          setIsQuestionSetPreviewOpen(open);
          if (!open) {
            setPreviewSetName("");
            setPreviewSetQuestions([]);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>{previewSetName || "Question Set"}</DialogTitle>
            <DialogDescription>
              Questions in this set
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-2">
            {isLoadingQuestionSetPreview ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading set questions...
              </div>
            ) : previewSetQuestions.length > 0 ? (
              <div className="space-y-4">
                {previewSetQuestions.map((question: any, index: number) => (
                  <div key={question.id || `${question.question_text || "q"}-${index}`} className="rounded-lg border bg-white p-4 shadow-sm">
                    <p className="mb-2 text-sm font-semibold text-gray-800">
                      {index + 1}. {question.english_text || question.question_text || "Untitled question"}
                    </p>

                    {Array.isArray(question.english_options || question.options) && (question.english_options || question.options).length > 0 && (
                      <ul className="space-y-1 text-sm text-gray-700">
                        {(question.english_options || question.options).map((option: any, optionIndex: number) => (
                          <li key={`${question.id || index}-option-${optionIndex}`} className="flex gap-2">
                            <span className="font-medium">{String.fromCharCode(65 + optionIndex)}.</span>
                            <span>{typeof option === "string" ? option : option?.option_text || option?.text || "Option"}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No questions available for this set.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {showEditModal && (
        <InlineEditModal
          applicant={currentApplicant}
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          onSuccess={handleEditSuccess}
        />
      )}

      {showTransitionsModal && (
        <TransitionsModal
          isOpen={showTransitionsModal}
          onClose={() => setShowTransitionsModal(false)}
          studentId={currentApplicant?.id}
          stages={stages}
          statuses={currentstatusList}
        />
      )}

      {/* Confirmation Dialog for "Offer Sent" */}
      <AlertDialog open={showOfferSentConfirmation} onOpenChange={setShowOfferSentConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Admission Letter Sent</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to mark this Admission Letter as "Admission Letter Sent"? This action will update the applicant's admission letter status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelOfferSent}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmOfferSent}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Reset Student Data Confirmation ── */}
      <AlertDialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <RotateCcw className="h-5 w-5" />
              Reset Student Data?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                Student <strong>{currentApplicant?.first_name} {currentApplicant?.last_name}</strong> will be moved back to the <strong>Sourcing</strong> stage and their current school/status will be cleared.
              </span>
              <span className="block text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2 text-sm">
                ⚠️ Previous data will not be deleted — it will be saved in history and can be viewed via the "History" button.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isResetting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleResetStudent}
              disabled={isResetting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isResetting ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Resetting...</>
              ) : (
                "Yes, Reset"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Student History Modal ── */}
      <Dialog open={showHistoryModal} onOpenChange={setShowHistoryModal}>
        <DialogContent className="w-[95vw] max-w-7xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-full">
                <History className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-gray-900">
                  Past Attempts History
                </DialogTitle>
                <DialogDescription className="text-sm text-gray-500 mt-0.5">
                  {currentApplicant?.first_name} {currentApplicant?.last_name} — {historyAttemptNumbers.length > 0 ? `${historyAttemptNumbers.length} past ${historyAttemptNumbers.length === 1 ? "attempt" : "attempts"} found` : "no past attempts"}
                </DialogDescription>
              </div>
            </div>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">

            <div className="mb-4 grid flex-none grid-cols-2 rounded-lg bg-blue-50 p-1" role="tablist" aria-label="Applicant history">
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "round-results"}
                onClick={() => setHistoryTab("round-results")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${historyTab === "round-results" ? "bg-white text-blue-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}
              >
                Round Results
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "schedule-activity"}
                onClick={() => setHistoryTab("schedule-activity")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${historyTab === "schedule-activity" ? "bg-white text-blue-700 shadow-sm" : "text-gray-600 hover:text-gray-900"}`}
              >
                Schedule Activity
              </button>
            </div>

            {historyTab === "round-results" ? <>
            {groupedAttempts.length === 0 && (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                  <History className="h-8 w-8 text-gray-300" />
                </div>
                <p className="text-gray-500 font-medium">No past attempts found</p>
                <p className="text-gray-400 text-sm mt-1">History will appear here after a reset is performed.</p>
              </div>
            )}

            <Accordion type="multiple" defaultValue={groupedAttempts.length > 0 ? [`attempt-${groupedAttempts[0].attemptNumber}`] : []} className="w-full space-y-4">
              {groupedAttempts.map((attempt, index) => {
                const isLatest = index === 0;
                // Get maximum date from all records for this attempt to display at the right side
                let maxDate = 0;
                [...attempt.screening, ...attempt.learning, ...attempt.cultural].forEach(r => {
                  const d = new Date(r.created_at || r.updated_at || 0).getTime();
                  if (d > maxDate) maxDate = d;
                });
                const attemptDateLabel = maxDate > 0 ? new Date(maxDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : "";
                
                return (
                  <AccordionItem key={attempt.attemptNumber} value={`attempt-${attempt.attemptNumber}`} className="border rounded-lg overflow-hidden bg-white shadow-sm">
                    <AccordionTrigger className="px-4 py-3 hover:no-underline bg-gray-50 flex items-center justify-between group">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-gray-900">Attempt {attempt.attemptNumber}</span>
                      </div>
                      <div className="flex items-center gap-2 ml-auto pr-4">
                        <span className="text-sm text-gray-500 group-hover:text-gray-700 transition-colors">
                          {attemptDateLabel}
                        </span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="p-0 border-t">
                       <div className="overflow-x-auto">
                         <table className="w-full text-sm text-left">
                           <thead className="bg-white text-gray-500 font-medium border-b border-gray-100">
                             <tr>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Round</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Status</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Marks</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Qualifying school</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Set</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Test date</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Exam centre</th>
                               <th className="px-3 py-2 min-w-[220px] font-medium">Feedback</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Updated by</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Created at</th>
                               <th className="px-3 py-2 whitespace-nowrap font-medium">Updated at</th>
                             </tr>
                           </thead>
                           <tbody className="divide-y divide-gray-100 bg-white [&_td]:align-top">
                              {/* Screening Row */}
                              {attempt.screening.map((session: any, i: number) => {
                                const status = session.status || "—";
                                const isPassed = status.toLowerCase().includes("pass");
                                const isFailed = status.toLowerCase().includes("fail");
                                return (
                                  <tr key={`scr-${i}`} className="hover:bg-gray-50/50">
                                    <td className="px-3 py-2 whitespace-nowrap font-semibold text-gray-900">{session.stage_name || "Screening Round"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${isPassed ? 'bg-green-100 text-green-700' : isFailed ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                                        {status}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.obtained_marks ?? "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.school_name || session.school_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.set_name || session.question_set_name || session.question_set_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.date_of_test ? new Date(session.date_of_test).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.exam_centre || "—"}</td>
                                    <td className="px-3 py-2"><HistoryCommentCell comments={session.comments} /></td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.last_updated_by || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.created_at ? new Date(session.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{session.updated_at ? new Date(session.updated_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                  </tr>
                                )
                              })}

                              {/* Learning Row */}
                              {attempt.learning.map((round: any, i: number) => {
                                const status = round.learning_round_status || "—";
                                const isPassed = status.toLowerCase().includes("pass");
                                const isFailed = status.toLowerCase().includes("fail");
                                return (
                                  <tr key={`lr-${i}`} className="hover:bg-gray-50/50">
                                    <td className="px-3 py-2 whitespace-nowrap font-semibold text-gray-900">{round.stage_name || "Learning Round"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${isPassed ? 'bg-green-100 text-green-700' : isFailed ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
                                        {status}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.obtained_marks ?? "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.school_name || round.school_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.set_name || round.question_set_name || round.question_set_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.date_of_test ? new Date(round.date_of_test).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.exam_centre || round.mode || "—"}</td>
                                    <td className="px-3 py-2"><HistoryCommentCell comments={round.comments} /></td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.last_updated_by || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.created_at ? new Date(round.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.updated_at ? new Date(round.updated_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                  </tr>
                                )
                              })}

                              {/* Cultural Fit Row */}
                              {attempt.cultural.map((round: any, i: number) => {
                                const status = round.cultural_fit_status || round.cultural_fit_round_status || "—";
                                const isPassed = status.toLowerCase().includes("pass");
                                const isFailed = status.toLowerCase().includes("fail");
                                return (
                                  <tr key={`cfr-${i}`} className="hover:bg-gray-50/50">
                                    <td className="px-3 py-2 whitespace-nowrap font-semibold text-gray-900">{round.stage_name || "Culture Fit Round"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${isPassed ? 'bg-green-100 text-green-700' : isFailed ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                                        {status}
                                      </span>
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.obtained_marks ?? "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.school_name || round.school_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.set_name || round.question_set_name || round.question_set_id || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.date_of_test ? new Date(round.date_of_test).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.exam_centre || round.mode || "—"}</td>
                                    <td className="px-3 py-2"><HistoryCommentCell comments={round.comments} /></td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.last_updated_by || "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.created_at ? new Date(round.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                    <td className="px-3 py-2 whitespace-nowrap">{round.updated_at ? new Date(round.updated_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : "—"}</td>
                                  </tr>
                                )
                              })}
                           </tbody>
                         </table>
                       </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
            </> : (
              <div className="space-y-4">
                {isLoadingArchivedSchedulingHistory && (
                  <div className="py-10 text-center text-sm text-gray-500">Loading archived schedule activity…</div>
                )}
                {!isLoadingArchivedSchedulingHistory && schedulingHistoryError && archivedSchedulingHistory.length === 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-6 text-center text-sm text-amber-800">
                    Could not load schedule activity. Please close and reopen History to try again.
                  </div>
                )}
                {!isLoadingArchivedSchedulingHistory && archivedSchedulingRowsWithoutAttempt > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {archivedSchedulingRowsWithoutAttempt} archived scheduling {archivedSchedulingRowsWithoutAttempt === 1 ? "record is" : "records are"} missing an attempt number, so {archivedSchedulingRowsWithoutAttempt === 1 ? "it is" : "they are"} not assigned to an attempt.
                  </div>
                )}
                {!isLoadingArchivedSchedulingHistory && !schedulingHistoryError && historyAttemptNumbers.length === 0 && (
                  <div className="rounded-lg border border-dashed py-12 text-center">
                    <History className="mx-auto mb-3 h-8 w-8 text-gray-300" />
                    <p className="font-medium text-gray-500">No archived schedule activity found</p>
                  </div>
                )}
                <Accordion
                  key={`schedule-history-${historyAttemptNumbers.join("-")}`}
                  type="multiple"
                  defaultValue={historyAttemptNumbers.length ? [`schedule-attempt-${historyAttemptNumbers[0]}`] : []}
                  className="min-h-0 space-y-3"
                >
                {historyAttemptNumbers.map((attemptNumber) => {
                  const attemptScheduleRows = archivedSchedulingHistory
                    .filter((row: any) => Number(row.attempt_number) === attemptNumber)
                    .sort((a: any, b: any) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
                  const latestAttemptDate = attemptScheduleRows.reduce((latest: number, row: any) => {
                    const timestamp = new Date(row.created_at || row.updated_at || 0).getTime();
                    return timestamp > latest ? timestamp : latest;
                  }, 0);
                  const attemptDateLabel = latestAttemptDate
                    ? new Date(latestAttemptDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
                    : "";
                  return (
                    <AccordionItem key={`schedule-attempt-${attemptNumber}`} value={`schedule-attempt-${attemptNumber}`} className="overflow-hidden rounded-lg border bg-white shadow-sm">
                      <AccordionTrigger className="bg-white px-4 py-3 hover:bg-gray-50 hover:no-underline [&>svg]:shrink-0">
                        <div className="flex w-full items-center justify-between gap-3 text-left">
                          <span className="font-semibold text-gray-900">Attempt {attemptNumber}</span>
                          {attemptDateLabel && <span className="ml-auto mr-2 text-xs font-normal text-gray-500">{attemptDateLabel}</span>}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="border-t p-3 sm:p-4">
                        {attemptScheduleRows.length === 0 ? (
                          <div className="px-3 py-5 text-sm text-gray-400">No archived schedule activity for this attempt.</div>
                        ) : (
                          <div className="overflow-x-auto rounded-lg border border-gray-200">
                            <table className="w-full min-w-[680px] text-left text-sm">
                              <thead className="border-b bg-white text-xs font-medium text-gray-500">
                                <tr>
                                  <th className="px-3 py-2">Round</th>
                                  <th className="px-3 py-2">Method</th>
                                  <th className="px-3 py-2">Status</th>
                                  <th className="px-3 py-2">Remarks</th>
                                  <th className="px-3 py-2">Logged by</th>
                                  <th className="whitespace-nowrap px-3 py-2">Date</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 [&_td]:align-top">
                                {attemptScheduleRows.map((row: any, index: number) => {
                                  const status = row.status || "—";
                                  const round = row.round ?? row.round_type ?? "—";
                                  const remarkKey = `${round}-${row.id ?? `${attemptNumber}-${index}`}`;
                                  const isRemarkExpanded = expandedScheduleRemarks.has(remarkKey);
                                  const statusClass = status.toLowerCase().includes("schedule")
                                    ? "bg-blue-100 text-blue-700"
                                    : status.toLowerCase().includes("callback")
                                      ? "bg-amber-100 text-amber-700"
                                      : "bg-gray-100 text-gray-700";
                                  return (
                                    <tr key={row.id ?? `${round}-${index}`} className="hover:bg-gray-50">
                                      <td className="px-3 py-2"><span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">{round}</span></td>
                                      <td className="px-3 py-2">{row.scheduling_method || "—"}</td>
                                      <td className="px-3 py-2"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{status}</span></td>
                                      <td className="max-w-[320px] px-3 py-2">
                                        <span className={isRemarkExpanded ? "whitespace-normal" : "line-clamp-2"}>{row.remarks || "—"}</span>
                                        {(row.remarks || "").length > 90 && (
                                          <button
                                            type="button"
                                            className="mt-1 block text-xs font-medium text-blue-600 hover:text-blue-800"
                                            onClick={() => setExpandedScheduleRemarks((previous) => {
                                              const next = new Set(previous);
                                              if (next.has(remarkKey)) next.delete(remarkKey);
                                              else next.add(remarkKey);
                                              return next;
                                            })}
                                          >
                                            {isRemarkExpanded ? "Read less" : "Read more"}
                                          </button>
                                        )}
                                      </td>
                                      <td className="px-3 py-2">{row.logged_by || "System"}</td>
                                      <td className="whitespace-nowrap px-3 py-2">{row.created_at ? new Date(row.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}</td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
                </Accordion>
                {!isLoadingArchivedSchedulingHistory && schedulingHistoryError && archivedSchedulingHistory.length > 0 && (
                  <p className="text-center text-xs text-amber-700">Some schedule activity could not be loaded.</p>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 border-t bg-gray-50 flex justify-end">
            <Button onClick={() => setShowHistoryModal(false)} className="bg-blue-600 hover:bg-blue-700 text-white px-6">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Interview Modal */}
      <ScheduleInterviewModal
        isOpen={isScheduleModalOpen}
        onClose={() => {
          setIsScheduleModalOpen(false);
          setRescheduleData(null); // Clear reschedule data when closing
        }}
        onSchedule={handleScheduleInterview}
        slotData={null}
        allAvailableSlots={availableSlots}
        isDirectScheduleMode={true}
        isLoading={schedulingInProgress}
        initialStudentId={currentApplicant?.id?.toString()}
        initialStudentEmail={currentApplicant?.email}
        initialStudentName={currentApplicant?.name}
        isRescheduleMode={!!rescheduleData}
      />

      {/* Interview Details Modal - Shows all schedules with cancel/reschedule */}
      <InterviewDetailsModal
        isOpen={showInterviewDetailsModal}
        onClose={() => setShowInterviewDetailsModal(false)}
        scheduleInfo={
          interviewDetailsRoundType === "LR" 
            ? liveScheduleData.filter((s: any) => s.slot_type === "LR")
            : liveScheduleData.filter((s: any) => s.slot_type === "CFR")
        }
        roundType={interviewDetailsRoundType || "LR"}
        studentName={currentApplicant?.name || ""}
        onCancel={handleCancelSchedule}
        onReschedule={handleRescheduleClick}
        onScheduleNew={handleScheduleNewFromDetails}
        canManage={isAdmin}
        currentUserEmail={user?.email || ""}
        isAdmin={isAdmin}
        isStageDisabled={isStageDisabled(currentApplicant, interviewDetailsRoundType || "LR")}
        hasPassedRound={hasPassedRound(currentApplicant, interviewDetailsRoundType || "LR")}
      />

      {isCfrFeedbackModalOpen && (
        <CfrFeedbackModal
          isOpen={isCfrFeedbackModalOpen}
          onClose={() => setIsCfrFeedbackModalOpen(false)}
          studentId={currentApplicant?.id}
          existingData={selectedCfrRow}
          questionCatalog={cfrApiQuestions}
          onSuccess={async () => {
            await handleUpdate();
            setRefreshKey(prev => prev + 1);
          }}
          studentDetails={currentApplicant}
        />
      )}

      {/* {showCommentsModal && (
        <ApplicantCommentsModal
          applicantId={currentApplicant.id || ""}
          applicantName={currentApplicant.name || ""}
          isOpen={showCommentsModal}
          onClose={() => setShowCommentsModal(false)}
        />
      )} */}
      {/* Available Templates Info Dialog */}
      <Dialog open={showTemplatesInfo} onOpenChange={setShowTemplatesInfo}>
        <DialogContent className="max-w-md border-none shadow-2xl">
          <DialogHeader className="pb-4 border-b">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-black-700">
              <FileText className="h-5 w-5" />
              Available Admission Letter Templates
            </DialogTitle>
            <DialogDescription className="text-gray-500 font-medium">
              Campuses and schools with valid admission letter templates ready.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            {isLoadingTemplates ? (
              <div className="flex flex-col items-center justify-center p-12 space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-pink-500" />
                <p className="text-sm text-muted-foreground animate-pulse">Fetching latest templates...</p>
              </div>
            ) : availableTemplates.length === 0 ? (
              <div className="text-center py-10 bg-gray-50 rounded-xl border-2 border-dashed">
                <p className="text-gray-400 font-medium">No templates found in the system.</p>
              </div>
            ) : (
              <div className="grid gap-3">
                {availableTemplates.map((item: any, idx: number) => (
                  <div key={idx} className="group p-4 border rounded-xl bg-white hover:border-pink-300 hover:shadow-md transition-all duration-200">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-bold text-gray-800 group-hover:text-pink-700 transition-colors">{item.campus_name}</h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-50 text-pink-600 border border-pink-100 uppercase">
                        {item.available_schools?.length || 0} {item.available_schools?.length === 1 ? 'Template' : 'Templates'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.available_schools?.map((school: string) => (
                        <Badge 
                          key={school} 
                          variant="secondary" 
                          className="bg-gray-100 hover:bg-pink-100 text-gray-700 hover:text-pink-700 border-none px-3 py-1 text-xs font-semibold transition-colors"
                        >
                          {school}
                        </Badge>
                      ))}
                    </div>
                    {item.files?.length > 0 && (
                      <div className="mt-3 pt-2 border-t border-dashed border-gray-100">
                        {/* <p className="text-[10px] text-gray-400 font-medium flex items-center gap-1">
                          <Check className="h-2.5 w-2.5 text-green-500" />
                          HTML Templates Verified
                        </p> */}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-end pt-4 border-t mt-2">
            <Button 
              onClick={() => setShowTemplatesInfo(false)}
              className="bg-pink-600 hover:bg-pink-700 text-white font-bold px-8"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
