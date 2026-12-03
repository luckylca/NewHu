import { Toast } from '@/src/ui';
import { useNotificationStore } from '@/src/stores/useNotificationStore';
import React, { useEffect } from 'react';

export function GlobalNotificationHost() {
    const current = useNotificationStore((state) => state.current);
    const dismiss = useNotificationStore((state) => state.dismiss);

    useEffect(() => {
        if (!current) return;
        const timer = setTimeout(dismiss, current.duration ?? 2200);
        return () => clearTimeout(timer);
    }, [current, dismiss]);

    return (
        <Toast
            visible={Boolean(current)}
            message={current?.message ?? ''}
            tone={current?.tone}
            actionLabel={current?.actionLabel}
            onAction={() => {
                current?.onAction?.();
                dismiss();
            }}
            withDismissAction={Boolean(current?.actionLabel)}
            onDismiss={dismiss}
        />
    );
}
