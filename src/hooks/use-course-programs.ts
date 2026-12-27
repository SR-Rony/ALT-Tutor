"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/constants";
import { adminCoursesService } from "@/services/admin/admin-courses.service";

export function useCourseProgramLinks(courseId: string) {
  return useQuery({
    queryKey: queryKeys.admin.coursePrograms(courseId),
    queryFn: () => adminCoursesService.getProgramLinks(courseId),
    enabled: Boolean(courseId),
  });
}

export function useCourseUsedQuestions(courseId: string, ignoreResourceId?: string) {
  return useQuery({
    queryKey: queryKeys.admin.courseUsedQuestions(courseId, ignoreResourceId),
    queryFn: () => adminCoursesService.getUsedQuestions(courseId, ignoreResourceId),
    enabled: Boolean(courseId),
  });
}

export function useCourseLearnQuestionbank(courseId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.admin.courseLearnQuestionbank(courseId),
    queryFn: () => adminCoursesService.getLearnQuestionbank(courseId),
    enabled: Boolean(courseId) && enabled,
  });
}

export function useSetCourseProgramLinks(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (programIds: string[]) => adminCoursesService.setProgramLinks(courseId, programIds),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.coursePrograms(courseId) });
      void qc.invalidateQueries({ queryKey: queryKeys.admin.course(courseId) });
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseUsedQuestions(courseId) });
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseLearnQuestionbank(courseId) });
    },
  });
}

export function useCourseQuestionbankItems(courseId?: string) {
  return useQuery({
    queryKey: queryKeys.admin.courseQuestionbankItems(courseId ?? ""),
    queryFn: () => adminCoursesService.getQuestionbankItems(courseId!),
    enabled: Boolean(courseId),
  });
}

export function useAddCourseQuestionbankItems(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (questionIds: string[]) =>
      adminCoursesService.addQuestionbankItems(courseId, questionIds),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseQuestionbankItems(courseId) });
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseLearnQuestionbank(courseId) });
    },
  });
}

export function useRemoveCourseQuestionbankItem(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (questionId: string) =>
      adminCoursesService.removeQuestionbankItem(courseId, questionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseQuestionbankItems(courseId) });
      void qc.invalidateQueries({ queryKey: queryKeys.admin.courseLearnQuestionbank(courseId) });
    },
  });
}
