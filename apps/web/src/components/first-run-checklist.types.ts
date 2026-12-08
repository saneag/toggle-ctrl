export type FirstRunChecklistProps = {
  organizationId: string;
  userId: string;
};

export type ChecklistItem = {
  id: string;
  label: string;
  isDone: boolean;
  to: string;
};
