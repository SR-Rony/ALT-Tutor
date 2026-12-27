"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/constants";
import { practiceExamsService } from "@/services/practice-exams.service";
import { useAppSelector } from "@/store";
import type {
  CreatePracticeExamTemplateInput,
  GradeWrittenPracticeInput,
  RenamePracticeExamGroupInput,
  StartPracticeExamInput,
  UpdatePracticeExamTemplateInput,
} from "@/types/practice-exam.types";

function usePracticeExamAuthKey() {
  const userId = useAppSelector((s) => s.auth.user?.id);
  return userId ?? "anon";
}

export function usePracticeExamTemplates(programSlug: string, courseId?: string) {
  const authKey = usePracticeExamAuthKey();
  return useQuery({
    queryKey: queryKeys.practiceExams.program(programSlug, authKey, courseId),
    queryFn: () => practiceExamsService.listTemplates(programSlug, courseId),
    enabled: Boolean(programSlug),
  });
}

export function usePracticeExamTemplate(programSlug: string, templateSlug: string) {
  const authKey = usePracticeExamAuthKey();
  return useQuery({
    queryKey: queryKeys.practiceExams.template(programSlug, templateSlug, authKey),
    queryFn: () => practiceExamsService.getTemplate(programSlug, templateSlug),
    enabled: Boolean(programSlug && templateSlug),
  });
}

export function usePracticeExamHistory(programSlug: string) {
  const authKey = usePracticeExamAuthKey();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  return useQuery({
    queryKey: queryKeys.practiceExams.history(programSlug, authKey),
    queryFn: () => practiceExamsService.listHistory(programSlug),
    enabled: Boolean(programSlug && isAuthenticated && authKey !== "anon"),
  });
}

/** The signed-in student's practice exam attempts across every subject. */
export function useMyPracticeExamResults() {
  const authKey = usePracticeExamAuthKey();
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  return useQuery({
    queryKey: queryKeys.practiceExams.history("*", authKey),
    queryFn: () => practiceExamsService.listHistory(undefined, 100),
    enabled: isAuthenticated && authKey !== "anon",
    refetchOnMount: "always",
  });
}

export function useTeacherPracticeExams(programId?: string) {
  return useQuery({
    queryKey: queryKeys.practiceExams.teacher(programId),
    queryFn: () => practiceExamsService.teacherList(programId!),
    enabled: Boolean(programId),
  });
}

export function usePracticeExamAttempt(attemptId?: string) {
  return useQuery({
    queryKey: queryKeys.practiceExams.attempt(attemptId ?? ""),
    queryFn: () => practiceExamsService.getAttempt(attemptId!),
    enabled: Boolean(attemptId),
  });
}

export function useStartPracticeExamAttempt() {
  return useMutation({
    mutationFn: (payload: StartPracticeExamInput) => practiceExamsService.startAttempt(payload),
  });
}

export function useSavePracticeExamAnswer() {
  return useMutation({
    mutationFn: ({
      attemptId,
      questionId,
      answer,
    }: {
      attemptId: string;
      questionId: string;
      answer: string;
    }) => practiceExamsService.saveAnswer(attemptId, questionId, answer),
  });
}

export function useSavePracticeExamAnswerFiles() {
  return useMutation({
    mutationFn: ({
      attemptId,
      fileUrls,
    }: {
      attemptId: string;
      fileUrls: string[];
    }) => practiceExamsService.saveAnswerFiles(attemptId, fileUrls),
  });
}

export function useSubmitPracticeExamAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attemptId: string) => practiceExamsService.submitAttempt(attemptId),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
      void qc.setQueryData(queryKeys.practiceExams.attempt(data.attempt.id), data);
    },
  });
}

export function useAdminPracticeExams(programId?: string, courseId?: string) {
  return useQuery({
    queryKey: queryKeys.practiceExams.admin(programId, courseId),
    queryFn: () => practiceExamsService.adminList(programId!, courseId),
    enabled: Boolean(programId),
  });
}

function useInvalidatePracticeExams() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
    void qc.invalidateQueries({ queryKey: ["admin", "courses"] });
    void qc.invalidateQueries({ queryKey: ["courses"] });
  };
}

export function useCreatePracticeExamTemplate() {
  const invalidate = useInvalidatePracticeExams();
  return useMutation({
    mutationFn: (payload: CreatePracticeExamTemplateInput) =>
      practiceExamsService.createTemplate(payload),
    onSuccess: invalidate,
  });
}

export function useAttachPracticeExamsToCourse() {
  const invalidate = useInvalidatePracticeExams();
  return useMutation({
    mutationFn: (payload: { courseId: string; programId: string; templateIds: string[] }) =>
      practiceExamsService.attachToCourse(payload),
    onSuccess: invalidate,
  });
}

export function useUpdatePracticeExamTemplate() {
  const invalidate = useInvalidatePracticeExams();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdatePracticeExamTemplateInput;
    }) => practiceExamsService.updateTemplate(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeletePracticeExamTemplate() {
  const invalidate = useInvalidatePracticeExams();
  return useMutation({
    mutationFn: (id: string) => practiceExamsService.deleteTemplate(id),
    onSuccess: invalidate,
  });
}

export function useAdminWrittenPracticeSubmissions(
  programId?: string,
  status: "PENDING" | "GRADED" | "ALL" = "PENDING",
  mode: "WRITTEN" | "MCQ" | "ALL" = "WRITTEN"
) {
  return useQuery({
    queryKey: queryKeys.practiceExams.writtenSubmissions(programId, status, mode),
    queryFn: () =>
      practiceExamsService.listWrittenSubmissions({ programId, status, mode }),
    enabled: Boolean(programId),
  });
}

export function useAdminWrittenPracticeAttempt(attemptId?: string) {
  return useQuery({
    queryKey: queryKeys.practiceExams.attempt(`admin-${attemptId}`),
    queryFn: () => practiceExamsService.getWrittenAttempt(attemptId!),
    enabled: Boolean(attemptId),
  });
}

export function useGradeWrittenPracticeAttempt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      attemptId,
      payload,
    }: {
      attemptId: string;
      payload: GradeWrittenPracticeInput;
    }) => practiceExamsService.gradeWrittenAttempt(attemptId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
    },
  });
}

export function useAttachWrittenPracticeAnswerFiles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      attemptId,
      fileUrls,
    }: {
      attemptId: string;
      fileUrls: string[];
    }) => practiceExamsService.attachWrittenAnswerFiles(attemptId, fileUrls),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
    },
  });
}

export function useConvertScriptPages() {
  return useMutation({
    mutationFn: (url: string) => practiceExamsService.convertScriptPages(url),
  });
}

export function useSaveMarkedScript() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      attemptId,
      payload,
    }: {
      attemptId: string;
      payload: {
        pages: string[];
        grade?: number;
        feedback?: string;
        publish?: boolean;
      };
    }) => practiceExamsService.saveMarkedScript(attemptId, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
    },
  });
}

export function useRenamePracticeExamGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: RenamePracticeExamGroupInput) =>
      practiceExamsService.renameGroup(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.practiceExams.all });
    },
  });
}
