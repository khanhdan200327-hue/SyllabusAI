import React from 'react';
import { BookOpenCheck, FileCheck2, ImagePlus } from 'lucide-react';
import type { StandardFormTemplate } from '../data/standardTemplates35.ts';
import type { StudentGuideKey } from '../utils/studentGuideDb.ts';

export interface StudentGuideSubmenuProps {
  template: StandardFormTemplate;
  onOpenGuide: (key: StudentGuideKey) => void;
  className?: string;
}

export const StudentGuideSubmenu: React.FC<StudentGuideSubmenuProps> = ({
  template,
  onOpenGuide,
  className = '',
}) => {
  const buttons: Array<{
    key: StudentGuideKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> =
    template.specialLayout === 'defer-exam'
      ? [
          {
            key: 'defer_exam',
            label: 'Hướng dẫn Đơn hoãn thi',
            icon: BookOpenCheck,
          },
          {
            key: 'evidence_note',
            label: 'Lưu ý ảnh minh chứng',
            icon: ImagePlus,
          },
        ]
      : template.specialLayout === 'student-confirm'
      ? [
          {
            key: 'student_confirm',
            label: 'Hướng dẫn Giấy xác nhận sinh viên',
            icon: FileCheck2,
          },
        ]
      : [
          {
            key: `custom_${template.id}`,
            label: 'Hướng dẫn điền mẫu',
            icon: BookOpenCheck,
          },
        ];

  return (
    <div className={`flex flex-wrap items-center justify-end gap-2 shrink-0 ${className}`}>
      {buttons.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onOpenGuide(item.key)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500 bg-teal-50 hover:bg-teal-100 text-teal-900 font-medium shadow-sm dark:border-teal-400/70 dark:bg-teal-500/20 dark:hover:bg-teal-500/35 dark:text-teal-100 px-2.5 py-1.5 text-xs transition-colors"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
};
