import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import {
  CheckCircle2,
  Circle,
  AlertCircle,
  User,
  FileText,
  Loader2,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { getFriendlyErrorMessage } from "@/utils/errorUtils";

import {
  createStudent,
  submitScreeningRound,
  uploadProfileImage,
  getStudentDataByEmail,
  getStudentDataByPhone,
  getConfigurationStates,
  getConfigurationDistricts,
  getEligibleCampuses,
  type EligibleCampusSchoolResponse,
  type EligibleCampusesResponse,
} from "@/utils/api";
import { detectHumanFace } from "@/utils/faceVerification";
import { useOnDemandReferenceData } from "@/hooks/useOnDemandReferenceData";

const cn = (...classes: (string | undefined | null | boolean)[]) => {
  return classes.filter(Boolean).join(" ");
};

interface CampusEligibilityItem {
  id: string;
  name: string;
  eligible: boolean;
  reason?: string;
  schools: EligibleCampusSchoolResponse[];
}

const normalizeCampusEligibility = (response: EligibleCampusesResponse): CampusEligibilityItem[] =>
  (Array.isArray(response.data) ? response.data : []).map((campus) => ({
    id: String(campus.id),
    name: campus.display_name,
    eligible: campus.is_eligible,
    reason: campus.ineligible_reasons.length ? campus.ineligible_reasons.join(", ") : undefined,
    schools: campus.schools,
  }));

const getEligibleCampusSchools = (campus: CampusEligibilityItem | undefined) => {
  if (!campus) return [];

  return campus.schools
    .filter((school) => school.is_open && school.is_eligible)
    .map((school) => ({
      id: String(school.school_id),
      name: school.display_name,
    }))
    .filter((school) => school.id && school.name);
};

interface AddApplicantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newApplicant: any) => void;
  guidedTab?: "basic" | "screening" | null;
}

export function AddApplicantModal({
  isOpen,
  onClose,
  onSuccess,
  guidedTab = null,
}: AddApplicantModalProps) {
  // ✅ DRY: Use on-demand reference data loading hook
  const {
    schoolList,
    // religionList,
    questionSetList,
    qualificationList,
    categoryList,
    partnerList,
    donorList,
    loadFieldData, // ✅ For on-demand loading when dropdowns open
  } = useOnDemandReferenceData();

  // ✅ Load only state data when modal opens (needed for state dropdown)

  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const { toast } = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLocationLoading, setIsLocationLoading] = useState(false);
  const [isDistrictsLoading, setIsDistrictsLoading] = useState(false);
  const [states, setStates] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [emailExists, setEmailExists] = useState(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const [campusEligibility, setCampusEligibility] = useState<CampusEligibilityItem[]>([]);
  const [isCheckingCampusEligibility, setIsCheckingCampusEligibility] = useState(false);
  const [campusEligibilityError, setCampusEligibilityError] = useState("");

  const [formData, setFormData] = useState({
    image_url: "",
    first_name: "",
    last_name: "",
    phone_number: "",
    whatsapp_number: "",
    email: "",
    communication_notes: "",
    dob: "",
    city: "",
    state: "",
    stateCode: "",
    district: "",
    districtCode: "",
    category_id: "",
    gender: "",
    qualification_id: "",
    school_name: "",
    graduation_year: "",
    graduation_mode: "",
    preferred_campus_id: "",
    initial_school_id: "",
    religion_id: "",
    partner_id: "",
    donor_id: "",
    qualifying_school_id: "",
    // campus_id: "",
    status: "",
    is_passed: false,
    question_set_id: "",
    total_marks: 32,
    obtained_marks: "",
    exam_centre: "",
    date_of_test: "",
  });

  const resetForm = () => {
    setFormData({
      image_url: "",
      first_name: "",
      last_name: "",
      phone_number: "",
      whatsapp_number: "",
      email: "",
      communication_notes: "",
      dob: "",
      city: "",
      state: "",
      stateCode: "",
      district: "",
      districtCode: "",
      category_id: "",
      gender: "",
      // campus_id: "",
      qualification_id: "",
      school_name: "",
      graduation_year: "",
      graduation_mode: "",
      preferred_campus_id: "",
      initial_school_id: "",
      qualifying_school_id: "",
      religion_id: "",
      partner_id: "",
      donor_id: "",
      status: "",
      is_passed: false,
      question_set_id: "",
      total_marks: 0,
      obtained_marks: "",
      exam_centre: "",
      date_of_test: "",
    });
    setActiveTab("basic");
    setErrors({});
    setImagePreview(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    let isCurrentRequest = true;
    setIsLocationLoading(true);
    getConfigurationStates()
      .then((statesData) => {
        if (isCurrentRequest) setStates(statesData);
      })
      .catch((error) => {
        if (isCurrentRequest) {
          toast({
            title: "Unable to load states",
            description: getFriendlyErrorMessage(error),
            variant: "destructive",
          });
        }
      })
      .finally(() => {
        if (isCurrentRequest) setIsLocationLoading(false);
      });
    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, toast]);

  useEffect(() => {
    if (!isOpen || !formData.stateCode) {
      setDistricts([]);
      setIsDistrictsLoading(false);
      return;
    }
    let isCurrentRequest = true;
    setIsDistrictsLoading(true);
    setDistricts([]);
    getConfigurationDistricts(formData.stateCode)
      .then((districtsData) => {
        if (isCurrentRequest) setDistricts(districtsData);
      })
      .catch((error) => {
        if (isCurrentRequest) {
          setDistricts([]);
          toast({
            title: "Unable to load districts",
            description: getFriendlyErrorMessage(error),
            variant: "destructive",
          });
        }
      })
      .finally(() => {
        if (isCurrentRequest) setIsDistrictsLoading(false);
      });
    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, formData.stateCode, toast]);

  useEffect(() => {
    if (formData.question_set_id && questionSetList.length > 0) {
      const selectedQuestionSet = questionSetList.find(
        (set) => set.id === Number(formData.question_set_id),
      );
      if (selectedQuestionSet) {
        setFormData((prev) => ({
          ...prev,
          total_marks: selectedQuestionSet.maximumMarks,
        }));
      }
    }
  }, [formData.question_set_id, questionSetList]);

  useEffect(() => {
    if (isOpen && guidedTab) {
      setActiveTab(guidedTab);
    }
  }, [guidedTab, isOpen]);

  useEffect(() => {
    if (!isOpen || !formData.gender || !formData.qualification_id || !formData.district.trim()) {
      setCampusEligibility([]);
      setCampusEligibilityError("");
      setIsCheckingCampusEligibility(false);
      setFormData((prev) => prev.preferred_campus_id || prev.initial_school_id
        ? { ...prev, preferred_campus_id: "", initial_school_id: "" }
        : prev);
      return;
    }

    let isCurrentRequest = true;
    setIsCheckingCampusEligibility(true);
    setCampusEligibilityError("");
    setCampusEligibility([]);
    setFormData((prev) => ({ ...prev, preferred_campus_id: "", initial_school_id: "" }));

    getEligibleCampuses({
      gender: formData.gender,
      qualification_id: Number(formData.qualification_id),
      district: formData.district.trim(),
      include_ineligible: true,
      include_schools: true,
    })
      .then((response) => {
        if (isCurrentRequest) setCampusEligibility(normalizeCampusEligibility(response));
      })
      .catch((error) => {
        if (isCurrentRequest) {
          setCampusEligibility([]);
          setCampusEligibilityError(getFriendlyErrorMessage(error));
        }
      })
      .finally(() => {
        if (isCurrentRequest) setIsCheckingCampusEligibility(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [isOpen, formData.gender, formData.qualification_id, formData.district]);

  const handleInputChange = (field: string, value: string | boolean) => {
    // Handle name fields - only allow letters and spaces (no numbers)
    if ((field === "first_name" || field === "last_name") && typeof value === "string") {
      const lettersOnly = value.replace(/[0-9]/g, "");
      setFormData((prev) => ({
        ...prev,
        [field]: lettersOnly,
      }));
    }
    else if (field === "qualification_id") {
      const selectedQualification = qualificationList.find(
        (qualification: any) => String(qualification.id) === String(value),
      );
      const isPursuing = selectedQualification?.qualification_name
        ?.toLowerCase()
        .includes("pursuing");
      const qualificationId = typeof value === "string" && value !== "none" ? value : "";
      setFormData((prev) => ({
        ...prev,
        qualification_id: qualificationId,
        graduation_year: isPursuing ? prev.graduation_year : "",
        graduation_mode: isPursuing ? prev.graduation_mode : "",
      }));
    } else if (field === "preferred_campus_id") {
      setFormData((prev) => ({
        ...prev,
        preferred_campus_id: typeof value === "string" ? value : "",
        initial_school_id: "",
      }));
      setErrors((prev) => ({ ...prev, initial_school_id: "" }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    }

    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
    if (["first_name", "last_name", "email", "phone_number"].includes(field)) {
      setEmailExists(false);
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors.email;
        delete newErrors.phone_number;
        return newErrors;
      });
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Show loading toast
      toast({
        title: "Verifying...",
        description: "Please wait while we verify the image...",
        variant: "default",
        className: "border-orange-500 bg-orange-50 text-orange-900",
      });

      // Verify if image contains exactly one human face
      const faceDetectionResult = await detectHumanFace(file);

      if (!faceDetectionResult.success) {
        // Show error toast with specific message
        toast({
          variant: "destructive",
          title: "❌ Face Verification Failed",
          description: faceDetectionResult.message,
          className: "border-red-500 bg-red-50 text-red-900",
          duration: 5000,
        });
        // Clear the file input
        e.target.value = "";
        return;
      }

      // Face verified successfully - now upload the image
      try {
        toast({
          title: "Uploading...",
          description: "Face verified! Uploading image...",
          variant: "default",
          className: "border-blue-500 bg-blue-50 text-blue-900",
        });

        const uploadResult = await uploadProfileImage(file);

        setFormData((prev) => ({
          ...prev,
          image_url: uploadResult.url,
        }));

        const reader = new FileReader();
        reader.onloadend = () => {
          setImagePreview(reader.result as string);
        };
        reader.readAsDataURL(file);

        toast({
          title: "✅ Image Uploaded",
          description: "Profile image uploaded successfully!",
          variant: "default",
          className: "border-green-500 bg-green-50 text-green-900",
        });
      } catch (error) {
        console.error("Error uploading image:", error);
        toast({
          title: "❌ Upload Failed",
          description: getFriendlyErrorMessage(error),
          variant: "destructive",
          className: "border-red-500 bg-red-50 text-red-900",
        });
        e.target.value = "";
      }
    }
  };

  const handleDuplicateStudentBlur = async () => {
    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone_number.trim();
    const firstName = formData.first_name.trim().toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    setEmailExists(false);
    setErrors((prev) => {
      const nextErrors = { ...prev };
      delete nextErrors.email;
      delete nextErrors.phone_number;
      return nextErrors;
    });
    if (!firstName || (!validEmail && !phone)) return;

    setIsCheckingEmail(true);
    try {
      const lookups = await Promise.all([
        validEmail ? getStudentDataByEmail(email, formData.first_name.trim()).catch(() => null) : Promise.resolve(null),
        phone ? getStudentDataByPhone(phone, formData.first_name.trim()).catch(() => null) : Promise.resolve(null),
      ]);
      const getStudents = (response: any) => {
        if (!response) return [];
        const student = response?.data?.student ?? response?.student ?? response?.data ?? response;
        return Array.isArray(student) ? student : [student];
      };
      const sameFirstName = (student: any) =>
        String(student?.first_name ?? "").trim().toLowerCase() === firstName;
      const emailDuplicate = validEmail && getStudents(lookups[0]).some((student: any) =>
        sameFirstName(student) && String(student?.email ?? "").trim().toLowerCase() === email,
      );
      const phoneDuplicate = !!phone && getStudents(lookups[1]).some((student: any) =>
        sameFirstName(student) && String(student?.phone_number ?? student?.mobile_no ?? "").replace(/\D/g, "") === phone.replace(/\D/g, ""),
      );

      if (emailDuplicate || phoneDuplicate) setEmailExists(true);
      setErrors((prev) => ({
        ...prev,
        ...(emailDuplicate ? { email: "Student already exists with this first name and email." } : {}),
        ...(phoneDuplicate ? { phone_number: "Student already exists with this first name and phone number." } : {}),
      }));
    } finally {
      setIsCheckingEmail(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // if (!formData.image_url) {
    //   newErrors.image_url = "Profile image is required";
    // }

    if (!formData.first_name.trim()) {
      newErrors.first_name = "First name is required";
    }

    if (!formData.phone_number.trim()) {
      newErrors.phone_number = "Mobile number is required";
    } else if (!/^\d{10}$/.test(formData.phone_number)) {
      newErrors.phone_number = "Mobile number must be 10 digits";
    }

    // if (!formData.whatsapp_number.trim()) {
    //   newErrors.whatsapp_number = "WhatsApp number is required";
    // } else 
    if (formData.whatsapp_number.trim() && !/^\d{10}$/.test(formData.whatsapp_number)) {
      newErrors.whatsapp_number = "WhatsApp number must be 10 digits";
    }

    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!formData.gender) {
      newErrors.gender = "Gender is required";
    }

    if (!formData.dob) {
      newErrors.dob = "Date of birth is required";
    } else {
      const dobDate = new Date(formData.dob);
      const today = new Date();
      if (dobDate >= today) {
        newErrors.dob = "Date of birth cannot be today or in the future";
      }
    }

    if (!formData.state) {
      newErrors.state = "State is required";
    }
    if (!formData.district.trim()) {
      newErrors.district = "District is required";
    }

    if (!formData.category_id) {
      newErrors.category_id = "Category is required";
    }

    if (!formData.qualification_id) {
      newErrors.qualification_id = "Qualification is required";
    }
    if (!formData.preferred_campus_id) {
      newErrors.preferred_campus_id = "Preferred campus is required";
    }
    if (formData.preferred_campus_id && !formData.initial_school_id) {
      newErrors.initial_school_id = "Preferred school / course is required";
    }
    if (!formData.communication_notes.trim()) {
      newErrors.communication_notes = "Communication notes are required";
    }

    const selectedQualification = qualificationList.find(
      (qualification: any) => String(qualification.id) === formData.qualification_id,
    );
    const isPursuing = selectedQualification?.qualification_name
      ?.toLowerCase()
      .includes("pursuing");
    if (isPursuing && !formData.graduation_year) {
      newErrors.graduation_year = "Year is required for pursuing qualification";
    }
    if (isPursuing && !formData.graduation_mode) {
      newErrors.graduation_mode = "Study mode is required for pursuing qualification";
    }

    // if (!formData.campus_id) {
    //   newErrors.campus_id = "Campus is required";
    // }

    // if (!formData.religion_id) {
    //   newErrors.religion_id = "Religion is required";
    // }

    // Screening section validation: These fields are always mandatory
    if (!formData.question_set_id) {
      newErrors.question_set_id = "Question set is required";
    }

    if (!formData.exam_centre || !formData.exam_centre.trim()) {
      newErrors.exam_centre = "Exam centre is required";
    }

    if (!formData.date_of_test) {
      newErrors.date_of_test = "Date of test is required";
    }

    if (!formData.obtained_marks || formData.obtained_marks === "") {
      newErrors.obtained_marks = "Obtained marks is required";
    } else if (Number(formData.obtained_marks) < 0) {
      newErrors.obtained_marks = "Obtained marks cannot be negative";
    } else if (
      formData.total_marks &&
      Number(formData.obtained_marks) > Number(formData.total_marks)
    ) {
      newErrors.obtained_marks = "Obtained marks cannot exceed total marks";
    }

    setErrors(newErrors);
    return newErrors;
  };

  const handleSubmit = async () => {
    const formErrors = validateForm();
    if (Object.keys(formErrors).length > 0) {
      //  field names mapping
      const fieldNameMap: Record<string, string> = {
        // image_url: "Profile Image",
        first_name: "First Name",
        last_name: "Last Name",
        phone_number: "Phone Number",
        whatsapp_number: "WhatsApp Number",
        email: "Email",
        gender: "Gender",
        dob: "Date of Birth",
        state: "State",
        district: "District",
        category_id: "Category",
        qualification_id: "Qualification",
        preferred_campus_id: "Preferred Campus",
        initial_school_id: "Preferred School / Course",
        communication_notes: "Communication Notes",
        // religion_id: "Religion",
        question_set_id: "Question Set",
        exam_centre: "Exam Centre",
        date_of_test: "Date of Test",
        obtained_marks: "Obtained Marks",
      };

      // Get missing field names
      const missingFields = Object.keys(formErrors)
        .map((key) => fieldNameMap[key] || key)
        .join(", ");

      // Check if screening validation failed
      const hasScreeningErrors = Object.keys(formErrors).some((key) =>
        [
          "question_set_id",
          "exam_centre",
          "date_of_test",
          "obtained_marks",
        ].includes(key),
      );

      toast({
        title: "⚠️ Required Fields Missing",
        description: `Please fill the ${missingFields} fields`,
        variant: "default",
        className: "border-orange-500 bg-orange-50 text-orange-900",
        duration: 6000, 
      });
      return;
    }

    setLoading(true);
    try {
      // Check if user selected "Pass" status with failing marks
      // const PASSING_MARKS = 13;
      // const obtainedMarks = Number(formData.obtained_marks);
      
      // // Only block if marks are failing AND status is "Pass"
      // if (obtainedMarks < PASSING_MARKS && formData.status === "Screening Test Pass") {
      //   toast({
      //     title: "❌ Invalid Status Selection",
      //     description: `Student has failed (marks < ${PASSING_MARKS}). Cannot select 'Screening Test Pass' with failing marks. Please select 'Screening Test Fail'.`,
      //     variant: "destructive",
      //     className: "border-red-500 bg-red-50 text-red-900",
      //   });
      //   setLoading(false);
      //   return; // Stop - No API calls
      // }

      // //  Validation: school assignment for failed students (marks < 13)
      // if (obtainedMarks < PASSING_MARKS && formData.qualifying_school_id) {
      //   toast({
      //     title: "❌ Cannot Assign School",
      //     description: `Student has failed (marks < ${PASSING_MARKS}). School cannot be assigned to students with failing marks. Please remove the school selection.`,
      //     variant: "destructive",
      //     className: "border-red-500 bg-red-50 text-red-900",
      //   });
      //   setLoading(false);
      //   return; 
      // }

      // console.log("Submitting form data:", formData);
      // Step 1: Create student with basic details only
      const studentData = {
        image_url: formData.image_url || null,
        first_name: formData.first_name,
        last_name: formData.last_name,
        gender: formData.gender || null,
        dob: formData.dob || null,
        email: formData.email || null,
        communication_notes: formData.communication_notes.trim() || null,
        phone_number: formData.phone_number,
        whatsapp_number: formData.whatsapp_number || null,
        state: formData.state || null,
        district: formData.district || null,
        category_id: formData.category_id ? Number(formData.category_id) : null,
        qualification_id: formData.qualification_id
          ? Number(formData.qualification_id)
          : null,
        school_college_name: formData.school_name.trim() || null,
        graduation_year: formData.graduation_year || null,
        graduation_mode: formData.graduation_mode || null,
        preferred_campus_id:
          formData.preferred_campus_id && Number.isFinite(Number(formData.preferred_campus_id))
            ? Number(formData.preferred_campus_id)
            : null,
        initial_school_id:
          formData.initial_school_id && Number.isFinite(Number(formData.initial_school_id))
            ? Number(formData.initial_school_id)
            : null,
        partner_id: formData.partner_id ? Number(formData.partner_id) : null,
        donor_id: formData.donor_id ? Number(formData.donor_id) : null,
        // campus_id: formData.campus_id ? Number(formData.campus_id) : null,
      };

      // API Call - Create Student
      const response = await createStudent(studentData);

      // Extract student ID from response (handle different response structures)
      const studentId = response?.data?.id || response?.id;

      // Step 2: If screening data exists, submit it separately
      if (studentId && (formData.status || formData.question_set_id)) {
        const screeningData = {
          student_id: studentId,
          status: formData.status || null,
          question_set_id: formData.question_set_id
            ? Number(formData.question_set_id)
            : null,
          obtained_marks: formData.obtained_marks
            ? Number(formData.obtained_marks)
            : null,
          school_id: formData.qualifying_school_id
            ? Number(formData.qualifying_school_id)
            : null,
          exam_centre: formData.exam_centre || null,
          date_of_test: formData.date_of_test || null,
        };

        // Submit screening round data
        const screeningResponse = await submitScreeningRound(screeningData);
      }

      // Transform the response to match your table structure
      const transformedApplicant = {
        id: studentId,
        name:
          (response?.data?.first_name || response?.first_name || "") +
          (response?.data?.last_name || response?.last_name
            ? ` ${response?.data?.last_name || response?.last_name}`
            : ""),
        mobile_no: response?.data?.phone_number || response?.phone_number,
        whatsapp_number:
          response?.data?.whatsapp_number || response?.whatsapp_number,
        email: response?.data?.email || response?.email,
        city: response?.data?.city || response?.city,
        // campus_id: response?.data?.campus_id || response?.campus_id,
        // campus:
        //   campusList?.find(
        //     (c) =>
        //       Number(c.id) ===
        //       Number(response?.data?.campus_id || response?.campus_id),
        //   )?.campus_name || "",
        school_id: response?.data?.school_id || response?.school_id,
        school:
          schoolList?.find(
            (s) => s.id === (response?.data?.school_id || response?.school_id),
          )?.school_name || "",
        gender: response?.data?.gender || response?.gender,
        qualification_id:
          response?.data?.qualification_id || response?.qualification_id,
        qualification:
          qualificationList?.find(
            (q) =>
              q.id ===
              (response?.data?.qualification_id || response?.qualification_id),
          )?.qualification_name || "",
        status: formData.status,
        obtained_marks: formData.obtained_marks,
        question_set_id: formData.question_set_id,
        exam_centre: formData.exam_centre,
        date_of_test: formData.date_of_test,
        communication_notes:
          response?.data?.communication_notes || response?.communication_notes || formData.communication_notes,
      };

      if (!response || response.status >= 400) {
        throw new Error(response?.message || "Failed to create student");
      }

      toast({
        title: "✅ Applicant Created Successfully",
        description: "The applicant has been added to the system",
        variant: "default",
        className: "border-green-500 bg-green-50 text-green-900",
      });

      onSuccess?.(response?.data);
      resetForm();
      onClose();
    } catch (error: any) {
      // console.error("Error creating student:", error);
      toast({
        title: "❌ Unable to Create Applicant",
        description: getFriendlyErrorMessage(error),
        variant: "destructive",
        className: "border-red-500 bg-red-50 text-red-900",
      });
    } finally {
      setLoading(false);
    }
  };

  const getTabIcon = (tabValue: string) => {
    const icons = {
      basic: User,
      screening: FileText,
    };
    return icons[tabValue as keyof typeof icons] || Circle;
  };

  const isTabCompleted = (tabValue: string) => {
    switch (tabValue) {
      case "basic":
        return (
          // formData.image_url &&
          formData.first_name &&
          formData.phone_number &&
          // formData.whatsapp_number &&
          formData.gender &&
          formData.dob &&
          formData.email &&
          !emailExists &&
          !errors.email &&
          formData.state &&
          formData.category_id &&
          formData.qualification_id
          // formData.campus_id &&
          // formData.religion_id &&
        );
      case "screening":
        return !!formData.status;
      default:
        return false;
    }
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const locationStateOptions = states
    .map((state: any) => ({
      id: String(state.id ?? state.state_id ?? state.state_code ?? state.code ?? ""),
      name: String(state.name_en ?? state.state_name ?? state.name ?? ""),
    }))
    .filter((state) => state.id && state.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const locationDistrictOptions = districts
    .filter((district: any) => {
      if (!formData.stateCode) return false;
      const parentId = String(
        district.state_id ?? district.stateId ?? district.state_code ?? district.stateCode ??
        district.parent_id ?? district.parentId ?? district.parent?.id ?? district.parent?.code ??
        district.state?.id ?? district.state?.code ?? district.state ?? "",
      );
      return !parentId || parentId === formData.stateCode || parentId === formData.state;
    })
    .map((district: any) => ({
      id: String(district.id ?? district.district_id ?? district.district_code ?? district.code ?? ""),
      name: String(district.name_en ?? district.district_name ?? district.name ?? ""),
    }))
    .filter((district) => district.id && district.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const selectedCampus = campusEligibility.find(
    (campus) => campus.id === formData.preferred_campus_id,
  );
  const eligibleCampusSchools = getEligibleCampusSchools(selectedCampus);

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent
        className="w-[95vw] max-w-5xl h-[95vh] max-h-[95vh] overflow-hidden flex flex-col p-0 sm:p-6"
        data-onboarding="applicant-modal"
        data-onboarding-portal-root="true"
      >
        <DialogHeader className="pb-4 sm:pb-6 px-4 sm:px-0 pt-4 sm:pt-0 flex-shrink-0">
          <DialogTitle
            className="text-xl sm:text-2xl font-bold text-center"
            data-onboarding="applicant-modal-title"
          >
            Add New Applicant
          </DialogTitle>
          <DialogDescription className="sr-only">
            Fill applicant basic and screening details before saving.
          </DialogDescription>

          <div className="flex justify-center mt-3 sm:mt-4">
            <div className="flex item-center space-x-4 sm:space-x-6 justify-between">
              {["basic", "screening"].map((tab, index, arr) => {
                const Icon = getTabIcon(tab);
                const isCompleted = isTabCompleted(tab);
                const isCurrent = activeTab === tab;

                return (
                  <div key={tab} className="flex items-center">
                    <div
                      className={cn(
                        "flex items-center justify-center w-8 h-8 sm:w-8 sm:h-8 rounded-full border-2 transition-colors",
                        isCurrent
                          ? "bg-primary border-primary text-primary-foreground"
                          : isCompleted
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-muted-foreground/30 text-muted-foreground",
                      )}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4" />
                      ) : (
                        <Icon className="w-3 h-3 sm:w-4 sm:h-4" />
                      )}
                    </div>
                    {index < arr.length - 1 && (
                      <div
                        className={cn(
                          "w-6 sm:w-12 h-0.5 mx-1 sm:mx-2",
                          isCompleted ? "bg-primary" : "bg-muted-foreground/30",
                        )}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 sm:px-0">
          <Tabs
            value={activeTab}
            onValueChange={setActiveTab}
            className="w-full"
          >
            <TabsList
              className="flex w-full justify-between mb-4 sm:mb-8 h-auto"
              data-onboarding="applicant-modal-tabs"
            >
              <TabsTrigger
                value="basic"
                data-onboarding="applicant-basic-tab"
                className="flex-1 flex flex-col sm:flex-row items-center space-y-1 sm:space-y-0 sm:space-x-2 p-2 sm:p-3"
              >
                <User className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Basic</span>
              </TabsTrigger>
              <TabsTrigger
                value="screening"
                data-onboarding="applicant-screening-tab"
                className="flex-1 flex flex-col sm:flex-row items-center space-y-1 sm:space-y-0 sm:space-x-2 p-2 sm:p-3"
              >
                <FileText className="w-4 h-4" />
                <span className="text-xs sm:text-sm">Screening</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4 sm:space-y-6">
              <div className="bg-gradient-to-r from-orange-50 to-indigo-50 p-4 sm:p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  {/* <User className="w-5 h-5 mr-2 text-blue-600" /> */}
                  {/* Applicant Information */}
                </h3>

                {/* Profile Image Upload */}
                <div className="flex flex-col items-center mb-6">
                  <div className="relative group">
                    <div
                      className={cn(
                        "w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 shadow-lg overflow-hidden bg-gray-100 flex items-center justify-center",
                        errors.image_url ? "bg-destructive/10 border-destructive" : "border-white",
                      )}
                    >
                      {imagePreview ? (
                        <img
                          src={imagePreview}
                          alt="Profile"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-12 h-12 sm:w-16 sm:h-16 text-gray-400" />
                      )}
                    </div>
                    <label
                      htmlFor="profile-image"
                      className="absolute bottom-0 right-0 bg-primary hover:bg-primary-600 text-white p-2 rounded-full shadow-md cursor-pointer transition-colors"
                    >
                      <div className="w-4 h-4 sm:w-5 sm:h-5 flex items-center justify-center">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-full h-full"
                        >
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                      </div>
                      <input
                        id="profile-image"
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {errors.image_url && (
                    <p className="text-red-500 text-xs flex items-center mt-2">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      {errors.image_url}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="first_name" className="text-sm font-medium">
                      First Name *
                    </Label>
                    <Input
                      id="first_name"
                      value={formData.first_name}
                      onChange={(e) =>
                        handleInputChange("first_name", e.target.value)
                      }
                      onBlur={handleDuplicateStudentBlur}
                      placeholder="Enter first name"
                      className={errors.first_name ? "border-red-500" : ""}
                    />
                    {errors.first_name && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.first_name}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="last_name" className="text-sm font-medium">
                      Last Name 
                    </Label>
                    <Input
                      id="last_name"
                      value={formData.last_name}
                      onChange={(e) =>
                        handleInputChange("last_name", e.target.value)
                      }
                      onBlur={handleDuplicateStudentBlur}
                      placeholder="Enter last name"
                      className={errors.last_name ? "border-red-500" : ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mobile" className="text-sm font-medium">
                      Phone Number *
                    </Label>
                    <Input
                      id="mobile"
                      type="tel"
                      value={formData.phone_number}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '');
                        handleInputChange("phone_number", digitsOnly.slice(0, 10));
                      }}
                      onBlur={handleDuplicateStudentBlur}
                      placeholder="Enter 10-digit phone number"
                      maxLength={10}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className={errors.phone_number ? "border-red-500" : ""}
                    />
                    {errors.phone_number && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.phone_number}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="whatsapp" className="text-sm font-medium">
                      WhatsApp Number {/* * */}
                    </Label>
                    <Input
                      id="whatsapp"
                      type="tel"
                      value={formData.whatsapp_number}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '');
                        handleInputChange("whatsapp_number", digitsOnly.slice(0, 10));
                      }}
                      placeholder="Enter WhatsApp number"
                      maxLength={10}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      className={
                        errors.whatsapp_number ? "border-red-500" : ""
                      }
                    />
                    {errors.whatsapp_number && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.whatsapp_number}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-sm font-medium">
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) =>
                        handleInputChange("email", e.target.value)
                      }
                      onBlur={handleDuplicateStudentBlur}
                      placeholder="Enter email address"
                      className={errors.email ? "border-red-500" : ""}
                    />
                    {isCheckingEmail && (
                      <p className="text-xs text-muted-foreground">
                        Checking email...
                      </p>)}
                    {errors.email && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.email}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dob" className="text-sm font-medium">
                      Date of Birth *
                    </Label>
                    <Input
                      id="dob"
                      type="date"
                      value={formData.dob}
                      onChange={(e) => handleInputChange("dob", e.target.value)}
                      className={errors.dob ? "border-red-500" : ""}
                    />
                    {errors.dob && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.dob}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="gender" className="text-sm font-medium">
                      Gender *
                    </Label>
                    <Combobox
                      options={[
                        { value: "male", label: "Male" },
                        { value: "female", label: "Female" },
                        { value: "other", label: "Other" },
                      ]}
                      value={formData.gender}
                      onValueChange={(value) => handleInputChange("gender", value)}
                      placeholder="Select gender"
                      searchPlaceholder="Search gender..."
                      emptyText="No gender found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.gender && "border-red-500"
                      )}
                    />
                    {errors.gender && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.gender}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-orange-50 to-emerald-50 p-4 sm:p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">
                  Location Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="state" className="text-sm font-medium">
                      State *
                    </Label>
                    <Combobox
                      options={locationStateOptions.map((state) => ({ value: state.id, label: state.name }))}
                      value={formData.stateCode}
                      onValueChange={(value) => {
                        const selected = locationStateOptions.find((item) => item.id === value);
                        setFormData((prev) => ({
                          ...prev,
                          stateCode: value,
                          state: selected?.name || "",
                          districtCode: "",
                          district: "",
                        }));
                        setErrors((prev) => ({ ...prev, state: "", district: "" }));
                      }}
                      disabled={isLocationLoading}
                      placeholder={isLocationLoading ? "Loading states..." : "Select state"}
                      searchPlaceholder="Search state..."
                      emptyText="No state found."
                      className={cn("h-10 border shadow-sm hover:bg-accent", errors.state && "border-red-500")}
                    />
                    {errors.state && <p className="text-red-500 text-xs flex items-center"><AlertCircle className="w-3 h-3 mr-1" />{errors.state}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="district" className="text-sm font-medium">
                      District*
                    </Label>
                    <Combobox
                      options={locationDistrictOptions.map((district) => ({ value: district.id, label: district.name }))}
                      value={formData.districtCode}
                      onValueChange={(value) => {
                        const selected = locationDistrictOptions.find((item) => item.id === value);
                        setFormData((prev) => ({ ...prev, districtCode: value, district: selected?.name || "" }));
                        setErrors((prev) => ({ ...prev, district: "" }));
                      }}
                      disabled={!formData.stateCode || isDistrictsLoading}
                      placeholder={isDistrictsLoading ? "Loading districts..." : "Select district"}
                      searchPlaceholder="Search district..."
                      emptyText="No district found."
                      className={cn("h-10 border shadow-sm hover:bg-accent", errors.district && "border-red-500")}
                    />
                    {errors.district && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.district}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-orange-50 to-pink-50 p-4 sm:p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">
                  Additional Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="category_id" className="text-sm font-medium">
                      Category *
                    </Label>
                    <Combobox
                      options={(Array.isArray(categoryList) ? categoryList : []).map((category: any) => ({
                        value: String(category.id),
                        label: category.category_name,
                      })) || []}
                      value={formData.category_id ? String(formData.category_id) : ""}
                      onValueChange={(value) =>
                        handleInputChange("category_id", value === "none" ? "" : value)
                      }
                      onOpen={() => loadFieldData('category')}
                      placeholder="Select category"
                      searchPlaceholder="Search category..."
                      emptyText="No category found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.category_id && "border-red-500"
                      )}
                    />
                    {errors.category_id && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.category_id}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="qualification_id"
                      className="text-sm font-medium"
                    >
                      Qualification *
                    </Label>
                    <Combobox
                      options={(Array.isArray(qualificationList) ? qualificationList : [])?.map((q: any) => ({
                        value: String(q.id),
                        label: q.qualification_name,
                      })) || []}
                      value={
                        formData.qualification_id
                          ? String(formData.qualification_id)
                          : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "qualification_id",
                          value === "none" ? "" : value
                        )
                      }
                      onOpen={() => loadFieldData('qualification')}
                      placeholder="Select qualification"
                      searchPlaceholder="Search qualification..."
                      emptyText="No qualification found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.qualification_id && "border-red-500"
                      )}
                    />
                    {errors.qualification_id && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.qualification_id}
                      </p>
                    )}
                  </div>

                  {formData.qualification_id && (
                    <div className="space-y-2">
                      <Label htmlFor="school_name" className="text-sm font-medium">
                        School / college name
                      </Label>
                      <Input
                        id="school_name"
                        value={formData.school_name}
                        onChange={(e) => handleInputChange("school_name", e.target.value)}
                        placeholder="Enter school or college name"
                        maxLength={150}
                      />
                    </div>
                  )}

                  {qualificationList
                    .find((qualification: any) => String(qualification.id) === formData.qualification_id)
                    ?.qualification_name?.toLowerCase().includes("pursuing") && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="graduation_year" className="text-sm font-medium">
                          Pursuing year *
                        </Label>
                        <Combobox
                          options={[
                            { value: "1", label: "1st Year" },
                            { value: "2", label: "2nd Year" },
                            { value: "3", label: "3rd Year" },
                            { value: "4", label: "4th Year" },
                            { value: "final", label: "Final Year" },
                          ]}
                          value={formData.graduation_year}
                          onValueChange={(value) => handleInputChange("graduation_year", value)}
                          placeholder="Select year"
                          searchPlaceholder="Search year..."
                          emptyText="No year found."
                          className={cn("h-10 border shadow-sm hover:bg-accent", errors.graduation_year && "border-red-500")}
                        />
                        {errors.graduation_year && <p className="text-xs text-red-500">{errors.graduation_year}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="graduation_mode" className="text-sm font-medium">
                          Study mode *
                        </Label>
                        <Combobox
                          options={[
                            {
                              value: "Regular",
                              label: "Regular",
                              subLabel: "I go to college regularly and attend classes daily.",
                            },
                            {
                              value: "Distance",
                              label: "Distance",
                              subLabel: "I only go to college for exams and study at home.",
                            },
                          ]}
                          value={formData.graduation_mode}
                          onValueChange={(value) => handleInputChange("graduation_mode", value)}
                          placeholder="Select study mode"
                          searchPlaceholder="Search mode..."
                          emptyText="No study mode found."
                          popoverClassName="w-[380px] max-w-[calc(100vw-2rem)]"
                          className={cn("h-10 border shadow-sm hover:bg-accent", errors.graduation_mode && "border-red-500")}
                        />
                        {errors.graduation_mode && <p className="text-xs text-red-500">{errors.graduation_mode}</p>}
                      </div>
                    </>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="preferred_campus_id" className="text-sm font-medium">
                      Preferred Campus *
                    </Label>
                    <Combobox
                      options={campusEligibility.map((campus) => ({
                        value: campus.id,
                        label: campus.name,
                        subLabel: [
                          campus.eligible ? "Eligible" : "Not eligible",
                          campus.reason,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                        disabled: campus.eligible === false,
                      }))}
                      value={formData.preferred_campus_id}
                      onValueChange={(value) => handleInputChange("preferred_campus_id", value)}
                      disabled={isCheckingCampusEligibility || campusEligibility.length === 0}
                      placeholder={isCheckingCampusEligibility ? "Checking campuses..." : "Select eligible campus"}
                      searchPlaceholder="Search campuses..."
                      emptyText="No campus found."
                      className={cn("h-10 border shadow-sm hover:bg-accent", errors.preferred_campus_id && "border-red-500")}
                    />
                    {errors.preferred_campus_id && (
                      <p className="text-xs text-red-500">{errors.preferred_campus_id}</p>
                    )}
                    {campusEligibilityError ? (
                      <p className="text-xs text-red-500">Unable to load campus eligibility: {campusEligibilityError}</p>
                    ) : !formData.gender || !formData.qualification_id || !formData.district.trim() ? (
                      <p className="text-xs text-muted-foreground">Select gender, qualification, and district to check eligibility.</p>
                    ) : campusEligibility.length === 0 && !isCheckingCampusEligibility ? (
                      <p className="text-xs text-muted-foreground">No campuses were returned for these details.</p>
                    ) : null}
                  </div>

                  {formData.preferred_campus_id && (
                    <div className="space-y-2">
                      <Label htmlFor="initial_school_id" className="text-sm font-medium">
                        Preferred School / Course*
                      </Label>
                      <Combobox
                        options={eligibleCampusSchools.map((school) => ({ value: school.id, label: school.name }))}
                        value={formData.initial_school_id}
                        onValueChange={(value) => handleInputChange("initial_school_id", value)}
                        disabled={eligibleCampusSchools.length === 0}
                        placeholder="Select eligible school"
                        searchPlaceholder="Search schools..."
                        emptyText="No eligible school found."
                        className={cn("h-10 border shadow-sm hover:bg-accent", errors.initial_school_id && "border-red-500")}
                      />
                      {errors.initial_school_id && (
                        <p className="text-xs text-red-500">{errors.initial_school_id}</p>
                      )}
                      {eligibleCampusSchools.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No open school is eligible for the selected qualification at this campus.</p>
                      ) : null}
                    </div>
                  )}

                  {/* 
                  <div className="space-y-2">
                    <Label htmlFor="campus_id" className="text-sm font-medium">
                      Campus *
                    </Label>
                    <Combobox
                      options={campusList?.map((q) => ({
                        value: String(q.id),
                        label: q.campus_name,
                      })) || []}
                      value={
                        formData.campus_id ? String(formData.campus_id) : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "campus_id",
                          value === "none" ? "" : value
                        )
                      }
                      placeholder="Select Campus"
                      searchPlaceholder="Search campus..."
                      emptyText="No campus found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.campus_id && "border-red-500"
                      )}
                    />
                    {errors.campus_id && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.campus_id}
                      </p>
                    )}
                  </div> */}

                  {/* Religion field hidden as requested */}
                  {/* <div className="space-y-2">
                    <Label
                      htmlFor="religion_id"
                      className="text-sm font-medium"
                    >
                      Religion *
                    </Label>
                    <Combobox
                      options={(Array.isArray(religionList) ? religionList : [])?.map((r: any) => ({
                        value: String(r.id),
                        label: r.religion_name,
                      })) || []}
                      value={
                        formData.religion_id ? String(formData.religion_id) : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "religion_id",
                          value === "none" ? "" : value
                        )
                      }
                      onOpen={() => loadFieldData('religion')}
                      placeholder="Select religion"
                      searchPlaceholder="Search religion..."
                      emptyText="No religion found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.religion_id && "border-red-500"
                      )}
                    />
                    {errors.religion_id && (
                      <p className="text-red-500 text-xs flex items-center">
                        <AlertCircle className="w-3 h-3 mr-1" />
                        {errors.religion_id}
                      </p>
                    )}
                  </div> */}

                  <div className="space-y-2">
                    <Label
                      htmlFor="partner_id"
                      className="text-sm font-medium"
                    >
                      Partner
                    </Label>
                    <Combobox
                      options={(Array.isArray(partnerList) ? partnerList : [])?.map((p: any) => ({
                        value: String(p.id),
                        label: p.partner_name,
                      })) || []}
                      value={
                        formData.partner_id ? String(formData.partner_id) : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "partner_id",
                          value === "none" ? "" : value
                        )
                      }
                      onOpen={() => loadFieldData('partner')}
                      placeholder="Select partner"
                      searchPlaceholder="Search partner..."
                      emptyText="No partner found."
                      className="h-10 border shadow-sm hover:bg-accent"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="donor_id"
                      className="text-sm font-medium"
                    >
                      Donor
                    </Label>
                    <Combobox
                      options={(Array.isArray(donorList) ? donorList : [])?.map((d: any) => ({
                        value: String(d.id),
                        label: d.donor_name,
                      })) || []}
                      value={
                        formData.donor_id ? String(formData.donor_id) : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "donor_id",
                          value === "none" ? "" : value
                        )
                      }
                      onOpen={() => loadFieldData('donor')}
                      placeholder="Select donor"
                      searchPlaceholder="Search donor..."
                      emptyText="No donor found."
                      className="h-10 border shadow-sm hover:bg-accent"
                    />
                  </div>

                  <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                    <Label htmlFor="communication_notes" className="text-sm font-medium">
                      Communication Notes *
                    </Label>
                    <Textarea
                      id="communication_notes"
                      value={formData.communication_notes}
                      onChange={(e) => {
                        handleInputChange("communication_notes", e.target.value);
                        setErrors((prev) => ({ ...prev, communication_notes: "" }));
                      }}
                      placeholder="Enter communication notes"
                      rows={3}
                      className={cn(errors.communication_notes && "border-red-500")}
                    />
                    {errors.communication_notes && (
                      <p className="text-xs text-red-500">{errors.communication_notes}</p>
                    )}
                  </div>
                </div>

              </div>
            </TabsContent>

            <TabsContent value="screening" className="space-y-4 sm:space-y-6">
              <div className="bg-gradient-to-r from-orange-50 to-red-50 p-4 sm:p-6 rounded-lg">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <FileText className="w-5 h-5 mr-2 text-orange-600" />
                  Screening Details
                </h3>
                {/* <p className="text-sm text-gray-600 mb-4 bg-blue-50 border-l-4 border-blue-400 p-3 rounded">
                  <AlertCircle className="w-4 h-4 inline mr-1 text-blue-600" />
                  <strong>Note:</strong> For screening students, if you enter marks, the screening status and school will be automatically updated based on the obtained marks.
                </p> */}

                {/* <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="screening_status"
                      className="text-sm font-medium"
                    >
                      Screening Status
                    </Label>
                    <Combobox
                      options={[
                        { value: "Screening Test Pass", label: "Screening Test Pass" },
                        { value: "Screening Test Fail", label: "Screening Test Fail" },
                        // { value: "Created Student Without Exam", label: "Created Student Without Exam" },
                      ]}
                      value={formData.status}
                      onValueChange={(value) =>
                        handleInputChange(
                          "status",
                          value === "none" ? "" : value
                        )
                      }
                      placeholder="Select screening status"
                      searchPlaceholder="Search status..."
                      emptyText="No status found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.status && "border-red-500"
                      )}
                    />
                    {errors.status && (
                      <p className="text-xs text-red-500">{errors.status}</p>
                    )}
                  </div>
                </div> */}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="question_set_id"
                      className="text-sm font-medium"
                    >
                      Question Set *
                    </Label>
                    <Combobox
                      options={(Array.isArray(questionSetList) ? questionSetList : [])?.map((set: any) => ({
                        value: String(set.id),
                        label: set.name,
                      })) || []}
                      value={
                        formData.question_set_id
                          ? String(formData.question_set_id)
                          : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "question_set_id",
                          value === "none" ? "" : value
                        )
                      }
                      onOpen={() => loadFieldData('question_set')}
                      placeholder="Select question set"
                      searchPlaceholder="Search question set..."
                      emptyText="No question set found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.question_set_id && "border-red-500"
                      )}
                    />
                    {errors.question_set_id && (
                      <p className="text-xs text-red-500">
                        {errors.question_set_id}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="exam_centre"
                      className="text-sm font-medium"
                    >
                      Exam Centre *
                    </Label>
                    <Input
                      id="exam_centre"
                      value={formData.exam_centre}
                      onChange={(e) =>
                        handleInputChange("exam_centre", e.target.value)
                      }
                      placeholder="Enter exam centre"
                      className={errors.exam_centre ? "border-red-500" : ""}
                    />
                    {errors.exam_centre && (
                      <p className="text-xs text-red-500">
                        {errors.exam_centre}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 sm:col-span-2 lg:col-span-1">
                    <Label
                      htmlFor="date_of_test"
                      className="text-sm font-medium"
                    >
                      Date of Test *
                    </Label>
                    <Input
                      id="date_of_test"
                      type="date"
                      value={formData.date_of_test}
                      max={new Date().toISOString().split('T')[0]}
                      onChange={(e) =>
                        handleInputChange("date_of_test", e.target.value)
                      }
                      className={errors.date_of_test ? "border-red-500" : ""}
                    />
                    {errors.date_of_test && (
                      <p className="text-xs text-red-500">
                        {errors.date_of_test}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="total_marks"
                      className="text-sm font-medium"
                    >
                      Total Marks
                    </Label>
                    <Input
                      id="total_marks"
                      type="number"
                      value={formData.total_marks}
                      onChange={(e) =>
                        handleInputChange("total_marks", e.target.value)
                      }
                      placeholder="Enter total marks"
                      disabled
                    />
                    {formData.question_set_id && (
                      <p className="text-xs text-gray-500">
                        Auto-filled from selected question set
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="obtained_marks"
                      className="text-sm font-medium"
                    >
                      Obtained Marks *
                    </Label>
                    <Input
                      id="obtained_marks"
                      type="number"
                      value={formData.obtained_marks}
                      onChange={(e) => {
                        const value = e.target.value;
                        const numValue = Number(value);
                        const maxMarks = Number(formData.total_marks);
                        
                        // Only allow if value is empty, or within valid range
                        if (value === "" || (numValue >= 0 && numValue <= maxMarks)) {
                          handleInputChange("obtained_marks", value);
                          // Clear error if within range
                          if (errors.obtained_marks && numValue <= maxMarks) {
                            setErrors((prev) => {
                              const newErrors = { ...prev };
                              delete newErrors.obtained_marks;
                              return newErrors;
                            });
                          }
                        } else if (numValue > maxMarks) {
                          // Show error but don't update value
                          setErrors((prev) => ({
                            ...prev,
                            obtained_marks: `Obtained marks cannot exceed total marks (${maxMarks})`,
                          }));
                        }
                      }}
                      placeholder="Enter obtained marks"
                      min="0"
                      max={formData.total_marks || undefined}
                      className={errors.obtained_marks ? "border-red-500" : ""}
                    />
                    {errors.obtained_marks && (
                      <p className="text-xs text-red-500">
                        {errors.obtained_marks}
                      </p>
                    )}
                    {formData.total_marks > 0 && (
                      <p className="text-xs text-gray-500">
                        Maximum marks: {formData.total_marks}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="qualifying_school_id"
                      className="text-sm font-medium"
                    >
                      Qualifying School
                    </Label>
                    <Combobox
                      options={
                        (Array.isArray(schoolList) ? schoolList : [])?.map(
                          (school: any) => ({
                            value: String(school.id),
                            label: school.school_name,
                          }),
                        ) || []
                      }
                      value={
                        formData.qualifying_school_id
                          ? String(formData.qualifying_school_id)
                          : ""
                      }
                      onValueChange={(value) =>
                        handleInputChange(
                          "qualifying_school_id",
                          value === "none" ? "" : value,
                        )
                      }
                      onOpen={() => loadFieldData("school")}
                      placeholder="Select qualifying school"
                      searchPlaceholder="Search school..."
                      emptyText="No school found."
                      className={cn(
                        "h-10 border shadow-sm hover:bg-accent",
                        errors.qualifying_school_id && "border-red-500",
                      )}
                    />
                    {errors.qualifying_school_id && (
                      <p className="text-xs text-red-500">
                        {errors.qualifying_school_id}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex-shrink-0 flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-2 p-4 sm:pt-4 border-t bg-white">
          <Button
            variant="outline"
            onClick={handleClose}
            className="w-full sm:w-auto"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || emailExists ||isCheckingEmail}
            className="w-full sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Applicant"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
