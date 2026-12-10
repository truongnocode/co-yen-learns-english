import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog';
import type { ReactNode } from 'react';
import { Bear } from '@/noel/ui';

/** Hỏi lại trước khi nộp bài hoặc làm lại: cùng hình dáng ngăn kéo, nhưng bắt buộc chọn một trong hai nút. */
export default function ConfirmSheet({ open, onOpenChange, title, description, action, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; description: ReactNode; action: string; onConfirm: () => void }) {
  return <AlertDialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <AlertDialogPrimitive.Portal>
      <div className="nx">
        <AlertDialogPrimitive.Overlay className="sheet-bg">
          <AlertDialogPrimitive.Content className="sheet ex-confirm">
            <div className="sheet__head">
              <Bear />
              <div>
                <AlertDialogPrimitive.Title asChild><h2>{title}</h2></AlertDialogPrimitive.Title>
                <AlertDialogPrimitive.Description className="ex-confirm__d">{description}</AlertDialogPrimitive.Description>
              </div>
            </div>
            <div className="sheet__acts">
              <AlertDialogPrimitive.Action className="go go--wide" onClick={onConfirm}>{action}</AlertDialogPrimitive.Action>
              <AlertDialogPrimitive.Cancel className="ghost">Quay lại</AlertDialogPrimitive.Cancel>
            </div>
          </AlertDialogPrimitive.Content>
        </AlertDialogPrimitive.Overlay>
      </div>
    </AlertDialogPrimitive.Portal>
  </AlertDialogPrimitive.Root>;
}
