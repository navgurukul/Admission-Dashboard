import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { getSchedulingHistory, getSchedulingStatuses, createSchedulingAttempt } from "@/utils/api";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ApplicantSchedulingProps {
  student: any;
  targetRound: "LR" | "CFR";
  active: boolean;
  onProfileUpdate?: () => void;
}

export function ApplicantScheduling({ student, targetRound, active, onProfileUpdate }: ApplicantSchedulingProps) {
  const { toast } = useToast();
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [status, setStatus] = useState("");
  const [remarks, setRemarks] = useState("");
  const [expandedRemarks, setExpandedRemarks] = useState<Set<string>>(new Set());
  const [statuses, setStatuses] = useState<string[]>([]);
  const [statusesLoading, setStatusesLoading] = useState(false);
  const [statusesLoaded, setStatusesLoaded] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const inFlightHistoryRequests = useRef(new Set<string>());

  const isScreeningPassed = (student?.exam_sessions || []).some((session: any) => {
    if (session?.is_archived === true) return false;
    const stat = session?.status || "";
    return stat.toLowerCase().includes("pass") || stat === "Created Student Without Exam";
  });

  const isLearningPassed = (student?.interview_learner_round || []).some((round: any) => {
    if (round?.is_archived === true) return false;
    const stat = round?.learning_round_status || "";
    return stat.toLowerCase().includes("pass");
  });

  const isCulturalPassed = (student?.interview_cultural_fit_round || []).some((round: any) => {
    if (round?.is_archived === true) return false;
    const stat = round?.cultural_fit_status || "";
    return stat.toLowerCase().includes("pass");
  });

  const isEligible = targetRound === "LR" ? isScreeningPassed : (isScreeningPassed && isLearningPassed);
  
  const isTargetRoundPassed = targetRound === "LR" ? isLearningPassed : isCulturalPassed;

  const fetchHistory = React.useCallback(async (force = false) => {
    if (!student?.id) return;
    const requestKey = `${targetRound}:${student.id}`;
    if (inFlightHistoryRequests.current.has(requestKey)) return;
    if (historyLoaded && !force) return;
    inFlightHistoryRequests.current.add(requestKey);
    setLoading(true);
    try {
      const data = await getSchedulingHistory(targetRound, student.id);
      const dataArray = Array.isArray(data?.data) ? data.data : Array.isArray(data?.history) ? data.history : Array.isArray(data) ? data : [];
      setHistory(dataArray);
      setHistoryLoaded(true);
    } catch (error) {
      console.error(error);
    } finally {
      inFlightHistoryRequests.current.delete(requestKey);
      setLoading(false);
    }
  }, [student?.id, targetRound, historyLoaded]);

  useEffect(() => {
    if (active) fetchHistory();
  }, [active, fetchHistory]);

  useEffect(() => {
    setHistory([]);
    setHistoryLoaded(false);
  }, [student?.id, targetRound]);

  const roundHistory = history.filter((h) => {
    const rowRound = h.round ?? h.round_type;
    return !rowRound || rowRound === targetRound;
  });

  const handleOpenModal = () => {
    setStatus("");
    setRemarks("");
    setIsModalOpen(true);
    if (!statusesLoaded && !statusesLoading) {
      setStatusesLoading(true);
      getSchedulingStatuses(targetRound)
        .then((data) => {
          const values = data?.data ?? data?.statuses ?? data;
          const parsedStatuses = Array.isArray(values)
            ? values
                .filter((item: any) => typeof item === "string" || item?.is_active !== false)
                .map((item: any) => typeof item === "string" ? item : item?.status_name ?? item?.status ?? item?.name)
                .filter((value: unknown): value is string => typeof value === "string" && value.length > 0)
            : [];
          setStatuses(parsedStatuses);
          setStatusesLoaded(true);
        })
        .catch((error: any) => {
          toast({
            title: "❌ Unable to Load Statuses",
            description: error.message || "Failed to load statuses",
            variant: "destructive",
            className: "border-red-500 bg-red-50 text-red-900",
          });
        })
        .finally(() => {
          setStatusesLoading(false);
        });
    }
  };

  const handleSubmit = async () => {
    if (!status) {
      toast({
        title: "⚠️ Status Required",
        description: "Please select a status",
        variant: "default",
        className: "border-orange-500 bg-orange-50 text-orange-900",
      });
      return;
    }
    
    setSubmitting(true);
    try {
      await createSchedulingAttempt({
        student_id: student.id,
        round: targetRound,
        status: status,
        remarks: remarks,
        scheduling_method: "Team Assisted"
      });
      
      toast({
        title: "✅ Call Attempt Logged",
        description: "Call attempt logged successfully",
        variant: "default",
        className: "border-green-500 bg-green-50 text-green-900",
      });
      setIsModalOpen(false);
      setHistoryLoaded(false);
      fetchHistory(true);
      
      if (status === "Disinterested" && onProfileUpdate) {
        onProfileUpdate();
      }
    } catch (error: any) {
      toast({
        title: "❌ Unable to Log Call Attempt",
        description: error.message || "Failed to log attempt",
        variant: "destructive",
        className: "border-red-500 bg-red-50 text-red-900",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const tableRows: any[] = [];
  if (isEligible) {
    if (roundHistory.length === 0) {
      tableRows.push({ isPlaceholder: true, displayRound: targetRound, status: "Not Started" });
    } else {
      tableRows.push(...roundHistory.map(h => ({ ...h, displayRound: targetRound })));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center px-1">
        <h3 className="text-sm font-semibold text-gray-700">
          {targetRound === "LR" ? "LR" : "CFR"} Schedule Activity
        </h3>
        <Button 
          onClick={handleOpenModal} 
          disabled={!isEligible || isTargetRoundPassed} 
          size="sm" 
          variant="outline" 
          className="flex items-center gap-1"
        >
          <Plus className="h-4 w-4" />
          Log Follow-up
        </Button>
      </div>

      {loading ? (
        <div className="text-sm text-gray-500 px-1">Loading history...</div>
      ) : (
        <div className="border rounded-md shadow-sm bg-white">
          <Table className="table-fixed min-w-0">
            <TableHeader className="bg-gray-50 sticky top-0 z-10 shadow-[0_1px_3px_0_rgba(0,0,0,0.1)]">
              <TableRow>
                <TableHead className="font-semibold text-gray-700 w-[9%]">Round</TableHead>
                <TableHead className="font-semibold text-gray-700 w-[14%]">Method</TableHead>
                <TableHead className="font-semibold text-gray-700 w-[15%]">Status</TableHead>
                <TableHead className="font-semibold text-gray-700 w-[34%]">Remarks</TableHead>
                <TableHead className="font-semibold text-gray-700 w-[14%]">Logged By</TableHead>
                <TableHead className="font-semibold text-gray-700 w-[14%] text-right">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-gray-500 py-6">
                    {!isEligible 
                      ? (targetRound === "LR" ? "Not eligible yet (Screening not passed)." : "Not eligible yet (Learning Round not passed).")
                      : "No scheduling history found."}
                  </TableCell>
                </TableRow>
              ) : (
                tableRows.map((row, idx) => (
                  <TableRow key={row.id ?? idx} className="[&>td]:align-top">
                    <TableCell className="font-medium text-gray-900">{row.displayRound}</TableCell>
                    <TableCell className="text-gray-600">{row.isPlaceholder ? "—" : (row.scheduling_method || "—")}</TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                        (row.status === "Scheduled" || row.status === "Rescheduled") ? "bg-green-100 text-green-800" :
                        (row.status === "Wrong Number" || row.status === "Not Responding" || row.status === "Switch Off") ? "bg-red-100 text-red-800" :
                        row.status === "Disinterested" ? "bg-gray-100 text-gray-800" :
                        "bg-blue-100 text-blue-800"
                      }`}>
                        {row.status || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="text-gray-600 break-all">
                      {row.isPlaceholder ? "—" : (() => {
                        const remark = row.remarks || "—";
                        const rowKey = String(row.id ?? `${row.created_at ?? ""}-${idx}`);
                        const isLong = remark.length > 90;
                        const isExpanded = expandedRemarks.has(rowKey);
                        return (
                          <div>
                            <p className={isExpanded ? "whitespace-pre-wrap break-all" : "break-all max-h-[4.5rem] overflow-hidden"}>
                              {isExpanded || !isLong ? remark : `${remark.slice(0, 90).trimEnd()}…`}
                            </p>
                            {isLong && (
                              <button
                                type="button"
                                onClick={() => setExpandedRemarks((current) => {
                                  const next = new Set(current);
                                  if (next.has(rowKey)) next.delete(rowKey);
                                  else next.add(rowKey);
                                  return next;
                                })}
                                className="mt-1 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? "Read less" : "Read more"}
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="text-gray-600">
                      {row.isPlaceholder ? "—" : (row.logged_by || "—")}
                    </TableCell>
                    <TableCell className="text-gray-600 text-right whitespace-nowrap">
                      {row.isPlaceholder ? "—" : (() => {
                        const d = new Date(row.created_at);
                        if (isNaN(d.getTime())) return "—";
                        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                        let hours = d.getHours();
                        const ampm = hours >= 12 ? 'PM' : 'AM';
                        hours = hours % 12;
                        hours = hours ? hours : 12;
                        const mins = d.getMinutes().toString().padStart(2, '0');
                        return `${d.getDate()} ${months[d.getMonth()]}, ${hours}:${mins} ${ampm}`;
                      })()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log {targetRound} Call Attempt</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {statusesLoading ? <SelectItem value="loading" disabled>Loading statuses...</SelectItem> : statuses.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Remarks</label>
              <Textarea 
                value={remarks} 
                onChange={e => setRemarks(e.target.value)}
                placeholder="Enter call remarks..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={submitting || statusesLoading || statuses.length === 0}>
              {submitting ? "Saving..." : "Save Attempt"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
