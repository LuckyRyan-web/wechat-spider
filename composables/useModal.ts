import type { Component } from 'vue';
import { computed, getCurrentInstance, markRaw } from 'vue';

interface ModalEntry {
    id: string;
    component: Component;
    props: Record<string, unknown>;
}

interface ModalOpenOptions {
    props?: Record<string, unknown>;
    [key: string]: unknown;
}

function createModalId() {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        return crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useModalStack() {
    return useState<ModalEntry[]>('__global-modal-stack__', () => []);
}

export default function useModal() {
    const stack = useModalStack();
    const instance = getCurrentInstance();

    const currentModalId = computed(() => {
        const props = instance?.vnode.props || {};
        return (props.__modalId || props['__modal-id']) as string | undefined;
    });

    const isOpen = computed(() => {
        const modalId = currentModalId.value;
        if (!modalId) {
            return stack.value.length > 0;
        }

        return stack.value.some(entry => entry.id === modalId);
    });

    function open(component: Component, options: ModalOpenOptions = {}) {
        const props = options.props ?? options;

        stack.value = [
            ...stack.value,
            {
                id: createModalId(),
                component: markRaw(component),
                props,
            },
        ];
    }

    function close() {
        const modalId = currentModalId.value;

        if (modalId) {
            stack.value = stack.value.filter(entry => entry.id !== modalId);
            return;
        }

        stack.value = stack.value.slice(0, -1);
    }

    return {
        open,
        close,
        isOpen,
    };
}
